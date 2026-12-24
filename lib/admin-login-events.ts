// lib/admin-login-events.ts
//
// The audit trail of the second sign-in step (admin_login_events): login
// codes Brevo accepted or refused, codes entered right or wrong, and
// recovery codes issued, used or rejected. Shown to administrators in
// Emails → Settings → "Sign-in codes", and the first place to look when a
// code doesn't arrive.
//
// Never stored here: a code, a hash of one, a full email address (only
// the masked form, e.g. "ab•••@example.com"), a key or a token. Writing is
// best effort for the routine events (a database hiccup must never stop a
// login code), with a console line if it fails. Issuing and using a
// recovery code are recorded by a database trigger instead, in the same
// transaction, so they can't go unrecorded.

import { createServiceClient } from "@/utils/supabase/admin";
import { decodeFailureDetail, loginCodeFailureMessage } from "@/lib/login-code-failure";

export type LoginEventName =
  | "code_sent"
  | "code_send_failed"
  | "code_verified"
  | "code_rejected"
  | "recovery_issued"
  | "recovery_used"
  | "recovery_rejected";

export type LoginEventRow = {
  id: number;
  created_at: string;
  user_id: string | null;
  event: LoginEventName;
  recipient_masked: string | null;
  provider_message_id: string | null;
  detail: string | null;
};

/** Events older than this are deleted when new ones are written. */
const RETENTION_DAYS = 180;

export async function recordLoginEvent(entry: {
  userId: string;
  event: Exclude<LoginEventName, "recovery_issued" | "recovery_used">;
  recipientMasked?: string | null;
  providerMessageId?: string | null;
  detail?: string | null;
}): Promise<void> {
  try {
    const supabase = createServiceClient();
    const { error } = await supabase.from("admin_login_events").insert({
      user_id: entry.userId,
      event: entry.event,
      recipient_masked: entry.recipientMasked?.slice(0, 200) ?? null,
      provider_message_id: entry.providerMessageId?.slice(0, 255) || null,
      detail: entry.detail?.slice(0, 500) ?? null,
    });
    if (error) {
      console.error(`[otp] could not record the ${entry.event} event: ${error.message}`);
      return;
    }
    const cutoff = new Date(Date.now() - RETENTION_DAYS * 86_400_000).toISOString();
    await supabase.from("admin_login_events").delete().lt("created_at", cutoff);
  } catch (err) {
    console.error(`[otp] could not record the ${entry.event} event: ${err instanceof Error ? err.message : "unknown error"}`);
  }
}

const EVENT_LABELS: Record<LoginEventName, string> = {
  code_sent: "Code accepted by Brevo",
  code_send_failed: "Code NOT sent",
  code_verified: "Code entered correctly",
  code_rejected: "Wrong or expired code entered",
  recovery_issued: "Recovery code issued",
  recovery_used: "Signed in with a recovery code",
  recovery_rejected: "Recovery code refused",
};

export function loginEventLabel(event: string): string {
  return EVENT_LABELS[event as LoginEventName] ?? event;
}

/** True for the events an administrator should notice. */
export function isLoginEventProblem(event: string): boolean {
  return event === "code_send_failed" || event === "recovery_rejected" || event === "recovery_used" || event === "recovery_issued";
}

/** The detail line shown under an event: the reason in plain words, then Brevo's own short error. */
export function loginEventDetail(row: Pick<LoginEventRow, "event" | "detail">): string | null {
  if (row.event !== "code_send_failed") return row.detail;
  const { kind, brevoDetail } = decodeFailureDetail(row.detail);
  const first = loginCodeFailureMessage(kind).split(". ")[0];
  return brevoDetail ? `${first}. Brevo said: ${brevoDetail}` : `${first}.`;
}
