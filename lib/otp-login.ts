// lib/otp-login.ts
//
// Orchestrates the mandatory login OTP challenge: generate, hash +
// store, send by email, and verify a submitted code. Always uses the
// service-role client (admin_otp_codes has no client-facing RLS
// policies at all — see the migration).
//
// The code goes to the account that is signing in: that person's own
// profile email (kept in step with their sign-in address by
// app/admin/(protected)/settings/user-actions.ts), or, with none on the
// profile, the address they signed in with. It used to go to the owner
// for every account; since v1.26.0 each admin gets their own. Whether a
// code is asked for at all is the owner's switch, ENABLE_ADMIN_2FA
// (lib/feature-flags.ts). See app/admin/login/actions.ts for how this
// plugs into the two-step login flow (password, then this).
//
// Since v1.31.0 (after the 24 Dec 2026 lockout, when Brevo's outage
// refused every code and the admin was shown a page saying one had been
// sent):
//   * One valid code at a time, re-sent rather than replaced: while a
//     code has at least 3 of its 10 minutes left, asking again sends the
//     SAME code (kept encrypted, lib/otp.ts), so whichever email arrives
//     first works and a late email is never "incorrect".
//   * A code Brevo definitely refused is deleted at once, so a quick
//     second try sends again instead of claiming one was sent (the old
//     30-second cooldown counted the unsent code).
//   * Every send is recorded (lib/admin-login-events.ts): accepted with
//     Brevo's message id, or refused with the reason in plain words. The
//     sign-in page and Emails → Settings show it.
//   * Failures are returned, never thrown: Next.js replaces a thrown
//     error's message in production, which hid the reason.
//   * If no code can be delivered, an owner-issued recovery code
//     (lib/admin-recovery-code.ts) completes the second step instead.
//     2FA is never skipped.
//
// SMS is temporarily disabled (SMS_OTP_ENABLED below) — the `phone`
// column and the dashboard's phone field stay put so it can be
// re-enabled later, but no OTP is ever dispatched over it right now.
//
// The only remaining fail-safe is the truly unrecoverable case: the
// account has no email address anywhere (profile or sign-in), so there is
// nowhere to send a challenge to no matter how the provider is
// configured. Whenever the provider itself isn't configured but an email
// address exists, the code is logged to the server console in local
// development only; in production that fails closed. Brevo is the only
// provider (lib/email/transport.ts; there is no fallback).
import { createServiceClient } from "@/utils/supabase/admin";
import type { Database } from "@/types/database.types";
import { decryptOtp, encryptOtp, generateOtp, hashOtp, verifyOtpHash, OTP_TTL_MS, OTP_MAX_ATTEMPTS } from "@/lib/otp";
import { formatIstTime, sendOtpEmail } from "@/lib/notify/email";
import { isEmailConfigured } from "@/lib/email/config";
import { maskEmail } from "@/lib/email/address";
import { sendOtpSms } from "@/lib/notify/sms";
import { recordLoginEvent } from "@/lib/admin-login-events";
import {
  classifyLoginCodeFailure,
  decodeFailureDetail,
  describeLoginCodeProblem,
  encodeFailureDetail,
  type LoginCodeFailureKind,
} from "@/lib/login-code-failure";
import {
  hashRecoveryCode,
  normalizeRecoveryCode,
  RECOVERY_FAILURE_WINDOW_MS,
  RECOVERY_MAX_FAILURES,
} from "@/lib/admin-recovery-code";

// Flip back to true to re-enable the SMS leg once a provider + a
// verified admin phone number are both in place.
const SMS_OTP_ENABLED = false;

// How long before another email can be requested.
const NEW_CODE_COOLDOWN_MS = 30 * 1000;
// Below this, a fresh code is sent instead of the same one again.
const MIN_REMAINING_FOR_SAME_CODE_MS = 3 * 60 * 1000;
// How far back the sign-in page looks for the latest send.
const VIEW_WINDOW_MS = 15 * 60 * 1000;

export type OtpRequestResult =
  | { status: "sent"; reused: boolean }
  /** Brevo didn't take it. codeStillLive: an earlier email (or an unconfirmed one) with the same code may still arrive. */
  | { status: "failed"; kind: LoginCodeFailureKind; codeStillLive: boolean }
  // Fail-safe for the one truly unrecoverable case: the account has no
  // email address anywhere to challenge against.
  | { status: "skipped" }
  | { status: "cooldown"; retryAfterSeconds: number };

type CodeRow = {
  id: string;
  created_at: string;
  expires_at: string;
  attempts: number;
  code_ciphertext: string | null;
  last_sent_at: string | null;
  send_count: number | null;
};

async function recipientFor(userId: string, accountEmail?: string | null): Promise<{ email: string | null; phone: string | null }> {
  // The OTP goes to whoever is signing in, never to someone else's inbox.
  const { data: profile } = await createServiceClient()
    .from("profiles")
    .select("email, phone")
    .eq("id", userId)
    .maybeSingle();
  return { email: profile?.email?.trim() || accountEmail?.trim() || null, phone: profile?.phone ?? null };
}

/**
 * The newest code row. schemaReady is false before migration
 * 20261224000000 is applied (no code_ciphertext/last_sent_at/send_count
 * columns): sign-in then works as before, minus the same-code resend and
 * the audit trail, but with every other fix.
 */
async function latestCode(userId: string): Promise<{ row: CodeRow | null; schemaReady: boolean }> {
  const supabase = createServiceClient();
  const modern = await supabase
    .from("admin_otp_codes")
    .select("id, created_at, expires_at, attempts, code_ciphertext, last_sent_at, send_count")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!modern.error) return { row: (modern.data as CodeRow | null) ?? null, schemaReady: true };

  const legacy = await supabase
    .from("admin_otp_codes")
    .select("id, created_at, expires_at, attempts")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const data = legacy.data as Pick<CodeRow, "id" | "created_at" | "expires_at" | "attempts"> | null;
  return { row: data ? { ...data, code_ciphertext: null, last_sent_at: null, send_count: null } : null, schemaReady: false };
}

/** Brevo answered in a way that means it may have taken the email after all. */
function mayHaveBeenAccepted(failure: { code: string; status: number | null; outcomeUnknown: boolean }): boolean {
  if (!failure.outcomeUnknown) return false;
  if (failure.code === "timeout" || failure.code === "network_error") return true;
  // A 5xx from Brevo's API itself (JSON); a bare "http_503" came from its edge.
  return !/^http_\d{3}$/.test(failure.code);
}

/**
 * @param userId the account signing in
 * @param accountEmail the address that account signs in with (Supabase
 *   Auth), used when its profile has no email
 */
export async function requestLoginOtp(userId: string, accountEmail?: string | null): Promise<OtpRequestResult> {
  const supabase = createServiceClient();
  const now = Date.now();
  const { row: latest, schemaReady } = await latestCode(userId);

  if (latest) {
    const elapsed = now - Date.parse(latest.last_sent_at ?? latest.created_at);
    if (elapsed < NEW_CODE_COOLDOWN_MS) {
      return { status: "cooldown", retryAfterSeconds: Math.ceil((NEW_CODE_COOLDOWN_MS - elapsed) / 1000) };
    }
  }

  const { email: toEmail, phone } = await recipientFor(userId, accountEmail);
  if (!toEmail) {
    console.warn("[otp] This account has no email address anywhere — nowhere to send a challenge. Skipping OTP.");
    return { status: "skipped" };
  }
  const recipientMasked = maskEmail(toEmail);

  // The same code again while it has enough time left: one valid code.
  let code: string | null = null;
  let rowId = "";
  let expiresAt = "";
  let sendCount = 0;
  let reused = false;
  if (latest && latest.attempts < OTP_MAX_ATTEMPTS && Date.parse(latest.expires_at) - now >= MIN_REMAINING_FOR_SAME_CODE_MS) {
    const same = decryptOtp(latest.code_ciphertext, userId);
    if (same) {
      code = same;
      rowId = latest.id;
      expiresAt = latest.expires_at;
      sendCount = latest.send_count ?? 0;
      reused = true;
    }
  }
  if (!code) {
    code = generateOtp();
    expiresAt = new Date(now + OTP_TTL_MS).toISOString();
    await supabase.from("admin_otp_codes").delete().eq("user_id", userId);
    const insertRow: Database["public"]["Tables"]["admin_otp_codes"]["Insert"] = {
      user_id: userId,
      code_hash: hashOtp(code),
      expires_at: expiresAt,
    };
    if (schemaReady) {
      insertRow.code_ciphertext = encryptOtp(code, userId);
      insertRow.send_count = 0;
    }
    const { data: inserted, error } = await supabase
      .from("admin_otp_codes")
      .insert(insertRow)
      .select("id")
      .single();
    if (error || !inserted) throw new Error(error?.message ?? "Could not store the login code.");
    rowId = (inserted as { id: string }).id;
  }

  const markSent = async () => {
    if (!schemaReady) return; // before the migration, created_at drives the cooldown as it always did
    await supabase.from("admin_otp_codes").update({ last_sent_at: new Date().toISOString(), send_count: sendCount + 1 }).eq("id", rowId);
  };
  const discard = () => supabase.from("admin_otp_codes").delete().eq("id", rowId);

  if (!isEmailConfigured()) {
    // Dev-only fallback so the mandatory OTP step can still be
    // completed locally without a real provider wired up. Enforced, not
    // just documented: in production a missing provider fails closed
    // instead, since printing a live login code would put a working
    // second factor into the host's log stream (Render) for anyone with
    // log access.
    if (process.env.NODE_ENV === "production") {
      if (!reused) await discard();
      console.error("[otp] email send failed: email delivery is not configured on the server (BREVO_API_KEY/BREVO_FROM_EMAIL)");
      await recordLoginEvent({
        userId,
        event: "code_send_failed",
        recipientMasked,
        detail: encodeFailureDetail("not_configured", "BREVO_API_KEY or BREVO_FROM_EMAIL is not set"),
      });
      return { status: "failed", kind: "not_configured", codeStillLive: reused };
    }
    console.warn(
      `[otp] Email sending isn't configured (BREVO_API_KEY/BREVO_FROM_EMAIL) — dev fallback, your login code is: ${code} (expires at ${formatIstTime(new Date(expiresAt))})`
    );
    await markSent();
    return { status: "sent", reused };
  }

  const emailResult = await sendOtpEmail(toEmail, code, new Date(expiresAt));

  if (emailResult.sent) {
    await markSent();
    const how = reused ? `the same code again (email ${sendCount + 1})` : "a new code";
    const retried = (emailResult.attempts ?? 1) > 1 ? ", on the second attempt" : "";
    console.info(`[otp] login code accepted by Brevo: ${how}${retried}; message id ${emailResult.messageId || "not returned"}`);
    await recordLoginEvent({
      userId,
      event: "code_sent",
      recipientMasked,
      providerMessageId: emailResult.messageId ?? null,
      detail: `${how}${retried}`,
    });
    if (SMS_OTP_ENABLED && phone) {
      const smsResult = await sendOtpSms(phone, code);
      if (smsResult.error) console.error("[otp] sms send failed:", smsResult.error);
    }
    return { status: "sent", reused };
  }

  const failure = emailResult.failure ?? {
    ok: false as const,
    retryable: false,
    outcomeUnknown: false,
    status: null,
    code: "not_configured",
    message: "Email sending is not configured.",
  };
  const kind: LoginCodeFailureKind = emailResult.skipped ? "not_configured" : classifyLoginCodeFailure(failure);
  console.error("[otp] email send failed:", emailResult.error ?? kind);
  const maybe = mayHaveBeenAccepted(failure);
  await recordLoginEvent({
    userId,
    event: "code_send_failed",
    recipientMasked,
    detail: encodeFailureDetail(kind, `${emailResult.error ?? kind}${maybe ? " (Brevo may still deliver it)" : ""}`),
  });
  if (maybe) {
    // Brevo may have taken it: keep the code, so it works if the email
    // arrives and "Send the code again" repeats it.
    await markSent();
    return { status: "failed", kind, codeStillLive: true };
  }
  // Nothing was sent: a brand-new code goes, so the next try sends again.
  if (!reused) await discard();
  return { status: "failed", kind, codeStillLive: reused };
}

export type OtpVerifyResult =
  | { ok: true }
  | { ok: false; reason: "invalid" | "expired" | "too_many_attempts" | "not_found" };

export async function verifyLoginOtp(userId: string, code: string): Promise<OtpVerifyResult> {
  const supabase = createServiceClient();

  const { data: row } = await supabase
    .from("admin_otp_codes")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!row) return { ok: false, reason: "not_found" };

  if (row.attempts >= OTP_MAX_ATTEMPTS) {
    return { ok: false, reason: "too_many_attempts" };
  }

  if (new Date(row.expires_at).getTime() < Date.now()) {
    await recordLoginEvent({ userId, event: "code_rejected", detail: "expired" });
    return { ok: false, reason: "expired" };
  }

  if (!verifyOtpHash(code, row.code_hash)) {
    await supabase
      .from("admin_otp_codes")
      .update({ attempts: row.attempts + 1 })
      .eq("id", row.id);
    await recordLoginEvent({ userId, event: "code_rejected", detail: `wrong code (attempt ${row.attempts + 1} of ${OTP_MAX_ATTEMPTS})` });
    return { ok: false, reason: "invalid" };
  }

  // Delete rather than mark consumed: once verified, the code must never
  // be checkable again under any circumstance (see the Server Action
  // that calls this — it's also gated behind the pending-2FA cookie, so
  // this is defense in depth, not the only thing preventing reuse).
  await supabase.from("admin_otp_codes").delete().eq("id", row.id);
  await recordLoginEvent({ userId, event: "code_verified" });
  return { ok: true };
}

export type RecoveryVerifyResult =
  | { ok: true }
  /** unavailable: migration 20261224000000 isn't applied yet, so no recovery code can exist. */
  | { ok: false; reason: "invalid" | "expired" | "used" | "too_many_attempts" | "unavailable" };

/**
 * Completes the second step with an owner-issued recovery code (see
 * lib/admin-recovery-code.ts). Single use: the code is claimed with a
 * compare-and-set, and the database trigger records its use in the same
 * statement. The caller must already have checked the pending-2FA cookie
 * (the password step).
 */
export async function verifyAdminRecoveryCode(userId: string, input: string): Promise<RecoveryVerifyResult> {
  const supabase = createServiceClient();

  const since = new Date(Date.now() - RECOVERY_FAILURE_WINDOW_MS).toISOString();
  const { count } = await supabase
    .from("admin_login_events")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("event", "recovery_rejected")
    .gte("created_at", since);
  if ((count ?? 0) >= RECOVERY_MAX_FAILURES) return { ok: false, reason: "too_many_attempts" };

  const reject = async (detail: string, reason: "invalid" | "expired" | "used"): Promise<RecoveryVerifyResult> => {
    await recordLoginEvent({ userId, event: "recovery_rejected", detail });
    return { ok: false, reason };
  };

  const normalized = normalizeRecoveryCode(input);
  if (!normalized) return reject("not in the recovery-code format", "invalid");

  const { data: row, error: lookupError } = await supabase
    .from("admin_recovery_codes")
    .select("id, expires_at, used_at")
    .eq("user_id", userId)
    .eq("code_hash", hashRecoveryCode(normalized))
    .maybeSingle();
  if (lookupError) {
    console.error("[otp] recovery codes are unavailable:", lookupError.message);
    return { ok: false, reason: "unavailable" };
  }
  if (!row) return reject("no matching recovery code for this account", "invalid");
  if (row.used_at) return reject("already used", "used");
  if (Date.parse(row.expires_at) <= Date.now()) return reject("expired", "expired");

  const { data: claimed } = await supabase
    .from("admin_recovery_codes")
    .update({ used_at: new Date().toISOString() })
    .eq("id", row.id)
    .is("used_at", null)
    .select("id");
  if (!claimed || (claimed as unknown[]).length === 0) return reject("already used", "used");

  // Any emailed code still waiting is no longer needed.
  await supabase.from("admin_otp_codes").delete().eq("user_id", userId);
  console.warn("[otp] an admin completed sign-in with a recovery code (recorded in admin_login_events)");
  return { ok: true };
}

export type LoginCodeView = {
  /** Where codes go, masked (e.g. "ab•••@example.com"). */
  recipient: string | null;
  /** The code waiting to be entered, if Brevo accepted (or may have accepted) it. */
  code: { sentAt: string | null; expiresAt: string; emails: number } | null;
  /** The latest send didn't go through. */
  problem: { at: string; kind: LoginCodeFailureKind; message: string } | null;
};

/** What the sign-in page shows: where the code went, until when, and the latest problem. Never the code. */
export async function getLoginCodeView(userId: string, accountEmail?: string | null): Promise<LoginCodeView> {
  const supabase = createServiceClient();
  const now = Date.now();
  const [{ email }, { row: latest }, { data: events }] = await Promise.all([
    recipientFor(userId, accountEmail),
    latestCode(userId),
    supabase
      .from("admin_login_events")
      .select("created_at, event, detail")
      .eq("user_id", userId)
      .in("event", ["code_sent", "code_send_failed"])
      .gte("created_at", new Date(now - VIEW_WINDOW_MS).toISOString())
      .order("created_at", { ascending: false })
      .limit(1),
  ]);

  // send_count is null before the migration: a row then only exists once
  // Brevo took it (or may have), because refused codes are deleted.
  const live =
    latest && (latest.send_count ?? 1) > 0 && Date.parse(latest.expires_at) > now && latest.attempts < OTP_MAX_ATTEMPTS ? latest : null;
  const newest = (events as { created_at: string; event: string; detail: string | null }[] | null)?.[0];
  let problem: LoginCodeView["problem"] = null;
  if (newest?.event === "code_send_failed") {
    const { kind } = decodeFailureDetail(newest.detail);
    problem = { at: newest.created_at, kind, message: describeLoginCodeProblem(kind, Boolean(live)) };
  }
  return {
    recipient: email ? maskEmail(email) : null,
    code: live
      ? {
          sentAt: live.last_sent_at ?? (live.send_count === null ? live.created_at : null),
          expiresAt: live.expires_at,
          emails: live.send_count ?? 1,
        }
      : null,
    problem,
  };
}
