// The admin login code (2FA) delivered through Brevo: who it goes to (the
// account signing in, never the owner on everyone's behalf), the sender,
// the new-code cooldown, expiry, attempts and one-time use, and that a
// provider failure fails closed without leaking the code, the address or
// the key.
// Supabase is a tiny in-memory stand-in; fetch is mocked, so nothing
// reaches Brevo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mockModule } from "@/tests/unit/helpers/mock-module";
import { randomBytes } from "node:crypto";

// A throwaway key for hashing codes in this test only.
process.env.APP_ENCRYPTION_KEY = randomBytes(32).toString("hex");

const ADMIN_EMAIL = "signing-in@example.org";
const OWNER_EMAIL = "owner@example.org";
const KEY = "xkeysib-TEST-not-real";

type Row = Record<string, unknown>;
// email_settings holds the saved email appearance (Admin > Emails > Appearance).
const tables: Record<string, Row[]> = { admin_otp_codes: [], profiles: [], email_settings: [] };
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

type Sent = {
  url: string;
  headers: Record<string, string>;
  body: { to: { email: string }[]; subject: string; textContent: string; htmlContent: string; sender: { email: string } };
};
let sent: Sent[] = [];
let answer: () => Response = () => new Response(JSON.stringify({ messageId: "<otp@smtp-relay.mailin.fr>" }), { status: 201 });
globalThis.fetch = (async (url: string, init: RequestInit) => {
  sent.push({ url, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) });
  return answer();
}) as unknown as typeof fetch;

function reset(userId: string) {
  tables.admin_otp_codes = tables.admin_otp_codes.filter((r) => r.user_id !== userId);
  // The signing-in account plus the site owner, whose inbox must stay out of it.
  tables.profiles = [
    { id: "owner", is_admin: true, email: OWNER_EMAIL, phone: null },
    { id: userId, is_admin: false, email: ADMIN_EMAIL, phone: null },
  ];
  sent = [];
  tables.email_settings = [];
  answer = () => new Response(JSON.stringify({ messageId: "<otp@smtp-relay.mailin.fr>" }), { status: 201 });
  process.env.BREVO_API_KEY = KEY;
  process.env.BREVO_FROM_EMAIL = "Dipak Chatterjee <mail@janatardipak.com>";
}

function codeFrom(subject: string): string {
  return /^(\d+) is your/.exec(subject)?.[1] ?? "";
}

test("the login code goes to the signing-in admin's own address through Brevo and is stored only as a hash", async () => {
  reset("u1");
  assert.deepEqual(await requestLoginOtp("u1"), { status: "sent" });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, "https://api.brevo.com/v3/smtp/email");
  assert.equal(sent[0].headers["api-key"], KEY);
  assert.deepEqual(sent[0].body.to, [{ email: ADMIN_EMAIL }]);
  assert.deepEqual(sent[0].body.sender, { name: "Dipak Chatterjee", email: "mail@janatardipak.com" });
  const code = codeFrom(sent[0].body.subject);
  assert.match(code, /^\d{6}$/);
  assert.ok(sent[0].body.textContent.includes(code));

  const stored = tables.admin_otp_codes.find((r) => r.user_id === "u1")!;
  assert.ok(stored.code_hash && stored.code_hash !== code, "never stored in plain text");
  assert.deepEqual(await verifyLoginOtp("u1", code), { ok: true });
  assert.deepEqual(await verifyLoginOtp("u1", code), { ok: false, reason: "not_found" }, "one-time use");
});

test("each admin gets their own code: two accounts signing in, two inboxes, the owner's untouched", async () => {
  reset("u8");
  tables.profiles.push({ id: "u9", is_admin: true, email: "second-admin@example.org", phone: null });
  await requestLoginOtp("u8", "u8-login@example.org");
  await requestLoginOtp("u9", "u9-login@example.org");
  assert.deepEqual(
    sent.map((m) => m.body.to),
    [[{ email: ADMIN_EMAIL }], [{ email: "second-admin@example.org" }]]
  );
  assert.ok(!JSON.stringify(sent).includes(OWNER_EMAIL), "nothing goes to the owner for someone else's sign-in");
});

test("the owner signing in gets the owner's code", async () => {
  reset("u10");
  await requestLoginOtp("owner", "owner-login@example.org");
  assert.deepEqual(sent[0].body.to, [{ email: OWNER_EMAIL }]);
});

test("with no email on the profile, the code goes to the address the account signs in with", async () => {
  reset("u11");
  tables.profiles = tables.profiles.map((r) => (r.id === "u11" ? { ...r, email: null } : r));
  assert.deepEqual(await requestLoginOtp("u11", "login-address@example.org"), { status: "sent" });
  assert.deepEqual(sent[0].body.to, [{ email: "login-address@example.org" }]);

  reset("u12");
  tables.profiles = tables.profiles.filter((r) => r.id !== "u12");
  assert.deepEqual(await requestLoginOtp("u12", "no-profile@example.org"), { status: "sent" });
  assert.deepEqual(sent[0].body.to, [{ email: "no-profile@example.org" }]);
});

test("with no address anywhere there is nowhere to send a code (the existing fail-safe)", async () => {
  reset("u13");
  tables.profiles = tables.profiles.filter((r) => r.id !== "u13");
  assert.deepEqual(await requestLoginOtp("u13", null), { status: "skipped" });
  assert.deepEqual(await requestLoginOtp("u13"), { status: "skipped" });
  assert.equal(sent.length, 0);
});

test("the code is from \"Dipak Chatterjee\" even when BREVO_FROM_EMAIL is a bare address", async () => {
  reset("u14");
  process.env.BREVO_FROM_EMAIL = "mail@janatardipak.com";
  await requestLoginOtp("u14");
  assert.deepEqual(sent[0].body.sender, { name: "Dipak Chatterjee", email: "mail@janatardipak.com" });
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

test("the login code email uses the saved email appearance, and the default look (DC icon) without one", async () => {
  reset("u13");
  await requestLoginOtp("u13");
  const plain = sent[0].body;
  assert.ok(plain.htmlContent.includes("#151F33"), "original navy header");
  assert.ok(plain.htmlContent.includes('<img src="https://janatardipak.com/email-logo.png" width="48" height="48" alt="DC"'), "the site's DC icon");
  assert.ok(plain.htmlContent.includes("Dipak Chatterjee <span"), "with the name beside it");

  reset("u14");
  tables.email_settings = [
    {
      id: "default",
      appearance_logo_url: "https://media.example.org/site-media/email-logo/logo.png",
      appearance_logo_path: "site-media/email-logo/logo.png",
      appearance_logo_width: 200,
      appearance_logo_height: 100,
      appearance_logo_size: "small",
      appearance_show_brand_name: false,
      appearance_header_color: "#0B3D2E",
      appearance_accent_color: "#F2C14E",
      appearance_footer_text: "Office of Dipak Chatterjee",
      appearance_show_website_link: false,
    },
  ];
  await requestLoginOtp("u14");
  const styled = sent[0].body;
  const code = codeFrom(styled.subject);
  assert.ok(styled.htmlContent.includes('src="https://media.example.org/site-media/email-logo/logo.png"'));
  assert.ok(styled.htmlContent.includes('alt="Dipak Chatterjee"'), "the name stands in when images are hidden");
  assert.ok(styled.htmlContent.includes("#0B3D2E"), "saved header colour");
  assert.ok(styled.htmlContent.includes("Office of Dipak Chatterjee"));
  assert.ok(styled.textContent.includes(code), "the plain-text version still has the code");
  assert.ok(styled.textContent.endsWith("Office of Dipak Chatterjee"), "and the footer text");
  assert.ok(styled.textContent.includes("Never share it with"), "the safety notice stays");
});
