// Receiving mail through Brevo's inbound parsing (/api/webhooks/brevo/inbound):
// off without a token, the token checked before anything is parsed, off
// again (acknowledged, nothing stored) until BREVO_INBOUND_ENABLED=true,
// only mail for the site's domain kept, stored once per Brevo id with its
// body, attachments as metadata only, and nothing from the payload in the
// logs. Next.js and the database are mocked; nothing leaves the process.
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mockModule } from "@/tests/unit/helpers/mock-module";

const TOKEN = randomBytes(32).toString("hex");
const SENDER = "ram.prasad@example.com";
const UUID = "1a825d56-029b-4a41-b8e4-61670463431b";
const DOWNLOAD_TOKEN = "download-token-must-never-be-stored";

process.env.BREVO_FROM_EMAIL = "Dipak Chatterjee <office@janatardipak.com>";
process.env.BREVO_API_KEY = "xkeysib-TEST-not-real";

const { MemoryStore } = await import("@/tests/unit/helpers/memory-store");
let runtime: { store: InstanceType<typeof MemoryStore> };

mockModule("next/server", {
  NextResponse: { json: (body: unknown, init?: ResponseInit) => Response.json(body, init) },
});
mockModule("@/lib/email/runtime", { createEmailRuntime: () => runtime });

const route = await import("@/app/api/webhooks/brevo/inbound/route");
const config = await import("@/lib/email/config");

function fresh(enabled = true) {
  const store = new MemoryStore();
  runtime = { store };
  process.env.BREVO_WEBHOOK_TOKEN = TOKEN;
  if (enabled) process.env.BREVO_INBOUND_ENABLED = "true";
  else delete process.env.BREVO_INBOUND_ENABLED;
  return store;
}

// Shaped like the example in Brevo's inbound parsing docs.
function item(extra: Record<string, unknown> = {}) {
  return {
    Uuid: [UUID],
    MessageId: "<CAN0zNmMsj_test@mail.example.com>",
    InReplyTo: null,
    From: { Name: "Ram Prasad", Address: SENDER },
    To: [{ Name: null, Address: "office@reply.janatardipak.com" }],
    Recipients: ["office@reply.janatardipak.com"],
    Cc: [{ Name: "Shyam", Address: "shyam@example.com" }],
    ReplyTo: { Name: null, Address: "ram.replies@example.com" },
    SentAtDate: "Mon, 1 Jan 2001 10:00:00 +0000",
    Subject: "Road repair near the school",
    RawHtmlBody: "<p>The road near the school is <b>broken</b>.</p>",
    RawTextBody: "The road near the school is broken.",
    ExtractedMarkdownMessage: "The road near the school is **broken**.",
    ExtractedMarkdownSignature: null,
    SpamScore: 1.2,
    Attachments: [
      { Name: "../../photo of road.jpg", ContentType: "image/jpeg", ContentLength: 52344, ContentID: null, DownloadToken: DOWNLOAD_TOKEN },
      { Name: "logo.png", ContentType: "image/png", ContentLength: 1200, ContentID: "logo@inline", DownloadToken: DOWNLOAD_TOKEN },
    ],
    Headers: { "Message-ID": "<CAN0zNmMsj_test@mail.example.com>", Received: ["by mx", "by relay"] },
    ...extra,
  };
}

function post(body: unknown, opts: { token?: string | null; raw?: string; length?: string } = {}) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  const token = opts.token === undefined ? TOKEN : opts.token;
  if (token !== null) headers["x-webhook-token"] = token;
  if (opts.length) headers["content-length"] = opts.length;
  return route.POST(
    new Request("https://janatardipak.com/api/webhooks/brevo/inbound", {
      method: "POST",
      headers,
      body: opts.raw ?? JSON.stringify(body),
    })
  );
}

const rows = (store: InstanceType<typeof MemoryStore>) => [...store.inbound.values()];

test("the route is off (404) until BREVO_WEBHOOK_TOKEN is set", async () => {
  fresh();
  delete process.env.BREVO_WEBHOOK_TOKEN;
  assert.equal((await post({ items: [item()] })).status, 404);
});

test("a missing or wrong token gets 401 and stores nothing", async () => {
  const store = fresh();
  for (const token of [null, "", "wrong", `${TOKEN}x`]) {
    assert.equal((await post({ items: [item()] }, { token })).status, 401);
  }
  assert.equal(rows(store).length, 0);
});

test("while BREVO_INBOUND_ENABLED isn't 'true', mail is acknowledged and dropped", async () => {
  const store = fresh(false);
  const res = await post({ items: [item()] });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, ignored: "receiving is turned off" });
  assert.equal(rows(store).length, 0);
});

test("a received message is stored once, with its body, and attachments as metadata only", async () => {
  const store = fresh();
  const before = Date.now();
  const res = await post({ items: [item()] });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, stored: 1, duplicate: 0, ignored: 0 });

  const [row] = rows(store);
  assert.equal(row.provider_email_id, `brevo_${UUID}`);
  assert.equal(row.from_address, SENDER);
  assert.equal(row.from_name, "Ram Prasad");
  assert.deepEqual(row.to_addresses, ["office@reply.janatardipak.com"]);
  assert.deepEqual(row.cc_addresses, ["shyam@example.com"]);
  assert.deepEqual(row.reply_to_addresses, ["ram.replies@example.com"]);
  assert.equal(row.subject, "Road repair near the school");
  assert.equal(row.message_id, "<CAN0zNmMsj_test@mail.example.com>");
  assert.equal(row.text_body, "The road near the school is broken.");
  assert.equal(row.html_body, "<p>The road near the school is <b>broken</b>.</p>");
  assert.equal(row.body_status, "fetched", "the body came with the webhook; nothing to download");
  assert.equal(row.body_truncated, false);
  assert.ok(Date.parse(row.received_at) >= before - 1000, "received_at is when it arrived, not the sender's Date header");
  assert.deepEqual(row.attachments, [
    { id: "", filename: "photo of road.jpg", contentType: "image/jpeg", size: 52344, inline: false },
    { id: "logo@inline", filename: "logo.png", contentType: "image/png", size: 1200, inline: true },
  ]);
  assert.ok(!JSON.stringify(row).includes(DOWNLOAD_TOKEN), "download tokens are never stored");

  // Brevo retrying the same delivery doesn't store it twice.
  assert.deepEqual(await (await post({ items: [item()] })).json(), { ok: true, stored: 0, duplicate: 1, ignored: 0 });
  assert.equal(rows(store).length, 1);
  assert.equal(rows(store)[0].body_status, "fetched", "the body came with the webhook; nothing is downloaded later");
});

test("only mail for the site's domain is kept; a Bcc'd copy counts through Recipients", async () => {
  const store = fresh();
  const bcc = item({
    Uuid: ["2b825d56-029b-4a41-b8e4-61670463431c"],
    To: [{ Name: null, Address: "someone@example.net" }],
    Recipients: [{ Name: null, Address: "office@reply.janatardipak.com" }],
  });
  const elsewhere = item({
    Uuid: ["3c825d56-029b-4a41-b8e4-61670463431d"],
    To: [{ Name: null, Address: "someone@example.net" }],
    Recipients: ["someone@example.net"],
  });
  assert.deepEqual(await (await post({ items: [bcc, elsewhere] })).json(), { ok: true, stored: 1, duplicate: 0, ignored: 1 });
  assert.equal(rows(store).length, 1);
});

test("malformed bodies are refused and malformed items ignored", async () => {
  const store = fresh();
  assert.equal((await post(null, { raw: "{not json" })).status, 400);
  assert.equal((await post({ notItems: [] })).status, 400);
  assert.equal((await post([item()])).status, 400);
  const res = await post({
    items: [
      null,
      "text",
      item({ From: { Name: "x", Address: "not-an-address" } }),
      item({ From: null }),
      item({ Uuid: ["bad id with spaces"], MessageId: null }),
      item({ Uuid: [], MessageId: null }),
      item({ To: [], Recipients: [] }),
    ],
  });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, stored: 0, duplicate: 0, ignored: 7 });
  assert.equal(rows(store).length, 0);
});

test("without a usable Uuid, the Message-ID identifies the message, so a retry still collapses", async () => {
  const store = fresh();
  const noUuid = item({ Uuid: undefined });
  await post({ items: [noUuid] });
  await post({ items: [noUuid] });
  assert.equal(rows(store).length, 1);
  assert.match(rows(store)[0].provider_email_id, /^brevo_m_[0-9a-f]{40}$/);
});

test("header-like values are cleaned: a bad Message-ID is dropped, control characters leave the subject", async () => {
  const store = fresh();
  await post({ items: [item({ MessageId: "<a@b>\r\nBcc: victim@example.org", Subject: "Hi\r\nBcc: x@example.org" })] });
  const [row] = rows(store);
  assert.equal(row.message_id, null);
  assert.ok(!/[\r\n]/.test(row.subject ?? ""));
});

test("a Message-ID without angle brackets is accepted in its bracketed form", async () => {
  const store = fresh();
  await post({ items: [item({ MessageId: "plain-id@mail.example.com" })] });
  assert.equal(rows(store)[0].message_id, "<plain-id@mail.example.com>");
});

test("very long bodies are shortened and flagged", async () => {
  const store = fresh();
  const { MAX_TEXT_BODY } = await import("@/lib/email/inbound");
  await post({ items: [item({ RawTextBody: "a".repeat(MAX_TEXT_BODY + 10), RawHtmlBody: null })] });
  const [row] = rows(store);
  assert.equal(row.text_body?.length, MAX_TEXT_BODY);
  assert.equal(row.html_body, null);
  assert.equal(row.body_truncated, true);
});

test("oversized requests are refused", async () => {
  fresh();
  assert.equal((await post(null, { raw: "{}", length: String(6 * 1024 * 1024) })).status, 413);
  assert.equal((await post(null, { raw: `{"items":[],"pad":"${"x".repeat(6 * 1024 * 1024)}"}` })).status, 413);
});

test("nothing from the payload or the token reaches the logs", async () => {
  fresh();
  const lines: string[] = [];
  const original = { error: console.error, warn: console.warn, log: console.log, info: console.info };
  console.error = console.warn = console.log = console.info = (...args: unknown[]) => {
    lines.push(args.map(String).join(" "));
  };
  try {
    await post({ items: [item(), item({ From: null })] });
    await post({ items: [item()] }, { token: "wrong" });
    await post(null, { raw: "{not json" });
  } finally {
    Object.assign(console, original);
  }
  const all = lines.join("\n");
  for (const secret of [SENDER, TOKEN, "Road repair", "broken", DOWNLOAD_TOKEN]) {
    assert.ok(!all.includes(secret), `logged: ${secret}`);
  }
});

test("receiving is on only when BREVO_INBOUND_ENABLED is exactly 'true'", () => {
  fresh(true);
  assert.equal(config.isInboundEnabled(), true);
  assert.equal(config.getProviderStatus().inboundEnabled, true);
  for (const value of ["TRUE", "1", "yes", " "]) {
    process.env.BREVO_INBOUND_ENABLED = value;
    assert.equal(config.isInboundEnabled(), false, value);
  }
  fresh(false);
  assert.equal(config.isInboundEnabled(), false);
  assert.equal(config.getProviderStatus().inboundEnabled, false);
});

test("each request leaves one fixed log line (no payload, address or token), so the token can be checked before receiving is on", async () => {
  const capture = async (run: () => Promise<unknown>) => {
    const lines: string[] = [];
    const original = { error: console.error, warn: console.warn, log: console.log, info: console.info };
    console.error = console.warn = console.log = console.info = (...args: unknown[]) => {
      lines.push(args.map(String).join(" "));
    };
    try {
      await run();
    } finally {
      Object.assign(console, original);
    }
    return lines;
  };

  fresh(false);
  assert.deepEqual(await capture(() => post({ items: [item()] }, { token: "wrong" })), [
    "[brevo-inbound] 401: the webhook token was missing or wrong; nothing stored",
  ]);
  assert.deepEqual(await capture(() => post({ items: [item()] })), [
    "[brevo-inbound] token verified; receiving is off (BREVO_INBOUND_ENABLED), so nothing was stored",
  ]);
  fresh(true);
  assert.deepEqual(await capture(() => post({ items: [item(), item({ From: null })] })), [
    "[brevo-inbound] token verified; stored 1, duplicate 0, ignored 1",
  ]);
});
