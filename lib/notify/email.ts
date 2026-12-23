// lib/notify/email.ts
//
// Sends the login OTP by email through Brevo, the site's only email
// provider (lib/email/transport.ts; nothing is sent while BREVO_API_KEY
// or BREVO_FROM_EMAIL is unset). It goes out directly, not
// through the outbox: a login code is only useful for 5 minutes, so it
// is never queued, retried or stored. Resolves to a soft result rather
// than throwing; lib/otp-login.ts decides what a failure means (it fails
// closed). Errors are returned with email addresses masked and the code
// itself removed, because the caller logs them.
//
// Its look (logo, colours, shared footer line) follows Admin > Emails >
// Appearance like every other email; reading that setting is best effort
// and can't delay or stop the code (loadAppearance below). Sender,
// recipient, subject and delivery are unchanged.
import { formatMailbox } from "@/lib/email/address";
import { getDefaultSender } from "@/lib/email/config";
import { getSender, PROVIDER_NAME, redactEmails } from "@/lib/email/transport";
import { appearanceFromRow, DEFAULT_EMAIL_APPEARANCE, type EmailAppearance } from "@/lib/email/appearance";
import { buildOtpEmailHtml, buildOtpEmailText, OTP_BRAND_NAME } from "@/lib/email/otp-template";
import { SITE_URL } from "@/lib/site-url";
import { createServiceClient } from "@/utils/supabase/admin";

// The template moved to lib/email/otp-template.ts (pure, so the
// Appearance page can preview it); re-exported for existing imports.
export { buildOtpEmailHtml, buildOtpEmailText };

const BRAND_NAME = OTP_BRAND_NAME;
/** The appearance read must never hold up a login code. */
const APPEARANCE_TIMEOUT_MS = 3000;

export type EmailResult = { sent: boolean; skipped: boolean; error?: string };

function formatTimestamp(date: Date): string {
  return date.toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }) + " IST";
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

export async function sendOtpEmail(toEmail: string, code: string): Promise<EmailResult> {
  const send = getSender();
  const sender = getDefaultSender();
  if (!send || !sender) return { sent: false, skipped: true };

  const timestamp = formatTimestamp(new Date());
  const look = { appearance: await loadAppearance(), siteUrl: SITE_URL };
  const result = await send({
    // Always shown as the site's name ("Dipak Chatterjee"), from the
    // address in BREVO_FROM_EMAIL, even if that variable has no name part.
    from: formatMailbox(sender.name || BRAND_NAME, sender.address),
    to: [toEmail],
    subject: `${code} is your ${BRAND_NAME} admin verification code`,
    html: buildOtpEmailHtml(code, timestamp, look),
    text: buildOtpEmailText(code, timestamp, look),
    tags: [{ name: "kind", value: "login_code" }],
  });
  if (result.ok) return { sent: true, skipped: false };

  const detail = redactEmails(`${result.code}: ${result.message}`).split(code).join("[code]");
  return { sent: false, skipped: false, error: `${PROVIDER_NAME} ${detail}` };
}
