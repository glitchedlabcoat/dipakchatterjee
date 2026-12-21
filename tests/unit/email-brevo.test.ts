// The Brevo transport: request mapping, how each answer is classified
// (above all which failures are safe to retry, since Brevo documents no
// idempotency key), and which provider the site uses. fetch is mocked:
// nothing here reaches Brevo.
import { test } from "node:test";
import assert from "node:assert/strict";

const { sendBrevoEmail, BREVO_SEND_URL } = await import("@/lib/email/brevo");
const { getTransport, providerOfMessageId, redactEmails } = await import("@/lib/email/transport");

type Call = { url: string; init: RequestInit };

function fakeFetch(answer: Response | (() => never)) {
  const calls: Call[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    if (typeof answer === "function") answer();
    return answer as Response;
  }) as unknown as typeof fetch;
  return { calls, impl };
}

function json(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
}

const EMAIL = {
  from: "Dipak Chatterjee <office@janatardipak.com>",
  to: ["citizen@example.com"],
  subject: "We received your complaint (REF-1A2B3C4D)",
  html: "<p>Hello</p>",
  text: "Hello",
  replyTo: "Office <office.reply@example.org>",
  headers: { "In-Reply-To": "<abc@mail.example>", "X-Entity-Ref-ID": "42" },
  tags: [{ name: "kind", value: "complaint_receipt" }],
};

test("maps the message onto Brevo's send API, with the key only in the api-key header", async () => {
  const { calls, impl } = fakeFetch(json(201, { messageId: "<202612211234.5678@smtp-relay.mailin.fr>" }));
  const result = await sendBrevoEmail("xkeysib-test", EMAIL, impl);

  assert.deepEqual(result, { ok: true, id: "202612211234.5678@smtp-relay.mailin.fr" });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, BREVO_SEND_URL);
  assert.equal(calls[0].init.method, "POST");
  const headers = calls[0].init.headers as Record<string, string>;
  assert.equal(headers["api-key"], "xkeysib-test");
  assert.equal(headers["Content-Type"], "application/json");
  assert.ok(headers["User-Agent"]);
  assert.equal(headers.Authorization, undefined);
  assert.equal(headers["Idempotency-Key"], undefined, "Brevo documents no idempotency key; none is sent");

  const body = JSON.parse(String(calls[0].init.body));
  assert.deepEqual(body.sender, { name: "Dipak Chatterjee", email: "office@janatardipak.com" });
  assert.deepEqual(body.to, [{ email: "citizen@example.com" }]);
  assert.deepEqual(body.replyTo, { email: "office.reply@example.org", name: "Office" });
  assert.equal(body.subject, EMAIL.subject);
  assert.equal(body.htmlContent, EMAIL.html);
  assert.equal(body.textContent, EMAIL.text);
  assert.deepEqual(body.tags, ["complaint_receipt"]);
  // Brevo: "Standard email headers are not supported" in `headers`; only custom X- headers are passed.
  assert.deepEqual(body.headers, { "X-Entity-Ref-ID": "42" });
  assert.ok(!JSON.stringify(body).includes("xkeysib"), "the key never goes into the body");
});

test("a sender without a display name and no reply-to are mapped cleanly", async () => {
  const { calls, impl } = fakeFetch(json(201, { messageId: "<a@b>" }));
  await sendBrevoEmail("k", { ...EMAIL, from: "office@janatardipak.com", replyTo: null, headers: null, tags: [] }, impl);
  const body = JSON.parse(String(calls[0].init.body));
  assert.deepEqual(body.sender, { email: "office@janatardipak.com" });
  assert.equal(body.replyTo, undefined);
  assert.equal(body.headers, undefined);
  assert.equal(body.tags, undefined);
});

test("a 2xx without a message id is still an acceptance (no id to record)", async () => {
  const { impl } = fakeFetch(json(201, {}));
  assert.deepEqual(await sendBrevoEmail("k", EMAIL, impl), { ok: true, id: "" });
});

test("429 is a definite refusal: safe to retry, after Brevo's reset time", async () => {
  const { impl } = fakeFetch(json(429, { code: "too_many_requests", message: "Rate limit" }, { "x-sib-ratelimit-reset": "12" }));
  const result = await sendBrevoEmail("k", EMAIL, impl);
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.retryable, true);
  assert.equal(result.outcomeUnknown, false);
  assert.equal(result.retryAfterMs, 12_000);
  assert.equal(result.status, 429);
});

test("400, 401, 402 and 403 are permanent and keep Brevo's error code", async () => {
  for (const [status, code] of [
    [400, "invalid_parameter"],
    [401, "unauthorized"],
    [402, "not_enough_credits"],
    [403, "permission_denied"],
  ] as const) {
    const { impl } = fakeFetch(json(status, { code, message: `refused for someone@example.com (${status})` }));
    const result = await sendBrevoEmail("k", EMAIL, impl);
    assert.equal(result.ok, false);
    if (result.ok) continue;
    assert.equal(result.retryable, false, String(status));
    assert.equal(result.outcomeUnknown, false, String(status));
    assert.equal(result.code, code);
    assert.ok(!result.message.includes("someone@example.com"), "addresses in Brevo's message are redacted");
  }
});

test("5xx, a timeout or a dropped connection: outcome unknown and NOT retryable (no idempotency)", async () => {
  const server = await sendBrevoEmail("k", EMAIL, fakeFetch(json(502, { code: "bad_gateway", message: "upstream" })).impl);
  assert.equal(server.ok, false);
  if (!server.ok) {
    assert.equal(server.outcomeUnknown, true);
    assert.equal(server.retryable, false);
  }

  const timeout = await sendBrevoEmail(
    "k",
    EMAIL,
    fakeFetch(() => {
      throw Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" });
    }).impl
  );
  assert.equal(timeout.ok, false);
  if (!timeout.ok) {
    assert.equal(timeout.code, "timeout");
    assert.equal(timeout.outcomeUnknown, true);
    assert.equal(timeout.retryable, false);
  }

  const reset = await sendBrevoEmail(
    "k",
    EMAIL,
    fakeFetch(() => {
      throw new TypeError("fetch failed", { cause: Object.assign(new Error("socket hang up"), { code: "ECONNRESET" }) });
    }).impl
  );
  assert.equal(reset.ok, false);
  if (!reset.ok) {
    assert.equal(reset.outcomeUnknown, true);
    assert.equal(reset.retryable, false);
  }
});

test("a connection that was never made (DNS, refused) is a definite non-send: safe to retry", async () => {
  for (const code of ["ENOTFOUND", "ECONNREFUSED", "EAI_AGAIN"]) {
    const result = await sendBrevoEmail(
      "k",
      EMAIL,
      fakeFetch(() => {
        throw new TypeError("fetch failed", { cause: Object.assign(new Error(code), { code }) });
      }).impl
    );
    assert.equal(result.ok, false);
    if (result.ok) continue;
    assert.equal(result.retryable, true, code);
    assert.equal(result.outcomeUnknown, false, code);
  }
});

test("the provider follows the environment: Brevo when its key is set, Resend otherwise, none without either", () => {
  const saved = { b: process.env.BREVO_API_KEY, r: process.env.RESEND_API_KEY };
  try {
    process.env.BREVO_API_KEY = "xkeysib-test";
    process.env.RESEND_API_KEY = "re_test";
    const brevo = getTransport();
    assert.equal(brevo?.provider, "brevo");
    assert.equal(brevo?.idempotentRetries, false);

    delete process.env.BREVO_API_KEY;
    const resend = getTransport();
    assert.equal(resend?.provider, "resend");
    assert.equal(resend?.idempotentRetries, true);

    delete process.env.RESEND_API_KEY;
    assert.equal(getTransport(), null);
  } finally {
    if (saved.b === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = saved.b;
    if (saved.r === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = saved.r;
  }
});

test("a stored message id tells which provider accepted it", () => {
  assert.equal(providerOfMessageId("202612211234.5678@smtp-relay.mailin.fr"), "brevo");
  assert.equal(providerOfMessageId("4ef9a417-02e9-4d39-ad75-9611e0fcc33c"), "resend");
  assert.equal(providerOfMessageId(null), null);
  assert.equal(providerOfMessageId(""), null);
});

test("redactEmails masks every address in a provider message", () => {
  assert.equal(redactEmails("bad: a.person@example.com, b@x.org"), "bad: a.•••@example.com, b•••@x.org");
});
