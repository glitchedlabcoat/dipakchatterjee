// Feature D: storing received mail (de-duplication, the verified-domain
// filter), forward-only delivery status, and safe HTML. Brevo's own
// payloads and routes are covered in email-brevo-inbound.test.ts and
// email-brevo-webhook.test.ts.
import { test } from "node:test";
import assert from "node:assert/strict";

const { MemoryStore } = await import("@/tests/unit/helpers/memory-store");
const { applyDeliveryUpdate, ingestReceived, cleanFilename, cleanMessageId } = await import("@/lib/email/inbound");
const { sanitizeEmailHtml, htmlToText } = await import("@/lib/email/sanitize");

type Parsed = Parameters<typeof ingestReceived>[1];

const received = (patch: Partial<Parsed> = {}): Parsed => ({
  providerEmailId: "brevo_4ef9a417-02e9-4d39-ad75-9611e0fcc33c",
  from: { name: "Ram Kumar", address: "ram@example.com" },
  to: ["office@reply.janatardipak.com"],
  cc: [],
  subject: "Road repair",
  messageId: "<abc-123@mail.example.com>",
  receivedAt: "2026-12-21T06:59:00.000Z",
  attachments: [],
  body: { text: "The road is broken.", html: null, truncated: false, replyTo: [] },
  ...patch,
});

test("helpers clean file names and keep only a strict Message-ID", () => {
  assert.equal(cleanFilename("../../etc/passwd"), "passwd");
  assert.equal(cleanFilename(42), "attachment");
  assert.equal(cleanMessageId("<abc-123@mail.example.com>"), "<abc-123@mail.example.com>");
  assert.equal(cleanMessageId("<a@b>\r\nBcc: x@evil.com"), null);
});

test("received mail is stored once per provider id, with its body, and only for the verified domain", async () => {
  const store = new MemoryStore();
  const first = await ingestReceived(store, received(), "janatardipak.com");
  const again = await ingestReceived(store, received(), "janatardipak.com");
  assert.equal(first.status, "stored");
  assert.equal(again.status, "duplicate");
  assert.equal(store.inbound.size, 1);
  const row = [...store.inbound.values()][0];
  assert.equal(row.body_status, "fetched", "the body arrives with the webhook; nothing is downloaded later");
  assert.equal(row.text_body, "The road is broken.");

  const other = received({ providerEmailId: "brevo_other-1", to: ["someone@another-site.com"] });
  assert.equal((await ingestReceived(store, other, "janatardipak.com")).status, "ignored");
  const sub = received({ providerEmailId: "brevo_sub-1", to: ["help@inbox.janatardipak.com"] });
  assert.equal((await ingestReceived(store, sub, "janatardipak.com")).status, "stored");
  assert.equal((await ingestReceived(store, received({ providerEmailId: "brevo_x" }), null)).status, "ignored");
});

const update = (status: Parameters<typeof applyDeliveryUpdate>[1]["status"], at: string, providerId = "1.2@smtp-relay.mailin.fr") => ({
  providerId,
  status,
  eventName: status,
  at,
});

test("delivery updates move status forward only, and ignore unknown ids", async () => {
  const store = new MemoryStore();
  const { id } = await store.insertMessage({ kind: "test", dedupeKey: "t1", toAddresses: ["a@example.com"] });
  await store.updateMessage(id, { status: "sent", provider_message_id: "1.2@smtp-relay.mailin.fr" });

  assert.equal(await applyDeliveryUpdate(store, update("delivered", "2026-12-21T07:00:00Z")), "updated");
  assert.equal(store.messages.get(id)!.status, "delivered");
  assert.equal(await applyDeliveryUpdate(store, update("delivered", "2026-12-21T07:00:00Z")), "ignored");
  assert.equal(await applyDeliveryUpdate(store, update("delivery_delayed", "2026-12-21T06:00:00Z")), "ignored");
  assert.equal(store.messages.get(id)!.status, "delivered");
  assert.equal(await applyDeliveryUpdate(store, update("complained", "2026-12-21T08:00:00Z")), "updated");
  assert.equal(store.messages.get(id)!.status, "complained");
  assert.equal(await applyDeliveryUpdate(store, update("delivered", "2026-12-21T09:00:00Z", "unknown@smtp-relay.mailin.fr")), "ignored");
});

test("a failure report is stored in Brevo's name with its reason", async () => {
  const store = new MemoryStore();
  const { id } = await store.insertMessage({ kind: "test", dedupeKey: "t2", toAddresses: ["a@example.com"] });
  await store.updateMessage(id, { status: "sent", provider_message_id: "1.2@smtp-relay.mailin.fr" });
  await applyDeliveryUpdate(store, { ...update("bounced", "2026-12-21T07:00:00Z"), eventName: "hard bounce", reason: "mailbox unknown" });
  assert.equal(store.messages.get(id)!.last_error, "Brevo reported: hard bounce (mailbox unknown)");
});

test("sanitizer removes scripts, handlers, forms, frames, CSS urls and remote images", () => {
  const dirty = `
    <script>alert(1)</script><style>body{background:url(https://t.example/p.gif)}</style>
    <p onclick="steal()" style="color:red;background-image:url(https://t.example/x)">Hello <b>there</b></p>
    <a href="javascript:alert(1)">bad</a> <a href="https://example.org/page" target="_self">good</a>
    <img src="https://tracker.example/pixel.gif"><img src="data:image/png;base64,iVBORw0KGgo=" alt="inline">
    <img src="data:image/svg+xml;base64,PHN2Zz4=">
    <iframe src="https://evil.example"></iframe><form action="https://evil.example"><input name="pw"></form>
    <svg><script>alert(2)</script></svg><meta http-equiv="refresh" content="0;url=https://evil.example">`;
  const { html, blockedImages } = sanitizeEmailHtml(dirty);
  for (const forbidden of [/<script/i, /alert\(/, /onclick/i, /javascript:/i, /<iframe/i, /<form/i, /<input/i, /url\(/i, /tracker\.example/, /<svg/i, /<meta/i, /<style/i, /svg\+xml/]) {
    assert.doesNotMatch(html, forbidden);
  }
  assert.match(html, /color:red/);
  assert.match(html, /<a href="https:\/\/example\.org\/page" title="https:\/\/example\.org\/page" target="_blank" rel="noopener noreferrer nofollow">good<\/a>/);
  assert.match(html, /src="data:image\/png;base64,iVBORw0KGgo="/);
  assert.equal(blockedImages, 2);
});

test("htmlToText gives readable text without markup", () => {
  assert.equal(htmlToText("<p>Hello&nbsp;<b>Ram</b></p><p>Line&amp;two<br>three</p><script>x()</script>"), "Hello Ram\nLine&two\nthree");
});
