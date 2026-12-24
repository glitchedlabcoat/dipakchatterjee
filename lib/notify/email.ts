// lib/notify/email.ts
//
// Sends the login OTP by email through Brevo, the site's only email
// provider (lib/email/transport.ts; nothing is sent while BREVO_API_KEY
// or BREVO_FROM_EMAIL is unset). It goes out directly, not
// through the outbox: a login code is only useful for 10 minutes, so it
// is never queued or stored as an email. Resolves to a soft result rather
// than throwing; lib/otp-login.ts decides what a failure means (it fails
// closed). Errors are returned with email addresses masked and the code
// itself removed, because the caller logs them.
//
// A blip at Brevo (no answer, a 5xx, an answer from its edge rather than
// its API, a rate limit) is tried once more within the same request,
// after a short pause: repeating a login-code email is harmless, because
// it carries the same code (24 Dec 2026: one refused attempt used to end
// the sign-in). A definite refusal from Brevo's API (key, IP, credits,
// sender) is not retried.
//
// Its look (logo, colours, shared footer line) follows Admin > Emails >
// Appearance like every other email; reading that setting is best effort
// and can't delay or stop the code (loadAppearance below). Sender,
// recipient, subject and delivery are unchanged.
import { formatMailbox } from "@/lib/email/address";
import { getDefaultSender } from "@/lib/email/config";
import { getSender, PROVIDER_NAME, redactEmails, type SendResult } from "@/lib/email/transport";
import { appearanceFromRow, DEFAULT_EMAIL_APPEARANCE, type EmailAppearance } from "@/lib/email/appearance";
import { buildOtpEmailHtml, buildOtpEmailText, OTP_BRAND_NAME } from "@/lib/email/otp-template";
import { escapeHtml } from "@/lib/email/templates";
import { isWorthRetrying } from "@/lib/login-code-failure";
import { SITE_URL } from "@/lib/site-url";
import { createServiceClient } from "@/utils/supabase/admin";

// The template moved to lib/email/otp-template.ts (pure, so the
// Appearance page can preview it); re-exported for existing imports.
export { buildOtpEmailHtml, buildOtpEmailText };

const BRAND_NAME = OTP_BRAND_NAME;
/** The appearance read must never hold up a login code. */
const APPEARANCE_TIMEOUT_MS = 3000;
/** Per attempt; two attempts and the pause stay under 20 seconds. */
const OTP_SEND_TIMEOUT_MS = 8000;
const OTP_SEND_ATTEMPTS = 2;
const OTP_RETRY_PAUSE_MS = 1500;

type Failure = Extract<SendResult, { ok: false }>;

export type EmailResult = {
  sent: boolean;
  skipped: boolean;
  /** Masked, code removed: safe to log. */
  error?: string;
  /** Brevo's message id when it accepted the email. */
  messageId?: string;
  /** How many times Brevo was asked. */
  attempts?: number;
  /** The last refusal, for classifying it (lib/login-code-failure.ts). */
  failure?: Failure;
};

function formatTimestamp(date: Date): string {
  return date.toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }) + " IST";
}

/** "10:09 AM IST" */
export function formatIstTime(date: Date): string {
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) + " IST";
}

/**
 * Admin > Emails > Appearance, for the code's header and footer. Best
 * effort: any failure (no email_settings row, its migration not applied,
 * the database slow or down) gives the original look, never an error, so
 * the login code is sent exactly as it would be without this.
 */
async function loadAppearance(): Promise<EmailAppearance> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<EmailAppearance>((resolve) => {
    timer = setTimeout(() => resolve(DEFAULT_EMAIL_APPEARANCE), APPEARANCE_TIMEOUT_MS);
  });
  const read = (async () => {
    try {
      const { data, error } = await createServiceClient()
        .from("email_settings")
        .select("*")
        .eq("id", "default")
        .maybeSingle();
      return error || !data ? DEFAULT_EMAIL_APPEARANCE : appearanceFromRow(data);
    } catch {
      return DEFAULT_EMAIL_APPEARANCE;
    }
  })();
  try {
    return await Promise.race([read, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * @param expiresAt when this code stops working (shown in the email, so a
 *   re-sent copy of the same code shows the same time)
 */
export async function sendOtpEmail(toEmail: string, code: string, expiresAt?: Date): Promise<EmailResult> {
  const send = getSender();
  const sender = getDefaultSender();
  if (!send || !sender) return { sent: false, skipped: true };

  const timestamp = formatTimestamp(new Date());
  const look = {
    appearance: await loadAppearance(),
    siteUrl: SITE_URL,
    expiresLabel: expiresAt ? formatIstTime(expiresAt) : undefined,
  };
  const email = {
    // Always shown as the site's name ("Dipak Chatterjee"), from the
    // address in BREVO_FROM_EMAIL, even if that variable has no name part.
    from: formatMailbox(sender.name || BRAND_NAME, sender.address),
    to: [toEmail],
    subject: `${code} is your ${BRAND_NAME} admin verification code`,
    html: buildOtpEmailHtml(code, timestamp, look),
    text: buildOtpEmailText(code, timestamp, look),
    tags: [{ name: "kind", value: "login_code" }],
  };

  let last: Failure | null = null;
  let attempts = 0;
  for (let i = 0; i < OTP_SEND_ATTEMPTS; i++) {
    if (i > 0) await pause(OTP_RETRY_PAUSE_MS);
    attempts++;
    const result = await send(email, { timeoutMs: OTP_SEND_TIMEOUT_MS });
    if (result.ok) return { sent: true, skipped: false, messageId: result.id, attempts };
    last = result;
    if (!isWorthRetrying(result)) break;
  }

  const failure = last as Failure;
  const detail = redactEmails(`${failure.code}: ${failure.message}`).split(code).join("[code]");
  const tries = attempts > 1 ? ` (${attempts} attempts)` : "";
  return { sent: false, skipped: false, error: `${PROVIDER_NAME} ${detail}${tries}`, failure, attempts };
}

/**
 * Tells an admin that a recovery code was just used to sign in to their
 * account. Best effort (Brevo may be the reason a recovery code was
 * needed): the audit trail in admin_login_events is the record.
 */
export async function sendRecoveryUsedNotice(toEmail: string, when: Date): Promise<EmailResult> {
  const send = getSender();
  const sender = getDefaultSender();
  if (!send || !sender) return { sent: false, skipped: true };
  const at = formatTimestamp(when);
  const lines = [
    `A one-time recovery code was used to sign in to your ${BRAND_NAME} admin dashboard account on ${at}, instead of an emailed login code.`,
    "If this was you, there is nothing to do. If it wasn't, change your password now and tell the site owner.",
  ];
  const result = await send(
    {
      from: formatMailbox(sender.name || BRAND_NAME, sender.address),
      to: [toEmail],
      subject: `A recovery code was used to sign in to the ${BRAND_NAME} admin dashboard`,
      html: `<!doctype html><html lang="en"><body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2937;">${lines
        .map((line) => `<p style="font-size:15px;line-height:1.6;">${escapeHtml(line)}</p>`)
        .join("")}</body></html>`,
      text: lines.join("\n\n"),
      tags: [{ name: "kind", value: "security_notice" }],
    },
    { timeoutMs: OTP_SEND_TIMEOUT_MS }
  );
  if (result.ok) return { sent: true, skipped: false, messageId: result.id, attempts: 1 };
  return { sent: false, skipped: false, error: `${PROVIDER_NAME} ${redactEmails(`${result.code}: ${result.message}`)}`, failure: result, attempts: 1 };
}
