# Email system: setup and operations

How the site's email works, what has to be configured before it does, and how to test and troubleshoot it. Written 2026-10-17 alongside the code; updated 2026-10-18 for the six Emails sections and all-administrator access, 2026-12-21 for Brevo, 2026-12-21 again when Brevo became the only email provider, 2026-12-22 after the first live send (Brevo's IP blocking), and 2026-12-24 after the login-code lockout (see "If login codes don't arrive"). Secrets are never written here, only their names.

## Email provider: Brevo (the only one)

Every email the site sends and receives goes through **Brevo**. There is no second provider and no fallback (`lib/email/transport.ts`). While `BREVO_API_KEY` or `BREVO_FROM_EMAIL` is unset, nothing is sent: queued email is recorded as "not sent" with the reason, and the admin login code fails closed in production.

| Email | How it goes through Brevo |
|---|---|
| Citizen receipt, office notification, reminders | Through the outbox |
| New Message, Reply, test email | Through the outbox |
| Admin login code (2FA) | Sent directly (never queued: a code is valid for 10 minutes) |
| Delivery reports | Brevo's transactional webhook at `/api/webhooks/brevo` |
| Received mail (Inbox) | Brevo's inbound parsing at `/api/webhooks/brevo/inbound`, once `BREVO_INBOUND_ENABLED=true` and the receiving subdomain's MX records exist (see "Receiving through Brevo"). **Off until then.** |

**Duplicate safety.** Brevo documents no idempotency key for sending (checked 21 December 2026), so the outbox never re-sends a message whose outcome is unknown:
- A 429 (rate limit) or a connection that never opened is retried automatically, because Brevo definitely didn't take the message.
- A timeout, a dropped connection or a 5xx marks the message **failed**, with "Outcome unknown: Brevo may have accepted it". So does a send interrupted mid-way, and so does a message the previous email provider had already tried before the switch.
- An administrator checks Brevo's transactional logs and presses **Retry** only if it wasn't sent.

The result: a receipt is never sent twice because of a timeout; at worst it waits for a person to decide.

**Admin login code.** If Brevo refuses it or can't be reached, login fails closed; the second step is never skipped. In production the code is never written to the logs. Errors are logged with Brevo's error type only (e.g. "Brevo unauthorized"), the address masked and the code removed. While 2FA is on, login needs Brevo or a recovery code (below), so unsetting `BREVO_API_KEY` in production also stops codes being sent. 2FA is the owner's manual switch (`lib/feature-flags.ts`): on only with `ENABLE_ADMIN_2FA=true` on Render, applied with Save and deploy; unset, the password alone signs in. Each code goes to the person signing in, their own profile email, else the address they sign in with (`lib/otp-login.ts`; until v1.26.0 every code went to the owner). It is sent as "Dipak Chatterjee" from the `BREVO_FROM_EMAIL` address (`Dipak Chatterjee <mail@janatardipak.com>`, a verified Brevo sender), even if that variable has no name part. (`DISABLE_ADMIN_2FA`, from v1.25.1, is no longer read.)

Since v1.31.0 (after the 24 Dec 2026 lockout):
- A code is valid for **10 minutes** (the most NIST SP 800-63B allows for an emailed code), and the email says the time it expires.
- **One valid code at a time, re-sent rather than replaced.** "Send the code again" (30 seconds apart) repeats the same code while it has at least 3 minutes left, so whichever email arrives first works and a late email is never "incorrect". With less time left, a new code replaces it. The live code is kept encrypted (AES-256-GCM, key derived from `APP_ENCRYPTION_KEY`) only so it can be re-sent; only its hash is checked.
- **A blip is tried once more** within the same sign-in (no answer within 8 seconds, a 5xx, an answer from Brevo's edge rather than its API, a rate limit). A definite refusal from Brevo's API (key, IP, credits, sender) is not.
- **A code Brevo refused is deleted at once.** Before, it stayed and started the 30-second cooldown, so a quick second sign-in landed on "a code was sent" when none had been.
- **The reason is shown.** Failures are returned, not thrown (Next.js hides a thrown error's message in production), and after the password step the admin always lands on the code page. It shows where the code went (masked) and until when, or why it couldn't be sent, in plain words. It also offers "Send the code again" and the recovery code.
- **Every send is recorded** in `admin_login_events` (code accepted by Brevo, with its message id; not sent, with the reason; codes entered right or wrong; recovery codes issued, used or refused), shown in **Emails → Settings → Sign-in codes (2FA)**, and logged as `[otp] …` on Render.

### If login codes don't arrive

1. **Read the code page.** If it says the code wasn't sent, it names the reason: Brevo not responding (check https://status.brevo.com and try again in a few minutes), this server's IP not authorised in Brevo, the key refused, the account (credits or activation), or the sender. If it says a code was sent, Brevo accepted it: wait a minute, check spam, and use "Send the code again" (it repeats the same code).
2. **Evidence, without the code page:** Render logs (`[otp] email send failed: …` or `[otp] login code accepted by Brevo …`); Emails → Settings → Sign-in codes once you're in; Brevo → Transactional → Logs, searching by the admin's address or the recorded message id (accepted but not delivered shows there as deferred, bounced or blocked).
3. **To sign in while codes can't be delivered, use a recovery code. Don't switch 2FA off.** From the repository folder on a computer with the Supabase CLI logged in and linked to the live project, the owner runs:

   ```sh
   npm run admin:recovery-code -- --email <the admin's sign-in address>
   ```

   It prints a one-time code, `XXXXX-XXXXX-XXXXX-XXXXX`, valid 30 minutes (`--minutes 5` to `1440`), in that terminal only. Without the CLI, add `--sql`: it prints SQL to run in the Supabase dashboard's SQL editor (it must return one row), then the code. Give it to the admin by phone or in person. On the sign-in page, the admin enters their password, then "Can't get the email? Use a recovery code".
   - **What still protects the account:** the password. The code itself is 100 random bits. It is single use, works for one admin account, and expires. It can only be created with write access to the production database, through the owner's Supabase account, and is stored only as a SHA-256 hash. Nothing secret is in the repository.
   - **Audit:** a database trigger records each code issued and used, in the same transaction, and wrong codes are recorded too. Five wrong codes in 15 minutes lock recovery for that account for a while. The admin is emailed a notice when one is used (best effort, since Brevo may be the problem). All of it shows in Emails → Settings → Sign-in codes.
   - **Needs** migration `supabase/migrations/20261224000000_admin_login_resilience.sql` (applied live 2026-12-24). Without it, sign-in keeps every other fix above, but codes aren't re-sent as the same code, nothing is recorded, and the recovery form says recovery codes aren't switched on yet.

**Messages from before the switch.** Queued messages that were never tried go out through Brevo. Messages the previous email provider already tried are not re-sent automatically, because it may have delivered them; they show as failed with that explanation. Messages it accepted keep their last status (delivery reports from it are no longer received), and the dashboard describes them as "Accepted by the previous email provider", never by its name.

### Setting up Brevo (owner; needs Brevo access)

1. **Domain.** Authenticate `janatardipak.com` in Brevo (senders and domains), and add the sender address used in `BREVO_FROM_EMAIL` as a Brevo sender. Brevo shows DKIM/DMARC records to add at Hostinger; that is a DNS change, not done here.
2. **API key.** Create a key in Brevo (SMTP & API → API keys). Set `BREVO_API_KEY` and `BREVO_FROM_EMAIL` (e.g. `Dipak Chatterjee <mail@janatardipak.com>`) on Render. Never paste the key into chat, the repo or the admin UI. On Render, save with **Save and deploy** (or deploy afterwards): a value saved with "Save only" doesn't reach the running site.
   - **Authorized IPs.** If Brevo's "Block unknown IP addresses" is on, every call from an address not on its list is refused: the Outbox shows *Brevo unauthorized: We have detected you are using an unrecognised IP address …*, and login codes fail the same way. Render sends from shared address ranges per region, and the server's address can change within them. So authorize the ranges, not one address: in Render, open the service → **Connect** → **Outbound** and copy every range; in Brevo, click your name → **Security** → **Authorized IPs** and paste them, one per line (ranges written like `203.0.113.0/24` are accepted). Then press **Retry** on the refused messages. Render last changed these ranges in late 2025, announced about a month ahead. The alternative, turning off blocking for API keys, leaves the key as the only protection.
3. **Delivery reports.** Generate a token (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`), set it on Render as `BREVO_WEBHOOK_TOKEN`, and create the webhook with Brevo's API. Run this from your own terminal with the key and token in environment variables, so neither is typed into a file:

   ```sh
   curl -X POST https://api.brevo.com/v3/webhooks \
     -H "api-key: $BREVO_API_KEY" -H "content-type: application/json" \
     -d '{"type":"transactional","url":"https://janatardipak.com/api/webhooks/brevo",
          "description":"Site delivery reports",
          "events":["request","delivered","deferred","softBounce","hardBounce","invalid","blocked","spam"],
          "headers":[{"key":"X-Webhook-Token","value":"'"$BREVO_WEBHOOK_TOKEN"'"}]}'
   ```

   Leave `batched` off. The route also accepts the token as `Authorization: Bearer <token>` (Brevo's `auth` option), but Brevo doesn't document which `auth` types it supports, so the custom header above is the documented route. Brevo signs nothing (no HMAC, no timestamp): the token is the only proof a request came from Brevo. A replayed request can only move a status forward to one Brevo really reported. Opens, clicks and unsubscribes are ignored (don't subscribe to them).
4. **Check.** Settings → Provider status should show Brevo, the default sender and Delivery reports in green. Send a test email to yourself; it says it was sent through Brevo.

| Brevo event | Status shown |
|---|---|
| `request` | Accepted for delivery (sent) |
| `deferred`, `soft_bounce` | Delayed |
| `delivered` | Delivered |
| `hard_bounce`, `invalid_email` | Bounced |
| `blocked` | Suppressed |
| `spam` | Marked as spam |
| `error` | Failed |

A message is shown as delivered only after Brevo's `delivered` event; until then it is "Accepted for delivery".

### Receiving through Brevo (owner; needs Brevo access and a DNS change)

The Inbox receives through Brevo's inbound parsing at `/api/webhooks/brevo/inbound`. It stays off until `BREVO_INBOUND_ENABLED=true` is set on Render. Until then, received mail is acknowledged and dropped.

1. **Receiving address.** Brevo requires a receiving domain different from the sending domain, so use a subdomain such as `reply.janatardipak.com`. The office's receiving address then becomes e.g. `office@reply.janatardipak.com`. The site only keeps mail addressed to the site's domain or its subdomains.
2. **DNS (at Hostinger).** Add two MX records on that subdomain: `reply` → `inbound1.sendinblue.com` (priority 10) and `reply` → `inbound2.sendinblue.com` (priority 20). The root domain's records are untouched. Changes can take several hours to propagate.
3. **Webhook.** With `BREVO_WEBHOOK_TOKEN` already set (see above), create the inbound webhook from your own terminal:

   ```sh
   curl -X POST https://api.brevo.com/v3/webhooks \
     -H "api-key: $BREVO_API_KEY" -H "content-type: application/json" \
     -d '{"type":"inbound","events":["inboundEmailProcessed"],"domain":"reply.janatardipak.com",
          "url":"https://janatardipak.com/api/webhooks/brevo/inbound","description":"Site inbox",
          "headers":[{"key":"X-Webhook-Token","value":"'"$BREVO_WEBHOOK_TOKEN"'"}]}'
   ```

4. **Prove the token arrives, with receiving still off.** Brevo's docs list custom `headers` for webhooks in general, but don't say they are sent for inbound webhooks (checked 21 December 2026). So, with `BREVO_INBOUND_ENABLED` still unset, send a message from your own mailbox to the receiving address and search Render's logs for `[brevo-inbound]`:
   - `[brevo-inbound] token verified; receiving is off (BREVO_INBOUND_ENABLED), so nothing was stored` → the token arrives. Go on to step 5.
   - `[brevo-inbound] 401: the webhook token was missing or wrong; nothing stored` → it doesn't. Keep receiving off. Brevo's `auth` option (`"auth":{"type":"bearer","token":"…"}`) is the other documented field and the route accepts it too; try it on the webhook, and repeat this step. If neither works, the route keeps refusing everything: the only alternative is a secret in the webhook URL itself, which needs a code change and an owner decision, because URLs are more likely to end up in logs than headers.
   - Nothing at all → the MX records or the webhook aren't in place yet.

   These log lines never contain the message, an address or the token.
5. **Turn it on.** Set `BREVO_INBOUND_ENABLED=true` on Render.
6. **Optional.** In Settings, set **Reply-to address** to the receiving address, so citizens' replies come back into the Inbox instead of the office's Gmail.
7. **Test.** Send another message from your own mailbox to the receiving address; it should appear in the Inbox within a minute, and Render's log shows `[brevo-inbound] token verified; stored 1, …`.

What is kept and shown:
- **Body:** the text and HTML body arrive with the webhook, so nothing is downloaded later. HTML is sanitised and shown in a sandboxed frame.
- **Attachments:** listed by name, type and size only. Brevo's download tokens are not stored, so attachments can't be opened from the site.
- **Sender verification:** Brevo doesn't report SPF/DKIM/DMARC for inbound mail. Those messages show "Sender not verified".
- **Duplicates:** a retried delivery is stored once, by Brevo's id.
- **Retention:** received mail is deleted after 365 days.

### Cutover to Brevo only (owner; in this order)

1. **Approvals.** Mr. Dipak approves the privacy wording that names Brevo (see "Retention and privacy"). Nothing is deployed before that.
2. **Brevo first, on the version already live.** Set `BREVO_API_KEY`, `BREVO_FROM_EMAIL` and `BREVO_WEBHOOK_TOKEN` on Render and create the delivery webhook ("Setting up Brevo"). The version live since 21 December 2026 already sends through Brevo once its key is set, so this moves sending to Brevo before any code changes.
3. **Verify.** Settings shows Brevo, the sender and Delivery reports in green; a test email arrives; with 2FA on, signing out and in again delivers the login code. If the login code doesn't arrive, unset `BREVO_API_KEY` to go back to how it was, and fix Brevo first.
4. **Let the queue settle.** In Outbox and Settings → System email history, wait until nothing is queued or sending. Review any "Not sent automatically" or "Outcome unknown" row (check the matching provider's records) before pressing Retry.
5. **Deploy the Brevo-only version**, then repeat step 3.
6. **Retire the previous provider** (below), and turn on receiving whenever wanted ("Receiving through Brevo").

### Retiring the previous email provider (owner, after the Brevo-only deployment is verified)

The code reads none of the previous email provider's settings. After the Brevo-only version is deployed and verified (Settings green, a test email and a login code received):
1. Remove the previous provider's four environment variables (its API key, sender, webhook secret and inbox switch) from Render.
2. Delete its webhook in its dashboard; the site no longer has a route for it.
3. Remove its DNS records at Hostinger (its sending subdomain records and its DKIM record), once nothing else uses them.
4. Keep access to its account until every "Not sent automatically" message from before the switch has been checked in its logs, then deactivate it if wanted.

**Limits.** The site's own caps are unchanged: 50 complaint emails and 50 administrator sends a day, at most 100 together. Brevo's plan limits weren't verified here; check the account's plan covers 100 a day. A larger Brevo allowance is not a reason to raise the caps.

## What it does

| Feature | Where | Needs |
|---|---|---|
| **A. Citizen receipt.** An optional email field on `/complaints`. If filled, the citizen gets an email with the reference number, submission time and office contact. It never includes the complaint text, phone number, attachments or any link to the complaint. | `lib/email/complaint-emails.ts`, `templates.ts` | Migration, `BREVO_API_KEY`, `BREVO_FROM_EMAIL` |
| **B. Office notification.** Every new complaint emails the notification recipient its reference, time, attachment count, and a button to `/admin/complaints?complaint=<id>`. That page still requires a dashboard login; the link is not public. | same | same, plus a recipient set in Settings |
| **C. Reminders.** A summary of unresolved complaints, sent daily, weekly, monthly, every N days or every N months at a set time and timezone (default Asia/Kolkata). At most one email per scheduled occurrence. | `lib/email/schedule.ts`, `reminders.ts`, `/api/cron/email` | same, plus `CRON_SECRET` and a scheduler |
| **D. Inbound mail.** Mail sent to the receiving address appears in the dashboard inbox and can be answered. **Turned off for now** (2026-10-18: the office doesn't receive mail at the domain); the webhook acknowledges and drops received mail and the Inbox says receiving is off. | `/api/webhooks/brevo/inbound`, `lib/email/brevo-inbound.ts`, stored through `lib/email/inbound.ts` | `BREVO_INBOUND_ENABLED=true`, a receiving subdomain with Brevo's MX records, the inbound webhook, `BREVO_WEBHOOK_TOKEN` |
| **E. Dashboard.** `/admin/emails` has six sections: **Inbox**, **Drafts**, **Outbox**, **Sent**, **Trashed** and **New Message**, plus a Settings link (sender, recipient, toggles, schedule, a test email and the history of system emails) and an Appearance link (logo, colours and footer of every email; see Email appearance below). | `app/admin/(protected)/emails/`, rules in `lib/email/mailbox.ts` | Migration |

### The six sections

| Section | What it shows | Actions |
|---|---|---|
| Inbox | Received mail, not trashed. Search by sender or subject; unread filter. | Open, read safely, reply, mark unread, Move to Trashed |
| Drafts | Messages saved with **Save draft** in New Message (stored in the database, so they survive reloads, other browsers and redeploys; shared by all administrators). | Open to keep writing or send; Discard (to Trashed) |
| Outbox | An administrator's messages, replies and test emails that Brevo hasn't accepted yet: queued, sending, failed, not sent. | Retry (failed/not sent); Move to Trashed (failed only, never while queued or sending) |
| Sent | The same, once Brevo accepted them, with the latest delivery report (Accepted for delivery → Delivered / Delayed / Bounced / Marked as spam / Suppressed / Failed). | Open, Move to Trashed (doesn't recall the email) |
| Trashed | Anything moved there. Soft delete: nothing is removed. | Restore (back to the section it came from) |
| New Message | Composer: To (up to 10), Subject (200), plain-text Message (20,000). | Send, Save draft, Discard |

Citizen receipts, new-complaint notifications and reminders never appear in these sections; they're in Settings → System email history, so transactional complaint mail stays separate from manual mail.

**Access.** Every dashboard administrator (any profile, role ADMIN or USER) has full access to the whole Emails section: reading, drafting, sending, replying, retrying, trashing and Settings. Every server action checks `requireAdmin()` itself, the page layout redirects anyone without a profile to `/admin/login`, and the database's read policies use the same rule (`is_admin()` = "has a profile"). Nobody else (no session, or a session without a profile) can read or do anything. `requireOwner` is not used anywhere in the Emails section.

**Exactly-once sending.** A composition gets one id in the browser, and its row's unique `dedupe_key` (`compose:<id>`) means it can only be queued once. Brevo has no idempotency key, so an unknown outcome is never retried automatically (see Email provider above). Sending a draft is a compare-and-set from `draft` to `pending`, so a double-click, a retried request or two administrators pressing Send at once still send one email. Editing a draft checks the version you loaded (`updated_at`), so a save from an older tab is refused instead of overwriting newer text.

**Limits.** New messages and replies: 20 an hour and 50 a day, shared by all administrators, counted when a message enters the Outbox (`queued_at`), so drafts don't use the limit and old drafts can't be stockpiled past it. Test emails: 5 an hour.

**Anti-abuse on the public form.** `/complaints` accepts 5 submissions an hour per visitor (30 attachment uploads), keyed on Cloudflare's `CF-Connecting-IP` (`lib/client-ip.ts`; IPv6 by /64). A probe of production on 2026-10-18 showed a visitor can't forge that header, while the leftmost `X-Forwarded-For` entry, used before, was theirs to choose. The emails a complaint triggers are capped too, so a flood of complaints can't flood the office's inbox or use up the email quota:

| Email | Cap |
|---|---|
| Citizen receipt | 3 per address per 24 hours; 20 an hour site-wide |
| Office notification | 30 an hour |
| Receipts and notifications together | 50 per 24 hours (sized as half of a 100-a-day plan, the other half left for the 50 a day administrators can send; deliberately unchanged with Brevo) |

A capped email is recorded as "skipped" with the reason (Settings → System email history); the complaint itself is always saved and appears in Complaints. Skipped rows don't count toward any cap. The counters are in-memory per server process for the per-visitor limit (one Render instance) and in the database for the email caps.

### How sending works

Every email is first written to `email_messages` (an outbox), then sent through Brevo's REST API.

- **Receipts and notifications** are sent straight after the complaint is saved, in the background, so the citizen never waits on Brevo.
- **New messages, replies and test emails** are sent the moment you press Send.
- **Definite refusals are retried by the scheduler** after 1 min, 5 min, 30 min, 2 h and 6 h. A message is given up on after 6 attempts or 23 hours. An unknown outcome is never retried automatically; it waits for an administrator (see Email provider above).
- **Delivery reports from Brevo** (delivered, bounced and so on) update each row's status, provided the webhook is set up.

## Status

| | Status |
|---|---|
| Code for A–E | Done, Brevo only. Type-check, lint and build pass; unit tests with Brevo and Supabase mocked; the migration tested on a disposable Postgres (PGlite). |
| Live | The Brevo-only version (v1.25.0) has been live since 2026-12-22, 08:32 IST. |
| Tested against real Brevo | The first test email (2026-12-22, 08:45 IST) reached Brevo and was refused: "unrecognised IP address". Once Render's outbound ranges were in Brevo's Authorized IPs (see "Setting up Brevo", step 2), a test email at 09:16 IST was accepted, sent as `"Dipak Chatterjee" <mail@janatardipak.com>`. Before that, no email had ever been queued in production. |
| Database migration | Complete in production: a read-only check on 2026-12-22 found every column the code uses, including `queued_at`, `trashed_at` and `trashed_by`. |
| Render environment variables | `BREVO_API_KEY` and `BREVO_FROM_EMAIL` are set (the test email reached Brevo). `BREVO_WEBHOOK_TOKEN` and `CRON_SECRET` are set (both routes answer 401, checked 2026-12-22). The previous email provider's variables can be removed. Checklist: `.env.example`. |
| Brevo | Delivery webhook: not confirmed. Receiving: no subdomain or MX records yet; `BREVO_INBOUND_ENABLED` unset. |
| Settings | No notification recipient saved (checked 2026-12-22), so new-complaint notifications are skipped until one is set in Settings. |
| Scheduler | **Not set up**: `email_settings.scheduler_last_run_at` is empty (never run, checked 2026-12-22). Needs a choice of option (Step 5). |

Without the migration, the site keeps working as before:
- complaints save without the email address;
- no email is queued;
- `/admin/emails` shows a "run the migration" notice.

Deploying the code first is therefore safe, but applying the migration first is cleaner.

## Step 1: database migration (needs approval)

File: `supabase/migrations/20261017000000_email_system.sql` (one file covers everything, including drafts and Trashed). Run it in the Supabase SQL editor. It is additive and idempotent: it only creates tables and columns that don't already exist, and drops or rewrites no data. Its last section replaces only the `email_messages_status` check (to allow `draft`) and is there so the file can be re-run safely. Checked 2026-10-18: none of these tables existed in production yet. Brevo needed no further migration.

- `complaints.contact_email` (text, nullable): the optional citizen email (already present live).
- `email_settings`: one row (`id = 'default'`) holding the sender, recipient, toggles, reminder schedule and the scheduler heartbeat. Defaults: confirmations on, notifications on, reminders **off**.
- `email_messages`: the outbox, the delivery log and the Drafts/Outbox/Sent sections. Its unique `dedupe_key` prevents duplicate receipts, notifications, reminders and sends; `status` includes `draft`; `queued_at` (when it entered the outbox, null for drafts) drives the sending limits; `trashed_at`/`trashed_by` are the soft delete behind Trashed.
- `email_inbound`: received mail, with `trashed_at`/`trashed_by`.
- RLS: users accepted by the existing `is_admin()` function (any dashboard profile) can read the three new tables, the same rule as `complaints`. There are no write policies; all writes go through the server's service-role client after `requireAdmin()`.
- Tested 2026-10-18 on a disposable Postgres (PGlite): fresh apply, re-apply, apply over the 10-17 version of the file, constraints, cascades, and RLS for ADMIN/USER profiles, a profile-less user and anon (14/14).

Before running it, check that the live `complaints` table looks like the repo's (`types/database.types.ts` is hand-maintained, so it may not match). After it runs, regenerating types should produce the same shapes that were added by hand.

## Step 2: environment variables (Render dashboard → Environment)

`.env.example` has the full checklist for every setting, with where each value comes from and how to check it. On Render, save with **Save and deploy** (or deploy afterwards): the running site only sees values that existed when it started.

| Name | Purpose |
|---|---|
| `BREVO_API_KEY` | Sends all mail, including the admin login code. Unset → nothing is sent, and in production administrators can't receive login codes. |
| `BREVO_FROM_EMAIL` | **Required.** The default sender, e.g. `Dipak Chatterjee <mail@janatardipak.com>`; it must be a sender verified in Brevo. It also defines "our domain": Settings only accepts sender addresses on it, and received mail is only kept when addressed to it or its subdomains. Unset → nothing is sent. |
| `BREVO_WEBHOOK_TOKEN` | Shared secret for `/api/webhooks/brevo` and `/api/webhooks/brevo/inbound` (Brevo sends it as `X-Webhook-Token`, or as a bearer token). At least 32 characters; unset or shorter → both routes return 404. |
| `BREVO_INBOUND_ENABLED` | `true` turns receiving on (the Inbox). Leave **unset** until the receiving subdomain's MX records and the inbound webhook exist and the token check in "Receiving through Brevo" has passed; unset, received mail is acknowledged and dropped. |
| `CRON_SECRET` | The bearer token the scheduler sends to `/api/cron/email` (and the existing `/api/cron/purge-complaints`). Unset → both routes return 404. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. |

None of these go in the database, the repo or the admin UI. Settings only shows whether each one is set. The site URL used in email links is fixed in `lib/site-url.ts` (`https://janatardipak.com`).

## Step 3: Brevo configuration

See "Setting up Brevo" and "Receiving through Brevo" above. Brevo's plan limits weren't checked here: make sure the account's plan covers about 100 emails a day. If Brevo answers 429, messages wait and are retried on the schedule above (within 23 hours).

## Step 4: DNS records (at Hostinger, not applied)

The domain's nameservers are Hostinger's (`dns-parking.com`). A lookup on 2026-10-17 found **no MX records** on the root domain.

| Record | Name | Value | When |
|---|---|---|---|
| Brevo domain authentication | as Brevo shows | as Brevo shows (DKIM, and its own verification record) | Before sending through Brevo |
| MX | `reply` | `inbound1.sendinblue.com`, priority 10 | Only for the inbox (Feature D) |
| MX | `reply` | `inbound2.sendinblue.com`, priority 20 | Only for the inbox (Feature D) |
| TXT (optional) | `_dmarc` | e.g. `v=DMARC1; p=none; rua=mailto:<an address you read>` | Recommended for deliverability; start with `p=none` |

## Step 5: scheduler

`/api/cron/email` does one "tick":
1. queue a due reminder;
2. send due messages and safe retries;
3. apply retention;
4. record a heartbeat.

Every step is idempotent, so extra or overlapping calls are harmless. The route needs something outside the web process to call it, because Render free instances sleep and lose in-memory timers.

| Option | Cost | Notes |
|---|---|---|
| **Supabase pg_cron + pg_net** (recommended) | Free (included in the Supabase plan) | Script: `supabase/snippets/email-scheduler-pg-cron.sql`. Calls every 15 minutes with the secret read from Supabase Vault. The 60-second timeout covers a Render cold start. Needs approval, since it runs SQL on the live project. |
| Render Cron Job | Paid, about $1/month minimum | Needs approval for the cost. It would run `curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://janatardipak.com/api/cron/email`. |
| Any other HTTP scheduler that can send a header | Varies | Another outside service, so it needs approval. |

Notes:
- A call every 15 minutes also keeps the free Render instance awake, much like the existing `/api/ping` keep-alive. One always-on instance uses about 744 of Render's 750 free hours a month.
- If the scheduler misses a reminder time (site asleep, outage), the next tick sends **that occurrence's** reminder once, late. It never sends a backlog. Changing the schedule never back-fills occurrences from before the change.
- Settings → **Scheduler** shows the last run and warns if it's more than 2 hours old.
- Without a scheduler: receipts, notifications, new messages and tests still send immediately. Reminders and retries do not happen.

## Configuring sender and recipient

In `/admin/emails/settings` (any dashboard administrator):

- **Sender name / Sender address.** The address must be on the verified domain. Leave it blank to use `BREVO_FROM_EMAIL`.
- **Reply-to address.** Where citizens' replies go. **It must be a mailbox that actually receives mail.** Until receiving ("Receiving through Brevo") is set up, addresses at the site's domain receive nothing, so use an address the office reads (e.g. its Gmail).
- **Notification recipient.** Mr. Dipak's address, for new-complaint notifications and reminders. Required while either of those is on.
- **Toggles:** "Notify the office about every new complaint", "Email citizens a receipt", and "Send reminders" (off by default).
- **Reminder schedule.** Frequency, time, timezone, and weekday, day of month (29–31 fall back to a shorter month's last day), or interval and start date. The form previews the next send time.

## Email appearance (logo, colours, footer)

`/admin/emails/appearance` (any dashboard administrator) sets how **every** email the site sends looks: citizen receipts, office notifications, reminders, New Message and replies, test emails, the admin login code, and the notice an admin gets when a recovery code is used (since v1.32.0). Only the look changes; the content, recipients, sender, Brevo delivery, webhooks and sign-in rules don't.

| Setting | What it does | Stored in `email_settings` |
|---|---|---|
| Show a logo in emails | On by default. Off gives the original header: just the name and label. | `appearance_logo_enabled` |
| Logo | By default the site's own **DC icon** (the browser-tab icon), no upload needed: `/email-assets/dc-logo-192.png` (since v1.32.0), a static PNG in `public/` exported from the same drawing as the tab icon (`lib/brand-mark.tsx`, by `npm run email:logo`). Optionally upload a different one: PNG, JPG or GIF, up to 1 MB and 16–4000 px each way (SVG and WebP don't show in every email app), stored in the public media bucket under `site-media/email-logo/`. Removing the upload goes back to the DC icon. Always an `https` address with a fixed width and height, so the layout holds when images are blocked. | `appearance_logo_url`, `_path`, `_width`, `_height` |
| Logo size | Small, medium or large (32, 48 or 64 px tall); a very wide upload is narrowed to 240 px, keeping its shape. | `appearance_logo_size` |
| Logo position | Left, beside the name (default), or centred above the name. | `appearance_logo_align` |
| Show the name next to the logo | For an uploaded logo only: off if the logo already contains the name. The DC icon and "no logo" always show the name as text. | `appearance_show_brand_name` |
| Header colour | The header band and buttons. Text on it switches between white and dark automatically; links and reference numbers on the white body use it only when it's dark enough. | `appearance_header_color` |
| Accent colour | The label in the header ("\| Complaint received"); falls back to the header text colour if it's too faint on the header. | `appearance_accent_color` |
| Footer text | Up to 300 characters of plain text under each email's own footer, in the HTML and plain-text versions (after a `-- ` line). Escaped; no HTML or links. Citizens receive it too: nothing private. | `appearance_footer_text` |
| Website link | Adds the site's address at the very bottom. | `appearance_show_website_link` |

- **Defaults** (every column NULL, or the migrations not applied yet): the original navy header and saffron label with the DC icon at the left at medium size, the name beside it, no footer text, no link.
- **Alt text** is "DC" for the DC icon (the letters it shows) and the header name for an uploaded logo. The name is always live text in the DC-icon and no-logo headers, so an email app that blocks images still shows who it's from. The plain-text version of every email has no logo.
- **Save** applies to emails rendered afterwards. Receipts, notifications and reminders are rendered when they're sent, so they pick it up at once; New Message, replies and test emails are rendered when queued, so a message already in the Outbox keeps the look it was written with. The login code and the recovery-code notice read the appearance when they're sent (giving up after 3 seconds and using the defaults, so a slow database never delays sign-in).
- **Discard changes** returns the form to the saved look; **Restore defaults** fills in the default look (DC icon on, left, medium) and needs Save to apply. An uploaded logo that is never saved is deleted again; the previous logo is deleted from the bucket when a save replaces or removes it.
- The page has a live preview of all seven emails (HTML and plain text, wide and phone width) using sample content, in a sandboxed frame, and short steps for changing the logo.
- Required content is fixed in the templates and can't be edited here: why the citizen received a receipt, the no-outcome disclaimer, the login code's never-share warning.
- **Migrations:** `supabase/migrations/20261223010000_email_appearance.sql` (additive, re-runnable; applied live 2026-12-23). Until it's applied, the page shows "Database update needed", Save is disabled, and every email keeps the default look.
- `supabase/migrations/20261223020000_email_logo_controls.sql` (additive, re-runnable; applied live 2026-12-23) adds the on/off switch and the position. Until it's applied, the logo is always on at the left: the page says so, the switch and position are disabled, Save still works for everything else, and the server refuses "off" or "centred" with a message naming the file.
- **Inbox logo (BIMI)**, the logo some inboxes show beside the sender in the message list, is a DNS feature, not part of the email, and each inbox provider decides whether to show it. As of 24 Dec 2026 nothing is published and the domain doesn't qualify: DMARC is `p=none`, there is no SVG Tiny PS logo, no VMC/CMC certificate and no `default._bimi` record. If the owner wants it later, in this order:
  1. Check who sends as `@janatardipak.com`. In DNS: Brevo (DKIM `brevo1`/`brevo2._domainkey`, return path `mail.janatardipak.com` with SPF `include:spf.brevo.com`: aligned, passes DMARC), and leftovers of the previous provider, Resend (`resend._domainkey` and `send.janatardipak.com` SPF/MX). There is no MX and no SPF at the root. Read the DMARC aggregate reports (sent to Brevo, `rua=mailto:rua@dmarc.brevo.com`) for a few weeks to find anything else, such as a mail app sending as the address. Remove the Resend records (and the domain in Resend) if nothing uses them.
  2. Then raise DMARC from `p=none` to `v=DMARC1; p=quarantine; pct=100; rua=mailto:rua@dmarc.brevo.com`, watch the reports, and later `p=reject`. This affects **all** mail from the domain, not just the site's: anything unaligned goes to spam or is refused.
  3. Get a square SVG Tiny PS version of the logo (`version="1.2"`, `baseProfile="tiny-ps"`, a `<title>`, the letters as outlines, no images, scripts or links, a solid background, under 32 KB) and host it over https.
  4. For Gmail, get a VMC (needs a registered trademark) or a CMC from a certificate authority, which also checks the SVG; without one Gmail shows nothing. Apple Mail also wants a certificate it accepts (check Apple's BIMI page for which). Yahoo needs none, but shows logos only for bulk senders with enough reputation, which a site sending a handful of emails isn't.
  5. Publish `default._bimi.janatardipak.com TXT "v=BIMI1; l=https://…/logo.svg; a=https://…/certificate.pem"` at Hostinger.
- **Logo host:** the DC icon is loaded by the recipient's email app from the site itself, `https://janatardipak.com/email-assets/dc-logo-192.png`: a plain file with a Content-Length and a day of caching (`next.config.ts`), outside `proxy.ts`. Emails sent before v1.32.0 point at `/email-logo.png`, which still serves the same image. Email apps keep a copy of an image by its address, so a changed logo file needs a new name. An uploaded logo is loaded from the public media domain (`R2_PUBLIC_DOMAIN`). If that's still an `r2.dev` address, some email apps may block or flag the image; a custom media domain is more reliable.
- **Images blocked:** some email apps hide pictures until the reader allows them (Outlook for new senders, Gmail when set to "Ask before displaying external images", Thunderbird). The logo's space stays, shows "DC", and the name is written beside it.
- **Phones (since v1.33.0):** every email shares one page (`emailDocument()` in `lib/email/templates.ts`; the login code uses it too). In it:
  - **The card:** fluid, `width:100%` with `max-width` 560 px (480 px for the login code), so a phone shows it at full width without the email app squeezing it. Outlook for Windows ignores max-width, so it gets a fixed-width table inside `[if mso]` comments, which other apps ignore.
  - **The DC icon (and any logo up to 96 px wide):** sits in a cell of fixed width. The image has width and height attributes and `width:…px;max-width:100%;height:auto`, so it keeps its shape. Before v1.33.0, Gmail's Android app squeezed the cell, and the 48 px icon kept its height but lost width.
  - **A wider uploaded logo:** may shrink evenly beside the name.
  - **The header's "|":** stays with the label (a no-break space).
  - **Phone styles:** an optional `<style>` block in `<head>`, `@media only screen and (max-width:480px)`, adds tighter padding, puts the label on its own line without the "|", stacks a wide logo above the name, and tightens the reminder's table. Gmail with a Google account, Apple Mail, Outlook's apps and Samsung Email read it. Apps that strip it (for example Gmail's app with a non-Google account) still get the fluid card and an undistorted logo. Without it, the reminder's three-column table can be up to about 60 px wider than the card on screens narrower than 380 px.
  - **Desktop:** wider screens never match the query, so the desktop layout is unchanged.
  - **Preview:** the Appearance preview's phone width (380 px) shows the phone layout.
- **The picture beside the sender** (the round avatar in the inbox list and above an open message, such as Gmail's letter "D" or grey silhouette) is chosen by the reader's email app, never by the email's HTML. That is why the header logo can't fill it.
  - **Gmail**, roughly in this order: a verified BIMI logo for the sending domain (below); a Google Account profile photo, which needs `mail@janatardipak.com` to be a Google Account, normally a Google Workspace mailbox; a photo the reader saved for that address in their own Google Contacts; otherwise a letter or a silhouette.
  - **Apple Mail:** the reader's own contact photo, or a BIMI logo with a certificate Apple accepts.
  - **Outlook:** the reader's contact photo or the sender's Microsoft account photo; Microsoft doesn't support BIMI.
  - **Yahoo and AOL:** BIMI, for senders with enough volume and reputation.
  - **Gravatar:** Gmail and Outlook don't use it.
  - **Why the sender address has no photo:** `janatardipak.com` has no MX record, so `mail@janatardipak.com` can't receive mail. Signing up for any profile at that address (a Google Account, Gravatar) means first receiving a code there.
  - **For the owner's own inbox** (login codes and recovery notices), the reliable step is a contact photo. In Google Contacts, add `mail@janatardipak.com` with the name Dipak Chatterjee and set its photo to `https://janatardipak.com/email-assets/dc-avatar-512.png`: the same DC mark on the navy header colour, square, letters inside a circle's safe area, written by `npm run email:logo`. It changes only what that Google account shows, on its devices.
  - **For everyone else, BIMI is the only route:** the steps above, starting with checking every sender before any DMARC change.
  - **No guarantee:** each provider decides whether and when to show any of these.

## Testing safely

Never use a real citizen's address for a test.

1. **Locally, with no network:** run `npm test`. Brevo and Supabase are mocked; nothing is sent.
2. **After deploying:**
   1. Go to Settings → **Send a test email to myself**. It only goes to the signed-in administrator's own login address (limit 5 an hour).
3. **To test a citizen receipt:**
   1. In Settings, temporarily point **Notification recipient** at your own address, or untick office notifications, so Mr. Dipak isn't emailed.
   2. Submit a complaint on `/complaints` with **your own** email.
   3. Check the inbox, then the receipt row in Settings → System email history.
   4. Restore the setting.
   5. Mark the test complaint resolved or delete it.
   6. Receipts are capped at 3 per address per day and 20 per hour site-wide, and the form at 5 complaints an hour per visitor (see Anti-abuse above).
4. **Bounce handling:** Brevo's test addresses weren't verified here, so there is no safe bounce test. When a real bounce happens, the row's status should change to Bounced once the webhook is connected; compare it with Brevo's transactional logs.
5. **To test the inbox,** once receiving is turned on: send a message from your own mailbox to the receiving address (e.g. `office@reply.janatardipak.com`).

## Inspecting delivery failures

1. **Outbox and Sent** for your own messages; **Settings → System email history** for receipts, notifications and reminders.
   - Shows the last 50 messages; "Problems only" filters to failures.
   - Each row shows its status, attempts and last error. Citizen addresses are masked. For messages the previous email provider accepted, the stored report is shown as "Reported by the previous email provider."
   - **Retry** re-queues a failed or skipped message. If the error says the outcome is unknown, check Brevo's transactional logs first (for messages from before the switch, the previous email provider's own records): Brevo has no idempotency key, so a retry of a message that was in fact delivered arrives twice.

   | Status | Meaning |
   |---|---|
   | pending | Waiting to be sent or retried |
   | sending | In progress; if a send is interrupted, the row becomes failed after 10 minutes for a person to check |
   | sent | Accepted by Brevo (badge: "Accepted for delivery"), not yet reported delivered |
   | delivered | The receiving server accepted it |
   | delivery_delayed | The receiving server is deferring it (or Brevo saw a soft bounce); Brevo keeps trying |
   | bounced | Rejected by the receiving server |
   | complained | Marked as spam by the recipient |
   | suppressed | Brevo blocked it because the address bounced or complained before |
   | failed | Brevo refused it, attempts or time ran out, or the outcome is unknown (see the error) |
   | skipped | Deliberately not sent (e.g. receipt cap reached, no recipient set, sending not configured) |

2. **Brevo's dashboard.** The transactional email logs (search by recipient) and the webhook settings.
3. **Render logs.** Search for `[email-outbox]`, `[email-dispatch]`, `[complaint-emails]`, `[brevo-inbound]`, `[emails/actions]`, `[otp]` and `[submitComplaint]`. Log lines hold message IDs, statuses, counts and masked error messages, not message content, addresses in full, tokens or login codes.
4. **Supabase SQL**, for the scheduler: the queries at the end of the pg_cron snippet show job runs and HTTP responses. For messages:

   ```sql
   select created_at, kind, status, attempts, last_error
   from email_messages
   where status in ('failed', 'bounced', 'complained', 'suppressed', 'skipped')
   order by created_at desc limit 50;
   ```

## Retention and privacy

- **Retention:**
  - System emails (receipts, notifications, reminders, test emails) are deleted after 90 days.
  - An administrator's sent messages and replies are deleted after 365 days, like received mail.
  - Drafts are never deleted automatically, and moving something to Trashed doesn't shorten its life.
  - Received mail is deleted after 365 days.
  - Rows linked to a complaint are deleted with the complaint.
  - Retention only runs when the scheduler does.
- **Privacy notice:** `/privacy` describes the email field, the receipt, the email provider as a processor, and that email exchanged with the office is kept up to a year. Wording that names Brevo for sending and receiving is drafted (2026-12-21) and **needs Mr. Dipak's approval before it is published**. Brevo's own retention periods aren't stated, because they weren't verified.
- **Received HTML** is sanitised: scripts, forms, style blocks, tracking pixels and remote images are removed, and only http(s) and mailto links are kept. It is shown in a sandboxed frame; plain text is the default view. Attachments are listed (name, type, size) but can't be downloaded.

## Rollback

- There is no fallback provider. Unsetting `BREVO_API_KEY` stops all sending, including login codes (with 2FA on, administrators then need a recovery code; see "If login codes don't arrive").
- Unset `CRON_SECRET` or `BREVO_WEBHOOK_TOKEN` → the matching routes return 404.
- Unset `BREVO_INBOUND_ENABLED` → received mail is acknowledged and dropped.
- Untick the toggles in Settings → nothing new is queued.
- The migration is additive. Leaving it in place after a code rollback is harmless, because the old code ignores the new tables and column.

## Known gaps

- After signing in from an email's admin link, login lands on `/admin`, not the linked complaint.
- Receiving (the Inbox) is off; see "Receiving through Brevo" before turning it on.
- Mail received through Brevo has no SPF/DKIM/DMARC results (shown as "Sender not verified"), and its attachments can't be opened from the site.
- Replies sent through Brevo lose the `In-Reply-To`/`References` threading headers (Brevo accepts only custom headers); the "Re:" subject still groups them in most mail apps.
- A send whose outcome is unknown has no Brevo message id, so its later delivery report can't be matched; an administrator checks Brevo's logs before Retry. (A custom `X-` header carrying the outbox id would allow matching; not built.)
- Error text stored before the switch, on messages the previous email provider never accepted, is shown as it was written, and may name that provider. It is deleted by retention (90 days for system emails, 365 for correspondence).
- Brevo's webhooks are authenticated by a shared token only (Brevo signs nothing).
- An email skipped by an anti-abuse cap isn't sent later by itself; Retry in Settings → System email history sends it by hand.
- Inbound attachments are metadata only.
- Reminders list at most 50 complaints (the count shows the total).
- Trashed shows the 50 most recently trashed items (the count shows the total).
- Admin pages stream (`app/admin/(protected)/loading.tsx`), so an unknown message id shows the "Page not found" screen with HTTP 200 rather than 404. Nothing about the message is shown.
