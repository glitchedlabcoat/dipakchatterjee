// The Brevo delivery-status webhook (/api/webhooks/brevo): off without a
// token, bearer-token authentication before anything is parsed, a size
// limit, single and batched events, status that only moves forward, and
// nothing from the payload in the logs. Next.js and the database are
// mocked; nothing leaves the process.
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mockModule } from "@/tests/unit/helpers/mock-module";

const TOKEN = randomBytes(32).toString("hex");
const RECIPIENT = "citizen@example.org";

const { MemoryStore } = await import("@/tests/unit/helpers/memory-store");
let runtime: { store: InstanceType<typeof MemoryStore> };

mockModule("next/server", {
  NextResponse: { json: (body: unknown, init?: ResponseInit) => Response.json(body, init) },
});
mockModule("@/lib/email/runtime", { createEmailRuntime: () => runtime });

const webhook = await import("@/app/api/webhooks/brevo/route");

async function fresh() {
  const store = new MemoryStore();
  runtime = { store };
  process.env.BREVO_WEBHOOK_TOKEN = TOKEN;
  const { id } = await store.insertMessage({ kind: "complaint_receipt", dedupeKey: "r1", toAddresses: [RECIPIENT] });
  await store.updateMessage(id, { status: "sent", provider_message_id: "202612211200.111@smtp-relay.mailin.fr" });
  return { store, id };
}

function event(name: string, extra: Record<string, unknown> = {}) {
  return {
    event: name,
    email: RECIPIENT,
    id: 7,
    date: "2026-12-21 18:00:00",
    "message-id": "<202612211200.111@smtp-relay.mailin.fr>",
    ts_event: 1797860000,
    subject: "We have received your complaint REF-1A2B3C4D",
    ...extra,
  };
}

function post(body: unknown, opts: { auth?: string | null; tokenHeader?: string; raw?: string; length?: string } = {}) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  const auth = opts.auth === undefined ? `Bearer ${TOKEN}` : opts.auth;
  if (auth !== null) headers.authorization = auth;
  if (opts.tokenHeader !== undefined) headers["x-webhook-token"] = opts.tokenHeader;
  if (opts.length) headers["content-length"] = opts.length;
  return webhook.POST(
    new Request("https://janatardipak.com/api/webhooks/brevo", {
      method: "POST",
      headers,
      body: opts.raw ?? JSON.stringify(body),
    })
  );
}

test("the route is off (404) until BREVO_WEBHOOK_TOKEN is set, and a short token doesn't count", async () => {
  await fresh();
  delete process.env.BREVO_WEBHOOK_TOKEN;
  assert.equal((await post(event("delivered"))).status, 404);
  process.env.BREVO_WEBHOOK_TOKEN = "short";
  assert.equal((await post(event("delivered"), { auth: "Bearer short" })).status, 404);
});

test("a missing or wrong token gets 401 and changes nothing", async () => {
  const { store, id } = await fresh();
  for (const auth of [null, "Bearer wrong-token", `Basic ${TOKEN}`, `Bearer ${TOKEN}x`, TOKEN]) {
    const res = await post(event("delivered"), { auth });
    assert.equal(res.status, 401, `auth: ${auth === null ? "none" : auth.slice(0, 12)}`);
  }
  assert.equal(store.messages.get(id)!.status, "sent");
});

test("the token may instead come in X-Webhook-Token (Brevo's documented custom headers)", async () => {
  const { store, id } = await fresh();
  assert.equal((await post(event("deferred"), { auth: null, tokenHeader: "wrong" })).status, 401);
  assert.equal((await post(event("deferred"), { auth: null, tokenHeader: "" })).status, 401);
  assert.equal(store.messages.get(id)!.status, "sent");
  assert.equal((await post(event("deferred"), { auth: null, tokenHeader: TOKEN })).status, 200);
  assert.equal(store.messages.get(id)!.status, "delivery_delayed");
});

test("the event time comes from ts_event, then ts (both seconds); ts_epoch is not trusted", async () => {
  const { store, id } = await fresh();
  await post(event("deferred", { ts_event: undefined, ts: 1797861000 }));
  assert.equal(store.messages.get(id)!.last_event_at, new Date(1797861000 * 1000).toISOString());
  const before = Date.now();
  await post(event("delivered", { ts_event: undefined, ts_epoch: 1797862000 }));
  assert.ok(Date.parse(store.messages.get(id)!.last_event_at!) >= before - 1000, "falls back to the time it arrived");
});

test("oversized and malformed bodies are refused after authentication", async () => {
  const { store, id } = await fresh();
  assert.equal((await post(null, { raw: "x".repeat(300 * 1024) })).status, 413);
  assert.equal((await post(null, { raw: "{}", length: String(300 * 1024) })).status, 413);
  assert.equal((await post(null, { raw: "{not json" })).status, 400);
  assert.equal((await post(null, { raw: "\"just a string\"" })).status, 400);
  assert.equal(store.messages.get(id)!.status, "sent");
});

test("delivered marks the message delivered; a repeat or a late 'deferred' doesn't move it back", async () => {
  const { store, id } = await fresh();
  const res = await post(event("delivered"));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, updated: 1, ignored: 0 });
  assert.equal(store.messages.get(id)!.status, "delivered");
  assert.equal(store.messages.get(id)!.last_event_at, new Date(1797860000 * 1000).toISOString());

  assert.deepEqual(await (await post(event("delivered"))).json(), { ok: true, updated: 0, ignored: 1 });
  assert.deepEqual(await (await post(event("deferred"))).json(), { ok: true, updated: 0, ignored: 1 });
  assert.equal(store.messages.get(id)!.status, "delivered");
});

test("batched events are applied in order; the message id matches with or without angle brackets", async () => {
  const { store, id } = await fresh();
  const bare = { "message-id": "202612211200.111@smtp-relay.mailin.fr" };
  const res = await post([event("request"), event("soft_bounce", bare), event("delivered"), event("spam", bare)]);
  assert.deepEqual(await res.json(), { ok: true, updated: 3, ignored: 1 });
  assert.equal(store.messages.get(id)!.status, "complained");
});

test("each Brevo outcome maps to the matching status, with the reason masked", async () => {
  const cases: [string, string][] = [
    ["deferred", "delivery_delayed"],
    ["soft_bounce", "delivery_delayed"],
    ["delivered", "delivered"],
    ["hard_bounce", "bounced"],
    ["invalid_email", "bounced"],
    ["blocked", "suppressed"],
    ["spam", "complained"],
    ["error", "failed"],
  ];
  for (const [name, status] of cases) {
    const { store, id } = await fresh();
    await post(event(name, { reason: `550 5.1.1 <${RECIPIENT}>: mailbox not found` }));
    const row = store.messages.get(id)!;
    assert.equal(row.status, status, name);
    if (["bounced", "suppressed", "failed"].includes(status)) {
      assert.match(row.last_error ?? "", new RegExp(`^Brevo reported: ${name.replace("_", " ")}`), name);
      assert.ok(!(row.last_error ?? "").includes(RECIPIENT), `${name}: address masked`);
    }
  }
});

test("opens, clicks, unsubscribes, unknown messages and malformed events are acknowledged and ignored", async () => {
  const { store, id } = await fresh();
  const res = await post([
    event("opened"),
    event("unique_opened"),
    event("click"),
    event("unsubscribed"),
    event("delivered", { "message-id": "<999@smtp-relay.mailin.fr>" }),
    event("delivered", { "message-id": "4ef9a417-02e9-4d39-ad75-9611e0fcc33c" }),
    event("delivered", { "message-id": 42 }),
    event("delivered", { "message-id": "a b@c d" }),
    { event: "delivered" },
    "delivered",
    null,
  ]);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, updated: 0, ignored: 11 });
  assert.equal(store.messages.get(id)!.status, "sent");
});

test("a Brevo event can't touch a message the previous email provider accepted", async () => {
  const { store } = await fresh();
  const { id } = await store.insertMessage({ kind: "test", dedupeKey: "t1", toAddresses: [RECIPIENT] });
  await store.updateMessage(id, { status: "sent", provider_message_id: "4ef9a417-02e9-4d39-ad75-9611e0fcc33c" });
  await post(event("hard_bounce", { "message-id": "4ef9a417-02e9-4d39-ad75-9611e0fcc33c" }));
  assert.equal(store.messages.get(id)!.status, "sent");
});

test("nothing from the payload or the token reaches the logs", async () => {
  await fresh();
  const lines: string[] = [];
  const original = { error: console.error, warn: console.warn, log: console.log, info: console.info };
  console.error = console.warn = console.log = console.info = (...args: unknown[]) => {
    lines.push(args.map(String).join(" "));
  };
  try {
    await post([event("hard_bounce", { reason: "mailbox full" }), event("opened")]);
    await post(event("delivered"), { auth: "Bearer wrong" });
    await post(null, { raw: "{not json" });
  } finally {
    Object.assign(console, original);
  }
  const all = lines.join("\n");
  for (const secret of [RECIPIENT, TOKEN, "REF-1A2B3C4D", "mailbox full", "smtp-relay"]) {
    assert.ok(!all.includes(secret), `logged: ${secret}`);
  }
});
