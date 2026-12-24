// lib/email/transport.ts
//
// The message and result types the sending code speaks, and the one
// provider that sends: Brevo (lib/email/brevo.ts). Server-only.
//
//   BREVO_API_KEY set   -> every outgoing email goes through Brevo (the
//                          outbox and the admin login code);
//   unset               -> getSender() is null: nothing is sent; the
//                          outbox records "not sent" with the reason, and
//                          the login code fails closed in production
//                          (lib/otp-login.ts).
// There is no other provider and no fallback.

import { getBrevoApiKey } from "@/lib/email/config";
import { maskEmail } from "@/lib/email/address";
import { sendBrevoEmail } from "@/lib/email/brevo";

/** The provider's name as administrators see it. */
export const PROVIDER_NAME = "Brevo";

export type OutgoingEmail = {
  from: string;
  to: string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string | null;
  headers?: Record<string, string> | null;
  tags?: { name: string; value: string }[];
};

export type SendResult =
  /** Accepted by Brevo (not "delivered"). `id` may be "" if Brevo returned none. */
  | { ok: true; id: string }
  | {
      ok: false;
      /** True only when nothing was sent (a definite refusal), so sending again can't duplicate it. */
      retryable: boolean;
      /** True when the request may have reached Brevo (timeout, network drop, 5xx). Never retried automatically. */
      outcomeUnknown: boolean;
      status: number | null;
      code: string;
      message: string;
      retryAfterMs?: number;
    };

export type FetchLike = typeof fetch;

/** Sends one email. Brevo documents no idempotency key, so each accepted call is one email. */
export type Sender = (email: OutgoingEmail, options?: { timeoutMs?: number }) => Promise<SendResult>;

export function getSender(): Sender | null {
  const key = getBrevoApiKey();
  return key ? (email, options) => sendBrevoEmail(key, email, undefined, options?.timeoutMs) : null;
}

/**
 * Whether a stored provider_message_id came from Brevo: Brevo's ids look
 * like "<digits>.<digits>@smtp-relay…" (stored without angle brackets).
 * Messages from before the switch to Brevo have ids without "@".
 */
export function isBrevoMessageId(id: string | null | undefined): boolean {
  return Boolean(id && id.includes("@"));
}

const EMAIL_IN_TEXT = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

/** Masks every email address in a provider's error text before it is stored or logged. */
export function redactEmails(text: string): string {
  return text.replace(EMAIL_IN_TEXT, (address) => maskEmail(address));
}
