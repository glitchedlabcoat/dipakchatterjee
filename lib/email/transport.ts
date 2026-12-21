// lib/email/transport.ts
//
// The provider-neutral side of sending: the message and result types every
// provider client speaks, and the choice of provider. Server-only.
//
// Which provider sends (the cutover switch, read per call):
//   BREVO_API_KEY set   -> Brevo, for every outgoing email (outbox and
//                          the admin login code);
//   only RESEND_API_KEY -> Resend, exactly as before (the rollback path);
//   neither             -> null: nothing is sent; the outbox records
//                          "skipped", and the login code fails closed in
//                          production (lib/otp-login.ts).
// A message is never handed to the other provider automatically: Brevo
// documents no idempotency key, so a cross-provider retry could deliver
// the same email twice.

import { getBrevoApiKey, getResendApiKey } from "@/lib/email/config";
import { maskEmail } from "@/lib/email/address";
import { sendBrevoEmail } from "@/lib/email/brevo";
import { sendEmail as sendResendEmail } from "@/lib/email/resend";

export type EmailProvider = "brevo" | "resend";

export const PROVIDER_LABEL: Record<EmailProvider, string> = { brevo: "Brevo", resend: "Resend" };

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
  /** Accepted by the provider (not "delivered"). `id` may be "" if the provider returned none. */
  | { ok: true; id: string }
  | {
      ok: false;
      /** True when sending the same message again is safe and worth trying. */
      retryable: boolean;
      /** True when the request may have reached the provider (timeout, network drop, 5xx). */
      outcomeUnknown: boolean;
      status: number | null;
      code: string;
      message: string;
      retryAfterMs?: number;
    };

export type FetchLike = typeof fetch;

export type Transport = {
  provider: EmailProvider;
  /**
   * Whether a retry after an unknown outcome is collapsed by the provider
   * into the original send. Resend honours an Idempotency-Key for 24 h;
   * Brevo documents nothing like it, so with Brevo an unknown outcome is
   * never retried automatically (see lib/email/outbox.ts).
   */
  idempotentRetries: boolean;
  send: (email: OutgoingEmail, idempotencyKey: string) => Promise<SendResult>;
};

export function getTransport(): Transport | null {
  const brevoKey = getBrevoApiKey();
  if (brevoKey) {
    return { provider: "brevo", idempotentRetries: false, send: (email) => sendBrevoEmail(brevoKey, email) };
  }
  const resendKey = getResendApiKey();
  if (resendKey) {
    return {
      provider: "resend",
      idempotentRetries: true,
      send: (email, idempotencyKey) => sendResendEmail(resendKey, email, idempotencyKey),
    };
  }
  return null;
}

/** Which provider accepted a stored message: Brevo's message ids contain "@", Resend's are UUIDs. */
export function providerOfMessageId(id: string | null | undefined): EmailProvider | null {
  if (!id) return null;
  return id.includes("@") ? "brevo" : "resend";
}

const EMAIL_IN_TEXT = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

/** Masks every email address in a provider's error text before it is stored or logged. */
export function redactEmails(text: string): string {
  return text.replace(EMAIL_IN_TEXT, (address) => maskEmail(address));
}
