// The admin login code (2FA) delivered through Brevo: what is sent, the
// new-code cooldown, expiry, attempts and one-time use, and that a provider
// failure fails closed without leaking the code, the address or the key.
// Supabase is a tiny in-memory stand-in; fetch is mocked, so nothing
// reaches Brevo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mockModule } from "@/tests/unit/helpers/mock-module";
import { randomBytes } from "node:crypto";

// A throwaway key for hashing codes in this test only.
process.env.APP_ENCRYPTION_KEY = randomBytes(32).toString("hex");

const ADMIN_EMAIL = "owner@example.org";
const KEY = "xkeysib-TEST-not-real";

type Row = Record<string, unknown>;
const tables: Record<string, Row[]> = { admin_otp_codes: [], profiles: [] };
let nextId = 1;

// Just enough of the supabase-js query builder for lib/otp-login.ts.
function from(table: string) {
  const filters: [string, unknown][] = [];
  let action: "select" | "delete" | "update" = "select";
  let patch: Row = {};
  let desc = false;
  let max = Infinity;
  const rows = () => tables[table].filter((r) => filters.every(([k, v]) => r[k] === v));
  const run = () => {
    if (action === "delete") {
      const gone = new Set(rows());
      tables[table] = tables[table].filter((r) => !gone.has(r));
      return { data: null, error: null };
    }
    if (action === "update") {
      for (const r of rows()) Object.assign(r, patch);
      return { data: null, error: null };
    }
    const sorted = [...rows()].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)) * (desc ? -1 : 1));
    return { data: sorted.slice(0, max), error: null };
  };
  const builder = {
    select: () => builder,
    eq: (k: string, v: unknown) => (filters.push([k, v]), builder),
    order: (_k: string, o: { ascending: boolean }) => ((desc = !o.ascending), builder),
    limit: (n: number) => ((max = n), builder),
    maybeSingle: async () => ({ data: (run().data as Row[])[0] ?? null, error: null }),
    single: async () => ({ data: (run().data as Row[])[0] ?? null, error: null }),
    delete: () => ((action = "delete"), builder),
    update: (p: Row) => ((action = "update"), (patch = p), builder),
    insert: async (row: Row) => {
      tables[table].push({ id: `row-${nextId++}`, attempts: 0, created_at: new Date().toISOString(), ...row });
      return { data: null, error: null };
    },
    then: (resolve: (v: unknown) => void) => resolve(run()),
  };
  return builder;
}
mockModule("@/utils/supabase/admin", { createServiceClient: () => ({ from }) });

const { requestLoginOtp, verifyLoginOtp } = await import("@/lib/otp-login");
const { OTP_MAX_ATTEMPTS } = await import("@/lib/otp");

type Sent = { url: string; headers: Record<string, string>; body: { to: { email: string }[]; subject: string; textContent: string; sender: { email: string } } };
let sent: Sent[] = [];
let answer: () => Response = () => new Response(JSON.stringify({ messageId: "<otp@smtp-relay.mailin.fr>" }), { status: 201 });
globalThis.fetch = (async (url: string, init: RequestInit) => {
  sent.push({ url, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) });
  return answer();
}) as unknown as typeof fetch;

function reset(userId: string) {
  tables.admin_otp_codes = tables.admin_otp_codes.filter((r) => r.user_id !== userId);
  tables.profiles = [{ id: "admin", is_admin: true, email: ADMIN_EMAIL, phone: null }];
  sent = [];
  answer = () => new Response(JSON.stringify({ messageId: "<otp@smtp-relay.mailin.fr>" }), { status: 201 });
  process.env.BREVO_API_KEY = KEY;
  process.env.BREVO_FROM_EMAIL = "Dipak Chatterjee <office@janatardipak.com>";
}

function codeFrom(subject: string): string {
  return /^(\d+) is your/.exec(subject)?.[1] ?? "";
}

test("the login code goes to the admin's address through Brevo and is stored only as a hash", async () => {
  reset("u1");
  assert.deepEqual(await requestLoginOtp("u1"), { status: "sent" });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, "https://api.brevo.com/v3/smtp/email");
  assert.equal(sent[0].headers["api-key"], KEY);
  assert.deepEqual(sent[0].body.to, [{ email: ADMIN_EMAIL }]);
  assert.equal(sent[0].body.sender.email, "office@janatardipak.com");
  const code = codeFrom(sent[0].body.subject);
  assert.match(code, /^\d{6}$/);
  assert.ok(sent[0].body.textContent.includes(code));

  const stored = tables.admin_otp_codes.find((r) => r.user_id === "u1")!;
  assert.ok(stored.code_hash && stored.code_hash !== code, "never stored in plain text");
  assert.deepEqual(await verifyLoginOtp("u1", code), { ok: true });
  assert.deepEqual(await verifyLoginOtp("u1", code), { ok: false, reason: "not_found" }, "one-time use");
});

test("a second request inside the cooldown sends nothing", async () => {
  reset("u2");
  await requestLoginOtp("u2");
  const again = await requestLoginOtp("u2");
  assert.equal(again.status, "cooldown");
  assert.equal(sent.length, 1);
});

test("wrong codes count attempts, and an expired code is refused", async () => {
  reset("u3");
  await requestLoginOtp("u3");
  const code = codeFrom(sent[0].body.subject);
  const wrong = code === "000000" ? "111111" : "000000";
  for (let i = 0; i < OTP_MAX_ATTEMPTS; i++) assert.equal((await verifyLoginOtp("u3", wrong)).ok, false);
  assert.deepEqual(await verifyLoginOtp("u3", code), { ok: false, reason: "too_many_attempts" });

  reset("u4");
  await requestLoginOtp("u4");
  const row = tables.admin_otp_codes.find((r) => r.user_id === "u4")!;
  row.expires_at = new Date(Date.now() - 1000).toISOString();
  assert.deepEqual(await verifyLoginOtp("u4", codeFrom(sent[0].body.subject)), { ok: false, reason: "expired" });
});

test("if Brevo refuses, login fails closed and nothing sensitive reaches the logs", async () => {
  reset("u5");
  answer = () => new Response(JSON.stringify({ code: "unauthorized", message: `Key not found for ${ADMIN_EMAIL}` }), { status: 401 });
  const lines: string[] = [];
  const original = { error: console.error, warn: console.warn, log: console.log };
  console.error = console.warn = console.log = (...args: unknown[]) => {
    lines.push(args.map(String).join(" "));
  };
  try {
    await assert.rejects(requestLoginOtp("u5"), /Could not send the login code/);
  } finally {
    Object.assign(console, original);
  }
  const code = codeFrom(sent[0].body.subject);
  const all = lines.join("\n");
  assert.match(all, /Brevo unauthorized/);
  assert.ok(!all.includes(code), "the code is never logged");
  assert.ok(!all.includes(ADMIN_EMAIL), "the address is masked");
  assert.ok(!all.includes(KEY), "the key is never logged");
});

test("in production with no provider configured, login fails closed and the code is not logged", async () => {
  reset("u6");
  delete process.env.BREVO_API_KEY;
  const env = process.env as Record<string, string | undefined>;
  const nodeEnv = env.NODE_ENV;
  env.NODE_ENV = "production";
  const lines: string[] = [];
  const original = { error: console.error, warn: console.warn, log: console.log };
  console.error = console.warn = console.log = (...args: unknown[]) => {
    lines.push(args.map(String).join(" "));
  };
  try {
    await assert.rejects(requestLoginOtp("u6"), /not configured/);
  } finally {
    Object.assign(console, original);
    env.NODE_ENV = nodeEnv;
  }
  assert.equal(sent.length, 0);
  assert.ok(!/login code is: \d/.test(lines.join("\n")));
});

test("in production with a Brevo key but no BREVO_FROM_EMAIL, login also fails closed and nothing is sent", async () => {
  reset("u7");
  delete process.env.BREVO_FROM_EMAIL;
  const env = process.env as Record<string, string | undefined>;
  const nodeEnv = env.NODE_ENV;
  env.NODE_ENV = "production";
  const lines: string[] = [];
  const original = { error: console.error, warn: console.warn, log: console.log };
  console.error = console.warn = console.log = (...args: unknown[]) => {
    lines.push(args.map(String).join(" "));
  };
  try {
    await assert.rejects(requestLoginOtp("u7"), /not configured/);
  } finally {
    Object.assign(console, original);
    env.NODE_ENV = nodeEnv;
  }
  assert.equal(sent.length, 0, "no request reaches Brevo, or anywhere else");
  assert.ok(!/login code is: \d/.test(lines.join("\n")));
});
