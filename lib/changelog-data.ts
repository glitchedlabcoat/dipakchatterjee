// lib/changelog-data.ts
//
// Structured source for the admin dashboard's Changelogs tab
// (app/admin/(protected)/changelogs/page.tsx). CHANGELOG.md/CHANGELOG.txt
// remain the canonical engineering record (Keep a Changelog format, root
// causes, exact file lists) and are NOT replaced by this file — they're
// written for a developer. This file exists because that developer-facing
// prose can't be mechanically turned into something a non-technical admin
// would want to read: every entry here pairs the same underlying change
// with a `simple` (plain English, "what changed and how to use it") and an
// `advanced` (technical: root cause, per-task files touched) side, so the
// dashboard can toggle between them instantly with no re-fetch. Each
// `advanced.changes[]` item carries its own optional `files` list — the
// specific file(s) that one task touched — rather than one flat
// all-files-at-the-bottom list, so a reader can see what changed next to
// why. Newest first. Dates are the version's actual ship date.
//
// Adding a new entry: prepend it to CHANGELOG_ENTRIES (and add the matching
// dated section to CHANGELOG.md/CHANGELOG.txt) — per the standing changelog
// convention, don't self-reference the commit that introduces the entry,
// since amending would immediately invalidate the reference.

import { reportLinksFor, type ReportLinkItem } from "@/lib/reports/registry";

export type ChangelogChangeType = "added" | "changed" | "fixed" | "security";

export interface ChangelogEntry {
  version: string;
  date: string; // YYYY-MM-DD
  title: string;
  simple: {
    // A single string renders as one paragraph. An array is for an entry
    // that bundles multiple distinct updates (e.g. "First... Second...
    // Third...") — each item renders as its own separated paragraph
    // instead of being mashed into one dense wall of text.
    summary: string | string[];
    tutorial?: string[];
  };
  advanced: {
    rootCause?: string;
    changes: { type: ChangelogChangeType; text: string; files?: string[] }[];
  };
  // Long-form documents that belong to the entry (an audit's reports),
  // listed under it in both views and opened as dashboard pages. Built
  // with reportLinksFor() from lib/reports/registry.ts: links only, no report text.
  reports?: ReportLinkItem[];
}

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    version: "v1.34.0",
    date: "2026-12-24",
    title: "Sign-in code as six digit boxes, with fixes for High Contrast and voice control",
    simple: {
      summary: [
        "The sign-in code page now shows six boxes, one for each digit, instead of one text box. Type the code, or paste it straight from the email: spaces and words around the code are ignored. On a phone the number keypad opens, and the phone can offer the code from the email. Only digits go in. A stray letter changes nothing, and the page says why. Pressing Enter before all six digits are in says how many are still missing. If a code is refused, the field is selected again, so the next code can be typed straight over it.",
        "The code itself works exactly as before: six digits, valid for 10 minutes, the same limit on attempts, the same \"Send the code again\" and the same recovery codes.",
        "Two fixes for people who use accessibility settings. With Windows High Contrast turned on, the digits no longer pile up in the first box, and the box being typed in is outlined. The heading \"Enter your verification code\" is now the field's name, so voice control and screen readers use the same words that are on the screen.",
      ],
      tutorial: [
        "Sign in as usual. After the password, type or paste the 6-digit code from the email.",
        "To change one digit, click or tap its box and type the new digit. The Left and Right arrow keys move between boxes.",
      ],
    },
    advanced: {
      rootCause:
        "The six-box input itself was committed before this entry, without a changelog entry of its own; this entry records it together with the review fixes. Review findings: (1) Forced colors (Windows High Contrast): the browser repaints an input's color and caret-color, so the transparent text of the real input, which lies over the six boxes, was drawn in the system text colour. Headless Chromium with forcedColors \"active\" showed the typed digits and the native caret over box 1. Forced colors also drop box-shadow, so the active box's ring, the only sign of where the next digit goes, disappeared. (2) Label in name (WCAG 2.5.3): the field's name was a hidden label, \"6-digit code\", while the visible heading said \"Enter your verification code\". (3) The rule that refuses a stray key refused any change that contained something other than a digit and didn't add digits, so a formatted code such as \"654 321\" autofilled or dictated over a full code was refused as \"digits only\". Security review: no findings.",
      changes: [
        {
          type: "added",
          text: "Six-box code input, OtpCodeInput, used by the sign-in code page. There is one real <input>: type=\"text\" with inputMode=\"numeric\", autoComplete=\"one-time-code\", pattern=\"[0-9]{6}\", required, aria-describedby pointing to the help text and the message area, and aria-invalid when a code was refused or a hint shows. It lies over six aria-hidden boxes with transparent text and caret, at 16 px so iOS doesn't zoom, so screen readers meet one field. The boxes show the digits, the active box (saffron border and ring, with a caret when empty) and a refused code (red borders). Typing takes digits only, never more than six; a stray key changes nothing and shows \"The code is digits only (0–9).\" A paste takes the digits from the pasted text: a full code replaces the field, a shorter one goes in at the caret, and a paste with no digits shows a hint. Left/Right move one box, Home and End go to the first box and the end, a click or tap selects that box's digit, and Enter with an incomplete code says how many digits are missing. Hints and server errors share one role=\"alert\" message area. After a refused code the field is focused with the code selected. Unchanged: code length, server checks (verifyLoginOtp), the 30-second resend cooldown, the recovery-code form, the loading state and the navigation on success. The code isn't logged, put in a URL or used in a message.",
          files: ["components/admin/OtpCodeInput.tsx", "app/admin/verify-otp/VerifyOtpForm.tsx"],
        },
        {
          type: "fixed",
          text: "Forced colors: the input has forced-color-adjust: none, so its text and caret stay transparent. In forced colors only, the active or selected boxes get a 2 px Highlight outline, and an empty active box's drawn caret uses CanvasText. The boxes themselves still follow the system colours. Checked in headless Chromium at 390 px, dark scheme, with forced colors off and on: no digits over box 1, the active box outlined, and normal mode unchanged.",
          files: ["components/admin/OtpCodeInput.tsx"],
        },
        {
          type: "fixed",
          text: "Label in name: the visible heading \"Enter your verification code\" is now the field's <label for=\"otp\">, and the hidden \"6-digit code\" label is gone. The accessibility tree shows textbox \"Enter your verification code\". \"6-digit code\" is still announced through the help text (aria-describedby). Clicking the heading focuses the field.",
          files: ["app/admin/verify-otp/VerifyOtpForm.tsx"],
        },
        {
          type: "fixed",
          text: "Typing and paste rules moved into lib/otp-input.ts, which doesn't touch the page: typedCode() and pastedCode(). A change that contains something other than a digit is now refused only when it loses digits or leaves the code unchanged, so a stray letter, even over a selected digit, still never deletes a digit, while \"654 321\" over a full code becomes 654321.",
          files: ["lib/otp-input.ts", "components/admin/OtpCodeInput.tsx"],
        },
        {
          type: "added",
          text: "Tests:\n- typing and deleting digits, at most six, a leading 0 kept;\n- a letter or other key never changes the code (at the end, over a selected digit, over the whole code, a space, \"e\");\n- autofilled or dictated text keeps its digits, including a formatted code over a full code;\n- a paste takes the digits, and a whole code (or more) replaces the field;\n- a shorter paste goes in at the selection, never past six digits;\n- a paste without digits changes nothing.\nAlso checked in headless Chromium at 320, 360, 412 and 1280 px: every typing, paste, keyboard, click and refused-code step, and no digits in the browser console.",
          files: ["tests/unit/otp-input.test.ts", "tests/unit/reports.test.ts"],
        },
      ],
    },
  },
  {
    version: "v1.33.0",
    date: "2026-12-24",
    title: "Emails fit phones: the DC logo keeps its shape, and the header and spacing tighten on small screens",
    simple: {
      summary: [
        "On a phone (Gmail's Android app), the DC logo at the top of every email looked squeezed: as tall as it should be but too narrow. The email's white card was a fixed width that the email app had to cram onto the screen, and the logo's column got squeezed with it. The card now adapts to the screen, the logo's column can't be squeezed, and the logo always keeps its shape. This covers every email the site sends, including login codes and recovery notices.",
        "On phones the header is also tidier: the name on one line and the label (for example \"Admin Portal\") on the next, without a stray \"|\" at the end of a line, with less empty space around the card and the text. On a computer the emails look exactly as before.",
        "The small round picture beside the sender's name in the inbox (a letter \"D\" or a grey figure today) isn't part of the email, so the email can't change it. Each person's email app picks it. For your own Gmail, you can save the sender in Google Contacts with the DC picture; showing it to everyone needs the BIMI steps already in the email guide. Nothing in the domain's settings was changed.",
      ],
      tutorial: [
        "To see the phone layout: Emails > Appearance, then switch the preview to phone width.",
        "To see the DC picture beside the sender in your own Gmail: open Google Contacts, add mail@janatardipak.com with the name Dipak Chatterjee, and set its photo to the DC picture linked on Emails > Appearance (https://janatardipak.com/email-assets/dc-avatar-512.png). Only your Google account sees it.",
      ],
    },
    advanced: {
      rootCause:
        "Email card and logo cell on narrow screens. Every email's card was <table width=\"560\" style=\"width:560px;max-width:100%\"> (480 for the login code). It doesn't shrink in a browser, which overflows instead (by up to 272 px at 320 px wide), but Gmail's Android app fits it to the screen. The header's logo cell had no width of its own, and the <img> had a fixed CSS height (height:48px) with max-width:100%. When the name and label wrap, the table's automatic layout gives the logo cell less than 48 px, so the image lost width but kept its height. Reproduced in headless Chromium by fitting the card to the viewport: the login code's DC mark rendered 39.5 x 48 px at 384 px wide (0.82 of its shape, as in the owner's Gmail screenshot) and 21 x 48 px (0.44) in the receipt at 320 px. The header text also wrapped with the \"|\" left at the end of the first line. The inbox avatar is outside the email: Gmail shows a BIMI logo, a Google Account photo or the reader's own contact photo, else a letter. mail@janatardipak.com has none of these: no BIMI (DMARC p=none, no record, no certificate), and no Google Account, since there's no Workspace and no MX at the root, so the address can't receive the sign-up code.",
      changes: [
        {
          type: "fixed",
          text: "Shared email page, emailDocument() in lib/email/templates.ts, now used by every email including the login code. The card is fluid, width:100% with max-width 560 px (480 px for the login code). Outlook for Windows, which ignores max-width, keeps the fixed width through a table in [if mso] comments. The logo cell has a fixed width for any logo up to 96 px wide (the DC icon at 32, 48 or 64 px). The <img> keeps its width and height attributes but its CSS is now width:…px;max-width:100%;height:auto, so it can only shrink evenly. A wider uploaded logo has no fixed cell and may shrink evenly beside the name. The header's \"|\" is joined to the label by a no-break space. Measured in headless Chromium with all seven emails, five Appearance settings and widths 320-1280 px: no distorted logo and no overflow (before: 148 of 210 measurements failed). Desktop screenshots (800 and 1280 px) are pixel-identical for the default DC icon, apart from sub-pixel anti-aliasing on two letters of some labels.",
          files: ["lib/email/templates.ts", "lib/email/otp-template.ts"],
        },
        {
          type: "added",
          text: "Phone styles as an optional extra: one <style> block in <head>, @media only screen and (max-width:480px), one class per rule with !important. It gives tighter padding (outer 16/8 px, header 18/20 px, body 24/20 px), the label on its own line without the \"|\", a wide uploaded logo stacked above the name, and the reminder table's cells tightened. Gmail with a Google account, Apple Mail, Outlook's apps and Samsung Email read it. Apps that strip it still get the fluid card and an undistorted logo. In those, the reminder's three-column table can be up to about 60 px wider than the card below 380 px wide. Checked under the live dashboard CSP in the Appearance preview's sandboxed frame: the phone layout at the 380 px preview width, the desktop layout at the wide width, the logo 48 x 48 in both, and no CSP messages.",
          files: ["lib/email/templates.ts"],
        },
        {
          type: "added",
          text: "Avatar picture for a contact photo: public/email-assets/dc-avatar-512.png. It is the same DC mark (lib/brand-mark.tsx) on the default header navy (#151F33), 512 x 512 px, with the letters at 80% scale so a circular crop never cuts them, written by scripts/export-email-logo.tsx. No email uses it, since an email can't set the inbox avatar. Emails > Appearance explains the difference between the email's logo and the inbox picture, links the picture, and notes the phone layout. docs/email-system.md has \"The picture beside the sender\": what Gmail, Apple Mail, Outlook and Yahoo show, and why this address has no photo. The BIMI steps are unchanged, including checking every sender before any DMARC change. DNS was read only and nothing changed.",
          files: [
            "public/email-assets/dc-avatar-512.png",
            "scripts/export-email-logo.tsx",
            "lib/email/appearance.ts",
            "app/admin/(protected)/emails/appearance/EmailAppearanceForm.tsx",
            "docs/email-system.md",
          ],
        },
        {
          type: "added",
          text: "Tests:\n- every email's fluid card and Outlook fallback width;\n- the fixed logo cell at 32, 48 and 64 px;\n- an image that can only shrink evenly (no fixed CSS height);\n- \"|\" joined to the label;\n- the layout classes;\n- a wide uploaded logo without a fixed cell;\n- the phone styles only inside the 480 px query, one class per rule;\n- one <style>, in <head>;\n- the avatar file (512 px PNG, checksum), linked from no email.",
          files: ["tests/unit/email-logo.test.ts", "tests/unit/email-appearance.test.ts", "tests/unit/reports.test.ts"],
        },
      ],
    },
  },
  {
    version: "v1.32.0",
    date: "2026-12-24",
    title: "A more reliable email logo, the recovery notice in the house style, and a confirmation before signing out",
    simple: {
      summary: [
        "Some emails showed a broken picture where the DC logo should be. The logo's address and the picture itself checked out: it opens over https without signing in, for the image fetchers Gmail, Outlook and Yahoo use, and it's a standard PNG. What can still make it look broken is an email app that hides pictures until you allow them, or an email app that kept a failed copy. The logo is now a plain image file at a new address, the most dependable kind for email apps and untouched by any earlier failure. It's exactly the same picture as before, the browser-tab icon's DC.",
        "The email an admin gets when a recovery code is used to sign in now has the same header, logo and footer as every other email, and follows Emails > Appearance. The Appearance page previews it too (seven emails now) and has short steps for changing the logo.",
        "Pressing Sign out in the dashboard now asks first: \"Sign out of the admin dashboard?\", and says what signing back in will take. \"Stay signed in\" is the default. Closing the tab still shows the browser's own warning, whose wording websites can't change.",
        "The logo some inboxes show beside the sender's name (called BIMI) doesn't appear because the domain doesn't qualify yet. Nothing in the domain's settings was changed; the steps the owner would need are in the email guide.",
      ],
      tutorial: [
        "To change the email logo: Emails > Appearance. Tick or untick \"Show a logo in emails\", pick a size and a position, check the preview, and press Save. To see it in a real inbox, send yourself a test email from Emails > Settings.",
        "If an email shows a broken picture where the logo is, allow pictures for that email (\"Display images\" in Gmail, \"Download pictures\" in Outlook). The name is always written beside it, so the email still says who it's from.",
        "To sign out: press Sign out, then Sign out again in the box that opens. \"Stay signed in\", Escape, or a click outside the box keeps you signed in.",
      ],
    },
    advanced: {
      rootCause:
        "Email logo: the broken image could not be reproduced, and no email showing it was available (the only logo emails sent since v1.30.0 were login codes, which aren't stored). On 24 Dec, https://janatardipak.com/email-logo.png answered HTTP 200 image/png in 0.1-0.3 s, without cookies or sign-in, for GET and HEAD and for the user agents of Gmail's image proxy, Outlook and Yahoo. It is a 192 x 192, 8-bit RGBA PNG of 3,494 bytes, byte-identical to the local build. www and http redirect (301) to it, and there's no AAAA record to send IPv6 fetchers elsewhere. Every email's HTML has one absolute https <img> with width, height and alt. Render keeps no request logs on this plan, and its app logs show no error for the logo since it went live. That leaves three likely causes: (1) the reader's email app hiding remote images (Outlook for new senders, Gmail on \"Ask before displaying external images\", Thunderbird), which shows a broken-picture box with \"DC\"; (2) an image proxy keeping a failed fetch of that address; (3) the less usual way it was served: a Next.js route through proxy.ts, sent in chunks without a Content-Length, with max-age=0, must-revalidate, Vary on Next's router headers, and a CSP header. Separately, the recovery-code notice (v1.31.0) was bare HTML without the shared header, so it had no logo and ignored Appearance. Inbox logo (BIMI): never published, and the domain doesn't qualify: DMARC is p=none, and there is no SVG Tiny PS logo, no VMC/CMC certificate and no default._bimi record.",
      changes: [
        {
          type: "fixed",
          text: "The email logo is a static file, public/email-assets/dc-logo-192.png, at a new address (SITE_LOGO_PATH), so no earlier cached failure applies. It is byte-identical to the image used since v1.30.0 (sha256 de6dc003…). Source and target formats: the drawing is lib/brand-mark.tsx, which also renders the tab icon (app/icon.tsx, PNG 32/48 px; public/favicon.ico is an ICO holding those two PNGs, and ICO isn't an email format). The email copy is a PNG, 8-bit RGBA, 192 x 192 px, 3.5 KB, written by scripts/export-email-logo.tsx (npm run email:logo, with --check). It is served as a plain file: Content-Length, Cache-Control public, max-age=86400 (next.config.ts), no Vary, outside proxy.ts. Emails sent before v1.32.0 keep working: /email-logo.png still serves the same image.",
          files: [
            "public/email-assets/dc-logo-192.png",
            "scripts/export-email-logo.tsx",
            "package.json",
            "lib/email/appearance.ts",
            "next.config.ts",
            "proxy.ts",
            "app/email-logo.png/route.tsx",
            "lib/brand-mark.tsx",
          ],
        },
        {
          type: "fixed",
          text: "The recovery-code notice is rendered by the shared templates (renderRecoveryNotice): the same header, logo, colours and footer as every email, following the saved Appearance (on/off, size, position). It still names only the time, never the code or anything else about the sign-in.",
          files: ["lib/email/templates.ts", "lib/notify/email.ts"],
        },
        {
          type: "changed",
          text: "Emails > Appearance previews all seven kinds of email (the recovery notice added) and gains three steps for changing the logo, plus a note on email apps that hide pictures.",
          files: ["app/admin/(protected)/emails/appearance/EmailAppearanceForm.tsx"],
        },
        {
          type: "added",
          text: "Sign-out confirmation: a native modal <dialog> (role alertdialog, labelled and described) titled \"Sign out of the admin dashboard?\". With 2FA on it says signing back in needs the password and an emailed one-time code, or an owner-issued recovery code if email is down; with 2FA off, the email address and password. \"Stay signed in\" has the focus and is the default. Escape, that button or a click on the backdrop changes nothing. \"Sign out\" runs the existing logoutAdmin() (Supabase session and dashboard cookie), disarms the tab-close warning and goes to /admin/login. If that fails, the dialog stays open and says so. Session expiry, the inactivity sign-out and the browser's tab-close warning are unchanged.",
          files: ["components/admin/SignOutButton.tsx", "lib/admin-sign-out.ts", "components/admin/AdminSidebar.tsx", "app/admin/(protected)/layout.tsx"],
        },
        {
          type: "changed",
          text: "BIMI check (DNS read only, nothing changed). Brevo is aligned: DKIM brevo1/brevo2, and return path mail.janatardipak.com with SPF include:spf.brevo.com. The previous provider's records are still published: resend._domainkey, and SPF and MX on send.janatardipak.com. There's no MX or SPF at the root; DMARC is p=none with reports to Brevo. docs/email-system.md lists the owner's steps: confirm senders from the DMARC reports and remove the Resend records if unused; then DMARC v=DMARC1; p=quarantine; pct=100; rua=mailto:rua@dmarc.brevo.com; an SVG Tiny PS logo; a VMC/CMC for Gmail; and default._bimi TXT v=BIMI1; l=…; a=…. Display is never guaranteed: each inbox provider decides.",
          files: ["docs/email-system.md"],
        },
        {
          type: "added",
          text: "Tests: the logo file (PNG, 192 px, RGBA, checksum), all seven emails with the logo on, off, small, large and centred (absolute https, width, height, alt, the name as text, nothing in the plain text), the proxy matcher and cache header, the recovery notice through Brevo, and the sign-out copy and state rules. A headless Chromium run of the real dialog passed 19 checks: focus, Escape, backdrop, Enter, Tab, failure, success and 2FA-off wording.",
          files: [
            "tests/unit/email-logo.test.ts",
            "tests/unit/admin-sign-out.test.ts",
            "tests/unit/otp-brevo.test.ts",
            "tests/unit/email-appearance.test.ts",
            "tests/unit/reports.test.ts",
          ],
        },
      ],
    },
  },
  {
    version: "v1.31.0",
    date: "2026-12-24",
    title: "Admin sign-in survives email trouble: clear reasons, same-code resend, recovery codes",
    simple: {
      summary: [
        "On the morning of 24 December, an admin couldn't sign in because the emailed login code never came. Brevo, the email service, was having an outage, and it refused all three attempts to send the code. The sign-in page made this worse: it showed a meaningless error, then a page saying a code had been sent when none had.",
        "Sign-in now says exactly what happened. After the password, you always land on the code page, which shows where the code went (partly hidden, e.g. ab•••@example.com) and until when, or, if it couldn't be sent, why in plain words: for example \"Brevo isn't responding right now\", with a link to Brevo's status page.",
        "Codes last 10 minutes instead of 5. \"Send the code again\" now repeats the same code, so whichever email arrives first works and a late one is never \"incorrect\". A short hiccup at Brevo is retried once automatically.",
        "If codes can't be delivered at all, the owner can create a one-time recovery code for an admin. The admin still needs their password, and two-step sign-in stays on. Each recovery code works once, for one account, and expires. Creating one needs the owner's own database access, and every code issued or used is recorded.",
        "Emails > Settings has a new \"Sign-in codes (2FA)\" list: whether Brevo accepted each login code, why one wasn't sent, and every recovery code issued or used. The codes themselves are never stored or shown.",
      ],
      tutorial: [
        "If a code doesn't arrive: read the message on the code page, wait a minute, check spam, then press \"Send the code again\". It repeats the same code.",
        "If codes can't get through (the page says Brevo isn't responding or is refusing): the owner runs `npm run admin:recovery-code -- --email <admin's address>` from the site's folder, on a computer with the Supabase command-line tool signed in. It prints a code like XXXXX-XXXXX-XXXXX-XXXXX, shown once. Give it to the admin by phone or in person. They enter their password, then choose \"Can't get the email? Use a recovery code\".",
        "The database update for recovery codes, the sign-in list and same-code resend (20261224000000_admin_login_resilience.sql) was applied to the live database on 24 Dec 2026 at 10:52, so all three work now.",
        "Don't switch two-step sign-in off to get in: use a recovery code.",
      ],
    },
    advanced: {
      rootCause:
        "Upstream: Brevo's incident \"Multiple Service Impacted\" (status.brevo.com, from 2026-12-24 03:16 UTC = 08:46 IST; transactional delivery, SMTP relay and the public API affected). Render logs show the site tried three times and Brevo accepted none. At 09:58:01 IST it didn't answer in 10 s; at 09:58:48 it returned HTTP 503; at 09:59:34 it returned a bare HTTP 403 from its edge. Domain authentication was intact (brevo-code TXT, DKIM brevo1/brevo2, DMARC p=none), and the sender is the verified `Dipak Chatterjee <mail@janatardipak.com>`. The app made it a lockout. requestLoginOtp threw, and Next.js replaces a thrown message in production, so the admin saw a generic error. The unsent code row stayed and counted toward the 30-second cooldown, so the second sign-in got \"cooldown\": a pending-2FA cookie and \"A 6-digit code was sent\", with nothing sent. A new code silently invalidated any delayed earlier one. No send outcome was recorded anywhere. The only documented way in was switching 2FA off.",
      changes: [
        {
          type: "fixed",
          text: "Expected failures are returned, never thrown, so production can't hide them. After the password step, the admin always lands on /admin/verify-otp, which shows the server's record: masked recipient, sent at, valid until, or the reason in plain words (lib/login-code-failure.ts classifies Brevo's answer: unavailable, IP not authorised, key refused, account, sender, rate limit, not configured). A sessionStorage hand-over carries the message when the audit table isn't there yet.",
          files: [
            "app/admin/login/actions.ts",
            "app/admin/login/LoginForm.tsx",
            "app/admin/verify-otp/page.tsx",
            "app/admin/verify-otp/VerifyOtpForm.tsx",
            "lib/login-code-failure.ts",
            "lib/login-code-notice.ts",
          ],
        },
        {
          type: "fixed",
          text: "A code Brevo definitely refused is deleted at once, so a quick second try sends again instead of reporting a cooldown for an email that never existed. A timeout keeps the code, because Brevo may still deliver it.",
          files: ["lib/otp-login.ts"],
        },
        {
          type: "changed",
          text: "One valid code, re-sent rather than replaced. While a code has at least 3 of its 10 minutes left, \"Send the code again\" repeats the same code with the same expiry. It is kept AES-256-GCM-encrypted under a key derived from APP_ENCRYPTION_KEY and bound to the account; only its HMAC is checked. Expiry is 10 minutes (the NIST SP 800-63B maximum, up from 5), and the email states the time. The pending-2FA cookie also lasts 10 minutes.",
          files: ["lib/otp.ts", "lib/otp-login.ts", "lib/otp-session.ts", "lib/email/otp-template.ts", "lib/notify/sms.ts"],
        },
        {
          type: "changed",
          text: "Login-code sends get two attempts of 8 seconds each, with a 1.5-second pause, for a Brevo blip: a timeout, a 5xx, an edge answer without Brevo's JSON, or a 429. Repeating is harmless because the email carries the same code. Definite API refusals (401, 402, JSON 403, sender) are not retried. sendBrevoEmail takes a per-call timeout; the outbox's 10 s and its duplicate-safety rules are unchanged.",
          files: ["lib/notify/email.ts", "lib/email/brevo.ts", "lib/email/transport.ts"],
        },
        {
          type: "added",
          text: "Audit trail admin_login_events: code accepted (with Brevo's message id), not sent (with the reason), entered right or wrong, and recovery codes issued, used or refused. It holds no code, no hash and no full address, and is kept 180 days. It's shown in Emails > Settings > Sign-in codes (2FA), and logged on Render as [otp] lines, including successes.",
          files: ["lib/admin-login-events.ts", "app/admin/(protected)/emails/settings/SignInActivity.tsx", "app/admin/(protected)/emails/settings/page.tsx"],
        },
        {
          type: "security",
          text: "Owner-issued recovery codes (admin_recovery_codes): 20 Crockford base32 characters (100 bits), stored as SHA-256 only. Each is single use, claimed by compare-and-set, works for one admin, and expires after 30 minutes by default (5 to 1440). Issued by scripts/issue-admin-recovery-code.ts through the owner's linked Supabase CLI, or as SQL for the dashboard; the code is printed only in the owner's terminal. A trigger records each issue and use in the same transaction. Five wrong codes in 15 minutes lock recovery for that account, and the account is emailed a notice on use. The password is still required, 2FA stays on, and nothing secret is in the repository.",
          files: [
            "lib/admin-recovery-code.ts",
            "scripts/issue-admin-recovery-code.ts",
            "package.json",
            "lib/otp-login.ts",
            "lib/notify/email.ts",
          ],
        },
        {
          type: "added",
          text: "Migration 20261224000000_admin_login_resilience.sql (additive, re-runnable, one transaction): admin_otp_codes gains code_ciphertext, last_sent_at and send_count; it creates admin_login_events and admin_recovery_codes (RLS on, no client access) and the audit trigger. Applied to the live database on 2026-12-24 at 10:52 IST and verified (columns present, RLS on, no client grants, trigger enabled). Without it, the code falls back to the original columns: sign-in works with every other fix, recovery reports \"not switched on yet\", and nothing is recorded.",
          files: ["supabase/migrations/20261224000000_admin_login_resilience.sql", "types/database.types.ts"],
        },
        {
          type: "added",
          text: "Tests reproducing the 24 Dec sequence: a 503, then a bare 403 and a timeout, each retried once; the refused code deleted, with no phantom cooldown; a timeout's code kept and re-sent. Also covered: same-code resend and its 3-minute cut-off, classification and messages, nothing sensitive in the logs or the audit trail, recovery codes (single use, per account, expiry, lock-out, normalising, SQL that can't be bent by its input), encryption tamper checks, and behaviour before the migration. Full suite 317/317; tsc, ESLint and next build clean. docs/email-system.md has a new section, \"If login codes don't arrive\".",
          files: ["tests/unit/otp-brevo.test.ts", "tests/unit/login-recovery.test.ts", "tests/unit/reports.test.ts", "docs/email-system.md"],
        },
      ],
    },
  },
  {
    version: "v1.30.0",
    date: "2026-12-23",
    title: "The site's DC icon as the email logo, with on/off and position controls",
    simple: {
      summary: [
        "Every email the site sends now shows the site's own \"DC\" icon, the same one as in the browser tab, at the top of the email next to the name. No upload is needed. This covers complaint receipts, office notifications, reminders, messages and replies, test emails and login codes.",
        "Emails > Appearance can turn the logo off, put it at the left beside the name or centred above it, change its size, or replace it with an uploaded logo. Removing the upload goes back to the DC icon, and Restore defaults puts back the DC icon at the left, at medium size.",
        "If an email app blocks images, the email still reads normally: the name stays written out as text and the picture keeps its space.",
        "The logo some inboxes show next to the sender's name (BIMI) was checked: the DC icon doesn't qualify yet, and it would need DNS and email-policy changes by the owner. Nothing was changed there.",
      ],
      tutorial: [
        "The DC icon appears in every email from this update on, with nothing to do.",
        "The database update behind the on/off switch and the position (20261223020000_email_logo_controls.sql) was applied to the live database on 23 Dec 2026, so every logo control on Emails > Appearance works. The saved look didn't change: the logo stays on, at the left.",
        "Emails > Appearance > Logo: tick or untick \"Show a logo in emails\", pick a size and a position, check the preview, then press Save.",
      ],
    },
    advanced: {
      rootCause:
        "v1.29.0 showed no logo in emails unless an administrator uploaded one, and a logo could only sit at the left. The site already has a mark, the DC tab icon (app/icon.tsx), but only as 32 and 48 px tab-icon images, too small for an email header on high-density screens.",
      changes: [
        {
          type: "changed",
          text: "The DC drawing (saffron #C1832B, bold, 0.625 x size, tight letter spacing) moved unchanged from app/icon.tsx to lib/brand-mark.tsx, and app/icon.tsx now calls it. The built /icon/32 and /icon/48 PNGs are byte-identical to before.",
          files: ["lib/brand-mark.tsx", "app/icon.tsx"],
        },
        {
          type: "added",
          text: "/email-logo.png: the same drawing as a 192 px PNG (next/og ImageResponse, force-static, prerendered at build time), loaded by email apps from the site's https address and shown at 32-64 px so it stays sharp on high-density screens.",
          files: ["app/email-logo.png/route.tsx"],
        },
        {
          type: "changed",
          text: "Email header: with no upload, headerLogo() returns the DC icon at the site's https address (no logo if that address isn't https). Alt text is \"DC\" for the icon and the name for an upload; the image has a fixed width and height, display:block and an alt-text colour, so a blocked image leaves a readable header. The DC icon always keeps the name as text beside it (show-name applies to uploads only). Centred uses an align=center table with margin:0 auto, the logo above the name. Plain-text bodies have no logo. Applies to every email through the shared header: receipts, notifications, reminders, compose, replies, test emails and the login code.",
          files: ["lib/email/appearance.ts", "lib/email/templates.ts"],
        },
        {
          type: "added",
          text: "email_settings.appearance_logo_enabled (boolean, default true) and appearance_logo_align (NULL = left, or 'center'), in migration 20261223020000_email_logo_controls.sql (additive, re-runnable; applied to the live database on 2026-12-23 at 14:33 IST, with the defaults: on, left). Validated with the rest of the appearance on save and re-checked on load. Before the migration, the page shows a notice and disables the two controls; saveEmailAppearance() retries without the two columns when they hold their defaults, and refuses off or centred with a message naming the migration.",
          files: [
            "supabase/migrations/20261223020000_email_logo_controls.sql",
            "app/admin/(protected)/emails/actions.ts",
            "app/admin/(protected)/emails/appearance/page.tsx",
            "types/database.types.ts",
          ],
        },
        {
          type: "added",
          text: "Emails > Appearance: a \"Show a logo in emails\" switch, the logo in use in the preview box with where it comes from (the site's DC icon or your upload), an optional upload, \"Remove uploaded logo (use the DC icon again)\", size and position choices (disabled while the logo is off), a note on blocked images, and Restore defaults = DC icon, left, medium. Documented in docs/email-system.md.",
          files: ["app/admin/(protected)/emails/appearance/EmailAppearanceForm.tsx", "docs/email-system.md"],
        },
        {
          type: "added",
          text: "BIMI (the inbox logo) checked; nothing changed. The favicon is a 32/48 px PNG on a transparent background, while BIMI needs a square SVG Tiny PS file, DMARC at quarantine or reject with pct=100 (janatardipak.com is at p=none), and for Gmail a VMC or CMC certificate. No DNS or DMARC record was touched; the owner's steps and the domain-wide effect of a stricter DMARC policy are in docs/email-system.md.",
          files: ["docs/email-system.md"],
        },
        {
          type: "added",
          text: "Unit tests for the default DC icon in every email and the login code, logo off, centred markup, the name beside the DC icon versus an upload, the https-only logo address, reads before the migration, refused values, and saving before the migration (defaults retried, off/centred refused). Full suite 297/297 passing.",
          files: ["tests/unit/email-appearance.test.ts", "tests/unit/email-boundaries.test.ts", "tests/unit/otp-brevo.test.ts"],
        },
      ],
    },
  },
  {
    version: "v1.29.0",
    date: "2026-12-23",
    title: "Full Bengali post titles, Bengali language markup, and email appearance controls",
    simple: {
      summary: [
        "Post pages now use the whole Bengali headline as the page title in search results and when shared, instead of cutting it short. Post titles and text are marked as Bengali so search engines and screen readers read them correctly. Nothing in existing posts was changed or translated.",
        "Each post has a language (Bengali by default) and an optional English headline that you write yourself. It shows under the Bengali headline on the post page. Nothing is ever translated automatically, and a blank English headline is never shown.",
        "Settings > Search snippet has a new, optional Homepage title. Left blank, the homepage keeps its current title. The final wording for the homepage title and the hero headline still needs to come from the owner.",
        "A new Emails > Appearance page sets the logo, header and accent colours, footer text and website link for every email the site sends: complaint receipts, office notifications, reminders, messages and replies, test emails and login codes. It has a live preview. Until you save, every email looks exactly as before.",
      ],
      tutorial: [
        "The two database updates these features need were applied to the live database on 23 Dec 2026. Nothing changes for visitors until you use the new settings: every post stays Bengali, the homepage title stays blank, and emails keep their current look.",
        "To add an English headline: open a post, keep the language on Bengali, and fill in \"English headline (optional)\". Choose English as the language only for a post written in English.",
        "To set a homepage title: Settings > Search snippet > Homepage title. Leave it blank to keep the current one.",
        "To change how emails look: Emails > Appearance. Upload a PNG, JPG or GIF logo (up to 1 MB), pick colours, add footer text if you like, check the preview, then press Save. Discard changes goes back to what's saved; Restore defaults fills in the original look and needs Save.",
        "The name is written চট্টোপাধ্যায় in Bengali, as the existing posts already do, and \"Chatterjee\" in English.",
      ],
    },
    advanced: {
      rootCause:
        "R-06: post <title> went through truncateTitle() (about 31 characters plus \"...\"), so a 109-character median Bengali headline lost most of its words in search results; v1.27.0 kept that for <title> while og:title got the full headline. R-09: <html lang=\"en\"> was the only language signal, so Bengali headlines, bodies and excerpts were declared English. The emails had a fixed navy/saffron look with no logo and no way to change it from the dashboard.",
      changes: [
        {
          type: "changed",
          text: "R-06: post pages use postHeadline(): the full headline on one line (\"Update\" when there is none), for both <title> (plus the layout's \" - {site title}\" suffix) and og:title. lib/truncate-title.ts is removed (it had no other users). Reverses the shortened <title> kept in v1.27.0.",
          files: ["lib/social-metadata.ts", "app/(site)/posts/[id]/page.tsx", "lib/truncate-title.ts"],
        },
        {
          type: "added",
          text: "R-06: optional site_settings.home_title (1-120 characters), edited in Settings > Search snippet, used as the homepage's absolute <title> and og:title. Blank keeps the site title, as before. No wording was invented; the hero headline stays in Settings > Landing, now with neutral help text.",
          files: [
            "app/(site)/page.tsx",
            "app/admin/(protected)/settings/SeoSnippetForm.tsx",
            "app/admin/(protected)/settings/actions.ts",
            "app/admin/(protected)/settings/page.tsx",
            "app/admin/(protected)/settings/LandingForm.tsx",
          ],
        },
        {
          type: "added",
          text: "R-09 (Bengali-first content, English interface): new lib/content-language.ts. <html lang=\"en\"> stays because the navigation, forms, dates and admin are English. Post headlines, bodies and card excerpts carry lang from posts.language (Bengali unless explicitly \"en\"); the hero and About text get lang=\"bn\" when their script is Bengali; og:locale is bn_IN or en_IN per post. The English headline is marked lang=\"en\". No hreflang or og:locale:alternate: there are no translated pages.",
          files: [
            "lib/content-language.ts",
            "lib/post-cards.ts",
            "components/posts/PostsFeed.tsx",
            "components/posts/NotableWorksArchive.tsx",
            "components/HeroBio.tsx",
            "components/DesktopHero.tsx",
            "app/(site)/about/page.tsx",
          ],
        },
        {
          type: "added",
          text: "posts.language ('bn' | 'en', default 'bn') and posts.title_en (optional, 1-200 characters, admin-written, used only on Bengali posts), in the post form. Saving keeps working before the migration while the defaults are kept; a non-default value is refused with \"needs a database update\" (lib/missing-column.ts detects PGRST204/42703 for the named columns).",
          files: [
            "supabase/migrations/20261223000000_post_language_and_home_title.sql",
            "app/admin/(protected)/posts/PostForm.tsx",
            "app/admin/(protected)/posts/actions.ts",
            "lib/missing-column.ts",
            "types/database.types.ts",
          ],
        },
        {
          type: "added",
          text: "Email appearance: lib/email/appearance.ts (structured values only: logo URL/key/size, logo size, show-name flag, #RRGGBB header and accent, plain footer text up to 300 characters, website-link flag; validated on save and again on load), stored in new email_settings.appearance_* columns. A shared header (logo with the name as alt text) and footer (escaped text, optional website link) in lib/email/templates.ts apply to receipts, notifications, reminders, compose, replies, test emails and the login code (now in lib/email/otp-template.ts). Text colours are picked for contrast automatically. Plain-text bodies get the footer after a \"-- \" line. With the defaults the emails look exactly as before. Provider, sender, delivery, webhooks and authentication are unchanged.",
          files: [
            "supabase/migrations/20261223010000_email_appearance.sql",
            "lib/email/appearance.ts",
            "lib/email/templates.ts",
            "lib/email/otp-template.ts",
            "lib/email/settings.ts",
            "lib/email/outbox.ts",
            "lib/notify/email.ts",
            "types/database.types.ts",
          ],
        },
        {
          type: "added",
          text: "Admin > Emails > Appearance: logo upload (PNG/JPG/GIF, 1 MB, 16-4000 px, to site-media/email-logo/), size, colours with hex fields, footer text, website link, a sandboxed live preview of all six emails (HTML/plain text, phone width), Save / Discard changes / Restore defaults, and instructions. saveEmailAppearance() checks requireAdmin(), accepts only a logo at r2PublicUrl(its key) under the email-logo folder, and deletes the replaced logo; unsaved uploads are deleted by the page.",
          files: [
            "app/admin/(protected)/emails/appearance/page.tsx",
            "app/admin/(protected)/emails/appearance/EmailAppearanceForm.tsx",
            "app/admin/(protected)/emails/actions.ts",
            "app/admin/(protected)/emails/shared.tsx",
            "docs/email-system.md",
          ],
        },
        {
          type: "changed",
          text: "Name spelling: চট্টোপাধ্যায় in Bengali (the spelling 260 of 302 published posts already use) and \"Chatterjee\" in English. No post was rewritten, and nothing in this change introduces another Bengali spelling.",
        },
        {
          type: "added",
          text: "Unit tests for the language helpers, full headlines and homepage title, the og:locale per post, the card language, email appearance (defaults identical, stored values re-checked, escaping, required notices, readable colours, logo sizing), the appearance action (validation, logo origin, replaced-logo deletion, access) and the login code's look. The card test now expects R-05's excerpt limit (140 characters including the \"…\"). Full suite 291/291 passing.",
          files: [
            "tests/unit/content-language.test.ts",
            "tests/unit/email-appearance.test.ts",
            "tests/unit/email-boundaries.test.ts",
            "tests/unit/otp-brevo.test.ts",
            "tests/unit/post-cards.test.ts",
            "tests/unit/social-metadata.test.ts",
          ],
        },
      ],
    },
  },
  {
    version: "v1.28.0",
    date: "2026-12-23",
    title: "Bengali descriptions and excerpts stay readable",
    simple: {
      summary: [
        "Descriptions and post excerpts now remove Markdown formatting and stop at Bengali word boundaries, so the text shown in search and on cards stays readable.",
        "The same snippet helper is used for post and phase previews, post cards, the homepage feed, and the About description.",
      ],
      tutorial: [
        "No new setting is needed. Continue writing post and phase text in the admin as usual.",
        "The sitemap and social previews were handled in v1.27.0; submit the sitemap in Search Console and refresh the most-shared post previews in Facebook's Sharing Debugger if you have not done so yet.",
      ],
    },
    advanced: {
      rootCause:
        "The previous snippet helper flattened whitespace and truncated at an ASCII space. It did not remove Markdown, and the feed and archive each had a separate character-slicing excerpt that could split Bengali conjuncts or vowel signs.",
      changes: [
        {
          type: "changed",
          text: "R-05: lib/page-descriptions.ts now exports plainTextSnippet(), which removes common Markdown syntax, normalizes whitespace, and truncates with Intl.Segmenter word boundaries (grapheme fallback for an unusually long first word). Post descriptions and social previews, the About description, phase previews, archive cards and the homepage PostsFeed all use it. The duplicate PostsFeed excerpt was removed.",
          files: [
            "lib/page-descriptions.ts",
            "lib/social-metadata.ts",
            "app/(site)/posts/[id]/page.tsx",
            "app/(site)/about/page.tsx",
            "app/(site)/phases/[id]/page.tsx",
            "lib/post-cards.ts",
            "components/posts/PostsFeed.tsx",
            "tests/unit/page-descriptions.test.ts",
          ],
        },
      ],
    },
  },
  {
    version: "v1.27.0",
    date: "2026-12-23",
    title: "Posts share as themselves, a sitemap with every post, archive pages with their own address, and lighter image loading",
    simple: {
      summary: [
        "Sharing a post on Facebook, WhatsApp or X now shows that post: its own headline, the start of its text, its Thumbnail Image and its own link. Before, every shared link looked like the homepage. The About, Notable People, Notable Works, Complaints and Privacy pages also share with their own title and link.",
        "The sitemap that tells Google which pages exist (janatardipak.com/sitemap.xml) now lists every published post, 302 today, each with the date it last changed, and the Complaints page. Before, it listed 5 pages and no posts.",
        "Each page of the Notable Works archive (page 2, page 3 and so on) now has its own address and its own title, such as \"Notable Works — Page 2\", so Google can list each one. An address past the last page shows \"Page not found\". A mistyped one, or ?page=1, goes to the archive's first page.",
        "Pictures further down a page now load only as a visitor scrolls towards them, and the portrait at the top of the homepage loads first. Pages need less data when they open, which matters most on phones.",
      ],
      tutorial: [
        "Submit the sitemap once in Google Search Console: open Sitemaps, enter sitemap.xml and choose Submit. The site is already verified there.",
        "Facebook keeps old previews. For the posts shared most often, open Facebook's Sharing Debugger (developers.facebook.com/tools/debug), paste the post's address and choose \"Scrape Again\". Do this once per post.",
        "A post's shared picture is its Thumbnail Image (on the post's edit page). A post without one shares its first photo, and a post with neither shares the homepage portrait.",
        "Nothing to set up: editing, publishing or unpublishing a post updates the sitemap straight away.",
      ],
    },
    advanced: {
      rootCause:
        "Next merges metadata shallowly, and no public page set openGraph, so every page inherited the (site) layout's object, including url: SITE_URL, type \"website\" and the hero image: a shared post carried the homepage's og:url, og:title and og:image (twitter:* mirror Open Graph). app/sitemap.ts listed 5 fixed pages stamped with the request time, with changefreq/priority and no posts. /notable-works parsed ?page= leniently (parseInt, clamped to 1-1000) and declared /notable-works the canonical of every page, so pages 2-26 were duplicates of page 1, and junk or out-of-range values answered 200. React's server renderer preloads every <img> that isn't loading=\"lazy\" or fetchPriority=\"low\": the live homepage sent 15 image preloads in its HTML and 3 in its Link header.",
      changes: [
        {
          type: "changed",
          text: "Per-page social metadata (audit R-01). lib/social-metadata.ts (new) builds every openGraph object, repeating siteName and the default image because a page's openGraph replaces the layout's whole object. The layout keeps only site-wide fields and no url (siteOpenGraph), so no page inherits the homepage's URL; the homepage now sets url \"/\" itself. Posts: type article, url /posts/{id} (= canonical), the full title (<title> stays truncated), description = textSnippet(body) (also the meta description), images = thumbnail_url, else the first image in post_media, else the hero, publishedTime/modifiedTime from published_at/updated_at, and locale bn_IN (posts only). Every other public page (/, /about, /notable-people, /notable-works and ?page=N, /complaints, /privacy, /phases/[id]) sets url = its canonical, its own title and description; /complaints, /privacy and / moved from a static metadata object to generateMetadata to read the site name and image. No twitter block: Next fills twitter:title/description/image and summary_large_image from Open Graph.",
          files: [
            "lib/social-metadata.ts (new)",
            "app/(site)/layout.tsx",
            "app/(site)/page.tsx",
            "app/(site)/posts/[id]/page.tsx",
            "app/(site)/about/page.tsx",
            "app/(site)/notable-people/page.tsx",
            "app/(site)/notable-works/page.tsx",
            "app/(site)/complaints/page.tsx",
            "app/(site)/privacy/page.tsx",
            "app/(site)/phases/[id]/page.tsx",
            "tests/unit/social-metadata.test.ts (new)",
          ],
        },
        {
          type: "changed",
          text: "A complete sitemap (audit R-02). getPublishedPostDates() reads id and updated_at of published posts in pages of 1,000 (PostgREST's default row cap), ordered by id, tagged TAG_POSTS_LIST and PUBLIC_CACHE_TAG (post saves already revalidate both; otherwise 600 s), and throws on error so a failure is never cached. lib/sitemap.ts (new) buildSitemapEntries(): /, /about, /notable-people (only while its gallery is published), /notable-works, /complaints (new) and /privacy with no lastModified; then every post at /posts/{id} with lastModified = updated_at; then published phases, undated. No changeFrequency or priority. app/sitemap.ts stays force-dynamic, so next build never queries Supabase; if the posts read fails it logs \"[sitemap] posts:\" and serves the static pages. Post dates mostly reflect bulk maintenance in Sep-Nov 2026, and pin/publish toggles bump updated_at too (owner default: use updated_at as it is).",
          files: ["lib/sitemap.ts (new)", "app/sitemap.ts", "lib/queries/posts.ts", "tests/unit/sitemap.test.ts (new)"],
        },
        {
          type: "changed",
          text: "Archive pagination (audit R-03), reversing the v1.15.0 decision (17 Sep 2026) that every archive page declares /notable-works as its canonical. lib/post-cards.ts: parseArchiveRequest() and checkArchiveRange() replace the lenient parseArchivePage(). ?page=N for a plain integer N > 1 is self-canonical with the title \"{archive title} — Page N\" (og:url the same); no ?page= is page 1 as before; ?page=1 and malformed values (0, -3, abc, 2.5, 01, empty, a repeated ?page=) permanentRedirect (308) to /notable-works; a well-formed N past the last page, or above 1000, calls notFound() (404, Next adds noindex). generateMetadata and the page share one cache()d posts read per page number. If that read fails, the count is unknown and the page renders its empty state with a 200, so an outage never shows valid pages to Google as gone. \"View More\" (/api/posts, parseStrictArchivePage) is unchanged.",
          files: ["lib/post-cards.ts", "app/(site)/notable-works/page.tsx", "tests/unit/post-cards.test.ts"],
        },
        {
          type: "changed",
          text: "Image loading (audit R-04). loading=\"lazy\" and decoding=\"async\" on below-the-fold images: MediaPlayer (new loading prop, default \"lazy\": homepage, archive and feature cards), PostImageCarousel, OrganizationLogos (both layouts), PublicLifeGallery, the phase gallery, slideshow and full gallery, and the Notable People photos. On a post page the first image beside the text is eager (MediaGallery eagerFirst); below an embed everything is lazy. fetchPriority=\"high\" on both homepage hero copies (one URL, one preload) and the /about portrait. PublicLifeGallery's slides wait side by side in a clipped track, so once the gallery is within 600 px of the screen (IntersectionObserver) the two slides beside the current one switch to eager and are ready before they slide in. The header avatar, which the live site preloaded through its Link header, gets fetchPriority=\"low\": still loaded at once, but no longer preloaded. Result on a local build with the live content: the homepage preloads only the hero (24 <img>, 21 lazy), the archive preloads nothing.",
          files: [
            "components/MediaPlayer.tsx",
            "app/(site)/posts/[id]/page.tsx",
            "components/posts/PostImageCarousel.tsx",
            "app/(site)/page.tsx",
            "components/DesktopHero.tsx",
            "app/(site)/about/page.tsx",
            "components/site/SiteHeader.tsx",
            "components/OrganizationLogos.tsx",
            "components/PublicLifeGallery.tsx",
            "components/phases/PhaseGallery.tsx",
            "components/phases/PhaseSlideshow.tsx",
            "components/phases/PhaseFullGallery.tsx",
            "app/(site)/notable-people/page.tsx",
          ],
        },
      ],
    },
  },
  {
    version: "v1.26.0",
    date: "2026-12-22",
    title: "Your switch for the sign-in code, a code for each admin, and sign-out when the tab closes",
    simple: {
      summary: [
        "The emailed sign-in code (2FA) is your switch again, as it was before v1.25.1. It is off until you set ENABLE_ADMIN_2FA=true on Render and choose \"Save and deploy\"; remove it (and deploy again) to turn it off. Once this update is live, the code stays off until you set that.",
        "When the code is on, every sign-in sends it to the person signing in, at their own email address: the one in Settings → Users, or else the address they sign in with. Before, every code went to the owner.",
        "Every email from the website, the sign-in code included, shows \"Dipak Chatterjee\" as the sender and comes from mail@janatardipak.com, the address set on Render.",
        "Closing the dashboard tab now signs you out. The browser asks first (\"Leave site?\"): choose Leave and you are signed out, or Cancel to stay. Opening the dashboard again then shows the sign-in page, with a note saying why.",
        "Reloading the page asks the same question, because browsers can't tell a reload from closing the tab, but a reload keeps you signed in. With two dashboard tabs open, closing one keeps you signed in on the other. Following a link, the Sign out button and the 15-minute sign-out don't ask.",
      ],
      tutorial: [
        "To turn the sign-in code on: first check that a test email arrives (Emails → Settings), because with the code on nobody can sign in while email isn't working. Then, on Render, add ENABLE_ADMIN_2FA with the value true and choose \"Save and deploy\".",
        "To turn it off: delete ENABLE_ADMIN_2FA on Render, then \"Save and deploy\".",
        "If you added DISABLE_ADMIN_2FA on Render, delete it: nothing reads it any more.",
        "Check that each administrator's email address in Settings → Users is one they can read: that is where their code goes.",
        "The \"Leave site?\" wording is the browser's own; websites can't change it. Browsers only show it after you have clicked or typed something on the page, and phones usually don't show it at all. You are signed out when the tab closes either way.",
      ],
    },
    advanced: {
      rootCause:
        "v1.25.1 turned 2FA on in code (DISABLE_ADMIN_2FA as the only off switch) and kept the original owner-gatekeeping design, in which lib/otp-login.ts sent every code to the ADMIN profile's email whoever signed in. The owner asked for the manual ENABLE_ADMIN_2FA switch back and for each admin to receive their own code. Separately, closing the tab ended nothing: the admin_otp_session cookie lived out its 15 minutes, so reopening the dashboard within that time skipped the sign-in.",
      changes: [
        {
          type: "changed",
          text: "2FA is the owner's switch again: isAdmin2faRequired() is true only when ENABLE_ADMIN_2FA is \"true\" (spaces trimmed, any case). DISABLE_ADMIN_2FA is gone. .env.example lists ENABLE_ADMIN_2FA under Optional with what it does, and DISABLE_ADMIN_2FA under \"Delete from Render\".",
          files: ["lib/feature-flags.ts", "tests/unit/feature-flags.test.ts", ".env.example", "docs/email-system.md", "app/admin/login/actions.ts", "app/admin/login/LoginForm.tsx", "proxy.ts"],
        },
        {
          type: "changed",
          text: "Each code goes to the account signing in: requestLoginOtp(userId, accountEmail) reads that user's own profile (.eq(\"id\", userId)), falling back to the Supabase Auth email the login action passes in. The owner's address is no longer used for anyone else's sign-in. The \"skipped\" fail-safe now means the account has no address anywhere. The SMS leg (off) uses the same profile's phone.",
          files: ["lib/otp-login.ts", "app/admin/login/actions.ts", "tests/unit/otp-brevo.test.ts"],
        },
        {
          type: "fixed",
          text: "The login-code email's sender name falls back to \"Dipak Chatterjee\" when BREVO_FROM_EMAIL has no name part, as the outbox already did. Production already sends as \"Dipak Chatterjee\" <mail@janatardipak.com> (read-only check of email_messages.from_header); the examples in .env.example and docs/email-system.md now use that address.",
          files: ["lib/notify/email.ts", ".env.example", "docs/email-system.md", "tests/unit/otp-brevo.test.ts"],
        },
        {
          type: "added",
          text: "Closing the tab signs out (lib/admin-tab-close.ts explains it). TabCloseGuard in the protected layout: a beforeunload prompt, skipped for a same-tab link click the page didn't handle itself, a native form post, and the dashboard's own sign-out and inactivity redirect (disarmTabCloseGuard()). On pagehide it beacons POST /api/admin/session-close, which re-signs admin_otp_session as an otp_closing token for at most 30 s (TAB_CLOSE_GRACE_SECONDS, never longer than the session had left), and tells other dashboard tabs over a BroadcastChannel. The next page load sends one heartbeat with a reason from PerformanceNavigationTiming.type: \"reload\" resumes a full 15-minute session; anything else (\"open\", including a back/forward-cache restore) ends a closing session (Supabase signOut, cookie deleted, 401 {ended: true}) and goes to /admin/login?signed_out=tab_closed, which shows a fixed notice. Other open tabs send a plain heartbeat 1.5 s later and keep the session.",
          files: [
            "components/admin/TabCloseGuard.tsx (new)",
            "lib/admin-tab-close.ts (new)",
            "app/api/admin/session-close/route.ts (new)",
            "app/api/admin/heartbeat/route.ts",
            "lib/otp-session.ts",
            "app/admin/(protected)/layout.tsx",
            "components/admin/SessionTimer.tsx",
            "components/admin/SignOutButton.tsx",
            "app/admin/login/page.tsx",
            "app/admin/login/LoginForm.tsx",
            "tests/unit/admin-tab-close.test.ts (new)",
          ],
        },
        {
          type: "security",
          text: "otp_closing is a third signed token purpose: verifyOtpSessionToken() accepts it and reports closing: true (so proxy.ts and requireAdmin() honour the grace window), verifyPending2faToken() never accepts it, and a relabelled token fails the HMAC. The close route only shortens a session that is already valid and makes no Supabase call; with SameSite=Lax cookies, another site's POST arrives without them and does nothing. The login notice comes from a fixed list; nothing from the URL is shown.",
          files: ["lib/otp-session.ts", "app/api/admin/session-close/route.ts (new)", "app/admin/login/page.tsx", "tests/unit/admin-tab-close.test.ts (new)"],
        },
      ],
    },
  },
  {
    version: "v1.25.1",
    date: "2026-12-22",
    title: "Sign-in code by email on every sign-in, and a real 15-minute sign-out",
    simple: {
      summary: [
        "Signing in to the dashboard now always asks for a 6-digit code after the password. The code is emailed (through Brevo) to the owner's email address, also when another administrator signs in: the owner passes it on. It is valid for 5 minutes, and \"Send a new code\" asks for another.",
        "The dashboard now signs an administrator out after 15 minutes without a click or key press, even if the tab was closed or the computer was off. Before, coming back hours later could still land you inside the dashboard: the 15-minute countdown only worked while the tab stayed open.",
        "After signing out, a page left open can no longer save changes: it asks you to sign in again.",
        "Starting a new session needs the password again. A sign-in left over from earlier can't be reused to get back in without it.",
        "Nothing changes while you work: every click or key press restarts the 15 minutes, as before, and the countdown at the top right still shows the time left.",
        "The settings guide for Render (.env.example) is now a checklist: which settings the site needs, where each value comes from, and how to check it's working. The email guide explains the Brevo \"unrecognised IP address\" refusal and how to fix it.",
      ],
      tutorial: [
        "If a test email shows \"Brevo unauthorized: … unrecognised IP address\": in Render, open the web service → Connect → Outbound and copy every address range. In Brevo, click your name → Security → Authorized IPs, paste them one per line and save. Then press Retry on the message in Emails → Outbox.",
        "In Emails → Settings → Complaint emails, set the Notification recipient. Until it is set, the office isn't emailed about new complaints.",
        "When you change a setting on Render, choose \"Save and deploy\" (or deploy afterwards). A value saved with \"Save only\" doesn't reach the running site.",
        "(Replaced in v1.26.0, where ENABLE_ADMIN_2FA is your switch again.) On Render, delete ENABLE_ADMIN_2FA if it is there: the sign-in code is now always on, and nothing reads it.",
        "(Replaced in v1.26.0: DISABLE_ADMIN_2FA is no longer read.) Emergency only: if Brevo ever can't deliver the codes and nobody can sign in, set DISABLE_ADMIN_2FA=true on Render with \"Save and deploy\". That turns the code off. Remove it as soon as email works again.",
      ],
    },
    advanced: {
      rootCause:
        "The 15-minute dashboard session is the signed admin_otp_session cookie (lib/otp-session.ts), renewed by the heartbeat. proxy.ts only checked it when ENABLE_ADMIN_2FA was \"true\"; with 2FA off (the default) it accepted any Supabase session, and Supabase sessions last for days and refresh themselves. The only remaining enforcement was the client-side SessionTimer, which can't run in a closed tab or a sleeping computer; on return, the page loaded and the timer started a fresh 15 minutes. Separately, requireAdmin()/requireOwner()/requireProfile() checked only the Supabase session, so server actions from an old tab kept working after the timeout even with 2FA on, and requestLoginOtp() would grant a new dashboard session to any live Supabase session without the password. Reproduced against the dev server with a fake Supabase: with the old code, /admin answered 200 for a Supabase session with no or an expired dashboard cookie.",
      changes: [
        {
          type: "fixed",
          text: "The dashboard session is required whether 2FA is on or off. lib/admin-access.ts (new, pure): hasActiveAdminSession() and decideAdminRequest() hold the gate's rule (live admin_otp_session cookie for the same user; mid-2FA to /admin/verify-otp; signed-in admins away from the login and code pages; server actions never redirected). proxy.ts uses it instead of its inline FEATURE_FLAGS branch. Checked against the dev server: no or expired cookie → 307 /admin/login (also for deep links); live cookie → 200; login page with a live cookie → /admin.",
          files: ["lib/admin-access.ts (new)", "proxy.ts", "lib/feature-flags.ts", "tests/unit/admin-access.test.ts (new)"],
        },
        {
          type: "security",
          text: "Server actions and admin API routes require the live dashboard session too: requireAdmin(), requireOwner() and requireProfile() check admin_otp_session after the Supabase user and throw SESSION_EXPIRED_MESSAGE when it has lapsed, so an old tab can't save after the inactivity sign-out (or, with 2FA on, before the code was entered).",
          files: ["lib/admin-guard.ts"],
        },
        {
          type: "security",
          text: "requestLoginOtp() starts a dashboard session only after a recent password sign-in: isRecentPasswordSignIn() reads the access token's amr claim (getClaims()) and refuses when the last password entry is older than 10 minutes (PASSWORD_SIGN_IN_MAX_AGE_MS). When the token doesn't say (no claims, or the string form of amr), it returns null and sign-in proceeds as before, so a format change can't lock admins out.",
          files: ["lib/admin-access.ts (new)", "app/admin/login/actions.ts", "tests/unit/admin-access.test.ts (new)"],
        },
        {
          type: "changed",
          text: ".env.example reworked as a Render checklist (required, email, scheduler, optional, delete, and the settings that live in the dashboard instead), with where each value comes from, how to check it from outside (webhook and cron routes answer 404 when unset, 401 when set), and the \"Save and deploy\" rule. docs/email-system.md: Brevo's Authorized IPs (authorize Render's outbound ranges from Connect → Outbound, then Retry), and the Status table brought up to date (live since 22 Dec, migration complete, BREVO_* and CRON_SECRET set, no notification recipient, scheduler never run).",
          files: [".env.example", "docs/email-system.md", "AGENTS.md (heading level, rewritten by next dev)"],
        },
        {
          type: "security",
          text: "Admin 2FA is on in code: lib/feature-flags.ts isAdmin2faRequired() is true unless DISABLE_ADMIN_2FA is exactly \"true\" (an emergency switch for when Brevo can't deliver codes). ENABLE_ADMIN_2FA is no longer read, so a leftover \"false\" on Render can't keep it off. Turned on after a test email was accepted by Brevo (09:16 IST, once Render's outbound ranges were in Brevo's Authorized IPs). Unchanged by design: the code goes to the ADMIN (owner) profile's email whoever signs in (lib/otp-login.ts); both profiles have an email.",
          files: ["lib/feature-flags.ts", "tests/unit/feature-flags.test.ts (new)", ".env.example", "app/admin/login/actions.ts", "app/admin/login/LoginForm.tsx", "proxy.ts", "lib/admin-access.ts"],
        },
      ],
    },
  },
  {
    version: "v1.25.0",
    date: "2026-12-22",
    title: "Brevo is now the website's only email service",
    simple: {
      summary: [
        "All of the website's email now goes only through Brevo: complaint receipts, office notifications, reminders, messages and replies written in the dashboard, test emails, the sign-in code, delivery reports and, once it is switched on, email received in the Inbox. The previous email provider is no longer used anywhere, and nothing falls back to it.",
        "If Brevo isn't set up on Render (BREVO_API_KEY and BREVO_FROM_EMAIL), no email is sent: messages are recorded as \"Not sent\" with the reason, and the sign-in code can't be sent, so signing in waits until Brevo is set up. It is never skipped.",
        "Messages sent before the switch are described as \"Accepted by the previous email provider\" in the Emails section, and a report stored for them shows as \"Reported by the previous email provider.\"",
        "On the sign-in code screen, the button that asks for another code now reads \"Send a new code\".",
        "Pressing Retry on a failed email now forgets the earlier attempt, so a late delivery report about that attempt can't change the new one.",
        "For checking receiving safely, each request to the receiving address now leaves one short line in the server log (never the message, an address or the token).",
        "The sending limits stay the same.",
      ],
      tutorial: [
        "Live since 22 December 2026, 08:32. The privacy notice now names Brevo for sending and receiving email.",
        "Check that BREVO_API_KEY, BREVO_FROM_EMAIL and BREVO_WEBHOOK_TOKEN are set on Render (the checklist is in .env.example) and that a test email (Emails → Settings) arrives.",
        "In Outbox and Settings → System email history, check any message marked \"Not sent automatically\" or \"Outcome unknown\" before pressing Retry.",
        "Then remove the previous provider's settings from Render (steps in docs/email-system.md, \"Retiring the previous email provider\").",
        "To receive email in the Inbox, follow \"Receiving through Brevo\" in docs/email-system.md, including the token check before switching receiving on.",
      ],
    },
    advanced: {
      rootCause:
        "v1.24.0 added Brevo but kept the previous email provider as a rollback, used whenever BREVO_API_KEY was unset, with its own client, webhook route and signature check, received-mail download and settings. The owner asked for Brevo to be the only provider, with no fallback and no remaining references in the application, its documentation or its changelog.",
      changes: [
        {
          type: "changed",
          text: "Brevo only. lib/email/transport.ts: getSender() returns the Brevo sender while BREVO_API_KEY is set, otherwise null (nothing is sent); no provider choice, no fallback, no idempotency-key parameter (Brevo has none). lib/email/config.ts reads only BREVO_API_KEY, BREVO_FROM_EMAIL (now required, no fallback sender), BREVO_WEBHOOK_TOKEN, BREVO_INBOUND_ENABLED and CRON_SECRET; ProviderStatus has six fields. Removed the previous provider's client, its webhook route and signature check, and the received-mail download (Brevo delivers bodies inline): the scheduler loses that step and its report loses inboundBodiesFetched; the store loses listInboundIdsNeedingBody. No migration.",
          files: [
            "lib/email/transport.ts",
            "lib/email/config.ts",
            "lib/email/runtime.ts",
            "lib/email/dispatch.ts",
            "lib/email/inbound.ts",
            "lib/email/store.ts",
            "lib/email/webhook-signature.ts (deleted)",
            "the previous provider's client and webhook route (deleted)",
            "app/api/cron/email/route.ts",
            "tests/unit/email-brevo.test.ts",
            "tests/unit/email-inbound.test.ts",
            "tests/unit/email-boundaries.test.ts",
            "tests/unit/helpers/fake-sender.ts",
            "tests/unit/helpers/memory-store.ts",
          ],
        },
        {
          type: "security",
          text: "Outbox duplicate protection is unconditional: only fresh rows and definite refusals (RETRY_SAFE_PREFIX) are sent automatically; a result marked outcomeUnknown is never retried, even if a sender calls it retryable; interrupted sends and rows the previous provider attempted become failed for a person. Retry (requeueMessage) clears provider_message_id, so a late report about the earlier attempt can't change the new one.",
          files: ["lib/email/outbox.ts", "tests/unit/email-outbox.test.ts", "tests/unit/email-outbox-brevo.test.ts", "tests/unit/email-mailbox.test.ts", "tests/unit/email-admin-brevo.test.ts"],
        },
        {
          type: "changed",
          text: "History wording: lib/email/history.ts (new) with acceptedLabel() and displayedError(), so messages the previous provider accepted are described in neutral words (Settings history, Outbox, Sent, message pages, reply lists). A received message without a stored body (possible only for mail from before the switch) says the body isn't available here.",
          files: [
            "lib/email/history.ts (new)",
            "app/admin/(protected)/emails/settings/page.tsx",
            "app/admin/(protected)/emails/MessageList.tsx",
            "app/admin/(protected)/emails/message/[id]/page.tsx",
            "app/admin/(protected)/emails/[id]/page.tsx",
            "app/admin/(protected)/emails/[id]/MessageView.tsx",
            "app/admin/(protected)/emails/page.tsx",
            "app/admin/(protected)/emails/sent/page.tsx",
            "app/admin/(protected)/emails/outbox/page.tsx",
            "app/admin/(protected)/emails/actions.ts",
          ],
        },
        {
          type: "changed",
          text: "Sign-in code: lib/notify/email.ts sends through getSender() and still fails closed on any Brevo error or missing setting, never logging the code in production. The cooldown constant is NEW_CODE_COOLDOWN_MS, and the verify screen's button reads \"Send a new code\".",
          files: ["lib/notify/email.ts", "lib/otp-login.ts", "app/admin/verify-otp/VerifyOtpForm.tsx", "tests/unit/otp-brevo.test.ts"],
        },
        {
          type: "added",
          text: "/api/webhooks/brevo/inbound writes one fixed log line per refused or authenticated request (counts only; never the payload, an address or the token), so the owner can confirm Brevo sends the token before setting BREVO_INBOUND_ENABLED=true.",
          files: ["app/api/webhooks/brevo/inbound/route.ts", "tests/unit/email-brevo-inbound.test.ts"],
        },
        {
          type: "changed",
          text: "Docs and wording: docs/email-system.md rewritten for Brevo only (cutover checklist, inbound token check, retiring the previous provider); .env.example lists only the BREVO_* variables for email; older changelog entries, the stored SEO audit report and the email migration's comments describe the previous email provider in neutral words. The privacy notice names Brevo for sending and receiving.",
          files: ["docs/email-system.md", ".env.example", "lib/changelog-data.ts", "CHANGELOG.md", "CHANGELOG.txt", "lib/reports/documents/seo-audit-2026-12-18.ts", "supabase/migrations/20261017000000_email_system.sql", "tests/unit/reports.test.ts"],
        },
      ],
    },
  },
  {
    version: "v1.24.0",
    date: "2026-12-21",
    title: "The website's email, sending and receiving, can now go through Brevo",
    simple: {
      summary: [
        "Every email the website sends can now go through Brevo instead of the previous email provider: complaint receipts to citizens, new-complaint notifications to the office, reminders, messages and replies written in the dashboard, test emails, and the code that is emailed when an administrator signs in. Nothing changes until the Brevo key is added on Render. Until then everything keeps going through the previous email provider, exactly as before.",
        "In the Emails section, a message the provider has taken now shows \"Accepted for delivery\" instead of \"Accepted by\" plus the previous provider's name. Settings → Provider status names the provider that is sending, and a test email says which one sent it. Each sent message shows which provider took it.",
        "Brevo has no protection against sending the same email twice, so the website never sends a Brevo email again by itself when it can't tell whether Brevo took it (for example after a timeout). Such a message shows as Failed with \"Outcome unknown\". Check Brevo's email log first, and press Retry only if it wasn't sent.",
        "Signing in still needs the emailed code. If Brevo can't send it, sign-in waits until it can; it is never skipped.",
        "The dashboard Inbox can now receive email through Brevo too: mail sent to an address such as office@reply.janatardipak.com appears in Emails → Inbox, where it can be read and answered. Receiving stays off until it is switched on (it needs a small DNS change first). Messages received through Brevo say \"Sender not verified\", because Brevo doesn't report whether the sender is genuine, so check before acting on anything in them. Attachments are listed by name and size but can't be opened from the dashboard.",
        "The sending limits stay the same.",
      ],
      tutorial: [
        "Before switching: approve the privacy notice wording that names Brevo (drafted, not yet on the site).",
        "In Brevo, authenticate the janatardipak.com domain and create an API key. On Render, set BREVO_API_KEY and BREVO_FROM_EMAIL. Never paste the key into the dashboard or a chat.",
        "For delivery reports, set BREVO_WEBHOOK_TOKEN on Render and create the Brevo webhook as described in docs/email-system.md (\"Setting up Brevo\").",
        "Open Emails → Settings: Provider status should say Brevo. Press \"Send a test email to myself\".",
        "To receive email in the Inbox through Brevo: add Brevo's two MX records for reply.janatardipak.com at Hostinger, create Brevo's inbound webhook, and set BREVO_INBOUND_ENABLED=true on Render (steps in docs/email-system.md, \"Receiving through Brevo\"). Then send yourself a test message to office@reply.janatardipak.com. Optionally set Settings → Reply-to address to that address so citizens' replies land in the Inbox.",
        "To go back to the previous email provider at any time, remove BREVO_API_KEY on Render.",
      ],
    },
    advanced: {
      rootCause:
        "The site called the previous email provider directly from the outbox (through its client, removed in v1.25.0) and from the login code sender (lib/notify/email.ts). The owner asked to move all sending to Brevo. Brevo's transactional API (POST /v3/smtp/email, api-key header) documents no idempotency key, and its webhooks carry no signature or timestamp, so the previous provider's duplicate protection (Idempotency-Key on every retry) and its webhook verification (HMAC signature) couldn't be carried over as they were.",
      changes: [
        {
          type: "added",
          text: "Provider selection (lib/email/transport.ts): BREVO_API_KEY → Brevo; otherwise the previous provider's API key → the previous email provider (rollback); otherwise nothing is sent. No automatic switching between providers. Brevo client (lib/email/brevo.ts): 10 s timeout; only X- headers passed; 429 and never-connected errors are retryable; 5xx, timeouts and dropped connections are outcome-unknown; other 4xx are permanent; addresses in error text masked. Config: BREVO_API_KEY, BREVO_FROM_EMAIL (falls back to the previous provider's sender variable), BREVO_WEBHOOK_TOKEN (32+ characters).",
          files: ["lib/email/transport.ts (new)", "lib/email/brevo.ts (new)", "lib/email/config.ts", "the previous provider's client (removed in v1.25.0)", "lib/email/runtime.ts", "tests/unit/email-brevo.test.ts (new)"],
        },
        {
          type: "changed",
          text: "Outbox duplicate safety for providers without idempotency: only fresh rows, or rows whose last error is marked as not accepted (RETRY_SAFE_PREFIX), are sent automatically. Unknown outcomes, stale claims and rows the previous email provider attempted before the switch become failed with an explanation; only an administrator's Retry sends them again. Receipts, notifications, reminders, New Message, Reply and the test email all go through this path. Caps unchanged.",
          files: ["lib/email/outbox.ts", "app/admin/(protected)/emails/actions.ts", "lib/email/templates.ts", "tests/unit/email-outbox-brevo.test.ts (new)", "tests/unit/email-admin-brevo.test.ts (new)"],
        },
        {
          type: "changed",
          text: "Admin login code sent through the active provider (lib/notify/email.ts uses getTransport()), never queued. Fails closed on any provider error; production with no provider fails closed without printing the code. Logged errors name the provider and error type only, with the address masked and the code removed.",
          files: ["lib/notify/email.ts", "lib/otp-login.ts", "tests/unit/otp-brevo.test.ts (new)"],
        },
        {
          type: "added",
          text: "/api/webhooks/brevo: 404 unless BREVO_WEBHOOK_TOKEN is set; the token is required (X-Webhook-Token, or Authorization: Bearer; constant-time) before the body is read; 256 KB limit; single or batched events (at most 500); forward-only status via the shared applyDeliveryUpdate(). request → sent, deferred/soft_bounce → delivery_delayed, delivered, hard_bounce/invalid_email → bounced, blocked → suppressed, spam → complained, error → failed; opens, clicks and unsubscribes ignored. Brevo ids contain \"@\", so its events can't touch the previous provider's messages. Nothing from the payload is logged.",
          files: ["app/api/webhooks/brevo/route.ts (new)", "lib/email/brevo-webhook.ts (new)", "lib/email/inbound.ts", "tests/unit/email-brevo-webhook.test.ts (new)"],
        },
        {
          type: "added",
          text: "Receiving through Brevo's inbound parsing: /api/webhooks/brevo/inbound. 404 unless BREVO_WEBHOOK_TOKEN is set; token checked before the body is read; while BREVO_INBOUND_ENABLED isn't \"true\" mail is acknowledged and dropped; 5 MB limit; { items: [...] } with up to 50 items. Each item is validated (addresses, control characters out of names and subject, strict Message-ID, bodies capped at the existing limits, received_at = arrival time) and stored through the shared ingestReceived(): only mail for the site's domain or its subdomains, To plus envelope Recipients, once per Brevo Uuid (provider_email_id brevo_<uuid>, or a hash of the Message-ID), body stored as fetched (inline in the webhook, never downloaded). Attachments are metadata only and Brevo's download tokens are never stored. Receiving switches are separate: the previous provider's inbox switch only governs the previous provider's email.received. No migration.",
          files: [
            "app/api/webhooks/brevo/inbound/route.ts (new)",
            "lib/email/brevo-inbound.ts (new)",
            "lib/email/inbound.ts",
            "lib/email/config.ts",
            "the previous provider's webhook route (removed in v1.25.0)",
            "tests/unit/helpers/memory-store.ts",
            "tests/unit/email-brevo-inbound.test.ts (new)",
          ],
        },
        {
          type: "security",
          text: "The previous provider's webhook route looked up events with the in operator, so an event named after a built-in object property (constructor, toString) counted as a delivery event. Only a correctly signed request from the previous provider could send one. It now checks own keys only.",
          files: ["lib/email/inbound.ts", "tests/unit/email-inbound.test.ts"],
        },
        {
          type: "changed",
          text: "Admin wording: \"Accepted for delivery\" replaces \"Accepted by\" plus the previous provider's name; Settings shows the active provider and the matching delivery-report setting; the test email result and each sent message name the provider (from the stored message id). Outbox explains Retry for unknown outcomes. The Inbox says which provider receives, explains Brevo's setup while receiving is off, and a received message without SPF/DKIM/DMARC results now shows \"Sender not verified\" instead of nothing.",
          files: [
            "app/admin/(protected)/emails/shared.tsx",
            "app/admin/(protected)/emails/settings/page.tsx",
            "app/admin/(protected)/emails/settings/TestEmailButton.tsx",
            "app/admin/(protected)/emails/settings/EmailSettingsForm.tsx",
            "app/admin/(protected)/emails/outbox/page.tsx",
            "app/admin/(protected)/emails/sent/page.tsx",
            "app/admin/(protected)/emails/new/page.tsx",
            "app/admin/(protected)/emails/new/ComposeForm.tsx",
            "app/admin/(protected)/emails/message/[id]/page.tsx",
            "app/admin/(protected)/emails/[id]/ReplyForm.tsx",
            "app/admin/(protected)/emails/page.tsx",
            "app/admin/(protected)/emails/[id]/page.tsx",
            "app/admin/(protected)/emails/[id]/MessageView.tsx",
            "lib/email/settings.ts",
            "lib/email/mailbox.ts",
            "lib/email/complaint-emails.ts",
            "app/(site)/complaints/actions.ts",
          ],
        },
        {
          type: "changed",
          text: "Docs: docs/email-system.md gains \"Email provider: Brevo\" (provider per email, duplicate safety, setup, webhook creation through Brevo's API with a custom token header, receiving through Brevo, rollback, retiring the previous email provider). .env.example documents the four BREVO_* variables. No migration; no database change. The privacy notice still names the previous email provider; wording that names Brevo awaits approval.",
          files: ["docs/email-system.md", ".env.example", "tests/unit/reports.test.ts"],
        },
      ],
    },
  },
  {
    version: "v1.23.0",
    date: "2026-12-21",
    title: "Pages of their own for About Dipak and Notable People, and \"Read More\" links",
    simple: {
      summary: [
        "About Dipak and Notable People now each have a page of their own. janatardipak.com/about shows the full bio with the photo, and janatardipak.com/notable-people shows everyone in the Notable People gallery with their photo, name and role. Record of Service keeps its page at janatardipak.com/notable-works.",
        "On the homepage, the bio, the Notable People gallery and the posts section each end in a \"Read More\" link to their page. The bio's \"Read More\" used to open the rest of the text in place; it now opens the About page instead. \"View All Works\" now reads \"Read More\" too.",
        "The arrows after links (→, ←, the small arrow icons and the bio's ⌄) are gone from the public website. The arrows on photo slideshows stay, because there the arrow is the button. The dashboard's own arrows haven't changed.",
        "Both new pages are filled in from what's already in the dashboard: the About page from Settings → Hero & Bio, and the Notable People page from the first Image Gallery on the homepage. If no gallery is published, the Notable People page and every link to it disappear, just as links to other hidden sections already do.",
      ],
      tutorial: [
        "Settings → Header → Navigation Links: point \"About Dipak\" at \"Page: About Dipak (full bio)\", and \"Notable People\" at \"Page: Notable People (full gallery)\". \"Record of Service\" should point at \"Page: Record of Service (full archive)\".",
        "Settings → General → Footer builder → Quick Links: make the same changes.",
        "Keep the Notable People gallery above any other Image Gallery on the homepage. The Notable People page always shows the first one.",
        "In Google Search Console, use URL Inspection on janatardipak.com/about and janatardipak.com/notable-people, and press Request indexing. Google decides by itself whether to show these pages as links under the site's search result.",
      ],
    },
    advanced: {
      rootCause:
        "About Dipak and Notable People existed only as homepage sections (the hero and the first Image Gallery), so neither had a URL, title or description of its own for visitors or search engines; Record of Service already had /notable-works. The hero's Read More only expanded the bio in place, the homepage sections didn't link to a page of their own, and link text carried decorative arrows (→, ←, icons, chevrons).",
      changes: [
        {
          type: "added",
          text: "/about: the hero headline as the single h1, the bio split into paragraphs on blank lines, and the portrait (4:5) with the badge as its figcaption. The hero's CTA buttons are left out because they are navigation, not profile content. heroContent() in lib/hero-content.ts is shared with the homepage hero, and the fallback headline and bio moved there unchanged. generateMetadata: title = headline, description = textSnippet(bio, 160), canonical /about.",
          files: [
            "app/(site)/about/page.tsx (new)",
            "lib/hero-content.ts (new)",
            "lib/page-descriptions.ts (new)",
            "tests/unit/hero-content.test.ts (new)",
            "tests/unit/page-descriptions.test.ts (new)",
          ],
        },
        {
          type: "added",
          text: "/notable-people: getNotablePeopleSection() returns the feature to which the anchor plan gave \"public-life\" (plan.notablePeopleFeatureId: the first published gallery in page order), otherwise notFound(). The page renders the gallery title as the h1, then the subtitle and body, then the slides as <ul> items with an img (alt = title or caption, lazy) or video, an h2 name and the caption. The description comes from notablePeopleDescription() (the slides' \"name, role\" pairs, at most 160 chars); canonical /notable-people.",
          files: [
            "app/(site)/notable-people/page.tsx (new)",
            "lib/queries/homepage.ts",
            "lib/site-links.ts",
            "tests/unit/site-links.test.ts",
          ],
        },
        {
          type: "changed",
          text: "Homepage Read More links. ExpandableBio becomes HeroBio, a client component only for the clamp measurement: its Read More is a next/link to /about, always rendered, with aria-describedby pointing at the hero h1. DesktopHero becomes a server component with a fixed 4:5 portrait. FeatureSection takes readMoreHref for the gallery that holds notablePeopleFeatureId and renders Read More under the heading, with aria-describedby pointing at its h2. PostsFeed's \"View All Works →\" becomes Read More → /notable-works (aria-describedby works-heading).",
          files: [
            "components/HeroBio.tsx (renamed from components/ExpandableBio.tsx)",
            "components/DesktopHero.tsx",
            "app/(site)/page.tsx",
            "components/features/FeatureSection.tsx",
            "components/posts/PostsFeed.tsx",
          ],
        },
        {
          type: "changed",
          text: "Arrows removed from public links: \" →\" after Read More (PostsFeed, NotableWorksArchive, PhaseEntry), the ArrowLeft icons on Back to Home (notable-works, complaints, privacy, posts/[id], phases/[id]), \"←\" on not-found, and the hero chevrons. The slideshow prev/next buttons (aria-labelled) and the admin's arrows are unchanged.",
          files: [
            "components/posts/NotableWorksArchive.tsx",
            "components/phases/PhaseEntry.tsx",
            "app/(site)/notable-works/page.tsx",
            "app/(site)/complaints/page.tsx",
            "app/(site)/privacy/page.tsx",
            "app/(site)/posts/[id]/page.tsx",
            "app/(site)/phases/[id]/page.tsx",
            "app/not-found.tsx",
          ],
        },
        {
          type: "changed",
          text: "Link liveness. isLiveHref() treats a same-origin /notable-people (relative, full URL or trailing slash) as live only while \"public-life\" is rendered (PAGE_NEEDS_SECTION); /about and /notable-works are always live. siteDestinations() adds \"Page: {headline} (full bio)\" and, while the gallery is published, \"Page: {gallery title} (full gallery)\". The /notable-works description is the works heading. app/sitemap.ts is force-dynamic: /about always, /notable-people only with notablePeopleFeatureId.",
          files: [
            "lib/site-links.ts",
            "app/admin/(protected)/settings/page.tsx",
            "app/(site)/notable-works/page.tsx",
            "app/sitemap.ts",
          ],
        },
        {
          type: "security",
          text: "No change to authentication, the proxy.ts admin gate, RLS, CSP, rate limits or the database, and no migration. Tests: npm test 157 (13 new, written first and watched fail). next build passes. The built site was checked against a stand-in Supabase (never production) with the live hero and gallery's public content. Scenario A: every page 200 with its own title, one h1, a self-canonical and a description; Read More goes to /about (mobile and desktop), /notable-people and /notable-works; no arrows except the slideshow buttons. Scenario B (no gallery, posts feed hidden): /notable-people is a 404, has no link to it in the HTML or RSC payload, and is absent from the sitemap. Not checked: the signed-in admin screens (compiler only). Known limit: no field marks the Notable People gallery (position rule), and a marker needs a migration. next 16.4.2 still carries the advisory noted in v1.21.0.",
        },
      ],
    },
  },
  {
    version: "v1.22.0",
    date: "2026-12-21",
    title: "Menu links that follow the homepage, and an editable Record of Service heading",
    simple: {
      summary: [
        "The \"About\" link in the menu and the footer used to do nothing: it pointed at a part of the homepage that didn't exist. It now goes to the top of the homepage, where the photo, the \"About Dipak\" heading and the bio are.",
        "Links now follow the homepage by themselves. If a section is hidden, unpublished or deleted, every link to it (in the menu, the header buttons, the footer and the hero buttons) disappears from the website, and it comes back when the section does. In the dashboard, such a link says \"Not shown on the site right now\" so nothing vanishes without an explanation.",
        "The heading of the posts section (\"A record of service, community work, and public action.\") can now be changed in the dashboard, along with a short name such as \"Record of Service\". The name is also the title of the full archive page in browser tabs and in Google.",
        "Every link editor now offers a list of places to link to, so nobody needs to know the website's internal addresses. The details are in the three reports under Reports below.",
      ],
      tutorial: [
        "Settings → Sections → Posts section & archive: set the Section name to \"Record of Service\" and press Save. Change the heading too if you like; a blank field keeps the original wording.",
        "Settings → Header → Navigation Links: rename \"About\" to \"About Dipak\" (leave its destination as it is), rename \"Public Life\" to \"Notable People\", and rename \"Notable Works\" to \"Record of Service\", then click its destination and pick \"Page: Record of Service (full archive)\".",
        "Settings → General → Footer builder → Quick Links: make the same three changes.",
        "If the Posts section & archive card says it needs a database update, ask the developer: the setting is ready but the database change hasn't been applied yet.",
      ],
    },
    advanced: {
      rootCause:
        "Menu, header-button, footer and hero links were free-text URLs with no connection to the homepage sections they target. Hiding or removing a section left dead /#fragment links behind; the nav's /#about matched no element (an \"about\" id only rendered for an About-type feature, which the admin can't create); every Image Gallery rendered id=\"public-life\"; a hard-coded fallback menu reappeared whenever no nav link was visible; and the posts-feed heading and archive title were string literals.",
      changes: [
        {
          type: "added",
          text: "lib/site-links.ts: planHomepageAnchors() derives every homepage anchor id from homepage_layout plus the published features/phases (hero \"about\" unless a published About feature owns it; first gallery \"public-life\", later ones feature-<id>; stats/custom feature-<id>; phases phase-<id>; posts feed \"works\" while shown; footer \"contact\"). isLiveHref()/publicLinks() drop empty links and /#id, #id or https://janatardipak.com/#id links whose id isn't rendered; bare #id is normalized to /#id. resolveNavLinks() sends only id/label/url to the browser and uses the fallback menu only when the nav_links query fails.",
          files: ["lib/site-links.ts (new)", "tests/unit/site-links.test.ts (new)"],
        },
        {
          type: "changed",
          text: "Public site: the layout filters nav links, header actions and footer quick links server-side, and the homepage filters CTA buttons, with the same per-request anchor plan; hidden rows are no longer serialized into the RSC payload. The hero is wrapped in the planned id, sections take their id from the plan, and html scroll-padding-top (4rem, 5rem from md) lands anchors below the sticky header. The cached homepage sections query moved to lib/queries/homepage.ts (same key and tags) so the layout and homepage share it.",
          files: [
            "app/(site)/layout.tsx",
            "app/(site)/page.tsx",
            "lib/queries/homepage.ts (new)",
            "components/site/SiteHeader.tsx",
            "components/features/FeatureSection.tsx",
            "app/globals.css",
          ],
        },
        {
          type: "added",
          text: "Admin-editable posts section name and heading: site_settings.works_title / works_heading (nullable, additive migration), Settings → Sections → \"Posts section & archive\" (updateWorksLabels: trimmed, 80/200 chars, blank = NULL, activity log, TAG_SETTINGS refresh, a plain message if the migration is missing). The name renders as a label above the heading and as the /notable-works <title> (generateMetadata); the heading as the homepage <h2> and archive <h1>. Unset keeps the original copy, and reads use select(\"*\") so the site runs unchanged before the migration.",
          files: [
            "supabase/migrations/20261221000000_works_section_labels.sql (new)",
            "lib/works-labels.ts (new)",
            "tests/unit/works-labels.test.ts (new)",
            "app/admin/(protected)/settings/WorksLabelsForm.tsx (new)",
            "app/admin/(protected)/settings/actions.ts",
            "app/(site)/notable-works/page.tsx",
            "components/posts/PostsFeed.tsx",
            "types/database.types.ts",
          ],
        },
        {
          type: "added",
          text: "Link editors (nav links, header actions, footer quick links, CTA buttons) offer the current destinations in a <datalist> (published homepage sections, the archive, /complaints, /privacy; free text still allowed) and flag a link the site is hiding. The settings page fetches published features/phases (id, type, title, order) on the General, Header and Hero tabs to build them.",
          files: [
            "components/admin/LinkTargets.tsx (new)",
            "app/admin/(protected)/settings/page.tsx",
            "app/admin/(protected)/settings/NavLinksManager.tsx",
            "app/admin/(protected)/settings/HeaderNavigationManager.tsx",
            "app/admin/(protected)/settings/HeaderActionsManager.tsx",
            "app/admin/(protected)/settings/FooterBlocksManager.tsx",
            "app/admin/(protected)/settings/CtaButtonsManager.tsx",
          ],
        },
        {
          type: "added",
          text: "Three reports for this work (summary and admin steps, investigation, technical changes and verification), listed under Reports below.",
          files: [
            "lib/reports/documents/navigation-sections-2026-12-21.ts (new)",
            "lib/reports/registry.ts",
            "lib/reports/content.ts",
            "tests/unit/reports.test.ts",
          ],
        },
        {
          type: "security",
          text: "No change to authentication, the proxy.ts admin gate, RLS, CSP or rate limits. The new admin action uses requireAdmin() like every settings action, and the extra admin queries read published rows only. Tests: npm test 144 (16 new). next build passes. The built site served against a stand-in Supabase (never production), fetched as Googlebot: today's content renders ids main/about/public-life/works/contact with no duplicates and no dead fragment links; with the posts feed hidden, a hidden nav row and a second gallery, every /#works link is gone, the hidden row is absent from the HTML and RSC payload, the second gallery gets feature-<id>, and the archive title and heading follow the settings. Not checked: the signed-in admin screens (compiler only). next 16.4.2 still carries the advisory noted in v1.21.0; the upgrade is a separate change.",
        },
      ],
    },
    reports: reportLinksFor("navigation-sections-2026-12-21"),
  },
  {
    version: "v1.21.0",
    date: "2026-12-18",
    title: "SEO audit: six reports you can read here",
    simple: {
      summary: [
        "On 18 December 2026 the website was checked from top to bottom for how well it shows up in Google, how it looks when shared on Facebook, and how fast it loads on phones. The six reports from that check can now be read here: they're listed under Reports below.",
        "In short: Google can find and read the site, and nothing is blocking it. But most of the 302 posts are hard for Google to reach, every post looks like the homepage when it's shared on Facebook, the pictures make pages slow on phones, and page titles and descriptions don't suit Bengali readers.",
        "Nothing on the website has been changed yet. The reports explain what to fix and in what order; the first fixes are small.",
      ],
      tutorial: [
        "Under Reports below, open the Executive summary first. It gives the overall picture and the five most important points.",
        "Inside a report, the buttons at the top switch between the six reports, and the links inside the text take you straight to the finding or report they name.",
        "Back to Changelogs, at the top of each report, brings you back here.",
      ],
    },
    advanced: {
      changes: [
        {
          type: "added",
          text: "The SEO audit of 2026-12-18 (read-only: technical, on-page, content, performance and accessibility; 39 findings: 0 critical, 6 high, 19 medium, 14 low; remediation roadmap R-01 to R-24) is published in the dashboard. Nothing on the site was changed by the audit or by this release.",
          files: ["lib/reports/documents/seo-audit-2026-12-18.ts (new)"],
        },
        {
          type: "added",
          text: "Report viewer at /admin/changelogs/reports/<set>/<report> (the set's own URL opens its first document; unknown set or document is a 404). Server-rendered with react-markdown and remark-gfm, inside the (protected) layout like every admin page. Headings get GitHub's ids and the reports' <a id> finding markers become empty anchors, so links between reports land on the right finding; any other raw HTML shows as text, as before. Links to the audit's evidence files, which are not published, show as plain text; external links open in a new tab.",
          files: [
            "app/admin/(protected)/changelogs/reports/[set]/[report]/page.tsx (new)",
            "app/admin/(protected)/changelogs/reports/[set]/page.tsx (new)",
            "components/admin/ReportMarkdown.tsx (new)",
            "lib/reports/registry.ts (new)",
            "lib/reports/markdown.ts (new)",
            "lib/reports/content.ts (new)",
          ],
        },
        {
          type: "added",
          text: "Changelog entries can carry reports (optional `reports`, links built by reportLinksFor); the Changelogs tab lists them under the entry in both Simple and Advanced views. The report text is imported only by the report page, never by the Changelogs page or a client bundle.",
          files: ["lib/changelog-data.ts", "components/admin/ChangelogBrowser.tsx"],
        },
        {
          type: "changed",
          text: "New dependency remark-gfm ^4.0.1 (GitHub-flavoured Markdown, for the reports' tables), used only by the report viewer. The public post, phase and feature Markdown is rendered exactly as before.",
          files: ["package.json", "package-lock.json"],
        },
        {
          type: "security",
          text: "No change to authentication, the proxy.ts admin gate, RLS, CSP, rate limits or any public page. The reports are static text in the repository, like this changelog, so they can also be read on GitHub; they hold no secrets, credentials or personal data, and the audit's evidence files are not included. Tests: npm test 128 (7 new: registry, heading ids, link resolution, and every document rendered with its links checked against real ids). Local production build against a fake Supabase, headless Chromium, 27/27: anonymous requests redirect to /admin/login; the Reports card in both views and only on this entry; cross-report and in-page links land on the finding; unknown or prototype-named reports show the 404 page; no sideways overflow at phone width; no console errors or CSP violations beyond the fake server's own ws:// realtime socket.",
          files: ["tests/unit/reports.test.ts (new)"],
        },
      ],
    },
    reports: reportLinksFor("seo-audit-2026-12-18"),
  },
  {
    version: "v1.20.0",
    date: "2026-10-22",
    title: "Posts: View More, View on Site, and every post back in the dashboard",
    simple: {
      summary: [
        "The Notable Works page on the website now has a \"View More\" button instead of page numbers. Each press adds the next posts below the ones already showing, so visitors can keep scrolling down.",
        "When you edit a post, Delete Post now sits on its own line under the title, and next to it a new View on Site button opens that post on the website in a new tab. A draft can't be viewed on the site until it's published, so the button says so instead.",
        "The Posts tab shows every post again. It used to stop at June 2021 because it only ever loaded 200 posts; the older ones, back to 2015, were safe all along. Posts are now split into pages of 25, with a search box at the top left that looks through titles and text, in Bengali or English.",
      ],
      tutorial: [
        "To find a post, type a word from its title or text in the search box on the Posts tab and press Search. Clear goes back to the full list.",
        "Use the page numbers under the list to move between pages; they keep your search.",
        "To check a post on the website, open it and press View on Site.",
      ],
    },
    advanced: {
      rootCause:
        "The admin Posts page fetched .limit(200) in feed order (pinned, then newest), so posts after the 200th were never fetched. On 2026-10-22 the public archive had 257 published posts; its 200th (page 17, eighth card, 10 June 2021 9:21 AM) is exactly where the admin list ended. No data was missing. The editor's Delete Post wrapped because it shared a flex row with a long two-line title.",
      changes: [
        {
          type: "fixed",
          text: "Admin Posts: server-side pages of 25 (range + exact count) instead of .limit(200); every post reachable. Ordering pinned, published_at, created_at, id (id makes the order total). A page past the end redirects to the last page.",
          files: ["app/admin/(protected)/posts/page.tsx", "lib/queries/admin-posts.ts (new)", "app/admin/(protected)/posts/PostList.tsx"],
        },
        {
          type: "added",
          text: "Admin Posts search at the top left: title or body ilike, in the URL (?q=&page=); a new search starts at page 1, page links keep the search. The text is reduced to letters, combining marks (Bengali vowel signs, virama), digits, spaces, hyphens and ZWJ/ZWNJ before entering the PostgREST or() filter, max 80 characters.",
          files: ["app/admin/(protected)/posts/page.tsx", "lib/queries/admin-posts.ts (new)"],
        },
        {
          type: "added",
          text: "/notable-works: View More appends batches of 12 from the new GET /api/posts?page=N (card data only, fixed batch size, page 1-1000 else 400, 503 on database errors, published posts only via the cached getPostsList). Duplicates skipped by id; error with Try again; end message. The control is a real ?page=N+1 link for no-JS and crawlers.",
          files: ["app/(site)/notable-works/page.tsx", "components/posts/NotableWorksArchive.tsx (new)", "app/api/posts/route.ts (new)", "lib/post-cards.ts (new)"],
        },
        {
          type: "fixed",
          text: "Post editor: Delete Post on its own row under the title (bordered, no wrapping) with View on Site beside it (new tab to /posts/<id>; disabled with the reason for drafts). DeleteEntityButton takes an optional className, default unchanged.",
          files: ["app/admin/(protected)/posts/[id]/page.tsx", "app/admin/(protected)/posts/ViewOnSiteLink.tsx (new)", "components/admin/DeleteEntityButton.tsx"],
        },
        {
          type: "changed",
          text: "getPostsList throws on database errors instead of caching an empty list for 10 minutes (PGRST103, past the end, is still an empty page); the homepage feed and /notable-works use getPostsListOrEmpty to keep their empty state. Admin Posts rows wrap their controls under the title below 640px.",
          files: ["lib/queries/posts.ts", "app/(site)/page.tsx", "app/admin/(protected)/posts/PostList.tsx"],
        },
        {
          type: "security",
          text: "No change to authentication, the proxy.ts admin gate, RLS, CSP or rate limits. The public endpoint returns only what the public archive already shows. Tests: npm test 121 (23 new); headless Edge against the production build with a fake Supabase, 78/78.",
          files: ["tests/unit/post-cards.test.ts (new)", "tests/unit/posts-api.test.ts (new)", "tests/unit/admin-posts.test.ts (new)"],
        },
      ],
    },
  },
  {
    version: "v1.19.0",
    date: "2026-10-18",
    title: "Email: an Emails section, complaint receipts, office alerts and reminders",
    simple: {
      summary: [
        "A new Emails section in the dashboard, with six parts: Inbox (mail sent to the office's @janatardipak.com addresses), Drafts, Outbox (anything not sent yet), Sent, Trashed and New Message. Every dashboard account can use all of it.",
        "Write an email in New Message and press Send, or Save draft to finish it later. Drafts are kept safely, even if you close the browser.",
        "If something can't be sent, it waits in the Outbox with the reason and a Retry button. A message is never sent twice, even if Send is pressed twice.",
        "Moving a message to Trashed doesn't delete it: Restore puts it back. Trashing a sent email doesn't take it back from the person who received it.",
        "People who file a complaint can add their email address (it's optional) and get a confirmation with their reference number. It never repeats what they wrote, their phone number or their photos. The office can also be emailed about every new complaint, and get regular reminders about unresolved ones.",
        "The complaint form is better protected against spam. Faking an internet address no longer gets round the limit of 5 complaints an hour, and a flood of complaints can't flood the office with emails or use up the daily email allowance: extra emails are skipped and listed in Settings, and every complaint is still saved.",
        "Receiving email is switched off for now, so the Inbox stays empty. Sending works: confirmations, office alerts, reminders and New Message.",
      ],
      tutorial: [
        "Open Emails from the sidebar.",
        "To write an email, open New Message, fill in To, Subject and the message, then press Send. Press Save draft instead to keep it in Drafts.",
        "To finish a draft, open Drafts and click it.",
        "If a message shows up in the Outbox as Failed, read the reason, then press Retry or move it to Trashed.",
        "Settings (top right) is where you choose the sender name, the reply-to address, who gets new-complaint alerts and reminders, and the reminder schedule. \"Send a test email to myself\" checks that sending works.",
      ],
    },
    advanced: {
      rootCause:
        "New feature, not a fix. Built on the existing stack only (Render, Supabase, the previous provider's REST API, no SDK), on top of v1.18.1. Go-live needs: the additive migration applied, the previous provider's key, sender and webhook-secret variables / CRON_SECRET on Render, the previous provider's webhook, a scheduler calling /api/cron/email, and (inbox only) the previous provider's receiving plus its MX record. See docs/email-system.md.",
      changes: [
        {
          type: "added",
          text: "Admin > Emails with six sections over email_messages and email_inbound (rules in lib/email/mailbox.ts): Inbox, Drafts (status 'draft', persisted, optimistic concurrency on updated_at), Outbox (mailbox kinds not yet accepted: pending/sending/failed/skipped, with Retry), Sent (sent_at set, delivery status from webhooks), Trashed (soft delete via trashed_at, Restore), New Message (Send, Save draft, Discard). Settings is a secondary link; its history lists system emails only.",
          files: ["app/admin/(protected)/emails/ (new)", "lib/email/mailbox.ts (new)", "components/admin/AdminSidebar.tsx"],
        },
        {
          type: "security",
          text: "Every dashboard administrator (any profile, ADMIN or USER) has full access; every server action calls requireAdmin(); read policies use is_admin() (= has a profile); no Emails code uses requireOwner. Exactly once: dedupe_key = the previous provider's Idempotency-Key, and sending a draft is a compare-and-set draft -> pending; trashed rows are never claimed. Sender fixed server-side; 20/hour and 50/day across all administrators counted on queued_at; tests only to the signed-in administrator's own address.",
          files: ["app/admin/(protected)/emails/actions.ts", "lib/email/store.ts", "lib/email/outbox.ts"],
        },
        {
          type: "security",
          text: "Public form rate limits (complaints 5/hour, upload URLs 30/hour) now key on CF-Connecting-IP instead of the client-controlled leftmost X-Forwarded-For entry (09-26 audit S1; a production probe on 2026-10-18 showed Cloudflare refuses a client-sent CF-Connecting-IP with error 1000, overwrites True-Client-IP and strips X-Real-IP, while X-Forwarded-For keeps the forged value in front). IPv6 is keyed by /64. The temporary /api/debug-client-ip route is removed. Complaint emails are capped: office notifications 30/hour, receipts + notifications 50 per 24 hours (half of the previous provider's free 100/day), skipped rows excluded from every cap count. Receiving is off unless the previous provider's inbox switch set to true: email.received is acknowledged and dropped after the signature check.",
          files: ["lib/client-ip.ts (new)", "app/(site)/complaints/actions.ts", "app/api/complaints/upload-url/route.ts", "app/api/debug-client-ip/route.ts (deleted)", "lib/email/complaint-emails.ts", "lib/email/store.ts", "lib/email/config.ts", "the previous provider's webhook route (removed in v1.25.0)"],
        },
        {
          type: "added",
          text: "Optional contact_email on complaints, plus a citizen receipt containing only the reference, time, office contact and a no-guaranteed-outcome note (3 per address per day, 20 per hour). The office notification carries an authenticated deep link (/admin/complaints?complaint=<id>). Both are queued after the complaint is saved and sent in after(); a failure never fails the submission.",
          files: ["app/(site)/complaints/actions.ts", "components/complaints/ComplaintForm.tsx", "lib/email/complaint-emails.ts", "lib/email/templates.ts"],
        },
        {
          type: "added",
          text: "Outbox (email_messages): compare-and-set claims, payload frozen on first attempt, retries at 1m/5m/30m/2h/6h, up to 6 attempts within 23h, stale 'sending' reclaimed after 10 minutes; webhook delivery statuses applied monotonically. Reminder schedule maths (daily/weekly/monthly/every N days or months, zoned, DST-safe), one email per occurrence.",
          files: ["lib/email/outbox.ts", "lib/email/store.ts", "the previous provider's client (removed in v1.25.0)", "lib/email/schedule.ts", "lib/email/reminders.ts"],
        },
        {
          type: "added",
          text: "/api/cron/email (timing-safe Bearer CRON_SECRET, 404 when unset): reminder -> outbox -> inbound bodies -> retention (system emails 90 days, correspondence and received mail 365 days, drafts never) -> heartbeat. The previous provider's webhook route: HMAC signature over the raw body (5-minute tolerance), 256 KB cap, 404 without the previous provider's webhook secret; email.received stored once per the previous provider's id, body fetched with size bounds (needs a Full-access key).",
          files: ["app/api/cron/email/route.ts", "lib/email/dispatch.ts", "the previous provider's webhook route (removed in v1.25.0)", "lib/email/webhook-signature.ts", "lib/email/inbound.ts"],
        },
        {
          type: "added",
          text: "Migration 20261017000000_email_system.sql, additive and idempotent, NOT applied: email_settings, email_messages (draft status, queued_at, trashed_at/trashed_by), email_inbound (trashed_at/trashed_by); select-only RLS via is_admin(); re-runnable over its 10-17 draft. Tested on a disposable Postgres (PGlite) 14/14.",
          files: ["supabase/migrations/20261017000000_email_system.sql (new)", "types/database.types.ts", "types/domain.ts"],
        },
        {
          type: "changed",
          text: "/privacy (18 October 2026) covers the email field, the receipt, the previous email provider, and that email exchanged with the office is kept up to a year (needs Mr. Dipak's approval). Consent wording says 'contact details'. Admin complaint detail shows the citizen's email. .env.example documents the new variables. New dependency sanitize-html 2.18.0 (pinned).",
          files: ["app/(site)/privacy/page.tsx", "app/admin/(protected)/complaints/ComplaintDetailModal.tsx", ".env.example", "package.json", "docs/email-system.md (new)"],
        },
        {
          type: "fixed",
          text: "A receipt-cap unit test depended on the real date (it failed after 2026-10-18 06:00 UTC); every call now passes the injected test clock, with a regression test at dates in 2020 and 2035. npm test: 98 tests; end-to-end 18/18; headless Edge 4/4; abuse-fix checks 5/5; the 2026-09-28 smoke suite 12 passed, 0 failed.",
          files: ["tests/unit/email-outbox.test.ts", "tests/unit/email-mailbox.test.ts (new)", "tests/unit/email-boundaries.test.ts"],
        },
      ],
    },
  },
  {
    version: "v1.15.0",
    date: "2026-09-17",
    title: "Render memory hardening + the page you're reading right now",
    simple: {
      summary: [
        "We double-checked the site's Render crash (the one that took the whole dashboard down until someone cleared the cache): a full audit found the caching system was never actually the problem — it's already capped and healthy. The real fix is Render's memory limit setting, which is confirmed in place. On top of that we tightened a few safety margins anyway, for extra peace of mind.",
        "This Changelogs page now exists, so you don't have to ask a developer \"what did that last update actually do\" — pick a date, pick a version, and read it in plain English.",
        "Fixed an occasional \"Invalid time value\" error in the server logs. It only happened if a post's publish date/time was somehow malformed; that's now caught and handled gracefully instead of crashing.",
        "Removed the Meta App ID/App Secret fields from Settings > Media & Display. They never actually worked (a database setup step behind them was never finished), and Facebook/Instagram embeds don't depend on them anyway.",
      ],
      tutorial: [
        "Open Changelogs from the sidebar.",
        "Pick a date on the left — the versions shipped that day appear underneath it.",
        "Click a version to see what changed.",
        "Use the Simple / Advanced switch at the top to choose plain-English or technical detail — switching is instant, no page reload.",
      ],
    },
    advanced: {
      rootCause:
        "User-reported hypothesis was that in-memory caching (kept for low egress) was accumulating and causing the exit-134 (V8 heap OOM) crashes. Three parallel Explore passes over the full repo found no unbounded cache anywhere: lib/rate-limit.ts's Map is capped at 5000 keys (FIFO eviction); every unstable_cache call site (6 total) caches only small Postgres row/aggregate data, never image/video bytes, behind Next's own already-bounded 50MB in-memory Data Cache LRU; no on-disk cache precedent exists in server runtime code. The prior session's own diagnosis (see the 2026-09-16 dossier) was a V8 heap-ceiling/headroom mismatch (~256MB auto-sized ceiling on a 512MB container), not a leak — confirmed unchanged by this session's audit. NODE_OPTIONS=--max-old-space-size=400 (documented in .env.example since 2026-09-16) is the actual fix and was confirmed already set on Render.",
      changes: [
        {
          type: "changed",
          text: "next.config.ts: added an explicit cacheMaxMemorySize: 20MB (down from Next's implicit 50MB default) for the Data Cache, making the existing bound intentional rather than relying on an undocumented default.",
          files: ["next.config.ts"],
        },
        {
          type: "changed",
          text: "app/(site)/page.tsx: getHomepageSections()'s features/phases/organizations/cta_buttons queries — previously unpaginated — now carry the same .limit(200) safety-cap pattern already used on the admin posts/features list pages.",
          files: ["app/(site)/page.tsx"],
        },
        {
          type: "added",
          text: "lib/changelog-data.ts: new structured changelog data source (version, date, simple + advanced content per entry) backing the new admin Changelogs tab.",
          files: ["lib/changelog-data.ts (new)"],
        },
        {
          type: "added",
          text: "app/admin/(protected)/changelogs/page.tsx + components/admin/ChangelogBrowser.tsx: new admin page — Date-then-Version navigation, an instant client-side Simple/Advanced toggle (useTransition, zero re-fetch, since all content for every entry is already in the client's initial props).",
          files: [
            "app/admin/(protected)/changelogs/page.tsx (new)",
            "components/admin/ChangelogBrowser.tsx (new)",
            "components/admin/AdminSidebar.tsx",
          ],
        },
        {
          type: "security",
          text: "Full re-audit of every app/api/*/route.ts and server action, NEXT_PUBLIC_* usage, and proxy.ts's CSP directive set: zero regressions from the 2026-09-15/09-16 baselines. No route/action lacks appropriate auth or validation; no secret is client-exposed; CSP matches the documented post-R2/post-Facebook-embed state.",
        },
        {
          type: "fixed",
          text: "RangeError: Invalid time value, root cause found: app/admin/(protected)/posts/actions.ts's published_at handling only truthy-checked the admin's datetime input before calling new Date(...).toISOString(), never validating it actually parsed. New lib/safe-date.ts (parseValidDate, plus safeDate/safeToISOString for future call sites) backs a proper guard there; PostForm.tsx's Zod schema gained a matching .refine() so an unparseable value fails as a normal form error instead of reaching the server. A full repo-wide audit of every date-formatting call site found no other one at genuine risk.",
          files: ["lib/safe-date.ts (new)", "app/admin/(protected)/posts/actions.ts", "app/admin/(protected)/posts/PostForm.tsx"],
        },
        {
          type: "changed",
          text: "ChangelogBrowser.tsx's date formatter and /admin/usage's istDateString() hardened as low-risk hygiene fixes surfaced by the same date audit (a hypothetical hand-typo'd changelog date, and a fragile toLocaleString()-round-trip pattern, respectively).",
          files: ["components/admin/ChangelogBrowser.tsx", "app/admin/(protected)/usage/page.tsx"],
        },
        {
          type: "changed",
          text: "Removed the non-functional Meta App ID/App Secret fields from Settings > Media & Display (MetaOEmbedSettingsForm.tsx, integration-actions.ts deleted) — they wrote to integration_settings, whose schema migration was never actually applied to the live database, so saving always failed. The 3-tier Facebook embed fallback (XFBML → iframe → outbound link) never depended on these credentials.",
          files: [
            "app/admin/(protected)/settings/MetaOEmbedSettingsForm.tsx (removed)",
            "app/admin/(protected)/settings/integration-actions.ts (removed)",
            "app/admin/(protected)/settings/page.tsx",
            "lib/settings-nav.ts",
            "components/embeds/FacebookEmbed.tsx",
          ],
        },
        {
          type: "security",
          text: "Re-confirmed ENABLE_ADMIN_2FA left unset safely skips the OTP challenge (strict === \"true\" check) rather than dead-ending a login.",
        },
      ],
    },
  },
  {
    version: "v1.14.0",
    date: "2026-09-16",
    title: "Fixed the Render crash; made the dashboard feel instant",
    simple: {
      summary:
        "The site was crashing on Render (\"exit status 134\") because the server ran out of memory — mostly triggered by uploading a large admin video. We shrank the maximum upload size and a few internal limits so a single upload can't push the server over the edge, and added logging so any future crash leaves a clear trail instead of a mystery. Separately, the admin dashboard was slow to navigate and could pile up requests if you clicked around impatiently — every sidebar link now shows an instant loading bar and disables itself while a page is loading, so clicking twice can't cause problems, and pages that only needed one piece of data now skip fetching the other eight.",
      tutorial: [
        "Nothing to configure — navigation is just faster now. A thin progress bar appears at the top while a page loads.",
        "Video uploads in the dashboard are capped at 25MB (down from 100MB) — if a video is larger, compress or trim it before uploading.",
      ],
    },
    advanced: {
      rootCause:
        "Render production crashed repeatedly with exit status 134 (confirmed V8 'JavaScript heap out of memory' from the crash log, not a native-module or assertion failure). The container's auto-sized V8 heap ceiling (~256MB) left almost no headroom over the app's steady-state footprint, and app/api/admin/upload/route.ts fully buffered uploads in memory with a 100MB video cap — a single admin video upload could transiently double-buffer ~200MB on top of that baseline.",
      changes: [
        {
          type: "fixed",
          text: "MAX_VIDEO_BYTES reduced 100MB → 25MB; experimental.serverActions.bodySizeLimit reduced 30mb → 1mb (a leftover from the pre-R2 complaint upload path, now dead).",
          files: ["app/api/admin/upload/route.ts", "next.config.ts", ".env.example"],
        },
        {
          type: "added",
          text: "instrumentation.ts/instrumentation-node.ts: periodic process.memoryUsage() logging (15 min) and onRequestError logging with digests, so a future crash leaves a trace.",
          files: ["instrumentation.ts (new)", "instrumentation-node.ts (new)"],
        },
        {
          type: "added",
          text: "AdminNavPendingContext (shared useTransition pending state): every sidebar/Settings-tab link shows a top progress bar and disables itself the instant it's clicked, so rage-clicking can't stack concurrent server requests.",
          files: ["components/admin/AdminNavPendingContext.tsx (new)", "components/admin/AdminTopProgressBar.tsx (new)", "components/admin/AdminSidebar.tsx"],
        },
        {
          type: "added",
          text: "app/admin/(protected)/loading.tsx: shared skeleton fallback for a page's own data fetch (doesn't cover the shared layout's auth fetch).",
          files: ["app/admin/(protected)/loading.tsx (new)"],
        },
        {
          type: "changed",
          text: "/admin/settings now fetches only the active tab's data instead of unconditionally querying all 9 tables on every load.",
          files: ["app/admin/(protected)/settings/page.tsx"],
        },
        {
          type: "changed",
          text: "Admin layout/Overview/Settings share one react cache()-wrapped auth/profile lookup (lib/admin-auth.ts) instead of 3 independent Supabase Auth calls per navigation.",
          files: ["lib/admin-auth.ts (new)", "app/admin/(protected)/layout.tsx", "app/admin/(protected)/page.tsx", "app/admin/(protected)/settings/page.tsx"],
        },
        {
          type: "changed",
          text: "posts/features/phases admin list queries capped at .limit(200) — a safety cap, not real pagination.",
          files: ["app/admin/(protected)/posts/page.tsx", "app/admin/(protected)/features/page.tsx"],
        },
        {
          type: "changed",
          text: "The 6 heaviest @dnd-kit Settings managers now load via next/dynamic, so /admin/settings' client bundle only pays for whichever tab is open.",
          files: ["app/admin/(protected)/settings/page.tsx"],
        },
        {
          type: "changed",
          text: "SessionTimer.tsx no longer resets on scroll/touchstart — only pointerdown/keydown keeps the 15-minute session alive.",
          files: ["components/admin/SessionTimer.tsx"],
        },
        {
          type: "security",
          text: "Dedicated review of this diff: no high/medium findings. Repo-wide dead-code/dependency audit: eslint clean, no unused deps/files/assets.",
        },
      ],
    },
  },
  {
    version: "v1.13.1",
    date: "2026-09-15",
    title: "Fixed: every image and video on the site had stopped loading",
    simple: {
      summary:
        "Right after moving media storage to Cloudflare, every image and video on the public site silently failed to load — not broken files, just blocked by the browser's own security rules because we'd forgotten to tell it the new storage location was trusted. Fixed within hours of the migration; nothing else changed for visitors.",
    },
    advanced: {
      rootCause:
        "The Content-Security-Policy's img-src/media-src directives in proxy.ts were never updated to include the R2 host after v1.13.0 moved every media URL in the database to R2 — every image/video request was blocked by CSP enforcement, not missing or 404ing. next.config.ts's remotePatterns was already correct but inert (media renders as plain <img>/<video>, not next/image). Verified by diffing the live CSP header against real rendered <img src> values.",
      changes: [
        {
          type: "fixed",
          text: "Added R2_PUBLIC_DOMAIN and the raw {account}.r2.cloudflarestorage.com endpoint to img-src/media-src, and the latter to connect-src too (needed for the complaint form's direct-to-R2 presigned upload).",
          files: ["proxy.ts"],
        },
        {
          type: "security",
          text: "Full audit of the R2/complaints surface added in v1.13.0: no NEXT_PUBLIC_-prefixed secrets, no client component imports a server-only R2/service-role module.",
        },
        {
          type: "security",
          text: "/api/admin/upload's DELETE handler now validates the key's folder prefix before calling deleteFromR2, instead of trusting any key an authenticated admin's browser sends.",
          files: ["app/api/admin/upload/route.ts"],
        },
      ],
    },
  },
  {
    version: "v1.13.0",
    date: "2026-09-15",
    title: "Moved media storage to Cloudflare R2; new Usage Metrics dashboard",
    simple: {
      summary:
        "All site photos/videos now live on Cloudflare R2 instead of Supabase, which is faster and doesn't cost anything extra as the site grows (Cloudflare doesn't charge for bandwidth). Citizen complaint attachments got their own separate, private storage bucket that can never accidentally become public. The old Egress Monitor page is now the fuller \"Usage Metrics\" dashboard, showing how much storage and database bandwidth you're using against the free plan limits.",
      tutorial: [
        "Open Usage Metrics from the sidebar to see storage used and free-tier headroom, in Simple mode by default.",
        "Switch to Advanced mode for a monthly breakdown and live Cloudflare operation counts (only shown if a Cloudflare API token is configured).",
      ],
    },
    advanced: {
      changes: [
        {
          type: "added",
          text: "Cloudflare R2 as primary object storage for admin media, via a server-side upload proxy (app/api/admin/upload/route.ts) — a browser never holds R2's signing key directly. Every existing upload call site (Features, Phases, Posts, Settings image pickers) was rewired to go through it.",
          files: [
            "app/api/admin/upload/route.ts (new)",
            "lib/r2.ts (new)",
            "lib/media-upload-client.ts (new)",
            "components/admin/MediaManager.tsx",
            "app/admin/(protected)/features/[id]/page.tsx",
            "app/admin/(protected)/features/actions.ts",
            "app/admin/(protected)/phases/PhasePhotosManager.tsx",
            "app/admin/(protected)/phases/actions.ts",
            "app/admin/(protected)/posts/PostThumbnailUploader.tsx",
            "app/admin/(protected)/posts/[id]/page.tsx",
            "app/admin/(protected)/posts/actions.ts",
            "app/admin/(protected)/settings/OrganizationsManager.tsx",
            "app/admin/(protected)/settings/SiteImageUploader.tsx",
            "app/admin/(protected)/settings/actions.ts",
            "next.config.ts",
          ],
        },
        {
          type: "added",
          text: "One-off migration (scripts/migrate-supabase-to-r2.ts, npm run migrate:r2) copied every Supabase Storage file to R2 and rewrote every stored URL. Ran successfully: 402 files transferred, 0 failed, 390 DB rows updated. Nothing deleted from Supabase Storage.",
          files: ["scripts/migrate-supabase-to-r2.ts (new)", "package.json / package-lock.json"],
        },
        {
          type: "added",
          text: "Citizen complaint attachments move to R2 through a separate, private bucket (R2_COMPLAINT_BUCKET_NAME) reached only via presigned PUT/GET URLs — the admin-media bucket's public-access toggle is bucket-wide, so mixing private submissions into it would have exposed them.",
          files: [
            "lib/r2-complaints.ts (new)",
            "app/api/complaints/upload-url/route.ts (new)",
            "app/(site)/complaints/actions.ts",
            "app/admin/(protected)/complaints/actions.ts",
            "app/admin/(protected)/complaints/page.tsx",
            "lib/complaints-cleanup.ts",
            ".env.example",
          ],
        },
        {
          type: "added",
          text: "Client-side WebP compression and WebCodecs video re-encoding for complaint uploads — no file bytes pass through the Next.js server.",
          files: ["lib/video-transcode.ts (new)", "components/complaints/ComplaintMediaPicker.tsx (new)", "components/complaints/ComplaintForm.tsx"],
        },
        {
          type: "added",
          text: "Usage Metrics dashboard (/admin/usage, Simple/Advanced) replacing Egress Monitor — real R2 storage size/object counts alongside Supabase egress telemetry, with optional live Cloudflare operation counts.",
          files: ["app/admin/(protected)/usage/page.tsx (new)", "lib/r2-usage.ts (new)", "lib/cloudflare-analytics.ts (new)", "app/admin/(protected)/egress/page.tsx (new)", "components/admin/AdminSidebar.tsx"],
        },
        {
          type: "changed",
          text: "Storage deletes route to R2 or legacy Supabase Storage per-object based on key shape, since both backends coexist until old buckets are cleaned up by hand.",
          files: ["lib/storage-delete.ts (new)", "lib/complaint-storage-delete.ts (new)"],
        },
        {
          type: "fixed",
          text: "Migration script's header-corruption bug: .env.local's CRLF line endings leaked a stray \\r into R2's signed Authorization header. Fixed by sanitizing every parsed value.",
          files: ["scripts/migrate-supabase-to-r2.ts (new)"],
        },
        {
          type: "security",
          text: "Complaint attachments deliberately kept out of the public R2 bucket to avoid exposing private citizen submissions.",
          files: ["lib/r2-complaints.ts (new)"],
        },
      ],
    },
  },
  {
    version: "v1.12.0",
    date: "2026-09-15",
    title: "Facebook/Instagram embed settings + smarter link warnings",
    simple: {
      summary:
        "Added a place in Settings to connect a Meta (Facebook) developer account so post embeds can work more reliably, with a \"Test Connection\" button so you know immediately if it's set up right. The post editor now warns you inline if a link you've pasted won't embed properly (with a one-click way to turn it into a plain button instead), and a failed embed now shows a \"Watch on Facebook/YouTube\" card instead of just disappearing.",
      tutorial: [
        "Go to Settings > Media & Display.",
        "Enter your Meta App ID and App Secret, then click Test Connection to confirm they work.",
        "In the post editor, paste a Facebook/Instagram link — if it needs the source post to be Public, you'll see a note right there.",
      ],
    },
    advanced: {
      changes: [
        {
          type: "added",
          text: "Meta oEmbed API Settings card: App ID/Secret with a Test Connection button against Meta's Graph API. Credentials live in a new integration_settings table (admin-only RLS), not site_settings (public-readable via the anon key).",
          files: [
            "app/admin/(protected)/settings/MetaOEmbedSettingsForm.tsx (new)",
            "app/admin/(protected)/settings/integration-actions.ts (new)",
            "app/admin/(protected)/settings/actions.ts",
            "app/admin/(protected)/settings/page.tsx",
            "lib/settings-nav.ts",
            "supabase/migrations/20260929000000_integration_settings.sql (new)",
            "types/database.types.ts",
          ],
        },
        {
          type: "added",
          text: "Real-time embed validation in the post editor's link rows; Facebook/Instagram links get a Public-source-post note.",
          files: ["app/admin/(protected)/posts/PostForm.tsx"],
        },
        {
          type: "added",
          text: "Load-failure fallback on PostEmbed: a blocked/failed iframe renders a \"Watch on Facebook/YouTube\" card instead of silently hiding.",
          files: ["components/posts/PostEmbed.tsx"],
        },
        {
          type: "added",
          text: "search_tags (site_settings) + tag manager UI, feeding metadata.keywords and a new JSON-LD @graph (WebSite + Person).",
          files: ["app/(site)/layout.tsx", "app/(site)/posts/[id]/page.tsx", "app/admin/(protected)/settings/SeoSnippetForm.tsx", "supabase/migrations/20260929010000_search_tags.sql (new)", "types/domain.ts"],
        },
        {
          type: "changed",
          text: "PasswordInput's required attribute made opt-out, so it's reusable for an optional secret field.",
          files: ["components/admin/PasswordInput.tsx"],
        },
        {
          type: "security",
          text: "Meta App Secret isolated in the new admin-only integration_settings table rather than the public-readable site_settings row.",
          files: ["supabase/migrations/20260929000000_integration_settings.sql (new)"],
        },
      ],
    },
  },
  {
    version: "v1.11.0",
    date: "2026-09-15",
    title: "Google search snippet editor + reorganized Settings menu",
    simple: {
      summary:
        "You can now edit exactly what shows up when the site appears in Google search results — the title, description, and a live preview of how it'll look. Settings itself got reorganized into a collapsible sub-menu (General, Sections, Header, Hero, Media, Users) instead of one long page with tabs.",
      tutorial: [
        "Go to Settings > General.",
        "Edit the search title and description — a live counter and a Google-style preview show exactly how it'll appear.",
        "Save. The homepage was also fixed to load its data through the same fast caching path as every other public page.",
      ],
    },
    advanced: {
      changes: [
        {
          type: "added",
          text: "Google Search Snippet editor (meta title + description, live counter, Google-style preview), wired into app/(site)/layout.tsx's title/description/OpenGraph metadata.",
          files: [
            "app/admin/(protected)/settings/SeoSnippetForm.tsx (new)",
            "app/admin/(protected)/settings/BrowserTabSettingsForm.tsx (removed)",
            "app/(site)/layout.tsx",
            "supabase/migrations/20260928000000_meta_description.sql (new)",
            "types/database.types.ts",
          ],
        },
        {
          type: "added",
          text: "Granular cache tags (TAG_SETTINGS, TAG_POSTS_LIST, TAG_POST_ITEM(id), TAG_SECTIONS) via new shared lib/queries/{settings,posts}.ts reads, replacing one coarse PUBLIC_CACHE_TAG.",
          files: ["lib/queries/posts.ts (new)", "lib/queries/settings.ts (new)", "lib/cache.ts", "app/(site)/page.tsx", "app/(site)/posts/[id]/page.tsx", "app/(site)/notable-works/page.tsx"],
        },
        {
          type: "changed",
          text: "Settings sidebar entry converted into a collapsible sub-menu; page header/tab title now driven by the active tab; dropped the redundant in-page tab bar.",
          files: ["lib/settings-nav.ts (new)", "components/admin/AdminSidebar.tsx", "app/admin/(protected)/settings/SettingsTabs.tsx", "app/admin/(protected)/settings/page.tsx"],
        },
        {
          type: "changed",
          text: "Settings/posts admin actions now call targeted revalidateTag() instead of a coarse flush.",
          files: ["app/admin/(protected)/settings/actions.ts", "app/admin/(protected)/posts/actions.ts"],
        },
        {
          type: "fixed",
          text: "/complaints was querying Supabase directly on every request instead of going through the cache-first architecture every other public page used.",
          files: ["app/(site)/complaints/page.tsx"],
        },
      ],
    },
  },
  {
    version: "v1.10.0",
    date: "2026-09-14",
    title: "Favicon, browser tab title, and optional post times",
    simple: {
      summary:
        "The site now has a proper browser tab icon and an editable site title that appears in the browser tab. Each post can now optionally show its exact published time, not just the date.",
      tutorial: [
        "Go to Settings > General to edit the browser tab title.",
        "When writing or editing a post, toggle whether its published time is shown publicly.",
      ],
    },
    advanced: {
      changes: [
        {
          type: "added",
          text: "app/icon.tsx + public/favicon.ico (\"DC\" mark) as the sitewide favicon.",
          files: ["app/icon.tsx (new)", "public/favicon.ico (new)"],
        },
        {
          type: "added",
          text: "site_settings.site_title driving a sitewide <title> template via generateMetadata, with a dedicated Browser Tab Settings admin card.",
          files: [
            "app/admin/(protected)/settings/BrowserTabSettingsForm.tsx (new)",
            "app/admin/(protected)/settings/actions.ts",
            "app/admin/(protected)/settings/page.tsx",
            "app/(site)/layout.tsx",
            "supabase/migrations/20260926000000_site_title.sql (new)",
            "types/database.types.ts",
          ],
        },
        {
          type: "added",
          text: "posts.show_published_time, letting the editor toggle whether a post's published time renders publicly.",
          files: [
            "app/admin/(protected)/posts/PostForm.tsx",
            "app/admin/(protected)/posts/actions.ts",
            "supabase/migrations/20260927000000_post_optional_time.sql (new)",
            "lib/post-date.ts (new)",
            "components/posts/PostsFeed.tsx",
            "app/(site)/posts/[id]/page.tsx",
          ],
        },
        {
          type: "added",
          text: "Word-boundary truncation for long post titles in the browser tab.",
          files: ["lib/truncate-title.ts (new)", "components/site/SiteHeader.tsx"],
        },
        {
          type: "changed",
          text: "Dashboard layout uses h-dvh + independent scroll regions instead of body scroll, fixing the admin sidebar scrolling away on long pages.",
          files: ["app/admin/(protected)/layout.tsx", "components/admin/AdminSidebar.tsx"],
        },
        {
          type: "fixed",
          text: "The public site_settings query was breaking the entire header whenever a not-yet-migrated column was referenced explicitly — switched to select(\"*\") for resilience.",
          files: ["app/(site)/complaints/page.tsx", "app/(site)/notable-works/page.tsx"],
        },
      ],
    },
  },
  {
    version: "v1.9.0",
    date: "2026-09-13",
    title: "Sitemap and robots.txt for search engines",
    simple: {
      summary:
        "Added the standard files search engines use to discover and correctly index the site's pages, while keeping the admin dashboard out of search results entirely.",
    },
    advanced: {
      changes: [
        {
          type: "added",
          text: "app/sitemap.ts and app/robots.ts using the App Router metadata route convention, pointing crawlers to core public pages while excluding /admin.",
          files: ["app/robots.ts (new)", "app/sitemap.ts (new)"],
        },
      ],
    },
  },
  {
    version: "v1.8.0",
    date: "2026-09-13",
    title: "Egress & Cache Efficiency Monitor (later replaced by Usage Metrics)",
    simple: {
      summary:
        "Added a dashboard page showing how much database bandwidth caching was saving. This page was later replaced by the fuller Usage Metrics dashboard in v1.13.0 — the underlying tracking it introduced is still in use.",
    },
    advanced: {
      changes: [
        {
          type: "added",
          text: "Egress & Cache Efficiency Monitor at /admin/egress: new cache_metrics table + atomic record_cache_event() upsert function (RLS: admin-only SELECT, no direct write policy — every write goes through the SECURITY DEFINER function). Reduction-rate banner, baseline-vs-actual-vs-saved comparison, per-route hit/miss/bandwidth table, Today/7-day/30-day filter.",
          files: ["supabase/migrations/20260925000000_cache_metrics.sql (new)", "types/database.types.ts", "types/domain.ts", "app/admin/(protected)/egress/page.tsx (new)", "components/admin/AdminSidebar.tsx"],
        },
        {
          type: "added",
          text: "Hit/miss telemetry wired into lib/cache.ts's createTrackedCache() (drop-in unstable_cache replacement), used at all 5 public data-fetch call sites. Hit vs. miss detected via a monotonic per-route counter stamped into the cached value itself — confirmed race-free (a shared mutable flag would not have been) by checking recorded rows against known request counts on a running production server.",
          files: ["lib/cache.ts", "app/(site)/layout.tsx", "app/(site)/page.tsx", "app/(site)/notable-works/page.tsx", "app/(site)/posts/[id]/page.tsx", "app/(site)/phases/[id]/page.tsx"],
        },
        {
          type: "changed",
          text: "Build-source detection (RENDER/CI/GITHUB_ACTIONS) added to both Discord notification paths, each labeling its embed Remote or Local.",
          files: ["scripts/notify-discord.js", ".github/workflows/discord-notify.yml"],
        },
      ],
    },
  },
  {
    version: "v1.7.1",
    date: "2026-09-13",
    title: "Fixed a build break in automated deployment checks",
    simple: {
      summary:
        "A behind-the-scenes automated check (that runs every time code is pushed) started failing right after the previous update. Fixed the same day — never affected the live site, only the automated checks.",
    },
    advanced: {
      rootCause:
        "GitHub Actions' npm run build step has no NEXT_PUBLIC_SUPABASE_URL/ANON_KEY; once app/(site)/layout.tsx switched to the cookie-free public Supabase client, Next's build-time static-eligibility probe had no cookies() call left to trip its dynamic-bail signal, so it fully executed getSiteChrome() while probing /complaints and hit the missing env var. Passed locally only because .env.local happens to supply that value.",
      changes: [
        {
          type: "fixed",
          text: "Added export const dynamic = \"force-dynamic\" to app/(site)/layout.tsx so Next skips the static probe for every page under (site), matching reality (the CSP nonce already prevents static serving). Verified by building with .env.local removed entirely.",
          files: ["app/(site)/layout.tsx", "app/(site)/page.tsx"],
        },
      ],
    },
  },
  {
    version: "v1.7.0",
    date: "2026-09-13",
    title: "Added a caching layer to cut database bandwidth costs",
    simple: {
      summary:
        "Public pages now reuse recently-fetched data for up to a minute instead of re-querying the database on every visit, cutting database costs substantially. Images also now stay cached in visitors' browsers for 30 days instead of 1 hour, so repeat visits load faster.",
    },
    advanced: {
      changes: [
        {
          type: "added",
          text: "Public pages read through a new cookie-free public Supabase client, wrapped in unstable_cache(revalidate: 60, tags: ['public-content']) — verified: 5 back-to-back homepage requests produced only 1 actual database query.",
          files: ["utils/supabase/public.ts (new)", "lib/cache.ts (new)", "app/(site)/layout.tsx", "app/(site)/page.tsx", "app/(site)/notable-works/page.tsx", "app/(site)/posts/[id]/page.tsx", "app/(site)/phases/[id]/page.tsx"],
        },
        {
          type: "added",
          text: "revalidatePublicPages() for instant on-demand cache flush, wired into ~20 admin mutation call sites (arrangement, features, phases, posts, every Settings sub-area) so a dashboard save doesn't wait out the 60-second window.",
          files: [
            "app/admin/(protected)/arrangement/actions.ts",
            "app/admin/(protected)/features/actions.ts",
            "app/admin/(protected)/phases/actions.ts",
            "app/admin/(protected)/posts/actions.ts",
            "app/admin/(protected)/settings/actions.ts",
          ],
        },
        {
          type: "changed",
          text: "Supabase Storage upload cacheControl bumped from 1 hour to 30 days across all media types.",
          files: ["next.config.ts"],
        },
      ],
    },
  },
  {
    version: "v1.6.0",
    date: "2026-09-13",
    title: "Decimal slideshow speeds, Phase publish toggle, Phase detail pages",
    simple: {
      summary:
        "Slideshow speeds can now be set with decimals (like 2.5 seconds), not just whole numbers. Phases (life & career milestones) got their own draft/published toggle, just like galleries already had, and each Phase now has a \"Read More\" page with its full story and complete photo gallery.",
      tutorial: [
        "When editing a Phase or gallery, set the slideshow speed to any value like 2.5 using the number field.",
        "Toggle a Phase to Published when it's ready to appear on the site.",
      ],
    },
    advanced: {
      changes: [
        {
          type: "changed",
          text: "Converted all slideshow interval columns from integer to numeric(4,2), with step=\"0.1\" inputs, end to end.",
          files: [
            "supabase/migrations/20260924000000_phases_and_timer_enhancements.sql",
            "types/database.types.ts",
            "components/phases/PhaseSlideshow.tsx",
            "app/admin/(protected)/phases/PhaseForm.tsx",
            "app/admin/(protected)/features/FeatureForm.tsx",
          ],
        },
        {
          type: "added",
          text: "Dedicated is_published toggle for Phases, defaulting to draft on creation.",
          files: ["app/admin/(protected)/phases/actions.ts", "app/admin/(protected)/phases/PhaseForm.tsx"],
        },
        {
          type: "added",
          text: "Phase \"Read More\" page (/phases/[id]) with full narrative and uncapped photo gallery, each photo with caption and an optional per-photo fact/detail field.",
          files: ["app/(site)/phases/[id]/page.tsx", "components/phases/PhaseFullGallery.tsx", "app/admin/(protected)/phases/PhasePhotosManager.tsx"],
        },
        {
          type: "changed",
          text: "Conditional Phase media rendering: auto-advancing slideshow when interval > 0, otherwise a static grid capped at a configurable max_display_images.",
          files: [
            "components/phases/PhaseEntry.tsx",
            "components/phases/PhaseGallery.tsx",
            "components/features/FeatureSection.tsx",
            "components/posts/PostsFeed.tsx",
            "app/admin/(protected)/features/SectionList.tsx",
            "app/admin/(protected)/posts/PostForm.tsx",
            "app/admin/(protected)/arrangement/ArrangementManager.tsx",
            "lib/homepage-layout.ts",
            "app/(site)/page.tsx",
            "app/(site)/notable-works/page.tsx",
            "types/domain.ts",
          ],
        },
      ],
    },
  },
  {
    version: "v1.0.0",
    date: "2026-09-13",
    title: "Dedicated Arrangement page for reordering the homepage",
    simple: {
      summary:
        "Reordering homepage sections now has its own dedicated page, separate from the general Settings. Header and Hero are locked at the top, Footer locked at the bottom, and everything else (Posts, Organizations, each Feature/Phase) can be freely reordered or hidden between them.",
      tutorial: [
        "Open Arrangement from the sidebar.",
        "Drag a section, or use the up/down arrows, to reorder it.",
        "Click the eye icon to show or hide a section on the public site.",
      ],
    },
    advanced: {
      changes: [
        {
          type: "added",
          text: "Dedicated /admin/arrangement page, replacing the old Settings > Homepage Sections tab.",
          files: [
            "app/admin/(protected)/arrangement/page.tsx",
            "app/admin/(protected)/arrangement/ArrangementManager.tsx",
            "app/admin/(protected)/arrangement/actions.ts",
            "app/admin/(protected)/settings/page.tsx",
            "app/admin/(protected)/settings/HomepageLayoutManager.tsx (removed)",
            "components/admin/AdminSidebar.tsx",
          ],
        },
        {
          type: "added",
          text: "Drag-and-drop handles plus Move Up/Down buttons (disabled at the top/bottom of the movable zone) and a visibility toggle per section.",
          files: ["app/admin/(protected)/arrangement/ArrangementManager.tsx"],
        },
        {
          type: "added",
          text: "Audit log entry (UPDATE_ARRANGEMENT) whenever the layout order is saved.",
          files: ["app/admin/(protected)/arrangement/actions.ts", "app/admin/(protected)/settings/actions.ts", "app/admin/(protected)/features/actions.ts"],
        },
      ],
    },
  },
  {
    version: "v0.7.0",
    date: "2026-09-13",
    title: "Phases as a content type; Notable Works archive; admin presence",
    simple: {
      summary:
        "Added \"Phases\" (life & career milestones) as their own content type, then streamlined them under the existing Features model to cut duplicate code. Notable Works (posts) got its own archive page and post pinning. The dashboard now shows who else is currently logged in, keeps a 24-hour activity log, and works properly on mobile with a slide-in menu.",
      tutorial: [
        "Open the Modular Sections list to add a new Phase alongside your Image Galleries.",
        "Visit Activity Logs to see recent dashboard actions from any admin.",
      ],
    },
    advanced: {
      changes: [
        {
          type: "added",
          text: "Phases as first-class content (admin CRUD, public showcase, photo manager), then merged under Features as a distinct Section Type.",
          files: ["app/admin/(protected)/features/*", "app/admin/(protected)/phases/*", "app/(site)/page.tsx"],
        },
        {
          type: "changed",
          text: "Notable Works refactored: dedicated /notable-works archive page, post pinning, reworked carousel/slideshow.",
          files: ["app/(site)/notable-works/page.tsx (new)", "app/(site)/posts/[id]/page.tsx", "app/admin/(protected)/posts/PostForm.tsx"],
        },
        {
          type: "added",
          text: "Admin presence indicators and a 24-hour rolling activity log (dashboard_activity_logs), plus dedicated error boundaries for both the public site and the dashboard.",
          files: [
            "components/admin/AdminPresence.tsx (new)",
            "app/admin/(protected)/logs/page.tsx (new)",
            "lib/activity-log.ts (new)",
            "app/(site)/error.tsx (new)",
            "app/global-error.tsx (new)",
            "app/admin/(protected)/error.tsx (new)",
            "app/admin/(protected)/layout.tsx",
            "app/admin/(protected)/page.tsx",
          ],
        },
        {
          type: "added",
          text: "Responsive admin sidebar: slide-in mobile drawer replacing a desktop-only fixed sidebar.",
          files: ["components/admin/AdminSidebar.tsx (new)", "components/admin/MobileSidebarContext.tsx (new)"],
        },
        {
          type: "security",
          text: "Fixed an RLS infinite-recursion bug and audited every admin-auth policy end to end.",
          files: ["supabase/migrations/20260921000000_audit_and_fix_rls.sql (new)"],
        },
      ],
    },
  },
  {
    version: "v0.6.0",
    date: "2026-09-12",
    title: "Mandatory 2-step login (OTP), password self-service",
    simple: {
      summary:
        "Admin login now requires a code (sent by email/SMS) in addition to your password, for extra security. Admins can now change their own password, and the primary admin can reset another user's password if they get locked out.",
      tutorial: [
        "Log in as usual — you'll now also be asked for a 6-digit code sent to your email/phone.",
        "Go to your profile card to change your own password at any time.",
      ],
    },
    advanced: {
      changes: [
        {
          type: "added",
          text: "Mandatory two-step OTP login and a MODERATOR role tier.",
          files: [
            "app/admin/login/LoginForm.tsx (new)",
            "app/admin/verify-otp/VerifyOtpForm.tsx (new)",
            "lib/otp-login.ts",
            "lib/otp-session.ts",
            "proxy.ts",
            "supabase/migrations/20260915000000_moderator_role.sql (new)",
          ],
        },
        {
          type: "added",
          text: "Self-service password change and an admin-override reset for other users' passwords.",
          files: ["components/admin/ChangePasswordModal.tsx (new)", "components/admin/AdminResetPasswordModal.tsx (new)", "app/admin/(protected)/settings/UsersManager.tsx"],
        },
        {
          type: "fixed",
          text: "Broken handle_new_user Postgres trigger and a login Server Action redirect race condition that could leave a session in an inconsistent state.",
          files: ["lib/admin-guard.ts", "app/admin/(protected)/layout.tsx"],
        },
      ],
    },
  },
  {
    version: "v0.5.0",
    date: "2026-09-12",
    title: "Homepage layout builder, dual-column post layout, user management",
    simple: {
      summary:
        "Added the first version of the homepage section reorder tool (later replaced by the dedicated Arrangement page), a two-column post detail layout on desktop, dual-channel (email/SMS) login codes, a 15-minute auto-logout timer, and the ability to manage dashboard users and their roles.",
    },
    advanced: {
      changes: [
        {
          type: "added",
          text: "Homepage layout builder (HomepageLayoutManager.tsx) — precursor to the later dedicated /admin/arrangement page.",
          files: ["app/admin/(protected)/settings/HomepageLayoutManager.tsx (new)"],
        },
        {
          type: "changed",
          text: "Post detail page: embed sits beside post text in two columns on desktop (stacked on mobile); uploaded media renders only in the dedicated Media section below.",
          files: ["app/(site)/posts/[id]/page.tsx", "app/(site)/page.tsx"],
        },
        {
          type: "added",
          text: "Dual-channel (email/SMS) login OTP, 15-minute inactivity session timer, user/role management (UsersManager.tsx).",
          files: [
            "lib/otp-login.ts (new)",
            "components/admin/SessionTimer.tsx (new)",
            "app/admin/(protected)/settings/UsersManager.tsx (new)",
            "lib/admin-guard.ts (new)",
            "app/admin/(protected)/layout.tsx",
            "supabase/migrations/20260914000000_otp_and_user_roles.sql (new)",
          ],
        },
        {
          type: "fixed",
          text: "A media-rendering crash on the public post page; a bug in the single-admin migration.",
        },
      ],
    },
  },
  {
    version: "v0.4.0",
    date: "2026-09-12",
    title: "Custom header action colors, Discord push notifications",
    simple: {
      summary:
        "Header action buttons can now each have their own color. Every code push now sends a Discord notification. Removed dark mode, redesigned the mobile header, and added post thumbnails.",
      tutorial: [
        "In Settings > Header & Navigation, set a custom color per header action button.",
      ],
    },
    advanced: {
      changes: [
        {
          type: "added",
          text: "Per-header-action colors, side-by-side post detail layout, per-post carousel speed control.",
          files: ["app/admin/(protected)/settings/HeaderActionsManager.tsx", "app/(site)/posts/[id]/page.tsx", "supabase/migrations/20260912000000_header_action_colors_and_post_interval.sql (new)"],
        },
        {
          type: "added",
          text: "Discord push notifications via a GitHub Actions workflow, plus a local notify-discord.js script for dev-machine pushes.",
          files: [".github/workflows/discord-notify.yml (new)", "scripts/notify-discord.js (new)"],
        },
        {
          type: "fixed",
          text: "Root cause of an earlier dashboard crash; unified header/nav settings, hero badge, and organization-wrap controls.",
          files: ["app/admin/(protected)/settings/NavLinksManager.tsx (new)"],
        },
        {
          type: "changed",
          text: "Removed dark mode entirely, redesigned the mobile header, added post thumbnails, split post media into its own section.",
          files: ["app/(site)/page.tsx", "app/admin/(protected)/posts/PostForm.tsx"],
        },
      ],
    },
  },
  {
    version: "v0.3.0",
    date: "2026-09-11",
    title: "Header builder, post embeds, complaint reference numbers",
    simple: {
      summary:
        "Added a header builder for custom action buttons, embeddable posts (YouTube/Facebook/etc.) with image carousels, an editable contact email, and reference numbers for citizen complaints so they can be tracked.",
      tutorial: [
        "In Settings > Header & Navigation, add or edit custom header action buttons.",
      ],
    },
    advanced: {
      changes: [
        {
          type: "added",
          text: "Header builder (custom header actions/buttons), post embeds and image carousels, dynamic contact email, complaint reference numbers.",
          files: [
            "app/admin/(protected)/settings/HeaderActionsManager.tsx (new)",
            "components/posts/PostEmbed.tsx (new)",
            "components/posts/PostImageCarousel.tsx (new)",
            "app/(site)/complaints/page.tsx",
            "lib/reference.ts (new)",
            "app/(site)/layout.tsx",
          ],
        },
        {
          type: "added",
          text: "Full-color organization hover showcase and an optional complaint phone number field.",
          files: ["app/(site)/page.tsx", "app/admin/(protected)/complaints/ComplaintDetailModal.tsx"],
        },
        {
          type: "added",
          text: "Root-relative section anchors with cross-page smooth scrolling (AnchorAwareLink.tsx).",
          files: ["components/site/AnchorAwareLink.tsx (new)", "app/(site)/posts/[id]/page.tsx"],
        },
      ],
    },
  },
  {
    version: "v0.2.0",
    date: "2026-09-11",
    title: "Render deployment configuration",
    simple: {
      summary: "Behind-the-scenes work getting the site properly deployed on Render. No visible change for visitors or admins.",
    },
    advanced: {
      changes: [
        {
          type: "added",
          text: "Render Blueprint (render.yaml) with standalone Next.js output for deployment, then fixed the build (devDependencies weren't installed), then removed render.yaml entirely in favor of configuring the build directly in Render's dashboard.",
          files: ["next.config.ts", "render.yaml (added, then removed)"],
        },
      ],
    },
  },
  {
    version: "v0.1.0",
    date: "2026-09-11",
    title: "Launch: the dynamic site and admin dashboard",
    simple: {
      summary:
        "This is where the current site began: replacing the old hand-built static pages with the full dynamic application — the public site, the admin dashboard (login, Features, Posts, Complaints), and citizen complaints with automatic deletion after their retention period expires.",
    },
    advanced: {
      changes: [
        {
          type: "added",
          text: "Replaced the hand-authored static HTML/CSS site with the current dynamic Next.js application: public site, full admin dashboard, initial Supabase schema/RLS/storage setup. ~106 files added in one commit (0f06030) — the actual starting point of this changelog.",
          files: ["app/(site)/*", "app/admin/*", "utils/supabase/{admin,client,middleware,server}.ts"],
        },
        {
          type: "added",
          text: "Citizen complaint retention policy: purgeExpiredComplaints() permanently deletes any complaint past its expires_at timestamp (row, media rows, storage files). Runs inline on every admin dashboard load and via an unauthenticated cron endpoint (optionally gated behind CRON_SECRET).",
          files: ["supabase/migrations/20260911170000_complaints.sql", "supabase/migrations/20260911220000_complaint_status.sql"],
        },
      ],
    },
  },
];
