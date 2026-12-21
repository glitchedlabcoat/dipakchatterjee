// Admin > Emails with Brevo as the provider: New Message, Reply, Retry and
// the test email, through the real server actions and outbox. Brevo has no
// idempotency key, so the fake delivers every accepted call; a message
// whose outcome is unknown must not be sent again without a person.
// Next.js, the admin guard and the database are mocked; nothing leaves
// the process.
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mockModule } from "@/tests/unit/helpers/mock-module";
import type { OutgoingEmail, SendResult } from "@/lib/email/transport";

process.env.RESEND_FROM_EMAIL = "Dipak Chatterjee <office@janatardipak.com>";

const { MemoryStore } = await import("@/tests/unit/helpers/memory-store");

class FakeBrevo {
  calls: OutgoingEmail[] = [];
  private script: SendResult[] = [];
  private n = 0;
  respond(...results: SendResult[]) {
    this.script.push(...results);
  }
  send = async (email: OutgoingEmail): Promise<SendResult> => {
    this.calls.push(email);
    return this.script.shift() ?? { ok: true, id: `msg${++this.n}@smtp-relay.mailin.fr` };
  };
}

type Runtime = {
  store: InstanceType<typeof MemoryStore>;
  send: FakeBrevo["send"] | null;
  provider: "brevo";
  idempotentRetries: false;
  fetchReceived: null;
};
let runtime: Runtime;
let brevo: FakeBrevo;
function fresh() {
  const store = new MemoryStore({ settings: { officeNotificationEmail: "dipak@example.org" } });
  brevo = new FakeBrevo();
  runtime = { store, send: brevo.send, provider: "brevo", idempotentRetries: false, fetchReceived: null };
  return store;
}
fresh();

const ADMIN = { id: "00000000-0000-4000-8000-0000000000aa", email: "colleague@example.org" };
mockModule("next/server", { NextResponse: { json: (b: unknown, i?: ResponseInit) => Response.json(b, i) }, after: () => undefined });
mockModule("next/cache", { revalidatePath: () => undefined });
mockModule("@/lib/email/runtime", { createEmailRuntime: () => runtime });
mockModule("@/lib/admin-guard", {
  requireAdmin: async () => ({ supabase: {}, user: ADMIN }),
  requireOwner: async () => {
    throw new Error("the Emails section must not use the owner-only guard");
  },
  requireProfile: async () => ({ supabase: {}, user: ADMIN, profile: { is_admin: false } }),
});
mockModule("@/lib/activity-log", { logDashboardActivity: async () => undefined });
mockModule("@/utils/supabase/admin", { createServiceClient: () => ({}) });

const actions = await import("@/app/admin/(protected)/emails/actions");
const { processDueMessages } = await import("@/lib/email/outbox");

const timeout: SendResult = { ok: false, retryable: false, outcomeUnknown: true, status: null, code: "timeout", message: "Brevo did not answer within 10 seconds." };

test("New Message goes out through Brevo once, from the configured sender", async () => {
  const store = fresh();
  const r = await actions.sendComposedEmail({ requestId: randomUUID(), to: "a@example.com, b@example.com", subject: "Road repair update", body: "Work starts on Monday." });
  assert.equal(r.ok && r.status, "sent");
  assert.equal(brevo.calls.length, 1);
  const [email] = brevo.calls;
  assert.equal(email.from, "\"Dipak Chatterjee\" <office@janatardipak.com>");
  assert.deepEqual(email.to, ["a@example.com", "b@example.com"]);
  assert.equal(email.subject, "Road repair update");
  assert.match(email.text, /Work starts on Monday\./);
  const row = store.messageList()[0];
  assert.equal(row.status, "sent");
  assert.equal(row.provider_message_id, "msg1@smtp-relay.mailin.fr");
});

test("a Brevo timeout is reported honestly, stays in the Outbox, and is only resent by an explicit Retry", async () => {
  const store = fresh();
  brevo.respond(timeout);
  const r = await actions.sendComposedEmail({ requestId: randomUUID(), to: "a@example.com", subject: "Notice", body: "Hello." });
  assert.equal(r.ok, false, "never reported as sent");
  assert.match(r.ok ? "" : r.error, /may have accepted it/);
  const row = store.messageList()[0];
  assert.equal(row.status, "failed");

  // The scheduler leaves it alone: Brevo may have delivered it already.
  await processDueMessages(runtime);
  assert.equal(brevo.calls.length, 1);

  // An administrator who checked Brevo's log can send it again, once.
  const retried = await actions.retryEmailMessage({ id: row.id });
  assert.deepEqual(retried, { ok: true, status: "sent" });
  assert.equal(brevo.calls.length, 2);
});

test("a reply goes through Brevo to the right address (threading headers are kept on the row)", async () => {
  const store = fresh();
  const inbound = await store.insertInbound({
    provider_email_id: "p-good",
    from_address: "ram@example.com",
    reply_to_addresses: ["reply@example.com"],
    subject: "Road repair",
    message_id: "<abc@mail.example.com>",
    received_at: new Date().toISOString(),
  });
  const r = await actions.sendReply({ requestId: randomUUID(), inboundId: inbound.id, body: "We are looking into it." });
  assert.deepEqual(r, { ok: true, status: "sent", to: "reply@example.com" });
  assert.equal(brevo.calls[0].subject, "Re: Road repair");
  assert.deepEqual(brevo.calls[0].to, ["reply@example.com"]);
});

test("the test email goes only to the signed-in administrator and names Brevo", async () => {
  fresh();
  const r = await actions.sendTestEmail();
  assert.deepEqual(r, { ok: true, to: ADMIN.email, provider: "Brevo" });
  assert.deepEqual(brevo.calls[0].to, [ADMIN.email]);
  assert.match(brevo.calls[0].text, /sending through Brevo works/);
});

test("without BREVO_API_KEY (no provider) nothing is queued and the reason names it", async () => {
  const store = fresh();
  runtime.send = null;
  const r = await actions.sendComposedEmail({ requestId: randomUUID(), to: "a@example.com", subject: "x", body: "y" });
  assert.equal(r.ok, false);
  assert.match(r.ok ? "" : r.error, /BREVO_API_KEY/);
  assert.equal(store.messageList().length, 0);
  const t = await actions.sendTestEmail();
  assert.match(t.ok ? "" : t.error, /BREVO_API_KEY/);
});
