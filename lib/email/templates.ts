// lib/email/templates.ts
//
// HTML + plain-text bodies for every email the site sends (the admin
// login code keeps its own body in lib/email/otp-template.ts, with the
// same header and footer from here). Table layout with inline styles,
// because that's what email clients reliably render.
//
// Appearance (Admin > Emails > Appearance, lib/email/appearance.ts): the
// header's colour, logo and name, the label colour, a shared footer line
// and a website link. Every render function takes it as `appearance`
// (and `siteUrl`, for the link); without it, the original look. Only the
// presentation changes: each email's own text, including the required
// notices in its footer, is fixed here. The plain-text body gets the
// shared footer line and link too, after a "-- " line.
//
// Every interpolated value goes through escapeHtml(). What is
// deliberately never put in any of these emails: a complaint's
// description, phone number, the citizen's email address (in office
// mail), attachment links or anything else from the complaint body.
// Office emails link to the signed-in dashboard instead.

import { formatInZone } from "@/lib/email/schedule";
import {
  DEFAULT_EMAIL_APPEARANCE,
  SITE_LOGO_ALT,
  emailPalette,
  headerLogo,
  logoDisplaySize,
  type EmailAppearance,
  type EmailPalette,
  type HeaderLogo,
} from "@/lib/email/appearance";

const MUTED = "#6b7280";
const TEXT = "#1f2937";
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export type RenderedEmail = { subject: string; html: string; text: string };

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Subject lines are single-line and bounded; CR/LF would start a new header. */
export function cleanSubject(value: string, max = 200): string {
  return value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

/** What every render function accepts besides its own content. */
export type EmailLook = {
  /** Admin > Emails > Appearance; the original look when absent. */
  appearance?: EmailAppearance;
  /** The website: the DC logo's address and the optional link in the footer. */
  siteUrl?: string;
};

export type ResolvedLook = {
  appearance: EmailAppearance;
  palette: EmailPalette;
  /** The header's logo, or null (turned off, or the DC icon with no https siteUrl). */
  logo: HeaderLogo | null;
  /** The website link to show, or null (turned off, or no siteUrl). */
  websiteUrl: string | null;
};

export function resolveLook(look: EmailLook = {}): ResolvedLook {
  const appearance = look.appearance ?? DEFAULT_EMAIL_APPEARANCE;
  return {
    appearance,
    palette: emailPalette(appearance),
    logo: headerLogo(appearance, look.siteUrl),
    websiteUrl: appearance.showWebsiteLink && look.siteUrl ? look.siteUrl : null,
  };
}

function displayHost(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

/**
 * A logo up to this wide (at its chosen size) is an icon, like the DC
 * mark: on the left its cell has a fixed width, so a narrow screen can't
 * squeeze it. A wider uploaded logo may shrink there instead, keeping its
 * shape, and goes above the name on phones (RESPONSIVE_STYLE).
 */
const ICON_LOGO_MAX_WIDTH = 96;

/**
 * The header band's cell: the logo (unless it's turned off) and the name
 * with its label, e.g. "Dipak Chatterjee | Complaint received". The logo
 * sits at the left beside the name, or centred above it. The name always
 * shows, except beside an uploaded logo the administrator says already
 * contains it.
 *
 * The <img> keeps its shape at any width: width and height attributes
 * (Outlook, and the space an app keeps while images are hidden), a CSS
 * width with max-width:100% and height:auto, so if it ever has to shrink
 * it shrinks evenly instead of being squeezed sideways. Its alt text ("DC"
 * for the site's DC icon, else the name) and the name written beside it
 * keep the header readable when images are blocked.
 *
 * On a narrow screen the name and label wrap: "|" stays with the label's
 * first word (a no-break space), and on phones that read RESPONSIVE_STYLE
 * the label takes its own line without the "|".
 */
export function headerCellHtml(opts: { brandName: string; tagline: string; look: ResolvedLook; padding?: string }): string {
  const { appearance, palette, logo } = opts.look;
  const showName = !logo || logo.source === "site" || appearance.showBrandName;
  const centred = logo !== null && appearance.logoAlign === "center";
  const name = showName ? `${escapeHtml(opts.brandName)} ` : "";
  const separator = showName ? `<span class="em-sep">|&nbsp;</span>` : "";
  const label = `<span class="em-label" style="color:${palette.label};font-weight:600;">${separator}${escapeHtml(opts.tagline)}</span>`;
  const text = `<p style="margin:0;font-size:18px;line-height:1.3;color:${palette.onHeader};font-weight:700;${centred ? "text-align:center;" : ""}">
                  ${name}${label}
                </p>`;
  const cellStyle = `background-color:${palette.header};padding:${opts.padding ?? "22px 32px"};`;
  if (!logo) {
    return `<td class="em-header" style="${cellStyle}">
                ${text}
              </td>`;
  }
  const size = logoDisplaySize(logo, appearance.logoSize);
  const alt = logo.source === "site" ? SITE_LOGO_ALT : opts.brandName;
  const img = `<img src="${escapeHtml(logo.url)}" width="${size.width}" height="${size.height}" alt="${escapeHtml(
    alt
  )}" style="display:block;border:0;outline:none;text-decoration:none;width:${size.width}px;max-width:100%;height:auto;color:${
    palette.onHeader
  };font-size:16px;font-weight:700;${centred ? "margin:0 auto;" : ""}" />`;
  if (centred) {
    return `<td class="em-header" align="center" style="${cellStyle}text-align:center;">
                <table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:0 auto;"><tr>
                  <td align="center" style="padding-bottom:10px;">${img}</td>
                </tr></table>
                ${text}
              </td>`;
  }
  const logoCell =
    size.width <= ICON_LOGO_MAX_WIDTH
      ? `<td class="em-logo" width="${size.width}" style="width:${size.width}px;vertical-align:middle;padding-right:14px;">${img}</td>`
      : `<td class="em-stack em-stack-logo" style="vertical-align:middle;padding-right:14px;">${img}</td>`;
  const textCell = `<td${size.width <= ICON_LOGO_MAX_WIDTH ? "" : ` class="em-stack"`} style="vertical-align:middle;">${text}</td>`;
  return `<td class="em-header" style="${cellStyle}">
                <table role="presentation" cellpadding="0" cellspacing="0"><tr>
                  ${logoCell}
                  ${textCell}
                </tr></table>
              </td>`;
}

/** The shared footer line and website link, under an email's own footer text; "" when neither is set. */
export function sharedFooterHtml(look: ResolvedLook): string {
  const parts: string[] = [];
  if (look.appearance.footerText) {
    parts.push(
      `<p style="margin:10px 0 0;font-size:12px;line-height:1.6;color:${MUTED};">${escapeHtml(look.appearance.footerText).replace(
        /\n/g,
        "<br />"
      )}</p>`
    );
  }
  if (look.websiteUrl) {
    parts.push(
      `<p style="margin:10px 0 0;font-size:12px;line-height:1.6;"><a href="${escapeHtml(look.websiteUrl)}" style="color:${
        look.palette.ink
      };">${escapeHtml(displayHost(look.websiteUrl))}</a></p>`
    );
  }
  return parts.join("\n");
}

/** The plain-text body with the shared footer line and website link after a "-- " line (unchanged when neither is set). */
export function withTextFooter(text: string, look: ResolvedLook): string {
  const lines = [look.appearance.footerText, look.websiteUrl].filter((line): line is string => Boolean(line));
  if (lines.length === 0) return text;
  return `${text.replace(/\s+$/, "")}\n\n-- \n${lines.join("\n")}`;
}

function paragraph(html: string, extra = ""): string {
  return `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:${TEXT};${extra}">${html}</p>`;
}

function smallText(html: string): string {
  return `<p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:${MUTED};">${html}</p>`;
}

function button(href: string, label: string, palette: EmailPalette): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px;"><tr><td style="background-color:${palette.header};border-radius:8px;">
<a href="${escapeHtml(href)}" style="display:inline-block;padding:12px 20px;font-size:14px;font-weight:600;color:${palette.onHeader};text-decoration:none;">${escapeHtml(label)}</a>
</td></tr></table>`;
}

function referenceBox(reference: string, palette: EmailPalette): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;"><tr>
<td align="center" style="background-color:#f3f4f6;border-radius:10px;padding:20px 12px;">
<span style="display:block;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:${MUTED};margin-bottom:6px;">Reference number</span>
<span style="display:inline-block;font-size:26px;line-height:1.2;font-weight:700;letter-spacing:2px;color:${palette.ink};font-family:'Courier New',Courier,monospace;">${escapeHtml(reference)}</span>
</td></tr></table>`;
}

/** The card's width on a wide screen: 560 px, or 480 px for the login code. */
export const EMAIL_CARD_WIDTH = 560;

/**
 * Phones only, and optional: email apps that read a <style> block (Gmail
 * with a Google account, Apple Mail, Outlook's apps, Samsung Email…) get
 * tighter spacing, the header's label on its own line, a wide uploaded
 * logo above the name, and a table that fits. Apps that ignore it still
 * get a card that fits the screen and a logo that keeps its shape, from
 * the inline styles alone. Wider screens never match, so the desktop
 * layout is unchanged.
 */
export const RESPONSIVE_STYLE = `<style>
      @media only screen and (max-width:480px) {
        .em-outer { padding:16px 8px !important; }
        .em-header { padding:18px 20px !important; }
        .em-body { padding:24px 20px !important; }
        .em-footer { padding:14px 20px 20px !important; }
        .em-logo { padding-right:12px !important; }
        .em-sep { display:none !important; }
        .em-label { display:block !important; }
        .em-stack { display:block !important; width:auto !important; padding-right:0 !important; }
        .em-stack-logo { padding-bottom:10px !important; }
        .em-cell { padding:8px 4px !important; letter-spacing:0 !important; }
      }
    </style>`;

/**
 * The page every email shares: a grey background, and a white card of at
 * most `width` px (EMAIL_CARD_WIDTH) holding the header band, the body and
 * the footer. The card is fluid, width 100% with a max-width, so it fits a
 * phone's screen without the email app having to squeeze it; Outlook for
 * Windows, which ignores max-width, gets a fixed-width table around it
 * instead (the [if mso] comments, which other apps ignore).
 */
export function emailDocument(opts: {
  title: string;
  /** The header band's <td> (headerCellHtml). */
  headerHtml: string;
  bodyHtml: string;
  /** Everything inside the footer cell. */
  footerHtml: string;
  width?: number;
}): string {
  const width = opts.width ?? EMAIL_CARD_WIDTH;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(opts.title)}</title>
    ${RESPONSIVE_STYLE}
  </head>
  <body style="margin:0;padding:0;background-color:#f4f4f5;font-family:${FONT};">
    <table role="presentation" class="em-outer" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f4f5;padding:32px 16px;">
      <tr>
        <td align="center">
          <!--[if mso]><table role="presentation" width="${width}" align="center" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:${width}px;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
            <tr>
              ${opts.headerHtml}
            </tr>
            <tr>
              <td class="em-body" style="padding:32px;">
                ${opts.bodyHtml}
              </td>
            </tr>
            <tr>
              <td class="em-footer" style="padding:16px 32px 24px;border-top:1px solid #e5e7eb;">
                ${opts.footerHtml}
              </td>
            </tr>
          </table>
          <!--[if mso]></td></tr></table><![endif]-->
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function layout(opts: {
  brandName: string;
  tagline: string;
  title: string;
  bodyHtml: string;
  /** The email's own footer text (its required notices). */
  footerHtml: string;
  look: ResolvedLook;
}): string {
  const shared = sharedFooterHtml(opts.look);
  return emailDocument({
    title: opts.title,
    headerHtml: headerCellHtml({ brandName: opts.brandName, tagline: opts.tagline, look: opts.look }),
    bodyHtml: opts.bodyHtml,
    footerHtml: `<p style="margin:0;font-size:11px;line-height:1.6;color:#9ca3af;">${opts.footerHtml}</p>${shared ? `\n                ${shared}` : ""}`,
  });
}

export type OfficeContact = { email: string | null; address: string | null };

function officeContactHtml(contact: OfficeContact, palette: EmailPalette): string {
  const lines: string[] = [];
  if (contact.email) {
    lines.push(`Email: <a href="mailto:${escapeHtml(contact.email)}" style="color:${palette.ink};">${escapeHtml(contact.email)}</a>`);
  }
  if (contact.address) lines.push(escapeHtml(contact.address).replace(/\r?\n/g, "<br />"));
  if (lines.length === 0) return "";
  return `<p style="margin:0 0 6px;font-size:13px;font-weight:600;color:${TEXT};">Office contact</p>${smallText(lines.join("<br />"))}`;
}

function officeContactText(contact: OfficeContact): string[] {
  const lines: string[] = [];
  if (contact.email) lines.push(`Email: ${contact.email}`);
  if (contact.address) lines.push(contact.address);
  return lines.length ? ["Office contact", ...lines, ""] : [];
}

// ---------------------------------------------------------------------------
// Feature A: citizen confirmation

export function renderComplaintReceipt(
  opts: {
    brandName: string;
    reference: string;
    submittedAt: Date;
    timeZone: string;
    office: OfficeContact;
    siteUrl: string;
  } & EmailLook
): RenderedEmail {
  const look = resolveLook(opts);
  const { palette } = look;
  const when = formatInZone(opts.submittedAt.getTime(), opts.timeZone);
  const subject = cleanSubject(`We received your complaint (${opts.reference})`);

  const bodyHtml = [
    paragraph("Thank you for contacting the office. This email confirms that your complaint has been <strong>received</strong>."),
    referenceBox(opts.reference, palette),
    paragraph(`<strong>Submitted:</strong> ${escapeHtml(when)}`),
    paragraph("Please keep this reference number. Quote it whenever you contact the office about this complaint."),
    paragraph(
      "This is an acknowledgement of receipt only. It does not mean the complaint has been reviewed, and it does not guarantee any particular outcome or response time. If the office needs more information, it may contact you using the details you provided.",
      `color:${MUTED};font-size:14px;`
    ),
    officeContactHtml(opts.office, palette),
  ].join("\n");

  const footerHtml = `You are receiving this because this email address was entered on the complaint form at ${escapeHtml(
    opts.siteUrl.replace(/^https?:\/\//, "")
  )}. If that wasn't you, you can ignore this email. This is an automated message; please don&rsquo;t share your reference number with anyone you don&rsquo;t trust.`;

  const text = [
    `${opts.brandName} | Complaint received`,
    "",
    "Thank you for contacting the office. This email confirms that your complaint has been received.",
    "",
    `Reference number: ${opts.reference}`,
    `Submitted: ${when}`,
    "",
    "Please keep this reference number. Quote it whenever you contact the office about this complaint.",
    "",
    "This is an acknowledgement of receipt only. It does not mean the complaint has been reviewed, and it does not guarantee any particular outcome or response time. If the office needs more information, it may contact you using the details you provided.",
    "",
    ...officeContactText(opts.office),
    "---",
    `You are receiving this because this email address was entered on the complaint form at ${opts.siteUrl.replace(/^https?:\/\//, "")}. If that wasn't you, you can ignore this email.`,
  ].join("\n");

  return {
    subject,
    html: layout({ brandName: opts.brandName, tagline: "Complaint received", title: subject, bodyHtml, footerHtml, look }),
    text: withTextFooter(text, look),
  };
}

// ---------------------------------------------------------------------------
// Feature B: office notification

export function renderOfficeNotification(
  opts: {
    brandName: string;
    reference: string;
    submittedAt: Date;
    timeZone: string;
    adminUrl: string;
    attachmentCount: number;
    phoneProvided: boolean;
    emailProvided: boolean;
  } & EmailLook
): RenderedEmail {
  const look = resolveLook(opts);
  const { palette } = look;
  const when = formatInZone(opts.submittedAt.getTime(), opts.timeZone);
  const subject = cleanSubject(`New complaint ${opts.reference}`);
  const contact = [opts.phoneProvided ? "phone number" : null, opts.emailProvided ? "email address" : null].filter(Boolean);
  const contactLine = contact.length ? `The citizen left a ${contact.join(" and ")}.` : "The citizen left no contact details.";
  const attachments =
    opts.attachmentCount === 0 ? "No attachments." : `${opts.attachmentCount} attachment${opts.attachmentCount === 1 ? "" : "s"}.`;

  const bodyHtml = [
    paragraph("A new complaint was submitted through the website."),
    referenceBox(opts.reference, palette),
    paragraph(`<strong>Submitted:</strong> ${escapeHtml(when)}`),
    paragraph(`${escapeHtml(contactLine)} ${escapeHtml(attachments)}`, `color:${MUTED};font-size:14px;`),
    button(opts.adminUrl, "Open in the dashboard", palette),
    smallText(
      "The details are only in the dashboard, which requires you to sign in. They are not included in this email on purpose."
    ),
  ].join("\n");

  const text = [
    `${opts.brandName} | New complaint`,
    "",
    "A new complaint was submitted through the website.",
    "",
    `Reference number: ${opts.reference}`,
    `Submitted: ${when}`,
    `${contactLine} ${attachments}`,
    "",
    `Open in the dashboard (sign-in required): ${opts.adminUrl}`,
    "",
    "The details are only in the dashboard. They are not included in this email on purpose.",
  ].join("\n");

  return {
    subject,
    html: layout({
      brandName: opts.brandName,
      tagline: "Office notification",
      title: subject,
      bodyHtml,
      footerHtml: "Automated notification from the website's complaint form. Turn it off under Admin &gt; Emails &gt; Settings.",
      look,
    }),
    text: withTextFooter(text, look),
  };
}

// ---------------------------------------------------------------------------
// Feature C: unresolved-complaint reminder

export type ReminderItem = { reference: string; submittedAt: Date; adminUrl: string };

function ageLabel(submittedAt: Date, now: Date): string {
  const days = Math.floor((now.getTime() - submittedAt.getTime()) / (24 * 60 * 60 * 1000));
  if (days <= 0) return "less than a day old";
  return `${days} day${days === 1 ? "" : "s"} old`;
}

export function renderReminder(
  opts: {
    brandName: string;
    items: ReminderItem[];
    total: number;
    now: Date;
    timeZone: string;
    complaintsUrl: string;
    scheduleLabel: string;
  } & EmailLook
): RenderedEmail {
  const look = resolveLook(opts);
  const { palette } = look;
  const { items, total } = opts;
  const subject =
    total === 0
      ? "Reminder: no unresolved complaints"
      : `Reminder: ${total} unresolved complaint${total === 1 ? "" : "s"}`;

  const rowsHtml = items
    .map((item) => {
      const when = formatInZone(item.submittedAt.getTime(), opts.timeZone);
      return `<tr>
<td class="em-cell" style="padding:10px 8px;border-bottom:1px solid #e5e7eb;font-family:'Courier New',Courier,monospace;font-size:14px;font-weight:700;color:${palette.ink};white-space:nowrap;">
<a href="${escapeHtml(item.adminUrl)}" style="color:${palette.ink};">${escapeHtml(item.reference)}</a></td>
<td class="em-cell" style="padding:10px 8px;border-bottom:1px solid #e5e7eb;font-size:13px;color:${TEXT};">${escapeHtml(when)}</td>
<td class="em-cell" style="padding:10px 8px;border-bottom:1px solid #e5e7eb;font-size:13px;color:${MUTED};white-space:nowrap;">${escapeHtml(ageLabel(item.submittedAt, opts.now))}</td>
</tr>`;
    })
    .join("\n");

  const more = total > items.length ? total - items.length : 0;

  const bodyHtml =
    total === 0
      ? [
          paragraph("There are <strong>no unresolved complaints</strong> right now. Nothing needs your attention."),
          button(opts.complaintsUrl, "Open complaints", palette),
        ].join("\n")
      : [
          paragraph(
            `There ${total === 1 ? "is" : "are"} <strong>${total} unresolved complaint${total === 1 ? "" : "s"}</strong> that ${
              total === 1 ? "has" : "have"
            } not been marked resolved and ${total === 1 ? "has" : "have"} not expired.`
          ),
          `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;border-collapse:collapse;">
<tr><th class="em-cell" align="left" style="padding:6px 8px;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:${MUTED};">Reference</th>
<th class="em-cell" align="left" style="padding:6px 8px;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:${MUTED};">Submitted</th>
<th class="em-cell" align="left" style="padding:6px 8px;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:${MUTED};">Age</th></tr>
${rowsHtml}
</table>`,
          more > 0 ? smallText(`…and ${more} more in the dashboard.`) : "",
          button(opts.complaintsUrl, "Open complaints", palette),
          smallText("Each reference opens that complaint in the dashboard, which requires you to sign in."),
        ].join("\n");

  const textLines =
    total === 0
      ? ["There are no unresolved complaints right now. Nothing needs your attention.", "", `Complaints: ${opts.complaintsUrl}`]
      : [
          `There ${total === 1 ? "is" : "are"} ${total} unresolved complaint${total === 1 ? "" : "s"}:`,
          "",
          ...items.map(
            (item) =>
              `- ${item.reference} | submitted ${formatInZone(item.submittedAt.getTime(), opts.timeZone)} | ${ageLabel(
                item.submittedAt,
                opts.now
              )}\n  ${item.adminUrl}`
          ),
          ...(more > 0 ? ["", `...and ${more} more in the dashboard.`] : []),
          "",
          `All complaints (sign-in required): ${opts.complaintsUrl}`,
        ];

  const text = [`${opts.brandName} | Reminder`, "", ...textLines, "", "---", `Schedule: ${opts.scheduleLabel}`].join("\n");

  return {
    subject,
    html: layout({
      brandName: opts.brandName,
      tagline: "Complaint reminder",
      title: subject,
      bodyHtml,
      footerHtml: `Scheduled reminder (${escapeHtml(opts.scheduleLabel)}). Change or turn it off under Admin &gt; Emails &gt; Settings.`,
      look,
    }),
    text: withTextFooter(text, look),
  };
}

// ---------------------------------------------------------------------------
// Admin-written messages (compose, reply) and the test email

/** Plain text in, escaped HTML out: paragraphs on blank lines, <br> on single newlines. */
export function textToHtml(body: string): string {
  return body
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => paragraph(escapeHtml(block).replace(/\n/g, "<br />")))
    .join("\n");
}

export function renderPlainMessage(opts: { brandName: string; subject: string; body: string } & EmailLook): RenderedEmail {
  const look = resolveLook(opts);
  const subject = cleanSubject(opts.subject);
  return {
    subject,
    html: layout({
      brandName: opts.brandName,
      tagline: "Office",
      title: subject,
      bodyHtml: textToHtml(opts.body),
      footerHtml: `Sent by ${escapeHtml(opts.brandName)}&rsquo;s office.`,
      look,
    }),
    text: withTextFooter(opts.body.replace(/\r\n?/g, "\n"), look),
  };
}

/**
 * Tells an admin that a one-time recovery code was used to sign in to
 * their account (lib/notify/email.ts sendRecoveryUsedNotice). It names
 * the time only: never the code, the address or anything else about the
 * sign-in.
 */
export function renderRecoveryNotice(opts: { brandName: string; usedAt: string } & EmailLook): RenderedEmail {
  const look = resolveLook(opts);
  const subject = cleanSubject(`A recovery code was used to sign in to the ${opts.brandName} admin dashboard`);
  const used = `A one-time recovery code was used to sign in to your ${opts.brandName} admin dashboard account on ${opts.usedAt}, instead of an emailed login code.`;
  const action = "If this was you, there is nothing to do. If it wasn't, change your password now and tell the site owner.";
  return {
    subject,
    html: layout({
      brandName: opts.brandName,
      tagline: "Security notice",
      title: subject,
      bodyHtml: [paragraph(escapeHtml(used)), paragraph(escapeHtml(action))].join("\n"),
      footerHtml: `This is an automated security notice from the ${escapeHtml(opts.brandName)} admin dashboard. Please don&rsquo;t reply to it.`,
      look,
    }),
    text: withTextFooter([used, "", action].join("\n"), look),
  };
}

export function renderTestEmail(
  opts: {
    brandName: string;
    sentAt: Date;
    timeZone: string;
    /** The provider sending it ("Brevo"), named so the test shows which one works. */
    providerName?: string | null;
  } & EmailLook
): RenderedEmail {
  const look = resolveLook(opts);
  const when = formatInZone(opts.sentAt.getTime(), opts.timeZone);
  const via = opts.providerName ? `sending through ${opts.providerName} works` : "sending works";
  const subject = "Test email from the website dashboard";
  return {
    subject,
    html: layout({
      brandName: opts.brandName,
      tagline: "Test",
      title: subject,
      bodyHtml: [
        paragraph("This is a test email sent from Admin &gt; Emails &gt; Settings."),
        paragraph(`If you can read this, ${escapeHtml(via)}. Sent ${escapeHtml(when)}.`),
      ].join("\n"),
      footerHtml: "Only a signed-in dashboard administrator can send this test, and only to their own address.",
      look,
    }),
    text: withTextFooter(
      ["This is a test email sent from Admin > Emails > Settings.", "", `If you can read this, ${via}. Sent ${when}.`].join("\n"),
      look
    ),
  };
}
