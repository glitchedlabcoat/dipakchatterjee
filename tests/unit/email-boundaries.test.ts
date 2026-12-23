// The public edges of the email system: the webhook routes that exist,
// the cron route and the admin server actions (authorization, validation,
// duplicate protection, no secrets in responses), plus the Supabase
// store's query filters. Next.js, the admin guard and the database are
// mocked; nothing leaves the process.
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { mockModule } from "@/tests/unit/helpers/mock-module";

const WEBHOOK_TOKEN = "brevo-webhook-token-must-never-appear-0123456789";
const API_KEY = "xkeysib-TEST-SECRET-must-never-appear";
const CRON = "cron-secret-must-never-appear";
process.env.BREVO_FROM_EMAIL = "Dipak Chatterjee <office@janatardipak.com>";
process.env.BREVO_API_KEY = API_KEY;
process.env.CRON_SECRET = CRON;
process.env.BREVO_WEBHOOK_TOKEN = WEBHOOK_TOKEN;

const { MemoryStore } = await import("@/tests/unit/helpers/memory-store");
const { FakeSender } = await import("@/tests/unit/helpers/fake-sender");

type Runtime = { store: InstanceType<typeof MemoryStore>; send: InstanceType<typeof FakeSender>["send"] };
let runtime: Runtime;
let sender: InstanceType<typeof FakeSender>;
function fresh(settings: Record<string, unknown> = {}) {
  const store = new MemoryStore({ settings: { officeNotificationEmail: "dipak@example.org", ...settings } });
  sender = new FakeSender();
  runtime = { store, send: sender.send };
  return store;
}
fresh();

const afterQueue: (() => unknown)[] = [];
// "owner": the ADMIN profile. "admin": a USER-role profile, i.e. any other
// dashboard administrator. "noprofile": signed in to Supabase but no
// dashboard profile (requireAdmin throws Forbidden). "anon": no session.
let viewer: "owner" | "admin" | "noprofile" | "anon" = "owner";
const guard = (ownerOnly: boolean) => async () => {
  if (ownerOnly) ownerGuardCalls += 1;
  if (viewer === "anon") throw new Error("Unauthorized");
  if (viewer === "noprofile") throw new Error("Forbidden");
  if (ownerOnly && viewer !== "owner") throw new Error("Forbidden");
  const email = viewer === "owner" ? "owner@example.org" : "colleague@example.org";
  return { supabase: {}, user: { id: "00000000-0000-4000-8000-000000000001", email } };
};
let ownerGuardCalls = 0;
const upserts: unknown[] = [];
const deletedMedia: { bucket: string; path: string }[] = [];
const MEDIA_HOST = "https://media.example.org";

mockModule("next/server", {
  NextResponse: { json: (body: unknown, init?: ResponseInit) => Response.json(body, init) },
  after: (fn: () => unknown) => void afterQueue.push(fn),
});
mockModule("next/cache", { revalidatePath: () => undefined });
mockModule("@/lib/email/runtime", { createEmailRuntime: () => runtime });
mockModule("@/lib/admin-guard", { requireAdmin: guard(false), requireOwner: guard(true), requireProfile: guard(false) });
mockModule("@/lib/activity-log", { logDashboardActivity: async () => undefined });
// The email logo lives in the public media bucket (Admin > Emails > Appearance).
mockModule("@/lib/r2", { r2PublicUrl: (key: string) => `${MEDIA_HOST}/${key}` });
mockModule("@/lib/storage-delete", {
  deleteStoredMedia: async (_client: unknown, bucket: string, path: string) => void deletedMedia.push({ bucket, path }),
});
// What the database answers an upsert; a test can make it a missing-column error.
let upsertReply: (row: Record<string, unknown>) => { error: unknown } = () => ({ error: null });
mockModule("@/utils/supabase/admin", {
  createServiceClient: () => ({
    from: (table: string) => ({
      upsert: async (row: Record<string, unknown>) => {
        upserts.push({ table, row });
        return upsertReply(row);
      },
    }),
  }),
});

const cron = await import("@/app/api/cron/email/route");
const actions = await import("@/app/admin/(protected)/emails/actions");

const secretsIn = (value: unknown) => {
  const text = JSON.stringify(value);
  return [API_KEY, CRON, WEBHOOK_TOKEN].some((s) => text.includes(s));
};

// --- Webhooks ----------------------------------------------------------------

test("Brevo is the only email provider with webhook routes", () => {
  assert.deepEqual(readdirSync("app/api/webhooks").sort(), ["brevo"]);
  assert.deepEqual(
    readdirSync("app/api/webhooks/brevo", { recursive: true }).map(String).map((p) => p.replace(/\\/g, "/")).sort(),
    ["inbound", "inbound/route.ts", "route.ts"]
  );
});

// --- Cron ----------------------------------------------------------------------

test("cron: 404 without CRON_SECRET, 401 with a wrong token, counts only on success", async () => {
  fresh();
  delete process.env.CRON_SECRET;
  assert.equal((await cron.GET(new Request("https://x/api/cron/email"))).status, 404);
  process.env.CRON_SECRET = CRON;
  const wrong = new Request("https://x/api/cron/email", { headers: { authorization: "Bearer nope" } });
  assert.equal((await cron.POST(wrong)).status, 401);
  const ok = await cron.POST(new Request("https://x/api/cron/email", { headers: { authorization: `Bearer ${CRON}` } }));
  assert.equal(ok.status, 200);
  const body = await ok.json();
  assert.deepEqual(Object.keys(body).sort(), ["errors", "outbox", "purged", "reminder"]);
  assert.equal(secretsIn(body), false);
});

// --- Admin actions -------------------------------------------------------------

const settingsInput = {
  senderName: "Dipak Chatterjee",
  senderAddress: "",
  replyTo: "",
  officeNotificationEmail: "dipak@example.org",
  citizenConfirmationEnabled: true,
  officeNotificationEnabled: true,
  remindersEnabled: true,
  schedule: { frequency: "weekly" as const, time: "09:00", timezone: "Asia/Kolkata", weekday: 1, monthDay: 1, interval: 7, startDate: "2026-10-17" },
};

const appearanceInput = {
  logoEnabled: true,
  logo: null,
  logoSize: "medium" as const,
  logoAlign: "left" as const,
  showBrandName: true,
  headerColor: "#151F33",
  accentColor: "#C1832B",
  footerText: "",
  showWebsiteLink: false,
};

/** One call of every exported Emails action, against fresh fixtures. */
async function callEveryAction(store: InstanceType<typeof MemoryStore>) {
  const { id: inboundId } = await store.insertInbound({ provider_email_id: `p-${randomUUID()}`, from_address: "ram@example.com", received_at: new Date().toISOString() });
  const { id: failedId } = await store.insertMessage({
    kind: "test",
    dedupeKey: `f-${randomUUID()}`,
    toAddresses: ["a@example.com"],
    status: "skipped",
    fromHeader: "office@janatardipak.com",
    subject: "Test",
    bodyText: "Test",
    bodyHtml: "<p>Test</p>",
  });
  const { id: draftId } = await store.insertMessage({ kind: "compose", dedupeKey: `compose:${randomUUID()}`, toAddresses: ["a@example.com"], status: "draft", subject: "Draft", bodyText: "Body" });
  const { id: sentId } = await store.insertMessage({ kind: "compose", dedupeKey: `compose:${randomUUID()}`, toAddresses: ["a@example.com"] });
  await store.updateMessage(sentId, { status: "sent", sent_at: new Date().toISOString() });
  return {
    saveEmailSettings: await actions.saveEmailSettings(settingsInput),
    saveEmailAppearance: await actions.saveEmailAppearance(appearanceInput),
    sendTestEmail: await actions.sendTestEmail(),
    saveDraft: await actions.saveDraft({ requestId: randomUUID(), to: "b@example.com", subject: "New draft", body: "Text" }),
    sendComposedEmail: await actions.sendComposedEmail({ requestId: randomUUID(), to: "a@example.com", subject: "Hi", body: "Hello" }),
    sendReply: await actions.sendReply({ requestId: randomUUID(), inboundId, body: "Hello" }),
    setInboundRead: await actions.setInboundRead({ id: inboundId, isRead: true }),
    retryEmailMessage: await actions.retryEmailMessage({ id: failedId }),
    moveToTrash: await actions.moveToTrash({ id: sentId, type: "message" }),
    restoreFromTrash: await actions.restoreFromTrash({ id: sentId, type: "message" }),
    moveDraftToTrash: await actions.moveToTrash({ id: draftId, type: "message" }),
    moveInboundToTrash: await actions.moveToTrash({ id: inboundId, type: "inbound" }),
  };
}

test("every Emails action is covered here (no unlisted action can skip the access checks)", async () => {
  const listed = ["saveEmailSettings", "saveEmailAppearance", "sendTestEmail", "saveDraft", "sendComposedEmail", "sendReply", "setInboundRead", "retryEmailMessage", "moveToTrash", "restoreFromTrash"];
  const exported = Object.entries(actions).filter(([, v]) => typeof v === "function").map(([k]) => k).sort();
  assert.deepEqual(exported, [...listed].sort());
});

test("unauthenticated callers and accounts without a dashboard profile can't use any Emails action", async () => {
  for (const who of ["anon", "noprofile"] as const) {
    const store = fresh();
    upserts.length = 0;
    const before = { messages: store.messageList().length };
    viewer = who;
    let results: Record<string, { ok: boolean; error?: string }>;
    try {
      results = await callEveryAction(store);
    } finally {
      viewer = "owner";
    }
    for (const [name, r] of Object.entries(results)) {
      assert.equal(r.ok, false, `${who}: ${name} must be refused`);
      assert.match(r.error ?? "", who === "anon" ? /session has expired/ : /doesn't have access/, `${who}: ${name}`);
    }
    assert.equal(sender.calls.length, 0, `${who}: nothing sent`);
    assert.equal(upserts.length, 0, `${who}: no settings written`);
    // Only the fixtures callEveryAction itself inserted exist; nothing was trashed, read or queued.
    assert.equal(store.messageList().length, before.messages + 3);
    assert.ok(store.messageList().every((m) => m.trashed_at === null));
    assert.ok([...store.inbound.values()].every((m) => !m.is_read && m.trashed_at === null));
  }
});

test("every dashboard administrator (not just the ADMIN owner) has full access to the Emails section", async () => {
  const store = fresh();
  upserts.length = 0;
  ownerGuardCalls = 0;
  viewer = "admin";
  let results: Record<string, { ok: boolean; error?: string }>;
  try {
    results = await callEveryAction(store);
  } finally {
    viewer = "owner";
  }
  for (const [name, r] of Object.entries(results)) assert.equal(r.ok, true, `${name}: ${r.error ?? ""}`);
  assert.equal(ownerGuardCalls, 0, "no Emails action uses the owner-only guard");
  assert.equal(upserts.length, 2, "settings and appearance saved");
  // Test email goes to the signed-in administrator's own address.
  assert.ok(sender.calls.some((c) => c.email.to.length === 1 && c.email.to[0] === "colleague@example.org"));
});

test("composer validates recipients and content, sends once per draft, and never echoes secrets", async () => {
  const store = fresh();
  const base = { requestId: randomUUID(), to: "a@example.com", subject: "Meeting", body: "Hello" };
  const invalid = [
    { ...base, to: "not-an-email" },
    { ...base, to: Array.from({ length: 11 }, (_, i) => `u${i}@example.com`).join(",") },
    { ...base, subject: "   " },
    { ...base, body: "" },
    { ...base, body: "x".repeat(20_001) },
    { ...base, requestId: "not-a-uuid" },
  ];
  for (const input of invalid) {
    const r = await actions.sendComposedEmail(input);
    assert.equal(r.ok, false, JSON.stringify(input).slice(0, 80));
  }
  assert.equal(sender.calls.length, 0);

  const ok = await actions.sendComposedEmail({ ...base, to: "a@example.com, B@example.com", subject: "Line\r\nBcc: evil@x.com" });
  assert.equal(ok.ok, true);
  assert.equal(ok.ok && ok.status, "sent", "reported as sent only after Brevo accepted it");
  assert.equal(ok.ok && ok.recipients, 2);
  assert.equal(sender.calls[0].email.subject, "Line Bcc: evil@x.com");
  assert.deepEqual(sender.calls[0].email.to, ["a@example.com", "B@example.com"]);

  const again = await actions.sendComposedEmail({ ...base, to: "a@example.com, B@example.com" });
  assert.equal(again.ok, false);
  assert.equal(sender.calls.length, 1, "a resubmitted draft is not sent twice");
  assert.equal(store.messageList().length, 1);
  assert.equal(secretsIn([ok, again]), false);
});

test("reply threads on a valid Message-ID and drops an injected one", async () => {
  const store = fresh();
  const good = await store.insertInbound({
    provider_email_id: "p-good",
    from_address: "ram@example.com",
    reply_to_addresses: ["reply@example.com"],
    subject: "Road repair",
    message_id: "<abc@mail.example.com>",
    received_at: new Date().toISOString(),
  });
  const r1 = await actions.sendReply({ requestId: randomUUID(), inboundId: good.id, body: "We are looking into it." });
  assert.deepEqual(r1, { ok: true, status: "sent", to: "reply@example.com" });
  assert.equal(sender.calls[0].email.subject, "Re: Road repair");
  assert.deepEqual(sender.calls[0].email.headers, { "In-Reply-To": "<abc@mail.example.com>", References: "<abc@mail.example.com>" });

  const bad = await store.insertInbound({
    provider_email_id: "p-bad",
    from_address: "x@example.com",
    message_id: "<a@b>\r\nBcc: victim@example.com",
    received_at: new Date().toISOString(),
  });
  await actions.sendReply({ requestId: randomUUID(), inboundId: bad.id, body: "Hi" });
  assert.equal(sender.calls[1].email.headers, null);
  assert.deepEqual(sender.calls[1].email.to, ["x@example.com"]);
});

test("settings save validates, records the schedule change time, and returns no secrets", async () => {
  fresh({ persisted: true });
  upserts.length = 0;
  const bad = await actions.saveEmailSettings({ ...settingsInput, senderAddress: "me@gmail.com" });
  assert.equal(bad.ok, false);
  assert.equal(upserts.length, 0);

  const ok = await actions.saveEmailSettings(settingsInput);
  assert.equal(ok.ok, true);
  assert.equal(upserts.length, 1);
  const row = (upserts[0] as { row: Record<string, unknown> }).row;
  assert.equal(row.reminders_enabled, true);
  assert.equal(row.office_notification_email, "dipak@example.org");
  assert.ok(Date.now() - Date.parse(String(row.reminder_schedule_updated_at)) < 5000);
  assert.equal(secretsIn([ok, row]), false);
});

test("appearance save: structured values only, the logo must come from the media bucket, and a replaced logo is deleted", async () => {
  fresh();
  upserts.length = 0;
  deletedMedia.length = 0;
  const logo = (name: string) => ({
    url: `${MEDIA_HOST}/site-media/email-logo/${name}`,
    path: `site-media/email-logo/${name}`,
    width: 300,
    height: 100,
  });
  const refused = [
    { ...appearanceInput, headerColor: "navy" },
    { ...appearanceInput, accentColor: "#12345" },
    { ...appearanceInput, headerColor: "#151F33;background:url(x)" },
    { ...appearanceInput, footerText: "x".repeat(301) },
    { ...appearanceInput, logoSize: "huge" },
    { ...appearanceInput, logoAlign: "right" },
    { ...appearanceInput, logoEnabled: "no" },
    { ...appearanceInput, logo: { ...logo("a.png"), url: "http://media.example.org/site-media/email-logo/a.png" } },
    { ...appearanceInput, logo: { ...logo("a.png"), path: "site-media/other/a.png", url: `${MEDIA_HOST}/site-media/other/a.png` } },
    { ...appearanceInput, logo: { ...logo("a.svg") } },
    { ...appearanceInput, logo: { ...logo("a.png"), url: "https://evil.example.com/site-media/email-logo/a.png" } },
  ];
  for (const input of refused) {
    const r = await actions.saveEmailAppearance(input as Parameters<typeof actions.saveEmailAppearance>[0]);
    assert.equal(r.ok, false, JSON.stringify(input));
  }
  assert.equal(upserts.length, 0, "nothing written for a refused value");

  const first = await actions.saveEmailAppearance({
    ...appearanceInput,
    logo: logo("first.png"),
    headerColor: "#0b3d2e",
    footerText: "  Office of\r\nDipak Chatterjee  ",
    showWebsiteLink: true,
  });
  assert.equal(first.ok, true);
  const row = (upserts[0] as { table: string; row: Record<string, unknown> }).row;
  assert.equal((upserts[0] as { table: string }).table, "email_settings");
  assert.equal(row.id, "default");
  assert.equal(row.appearance_logo_path, "site-media/email-logo/first.png");
  assert.equal(row.appearance_header_color, "#0B3D2E");
  assert.equal(row.appearance_accent_color, null, "a default colour is stored as null");
  assert.equal(row.appearance_footer_text, "Office of\nDipak Chatterjee");
  assert.equal(row.appearance_show_website_link, true);
  assert.equal(row.appearance_logo_enabled, true);
  assert.equal(row.appearance_logo_align, null, "left is the default");
  assert.deepEqual(deletedMedia, [], "no previous logo to delete");

  // Replacing the saved logo deletes the old file from the bucket.
  fresh({ appearance: { ...(first.ok ? first.appearance : appearanceInput), logo: logo("first.png") } });
  const second = await actions.saveEmailAppearance({ ...appearanceInput, logo: logo("second.png") });
  assert.equal(second.ok, true);
  assert.deepEqual(deletedMedia, [{ bucket: "site-media", path: "site-media/email-logo/first.png" }]);
});

test("before the logo-controls migration: the defaults still save, turning the logo off or centring it is refused", async () => {
  fresh();
  upserts.length = 0;
  upsertReply = (row) =>
    "appearance_logo_enabled" in row
      ? { error: { code: "PGRST204", message: "Could not find the 'appearance_logo_align' column of 'email_settings' in the schema cache" } }
      : { error: null };
  try {
    const ok = await actions.saveEmailAppearance({ ...appearanceInput, headerColor: "#0B3D2E" });
    assert.equal(ok.ok, true, JSON.stringify(ok));
    assert.equal(upserts.length, 2, "tried with the new columns, then without");
    const retried = (upserts[1] as { row: Record<string, unknown> }).row;
    assert.equal("appearance_logo_enabled" in retried || "appearance_logo_align" in retried, false);
    assert.equal(retried.appearance_header_color, "#0B3D2E", "everything else is saved");

    for (const input of [{ ...appearanceInput, logoEnabled: false }, { ...appearanceInput, logoAlign: "center" as const }]) {
      upserts.length = 0;
      const refused = await actions.saveEmailAppearance(input);
      assert.equal(refused.ok, false);
      assert.match(refused.ok ? "" : refused.error, /20261223020000_email_logo_controls\.sql/);
      assert.equal(upserts.length, 1, "no retry that would silently drop the choice");
    }
  } finally {
    upsertReply = () => ({ error: null });
  }
});

test("test email goes only to the signed-in administrator's own address", async () => {
  fresh();
  const r = await actions.sendTestEmail();
  assert.deepEqual(r, { ok: true, to: "owner@example.org", provider: "Brevo" });
  assert.deepEqual(sender.calls[0].email.to, ["owner@example.org"]);
});

// --- Supabase store query shape -----------------------------------------------

test("the Supabase store applies the unresolved/claim/dedupe rules in its queries", async () => {
  const { createSupabaseEmailStore } = await import("@/lib/email/store");
  const calls: unknown[][] = [];
  const result = { data: [], count: 0, error: null };
  const builder: Record<string, unknown> = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === "then") return (resolve: (v: unknown) => void) => resolve(result);
        return (...args: unknown[]) => {
          calls.push([prop, ...args]);
          return builder;
        };
      },
    }
  );
  const db = { from: (table: string) => (calls.push(["from", table]), builder) };
  const store = createSupabaseEmailStore(db as never);

  const now = new Date().toISOString();
  await store.listUnresolvedComplaints(now, 50);
  assert.deepEqual(calls.slice(0, 7).map((c) => c[0]), ["from", "select", "neq", "eq", "gt", "order", "limit"]);
  assert.deepEqual(calls[2], ["neq", "status", "resolved"]);
  assert.deepEqual(calls[3], ["eq", "is_expired", false]);
  assert.deepEqual(calls[4], ["gt", "expires_at", now]);

  calls.length = 0;
  await store.claimMessage({ id: "m1", status: "pending", attempts: 2 } as never, { status: "sending" });
  assert.deepEqual(calls.filter((c) => c[0] === "eq"), [["eq", "id", "m1"], ["eq", "status", "pending"], ["eq", "attempts", 2]]);

  calls.length = 0;
  (result as { data: unknown }).data = [{ id: "new" }];
  await store.insertMessage({ kind: "test", dedupeKey: "k", toAddresses: [] });
  const upsert = calls.find((c) => c[0] === "upsert");
  assert.deepEqual(upsert?.[2], { onConflict: "dedupe_key", ignoreDuplicates: true });
});
