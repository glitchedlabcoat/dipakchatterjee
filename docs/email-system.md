# Email system: setup and operations

How the site's email works, what has to be configured before it does, and how to test and troubleshoot it. Written 2026-10-17 alongside the code; updated 2026-10-18 for the six Emails sections and all-administrator access, and 2026-12-21 for the switch to Brevo (next section; where older text below says Resend, read "the email provider" unless it is about the Inbox or rollback). Secrets are never written here, only their names. A click-by-click setup guide for Resend and Hostinger is kept outside the repository (`outputs/RESEND_EMAIL_SETUP_GUIDE.md` in the working copy).

## Email provider: Brevo (prepared 21 December 2026)

Every email the site sends goes through **Brevo** once `BREVO_API_KEY` is set on Render. Until then it keeps going through Resend, exactly as before. Nothing switches between the two by itself (`lib/email/transport.ts`).

| Email | Provider once `BREVO_API_KEY` is set |
|---|---|
| Citizen receipt, office notification, reminders | Brevo, through the outbox |
| New Message, Reply, test email | Brevo, through the outbox |
| Admin login code (2FA) | Brevo, sent directly (never queued: a code is valid for 5 minutes) |
| Delivery reports | Brevo's webhook at `/api/webhooks/brevo`. The Resend webhook stays for messages Resend sent. |
| Received mail (Inbox) | Brevo's inbound parsing at `/api/webhooks/brevo/inbound`, once `BREVO_INBOUND_ENABLED=true` and the receiving subdomain's MX records exist (see "Receiving through Brevo"). **Off until then.** |

**Duplicate safety.** Brevo has no idempotency key (unlike Resend's `Idempotency-Key`), so the outbox never re-sends a Brevo message whose outcome is unknown:
- A 429 (rate limit) or a connection that never opened is retried automatically, because Brevo definitely didn't take the message.
- A timeout, a dropped connection or a 5xx marks the message **failed**, with "Outcome unknown: Brevo may have accepted it". So does a send interrupted mid-way, or a message Resend had already tried before the switch.
- An administrator checks Brevo's transactional logs and presses **Retry** only if it wasn't sent.

The result: a receipt is never sent twice because of a timeout; at worst it waits for a person to decide.

**Admin login code.** Sent through the same provider. If Brevo refuses it or can't be reached, login fails closed ("Could not send the login code by email"); the second step is never skipped. In production the code is never written to the logs. Errors are logged with the provider's error type only (e.g. "Brevo unauthorized"), the address masked and the code removed.

**At the switch.** Queued messages that were never tried go out through Brevo. Messages Resend already tried are not re-sent automatically, because Resend may have delivered them; they show as failed with that explanation.

### Setting up Brevo (owner; needs Brevo access)

1. **Domain.** Authenticate `janatardipak.com` in Brevo (senders and domains). Brevo shows DKIM/DMARC records to add at Hostinger. This is a DNS change, not done here. Keep Resend's existing records until Resend is retired.
2. **API key.** Create a key in Brevo (SMTP & API → API keys). Set `BREVO_API_KEY` and `BREVO_FROM_EMAIL` (e.g. `Dipak Chatterjee <office@janatardipak.com>`) on Render. Never paste the key into chat, the repo or the admin UI. If Brevo's "Authorised IPs" blocking is on, Render's outbound IPs must be listed, or every send is refused.
3. **Delivery reports.** Generate a token (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`), set it on Render as `BREVO_WEBHOOK_TOKEN`, and create the webhook with Brevo's API. Run this from your own terminal with the key and token in environment variables, so neither is typed into a file:

   ```sh
   curl -X POST https://api.brevo.com/v3/webhooks \
     -H "api-key: $BREVO_API_KEY" -H "content-type: application/json" \
     -d '{"type":"transactional","url":"https://janatardipak.com/api/webhooks/brevo",
          "description":"Site delivery reports",
          "events":["request","delivered","deferred","softBounce","hardBounce","invalid","blocked","spam"],
          "headers":[{"key":"X-Webhook-Token","value":"'"$BREVO_WEBHOOK_TOKEN"'"}]}'
   ```

   Leave `batched` off. The route also accepts the token as `Authorization: Bearer <token>`, but Brevo doesn't document which `auth` types its webhooks support (checked 21 December 2026), so the custom header above is the documented route. Brevo signs nothing (no HMAC, no timestamp): the token is the only proof a request came from Brevo. A replayed request can only move a status forward to one Brevo really reported. Opens, clicks and unsubscribes are ignored (don't subscribe to them).
4. **Check.** Settings → Provider status should say Brevo, and Delivery reports should be green. Send a test email to yourself; it says which provider sent it.

| Brevo event | Status shown |
|---|---|
| `request` | Accepted for delivery (sent) |
| `deferred`, `soft_bounce` | Delayed |
| `delivered` | Delivered |
| `hard_bounce`, `invalid_email` | Bounced |
| `blocked` | Suppressed |
| `spam` | Marked as spam |
| `error` | Failed |

### Receiving through Brevo (owner; needs Brevo access and a DNS change)

The Inbox can receive through Brevo's inbound parsing at `/api/webhooks/brevo/inbound`. It stays off until `BREVO_INBOUND_ENABLED=true` is set on Render. Until then, received mail is acknowledged and dropped.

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

   Brevo's docs list custom `headers` for webhooks in general, but don't say they are sent for inbound webhooks (checked 21 December 2026). If they aren't, the route refuses every message (401, shown in Render's request log for `/api/webhooks/brevo/inbound`) and nothing is stored. It fails closed and never accepts mail without the token.
4. **Turn it on.** Set `BREVO_INBOUND_ENABLED=true` on Render.
5. **Optional.** In Settings, set **Reply-to address** to the receiving address, so citizens' replies come back into the Inbox instead of the office's Gmail.
6. **Test.** Send a message from your own mailbox to the receiving address; it should appear in the Inbox within a minute.

What is kept and shown:
- **Body:** the text and HTML body arrive with the webhook, so nothing is downloaded later. HTML is sanitised and shown in a sandboxed frame, as before.
- **Attachments:** listed by name, type and size only. Brevo's download tokens are not stored, so attachments can't be opened from the site.
- **Sender verification:** Brevo doesn't report SPF/DKIM/DMARC for inbound mail. Those messages show "Sender not verified" instead.
- **Duplicates:** a retried delivery is stored once, by Brevo's id.
- **Retention:** received mail is deleted after 365 days, as before.

### Rollback to Resend

Unset `BREVO_API_KEY` on Render, keeping `RESEND_API_KEY` and `RESEND_FROM_EMAIL` set. The next send goes through Resend; nothing else changes. Messages Brevo already took keep their status, and their later reports still arrive while `BREVO_WEBHOOK_TOKEN` stays set.

### Retiring Resend (later; owner decision)

Only once no rollback is wanted and no message still depends on Resend:
1. Remove `RESEND_API_KEY` and `RESEND_WEBHOOK_SECRET` from Render, and delete the Resend webhook.
2. Move the Inbox to Brevo first ("Receiving through Brevo") or keep it off; then `RESEND_INBOUND_ENABLED` and Resend's receiving can go.
3. Then remove `lib/email/resend.ts`, `lib/email/webhook-signature.ts` and `app/api/webhooks/resend/`, and Resend's DNS records (`send.janatardipak.com`, `resend._domainkey`).
4. Optionally deactivate the Resend account.

**Limits.** The site's own caps are unchanged: 50 complaint emails and 50 administrator sends a day, at most 100 together. Brevo's plan limits weren't verified here; check the account's plan covers 100 a day.

## What it does

| Feature | Where | Needs |
|---|---|---|
| **A. Citizen receipt.** An optional email field on `/complaints`. If filled, the citizen gets an email with the reference number, submission time and office contact. It never includes the complaint text, phone number, attachments or any link to the complaint. | `lib/email/complaint-emails.ts`, `templates.ts` | Migration, `BREVO_API_KEY`, `BREVO_FROM_EMAIL` |
| **B. Office notification.** Every new complaint emails the notification recipient its reference, time, attachment count, and a button to `/admin/complaints?complaint=<id>`. That page still requires a dashboard login; the link is not public. | same | same, plus a recipient set in Settings |
| **C. Reminders.** A summary of unresolved complaints, sent daily, weekly, monthly, every N days or every N months at a set time and timezone (default Asia/Kolkata). At most one email per scheduled occurrence. | `lib/email/schedule.ts`, `reminders.ts`, `/api/cron/email` | same, plus `CRON_SECRET` and a scheduler |
| **D. Inbound mail.** Mail sent to `@janatardipak.com` appears in the dashboard inbox and can be answered. **Turned off for now** (2026-10-18: the office doesn't receive mail at the domain); the webhooks acknowledge and drop received mail and the Inbox says receiving is off. Since 2026-12-21 it can receive through Brevo (preferred) or Resend. | `/api/webhooks/brevo/inbound`, `lib/email/brevo-inbound.ts`; or `/api/webhooks/resend`; both store through `lib/email/inbound.ts` | Brevo: `BREVO_INBOUND_ENABLED=true`, a receiving subdomain with Brevo's MX records, the inbound webhook, `BREVO_WEBHOOK_TOKEN`. Resend: `RESEND_INBOUND_ENABLED=true`, receiving enabled in Resend, an MX record, a webhook, `RESEND_WEBHOOK_SECRET`, a Full-access API key |
| **E. Dashboard.** `/admin/emails` has six sections: **Inbox**, **Drafts**, **Outbox**, **Sent**, **Trashed** and **New Message**, plus a Settings link (sender, recipient, toggles, schedule, a test email and the history of system emails). | `app/admin/(protected)/emails/`, rules in `lib/email/mailbox.ts` | Migration |

### The six sections

| Section | What it shows | Actions |
|---|---|---|
| Inbox | Received mail, not trashed. Search by sender or subject; unread filter. | Open, read safely, reply, mark unread, Move to Trashed |
| Drafts | Messages saved with **Save draft** in New Message (stored in the database, so they survive reloads, other browsers and redeploys; shared by all administrators). | Open to keep writing or send; Discard (to Trashed) |
| Outbox | An administrator's messages, replies and test emails that the email provider hasn't accepted yet: queued, sending, failed, not sent. | Retry (failed/not sent); Move to Trashed (failed only, never while queued or sending) |
| Sent | The same, once the provider accepted them, with the latest delivery report (Accepted for delivery → Delivered / Delayed / Bounced / Marked as spam / Suppressed / Failed). | Open, Move to Trashed (doesn't recall the email) |
| Trashed | Anything moved there. Soft delete: nothing is removed. | Restore (back to the section it came from) |
| New Message | Composer: To (up to 10), Subject (200), plain-text Message (20,000). | Send, Save draft, Discard |

Citizen receipts, new-complaint notifications and reminders never appear in these sections; they're in Settings → System email history, so transactional complaint mail stays separate from manual mail.

**Access.** Every dashboard administrator (any profile, role ADMIN or USER) has full access to the whole Emails section: reading, drafting, sending, replying, retrying, trashing and Settings. Every server action checks `requireAdmin()` itself, the page layout redirects anyone without a profile to `/admin/login`, and the database's read policies use the same rule (`is_admin()` = "has a profile"). Nobody else (no session, or a session without a profile) can read or do anything. `requireOwner` is not used anywhere in the Emails section.

**Exactly-once sending.** A composition gets one id in the browser; its row's unique `dedupe_key` (`compose:<id>`) is also Resend's `Idempotency-Key` while Resend sends; Brevo has no such key, so with Brevo an unknown outcome is never retried automatically (see Email provider above). Sending a draft is a compare-and-set from `draft` to `pending`, so a double-click, a retried request or two administrators pressing Send at once still send one email. Editing a draft checks the version you loaded (`updated_at`), so a save from an older tab is refused instead of overwriting newer text.

**Limits.** New messages and replies: 20 an hour and 50 a day, shared by all administrators, counted when a message enters the Outbox (`queued_at`), so drafts don't use the limit and old drafts can't be stockpiled past it. Test emails: 5 an hour.

**Anti-abuse on the public form.** `/complaints` accepts 5 submissions an hour per visitor (30 attachment uploads), keyed on Cloudflare's `CF-Connecting-IP` (`lib/client-ip.ts`; IPv6 by /64). A probe of production on 2026-10-18 showed a visitor can't forge that header, while the leftmost `X-Forwarded-For` entry, used before, was theirs to choose. The emails a complaint triggers are capped too, so a flood of complaints can't flood the office's inbox or use up the email provider's quota:

| Email | Cap |
|---|---|
| Citizen receipt | 3 per address per 24 hours; 20 an hour site-wide |
| Office notification | 30 an hour |
| Receipts and notifications together | 50 per 24 hours (sized as half of Resend's free 100 a day, the other half left for the 50 a day administrators can send; deliberately unchanged with Brevo) |

A capped email is recorded as "skipped" with the reason (Settings → System email history); the complaint itself is always saved and appears in Complaints. Skipped rows don't count toward any cap. The counters are in-memory per server process for the per-visitor limit (one Render instance) and in the database for the email caps.

### How sending works

Every email is first written to `email_messages` (an outbox), then sent through the provider's REST API (Brevo once `BREVO_API_KEY` is set, otherwise Resend).

- **Receipts and notifications** are sent straight after the complaint is saved, in the background, so the citizen never waits on the provider.
- **New messages, replies and test emails** are sent the moment you press Send.
- **Failures are retried by the scheduler** after 1 min, 5 min, 30 min, 2 h and 6 h. A message is given up on after 6 attempts or 23 hours. With Resend each retry carries the same `Idempotency-Key`, so Resend never delivers a message twice. With Brevo only failures where Brevo definitely didn't take the message are retried; an unknown outcome waits for an administrator (see Email provider above).
- **Delivery reports from the provider** (delivered, bounced and so on) update each row's status, provided the webhook is set up.

## Status

| | Status |
|---|---|
| Code for A–E | Done. Type-check, lint and build pass; 98 unit tests; the migration tested on a disposable Postgres (PGlite); end-to-end and headless-browser runs against mock Supabase and Resend. |
| Tested against real Resend, Supabase or DNS | **No.** Nothing real has been sent or changed by us. |
| Database migration | Applied in production on 2026-10-18, but from the **2026-10-17 draft** of the file: a read-only check found `email_messages.queued_at`/`trashed_at`/`trashed_by` and `email_inbound.trashed_at`/`trashed_by` missing. Re-run the current file (Step 1); it is written to upgrade exactly that state. |
| Render environment variables | `RESEND_API_KEY`, `RESEND_FROM_EMAIL` and `CRON_SECRET` set on Render on 2026-10-18 (Step 2). `BREVO_*`: **not set yet**; the owner sets them at the switch. |
| Brevo | Code for sending, delivery reports and receiving ready and tested with mocks (2026-12-21). **Nothing sent or received through Brevo yet**; webhooks not created; no receiving subdomain or MX records; domain authentication in Brevo not checked. |
| Resend webhook | **Not done yet** (Step 3). Receiving and its MX record: **not wanted for now** (Feature D is off). |
| Scheduler | **Not set up.** Needs Supabase access and a choice of option (Step 5). |

Without the migration, the site keeps working as before:
- complaints save without the email address;
- no email is queued;
- `/admin/emails` shows a "run the migration" notice.

Deploying the code first is therefore safe, but applying the migration first is cleaner.

## Step 1: database migration (needs approval)

File: `supabase/migrations/20261017000000_email_system.sql` (one file covers everything, including drafts and Trashed). Run it in the Supabase SQL editor. It is additive and idempotent: it only creates tables and columns that don't already exist, and drops or rewrites no data. Its last section replaces only the `email_messages_status` check (to allow `draft`) and is there so the file can be re-run safely. Checked 2026-10-18: none of these tables existed in production yet.

- `complaints.contact_email` (text, nullable): the optional citizen email (already present live).
- `email_settings`: one row (`id = 'default'`) holding the sender, recipient, toggles, reminder schedule and the scheduler heartbeat. Defaults: confirmations on, notifications on, reminders **off**.
- `email_messages`: the outbox, the delivery log and the Drafts/Outbox/Sent sections. Its unique `dedupe_key` prevents duplicate receipts, notifications, reminders and sends; `status` includes `draft`; `queued_at` (when it entered the outbox, null for drafts) drives the sending limits; `trashed_at`/`trashed_by` are the soft delete behind Trashed.
- `email_inbound`: received mail, with `trashed_at`/`trashed_by`.
- RLS: users accepted by the existing `is_admin()` function (any dashboard profile) can read the three new tables, the same rule as `complaints`. There are no write policies; all writes go through the server's service-role client after `requireAdmin()`.
- Tested 2026-10-18 on a disposable Postgres (PGlite): fresh apply, re-apply, apply over the 10-17 version of the file, constraints, cascades, and RLS for ADMIN/USER profiles, a profile-less user and anon (14/14).

Before running it, check that the live `complaints` table looks like the repo's (`types/database.types.ts` is hand-maintained, so it may not match). After it runs, regenerating types should produce the same shapes that were added by hand.

## Step 2: environment variables (Render dashboard → Environment)

| Name | Purpose |
|---|---|
| `BREVO_API_KEY` | Sends all mail, including the admin login code, while set. Unset → Resend sends (rollback). |
| `BREVO_FROM_EMAIL` | The default sender while Brevo sends, e.g. `Dipak Chatterjee <office@janatardipak.com>`. Its domain must be authenticated in Brevo. Unset → `RESEND_FROM_EMAIL`'s address is used. It defines "our domain" just as `RESEND_FROM_EMAIL` does below. |
| `BREVO_WEBHOOK_TOKEN` | Shared secret for `/api/webhooks/brevo` (Brevo sends it as `X-Webhook-Token`). At least 32 characters; unset or shorter → the route returns 404. Also authenticates `/api/webhooks/brevo/inbound`. |
| `BREVO_INBOUND_ENABLED` | `true` turns receiving through Brevo on (the Inbox). Leave **unset** until the receiving subdomain's MX records and the inbound webhook exist; unset, received mail is acknowledged and dropped. |
| `RESEND_API_KEY` | Rollback sender while `BREVO_API_KEY` is unset, and the Inbox's key. For the inbox, the key must have **Full access**; a "Sending access" key can send but probably can't download received messages, and the inbox shows that error if so. The same key is used by the admin login code (2FA). |
| `RESEND_FROM_EMAIL` | The default sender while Resend sends, and the fallback when `BREVO_FROM_EMAIL` is unset, e.g. `Dipak Chatterjee <office@janatardipak.com>`. Its domain must be verified in Resend. It also defines "our domain": Settings only accepts sender addresses on it, and the webhook only stores mail addressed to it or its subdomains. The admin login code uses it too, so changing it changes that sender. |
| `RESEND_WEBHOOK_SECRET` | The `whsec_…` signing secret of the Resend webhook (Step 3). Unset → `/api/webhooks/resend` returns 404. |
| `CRON_SECRET` | The bearer token the scheduler sends to `/api/cron/email` (and the existing `/api/cron/purge-complaints`). Unset → both routes return 404. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. |
| `RESEND_INBOUND_ENABLED` | Leave **unset** while the inbox is off. `true` turns receiving on (Feature D); do that only together with Step 3.3 and Step 4, and after bounding the received-body download in `lib/email/resend.ts`, which currently reads Resend's whole JSON response. |

None of these go in the database, the repo or the admin UI. Settings only shows whether each one is set. The site URL used in email links is fixed in `lib/site-url.ts` (`https://janatardipak.com`).

## Step 3: Resend configuration (rollback and Inbox only; needs Resend access)

For Brevo, see "Setting up Brevo" above. The Resend steps below matter only for rollback, for reports on messages Resend already sent, and for the (switched-off) Inbox.

1. **Domain.** Resend → Domains → `janatardipak.com` must show **Verified**. DNS already has Resend's sending records (`send.janatardipak.com` and `resend._domainkey`), but the verification status could not be checked from here. Leave those records as they are.
2. **Webhook.** Resend → Webhooks → add the endpoint `https://janatardipak.com/api/webhooks/resend` with these events: `email.sent`, `email.delivered`, `email.delivery_delayed`, `email.bounced`, `email.complained`, `email.failed`, `email.suppressed`. Add `email.received` only when the inbox is turned on. Copy its signing secret into `RESEND_WEBHOOK_SECRET` on Render. The Free plan allows one webhook endpoint, and this single endpoint handles all of these events.
3. **Receiving (only for the inbox; off for now).** Turn on receiving for the domain. Resend then shows an MX record to add (Step 4). Mail is only accepted for the domain once that record exists, and the site only stores it with `RESEND_INBOUND_ENABLED=true`.
4. **Plan limits.** The Free plan allows 3,000 emails a month and 100 a day, and **received mail counts toward the same quota**. A complaint with an email address uses 2 sends. If the daily cap is hit, messages wait and are retried after midnight UTC (the retry window is 23 hours). Pro is $20/month if volume grows. Resend's separate paid "Inboxes" product is not used.

## Step 4: DNS records (at Hostinger, not applied)

The domain's nameservers are Hostinger's (`dns-parking.com`). A lookup on 2026-10-17 found **no MX records**, so nothing receives `@janatardipak.com` mail today and adding one disrupts no existing mailbox.

| Record | Name | Value | When |
|---|---|---|---|
| MX | `@` (root) | Exactly what Resend shows after receiving is enabled, at the priority it gives | Only for the inbox (Feature D) |
| TXT (optional) | `_dmarc` | e.g. `v=DMARC1; p=none; rua=mailto:<an address you read>` | Recommended for deliverability; start with `p=none` |

To keep the root domain free of MX records, receiving can instead go on a subdomain (e.g. `inbox.janatardipak.com`). Addresses then become `…@inbox.janatardipak.com`, which the code already accepts.

## Step 5: scheduler

`/api/cron/email` does one "tick":
1. queue a due reminder;
2. send due messages and retries;
3. fetch inbound bodies the webhook couldn't;
4. apply retention;
5. record a heartbeat.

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

- **Sender name / Sender address.** The address must be on the verified domain. Leave it blank to use `BREVO_FROM_EMAIL` (or `RESEND_FROM_EMAIL` while rolled back).
- **Reply-to address.** Where citizens' replies go. **It must be a mailbox that actually receives mail.** Until receiving (Step 3–4) is set up, `@janatardipak.com` addresses receive nothing, so use an address the office reads (e.g. its Gmail).
- **Notification recipient.** Mr. Dipak's address, for new-complaint notifications and reminders. Required while either of those is on.
- **Toggles:** "Notify the office about every new complaint", "Email citizens a receipt", and "Send reminders" (off by default).
- **Reminder schedule.** Frequency, time, timezone, and weekday, day of month (29–31 fall back to a shorter month's last day), or interval and start date. The form previews the next send time.

## Testing safely

Never use a real citizen's address for a test.

1. **Locally, with no network:** run `npm test`. Brevo, Resend and Supabase are mocked; nothing is sent.
2. **After deploying:**
   1. Go to Settings → **Send a test email to myself**. It only goes to the signed-in administrator's own login address (limit 5 an hour).
3. **To test a citizen receipt:**
   1. In Settings, temporarily point **Notification recipient** at your own address, or untick office notifications, so Mr. Dipak isn't emailed.
   2. Submit a complaint on `/complaints` with **your own** email.
   3. Check the inbox, then the receipt row in Settings → System email history.
   4. Restore the setting.
   5. Mark the test complaint resolved or delete it.
   6. Receipts are capped at 3 per address per day and 20 per hour site-wide, and the form at 5 complaints an hour per visitor (see Anti-abuse above).
4. **To check bounce handling without a real recipient** (Resend only, while rolled back; Brevo's own test addresses weren't verified): send a New message to Resend's test addresses, `delivered@resend.dev`, `bounced@resend.dev` or `complained@resend.dev`. With the webhook connected, the row's status should change to delivered, bounced or complained.
5. **To test the inbox,** once receiving is turned on: send a message from your own mailbox to an `@janatardipak.com` address.

## Inspecting delivery failures

1. **Outbox and Sent** for your own messages; **Settings → System email history** for receipts, notifications and reminders.
   - Shows the last 50 messages; "Problems only" filters to failures.
   - Each row shows its status, attempts and last error. Citizen addresses are masked.
   - **Retry** re-queues a failed or skipped message. With Brevo, if the error says the outcome is unknown, check Brevo's transactional logs first: Brevo has no idempotency key, so a retry of a message it did take arrives twice. With Resend, the retry carries the same idempotency key, so it is not delivered twice within 24 hours.

   | Status | Meaning |
   |---|---|
   | pending | Waiting to be sent or retried |
   | sending | In progress; a stuck row is picked up again after 10 minutes |
   | sent | Accepted by the provider (badge: "Accepted for delivery") |
   | delivered | The receiving server accepted it |
   | delivery_delayed | The receiving server is deferring it (or Brevo saw a soft bounce); the provider keeps trying |
   | bounced | Rejected by the receiving server |
   | complained | Marked as spam by the recipient |
   | suppressed | The provider refused because the address bounced or complained before (Brevo: blocked) |
   | failed | The provider refused, attempts or time ran out, or (Brevo) the outcome is unknown (see the error) |
   | skipped | Deliberately not sent (e.g. receipt cap reached, no recipient set) |

2. **Provider dashboard.** Brevo: the transactional email logs (search by recipient) and the webhook settings. Resend, for messages it sent before the switch: Emails (search by recipient), Logs for rejected API calls, Webhooks for whether events reached the site.
3. **Render logs.** Search for `[email-outbox]`, `[email-dispatch]`, `[complaint-emails]`, `[resend-webhook]`, `[email-inbound]`, `[emails/actions]` and `[submitComplaint]`. Log lines hold message IDs, statuses and error messages, not message content.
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
- **Privacy notice:** `/privacy` (last updated 18 October 2026) describes the email field, the receipt, Resend as a processor, and that email exchanged with the office is kept up to a year. **Mr. Dipak should approve the wording before go-live.** It still names Resend: wording that names Brevo is drafted (2026-12-21) but not applied, and needs his approval before the switch.
- **Received HTML** is sanitised: scripts, forms, style blocks, tracking pixels and remote images are removed, and only http(s) and mailto links are kept. It is shown in a sandboxed frame; plain text is the default view. Attachments are listed (name, type, size) but not downloadable yet.

## Rollback

- Unset `BREVO_API_KEY` → sending goes back to Resend (keep `RESEND_API_KEY` set). See "Rollback to Resend" above.
- Unset `CRON_SECRET`, `RESEND_WEBHOOK_SECRET` or `BREVO_WEBHOOK_TOKEN` → the matching route returns 404.
- Untick the toggles in Settings → nothing new is queued.
- The migration is additive. Leaving it in place after a code rollback is harmless, because the old code ignores the new tables and column.

## Known gaps

- After signing in from an email's admin link, login lands on `/admin`, not the linked complaint.
- Receiving (the Inbox) is off; see "Receiving through Brevo" before turning it on.
- Mail received through Brevo has no SPF/DKIM/DMARC results (shown as "Sender not verified"), and its attachments can't be opened from the site.
- Replies sent through Brevo lose the `In-Reply-To`/`References` threading headers (Brevo accepts only custom headers); the "Re:" subject still groups them in most mail apps.
- With Brevo, a send whose outcome is unknown has no Brevo message id, so its later delivery report can't be matched; an administrator checks Brevo's logs before Retry. (A custom `X-` header carrying the outbox id would allow matching; not built.)
- Retry keeps a message's earlier provider id, so a late report from the earlier send can still update it.
- Brevo's webhook is authenticated by a shared token only (Brevo signs nothing).
- An email skipped by an anti-abuse cap isn't sent later by itself; Retry in Settings → System email history sends it by hand.
- Inbound attachments are metadata only.
- Reminders list at most 50 complaints (the count shows the total).
- Trashed shows the 50 most recently trashed items (the count shows the total).
- Admin pages stream (`app/admin/(protected)/loading.tsx`), so an unknown message id shows the "Page not found" screen with HTTP 200 rather than 404. Nothing about the message is shown.
