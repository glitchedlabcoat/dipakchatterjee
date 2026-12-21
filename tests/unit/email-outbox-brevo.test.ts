// The outbox with Brevo as the provider. Brevo documents no idempotency
// key, so a repeat of an accepted request is a second
// email: the fake below delivers every accepted call. These tests pin the
// rules that keep that from happening: only fresh messages and definite
// refusals are sent automatically; anything whose outcome is unknown
// (including rows the previous email provider attempted before the
// switch) waits for a person.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { OutgoingEmail, SendResult } from "@/lib/email/transport";

process.env.BREVO_FROM_EMAIL = "Dipak Chatterjee <office@janatardipak.com>";

const { MemoryStore } = await import("@/tests/unit/helpers/memory-store");
const { queueComplaintEmails } = await import("@/lib/email/complaint-emails");
const { deliverMessage, processDueMessages, requeueMessage, STALE_CLAIM_MS, RETRY_SAFE_PREFIX } = await import("@/lib/email/outbox");
const { queueDueReminder } = await import("@/lib/email/reminders");
const { formatReferenceNumber } = await import("@/lib/reference");

class FakeBrevo {
  calls: OutgoingEmail[] = [];
  delivered: OutgoingEmail[] = [];
  private script: SendResult[] = [];
  private n = 0;
  respond(...results: SendResult[]) {
    this.script.push(...results);
  }
  send = async (email: OutgoingEmail): Promise<SendResult> => {
    this.calls.push(email);
    const result = this.script.shift() ?? { ok: true as const, id: `20261221.${++this.n}@smtp-relay.mailin.fr` };
    if (result.ok) this.delivered.push(email);
    return result;
  };
}

const timeout: SendResult = { ok: false, retryable: false, outcomeUnknown: true, status: null, code: "timeout", message: "Brevo did not answer within 10 seconds." };
const rateLimited: SendResult = { ok: false, retryable: true, outcomeUnknown: false, status: 429, code: "too_many_requests", message: "slow down", retryAfterMs: 5_000 };
const badKey: SendResult = { ok: false, retryable: false, outcomeUnknown: false, status: 401, code: "unauthorized", message: "Key not found" };

function setup(settings: Record<string, unknown> = {}) {
  let now = new Date("2026-12-21T06:00:00Z");
  const clock = () => now;
  const store = new MemoryStore({ now: clock, settings: { officeNotificationEmail: "dipak@example.org", replyTo: "office.reply@example.org", ...settings } });
  const brevo = new FakeBrevo();
  const deps = { store, send: brevo.send, now: clock, siteUrl: "https://janatardipak.com" };
  const advance = (ms: number) => {
    now = new Date(now.getTime() + ms);
  };
  return { store, brevo, deps, advance };
}

async function queueReceiptAndNotification(store: InstanceType<typeof MemoryStore>) {
  const c = store.addComplaint({ contact_email: "citizen@example.com" });
  const { ids } = await queueComplaintEmails(store, { complaintId: c.id, contactEmail: "citizen@example.com" }, store.clock());
  const receipt = ids.find((id) => store.messages.get(id)!.kind === "complaint_receipt")!;
  const notification = ids.find((id) => store.messages.get(id)!.kind === "office_notification")!;
  return { c, receipt, notification };
}

test("receipt, office notification and reminder all go through Brevo with the right sender, recipient and reply-to", async () => {
  const { store, brevo, deps } = setup({
    remindersEnabled: true,
    schedule: { frequency: "daily", time: "09:00", timezone: "Asia/Kolkata", weekday: 1, monthDay: 1, interval: 7, startDate: "2026-12-01" },
    scheduleUpdatedAt: "2026-12-20T00:00:00.000Z",
  });
  const { c, receipt, notification } = await queueReceiptAndNotification(store);

  assert.equal((await deliverMessage(deps, receipt)).status, "sent");
  assert.equal((await deliverMessage(deps, notification)).status, "sent");

  const [toCitizen, toOffice] = brevo.calls;
  assert.equal(toCitizen.from, "\"Dipak Chatterjee\" <office@janatardipak.com>");
  assert.deepEqual(toCitizen.to, ["citizen@example.com"]);
  assert.equal(toCitizen.replyTo, "office.reply@example.org");
  assert.match(toCitizen.subject, new RegExp(formatReferenceNumber(c.id)));
  assert.deepEqual(toCitizen.tags, [{ name: "kind", value: "complaint_receipt" }]);
  assert.deepEqual(toOffice.to, ["dipak@example.org"]);
  assert.equal(toOffice.replyTo, null);

  const sent = store.messages.get(receipt)!;
  assert.equal(sent.status, "sent");
  assert.equal(sent.provider_message_id, "20261221.1@smtp-relay.mailin.fr");
  assert.ok(sent.sent_at);

  // The reminder (Feature C) uses the same outbox and transport.
  // 06:00Z = 11:30 IST: today's 09:00 occurrence is due.
  const reminder = await queueDueReminder(store, await store.loadSettings(), store.clock());
  assert.equal(reminder.status, "queued");
  if (reminder.status !== "queued") return;
  assert.equal((await deliverMessage(deps, reminder.id)).status, "sent");
  assert.deepEqual(brevo.calls.at(-1)!.to, ["dipak@example.org"]);
  assert.match(brevo.calls.at(-1)!.subject, /^Reminder/);
});

test("an unknown outcome (timeout) is never retried automatically: the citizen can't get two receipts", async () => {
  const { store, brevo, deps, advance } = setup();
  const { receipt } = await queueReceiptAndNotification(store);
  brevo.respond(timeout);

  const outcome = await deliverMessage(deps, receipt);
  assert.equal(outcome.status, "failed");
  const row = store.messages.get(receipt)!;
  assert.equal(row.status, "failed");
  assert.match(row.last_error ?? "", /Brevo may have accepted it/);
  assert.match(row.last_error ?? "", /Retry only if it wasn't sent/);

  // Neither the scheduler nor a direct call sends it again.
  advance(24 * 3_600_000);
  await processDueMessages(deps);
  assert.equal((await deliverMessage(deps, receipt)).status, "not_due");
  assert.equal(brevo.calls.filter((e) => e.to[0] === "citizen@example.com").length, 1);
});

test("a definite refusal (429) is retried on schedule and the message goes out once", async () => {
  const { store, brevo, deps, advance } = setup();
  const { notification } = await queueReceiptAndNotification(store);
  brevo.respond(rateLimited);

  const first = await deliverMessage(deps, notification);
  assert.equal(first.status, "retry_scheduled");
  const pending = store.messages.get(notification)!;
  assert.equal(pending.status, "pending");
  assert.ok(pending.last_error?.startsWith(RETRY_SAFE_PREFIX), "marked as safe to retry");

  advance(61_000);
  await processDueMessages(deps);
  assert.equal(store.messages.get(notification)!.status, "sent");
  assert.equal(brevo.delivered.filter((e) => e.to[0] === "dipak@example.org").length, 1);
});

test("permanent errors fail at once with Brevo's code", async () => {
  const { store, brevo, deps } = setup();
  const { notification } = await queueReceiptAndNotification(store);
  brevo.respond(badKey);
  assert.equal((await deliverMessage(deps, notification)).status, "failed");
  assert.match(store.messages.get(notification)!.last_error ?? "", /Brevo unauthorized/);
});

test("a send interrupted mid-request (stale claim) is not repeated; it waits for a person", async () => {
  const { store, brevo, deps, advance } = setup();
  const { notification } = await queueReceiptAndNotification(store);
  const row = store.messages.get(notification)!;
  // A worker claimed it and died before recording the result.
  await store.claimMessage(row, { status: "sending", claimed_at: store.clock().toISOString(), attempts: 1, first_attempt_at: store.clock().toISOString() });
  advance(STALE_CLAIM_MS + 1_000);

  await processDueMessages(deps);
  const after = store.messages.get(notification)!;
  assert.equal(after.status, "failed");
  assert.match(after.last_error ?? "", /interrupted/);
  assert.equal(brevo.calls.filter((e) => e.to[0] === "dipak@example.org").length, 0, "the interrupted notification is not sent again");
});

test("cutover: a message the previous provider already attempted isn't resent through Brevo; a never-attempted one is sent", async () => {
  const { store, brevo, deps } = setup();
  const { receipt, notification } = await queueReceiptAndNotification(store);
  // Before the switch, the previous provider timed out on the notification
  // and the old code scheduled a retry (its error text had no retry-safe mark).
  const old = store.messages.get(notification)!;
  await store.updateMessage(notification, {
    attempts: 1,
    first_attempt_at: "2026-12-21T05:00:00Z",
    next_attempt_at: "2026-12-21T05:01:00Z",
    last_error: "timeout: the provider did not answer within 10 seconds. (It may have accepted it; retries reuse the same idempotency key)",
    subject: "New complaint",
    from_header: old.from_header ?? "office@janatardipak.com",
  });

  await processDueMessages(deps);
  const blocked = store.messages.get(notification)!;
  assert.equal(blocked.status, "failed");
  assert.match(blocked.last_error ?? "", /earlier attempt/);
  assert.equal(store.messages.get(receipt)!.status, "sent", "the receipt had never been attempted, so Brevo sends it");
  assert.deepEqual(
    brevo.calls.map((e) => e.to[0]),
    ["citizen@example.com"]
  );
});

test("Retry by an administrator is a deliberate fresh send through Brevo", async () => {
  const { store, brevo, deps } = setup();
  const { receipt } = await queueReceiptAndNotification(store);
  brevo.respond(timeout);
  await deliverMessage(deps, receipt);
  assert.equal(store.messages.get(receipt)!.status, "failed");

  assert.equal(await requeueMessage(store, store.messages.get(receipt)!, store.clock()), true);
  assert.equal((await deliverMessage(deps, receipt, { force: true })).status, "sent");
  assert.equal(brevo.delivered.length, 1);
});

test("with no provider configured, messages are skipped with a reason that names BREVO_API_KEY", async () => {
  const { store, deps } = setup();
  const { notification } = await queueReceiptAndNotification(store);
  assert.equal((await deliverMessage({ ...deps, send: null }, notification)).status, "skipped");
  assert.match(store.messages.get(notification)!.last_error ?? "", /BREVO_API_KEY/);
});

test("delivery logs never contain recipient addresses or message content", async () => {
  const { store, brevo, deps } = setup();
  const { receipt, notification } = await queueReceiptAndNotification(store);
  brevo.respond(timeout, badKey);
  const lines: string[] = [];
  const original = { error: console.error, warn: console.warn, log: console.log };
  console.error = console.warn = console.log = (...args: unknown[]) => {
    lines.push(args.map(String).join(" "));
  };
  try {
    const { deliverMessages } = await import("@/lib/email/outbox");
    await deliverMessages(deps, [receipt, notification]);
  } finally {
    Object.assign(console, original);
  }
  const all = lines.join("\n");
  assert.ok(!all.includes("citizen@example.com") && !all.includes("dipak@example.org"), all);
  assert.ok(!/received your complaint/i.test(all), "no subject or body in logs");
});
