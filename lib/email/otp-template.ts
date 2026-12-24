// lib/email/otp-template.ts
//
// The admin login code email (sent by lib/notify/email.ts), moved here
// from there so the Appearance page's preview can render it in the
// browser. Pure: no environment, no I/O.
//
// Its body: the code, when it expires (10 minutes after it was first
// sent; a re-sent email repeats the same code and the same expiry time),
// the warning never to share it. The header and footer come from lib/email/templates.ts, so
// the logo, colours, shared footer line and website link set at
// Admin > Emails > Appearance apply here too. Its name stays "Dipak
// Chatterjee" whatever the sender name is, as before.
//
// Table-based layout with every style inline: the two things email
// clients (Outlook/Gmail/etc.) reliably support, unlike flexbox/grid.
// The page around it (the fluid card, and the optional phone-only
// <style> block that many apps strip) is the shared emailDocument() in
// lib/email/templates.ts, so a fix there reaches this email too.

import {
  emailDocument,
  escapeHtml,
  headerCellHtml,
  resolveLook,
  sharedFooterHtml,
  withTextFooter,
  type EmailLook,
} from "@/lib/email/templates";

export const OTP_BRAND_NAME = "Dipak Chatterjee";
/** Narrower than the other emails' card (lib/email/templates.ts EMAIL_CARD_WIDTH), as before. */
const OTP_CARD_WIDTH = 480;
const CODE_BG = "#f3f4f6";

/** The look, plus when this code expires (e.g. "10:09 AM IST"); without it the email says "in 10 minutes". */
export type OtpEmailOptions = EmailLook & { expiresLabel?: string };

export function buildOtpEmailHtml(code: string, timestamp: string, options: OtpEmailOptions = {}): string {
  const look = resolveLook(options);
  const expiry = options.expiresLabel
    ? `expires at <strong>${escapeHtml(options.expiresLabel)}</strong>`
    : "<strong>expires in 10 minutes</strong>";
  const shared = sharedFooterHtml(look);
  const digits = escapeHtml(code);
  return emailDocument({
    title: `${OTP_BRAND_NAME} admin login code`,
    width: OTP_CARD_WIDTH,
    headerHtml: headerCellHtml({ brandName: OTP_BRAND_NAME, tagline: "Admin Portal", look, padding: "24px 32px" }),
    bodyHtml: `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#1f2937;">
                  A sign-in attempt to the ${OTP_BRAND_NAME} admin dashboard was just made and needs
                  verification. Enter the code below to continue.
                </p>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td align="center" style="background-color:${CODE_BG};border-radius:10px;padding:24px 12px;">
                      <span style="display:inline-block;font-size:36px;line-height:1;font-weight:700;letter-spacing:10px;color:${look.palette.ink};font-family:'Courier New',Courier,monospace;">
                        ${digits}
                      </span>
                    </td>
                  </tr>
                </table>

                <p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:#6b7280;">
                  This code ${expiry} and can only be used once. Never
                  share it with anyone — no one from ${OTP_BRAND_NAME}&rsquo;s office will ever ask you for it.
                  If you didn&rsquo;t request this code, you can safely ignore this email.
                </p>`,
    footerHtml: `<p style="margin:0;font-size:11px;line-height:1.6;color:#9ca3af;">
                  This is an automated message from the ${OTP_BRAND_NAME} admin dashboard — please don&rsquo;t
                  reply to it. Sent ${escapeHtml(timestamp)}.
                </p>${shared ? `\n                ${shared}` : ""}`,
  });
}

export function buildOtpEmailText(code: string, timestamp: string, options: OtpEmailOptions = {}): string {
  const expiry = options.expiresLabel ? `expires at ${options.expiresLabel}` : "expires in 10 minutes";
  return withTextFooter(
    [
      `${OTP_BRAND_NAME} | Admin Portal`,
      "",
      "A sign-in attempt to the admin dashboard was just made and needs verification.",
      "",
      `Your verification code: ${code}`,
      "",
      `This code ${expiry} and can only be used once. Never share it with`,
      "anyone. If you didn't request this code, you can safely ignore this email.",
      "",
      "---",
      `Automated message from the ${OTP_BRAND_NAME} admin dashboard. Sent ${timestamp}.`,
    ].join("\n"),
    resolveLook(options)
  );
}
