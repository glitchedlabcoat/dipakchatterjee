// app/admin/login/actions.ts
//
// The two-step login flow:
//   1. requestLoginOtp — called right after the client's own
//      supabase.auth.signInWithPassword succeeds (see LoginForm.tsx),
//      so createClient().auth.getUser() here already sees the freshly
//      authenticated user via the request's cookies. Issues the
//      short-lived admin_pending_2fa cookie and sends the OTP — it
//      never grants the real dashboard session itself. Also behind
//      "Send the code again" on /admin/verify-otp.
//   2. verifyLoginOtp — called from /admin/verify-otp (VerifyOtpForm.tsx).
//      Requires a valid, matching admin_pending_2fa cookie (belt and
//      suspenders alongside proxy.ts's own enforcement of the same
//      rule) before it will even check the submitted code, and only
//      grants the real admin_otp_session cookie on success.
//   2b. verifyRecoveryCode — the same second step with an owner-issued
//      recovery code instead (lib/admin-recovery-code.ts), for when no
//      login-code email can be delivered. Same cookie requirement, same
//      session on success, recorded in admin_login_events, and the
//      account is emailed a notice (best effort).
//
// Expected failures are RETURNED, never thrown: in production Next.js
// replaces a thrown error's message with a generic one, which on 24 Dec
// 2026 hid "Brevo isn't responding" from the admin who was locked out.
// After a successful password step the admin always lands on
// /admin/verify-otp, even when the email failed, so the reason, "Send
// the code again" and the recovery code are all in one place.
//
// FEATURE_FLAGS.REQUIRE_OTP (lib/feature-flags.ts: the owner's switch,
// on only with ENABLE_ADMIN_2FA=true on Render) gates step 1 only:
// when it's off, requestLoginOtp skips generating/sending a code
// entirely and grants the admin_otp_session cookie immediately. When
// it's on, the code goes to the account that is signing in
// (lib/otp-login.ts), on every sign-in.
//
// Either way, the dashboard session this grants is the 15-minute
// inactivity window (lib/admin-access.ts). requestLoginOtp() only starts
// one right after a password sign-in: a Supabase session left over from
// hours ago can't call it to skip the password.

"use server";

import { cookies } from "next/headers";
import { after } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { FEATURE_FLAGS } from "@/lib/feature-flags";
import { isRecentPasswordSignIn } from "@/lib/admin-access";
import {
  getLoginCodeView,
  requestLoginOtp as requestOtp,
  verifyAdminRecoveryCode,
  verifyLoginOtp as verifyOtp,
  type LoginCodeView,
} from "@/lib/otp-login";
import { describeLoginCodeProblem } from "@/lib/login-code-failure";
import { redactEmails } from "@/lib/email/transport";
import { sendRecoveryUsedNotice } from "@/lib/notify/email";
import {
  OTP_SESSION_COOKIE,
  OTP_SESSION_TTL_SECONDS,
  PENDING_2FA_COOKIE,
  PENDING_2FA_TTL_SECONDS,
  createOtpSessionToken,
  createPending2faToken,
  verifyPending2faToken,
  otpSessionCookieOptions,
} from "@/lib/otp-session";

export type RequestOtpResult =
  // 2FA is off, or (fail-safe) the account has no email address anywhere.
  | { step: "verified" }
  // The password step is done: the code page shows what happened.
  | {
      step: "code";
      outcome: "sent" | "resent" | "cooldown" | "failed";
      message: string | null;
      view: LoginCodeView;
      retryAfterSeconds?: number;
    }
  | { step: "error"; message: string };

const UNEXPECTED = "Something went wrong while preparing your login code. Please try again in a minute.";

export async function requestLoginOtp(): Promise<RequestOtpResult> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { step: "error", message: "Your sign-in session expired. Please sign in again." };

    // The login form calls this seconds after signInWithPassword(). The
    // access token's amr claim says when the password was entered; when it
    // doesn't say (null), keep going rather than lock admins out.
    const { data: claimsData } = await supabase.auth.getClaims().catch(() => ({ data: null }));
    if (isRecentPasswordSignIn(claimsData?.claims, Date.now()) === false) {
      return { step: "error", message: "Please sign in with your password again." };
    }

    if (!FEATURE_FLAGS.REQUIRE_OTP) {
      await grantOtpSession(user.id);
      return { step: "verified" };
    }

    const result = await requestOtp(user.id, user.email);
    if (result.status === "skipped") {
      await grantOtpSession(user.id);
      return { step: "verified" };
    }

    await grantPending2fa(user.id);
    const view = await getLoginCodeView(user.id, user.email);
    switch (result.status) {
      case "sent":
        return { step: "code", outcome: result.reused ? "resent" : "sent", message: null, view };
      case "cooldown":
        return {
          step: "code",
          outcome: "cooldown",
          message: `Please wait ${result.retryAfterSeconds}s before asking for another email.`,
          view,
          retryAfterSeconds: result.retryAfterSeconds,
        };
      case "failed":
        return { step: "code", outcome: "failed", message: describeLoginCodeProblem(result.kind, result.codeStillLive), view };
    }
  } catch (err) {
    console.error("[otp] requestLoginOtp failed:", redactEmails(err instanceof Error ? err.message : "unknown error"));
    return { step: "error", message: UNEXPECTED };
  }
}

async function pendingUser(): Promise<{ id: string; email: string | null } | { error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Your sign-in session expired. Please sign in again." };

  const cookieStore = await cookies();
  const pending = verifyPending2faToken(cookieStore.get(PENDING_2FA_COOKIE)?.value);
  if (!pending || pending.userId !== user.id) {
    return { error: "Your verification session expired. Please sign in again." };
  }
  return { id: user.id, email: user.email ?? null };
}

export async function verifyLoginOtp(code: string): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const user = await pendingUser();
    if ("error" in user) return { ok: false, message: user.error };

    const result = await verifyOtp(user.id, code.trim());
    if (!result.ok) {
      switch (result.reason) {
        case "invalid":
          return { ok: false, message: "Incorrect code. Please try again." };
        case "expired":
          return { ok: false, message: "That code has expired. Press \"Send the code again\" for a new one." };
        case "too_many_attempts":
          return { ok: false, message: "Too many incorrect attempts. Press \"Send the code again\" for a new code." };
        case "not_found":
          return { ok: false, message: "No code is waiting. Press \"Send the code again\"." };
      }
    }

    const cookieStore = await cookies();
    cookieStore.delete(PENDING_2FA_COOKIE);
    await grantOtpSession(user.id);
    return { ok: true };
  } catch (err) {
    console.error("[otp] verifyLoginOtp failed:", redactEmails(err instanceof Error ? err.message : "unknown error"));
    return { ok: false, message: "Something went wrong checking the code. Please try again." };
  }
}

export async function verifyRecoveryCode(code: string): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const user = await pendingUser();
    if ("error" in user) return { ok: false, message: user.error };

    const result = await verifyAdminRecoveryCode(user.id, String(code ?? ""));
    if (!result.ok) {
      switch (result.reason) {
        case "invalid":
          return { ok: false, message: "That recovery code isn't valid for this account. Check it and try again." };
        case "expired":
          return { ok: false, message: "That recovery code has expired. Ask the site owner for a new one." };
        case "used":
          return { ok: false, message: "That recovery code has already been used. Ask the site owner for a new one." };
        case "too_many_attempts":
          return { ok: false, message: "Too many wrong recovery codes. Wait 15 minutes, then try again." };
        case "unavailable":
          return {
            ok: false,
            message:
              "Recovery codes aren't switched on yet: the site's database update for them (20261224000000) hasn't been applied. Ask the site owner.",
          };
      }
    }

    const cookieStore = await cookies();
    cookieStore.delete(PENDING_2FA_COOKIE);
    await grantOtpSession(user.id);
    if (user.email) {
      const to = user.email;
      after(async () => {
        const notice = await sendRecoveryUsedNotice(to, new Date());
        if (!notice.sent && !notice.skipped) console.error("[otp] recovery-code notice not sent:", notice.error);
      });
    }
    return { ok: true };
  } catch (err) {
    console.error("[otp] verifyRecoveryCode failed:", redactEmails(err instanceof Error ? err.message : "unknown error"));
    return { ok: false, message: "Something went wrong checking the recovery code. Please try again." };
  }
}

async function grantPending2fa(userId: string) {
  const token = createPending2faToken(userId);
  const cookieStore = await cookies();
  cookieStore.set(PENDING_2FA_COOKIE, token, otpSessionCookieOptions(PENDING_2FA_TTL_SECONDS));
}

async function grantOtpSession(userId: string) {
  const token = createOtpSessionToken(userId);
  const cookieStore = await cookies();
  cookieStore.set(OTP_SESSION_COOKIE, token, otpSessionCookieOptions(OTP_SESSION_TTL_SECONDS));
}
