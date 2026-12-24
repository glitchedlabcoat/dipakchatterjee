# Changelog

Entries from [v1.9.0] onward use Keep a Changelog-style subheadings
(Added/Changed/Fixed/Security). Earlier entries keep their original
"Summary of What Changed" / "Files Edited" format rather than being
retroactively rewritten.

## [v1.34.0] - 2026-12-24

The admin sign-in code is entered in six digit boxes, with fixes for Windows High Contrast and voice control. The six-box input was committed before this entry without one of its own; this entry records it together with the review fixes. No migration, no environment variable, no server change. The code length, its 10-minute lifetime, the attempt limit, resend and recovery codes are unchanged.

**What the review found:**
- **Forced colors (Windows High Contrast):** the browser repaints an input's colour and caret, so the real input's transparent text, which lies over the boxes, showed the typed digits and the caret over box 1. Forced colors also drop the active box's ring, the only sign of where the next digit goes.
- **Label in name (WCAG 2.5.3):** the field's name was a hidden label, "6-digit code", while the visible heading said "Enter your verification code".
- **A formatted code over a full code:** "654 321" autofilled or dictated over a full code was refused as "digits only".
- **Security:** no findings. The code isn't logged, put in a URL or used in a message.

### Added

- **Six-box code input** `components/admin/OtpCodeInput.tsx`, used by `app/admin/verify-otp/VerifyOtpForm.tsx`:
  - **One real input** (`type="text"`, `inputMode="numeric"`, `autoComplete="one-time-code"`, `pattern="[0-9]{6}"`, `aria-describedby`, `aria-invalid`) lies over six `aria-hidden` boxes with transparent text and caret, so screen readers meet one field.
  - **Typing:** digits only, never more than six; a stray key changes nothing and says why.
  - **Paste:** the digits are taken from the pasted text. A full code replaces the field, a shorter one goes in at the caret.
  - **Keyboard and pointer:** Left/Right, Home/End, and a click or tap selects a box. Enter with an incomplete code says how many digits are missing.
  - **Messages:** hints and server errors share one `role="alert"` area. After a refused code, the field is focused with the code selected.
- **Tests** `tests/unit/otp-input.test.ts`: typing, stray keys, autofilled text, full and partial pastes, a paste without digits. `tests/unit/reports.test.ts` expects v1.34.0.

### Fixed

- **Forced colors:** the input has `forced-color-adjust: none`. The active or selected boxes get a 2 px `Highlight` outline in forced colors only, and an empty box's caret uses `CanvasText`. Checked in headless Chromium with forced colors off and on.
- **Label in name:** the visible heading is the field's `<label>`, and the hidden "6-digit code" label is gone. "6-digit code" is still announced through the help text.
- **Typing and paste rules** moved into `lib/otp-input.ts` (`typedCode`, `pastedCode`), which doesn't touch the page. A change that contains something other than a digit is refused only when it loses digits or leaves the code unchanged.

## [v1.33.0] - 2026-12-24

Every email now fits a phone screen. The DC logo keeps its shape, and the header and spacing tighten on small screens. Desktop is unchanged. No migration, no environment variable and no DNS change. Brevo delivery, the sender, authentication and webhooks are unchanged.

**Why the logo looked squeezed on phones.** Reproduced in headless Chromium:
- The card was a fixed `width="560"` (480 for the login code). Gmail's Android app fits that card to the screen.
- The header's logo cell had no width of its own, and the `<img>` had a fixed CSS `height:48px` with `max-width:100%`.
- When the name wrapped, the table gave the logo cell less than 48 px: 39.5 × 48 at 384 px wide in the login code, and 21 × 48 in the receipt at 320 px.

**Why the picture beside the sender is a letter.** That avatar is chosen by the reader's email app, never by the email's HTML. `mail@janatardipak.com` has none of the sources Gmail uses:
- no BIMI logo (DMARC `p=none`, no record, no certificate);
- no Google Account (no Workspace, and no MX at the root, so the address can't receive a sign-up code);
- no contact photo.

### Fixed

- **Shared email page** `emailDocument()` (`lib/email/templates.ts`), used by every email, now including the login code (`lib/email/otp-template.ts`):
  - **The card:** fluid, `width:100%` with `max-width` 560 px (480 px for the login code). Outlook for Windows keeps the fixed width through an `[if mso]` table.
  - **The logo cell:** a fixed width for logos up to 96 px wide (the DC icon at 32/48/64 px).
  - **The image:** `width:…px;max-width:100%;height:auto` plus the width and height attributes, so it only ever shrinks evenly.
  - **A wider uploaded logo:** no fixed cell; it may shrink evenly beside the name.
  - **The "|":** joined to the label by a no-break space.
- **Measured** with all seven emails × five Appearance settings at 320–1280 px: no distorted logo and no overflow (before: 148 of 210 measurements failed).
- **Desktop screenshots** at 800 and 1280 px are pixel-identical for the default DC icon, apart from sub-pixel anti-aliasing on two letters of some labels. A wide uploaded logo was squeezed on desktop too, and now keeps its shape.

### Added

- **Phone styles**, as an optional extra: one `<style>` in `<head>`, `@media only screen and (max-width:480px)`, one class per rule.
  - **What they change:** tighter padding, the label on its own line without "|", a wide uploaded logo above the name, and tighter reminder-table cells.
  - **Apps that strip them** still get the fluid card and an undistorted logo. There, the reminder's table can be about 60 px wider than the card below 380 px.
  - **Admin preview:** the Appearance preview's phone width (380 px) shows the phone layout. Checked under the live dashboard CSP, with no violations.
- **Avatar picture** `public/email-assets/dc-avatar-512.png`, written by `scripts/export-email-logo.tsx`:
  - the same DC mark on the header navy, 512 × 512, circle-safe;
  - for the owner to set as a Google Contacts photo for the sender;
  - no email uses it.
- **Explanations:** Emails > Appearance explains the email's logo versus the inbox picture and notes the phone layout. `docs/email-system.md` gains "The picture beside the sender". DNS was read only.
- **Tests** (`tests/unit/email-logo.test.ts`, `email-appearance`, `reports`):
  - the fluid card and Outlook width;
  - the fixed logo cell;
  - the image can't be squeezed;
  - "|" joined to the label;
  - the classes;
  - a wide uploaded logo;
  - the phone styles only inside the query;
  - one `<style>` in `<head>`;
  - the avatar file, linked from no email.

## [v1.32.0] - 2026-12-24

The email logo is now a plain, cacheable file at a new address, and the recovery-code notice uses the shared email design. The dashboard asks before signing out. The BIMI check is documented. No migration, no environment variable, and no DNS change. Brevo delivery, the sender, authentication and webhooks are unchanged.

**Why the email logo could look broken.** It couldn't be reproduced. On 24 Dec, `https://janatardipak.com/email-logo.png` answered:
- HTTP 200, `image/png`, in 0.1–0.3 s, without cookies;
- for GET and HEAD, and for the user agents of Gmail's image proxy, Outlook and Yahoo;
- with a 192×192 RGBA PNG of 3,494 bytes, byte-identical to the build.

`www` and `http` redirect to it, and there is no AAAA record. Each email has one absolute https `<img>` with width, height and alt. Render keeps no request logs on this plan, and its app logs show no logo error. The likely causes that remain:
1. **The reader's app hides remote images.** Outlook does this for new senders, Gmail when set to "Ask before displaying external images", and Thunderbird. The image area then shows a broken-picture box with "DC".
2. **A cached failure.** An image proxy may have stored a failed fetch of that address.
3. **How the logo was served.** It was an unusual image response: a route through `proxy.ts`, sent in chunks with no Content-Length, `max-age=0, must-revalidate`, `Vary` on Next's router headers, and a CSP header.

Separately, the v1.31.0 recovery notice had no logo and ignored Appearance.

### Fixed

- **Email logo as a static file** at a new address, `/email-assets/dc-logo-192.png` (`public/email-assets/dc-logo-192.png`, `lib/email/appearance.ts` `SITE_LOGO_PATH`):
  - **Same image:** byte-identical to the image used since v1.30.0.
  - **Source:** the tab icon's drawing, `lib/brand-mark.tsx`. `app/icon.tsx` renders it as 32/48 px PNGs, and `favicon.ico` holds those two PNGs; ICO isn't an email format.
  - **Target:** PNG, 8-bit RGBA, 192×192, 3.5 KB, written by `scripts/export-email-logo.tsx` (`npm run email:logo`, with `--check`).
  - **Served:** as a plain file, with Content-Length and `Cache-Control: public, max-age=86400` (`next.config.ts`), and outside `proxy.ts`.
  - **Old address:** `/email-logo.png` (`app/email-logo.png/route.tsx`) still serves the same image for older emails.
- **Recovery-code notice** (`lib/email/templates.ts` `renderRecoveryNotice`, `lib/notify/email.ts`): the shared header, logo, colours and footer, following Appearance. It names only the time.

### Changed

- **Emails > Appearance** (`EmailAppearanceForm.tsx`): previews all seven emails, and adds three steps for changing the logo and a note on apps that hide pictures.
- **BIMI** (`docs/email-system.md`). DNS was read only and nothing was changed.
  - **Brevo is aligned:** DKIM `brevo1`/`brevo2`, and return path `mail.` with SPF `include:spf.brevo.com`.
  - **Previous provider:** Resend's records are still published (`resend._domainkey`, and SPF and MX on `send.`).
  - **Domain root:** no SPF and no MX. DMARC is `p=none`, with reports going to Brevo.
  - **Not eligible:** BIMI needs DMARC enforcement, an SVG Tiny PS logo and, for Gmail, a VMC or CMC.
  - **Owner's steps and exact records** are in the docs. Display is never guaranteed.

### Added

- **Sign-out confirmation** (`components/admin/SignOutButton.tsx`, `lib/admin-sign-out.ts`, `AdminSidebar.tsx`, `app/admin/(protected)/layout.tsx`):
  - **The dialog:** a native modal `<dialog>` with `role="alertdialog"`, titled "Sign out of the admin dashboard?".
  - **2FA on:** says signing back in needs the password and an emailed one-time code, or an owner-issued recovery code.
  - **2FA off:** the email address and password.
  - **Staying signed in:** "Stay signed in" is focused by default. It, Escape and a backdrop click all leave the session unchanged.
  - **Signing out:** "Sign out" runs the existing `logoutAdmin()`, disarms the tab-close warning and goes to `/admin/login`. A failure keeps the dialog open with a message.
  - **Unchanged:** expiry, the inactivity sign-out and the browser's tab-close warning.
- **Tests** (`tests/unit/email-logo.test.ts`, `tests/unit/admin-sign-out.test.ts`, `otp-brevo`, `email-appearance`, `reports`):
  - the logo file, and all seven emails with the logo on, off, small, large and centred;
  - the proxy matcher and the cache header;
  - the recovery notice through Brevo, and the sign-out copy and state rules.

  A headless Chromium run of the real dialog passed 19 checks.

## [v1.31.0] - 2026-12-24

Admin sign-in after the 24 Dec 2026 lockout: login-code failures are explained instead of hidden, "Send the code again" repeats the same code, a Brevo blip is retried once, every send is recorded, and the owner can issue a one-time recovery code. 2FA stays on, and Brevo remains the only email provider. **One additive migration** (`20261224000000_admin_login_resilience.sql`), **applied to the live database on 2026-12-24 at 10:52 IST**; without it, the code falls back safely. No new environment variable.

**Incident.** Brevo's "Multiple Service Impacted" incident began at 03:16 UTC (08:46 IST) and affected transactional delivery, SMTP relay and the public API. Render logs show all three sends refused:

| Time (IST) | Brevo's answer |
|---|---|
| 09:58:01 | no answer in 10 s |
| 09:58:48 | HTTP 503 |
| 09:59:34 | bare HTTP 403 |

DNS authentication was intact, and the sender is the verified `Dipak Chatterjee <mail@janatardipak.com>`. The app turned the outage into a lockout:
- The thrown error's message was replaced in production.
- The unsent code counted toward the 30-second cooldown, so the second sign-in got a pending cookie and "A 6-digit code was sent".
- A new code silently invalidated a delayed one.
- Nothing recorded the outcome.
- The only way in was switching 2FA off.

### Fixed

- **Failures returned, not thrown** (`app/admin/login/actions.ts`, `LoginForm.tsx`, `app/admin/verify-otp/page.tsx`, `VerifyOtpForm.tsx`, `lib/login-code-failure.ts`, `lib/login-code-notice.ts`): after the password step the admin lands on the code page. It shows the masked recipient, when the code was sent and until when, or the reason in plain words: Brevo unavailable (with a status-page link), IP not authorised, key refused, account, sender, rate limit, or not configured. A sessionStorage hand-over carries the message when the audit table is missing.
- **Refused code deleted** (`lib/otp-login.ts`): a quick second try sends again; no phantom cooldown. A timeout keeps the code, because Brevo may still deliver it.

### Changed

- **One valid code, re-sent** (`lib/otp.ts`, `lib/otp-login.ts`): with at least 3 of its 10 minutes left, "Send the code again" repeats the same code with the same expiry. It is kept AES-256-GCM-encrypted (HKDF of `APP_ENCRYPTION_KEY`, account-bound AAD); only its HMAC is checked.
- **10-minute expiry** (`lib/otp.ts`, `lib/otp-session.ts`, `lib/email/otp-template.ts`, `lib/notify/sms.ts`): up from 5, the NIST SP 800-63B maximum. The email states the expiry time; the pending cookie also lasts 10 minutes.
- **One retry for a blip** (`lib/notify/email.ts`, `lib/email/brevo.ts`, `lib/email/transport.ts`): two attempts of 8 s with a 1.5 s pause, for a timeout, a 5xx, a non-JSON edge answer or a 429. Definite API refusals are not retried. `sendBrevoEmail` takes a per-call timeout; the outbox is unchanged.

### Added

- **`admin_login_events`** (`lib/admin-login-events.ts`, `emails/settings/SignInActivity.tsx`, `emails/settings/page.tsx`): sent (with Brevo's message id), not sent (with the reason), right or wrong codes, and recovery codes issued, used or refused. It holds no code, no hash and no full address, and is kept 180 days. Shown in Emails > Settings > Sign-in codes (2FA); `[otp]` log lines on Render, successes included.
- **Migration** `supabase/migrations/20261224000000_admin_login_resilience.sql` (additive, re-runnable, one transaction, 5 s lock timeout): three `admin_otp_codes` columns, two tables (RLS on, client access revoked), the audit trigger. `types/database.types.ts` updated. **Applied** to the live project on 2026-12-24 at 10:52 IST (one transaction, linked CLI) and verified: the three columns are present, both tables have RLS on with no client grants, and the audit trigger is enabled. Not recorded in `supabase_migrations` (existing history drift).
- **Tests** (`tests/unit/otp-brevo.test.ts`, `tests/unit/login-recovery.test.ts`): the incident sequence, same-code resend, classification, secrets kept out of the logs and the audit trail, recovery codes, encryption, and behaviour before the migration. 317/317 pass; `tsc`, ESLint and `next build` clean. `docs/email-system.md`: "If login codes don't arrive".

### Security

- **Owner-issued recovery codes** (`lib/admin-recovery-code.ts`, `scripts/issue-admin-recovery-code.ts`, `npm run admin:recovery-code`):
  - **The code:** 20 Crockford base32 characters (100 bits), stored as SHA-256 only. Single use (compare-and-set), one admin account, 30 minutes by default (5 to 1440).
  - **Issuing:** through the owner's linked Supabase CLI, or `--sql` for the dashboard. The code is printed only in the owner's terminal.
  - **Audit and limits:** the trigger records each issue and use in the same transaction. Five wrong codes in 15 minutes lock recovery for that account, and the account is emailed a notice on use (best effort).
  - **Unchanged protections:** the password is still required, 2FA stays on, and nothing secret is in the repository.

## [v1.30.0] - 2026-12-23

The site's DC icon (the browser-tab icon) is now the default logo in every email, with dashboard controls to turn it off, centre it or replace it. **One additive migration, applied to the live database on 2026-12-23** (defaults: logo on, at the left). No new environment variable. Email provider, sender, delivery, webhooks and authentication are unchanged; no DNS or DMARC record was touched.

### Changed

- **Shared DC drawing** (`lib/brand-mark.tsx`, new; `app/icon.tsx`): the tab icon's drawing (saffron `#C1832B`, bold, 0.625 × size) moved out unchanged. The built `/icon/32` and `/icon/48` PNGs are byte-identical to before.
- **Email header** (`lib/email/appearance.ts`, `lib/email/templates.ts`): with no upload, `headerLogo()` gives the DC icon at the site's https address (no logo if that address isn't https). Alt text "DC" for the icon, the name for an upload; fixed width and height, `display:block` and an alt-text colour, so blocked images leave a readable header. The DC icon always keeps the name beside it as text (show-name applies to uploads only). Centred uses an `align="center"` table with `margin:0 auto`, logo above the name. Plain text has no logo. Applies to receipts, notifications, reminders, compose, replies, test emails and the login code.

### Added

- **`/email-logo.png`** (`app/email-logo.png/route.tsx`): the same drawing as a 192 px PNG (`ImageResponse`, `force-static`, prerendered at build), shown at 32–64 px.
- **Logo on/off and position** (`supabase/migrations/20261223020000_email_logo_controls.sql`; `emails/actions.ts`, `emails/appearance/page.tsx`, `types/database.types.ts`): `email_settings.appearance_logo_enabled boolean not null default true` and `appearance_logo_align` (NULL = left, or `center`, checked). Validated on save and on load. Before the migration the page shows a notice and disables the two controls; saves with their defaults are retried without the columns, and off or centred is refused with a message naming the file.
- **Emails > Appearance** (`EmailAppearanceForm.tsx`): "Show a logo in emails" switch, the logo in use with its source, optional upload, "Remove uploaded logo (use the DC icon again)", size and position (disabled while off), blocked-image note, Restore defaults = DC icon, left, medium. `docs/email-system.md` updated.
- **BIMI checked, not eligible; nothing published:** the favicon is a 32/48 px PNG on a transparent background; BIMI needs a square SVG Tiny PS file, DMARC `p=quarantine` or `p=reject` with `pct=100` (the domain is at `p=none`), and for Gmail a VMC or CMC. Owner steps and the domain-wide effect of a stricter DMARC are in `docs/email-system.md`.
- **Tests:** `email-appearance`, `email-boundaries` and `otp-brevo` additions (default icon, off, centred, name rules, https-only address, pre-migration reads and saves, refused values). 297/297 pass; `tsc`, ESLint and `next build` clean.

### Database

- `20261223020000_email_logo_controls.sql` was applied to the live project on 2026-12-23 (14:33 IST), in one transaction with a 5-second lock timeout, through the linked Supabase CLI, after checking that the linked project is the live one. Verified: both columns present, the check constraint validated, the settings row at the defaults (on, left), RLS still on, public pages 200. Not recorded in `supabase_migrations` (the history drift is still open).

## [v1.29.0] - 2026-12-23

R-06 and R-09 of the SEO roadmap, Bengali-first, plus dashboard controls for how emails look. Post pages use the full Bengali headline as their title; Bengali content is marked `lang="bn"` inside the English interface; posts get a language and an optional admin-written English headline; the homepage gets an optional title setting; and a new Emails > Appearance page sets the logo, colours and footer of every email. **Two additive migrations, applied to the live database on 2026-12-23** (all values at their defaults, so nothing changes until an administrator sets them). No new environment variable. Email provider, sender, delivery, webhooks and authentication are unchanged.

### Changed

- **Full post titles (R-06)** (`lib/social-metadata.ts`, `app/(site)/posts/[id]/page.tsx`): `postHeadline()` gives the whole headline on one line (`"Update"` when empty) for `<title>` (plus the layout's ` - {site title}`) and `og:title`. **Reverses** v1.27.0's shortened `<title>`; `lib/truncate-title.ts` is deleted (no other users). Live headlines run to 193 characters (median 109).
- **Name spelling:** চট্টোপাধ্যায় in Bengali (the spelling 260 of 302 published posts already use) and "Chatterjee" in English. No post was rewritten, and nothing in this change introduces another Bengali spelling.

### Added

- **Bengali-first language markup (R-09)** (`lib/content-language.ts`, new): `<html lang="en">` stays (navigation, forms, dates and the admin are English). Post headlines, bodies and card excerpts carry `lang` from `posts.language` (`bn` unless exactly `en`); hero and About text get `lang="bn"` by script; `og:locale` is `bn_IN` or `en_IN` per post. No `hreflang` or `og:locale:alternate` (no translated pages exist).
- **Post language and English headline** (`supabase/migrations/20261223000000_post_language_and_home_title.sql`; `PostForm.tsx`, `posts/actions.ts`): `posts.language text not null default 'bn'` (check `bn`/`en`) and `posts.title_en` (null or 1–200 characters). The English headline is typed by an administrator, used only on Bengali posts, shown under the headline with `lang="en"`, and never generated or shown blank. Before the migration, saves with the defaults still work (retried without the columns); a non-default value is refused with "needs a database update" (`lib/missing-column.ts`, PGRST204/42703 for the named columns).
- **Homepage title (R-06)** (same migration; `SeoSnippetForm.tsx`, `settings/actions.ts`, `app/(site)/page.tsx`): optional `site_settings.home_title` (1–120 characters), used as the homepage's `title.absolute` and `og:title`. Blank keeps today's title. No wording invented; the hero headline field in Settings > Landing gets neutral help text. **Owner wording still needed** for both.
- **Email appearance** (`supabase/migrations/20261223010000_email_appearance.sql`; `lib/email/appearance.ts`, `templates.ts`, `otp-template.ts`, `settings.ts`, `outbox.ts`, `lib/notify/email.ts`): `email_settings.appearance_*` columns for the logo (URL, key, width, height; all or none, key under `site-media/email-logo/`), logo size, show-name flag, header and accent colours (`#RRGGBB`), footer text (1–300) and website-link flag. Values are validated on save and re-checked on load. A shared header (logo with the sender name as alt text) and footer (escaped text, optional link) apply to receipts, notifications, reminders, compose, replies, test emails and the login code; text colours are chosen for contrast; plain-text bodies get the footer after `-- `. Required notices are fixed in the templates. With all defaults (NULL) the emails look exactly as before (same colours and layout; only the case of a colour code differs in the markup). The login code reads the appearance with a 3-second limit, falling back to the defaults.
- **Emails > Appearance page** (`app/admin/(protected)/emails/appearance/`, `emails/actions.ts`, `emails/shared.tsx`): logo upload through the existing media upload (PNG/JPG/GIF, ≤1 MB, 16–4000 px), size, show-name, colour pickers with hex fields, footer text with a counter, website link, a sandboxed live preview of all six emails (HTML/plain text, phone width), Save / Discard changes / Restore defaults, and instructions. `saveEmailAppearance()` checks `requireAdmin()`, accepts a logo only at `r2PublicUrl(key)` under the email-logo folder, and deletes the replaced logo; the page deletes uploads that are never saved. Documented in `docs/email-system.md`.
- **Tests:** `content-language.test.ts`, `email-appearance.test.ts` (new); additions to `email-boundaries`, `otp-brevo`, `post-cards` and `social-metadata` tests. The card test now expects R-05's excerpt limit (140 characters including the "…"). 291/291 pass; `tsc`, ESLint and `next build` clean.

### Database

- `20261223000000_post_language_and_home_title.sql` and `20261223010000_email_appearance.sql` were applied to the live project on 2026-12-23 (13:07 IST), in one transaction with a 5-second lock timeout, through the linked Supabase CLI (`db query --linked`), after checking that the linked project is the one the live site uses. Verified: 13 columns, 7 constraints validated, 302 posts `bn`, settings unchanged, public pages 200. Like earlier hand-applied migrations, they are not recorded in `supabase_migrations` (the history drift and its repair are still open).

## [v1.28.0] - 2026-12-23

Bengali-safe text snippets for search descriptions and post excerpts. Markdown is removed and text ends on Bengali word boundaries, with grapheme-safe fallback. One shared helper now powers post metadata, the About description, phase previews, archive cards and the homepage feed.

### Changed

- **R-05 Bengali-safe descriptions and excerpts** (`lib/page-descriptions.ts`): `plainTextSnippet()` strips common Markdown syntax, collapses whitespace and truncates using `Intl.Segmenter("bn", { granularity: "word" })`. If the first word exceeds the limit, it falls back to grapheme boundaries so Bengali vowel signs and conjuncts aren't split.
- **Shared usage:** post meta and Open Graph descriptions, `/about`, phase Open Graph descriptions, archive card excerpts and `PostsFeed` all use the helper. Removed the duplicate excerpt implementation from `PostsFeed`.

## [v1.27.0] - 2026-12-23

The four P1 items of the 18 Dec 2026 SEO audit (R-01 to R-04). Each post shares on Facebook, WhatsApp and X as itself instead of as the homepage; the sitemap lists every published post with its real date; each archive page has its own canonical URL, and junk or past-the-end `?page=` values no longer answer 200; images below the fold load lazily and only the homepage hero is preloaded. No migration, no new environment variable.

### Changed

- **Per-page social metadata (R-01)** (`lib/social-metadata.ts`, new): Next merges metadata shallowly, so every public page used to inherit the `(site)` layout's whole `openGraph`, including `url: SITE_URL`. The helper builds each page's full object (site name and default image repeated); the layout keeps only site-wide fields and **no `url`**.
  - **Posts:** `type: "article"`, `url` = `/posts/{id}` (= canonical), the full title (`<title>` stays truncated), description = `textSnippet(body)` (also the meta description), image = `thumbnail_url`, else the first image, else the hero, `publishedTime`/`modifiedTime`, and `locale: "bn_IN"` (posts only).
  - **Other public pages** (`/`, `/about`, `/notable-people`, `/notable-works` and `?page=N`, `/complaints`, `/privacy`, `/phases/[id]`): `url` = canonical, own title and description. `/`, `/complaints` and `/privacy` moved from a static `metadata` object to `generateMetadata`.
  - No `twitter` block: Next fills `twitter:title`, `twitter:description`, `twitter:image` and `summary_large_image` from Open Graph.
- **A complete sitemap (R-02)** (`lib/sitemap.ts`, new; `app/sitemap.ts`; `lib/queries/posts.ts`): `getPublishedPostDates()` reads `id, updated_at` of published posts in pages of 1,000, tagged `TAG_POSTS_LIST` + `PUBLIC_CACHE_TAG`, and throws on error. `buildSitemapEntries()` lists the public pages (now with `/complaints`) with **no `lastModified`**, every post with `lastModified = updated_at`, and published phases undated. No `changeFrequency` or `priority`. The route stays `force-dynamic`, so `next build` never queries Supabase; a failed posts read is logged (`[sitemap] posts:`) and the static pages are still served.
- **Archive pagination (R-03)** (`lib/post-cards.ts`, `app/(site)/notable-works/page.tsx`): **reverses the v1.15.0 decision (2026-09-17)** that every archive page declares `/notable-works` as its canonical. `parseArchiveRequest()` + `checkArchiveRange()` replace the lenient `parseArchivePage()`.
  - `?page=N` (plain integer, N > 1): self-canonical, title "{archive title} — Page N", `og:url` the same.
  - `?page=1` and malformed values (`0`, `-3`, `abc`, `2.5`, `01`, empty, repeated): `permanentRedirect` (308) to `/notable-works`.
  - A well-formed page past the last one, or above 1000: `notFound()` (404 with `noindex`).
  - If the posts read fails, the count is unknown and the page renders its empty state with a 200, never a 404. "View More" (`/api/posts`) is unchanged.
- **Image loading (R-04)**: `loading="lazy"` + `decoding="async"` below the fold (`MediaPlayer`'s new `loading` prop, default `"lazy"`; `PostImageCarousel`; `OrganizationLogos`; `PublicLifeGallery`; the phase gallery, slideshow and full gallery; Notable People photos). A post page's first image beside the text stays eager. `fetchPriority="high"` on both homepage hero copies (one URL, one preload) and the `/about` portrait.
  - `PublicLifeGallery`: slides wait side by side in a clipped track, so once the gallery is within 600 px of the screen the slides either side of the current one switch to eager.
  - Header avatar: `fetchPriority="low"`. The live site preloaded it through the `Link` header; it still loads at once, but is no longer preloaded.

### Verification

- `npm test` 268/268 (`sitemap` new, 10; `social-metadata` new, 9; `post-cards` +6), `tsc --noEmit`, `eslint` (0 errors), `next build` with the stand-in environment (second run, after the known Next.js security notice): `/sitemap.xml` and `/notable-works` dynamic (ƒ), and a stand-in PostgREST server listening on the build's Supabase port logged 0 requests during the build.
- `next start` against that stand-in with a copy of the live public content: post tags in `<head>` for Chrome, Googlebot and Facebook's crawler (none in `<body>`), `og:url` = canonical on all 9 checked pages; sitemap 308 URLs (302 posts + 6 pages), every post's `lastmod` = its `updated_at`; archive `?page=2` 200 self-canonical, `?page=26` 200 (2 posts), `?page=27`/`999`/`1001` 404 `noindex`, `?page=1`/`0`/`abc`/`-3`/`2.5`/`01`/empty/repeated 308; homepage image preloads: the hero only (5 of 5 samples). With the posts table failing: archive pages 200, sitemap serves the 6 pages and logs the error.

## [v1.26.0] - 2026-12-22

Admin 2FA is the owner's manual switch again (`ENABLE_ADMIN_2FA=true`), each code goes to the admin who is signing in instead of the owner, and closing the dashboard tab signs the admin out after the browser's "Leave site?" warning (a reload keeps the session). The login-code email always shows "Dipak Chatterjee" as the sender. No migration.

### Added

- **Sign-out when the tab closes** (`components/admin/TabCloseGuard.tsx`, `lib/admin-tab-close.ts`, `app/api/admin/session-close/route.ts`, all new): a `beforeunload` prompt in the protected layout, skipped for same-tab link clicks the page didn't handle, native form posts, and the dashboard's own sign-out and inactivity redirect (`disarmTabCloseGuard()`).
  - On `pagehide`, a beacon to `POST /api/admin/session-close` re-signs `admin_otp_session` as an `otp_closing` token for at most 30 s (`TAB_CLOSE_GRACE_SECONDS`, never longer than the session had left), and a `BroadcastChannel` message tells other dashboard tabs.
  - The next page load sends one heartbeat with a reason from `PerformanceNavigationTiming.type`: `reload` resumes a full 15-minute session; anything else (`open`, including a back/forward-cache restore) ends a closing session (Supabase `signOut()`, cookie deleted, `401 {ended: true}`) and goes to `/admin/login?signed_out=tab_closed`, which shows a fixed notice.
  - Other open dashboard tabs send a plain heartbeat 1.5 s later, so closing one of several tabs keeps the session.
  - `app/api/admin/heartbeat/route.ts` reads the optional `{"reason"}` body (`parseSessionPing()`, `decideSessionPing()`); SessionTimer's activity pings send none and behave as before.

### Changed

- **2FA switch** (`lib/feature-flags.ts`): `isAdmin2faRequired()` is true only when `ENABLE_ADMIN_2FA` is `true` (spaces trimmed, any case), as before v1.25.1. `DISABLE_ADMIN_2FA` is gone. `.env.example` lists `ENABLE_ADMIN_2FA` under Optional, and `DISABLE_ADMIN_2FA` under "Delete from Render".
- **A code for each admin** (`lib/otp-login.ts`, `app/admin/login/actions.ts`): `requestLoginOtp(userId, accountEmail)` reads the signing-in user's own profile, falling back to their Supabase Auth email. The owner's address is no longer used for anyone else's sign-in.

### Fixed

- **Sender name** (`lib/notify/email.ts`): the login-code email falls back to "Dipak Chatterjee" when `BREVO_FROM_EMAIL` has no name part, as the outbox already did. Production already sends as `"Dipak Chatterjee" <mail@janatardipak.com>` (read-only check of `email_messages.from_header`); examples now use that address.

### Security

- `otp_closing` is a third signed token purpose (`lib/otp-session.ts`): `verifyOtpSessionToken()` accepts it with `closing: true`, `verifyPending2faToken()` never does, and a relabelled token fails the HMAC. The close route only shortens a valid session and makes no Supabase call; with SameSite=Lax cookies, another site's POST does nothing. The login notice comes from a fixed list.

### Verification

- `npm test` 243/243 (`tests/unit/admin-tab-close.test.ts` new, 14; `otp-brevo` +5; `feature-flags` rewritten, 4), `tsc --noEmit`, `eslint`, `next build`.
- Headless Edge against the dev server with a fake Supabase, 28/28: the dialog on close, reload and a typed address; Stay keeps the session; a reload resumes it; a plain link and Sign out leave without the dialog; closing then reopening lands on the login page with the notice and both cookies cleared; Back after leaving does the same; with two tabs, closing one keeps the session.

## [v1.25.1] - 2026-12-22

Admin 2FA (an emailed sign-in code) is on in code, and the dashboard's 15-minute inactivity sign-out is enforced by the server. Before, with 2FA off (the default), `proxy.ts` accepted any Supabase session, which lasts for days, so an admin who closed the tab was still signed in hours later; only the client-side countdown signed anyone out, and only while the tab stayed open. Also: a Render checklist in `.env.example`, and the Brevo "unrecognised IP address" fix in `docs/email-system.md`. No migration.

### Fixed

- **Inactivity sign-out** (`lib/admin-access.ts`, new; `proxy.ts`): the live `admin_otp_session` cookie (15 minutes, renewed by the heartbeat) is required for every dashboard page, with or without 2FA. `decideAdminRequest()` holds the rule; `proxy.ts` no longer branches on `FEATURE_FLAGS.REQUIRE_OTP`.
  - Reproduced against the dev server with a fake Supabase: the old code answered 200 on `/admin` for a Supabase session with no or an expired dashboard cookie; the new code redirects to `/admin/login`, and still answers 200 for a live cookie.

### Security

- **Server actions and admin API routes** (`lib/admin-guard.ts`): `requireAdmin()`, `requireOwner()` and `requireProfile()` require the live dashboard session too (`SESSION_EXPIRED_MESSAGE`), so an old tab can't save after the sign-out, and with 2FA on nothing can be saved before the code is entered.
- **New sessions need a recent password** (`app/admin/login/actions.ts`): `requestLoginOtp()` checks the access token's `amr` claim (`isRecentPasswordSignIn()`, 10 minutes). When the token doesn't say, it proceeds as before rather than lock admins out.
- **2FA on in code** (`lib/feature-flags.ts`): `isAdmin2faRequired()` is true unless `DISABLE_ADMIN_2FA` is exactly `true` (emergency switch, for when Brevo can't deliver codes). `ENABLE_ADMIN_2FA` is no longer read, so a leftover `false` on Render can't keep it off. Turned on after a test email was accepted by Brevo (09:16 IST). By design the code still goes to the ADMIN (owner) profile's email whoever signs in (`lib/otp-login.ts`).

### Changed

- `.env.example`: a Render checklist (required, email, scheduler, optional, delete, settings that live in the dashboard), where each value comes from, how to check it (webhook and cron routes answer 404 when unset, 401 when set), and "Save and deploy".
- `docs/email-system.md`: Brevo's Authorized IPs (authorize Render's outbound ranges, then Retry); Status table updated (live since 22 Dec, migration complete, `BREVO_*` and `CRON_SECRET` set, no notification recipient, scheduler never run).
- `AGENTS.md`: heading level, as rewritten by `next dev`.

### Verification

- `npm test` 223/223 (8 new in `tests/unit/admin-access.test.ts`, 3 in `tests/unit/feature-flags.test.ts`), `tsc --noEmit`, `eslint`, `next build`; the dev-server check above.

## [v1.25.0] - 2026-12-22

Brevo is now the site's only email provider: receipts, office notifications, reminders, New Message, Reply, test emails, the admin login code, delivery reports and (once switched on) the Inbox. The previous email provider's client, webhook route, signature check, received-mail download and settings are gone, and nothing falls back to them. Without `BREVO_API_KEY` and `BREVO_FROM_EMAIL` nothing is sent and the login code fails closed in production. Released 2026-12-22 (live 08:32 IST). No migration.

### Added

- **`lib/email/history.ts`:** `acceptedLabel()` and `displayedError()` describe messages the previous email provider accepted in neutral words.
- **Inbound log line:** `/api/webhooks/brevo/inbound` writes one fixed line per refused or authenticated request (counts only; never the payload, an address or the token), for the token check before receiving is switched on.

### Changed

- **Brevo only** (`lib/email/transport.ts`, `config.ts`, `runtime.ts`):
  - `getSender()` returns the Brevo sender while `BREVO_API_KEY` is set, otherwise `null`.
  - `BREVO_FROM_EMAIL` is required; there is no fallback sender.
  - `ProviderStatus` has six fields: `apiKeyConfigured`, `defaultSender`, `verifiedDomain`, `webhookConfigured`, `cronConfigured`, `inboundEnabled`.
- **Removed:** the previous provider's client, webhook route and `lib/email/webhook-signature.ts`; the received-mail download (`fetchInboundBody`, the scheduler step, `inboundBodiesFetched` in the cron report, `listInboundIdsNeedingBody` in the store).
- **Login code:** sent through `getSender()`; fails closed as before. `NEW_CODE_COOLDOWN_MS`; the verify screen's button reads "Send a new code".
- **Admin pages:** Settings, Inbox, Sent, Outbox and the message pages show Brevo only; older messages read "Accepted by the previous email provider".
- **Docs:** `docs/email-system.md` rewritten for Brevo only, with a cutover checklist, the inbound token check and retiring the previous provider. `.env.example` lists only the `BREVO_*` email variables. Older changelog entries, the stored SEO audit report and the email migration's comments use neutral wording.
- **Privacy notice:** names Brevo for sending and receiving.

### Security

- **Duplicate protection is unconditional:** only fresh rows and definite refusals are sent automatically. A result marked `outcomeUnknown` is never retried, even if a sender calls it retryable.
- **Retry clears `provider_message_id`,** so a late report about the earlier attempt can't change the new one.

### Verification

- `npm test` (Brevo and Supabase mocked), `tsc --noEmit`, `eslint` and `next build`; see the release notes in the session record. A scan of the working tree finds no remaining mention of the previous provider's name or settings.

## [v1.24.0] - 2026-12-21

All of the site's email can now go through Brevo instead of the previous email provider: receipts, office notifications, reminders, New Message, Reply, test emails and the admin login code, and the dashboard Inbox can receive through Brevo's inbound parsing. Nothing changes until `BREVO_API_KEY` is set on Render (and, for receiving, `BREVO_INBOUND_ENABLED=true` with the receiving subdomain's MX records). Until then the previous email provider sends, as before, and unsetting the key later rolls back. No migration.

### Added

- **Provider selection** (`lib/email/transport.ts`):
  - `BREVO_API_KEY` set → Brevo.
  - Otherwise the previous provider's API key → the previous email provider, as a rollback.
  - Otherwise nothing is sent. Providers never switch by themselves.
- **Brevo client** (`lib/email/brevo.ts`): `POST https://api.brevo.com/v3/smtp/email` with the `api-key` header and a 10 s timeout.
  - **Retryable:** 429 and never-connected errors.
  - **Outcome unknown:** 5xx, timeouts and dropped connections.
  - **Permanent:** other 4xx.
  - **Masking:** addresses in error text are masked.
- **`/api/webhooks/brevo`** for delivery reports:
  - **Off by default:** 404 until `BREVO_WEBHOOK_TOKEN` (32+ characters) is set.
  - **Authentication:** the token must arrive as `X-Webhook-Token` (set through the webhook's documented `headers` option) or as `Authorization: Bearer`. It is compared in constant time before the body is read.
  - **Limits:** 256 KB; single or batched events, up to 500.
  - **Status:** forward only.
  - **Ignored:** opens, clicks and unsubscribes.
  - **Logs:** nothing from the payload is logged.
- **Receiving through Brevo:** `/api/webhooks/brevo/inbound`.
  - **Off by default:** 404 without `BREVO_WEBHOOK_TOKEN`. The token is checked before the body is read. Mail is acknowledged and dropped while `BREVO_INBOUND_ENABLED` isn't `true`.
  - **Limits:** 5 MB; `{ items: [...] }`, up to 50 items.
  - **Validation:** addresses, names and subject cleaned, a strict Message-ID, bodies capped, `received_at` = arrival time.
  - **Storage:** through the shared `ingestReceived()`. Only mail for the site's domain or its subdomains, To plus envelope Recipients. Stored once per Brevo `Uuid` (`brevo_<uuid>`, or a hash of the Message-ID). The body arrives inline and is never downloaded.
  - **Attachments:** metadata only; download tokens are never stored.
  - **Switches:** separate. The previous provider's inbox switch now only governs the previous provider's `email.received`.
- **Config:** `BREVO_API_KEY`, `BREVO_FROM_EMAIL` (falls back to the previous provider's sender variable's address), `BREVO_WEBHOOK_TOKEN` and `BREVO_INBOUND_ENABLED`.

### Changed

- **Outbox duplicate safety without idempotency** (Brevo documents none):
  - **Sent automatically:** only fresh rows, and rows whose last attempt definitely wasn't accepted.
  - **Marked failed, with an explanation:** unknown outcomes, interrupted sends, and rows the previous email provider attempted before the switch.
  - **Resent only by** an administrator's Retry.
- **Admin login code:** sent through the active provider, never queued.
  - **Failures:** it fails closed on any provider error.
  - **Production without a provider:** it fails closed without printing the code.
  - **Logs:** the provider and error type only, never the address, code or key.
- **Admin wording:**
  - "Accepted for delivery" replaces "Accepted by" plus the previous provider's name.
  - Settings shows the active provider and its delivery-report setting.
  - The test email and each sent message name the provider.
  - The Outbox explains Retry for unknown outcomes.
  - The Inbox names the provider that receives, and explains Brevo's setup while receiving is off.
  - A received message with no SPF/DKIM/DMARC results shows "Sender not verified" instead of nothing.
- **Delivery status code:** the forward-only update is now one shared function, `applyDeliveryUpdate()` in `lib/email/inbound.ts`.
- **Docs:**
  - `docs/email-system.md` gains "Email provider: Brevo" (setup, webhook creation, receiving through Brevo, rollback, retiring the previous email provider).
  - `.env.example` documents the `BREVO_*` variables.
- **Kept as they were:**
  - **Caps:** unchanged.
  - **Privacy notice:** still names the previous email provider; wording that names Brevo awaits approval.

### Security

- **The previous provider's webhook:** event types named after built-in object properties (`constructor`, `toString`) no longer count as delivery events. The lookup now uses `Object.hasOwn`; only a signed request from the previous provider could have sent one.

## [v1.23.0] - 2026-12-21

About Dipak and Notable People get pages of their own, `/about` and `/notable-people`, next to Record of Service at `/notable-works`. On the homepage, the hero bio, the Notable People gallery and the posts section each end in a "Read More" link to their page. The public site's links no longer carry arrows.

### Added

- **`/about` (About Dipak):**
  - **Content:** the hero headline as the only `<h1>`, the full bio, the portrait and the badge.
  - **Source:** Settings → Hero & Bio, read through the same code as the homepage hero (`lib/hero-content.ts`).
  - **Metadata:** title "{headline} - Janatar Dipak", a description cut at a word from the first 160 characters of the bio, and a self-canonical.
  - **Availability:** the hero has no hide switch, so the page always exists.
- **`/notable-people` (Notable People):**
  - **Content:** the gallery title as the `<h1>`, its subtitle, and every slide as a list item with photo, name (`<h2>`) and role.
  - **Metadata:** the title comes from the gallery, the description is built from the slides' names and roles (`lib/page-descriptions.ts`), and the page is its own canonical.
  - **Which gallery:** the first published gallery in page order, the one that holds `#public-life`.
  - **Availability:** a 404 while no gallery is published.
- **"Read More" links on the homepage**, with exactly that text and no arrow:
  - The hero bio links to `/about`.
  - The Notable People gallery links to `/notable-people`.
  - The posts section links to `/notable-works`, replacing "View All Works →".
  - The gallery and posts links name their section heading through `aria-describedby`.
- **Sitemap:** `/about` always, and `/notable-people` while its gallery is published.
- **Admin link picker:** "Page: {headline} (full bio)" and, while the gallery is published, "Page: {gallery title} (full gallery)".

### Changed

- **Hero:** the "Read More ⌄ / Read Less" expand button is now the `/about` link (`components/ExpandableBio.tsx` → `components/HeroBio.tsx`).
  - The bio stays clipped to five lines with the fade, and the link is in the server HTML.
  - The desktop portrait no longer grows, and `DesktopHero` is now a server component.
- **Arrows removed from the public site:**
  - "→" after every "Read More": homepage and archive post cards, and phases.
  - "View All Works →".
  - The arrow icon on "Back to Home" on `/notable-works`, `/complaints`, `/privacy`, and the post and phase pages.
  - "←" on the 404 page.
  - The hero's chevrons.
- **Arrows kept:** the slideshow previous/next buttons keep theirs, because the arrow is the button. The admin panel's arrows are unchanged.
- **Links to `/notable-people`:** a menu, footer or hero-button link to it, whether relative, a full URL or with a trailing slash, is shown only while its gallery is published. This is the same rule as for `/#public-life`, and the admin flags such a link while it's hidden.
- **`/notable-works`:** its description is now the admin-set section heading.
- **Sitemap generation:** `app/sitemap.ts` is generated per request (`dynamic = 'force-dynamic'`) from the cached homepage data, so `next build` doesn't query the database.

### Security

- No change to authentication, the `proxy.ts` admin gate, RLS, CSP, rate limits or the database, and no migration.
- **Tests:** `npm test` passes 157 (13 new). `next build` passes.
- **Built site:** served against a stand-in Supabase (never production) with the live hero and gallery's public content, and checked in two states:
  - **Today's content:**
    - Every page has its own title, one `<h1>`, a self-canonical and a description.
    - The homepage "Read More" links go to `/about`, `/notable-people` and `/notable-works`.
    - No arrows anywhere except the slideshow buttons.
  - **No published gallery, posts feed hidden:** `/notable-people` is a 404, nothing links to it (HTML or page data), and the sitemap leaves it out.
- **Not checked:** the signed-in admin screens, which are compiler-checked only.
- **Known limit:** no field marks a gallery as "Notable People", so the page follows page order. A marker field would need a migration.
- `next` 16.4.2 still carries the advisory noted in v1.21.0.

### Files Changed

- **New pages and libraries:**
  - `app/(site)/about/page.tsx`
  - `app/(site)/notable-people/page.tsx`
  - `lib/hero-content.ts`
  - `lib/page-descriptions.ts`
- **Components:**
  - `components/HeroBio.tsx` (renamed from `components/ExpandableBio.tsx`)
  - `components/DesktopHero.tsx`
  - `components/features/FeatureSection.tsx`
  - `components/posts/PostsFeed.tsx`
  - `components/posts/NotableWorksArchive.tsx`
  - `components/phases/PhaseEntry.tsx`
- **Routes:**
  - `app/(site)/page.tsx`
  - `app/(site)/notable-works/page.tsx`
  - `app/(site)/complaints/page.tsx`
  - `app/(site)/privacy/page.tsx`
  - `app/(site)/posts/[id]/page.tsx`
  - `app/(site)/phases/[id]/page.tsx`
  - `app/not-found.tsx`
  - `app/sitemap.ts`
- **Shared code and admin:**
  - `lib/site-links.ts`
  - `lib/queries/homepage.ts`
  - `app/admin/(protected)/settings/page.tsx`
  - `lib/changelog-data.ts`
- **Tests:**
  - `tests/unit/hero-content.test.ts` (new)
  - `tests/unit/page-descriptions.test.ts` (new)
  - `tests/unit/site-links.test.ts`
  - `tests/unit/reports.test.ts`
- **Reports:** `reports/2026-12-21-06` to `-10`, and `reports/README.md`.
- `CHANGELOG.md`, `CHANGELOG.txt`

## [v1.22.0] - 2026-12-21

Menu, header, footer and hero links now follow the homepage: a link to a section that isn't showing is left out of the page. "About" lands on the hero, and the posts section's name and heading ("Record of Service") are editable. Three reports on the Changelogs tab cover the investigation, the changes and the admin steps.

### Added

- **Homepage anchor plan** (`lib/site-links.ts`): every homepage anchor id is derived from `homepage_layout` plus the published features and phases, never from a fixed list. The hero gets `about` unless a published About-type feature owns it. The first gallery in page order gets `public-life` and later ones `feature-<id>`. Stats and custom sections get `feature-<id>`, phases `phase-<id>`, the posts feed `works` while shown, and the footer `contact`.
- **Editable posts section name and heading:** Settings → Sections → "Posts section & archive" (`updateWorksLabels`). The name shows as a label above the heading and as the `/notable-works` title; the heading is the homepage `<h2>` and the archive `<h1>`. A blank field keeps the original copy. The migration `20261221000000_works_section_labels.sql` adds two nullable columns, `site_settings.works_title` and `works_heading`.
- **Link destinations in the admin:** the nav link, header action, footer quick link and CTA button editors offer the current destinations in a `<datalist>` (published homepage sections, the archive, `/complaints`, `/privacy`), and free text is still allowed. A link the public site is hiding is flagged under it.
- **Three reports** for this work (summary and admin steps, investigation, technical changes and verification), linked from the v1.22.0 changelog entry.

### Changed

- The layout filters nav links, header actions and footer quick links on the server, and the homepage filters CTA buttons. A link is dropped when it is empty, or when it is a homepage fragment (`/#id`, `#id`, `https://janatardipak.com/#id`) whose id isn't rendered. A bare `#id` is normalized to `/#id`.
- The header receives only visible links, and only their id, label and URL. Hidden rows are no longer serialized into the page data.
- The built-in fallback menu is used only when the `nav_links` query fails, not when the table is empty or every link is hidden.
- The cached homepage sections query moved from `app/(site)/page.tsx` to `lib/queries/homepage.ts` (same key and tags), so the layout and the homepage share one cache entry.
- `html { scroll-padding-top }` (4rem, 5rem from `md`) makes anchor links land below the sticky header.
- `/notable-works` uses `generateMetadata` for its title. The canonical is unchanged.

### Fixed

- The "About" link (`/#about`) pointed at no element and did nothing on the homepage. It now lands on the hero.
- Publishing a second Image Gallery would have duplicated `id="public-life"`.
- Hiding or removing a section left dead links to it in the menu, footer and hero buttons.

### Security

- No change to authentication, the `proxy.ts` admin gate, RLS, CSP or rate limits. The new action uses `requireAdmin()`, and the extra admin queries read published rows only.
- Tests: `npm test` 144 (16 new). `next build` passes. The built site was served against a stand-in Supabase (never production) and fetched as Googlebot, in two states:
  - **Today's content:** no duplicate ids and no dead fragment links.
  - **Posts feed hidden, a hidden nav row and a second gallery:** every `/#works` link was gone, the hidden row was absent from the HTML and page data, the second gallery got `feature-<id>`, and the archive title and heading followed the settings.
- Not checked: the signed-in admin screens, which are compiler-checked only.
- `next` 16.4.2 still carries the advisory noted in v1.21.0; the upgrade is left for a separate change.

### Files Changed

- `lib/site-links.ts` (new), `lib/works-labels.ts` (new), `lib/queries/homepage.ts` (new), `components/admin/LinkTargets.tsx` (new), `app/admin/(protected)/settings/WorksLabelsForm.tsx` (new)
- `supabase/migrations/20261221000000_works_section_labels.sql` (new), `types/database.types.ts`
- `app/(site)/layout.tsx`, `app/(site)/page.tsx`, `app/(site)/notable-works/page.tsx`, `app/globals.css`
- `components/site/SiteHeader.tsx`, `components/features/FeatureSection.tsx`, `components/posts/PostsFeed.tsx`
- `app/admin/(protected)/settings/page.tsx`, `actions.ts`, `NavLinksManager.tsx`, `HeaderNavigationManager.tsx`, `HeaderActionsManager.tsx`, `FooterBlocksManager.tsx`, `CtaButtonsManager.tsx`
- `lib/reports/documents/navigation-sections-2026-12-21.ts` (new), `lib/reports/registry.ts`, `lib/reports/content.ts`, `lib/changelog-data.ts`
- `tests/unit/site-links.test.ts` (new), `tests/unit/works-labels.test.ts` (new), `tests/unit/reports.test.ts`
- `CHANGELOG.md`, `CHANGELOG.txt`

## [v1.21.0] - 2026-12-18

The SEO audit of 2026-12-18 published in the dashboard: its six reports open from the new entry on the Changelogs tab. Nothing on the public site changes.

### Added

- **The SEO audit's six reports** (executive summary, technical SEO, on-page SEO, content audit, performance and accessibility, remediation roadmap). The audit was read-only: 39 findings (0 critical, 6 high, 19 medium, 14 low) and a roadmap R-01 to R-24, none of it implemented yet. The text is the audit's, except the executive summary's note on where the reports are kept. The audit's evidence files (lab output, post inventory, screenshots) are not published.
- **Report viewer** at `/admin/changelogs/reports/<set>/<report>`, server-rendered with `react-markdown` and `remark-gfm` inside the `(protected)` layout, like every admin page. A set's own URL opens its first document; an unknown set or document shows the 404 page. Headings get GitHub's ids and the reports' `<a id>` finding markers become empty anchors, so links between reports (`TECHNICAL-SEO.md#ts-03`) land on the right finding. Any other raw HTML is shown as text, as before. Links to the unpublished evidence files show as plain text, and external links open in a new tab.
- **Reports on changelog entries:** an optional `reports` field (links built by `reportLinksFor`), listed under the entry in both the Simple and Advanced views. The report text is imported only by the report page, never by the Changelogs page or a client bundle.

### Changed

- New dependency `remark-gfm` ^4.0.1 (GitHub-flavoured Markdown, for the reports' tables), used only by the report viewer. Public post, phase and feature Markdown renders exactly as before. The lockfile adds `remark-gfm` and its `mdast-util-gfm*` / `micromark-extension-gfm*` packages, and moves `unist-util-visit-parents` 6.0.2 → 6.1.0, which they require.

### Security

- No change to authentication, the `proxy.ts` admin gate, RLS, CSP, rate limits or any public page. The reports are static text in the repository, like this changelog, so they can also be read on GitHub. They hold no secrets, credentials or personal data.
- Tests: `npm test` 128 (7 new). A local production build against a fake Supabase in headless Chromium passed 27/27 checks. Anonymous requests redirect to `/admin/login`. The Reports card appears in both views and only on this entry. Cross-report and in-page links land on the finding, and unknown or prototype-named reports show the 404 page. There is no sideways overflow at phone width, and no console errors or CSP violations beyond the fake server's own `ws://` realtime socket.
- `npm audit --omit=dev` reports 2 moderate advisories that predate this change: `next` 16.4.2 (the advisories cover 16.0.0–16.4.4) and `semver`. They are left for a separate upgrade.

### Files Changed

- `lib/reports/registry.ts` (new), `lib/reports/markdown.ts` (new), `lib/reports/content.ts` (new), `lib/reports/documents/seo-audit-2026-12-18.ts` (new)
- `app/admin/(protected)/changelogs/reports/[set]/page.tsx` (new), `app/admin/(protected)/changelogs/reports/[set]/[report]/page.tsx` (new)
- `components/admin/ReportMarkdown.tsx` (new), `components/admin/ChangelogBrowser.tsx`, `lib/changelog-data.ts`
- `tests/unit/reports.test.ts` (new)
- `package.json`, `package-lock.json`, `CHANGELOG.md`, `CHANGELOG.txt`

## [v1.20.1] - 2026-11-09

Dependency security patches. No change to the site's own code or behaviour.

### Security

- `zod` 4.6.2 → 4.6.7 (GHSA-mrhx-c7xc-m3w5, high: validating an oversized array or other constrained collection can exhaust memory; fixed in 4.6.6). The public complaint form validates its input with zod on the server, behind its limit of 5 submissions an hour per connection, so this is patched rather than argued about. The range in `package.json` is now `^4.6.7`, so a fresh install can't resolve a vulnerable version.
- `sanitize-html` 2.18.0 → 2.18.1, still pinned (GHSA-c9rx-x947-fp3h, moderate: unbounded recursion when re-sanitizing the fallback of a discarded iframe). 2.18.1 also drops its `deepmerge` dependency (GHSA-gcqx-w48m-w2h4, low: prototype poisoning). Only `lib/email/sanitize.ts` uses it, to display received email, and receiving is turned off.
- `npm audit --omit=dev`: 0 vulnerabilities (was 3: 1 high, 1 moderate, 1 low). The lockfile change is limited to `zod`, `sanitize-html` and the removed `deepmerge`.

### Files Changed

- `package.json`, `package-lock.json`, `CHANGELOG.md`, `CHANGELOG.txt`

## [v1.20.0] - 2026-10-22

Posts: "View More" on the public archive, Delete Post / View on Site on the post editor, and an admin Posts list that shows every post again, with pages and a search. From the change request in `references/Changes needed.docx` (not in the repository).

### Fixed

- **The admin Posts list stopped at June 2021.** Root cause: `app/admin/(protected)/posts/page.tsx` fetched `.limit(200)` in feed order (pinned, then newest), so everything after the 200th post was never fetched. The public archive had 257 published posts on 2026-10-22 (21 full pages of 12 plus 5), and its 200th post (page 17, eighth card, 10 June 2021, 9:21 AM) is exactly where the admin list ended. The 57 oldest posts, back to 4 May 2015, were in the database all along; nothing was missing or recreated. The list is now paginated server-side instead of capped (see Added).
- **Delete Post on the post editor wrapped onto two lines** ("Delete / post") because it shared a row with the title and a long, usually two-line Bengali title squeezed it into a narrow column. It now has its own row under the title, with a bordered style and `whitespace-nowrap`.

### Added

- **"View More" on `/notable-works`** instead of Previous / Page N of M / Next. The first 12 posts render on the server; each click fetches the next 12 and appends them, so visitors keep scrolling one list. Posts already shown are skipped, a failed batch keeps the list and offers "Try again", and the control is replaced by "You've reached the end of the archive." at the end. It is a real link to `/notable-works?page=N+1`, so without JavaScript, and for crawlers, every post is still reachable (old shared `?page=` links keep working, with a "Start from the latest" link).
- **`GET /api/posts?page=N`** for the button: one batch of 12 published posts as card data only (id, title, excerpt, date label, card image), through the same cached, published-only read as the page (`getPostsList`). The batch size is fixed server-side and the page is limited to 1-1000 (anything else is a 400), so no request can ask for an unbounded slice; a database failure is a 503, not an empty "end of the archive".
- **View on Site** beside Delete Post on the post editor: opens `/posts/<id>` in a new tab. For a draft (whose public page would 404) it is a disabled control with the reason ("publish and save it to view it on the site").
- **Admin Posts: pages and search.** 25 posts per page (`range` with an exact count), with numbered page links (first, last, neighbours), and a search box at the top left that matches title or text. Search and page live in the URL (`?q=&page=`); a new search starts at page 1, page links keep the search, Clear resets both, and a page past the end (e.g. after deleting its last post) redirects to the last page.

### Changed

- The public archive and the admin list order ties by `id` last (after pinned, published_at, created_at), so posts sharing a timestamp (imports) can't swap between batches or pages and appear twice or not at all.
- `getPostsList` now throws on a database error instead of returning (and caching for 10 minutes) an empty list; the homepage feed and `/notable-works` use `getPostsListOrEmpty`, which keeps their previous empty-state behaviour. An offset past the end (PostgREST `PGRST103`) is still an empty page.
- Admin Posts rows on phones: below 640px the Pin / Published / Edit / Delete controls wrap under the title. They used to leave the title one word wide and push the date badge over the Pin button. Desktop is unchanged.
- `DeleteEntityButton` takes an optional `className` (default unchanged, so Features and Phases look the same).

### Security

- The search text is reduced to letters, combining marks, digits, spaces, hyphens and zero-width joiners before it goes into the PostgREST `or()` filter, so commas, dots, colons, brackets, quotes and the `* % _` wildcards can't change the query. Combining marks are kept on purpose: Bengali vowel signs, the virama and chandrabindu are marks, so a letters-only filter would have broken every Bengali word. Length limited to 80.
- Admin reads still use the signed-in user's client (RLS) behind the unchanged `proxy.ts` gate and admin layout; delete still asks for confirmation and runs `requireAdmin()` on the server. The new public endpoint serves only what the public archive already shows and never drafts. No change to CSP, rate limits or authentication.

### Tests

- `npm test`: 121 `node:test` tests (98 earlier, plus 23: `post-cards.test.ts`, `posts-api.test.ts`, `admin-posts.test.ts`), including a regression test that pages through 257 posts and finds every one, the oldest included.
- Headless Edge against the production build with a fake Supabase (257 published and 3 draft synthetic posts back to 2015; no production data): 78/78 checks, covering View More (append, one bounded request per click, error and retry, no duplicates when a post is published between clicks, end of the archive, drafts never shown, no-JS links, phone layout), the API (shape, card fields only, bad pages rejected), the admin gate (anonymous and forged-session requests go to the login), admin pages and search (every post reachable, search and pages together, redirect past the end, Clear, filter syntax neutralised, a failed query shows an error, phone layout) and the editor (Delete Post on its own line and unwrapped, View on Site beside it opening the public post in a new tab, cancelling the delete confirmation deletes nothing, drafts get the disabled control, phone layout).

### Files Changed

- `app/(site)/notable-works/page.tsx`, `components/posts/NotableWorksArchive.tsx` (new), `app/api/posts/route.ts` (new), `lib/post-cards.ts` (new)
- `lib/queries/posts.ts`, `app/(site)/page.tsx`
- `app/admin/(protected)/posts/page.tsx`, `PostList.tsx`, `ViewOnSiteLink.tsx` (new), `[id]/page.tsx`, `lib/queries/admin-posts.ts` (new), `components/admin/DeleteEntityButton.tsx`
- `tests/unit/post-cards.test.ts`, `tests/unit/posts-api.test.ts`, `tests/unit/admin-posts.test.ts` (new)
- `lib/changelog-data.ts`, `CHANGELOG.md`, `CHANGELOG.txt`

## [v1.19.0] - 2026-10-18

Email system and the admin **Emails** section, built on the existing stack (Render, Supabase, the previous provider's REST API, no SDK) on top of v1.18.1. Not live until the database migration is applied and the previous provider's settings are in place (see `docs/email-system.md`); without the migration the site works as before and the Emails pages say so.

### Added

- **Emails section** (`/admin/emails`, sidebar "Emails") with six sections:
  - **Inbox:** mail received through the previous email provider, with search, an unread filter, and a safe message view (plain text by default; sanitised HTML only in a sandboxed frame without scripts; SPF/DKIM/DMARC result; attachments listed, never downloaded). Reply, mark unread, Move to Trashed. **Off for now:** receiving is turned off (see Security), so the Inbox says so and stays empty.
  - **Drafts:** Save draft stores the message in the database, so it survives reloads, other browsers and redeploys; reopening resumes it in New Message. A save from an older tab is refused instead of overwriting newer text.
  - **Outbox:** an administrator's messages, replies and test emails that the previous email provider hasn't accepted yet (queued, sending, failed, not sent), with the error, attempts, the next try, and Retry.
  - **Sent:** messages the previous email provider accepted, with the latest delivery report from the webhook (Accepted by the previous email provider → Delivered, Delayed, Bounced, Marked as spam, Suppressed or Failed).
  - **Trashed:** soft delete for received mail, drafts and sent or failed messages; Restore puts each back where it came from. Nothing is deleted, and a message still queued or sending can't be trashed.
  - **New Message:** To (up to 10, validated and de-duplicated), Subject (200), plain-text Message (20,000); Send, Save draft, Discard.
  - Settings (sender, reply-to, notification recipient, toggles, reminder schedule, provider and scheduler status, test email to yourself) is a secondary link; its history now lists system emails only.
- **Citizen receipt (optional):** an optional Email field on `/complaints`; the citizen gets the reference number, submission time and office contact, never the complaint text, phone number, attachments or a link. Capped at 3 per address per day and 20 per hour site-wide.
- **New-complaint notification** to the configured recipient, with a link to `/admin/complaints?complaint=<id>` (still behind the dashboard login). Capped at 30 an hour; receipts and notifications together at 50 per 24 hours.
- **Reminders** about unresolved complaints (daily, weekly, monthly, every N days or months; any timezone, default Asia/Kolkata), at most one per occurrence, never a backlog.
- **Outbox and delivery log** (`email_messages`): every email is written to the database before it is sent, with `Idempotency-Key` = its unique dedupe key; compare-and-set claims; byte-identical retries at 1 min, 5 min, 30 min, 2 h and 6 h within 23 hours; receipts and notifications sent in `after()` so a complaint never waits on, or fails because of, email.
- **`/api/cron/email`** (`Authorization: Bearer <CRON_SECRET>`, 404 while unset): reminder, due sends and retries, pending inbound bodies, retention, heartbeat.
- **The previous provider's webhook route:** HMAC signature check over the raw body (5-minute tolerance, constant-time), 256 KB limit, 404 while the previous provider's webhook secret is unset; delivery events never move a status backwards; `email.received` (only while receiving is turned on) stored once per the previous provider's id, only for the site's own domain, then its body fetched with bounded sizes.
- `supabase/migrations/20261017000000_email_system.sql` (additive, idempotent, **not applied**): `email_settings`, `email_messages` (incl. `draft` status, `queued_at`, `trashed_at`/`trashed_by`), `email_inbound` (incl. `trashed_at`/`trashed_by`), select-only RLS via `is_admin()`, no write policies. Re-runnable, including over the 2026-10-17 draft of the file. `supabase/snippets/email-scheduler-pg-cron.sql`: an optional free pg_cron scheduler (not applied).
- `docs/email-system.md` (runbook) and `lib/email/mailbox.ts` (the section rules shared by pages, actions and tests).

### Security

- **Access:** every dashboard administrator (any profile, role ADMIN or USER) has full access to the Emails section; every server action checks `requireAdmin()` itself; the database's read policies use the same rule; nobody without a profile can read or do anything. No Emails code uses the owner-only guard.
- **Exactly once:** a composition is one email however often Send is pressed, by however many administrators: unique dedupe key = the previous provider's idempotency key, and sending a draft is a compare-and-set from `draft` to `pending`. A trashed message is never sent, even by a stale Retry.
- **No relay:** the sender is fixed server-side to the verified domain; 20 sends an hour and 50 a day across all administrators, counted when a message enters the Outbox (drafts can't be stockpiled past the limit); test emails only to the signed-in administrator's own address.
- Received HTML is sanitised (scripts, forms, styles, event handlers, CSS `url()`, remote images and `javascript:` links removed) and shown without scripts or same-origin access. Message bodies the office sent are shown as escaped plain text.
- Secrets live only in Render environment variables; the UI shows only whether each is set. Logs and activity-log entries carry ids, statuses and counts, not addresses or content.
- **Public form rate limits key on the visitor's real address** (2026-09-26 audit S1). The complaint limit (5 an hour) and the attachment upload-URL limit (30 an hour) used the leftmost `X-Forwarded-For` entry, which a visitor can set to anything: a probe of production on 2026-10-18 showed a forged value arriving in front of the real chain on both hosts. Both now use `CF-Connecting-IP` (`lib/client-ip.ts`), which Cloudflare sets on every request to Render and refuses from the visitor (error 1000); IPv6 is limited per /64. The temporary `GET /api/debug-client-ip` diagnostic is removed.
- **Complaints can't be used to flood the office or use up the previous provider's quota:** office notifications are capped at 30 an hour, and receipts plus notifications at 50 per 24 hours (half of the previous provider's free 100 a day, leaving the rest for the administrators' own 50-a-day limit), on top of the receipt caps. A capped email is logged as skipped with its reason; the complaint is always saved. Skipped rows no longer count toward any sending cap, so notifications logged while no recipient was set can't block receipts.
- **Receiving is turned off** unless the previous provider's inbox switch set to true: after the signature check, the webhook acknowledges `email.received` and drops it, so nothing is stored and nothing is fetched from the previous email provider. Delivery reports are unaffected.

### Changed

- `/privacy` (last updated 18 October 2026) describes the email field, the receipt, the previous email provider as a processor, and that email exchanged with the office is kept up to a year. **Needs Mr. Dipak's approval before go-live.**
- Complaint form consent now says "contact details" instead of "phone number".
- Admin complaint detail shows the citizen's email as a mailto link; `/admin/complaints?complaint=<uuid>` opens that complaint, or says it's no longer available.
- Retention: system emails 90 days; an administrator's sent messages and replies 365 days, like received mail; drafts never; trashing doesn't change it.
- `.env.example`: Email (the previous email provider) section with the previous provider's webhook secret and the previous provider's inbox switch; `CRON_SECRET` also drives `/api/cron/email`.
- New dependency `sanitize-html` 2.18.0 (pinned) and `@types/sanitize-html`; `npm audit --omit=dev`: 0 vulnerabilities.

### Fixed

- A unit test (receipt cap) depended on the real date and failed after 2026-10-18 06:00 UTC: the code under test measured its window from the real clock while the test store used a fixed one. Every call now passes the test's injected clock, and a regression test runs the cap at dates in 2020 and 2035.

### Tests

- `npm test`: 98 `node:test` tests (68 earlier, updated where access rules changed on purpose, plus 21 for drafts, concurrency, exactly-once sending, Outbox failure and retry, Trashed, retention and authorization of every action, plus 9 for the visitor-address key, the complaint-email caps and receiving off).
- The migration on a disposable Postgres (PGlite): 14/14. End-to-end against the production build with mock Supabase and the previous email provider: 18/18. Headless Edge: 4/4 (every section, desktop and phone, no CSP violations; draft persistence across a reload; sandboxed received HTML; Trash and Restore). The 2026-09-28 smoke suite passes (12, 0 failed), now including its X-Forwarded-For rotation test, a known failure until this release. Checks for the abuse fixes against the production build, with receiving off as on Render: 5/5 (both rate limits hold under a forged X-Forwarded-For, notifications stop at 30 an hour with every complaint saved, received mail dropped, the diagnostic route gone).

### Files Changed

- `lib/email/` (new, 16 files incl. `mailbox.ts`), `app/api/cron/email/route.ts`, the previous provider's webhook route (removed in v1.25.0)
- `app/admin/(protected)/emails/` (new): `actions.ts`, `shared.tsx`, `EmailsHeader.tsx`, `MessageList.tsx`, `TrashButton.tsx`, `page.tsx`, `[id]/`, `drafts/`, `outbox/`, `sent/`, `trash/`, `message/[id]/`, `new/`, `settings/`
- `app/(site)/complaints/actions.ts`, `components/complaints/ComplaintForm.tsx`, `app/(site)/privacy/page.tsx`
- `lib/client-ip.ts` (new), `app/api/complaints/upload-url/route.ts`; `app/api/debug-client-ip/route.ts` (deleted)
- `app/admin/(protected)/complaints/page.tsx`, `ComplaintList.tsx`, `ComplaintDetailModal.tsx`, `components/admin/AdminSidebar.tsx`, `lib/complaint-status.ts`
- `types/database.types.ts`, `types/domain.ts`
- `supabase/migrations/20261017000000_email_system.sql`, `supabase/snippets/email-scheduler-pg-cron.sql`
- `tests/unit/` (new), `docs/email-system.md` (new), `.env.example`, `package.json`, `package-lock.json`, `lib/changelog-data.ts`, `CHANGELOG.md`, `CHANGELOG.txt`

## [v1.18.1] - 2026-10-18

Safe-baseline release. Production was still serving a build from before v1.18.0 (no `/privacy`, no complaint consent checkbox, no HSTS): the three commits pushed on 2026-09-28 never deployed. This release is v1.18.0 as committed, plus the security updates and the CSP fix below. The uncommitted email system (v1.19.0 draft) is deliberately not part of it.

### Security

- Next.js 16.3.4 → 16.4.2. 16.3.4 is affected by GHSA-vcvr-r3jv-pc5j (critical, `next/og` `ImageResponse` remote code execution, fixed in 16.3.6), GHSA-cjq9-62q9-8jv4 (high, Image Optimization SSRF, fixed in 16.3.8) and four moderate and one low advisories fixed in 16.3.8. Neither the critical nor the high one looks reachable here (`app/icon.tsx` renders constant content; `images.remotePatterns` lists only the Supabase project and the R2 public host), but both are patched rather than argued about. The lockfile change is limited to `next`, `@next/env`, `@next/swc-*`, `sharp` and `@img/*`.
- `sharp` 0.35.4 → 0.35.5 (GHSA-wq5f-xc86-pv6w, librsvg), via Next 16.4.2's optional dependency range.
- `source-map-js` 1.2.1 → 1.2.2 (GHSA-68fv-2mgg-jv7q, event-loop DoS from a crafted indexed source map). Only PostCSS/Tailwind use it, on the site's own CSS at build time.
- `npm audit --omit=dev`: 0 vulnerabilities.

### Fixed

- Content-Security-Policy blocked every browser request to a presigned R2 URL. The AWS SDK signs them virtual-hosted style (`<bucket>.<account>.r2.cloudflarestorage.com`), but `proxy.ts` only allowed the bare `<account>.r2.cloudflarestorage.com` host, and CSP host matching is exact. Blocked as a result: a citizen's attachment upload on `/complaints` (shown as "Failed to fetch"), the admin's direct media upload (which silently fell back to the server-proxied upload), and admin previews of complaint attachments. `proxy.ts` now also allows the two bucket hosts, built from `R2_BUCKET_NAME` and `R2_COMPLAINT_BUCKET_NAME`, in `img-src`, `media-src` and `connect-src`. Verified locally in headless Edge: the upload request is no longer blocked. Complaint uploads additionally need a CORS rule on the private complaint bucket, which has none yet (the media bucket's CORS already allows the site); that is a Cloudflare dashboard setting, not code.

### Files Changed

- `package.json`, `package-lock.json`
- `proxy.ts`

### Today's Checkpoint (2026-10-18)

Open ledger for anything else shipped later today — appended here rather than opening a new version entry.

## [v1.18.0] - 2026-09-28

### Added

- Click-to-load consent for third-party embeds (built 2026-09-27, approved by Mr. Dipak Chatterjee 2026-09-28). New `components/embeds/EmbedConsentGate.tsx`: a post's Facebook/YouTube/Instagram embed now shows a card explaining that loading it connects the visitor's browser to that company (which receives their IP address and may set cookies), with a "Load … content" button and a link to the privacy page. Nothing from the provider — including Meta's JS SDK — is requested until the click. Consent is per provider, kept in `sessionStorage` (in-memory fallback), and one click loads every embed from that provider for the rest of the session. `components/posts/PostEmbed.tsx` checks the gate before the Facebook branch, so `FacebookEmbed` never mounts without consent. Verified in Edge: 0 Facebook requests before the click; SDK + post iframe load after it; a second post in the same session loads directly; a fresh session sees the gate again; no CSP errors.
- New `/privacy` page ("Privacy & Copyright", `app/(site)/privacy/page.tsx`): plain-language notice matching what the code does — no public cookies or analytics, what a complaint stores and who sees it, retention read live from `site_settings.complaint_expiration_days`, IP used only for the in-memory rate limit, processors (Supabase, Cloudflare R2, Render), third-party content, children, rights, and how to send a copyright takedown notice (contact = the office email setting). Linked from a fixed "Privacy & Copyright" item in the footer's bottom bar (`components/site/SiteFooter.tsx`) and added to `app/sitemap.ts`.
- Complaint form consent: a required checkbox (read the privacy notice, agree to the office using the details only to resolve the issue, and confirm 18+ or a parent/guardian's permission) replaces the old passive "By submitting…" line. Enforced on the server too (`consent: z.literal(true)` in `app/(site)/complaints/actions.ts`), so a request that skips the form still fails.
- Branded 404 page (`app/not-found.tsx`). Previously unmatched URLs got Next's built-in 404, which is prerendered at build time, so none of its scripts carried the per-request CSP nonce and `proxy.ts`'s policy blocked all of them. The new page calls `await connection()` so it renders per request (build table now shows `ƒ /_not-found`); verified 12/12 scripts carry the nonce. It reads nothing from Supabase, so crawler 404s cost no database traffic.
- Temporary public diagnostic `GET /api/debug-client-ip`, to be deleted once answered: echoes the caller's own IP-related request headers (fixed allowlist, never cookies or authorization) plus the names of the rest, so the rate limiters can be moved off the client-controlled leftmost `X-Forwarded-For` entry onto whichever header Render actually sets. No database access, no logging.

### Security

- `Strict-Transport-Security: max-age=31536000` added to every response (`next.config.ts`); no `includeSubDomains`.
- `/api/cron/purge-complaints` now returns 404 while `CRON_SECRET` is unset instead of running open. Every call was a service-role Supabase query anyone could trigger; nothing schedules it, and the admin complaints page still purges expired complaints on every load.
- `lib/otp-login.ts`: with 2FA on and the previous email provider unconfigured, production now refuses to issue a login code instead of printing it to the server log (local development still prints it).

### Removed

- Discord push notifications: deleted `.github/workflows/discord-notify.yml` (the repository's only workflow). Deploy/activity notifications now come from M.E.K.S.U.S.

### Changed

- `.env.example` rewritten: every variable the code reads, each tagged `[LOCAL + RENDER]`, `[RENDER ONLY]` or `[OPTIONAL]`, with a checklist at the top; documents `HOSTNAME`, the sender format for the previous provider's sender variable, the new cron behaviour, and corrects the 2FA comment (OTP is no longer skipped when no provider is set). Discord section removed.

### Files Changed

- `components/embeds/EmbedConsentGate.tsx` (new), `components/posts/PostEmbed.tsx`
- `app/(site)/privacy/page.tsx` (new), `components/site/SiteFooter.tsx`, `app/sitemap.ts`
- `components/complaints/ComplaintForm.tsx`, `app/(site)/complaints/actions.ts`
- `lib/otp-login.ts`
- `app/not-found.tsx` (new), `app/api/debug-client-ip/route.ts` (new, temporary)
- `next.config.ts`, `app/api/cron/purge-complaints/route.ts`
- `.github/workflows/discord-notify.yml` (deleted), `.env.example`

### Today's Checkpoint (2026-09-28)

Open ledger for anything else shipped later today — appended here rather than opening a new version entry.

- Removed: the click-to-load consent gate for embeds (added earlier today in this entry), for every provider, at the site owner's request. YouTube/Facebook/Instagram embeds load automatically again as before 2026-09-27; `components/posts/PostEmbed.tsx` restored and `components/embeds/EmbedConsentGate.tsx` deleted. `/privacy` updated to match: opening a post with an embed connects the browser to that platform, which receives the IP address and may set cookies; no other page loads third-party content. "Last updated" moved to 28 September 2026.
- Security (audit S5): a complaint's attachments must now come from the submitter's own form. `submitComplaint` receives the form's per-visit `draftId` (validated as a UUID) and rejects any media key not under `r2-media/<draftId>/`, the prefix the upload-url route issued. Previously any key under `r2-media/` was accepted, so knowing another object's key would have let a submitter attach it (and get it deleted when that complaint was purged).
- Code audit: `npm audit` 0 vulnerabilities; every API route guarded except the intentionally public `/api/ping` and the temporary `/api/debug-client-ip`; JSON-LD escapes `<`; the Facebook resolver only fetches allowlisted short-link hosts; no open redirects. Removed dead `lib/file-validation.ts` (unused since uploads went browser -> R2 directly) and a stale reference to a non-existent preview script in `lib/notify/email.ts`.
- Investigated: Supabase "Logs Ingest" at 3.28 GB of the free 1 GB this cycle. Caused by 11–24 Sep's health-check/telemetry traffic (fixed 2026-09-24 in v1.17.0); now ~5 MB/day. The ~11.6k PgBouncer lines/day are Supabase's own pooler health checks (`pgbouncer@[::1]` every 15 s), not this app. No code change needed.

## [v1.17.0] - 2026-09-24

### Added

- Temporary diagnostic endpoint `GET /api/admin/debug-fb-resolve` (admin-only via `requireAdmin()`), to be deleted once its question is answered: can this Render instance resolve Facebook `/share/{v,r,p}/<code>` short links to their canonical URLs (the "Way R" embed fix), or does Facebook block Render's datacenter IP? It probes 4 known share links with 5 header variants (`facebookexternalhit`, `curl/8.0`, Chrome UA, Chrome + `Accept`/`Accept-Language`, `facebookexternalhit` + `Accept`) using `redirect: "manual"`, cancels every response body unread (headers only, ~20 tiny requests per call), and reports status, `Location`, a verdict, and the container's egress IP (via Cloudflare's `/cdn-cgi/trace`). Baseline from a residential IP: crawler/curl UAs get `302` + canonical `Location`; any browser UA gets `400`.

### Files Changed

- `app/api/admin/debug-fb-resolve/route.ts` (new, temporary)

### Today's Checkpoint (2026-09-24)

Open ledger for anything else shipped later today — appended here rather than opening a new version entry, so the day's work stays in one place. Promote to a normal dated entry (or fold into the next version bump) once the day is done.

- Performance: Render "Service-Initiated" bandwidth (3.54 GB of a 5 GB monthly cap) traced to Render's health check (Health Check Path still `/` from the long-deleted `render.yaml`) rendering the homepage every ~4s, each render firing 4 one-event-per-call `record_cache_event()` telemetry RPCs to Supabase (~87k outbound HTTPS calls/day, per the `cache_metrics` table itself). `lib/cache.ts` now accumulates hit/miss counts in memory and flushes one `record_cache_events()` call per route at most every 10 minutes (new batched SQL function, applied directly to the live database). Every cached public read's time-based expiry moved from 60s to a shared `PUBLIC_REVALIDATE_SECONDS = 600` (admin saves still bust tags instantly). Verified locally with an outbound-fetch logger: 30 homepage loads made 0 Supabase calls (previously 120 telemetry RPCs). Render dashboard Health Check Path should be changed to `/api/ping`.
- Performance: admin media uploads now go browser -> R2 directly via a presigned PUT (new `POST /api/admin/upload-url`), so file bytes no longer pass through Render. Validation shared with the old server-proxied `POST /api/admin/upload` via new `lib/admin-upload-policy.ts`; `lib/media-upload-client.ts` falls back to the proxied route if the direct PUT fails (e.g. the admin bucket's CORS policy doesn't allow this origin yet).
- Chore: pruned `supabase/migrations/` to the one migration not yet applied live (`20260928000000_meta_description.sql` — the admin SEO snippet form writes this column). Every other file was either recorded as applied remotely or confirmed present in the live schema (`search_tags`, `record_cache_events`); `integration_settings` exists live in a different shape (uuid id) and must never be re-run. History remains in git.
- Fixed: Facebook embeds showing "Video Unavailable". Root cause was the `/share/{v,r,p}/<code>/` short-link URL form, which Meta's XFBML plugins can't resolve — not licensed music. New `lib/facebook-resolver.ts` resolves short-links (and `fb.watch`) server-side with one header-only request (`redirect: "manual"`, crawler User-Agent, body cancelled unread; Facebook answers with a bodyless `302` + canonical `Location`, confirmed from both a residential IP and this Render instance), strips per-redirect params (`rdid`, `share_url`, now also in `lib/facebook-url.ts`), caches each result 30 days (failures are never cached), and falls back to the original URL on any error. `app/(site)/posts/[id]/page.tsx` classifies the embed on the RESOLVED URL, so a `/share/v/` link that points at a post correctly gets `fb-post`. Uncommitted "Way 1" experiment in `FacebookEmbed.tsx` discarded; temporary `/api/admin/debug-fb-resolve` route removed.
- Files: `lib/cache.ts`, `lib/queries/posts.ts`, `lib/queries/settings.ts`, `app/(site)/layout.tsx`, `app/(site)/page.tsx`, `app/(site)/phases/[id]/page.tsx`, `types/database.types.ts`, `lib/r2.ts`, `lib/media-upload-client.ts`, `app/api/admin/upload/route.ts`, `app/api/admin/upload-url/route.ts` (new), `lib/admin-upload-policy.ts` (new), `supabase/migrations/*` (34 deleted), `lib/facebook-resolver.ts` (new), `lib/facebook-url.ts`, `app/(site)/posts/[id]/page.tsx`, `components/embeds/FacebookEmbed.tsx`, `app/api/admin/debug-fb-resolve/route.ts` (deleted)
- Investigated: Facebook Reel embeds reported as not playing. Tested every reel in the database in a real browser (Edge via Playwright) through the same XFBML `fb-video` plugin the site uses: 8 of 9 play. The one failing reel (`/reel/2281911162607324`, post `6438d81a…`, currently the only reel set to Embed) is refused by Facebook itself — its player reads "This video can't be embedded because it may contain content owned by someone else" under every URL form (`/reel/<id>`, `/reel/<id>/`, `/watch/?v=`, `/<page>/videos/<id>/`). That is a per-video rights restriction (licensed/third-party content), not an app bug; no code change can make it play. Reel classification (`fb-video`, vertical), sizing (Meta sizes the iframe itself, ~640–850px), and the 8s mount fallback (fires only if no iframe mounts at all; blocked reels still mount) were all confirmed correct — no changes needed.
- Added: per-link "Include Facebook post text / caption" option in the post editor (Facebook embeds only, default on). Stored additively as `showText` on the `posts.links` JSONB item (no migration; links saved earlier have no value and default to shown). Passed page -> `PostEmbed` -> `FacebookEmbed` as XFBML `data-show-text` (and the fallback iframe's `show_text` param); the XFBML div is keyed on it so a change re-parses. Verified in Edge: on a reel, text off hides the caption and the container shrinks with it (846px -> 655px iframe, no leftover padding). Meta's `fb-post` plugin ignores the attribute and always shows a regular post's caption — the editor states this beside the checkbox.
- Files: `types/domain.ts`, `app/admin/(protected)/posts/PostForm.tsx`, `app/(site)/posts/[id]/page.tsx`, `components/posts/PostEmbed.tsx`, `components/embeds/FacebookEmbed.tsx`
- Security/audit (mid-day): `tsc --noEmit` and `eslint . --max-warnings=0` clean. Only `NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_ANON_KEY` are public; none of the 62 `"use client"` files import a server-only module. Every `app/api` route is guarded (`requireAdmin`, rate limit + allowlists, `CRON_SECRET`, or OTP session) except the intentionally public `/api/ping`; every admin server action calls `requireAdmin`/`requireOwner`/`requireProfile`. `proxy.ts` CSP unchanged and clean. No unbounded collections or unhandled promises found; no code changes required. Temporary test harnesses removed (all outside the repo).
- Docs: added the interim 2026-09-24 session dossier and committed the previously untracked 2026-09-19 dossier.

## [v1.16.0] - 2026-09-19

### Added

- New keep-alive endpoint, `GET`/`HEAD /api/ping` (`app/api/ping/route.ts`), meant to be polled by an external uptime monitor (UptimeRobot) pointed at the Render `.onrender.com` URL. Every request returns an immediate `200` with `{ status: "ok", uptime }` (`Cache-Control: no-store`), which keeps the Render instance awake. Separately, on every 4th UTC epoch-day it fires one background, fire-and-forget `select id from site_settings limit 1` through `createPublicClient()` so Supabase's 7-day inactivity auto-pause never triggers; a module-level `lastDbPingDate` flag ensures that query runs at most once per due day, it is only set on success (a failure is retried on the next ping and logged, never surfaced to the caller), and the response never waits on it. Epoch-day cadence was chosen over `getDate() % 4` because day-of-month multiples of 4 leave a 7-day gap across month boundaries (28th to 4th in a 31-day month), exactly Supabase's pause threshold. No new table or migration: `site_settings` is already anon-readable via RLS.

### Files Changed

- `app/api/ping/route.ts` (new)

## [v1.15.0] - 2026-09-17

### Changed

- `next.config.ts`: added an explicit `cacheMaxMemorySize: 20MB` (down from Next's implicit 50MB default) for the Data Cache — a hardening measure, not a bug fix; a repo-wide audit found no unbounded cache anywhere (`lib/rate-limit.ts`'s `Map` is capped at 5000 keys with FIFO eviction; every `unstable_cache` call site only stores small Postgres row/aggregate data, never image/video bytes). The exit-134 crash's actual cause remains what the v1.14.0 entry below documents — V8's auto-sized heap ceiling on a 512MB container; `NODE_OPTIONS=--max-old-space-size=400` (Render dashboard env var) confirmed already in place.
- `app/(site)/page.tsx`: `getHomepageSections()`'s `features`/`phases`/`organizations`/`cta_buttons` queries — previously unpaginated — now carry the same `.limit(200)` safety-cap pattern already used on the admin posts/features list pages.

### Added

- New admin dashboard "Changelogs" tab (`/admin/changelogs`): browse every past release grouped by date then version, with an instant client-side Simple (plain English + how-to-use steps) / Advanced (technical root-cause + files-changed) toggle — genuinely zero re-fetch, since all content is static and sent to the client once. Backed by a new structured data source, `lib/changelog-data.ts`, covering every version from v0.1.0 through this one; this file (not this changelog) is what the dashboard reads, since a plain-English explanation can't be mechanically derived from this file's developer-facing prose.

### Security

- Re-ran the full baseline audit (every `app/api/*/route.ts` and server action's auth/validation, `NEXT_PUBLIC_*` usage, `proxy.ts`'s CSP directives, `.env` hygiene): zero regressions from the 2026-09-15/09-16 sessions.

### Files Changed

- `next.config.ts`
- `app/(site)/page.tsx`
- `lib/changelog-data.ts` (new)
- `app/admin/(protected)/changelogs/page.tsx` (new)
- `components/admin/ChangelogBrowser.tsx` (new)
- `components/admin/AdminSidebar.tsx`

### Today's Checkpoint (2026-09-17)

- Fixed: `RangeError: Invalid time value` (the recurring Render log noise flagged since 2026-09-16) — root cause found. `app/admin/(protected)/posts/actions.ts`'s `published_at` handling only truthy-checked the admin's datetime input before calling `new Date(...).toISOString()`, never validating it actually parsed; a devtools-edited or extension-injected form value could throw this exact error. New `lib/safe-date.ts` (`parseValidDate`, plus `safeDate`/`safeToISOString` for future call sites) backs a proper guard there, and a matching client-side Zod `.refine()` in `PostForm.tsx` now catches it as a normal form error before it ever reaches the server. A full repo-wide audit of every `.toISOString()`/`.toLocaleString()`/`Intl.DateTimeFormat` call site found no other one at genuine risk — everything else is fed either a bare `new Date()` or a Supabase column enforced `NOT NULL`. Two low-risk hygiene fixes applied anyway: `ChangelogBrowser.tsx`'s date formatter no longer throws on a hypothetical hand-typo'd changelog date, and `/admin/usage`'s `istDateString()` no longer round-trips a date through its own `toLocaleString()` output.
- Removed: the non-functional Meta App ID/App Secret fields from Settings > Media & Display (`MetaOEmbedSettingsForm.tsx`, `integration-actions.ts`, both deleted). They wrote to `integration_settings`, whose schema migration was never actually applied to the live database (see 2026-09-15's dossier), so saving always failed. The 3-tier Facebook embed fallback (XFBML -> iframe -> outbound link) never depended on these credentials and is unaffected.
- Security: full audit re-run (every route/action's auth, `NEXT_PUBLIC_*`/secret exposure, confirming `ENABLE_ADMIN_2FA` left unset safely skips OTP rather than dead-ending) — zero findings.
- Fixed: root-domain URL variants (`http://`, `www.`) showing under Search Console's "Page with redirect" — added `metadataBase: new URL(SITE_URL)` to the true root `app/layout.tsx` (new `lib/site-url.ts` centralizes the canonical `https://janatardipak.com` origin) and pointed `app/sitemap.ts`/`app/robots.ts` at the same constant instead of their own hardcoded copies.
- Fixed: Render build (not runtime) crashing with a V8 heap OOM during the TypeScript-check phase of `next build` — `NODE_OPTIONS=--max-old-space-size=400` (added to fix the *runtime* OOM, see v1.14.0) applies to every Node process in the Render environment, including the build step, starving its typecheck of headroom. `package.json`'s `"build"` script now runs as `cross-env NODE_OPTIONS= next build`, clearing the inherited ceiling for that step only; `cross-env` (new devDependency) over a raw `NODE_OPTIONS= next build` prefix specifically because the bare syntax fails on Windows `cmd.exe`.
- Changed: per-page self-canonicals — the blanket `alternates.canonical: "/"` added to the root layout above was wrong for every route but the homepage (it made every post/phase/etc. wrongly self-canonicalize to `/`). Moved to the homepage itself (`app/(site)/page.tsx`) and added a matching route-specific canonical to `posts/[id]`, `phases/[id]` (which also gained its own `generateMetadata`/title — it had none before), `notable-works`, and `complaints`.
- Changed: Discord push notifications are now strictly CI-only. Removed the local-push path entirely (`scripts/notify-discord.js`, and `package.json`'s `deploy:push`/`notify:discord` scripts) — only `.github/workflows/discord-notify.yml` (on every push to `origin/main`) sends one, now with `--retry 3 --retry-delay 5 --retry-all-errors` on its `curl` call so a transient Discord rate-limit (429) no longer fails the step outright.

Files touched: `lib/safe-date.ts` (new), `app/admin/(protected)/posts/actions.ts`, `app/admin/(protected)/posts/PostForm.tsx`, `app/admin/(protected)/settings/MetaOEmbedSettingsForm.tsx` (removed), `app/admin/(protected)/settings/integration-actions.ts` (removed), `app/admin/(protected)/settings/page.tsx`, `lib/settings-nav.ts`, `components/embeds/FacebookEmbed.tsx`, `components/admin/ChangelogBrowser.tsx`, `app/admin/(protected)/usage/page.tsx`, `lib/site-url.ts` (new), `app/layout.tsx`, `app/(site)/layout.tsx`, `app/sitemap.ts`, `app/robots.ts`, `app/(site)/page.tsx`, `app/(site)/posts/[id]/page.tsx`, `app/(site)/phases/[id]/page.tsx`, `app/(site)/notable-works/page.tsx`, `app/(site)/complaints/page.tsx`, `package.json`, `.env.example`, `.github/workflows/discord-notify.yml`, `scripts/notify-discord.js` (removed).

## [v1.14.0] - 2026-09-16

### Fixed

- Render production was crashing repeatedly with exit status 134 (V8 `JavaScript heap out of memory`, confirmed from the actual crash log tail — not a native-module or assertion failure). Root cause: the container's auto-sized V8 heap ceiling (~256MB) left almost no headroom over the app's own steady-state footprint, and `app/api/admin/upload/route.ts` fully buffered uploads in memory with a 100MB video cap — a single admin video upload could transiently double-buffer ~200MB on top of that baseline. `MAX_VIDEO_BYTES` reduced 100MB → 25MB; `experimental.serverActions.bodySizeLimit` reduced 30mb → 1mb (a leftover from the pre-R2-migration complaint upload path, now dead code — see v1.13.0). Raising the actual heap ceiling requires a Render dashboard environment variable (`NODE_OPTIONS=--max-old-space-size=400`, documented in `.env.example`) that only the account owner can add.

### Added

- `instrumentation.ts`/`instrumentation-node.ts`: periodic `process.memoryUsage()` logging (15 min interval) and `onRequestError` logging with error digests, so a future crash leaves a trace instead of a bare native stack.
- Admin dashboard: instant navigation feedback via a shared `useTransition`-backed pending state (`AdminNavPendingContext`) — every sidebar nav link and Settings sub-tab link now shows a top progress bar and disables itself the instant it's clicked, so rage-clicking can't stack up multiple concurrent server requests.
- `app/admin/(protected)/loading.tsx`: a shared skeleton fallback so a slow page's own data fetch streams in behind a visible loading state instead of a blank pane (does not cover the shared layout's own auth fetch — see Changed, below).

### Changed

- `/admin/settings` now fetches only the active tab's data instead of unconditionally querying all 9 tables behind every one of the 6 tabs on every page load.
- The admin layout, Overview page, and Settings page now share one `react` `cache()`-wrapped auth/profile lookup (`lib/admin-auth.ts`) instead of each independently calling Supabase Auth — cuts up to 3 sequential round trips per navigation down to 1.
- `posts`/`features`/`phases` admin list queries capped at `.limit(200)` — unpaginated by design, but no longer truly unbounded on a memory-constrained host.
- The 6 heaviest `@dnd-kit`-based Settings managers (Organizations, CTA Buttons, Footer Blocks, Social Links, Header Navigation, Users) now load via `next/dynamic`, so `/admin/settings`'s client bundle only pays for whichever tab is actually open.
- Session inactivity timer (`SessionTimer.tsx`) no longer resets on `scroll`/`touchstart` — only a deliberate `pointerdown` or `keydown` keeps the 15-minute session alive, so a page left merely scrolled still signs out on schedule.

### Security

- Dedicated security review of this entry's diff (dashboard latency + OOM fixes): no high- or medium-confidence findings. The `react cache()` auth/profile dedup pattern is the standard, request-scoped App Router idiom (no cross-user leakage risk); all body-size/upload-cap changes narrow rather than widen accepted input; the per-tab Settings fetch doesn't change what's ever serialized to the client, since React Server Components already only ship rendered output, not unrendered sibling props.
- Repository-wide dead-code/dependency audit: `eslint .` clean (0 findings), no unused top-level or nested `components/` files, no unused `package.json` dependencies, no orphaned `public/` assets, no commented-out code blocks found. No removals were necessary.

### Files Changed

- `.env.example`
- `app/admin/(protected)/features/page.tsx`
- `app/admin/(protected)/layout.tsx`
- `app/admin/(protected)/loading.tsx` (new)
- `app/admin/(protected)/page.tsx`
- `app/admin/(protected)/posts/page.tsx`
- `app/admin/(protected)/settings/page.tsx`
- `app/api/admin/upload/route.ts`
- `components/admin/AdminNavPendingContext.tsx` (new)
- `components/admin/AdminSidebar.tsx`
- `components/admin/AdminTopProgressBar.tsx` (new)
- `components/admin/SessionTimer.tsx`
- `instrumentation.ts` (new)
- `instrumentation-node.ts` (new)
- `lib/admin-auth.ts` (new)
- `next.config.ts`

### Today's Checkpoint (2026-09-16)

Open ledger for anything else shipped later today — appended here rather than opening a new version entry, so the day's work stays in one place. Promote to a normal dated entry (or fold into the next version bump) once the day is done.

- _(nothing further yet)_

## [v1.13.1] - 2026-09-15

### Fixed

- CSP's `img-src`/`media-src` never included the R2 host after v1.13.0's migration moved every media URL in the database to R2 — every image and video on the site was silently blocked by the browser (not missing, not 404ing). `next.config.ts`'s `remotePatterns` was already correct but inert, since this codebase renders media as plain `<img>`/`<video>`, not `next/image`. Added `R2_PUBLIC_DOMAIN` and the raw `{account}.r2.cloudflarestorage.com` endpoint to `img-src`/`media-src`, and the latter to `connect-src` too (needed for the complaint form's direct-to-R2 presigned upload). Verified by diffing the live CSP header against real rendered `<img src>` values on the homepage, a post page, and `/notable-works`.

### Security

- Full audit of the R2/complaints surface added in v1.13.0: confirmed no `NEXT_PUBLIC_`-prefixed secrets, and no client component imports a server-only R2/service-role module (checked the whole import graph). `integration_settings`' RLS re-confirmed admin-only with no public `SELECT` policy.
- `/api/admin/upload`'s `DELETE` rollback now validates the key's folder prefix before calling `deleteFromR2`, rather than trusting any key an authenticated admin's browser happens to send (defense in depth — the endpoint was already admin-gated).

### Files Changed

- `app/api/admin/upload/route.ts`
- `proxy.ts`

## [v1.13.0] - 2026-09-15

### Added

- Cloudflare R2 as primary object storage for admin media (site/post/feature/phase images), via a server-side upload proxy (`app/api/admin/upload/route.ts`) — a browser can never hold R2's signing key directly, so every admin media component now uploads through this route instead of straight to Supabase Storage.
- One-off migration script (`scripts/migrate-supabase-to-r2.ts`, `npm run migrate:r2`) that copies every existing Supabase Storage file to R2 and rewrites every stored URL across posts/settings/features/organizations/phases. Ran successfully: **402 files transferred, 0 failed, 390 DB rows updated.** Nothing was deleted from Supabase Storage.
- Citizen complaint attachments also move to R2, but through a **separate, private** bucket (`R2_COMPLAINT_BUCKET_NAME`) reached only via presigned PUT (upload)/GET (admin view) URLs — the admin-media bucket has public access enabled, and Cloudflare's public-access toggle is bucket-wide, so mixing private submissions into it would have exposed them.
- Client-side WebP image compression (`browser-image-compression`) and WebCodecs-based video re-encoding for complaint uploads (fast-track ≤10MB as-is, otherwise re-encoded in-browser to 720p/30fps/1.2Mbps via `mp4-muxer`, with a "trim your video" prompt as the final fallback) — no file bytes pass through the Next.js server for complaint media.
- Usage Metrics dashboard (`/admin/usage`, Simple/Advanced dual mode) replacing the Egress Monitor — real R2 storage size/object counts (`lib/r2-usage.ts`) alongside the existing Supabase egress telemetry, with live R2 Class A/B operation counts as an optional add-on behind `CLOUDFLARE_API_TOKEN` that degrades gracefully to "not connected" without it.

### Changed

- Storage deletes (both admin media and complaint media) route to R2 or legacy Supabase Storage per-object based on key shape (`lib/storage-delete.ts`, `lib/complaint-storage-delete.ts`), since both backends coexist until the old Supabase buckets are cleaned up by hand.
- `/admin/egress` now redirects to `/admin/usage`.

### Fixed

- The migration script's header-corruption bug: `.env.local`'s CRLF line endings were leaking a stray `\r` into R2's signed `Authorization` header, causing every request to fail with `Invalid character in header content`. Fixed by sanitizing every value read from `.env.local` (strip quotes, `\r`, `\n`) before use.

### Security

- Complaint attachments deliberately kept out of the public R2 bucket (see Added, above) to avoid exposing private citizen submissions through a bucket-wide public-access toggle.

### Files Changed

- `.env.example`
- `app/(site)/complaints/actions.ts`
- `app/admin/(protected)/complaints/actions.ts`
- `app/admin/(protected)/complaints/page.tsx`
- `app/admin/(protected)/egress/page.tsx`
- `app/admin/(protected)/features/[id]/page.tsx`
- `app/admin/(protected)/features/actions.ts`
- `app/admin/(protected)/phases/PhasePhotosManager.tsx`
- `app/admin/(protected)/phases/actions.ts`
- `app/admin/(protected)/posts/PostThumbnailUploader.tsx`
- `app/admin/(protected)/posts/[id]/page.tsx`
- `app/admin/(protected)/posts/actions.ts`
- `app/admin/(protected)/settings/OrganizationsManager.tsx`
- `app/admin/(protected)/settings/SiteImageUploader.tsx`
- `app/admin/(protected)/settings/actions.ts`
- `app/admin/(protected)/usage/page.tsx` (new)
- `app/api/admin/upload/route.ts` (new)
- `app/api/complaints/upload-url/route.ts` (new)
- `components/admin/AdminSidebar.tsx`
- `components/admin/MediaManager.tsx`
- `components/complaints/ComplaintForm.tsx`
- `components/complaints/ComplaintMediaPicker.tsx` (new)
- `lib/cloudflare-analytics.ts` (new)
- `lib/complaint-storage-delete.ts` (new)
- `lib/complaints-cleanup.ts`
- `lib/media-upload-client.ts` (new)
- `lib/r2-complaints.ts` (new)
- `lib/r2-usage.ts` (new)
- `lib/r2.ts` (new)
- `lib/storage-delete.ts` (new)
- `lib/video-transcode.ts` (new)
- `next.config.ts`
- `package.json` / `package-lock.json`
- `scripts/migrate-supabase-to-r2.ts` (new)

## [v1.12.0] - 2026-09-15

### Added

- Meta oEmbed API Settings card (Settings > Media & Display): App ID/App Secret with a non-technical walkthrough and a Test Connection button that checks credentials against Meta's Graph API. Credentials live in a new `integration_settings` table with admin-only RLS, not `site_settings` (whose row is public-readable via the anon key).
- Real-time embed validation in the post editor's link rows: unrecognized embed URLs get an inline warning with a one-click "Switch to Button" action; Facebook/Instagram links get a note that the source post/reel must be Public.
- Load-failure fallback on `PostEmbed`: a blocked/failed iframe now renders a "Watch on Facebook/YouTube" card instead of silently hiding.
- `search_tags` (`site_settings`) and a tag manager UI in the existing Google Search Snippet card, feeding `metadata.keywords` and a new JSON-LD `@graph` (WebSite + Person) in `app/(site)/layout.tsx`.

### Changed

- `PasswordInput`'s `required` attribute made opt-out, so it can be reused for an optional secret field without blocking submission when empty.

### Security

- Meta App Secret isolated in the new admin-only `integration_settings` table rather than the public-readable `site_settings` row.

### Files Changed

- `app/(site)/layout.tsx`
- `app/(site)/posts/[id]/page.tsx`
- `app/admin/(protected)/posts/PostForm.tsx`
- `app/admin/(protected)/settings/MetaOEmbedSettingsForm.tsx` (new)
- `app/admin/(protected)/settings/SeoSnippetForm.tsx`
- `app/admin/(protected)/settings/actions.ts`
- `app/admin/(protected)/settings/integration-actions.ts` (new)
- `app/admin/(protected)/settings/page.tsx`
- `components/admin/PasswordInput.tsx`
- `components/posts/PostEmbed.tsx`
- `lib/settings-nav.ts`
- `supabase/migrations/20260929000000_integration_settings.sql` (new)
- `supabase/migrations/20260929010000_search_tags.sql` (new)
- `types/database.types.ts`
- `types/domain.ts`

## [v1.11.0] - 2026-09-15

### Added

- Google Search Snippet editor (meta title + description, live counter, Google-style preview) in Settings > General, wired into `app/(site)/layout.tsx`'s title/description/OpenGraph metadata.
- Granular cache tags (`TAG_SETTINGS`, `TAG_POSTS_LIST`, `TAG_POST_ITEM(id)`, `TAG_SECTIONS`) via new shared `lib/queries/{settings,posts}.ts` reads, replacing the single coarse `PUBLIC_CACHE_TAG`.

### Changed

- Admin Settings sidebar entry converted into a collapsible sub-menu (General/Sections/Header/Hero/Media/Users); the page header and browser tab title are now driven by the active tab instead of a hardcoded label; dropped the now-redundant in-page tab bar.
- Settings and posts admin actions now call targeted `revalidateTag()` instead of the coarse flush (organizations/CTA buttons intentionally stay on the coarser `PUBLIC_CACHE_TAG` fallback, out of scope for this pass).

### Fixed

- `/complaints` querying Supabase directly on every request instead of going through the cache-first architecture every other public page already used.

### Files Changed

- `app/(site)/complaints/page.tsx`
- `app/(site)/layout.tsx`
- `app/(site)/notable-works/page.tsx`
- `app/(site)/page.tsx`
- `app/(site)/posts/[id]/page.tsx`
- `app/admin/(protected)/posts/actions.ts`
- `app/admin/(protected)/settings/BrowserTabSettingsForm.tsx` (removed, replaced by `SeoSnippetForm.tsx`)
- `app/admin/(protected)/settings/SeoSnippetForm.tsx` (new)
- `app/admin/(protected)/settings/SettingsTabs.tsx`
- `app/admin/(protected)/settings/actions.ts`
- `app/admin/(protected)/settings/page.tsx`
- `components/admin/AdminSidebar.tsx`
- `lib/cache.ts`
- `lib/queries/posts.ts` (new)
- `lib/queries/settings.ts` (new)
- `lib/settings-nav.ts` (new)
- `supabase/migrations/20260928000000_meta_description.sql` (new)
- `types/database.types.ts`

## [v1.10.0] - 2026-09-14

### Added

- `app/icon.tsx` + `public/favicon.ico` ("DC" mark) as the sitewide favicon.
- `site_settings.site_title`, driving a sitewide `<title>` template via `app/(site)/layout.tsx`'s `generateMetadata`, with a dedicated "Browser Tab Settings" admin card.
- `posts.show_published_time`, letting the post editor toggle whether a post's published time (not just date) renders publicly — wired through the post detail page, notable-works archive, and homepage feed.
- Word-boundary truncation for long post titles in the browser tab.

### Changed

- Dashboard layout now uses `h-dvh` + independent scroll regions instead of body scroll (`h-dvh` specifically so mobile browser toolbars don't clip content), fixing the admin sidebar scrolling away on long pages.

### Fixed

- The public `site_settings` query breaking the entire header (avatar, theme colors, footer text) whenever a not-yet-migrated column was referenced explicitly — switched to `select("*")` for resilience.

### Files Changed

- `app/(site)/complaints/page.tsx`
- `app/(site)/layout.tsx`
- `app/(site)/notable-works/page.tsx`
- `app/(site)/posts/[id]/page.tsx`
- `app/admin/(protected)/layout.tsx`
- `app/admin/(protected)/posts/PostForm.tsx`
- `app/admin/(protected)/posts/actions.ts`
- `app/admin/(protected)/settings/BrowserTabSettingsForm.tsx` (new)
- `app/admin/(protected)/settings/actions.ts`
- `app/admin/(protected)/settings/page.tsx`
- `app/icon.tsx` (new)
- `components/admin/AdminSidebar.tsx`
- `components/posts/PostsFeed.tsx`
- `components/site/SiteHeader.tsx`
- `lib/post-date.ts` (new)
- `lib/truncate-title.ts` (new)
- `public/favicon.ico` (new)
- `supabase/migrations/20260926000000_site_title.sql` (new)
- `supabase/migrations/20260927000000_post_optional_time.sql` (new)
- `types/database.types.ts`

## [v1.9.0] - 2026-09-13

### Added

- `app/sitemap.ts` and `app/robots.ts` using the App Router metadata route convention, pointing crawlers to the core public pages while excluding `/admin`.

### Files Changed

- `app/robots.ts` (new)
- `app/sitemap.ts` (new)

## [v1.8.0] - 2026-09-13

### Summary of What Changed

- Added an Egress & Cache Efficiency Monitor at `/admin/egress`: a new `cache_metrics` table plus an atomic `record_cache_event(route, is_hit, bytes)` upsert function (RLS: admin-only `SELECT` via `is_admin()`, no direct insert/update policy for anyone — every write goes through the function, which is `SECURITY DEFINER` with `search_path` pinned to `public, pg_temp`). The dashboard shows a reduction-rate banner, a baseline-vs-actual-vs-saved comparison, a per-route hit/miss/bandwidth table, and a Today / Last 7 Days / Last 30 Days filter.
- Wired hit/miss telemetry into `lib/cache.ts`'s `createTrackedCache()` (a drop-in replacement for `unstable_cache`, now used at all 5 public data-fetch call sites: homepage, layout chrome, notable works, post, phase). Hit vs. miss is detected via a monotonic per-route counter stamped into the cached value itself, not a shared mutable flag — the latter has a real race under concurrent requests to the same route; the counter approach doesn't, and was confirmed correct by starting a production server and checking the recorded rows directly against known request counts.
- Updated the existing Claude Code `Stop` hook (`.claude/settings.local.json`, local-only/gitignored) so its Discord ping is strictly `"Hey! Claude needs your attention!"` — no terminal output, diffs, or logs attached.
- Added environment-based build-source detection (`RENDER` / `CI` / `GITHUB_ACTIONS`) to both Discord notification paths — `scripts/notify-discord.js` (local `npm run deploy:push`) and `.github/workflows/discord-notify.yml` (CI) — each now labels its embed "Remote (Repo / Render)" or "Local (Development Environment)".

### Files Edited

- `supabase/migrations/20260925000000_cache_metrics.sql` (new)
- `types/database.types.ts`
- `types/domain.ts`
- `lib/cache.ts`
- `app/(site)/layout.tsx`
- `app/(site)/page.tsx`
- `app/(site)/notable-works/page.tsx`
- `app/(site)/posts/[id]/page.tsx`
- `app/(site)/phases/[id]/page.tsx`
- `app/admin/(protected)/egress/page.tsx` (new)
- `components/admin/AdminSidebar.tsx`
- `scripts/notify-discord.js`
- `.github/workflows/discord-notify.yml`
- `CHANGELOG.txt`
- `CHANGELOG.md`

## [v1.7.1] - 2026-09-13

### Summary of What Changed

- Fixed a CI build break introduced by v1.7.0: GitHub Actions' `npm run build` step (`.github/workflows/discord-notify.yml`) has no `NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_ANON_KEY`, and once `app/(site)/layout.tsx` switched to the cookie-free public Supabase client, Next's build-time static-eligibility probe had no `cookies()` call left to trip its "bail to dynamic" signal — so it fully executed `getSiteChrome()` while probing `/complaints`, hit the missing env var, and failed the build outright (`Error: supabaseUrl is required.`). This passed locally only because `.env.local` happens to supply that value, masking the same latent bug.
- Fixed by adding `export const dynamic = "force-dynamic"` to `app/(site)/layout.tsx`, so Next skips that static probe for every page under `(site)` — matching reality, since the CSP nonce already prevents any of them from being served static — instead of relying on each page to accidentally trip a Dynamic API early enough. `app/(site)/page.tsx` keeps its own `force-dynamic` too, now as a belt-and-suspenders guard.
- Verified by building with `.env.local` removed entirely (true CI conditions): build failed before this fix with the exact CI error, and passed cleanly after it, with `/complaints` and every other `(site)` route still correctly `ƒ (Dynamic)`.

### Files Edited

- `app/(site)/layout.tsx`
- `app/(site)/page.tsx`
- `CHANGELOG.txt`
- `CHANGELOG.md`

## [v1.7.0] - 2026-09-13

### Summary of What Changed

- Added an egress-reduction caching layer for public pages: `app/(site)/layout.tsx`, `page.tsx`, `notable-works/page.tsx`, `posts/[id]`, and `phases/[id]` now read through a new cookie-free public Supabase client (`utils/supabase/public.ts`), wrapped in `unstable_cache(..., { revalidate: 60, tags: ['public-content'] })` — verified with an instrumented run: 5 back-to-back homepage requests produced only 1 actual database query.
- Added `revalidatePublicPages()` (`lib/cache.ts`) for instant on-demand cache flush, and wired it into every admin mutation that previously called `revalidatePath("/")` (arrangement, features, phases, posts, and every Settings sub-area — footer, header, nav) — roughly 20 call sites, so a dashboard save no longer waits out the 60-second window.
- Bumped all Supabase Storage upload `cacheControl` values from 1 hour to 30 days (`2592000`) across feature media, organization logos, hero/avatar, post thumbnails, and phase photos, so a visitor's browser never re-fetches an already-downloaded image.
- Added `images.minimumCacheTTL: 86400` to `next.config.ts` (currently inert — the site renders every image via a plain `<img>`, not `next/image`, so this only matters if that changes later).
- **Correctness note:** the task's literal `export const revalidate = 60` snippet was a no-op here — this site's `proxy.ts` issues a fresh per-request CSP nonce on every route, which Next.js's own docs say requires dynamic rendering site-wide (confirmed by building with that export set and seeing the route stay `ƒ (Dynamic)`, not become ISR'd). Caching therefore happens one level down, at the data-fetch layer, not the route layer. One page (`app/(site)/page.tsx`) briefly became static/ISR *by accident* once its data-fetch stopped needing a Dynamic API (cookies) — caught by curling a built+started production server twice and finding the cached HTML's embedded script nonce no longer matched the live CSP header (would have blocked all scripts in a real browser). Fixed with an explicit, documented `export const dynamic = "force-dynamic"` on that page. The admin dashboard was already effectively uncached by construction (its Supabase client always reads cookies first) and remains untouched.

### Files Edited

- `lib/cache.ts` (new)
- `utils/supabase/public.ts` (new)
- `app/(site)/layout.tsx`
- `app/(site)/page.tsx`
- `app/(site)/notable-works/page.tsx`
- `app/(site)/posts/[id]/page.tsx`
- `app/(site)/phases/[id]/page.tsx`
- `app/admin/(protected)/arrangement/actions.ts`
- `app/admin/(protected)/features/actions.ts`
- `app/admin/(protected)/phases/actions.ts`
- `app/admin/(protected)/phases/PhasePhotosManager.tsx`
- `app/admin/(protected)/posts/actions.ts`
- `app/admin/(protected)/posts/PostThumbnailUploader.tsx`
- `app/admin/(protected)/settings/actions.ts`
- `app/admin/(protected)/settings/footer-actions.ts`
- `app/admin/(protected)/settings/header-actions.ts`
- `app/admin/(protected)/settings/nav-links-actions.ts`
- `app/admin/(protected)/settings/OrganizationsManager.tsx`
- `app/admin/(protected)/settings/SiteImageUploader.tsx`
- `components/admin/MediaManager.tsx`
- `next.config.ts`
- `CHANGELOG.txt`
- `CHANGELOG.md`

## [v1.6.0] - 2026-09-13

### Summary of What Changed

- Converted all site timers (`features.slideshow_interval`, `posts.slideshow_interval`, `phases.slideshow_interval`) from integer to `numeric(4,2)`, and every timer input (Image Galleries, Notable Works, Phases) to `step="0.1"`, so decimal intervals like `2.5` seconds are supported end to end.
- Added a dedicated `is_published` toggle for Phases, matching the Image Gallery feature toggle — Phases now default to draft on creation, everywhere that toggle appears (its own form, the unified Features/Phases list, and the Arrangement page).
- Stripped the generic category eyebrow labels ("Image Gallery" above an Image Gallery section, "Notable Works" above the posts feed and its full listing page) that duplicated what the section type already was.
- Restored a short `summary` vs. long-form `full_content` split for Phases: the homepage shows only the concise summary plus a "Read More" link; the period now renders directly beneath the title in the title's exact typography instead of as a small eyebrow above it.
- Implemented conditional Phase media rendering (`components/phases/PhaseGallery.tsx`): an auto-advancing slideshow when `slideshow_interval > 0`, otherwise a static grid capped to the new configurable `max_display_images` (default 4).
- Added a Phase "Read More" page (`/phases/[id]`) with the full narrative and the complete, uncapped photo gallery — each photo alongside its caption and a new optional per-photo "fact/detail" field.

### Files Edited

- `supabase/migrations/20260924000000_phases_and_timer_enhancements.sql`
- `types/database.types.ts`
- `types/domain.ts`
- `app/(site)/page.tsx`
- `app/(site)/notable-works/page.tsx`
- `app/(site)/phases/[id]/page.tsx`
- `components/phases/PhaseEntry.tsx`
- `components/phases/PhaseGallery.tsx`
- `components/phases/PhaseSlideshow.tsx`
- `components/phases/PhaseFullGallery.tsx`
- `components/features/FeatureSection.tsx`
- `components/posts/PostsFeed.tsx`
- `app/admin/(protected)/phases/actions.ts`
- `app/admin/(protected)/phases/PhaseForm.tsx`
- `app/admin/(protected)/phases/PhasePhotosManager.tsx`
- `app/admin/(protected)/features/FeatureForm.tsx`
- `app/admin/(protected)/features/SectionList.tsx`
- `app/admin/(protected)/posts/PostForm.tsx`
- `app/admin/(protected)/arrangement/ArrangementManager.tsx`
- `lib/homepage-layout.ts`
- `CHANGELOG.txt`
- `CHANGELOG.md`

## [v1.0.0] - 2026-09-13

### Summary of What Changed

- Added a dedicated `/admin/arrangement` page for reordering homepage sections, replacing the old Settings -> Homepage Sections tab.
- Enforced layout boundaries in the admin UI: Header and Hero are shown as locked cards fixed at the top, Footer as a locked card fixed at the bottom (these were already structurally fixed on the public site by `app/(site)/layout.tsx` and `app/(site)/page.tsx` — this makes that boundary visible and explicit in the dashboard too).
- Kept "Posts / Notable Works", Organizations, and every modular Feature/Phase section dynamically reorderable between the locked Header/Hero and Footer.
- Added drag-and-drop handles plus Move Up / Move Down directional buttons (disabled at the top/bottom of the movable zone) and a visibility (eye) toggle per section.
- Added an "Arrangement" item (with a rows/reorder icon) to the admin sidebar navigation.
- Wired an audit log entry (`UPDATE_ARRANGEMENT` / "Reordered homepage sections") whenever the layout order is saved.

### Note on database changes

No new migration was required. The ordering/visibility data model this page needs (`site_settings.homepage_layout`, `show_organizations_section`, `show_posts_feed_section`, and each feature's `is_published`) already existed from prior migrations (see `20260913000000_homepage_layout.sql` and `20260923000000_unify_features_phases_slideshow.sql`). `npx supabase db push --linked` was run and confirmed the remote database is already up to date, and `npm run update-types` produced no diff in `types/database.types.ts`.

### Files Edited

- `app/admin/(protected)/arrangement/page.tsx`
- `app/admin/(protected)/arrangement/ArrangementManager.tsx`
- `app/admin/(protected)/arrangement/actions.ts`
- `app/admin/(protected)/settings/page.tsx`
- `app/admin/(protected)/settings/actions.ts`
- `app/admin/(protected)/settings/HomepageLayoutManager.tsx` (removed, superseded by the Arrangement page)
- `app/admin/(protected)/features/actions.ts`
- `components/admin/AdminSidebar.tsx`
- `CHANGELOG.txt`
- `CHANGELOG.md`

## [v0.7.0] - 2026-09-13

### Summary of What Changed

- Added Phases as a first-class content type (own admin CRUD, public showcase section, photo manager), then streamlined it under the existing Features model as a distinct Section Type rather than a parallel system — cutting the duplicate list/detail/reorder code the two had accumulated.
- Refactored Notable Works: dedicated `/notable-works` archive page, post pinning, and a reworked image carousel/slideshow.
- Added admin presence indicators (who else is currently in the dashboard) and a 24-hour rolling activity log (`dashboard_activity_logs`).
- Security audit: fixed an RLS infinite-recursion bug and reviewed every admin-auth policy end to end; synced `types/database.types.ts` to match. Added dedicated `error.tsx`/`global-error.tsx` boundaries for both the public site and the admin dashboard so an unhandled error no longer surfaces Next's generic error screen.
- Made the admin dashboard sidebar responsive: a slide-in mobile drawer (`components/admin/AdminSidebar.tsx`, `MobileSidebarContext.tsx`) replacing a desktop-only fixed sidebar that previously had no mobile treatment at all.

### Security

- Resolved an RLS policy recursion on the admin/auth tables and audited every admin-auth policy for correctness (`supabase/migrations/20260921000000_audit_and_fix_rls.sql`).

### Files Changed

- `app/(site)/error.tsx` (new), `app/global-error.tsx` (new)
- `app/(site)/notable-works/page.tsx` (new), `app/(site)/page.tsx`, `app/(site)/posts/[id]/page.tsx`
- `app/admin/(protected)/error.tsx` (new)
- `app/admin/(protected)/layout.tsx`, `app/admin/(protected)/page.tsx`
- `app/admin/(protected)/logs/page.tsx` (new)
- `app/admin/(protected)/features/*` (`SectionList.tsx` new, `FeatureList.tsx` removed, `GalleryIntervalControl.tsx` removed)
- `app/admin/(protected)/phases/*` (added, then partly folded into Features)
- `app/admin/(protected)/posts/PostForm.tsx`, `PostList.tsx`, `actions.ts`
- `app/admin/(protected)/settings/HomepageLayoutManager.tsx`, `NotableWorksLimitControl.tsx` (new), `actions.ts`, `page.tsx`, `user-actions.ts`
- `app/api/admin/heartbeat/route.ts`
- `components/admin/AdminPresence.tsx` (new), `AdminSidebar.tsx` (new), `MobileSidebarContext.tsx` (new), `SidebarToggleButton.tsx` (new)
- `components/phases/*`, `components/posts/PostEmbed.tsx`, `PostImageCarousel.tsx`, `PostsFeed.tsx`
- `lib/activity-log.ts` (new), `lib/embed.ts`, `lib/homepage-layout.ts`, `lib/relative-time.ts` (new)
- `utils/supabase/middleware.ts`
- `supabase/migrations/20260921000000_audit_and_fix_rls.sql` (new), `20260922000000_phases_streamline_schema.sql` (new), `20260922010000_dashboard_activity_logs.sql` (new)
- `types/database.types.ts`

## [v0.6.0] - 2026-09-12

### Summary of What Changed

- Enforced mandatory two-step OTP login (email/SMS code required, not just password) and added a `MODERATOR` role tier.
- Added a feature flag to bypass OTP (for local development), then streamlined the role model and swept the whole codebase for consistency ("complete codebase audit").
- Added self-service password change and an admin-override reset for other users' passwords.
- Restyled organization cards — removed borders/truncation in favor of circular logos and natural text wrapping — and wired the existing header branding settings into the admin sidebar and the login/verify-OTP screens.
- Fixed a Server Action redirect race on login, a profile-upsert bug, and a broken new-user database trigger (`handle_new_user`).

### Fixed

- Broken `handle_new_user` Postgres trigger and a login Server Action redirect race condition that could leave a session in an inconsistent state.

### Files Changed

- `app/admin/(protected)/layout.tsx`, `app/admin/(protected)/settings/UsersManager.tsx`, `user-actions.ts`, `page.tsx`
- `app/admin/login/LoginForm.tsx` (new), `actions.ts`, `page.tsx`
- `app/admin/verify-otp/VerifyOtpForm.tsx` (new), `page.tsx` (new)
- `components/admin/AdminResetPasswordModal.tsx` (new), `ChangePasswordModal.tsx` (new), `PasswordInput.tsx` (new), `MyContactInfoCard.tsx`
- `components/OrganizationLogos.tsx`, `app/globals.css`
- `lib/admin-guard.ts`, `lib/otp-login.ts`, `lib/otp-session.ts`
- `proxy.ts`
- `supabase/migrations/20260915000000_moderator_role.sql` (new), `20260915010000_fix_is_admin_default.sql` (new), `20260918000000_fix_handle_new_user_trigger.sql` (new)
- `types/database.types.ts`

## [v0.5.0] - 2026-09-12

### Summary of What Changed

- Added a homepage layout builder (`HomepageLayoutManager.tsx`) for reordering/showing-hiding homepage sections — precursor to the later dedicated `/admin/arrangement` page (see v1.0.0).
- Reworked the post detail page layout: the embed now sits beside the post text in two columns on desktop (stacked on mobile), with uploaded images/video moved out of that column to render only in the dedicated Media section below, still using the post's own slideshow interval for multi-image carousels.
- Added dual-channel (email/SMS) login OTP, a 15-minute inactivity session timer, and user/role management (`UsersManager.tsx`).
- Added editable office contact info (email/phone) and fixed the single-admin migration.
- Fixed a media-rendering crash and added an unsaved-changes guard (`lib/useUnsavedChangesWarning.ts`) across admin forms.
- Updated complaint page copy and added video thumbnail previews to complaint attachments.

### Fixed

- A media-rendering crash on the public post page; a bug in the single-admin migration.

### Files Changed

- `app/(site)/page.tsx`, `app/(site)/posts/[id]/page.tsx`, `app/(site)/complaints/page.tsx`
- `app/admin/(protected)/layout.tsx`, `app/admin/(protected)/page.tsx`
- `app/admin/(protected)/settings/HomepageLayoutManager.tsx` (new), `UsersManager.tsx` (new), `user-actions.ts` (new), `actions.ts`, `page.tsx`
- `app/api/admin/heartbeat/route.ts` (new)
- `components/admin/ContactInfoModal.tsx` (new), `MyContactInfoCard.tsx` (new), `SessionTimer.tsx` (new), `SignOutButton.tsx`
- `components/complaints/ComplaintForm.tsx`
- `lib/admin-guard.ts` (new), `lib/notify/email.ts` (new), `lib/notify/sms.ts` (new), `lib/otp.ts` (new), `lib/otp-login.ts` (new), `lib/otp-session.ts` (new), `lib/homepage-layout.ts` (new), `lib/useUnsavedChangesWarning.ts` (new)
- `proxy.ts`
- `supabase/migrations/20260914000000_otp_and_user_roles.sql` (new)

## [v0.4.0] - 2026-09-12

### Summary of What Changed

- Added per-header-action colors, a side-by-side post detail layout, and per-post carousel speed control; fixed a header-action save error and added dashboard nav management.
- Added Discord push notifications via a GitHub Actions workflow, plus a local `notify-discord.js` script for dev-machine pushes.
- Fixed the dashboard crash's root cause and unified header/nav settings, hero badge, and organization-wrap controls.
- Added an expandable Read More/Less bio component.
- Removed dark mode entirely, redesigned the mobile header, added post thumbnails, and split the post media layout out into its own section with dedicated tab settings.

### Files Changed

- `app/(site)/page.tsx`, `app/(site)/posts/[id]/page.tsx`, `app/(site)/complaints/page.tsx`, `app/(site)/layout.tsx`, `app/layout.tsx`
- `app/admin/(protected)/posts/PostForm.tsx`, `PostThumbnailUploader.tsx` (new), `[id]/page.tsx`, `actions.ts`, `new/page.tsx`
- `app/admin/(protected)/settings/HeaderActionsManager.tsx`, `NavLinksManager.tsx` (new), `nav-links-actions.ts` (new), `LandingForm.tsx`, `CtaButtonsManager.tsx`, `FooterBlocksManager.tsx`, `HeaderNavigationManager.tsx` (new), `OrganizationsManager.tsx`, `SocialLinksManager.tsx`, `SettingsTabs.tsx` (new), `actions.ts`, `page.tsx`
- `.github/workflows/discord-notify.yml` (new), `scripts/notify-discord.js` (new)
- `components/DesktopHero.tsx` (new), `ExpandableBio.tsx` (new), `MediaPlayer.tsx`, `OrganizationLogos.tsx`, `complaints/ComplaintForm.tsx`, `features/FeatureSection.tsx`, `posts/PostEmbed.tsx`, `PostsFeed.tsx`
- `header-actions.ts`
- `supabase/migrations/20260912000000_header_action_colors_and_post_interval.sql` (new), `20260912010000_nav_links_and_action_visibility.sql` (new), `20260912020000_hero_badge_and_org_wrap_settings.sql` (new)

## [v0.3.0] - 2026-09-11

### Summary of What Changed

- Added a header builder (custom header actions/buttons), post embeds and image carousels, a dynamic contact email, and complaint reference numbers.
- Added a full-color organization hover showcase and an optional complaint phone number field.
- Scoped the Next.js dev-mode indicator to admin routes only, and made the organizations display a static grid.
- Added root-relative section anchors with cross-page smooth scrolling (`components/site/AnchorAwareLink.tsx`).

### Files Changed

- `app/(site)/complaints/page.tsx`, `app/(site)/layout.tsx`, `app/(site)/page.tsx`, `app/(site)/posts/[id]/page.tsx`
- `app/admin/(protected)/complaints/ComplaintDetailModal.tsx`, `ComplaintList.tsx`
- `app/admin/(protected)/features/GalleryIntervalControl.tsx` (new), `[id]/page.tsx`, `actions.ts`
- `app/admin/(protected)/layout.tsx`
- `app/admin/(protected)/posts/PostForm.tsx`
- `app/admin/(protected)/settings/BrandingTextForm.tsx`, `HeaderActionsManager.tsx` (new), `header-actions.ts` (new), `OrganizationsManager.tsx`, `actions.ts`, `page.tsx`
- `components/OrganizationLogos.tsx`, `PublicLifeGallery.tsx`, `complaints/ComplaintForm.tsx`, `features/FeatureSection.tsx`, `posts/PostEmbed.tsx` (new), `PostImageCarousel.tsx` (new), `site/AnchorAwareLink.tsx` (new), `SiteFooter.tsx`, `SiteHeader.tsx`
- `app/globals.css`
- `lib/embed.ts` (new), `lib/reference.ts` (new)
- `proxy.ts`
- `supabase/migrations/20260911230000_header_actions_and_gallery_interval.sql` (new), `20260911240000_org_designation_and_optional_phone.sql` (new)

## [v0.2.0] - 2026-09-11

### Summary of What Changed

- Added a Render Blueprint (`render.yaml`) with standalone Next.js output for deployment, then fixed the build (devDependencies weren't installed), then removed `render.yaml` entirely in favor of configuring the build directly in Render's dashboard.

### Files Changed

- `next.config.ts`
- `render.yaml` (added, then removed)

## [v0.1.0] - 2026-09-11

### Summary of What Changed

- Replaced the hand-authored static HTML/CSS site with the current dynamic Next.js application: the public site (homepage, post pages, complaint form), the full admin dashboard (auth, Features, Posts, Complaints), and the initial Supabase schema/RLS/storage setup. ~106 files added in one commit (`0f06030`) — this is the actual starting point of the application this changelog documents; see that commit directly for the complete file list.
- Added a citizen complaint retention policy: `purgeExpiredComplaints()` (`lib/complaints-cleanup.ts`) permanently deletes any complaint past its `expires_at` timestamp — row, media rows, and the underlying storage files, with no "expired" state left to view. Runs both inline on every admin dashboard load and via an unauthenticated cron endpoint (`app/api/cron/purge-complaints/route.ts`, optionally gated behind `CRON_SECRET`) for true background deletion independent of an admin ever opening the dashboard.
- Added `.env.example`, `.gitignore`, and this project's `AGENTS.md`/`CLAUDE.md` convention (read `node_modules/next/dist/docs/` before writing code, since this is a pinned Next.js version with training-data-diverging APIs).

### Files Changed

- Full application scaffold — see commit `0f06030` for the complete ~106-file list. Notable additions: `app/(site)/*`, `app/admin/*`, `utils/supabase/{admin,client,middleware,server}.ts`, `supabase/migrations/20260911170000_complaints.sql`, `supabase/migrations/20260911220000_complaint_status.sql`.

---

Everything before v0.1.0 (2026-09-10 to 2026-09-11, commits `c37fdd3`–`0f0de8b`) was a hand-authored static HTML/CSS site predating this application — asset uploads, image renames, and a GitHub Pages deploy workflow, not itemized here. See `git log` for that era if needed.
