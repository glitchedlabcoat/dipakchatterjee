// The admin login code (2FA) delivered through Brevo: who it goes to (the
// account signing in, never the owner on everyone's behalf), the sender,
// the new-code cooldown, expiry, attempts and one-time use, and that a
// provider failure fails closed without leaking the code, the address or
// the key.
//
// Since v1.31.0 (the 24 Dec 2026 lockout, when Brevo's outage answered
// a timeout, a 503 and a bare 403): a refused code is deleted so a quick
// retry sends again instead of claiming a code was sent; "Send the code
// again" repeats the same code; a blip is retried once; every send is
// recorded; and an owner-issued recovery code completes the second step.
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
const tables: Record<string, Row[]> = {
  admin_otp_codes: [],
  profiles: [],
  email_settings: [],
  admin_login_events: [],
  admin_recovery_codes: [],
};
let nextId = 1;
// Before migration 20261224000000: the new columns and tables don't exist.
let legacy = false;
const NEW_TABLES = new Set(["admin_login_events", "admin_recovery_codes"]);
const missing = (what: string) => ({ code: "42703", message: `${what} does not exist` });

// Just enough of the supabase-js query builder for lib/otp-login.ts and
// lib/admin-login-events.ts.
function from(table: string) {
  tables[table] ??= [];
  let failWith: { code: string; message: string } | null = legacy && NEW_TABLES.has(table) ? missing(`relation ${table}`) : null;
  const preds: ((r: Row) => boolean)[] = [];
  let action: "select" | "delete" | "update" | "insert" = "select";
  let patch: Row = {};
  let inserted: Row | null = null;
  let desc = false;
  let max = Infinity;
  let countOnly = false;
  let returning = false;
  const matching = () => tables[table].filter((r) => preds.every((p) => p(r)));
  const run = (): { data: unknown; error: { code: string; message: string } | null; count?: number } => {
    if (failWith) return { data: null, error: failWith };
    if (action === "insert") return { data: returning ? { ...inserted } : null, error: null };
    if (action === "delete") {
      const gone = new Set(matching());
      tables[table] = tables[table].filter((r) => !gone.has(r));
      return { data: null, error: null };
    }
    if (action === "update") {
      const rows = matching();
      for (const r of rows) Object.assign(r, patch);
      return { data: returning ? rows.map((r) => ({ ...r })) : null, error: null };
    }
    if (countOnly) return { data: null, count: matching().length, error: null };
    const sorted = [...matching()].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)) * (desc ? -1 : 1));
    return { data: sorted.slice(0, max), error: null };
  };
  const first = async () => {
    const { data, error } = run();
    return { data: Array.isArray(data) ? (data[0] ?? null) : data, error };
  };
  const builder = {
    select: (cols?: string, opts?: { count?: string; head?: boolean }) => {
      if (action !== "select") returning = true;
      if (opts?.head) countOnly = true;
      if (legacy && action === "select" && cols?.includes("code_ciphertext")) failWith = missing("column code_ciphertext");
      return builder;
    },
    eq: (k: string, v: unknown) => (preds.push((r) => r[k] === v), builder),
    is: (k: string, v: unknown) => (preds.push((r) => (r[k] ?? null) === v), builder),
    gt: (k: string, v: unknown) => (preds.push((r) => String(r[k]) > String(v)), builder),
    gte: (k: string, v: unknown) => (preds.push((r) => String(r[k]) >= String(v)), builder),
    lt: (k: string, v: unknown) => (preds.push((r) => String(r[k]) < String(v)), builder),
    in: (k: string, vs: unknown[]) => (preds.push((r) => vs.includes(r[k])), builder),
    order: (_k: string, o: { ascending: boolean }) => ((desc = !o.ascending), builder),
    limit: (n: number) => ((max = n), builder),
    maybeSingle: first,
    single: first,
    delete: () => ((action = "delete"), builder),
    update: (p: Row) => ((action = "update"), (patch = p), builder),
    insert: (row: Row) => {
      action = "insert";
      if (legacy && "code_ciphertext" in row) failWith = missing("column code_ciphertext");
      if (failWith) return builder;
      inserted = legacy
        ? { id: `row-${nextId++}`, attempts: 0, created_at: new Date().toISOString(), ...row }
        : { id: `row-${nextId++}`, attempts: 0, send_count: 0, created_at: new Date().toISOString(), ...row };
      tables[table].push(inserted);
      return builder;
    },
    then: (resolve: (v: unknown) => void, reject: (e: unknown) => void) => {
      try {
        resolve(run());
      } catch (err) {
        reject(err);
      }
    },
  };
  return builder;
}
mockModule("@/utils/supabase/admin", { createServiceClient: () => ({ from }) });

const { requestLoginOtp, verifyLoginOtp, verifyAdminRecoveryCode, getLoginCodeView } = await import("@/lib/otp-login");
const { OTP_MAX_ATTEMPTS } = await import("@/lib/otp");
const { generateRecoveryCode, hashRecoveryCode, normalizeRecoveryCode } = await import("@/lib/admin-recovery-code");
const { sendRecoveryUsedNotice } = await import("@/lib/notify/email");

type Sent = {
  url: string;
  headers: Record<string, string>;
  body: { to: { email: string }[]; subject: string; textContent: string; htmlContent: string; sender: { email: string } };
};
let sent: Sent[] = [];
const accepted = () => new Response(JSON.stringify({ messageId: "<otp@smtp-relay.mailin.fr>" }), { status: 201 });
let answer: () => Response = accepted;
globalThis.fetch = (async (url: string, init: RequestInit) => {
  sent.push({ url, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) });
  return answer();
}) as unknown as typeof fetch;

function reset(userId: string) {
  tables.admin_otp_codes = tables.admin_otp_codes.filter((r) => r.user_id !== userId);
  tables.admin_login_events = [];
  tables.admin_recovery_codes = [];
  // The signing-in account plus the site owner, whose inbox must stay out of it.
  tables.profiles = [
    { id: "owner", is_admin: true, email: OWNER_EMAIL, phone: null },
    { id: userId, is_admin: false, email: ADMIN_EMAIL, phone: null },
  ];
  sent = [];
  tables.email_settings = [];
  legacy = false;
  answer = accepted;
  process.env.BREVO_API_KEY = KEY;
  process.env.BREVO_FROM_EMAIL = "Dipak Chatterjee <mail@janatardipak.com>";
}

function codeFrom(subject: string): string {
  return /^(\d+) is your/.exec(subject)?.[1] ?? "";
}

/** Pretend the last email went out `seconds` ago (past the 30-second cooldown). */
function age(userId: string, seconds: number) {
  const row = tables.admin_otp_codes.find((r) => r.user_id === userId)!;
  const then = new Date(Date.now() - seconds * 1000).toISOString();
  row.last_sent_at = then;
  row.created_at = then;
}

function quietly<T>(fn: () => Promise<T>): Promise<{ result: T; lines: string[] }> {
  const lines: string[] = [];
  const original = { error: console.error, warn: console.warn, log: console.log, info: console.info };
  console.error = console.warn = console.log = console.info = (...args: unknown[]) => {
    lines.push(args.map(String).join(" "));
  };
  return fn()
    .then((result) => ({ result, lines }))
    .finally(() => Object.assign(console, original));
}

const brevoDown = () => new Response("<html>Service Unavailable</html>", { status: 503, statusText: "Service Unavailable" });

test("the login code goes to the signing-in admin's own address through Brevo and is stored only as a hash and a ciphertext", async () => {
  reset("u1");
  const { result } = await quietly(() => requestLoginOtp("u1"));
  assert.deepEqual(result, { status: "sent", reused: false });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, "https://api.brevo.com/v3/smtp/email");
  assert.equal(sent[0].headers["api-key"], KEY);
  assert.deepEqual(sent[0].body.to, [{ email: ADMIN_EMAIL }]);
  assert.deepEqual(sent[0].body.sender, { name: "Dipak Chatterjee", email: "mail@janatardipak.com" });
  const code = codeFrom(sent[0].body.subject);
  assert.match(code, /^\d{6}$/);
  assert.ok(sent[0].body.textContent.includes(code));
  assert.match(sent[0].body.textContent, /expires at \d{1,2}:\d{2} [AP]M IST/, "the email says when the code stops working");

  const stored = tables.admin_otp_codes.find((r) => r.user_id === "u1")!;
  assert.ok(stored.code_hash && stored.code_hash !== code, "never stored in plain text");
  assert.ok(typeof stored.code_ciphertext === "string" && !String(stored.code_ciphertext).includes(code), "the resend copy is encrypted");
  assert.equal(stored.send_count, 1);
  assert.deepEqual(await quietly(() => verifyLoginOtp("u1", code)).then((r) => r.result), { ok: true });
  assert.deepEqual(await verifyLoginOtp("u1", code), { ok: false, reason: "not_found" }, "one-time use");
});

test("every send is recorded with the masked address and Brevo's message id, never the code", async () => {
  reset("u15");
  await quietly(() => requestLoginOtp("u15"));
  const code = codeFrom(sent[0].body.subject);
  const events = tables.admin_login_events;
  assert.equal(events.length, 1);
  assert.equal(events[0].event, "code_sent");
  assert.equal(events[0].recipient_masked, "si•••@example.org");
  assert.equal(events[0].provider_message_id, "otp@smtp-relay.mailin.fr");
  assert.ok(!JSON.stringify(events).includes(code), "no code in the audit trail");
  assert.ok(!JSON.stringify(events).includes(ADMIN_EMAIL), "no full address in the audit trail");
});

test("each admin gets their own code: two accounts signing in, two inboxes, the owner's untouched", async () => {
  reset("u8");
  tables.profiles.push({ id: "u9", is_admin: true, email: "second-admin@example.org", phone: null });
  await quietly(() => requestLoginOtp("u8", "u8-login@example.org"));
  await quietly(() => requestLoginOtp("u9", "u9-login@example.org"));
  assert.deepEqual(
    sent.map((m) => m.body.to),
    [[{ email: ADMIN_EMAIL }], [{ email: "second-admin@example.org" }]]
  );
  assert.ok(!JSON.stringify(sent).includes(OWNER_EMAIL), "nothing goes to the owner for someone else's sign-in");
});

test("the owner signing in gets the owner's code", async () => {
  reset("u10");
  await quietly(() => requestLoginOtp("owner", "owner-login@example.org"));
  assert.deepEqual(sent[0].body.to, [{ email: OWNER_EMAIL }]);
});

test("with no email on the profile, the code goes to the address the account signs in with", async () => {
  reset("u11");
  tables.profiles = tables.profiles.map((r) => (r.id === "u11" ? { ...r, email: null } : r));
  assert.deepEqual((await quietly(() => requestLoginOtp("u11", "login-address@example.org"))).result, { status: "sent", reused: false });
  assert.deepEqual(sent[0].body.to, [{ email: "login-address@example.org" }]);

  reset("u12");
  tables.profiles = tables.profiles.filter((r) => r.id !== "u12");
  assert.deepEqual((await quietly(() => requestLoginOtp("u12", "no-profile@example.org"))).result, { status: "sent", reused: false });
  assert.deepEqual(sent[0].body.to, [{ email: "no-profile@example.org" }]);
});

test("with no address anywhere there is nowhere to send a code (the existing fail-safe)", async () => {
  reset("u13");
  tables.profiles = tables.profiles.filter((r) => r.id !== "u13");
  assert.deepEqual((await quietly(() => requestLoginOtp("u13", null))).result, { status: "skipped" });
  assert.deepEqual((await quietly(() => requestLoginOtp("u13"))).result, { status: "skipped" });
  assert.equal(sent.length, 0);
});

test("the code is from \"Dipak Chatterjee\" even when BREVO_FROM_EMAIL is a bare address", async () => {
  reset("u14");
  process.env.BREVO_FROM_EMAIL = "mail@janatardipak.com";
  await quietly(() => requestLoginOtp("u14"));
  assert.deepEqual(sent[0].body.sender, { name: "Dipak Chatterjee", email: "mail@janatardipak.com" });
});

test("a second request inside the cooldown sends nothing", async () => {
  reset("u2");
  await quietly(() => requestLoginOtp("u2"));
  const again = await requestLoginOtp("u2");
  assert.equal(again.status, "cooldown");
  assert.equal(sent.length, 1);
});

test("\"Send the code again\" re-sends the SAME code with the same expiry: one valid code, any email works", async () => {
  reset("u20");
  await quietly(() => requestLoginOtp("u20"));
  const first = codeFrom(sent[0].body.subject);
  const expiry = tables.admin_otp_codes.find((r) => r.user_id === "u20")!.expires_at;
  age("u20", 31);
  const { result } = await quietly(() => requestLoginOtp("u20"));
  assert.deepEqual(result, { status: "sent", reused: true });
  assert.equal(sent.length, 2);
  assert.equal(codeFrom(sent[1].body.subject), first, "the same code again");
  const rows = tables.admin_otp_codes.filter((r) => r.user_id === "u20");
  assert.equal(rows.length, 1, "still exactly one code");
  assert.equal(rows[0].expires_at, expiry, "re-sending doesn't extend it");
  assert.equal(rows[0].send_count, 2);
  assert.deepEqual((await quietly(() => verifyLoginOtp("u20", first))).result, { ok: true });
});

test("a code with under 3 minutes left is replaced by a new one, and the old one stops working", async () => {
  reset("u21");
  await quietly(() => requestLoginOtp("u21"));
  const old = codeFrom(sent[0].body.subject);
  const row = tables.admin_otp_codes.find((r) => r.user_id === "u21")!;
  row.expires_at = new Date(Date.now() + 2 * 60 * 1000).toISOString();
  age("u21", 31);
  const { result } = await quietly(() => requestLoginOtp("u21"));
  assert.deepEqual(result, { status: "sent", reused: false });
  const fresh = codeFrom(sent[1].body.subject);
  assert.equal(tables.admin_otp_codes.filter((r) => r.user_id === "u21").length, 1);
  if (fresh !== old) assert.equal((await quietly(() => verifyLoginOtp("u21", old))).result.ok, false);
  assert.deepEqual((await quietly(() => verifyLoginOtp("u21", fresh))).result, { ok: true });
});

test("24 Dec 2026: Brevo down -> tried twice, reported as not sent, and a quick second try sends again (no phantom 'code sent')", async () => {
  reset("u22");
  answer = brevoDown;
  const { result, lines } = await quietly(() => requestLoginOtp("u22"));
  assert.deepEqual(result, { status: "failed", kind: "brevo_unavailable", codeStillLive: false });
  assert.equal(sent.length, 2, "one retry after a short pause");
  const code = codeFrom(sent[0].body.subject);
  assert.equal(tables.admin_otp_codes.filter((r) => r.user_id === "u22").length, 0, "the unsent code is deleted");
  const failed = tables.admin_login_events.find((e) => e.event === "code_send_failed")!;
  assert.match(String(failed.detail), /^brevo_unavailable\|Brevo http_503: Service Unavailable \(2 attempts\)$/);
  assert.ok(lines.some((l) => l.includes("[otp] email send failed: Brevo http_503")));
  const everything = JSON.stringify(tables.admin_login_events) + lines.join("\n");
  assert.ok(!everything.includes(code) && !everything.includes(ADMIN_EMAIL) && !everything.includes(KEY));

  // The old flow answered "cooldown" here and showed "a code was sent".
  answer = accepted;
  const again = await quietly(() => requestLoginOtp("u22"));
  assert.deepEqual(again.result, { status: "sent", reused: false });
  assert.equal(sent.length, 3);
});

test("Brevo's bare 403 (its edge, as during the outage) counts as Brevo being unavailable and is retried", async () => {
  reset("u23");
  answer = () => new Response("Forbidden", { status: 403, statusText: "Forbidden" });
  const { result } = await quietly(() => requestLoginOtp("u23"));
  assert.deepEqual(result, { status: "failed", kind: "brevo_unavailable", codeStillLive: false });
  assert.equal(sent.length, 2);
});

test("a timeout may still deliver: the code is kept, and sending again repeats the same code", async () => {
  reset("u24");
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    sent.push({ url, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) });
    if (sent.length <= 2) throw Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" });
    return accepted();
  }) as unknown as typeof fetch;
  try {
    const { result } = await quietly(() => requestLoginOtp("u24"));
    assert.deepEqual(result, { status: "failed", kind: "brevo_unavailable", codeStillLive: true });
    const first = codeFrom(sent[0].body.subject);
    assert.match(String(tables.admin_login_events[0].detail), /may still deliver it/);
    age("u24", 31);
    const again = await quietly(() => requestLoginOtp("u24"));
    assert.deepEqual(again.result, { status: "sent", reused: true });
    assert.equal(codeFrom(sent[2].body.subject), first, "an email from the timed-out attempt still works");
  } finally {
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      sent.push({ url, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) });
      return answer();
    }) as unknown as typeof fetch;
  }
});

test("a definite refusal from Brevo's API (IP not authorised) is not retried and says what to fix", async () => {
  reset("u25");
  answer = () =>
    new Response(
      JSON.stringify({ code: "unauthorized", message: "We have detected you are using an unrecognised IP address 74.220.52.69." }),
      { status: 401 }
    );
  const { result } = await quietly(() => requestLoginOtp("u25"));
  assert.deepEqual(result, { status: "failed", kind: "ip_not_authorised", codeStillLive: false });
  assert.equal(sent.length, 1, "no retry for a definite refusal");
});

test("if Brevo refuses, login fails closed and nothing sensitive reaches the logs", async () => {
  reset("u5");
  answer = () => new Response(JSON.stringify({ code: "unauthorized", message: `Key not found for ${ADMIN_EMAIL}` }), { status: 401 });
  const { result, lines } = await quietly(() => requestLoginOtp("u5"));
  assert.equal(result.status, "failed");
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
  try {
    const { result, lines } = await quietly(() => requestLoginOtp("u6"));
    assert.deepEqual(result, { status: "failed", kind: "not_configured", codeStillLive: false });
    assert.equal(sent.length, 0);
    assert.ok(!/login code is: \d/.test(lines.join("\n")));
    assert.equal(tables.admin_otp_codes.filter((r) => r.user_id === "u6").length, 0, "no code is left waiting");
  } finally {
    env.NODE_ENV = nodeEnv;
  }
});

test("in production with a Brevo key but no BREVO_FROM_EMAIL, login also fails closed and nothing is sent", async () => {
  reset("u7");
  delete process.env.BREVO_FROM_EMAIL;
  const env = process.env as Record<string, string | undefined>;
  const nodeEnv = env.NODE_ENV;
  env.NODE_ENV = "production";
  try {
    const { result, lines } = await quietly(() => requestLoginOtp("u7"));
    assert.equal(result.status, "failed");
    assert.equal(sent.length, 0, "no request reaches Brevo, or anywhere else");
    assert.ok(!/login code is: \d/.test(lines.join("\n")));
  } finally {
    env.NODE_ENV = nodeEnv;
  }
});

test("wrong codes count attempts, and an expired code is refused", async () => {
  reset("u3");
  await quietly(() => requestLoginOtp("u3"));
  const code = codeFrom(sent[0].body.subject);
  const wrong = code === "000000" ? "111111" : "000000";
  for (let i = 0; i < OTP_MAX_ATTEMPTS; i++) assert.equal((await quietly(() => verifyLoginOtp("u3", wrong))).result.ok, false);
  assert.deepEqual(await verifyLoginOtp("u3", code), { ok: false, reason: "too_many_attempts" });
  assert.equal(tables.admin_login_events.filter((e) => e.event === "code_rejected").length, OTP_MAX_ATTEMPTS);

  reset("u4");
  await quietly(() => requestLoginOtp("u4"));
  const row = tables.admin_otp_codes.find((r) => r.user_id === "u4")!;
  row.expires_at = new Date(Date.now() - 1000).toISOString();
  assert.deepEqual((await quietly(() => verifyLoginOtp("u4", codeFrom(sent[0].body.subject)))).result, { ok: false, reason: "expired" });
});

test("the login code email uses the saved email appearance, and the default look (DC icon) without one", async () => {
  reset("u13");
  await quietly(() => requestLoginOtp("u13"));
  const plain = sent[0].body;
  assert.ok(plain.htmlContent.includes("#151F33"), "original navy header");
  assert.ok(plain.htmlContent.includes('<img src="https://janatardipak.com/email-assets/dc-logo-192.png" width="48" height="48" alt="DC"'), "the site's DC icon");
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
  await quietly(() => requestLoginOtp("u14"));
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

test("the recovery-code notice has the same header and DC logo as every email, and follows the saved logo settings", async () => {
  reset("u40");
  const when = new Date("2026-12-24T05:22:00Z");
  const result = await sendRecoveryUsedNotice(ADMIN_EMAIL, when);
  assert.equal(result.sent, true);
  const plain = sent[0].body;
  assert.deepEqual(plain.to, [{ email: ADMIN_EMAIL }]);
  assert.equal(plain.subject, "A recovery code was used to sign in to the Dipak Chatterjee admin dashboard");
  assert.ok(plain.htmlContent.includes('<img src="https://janatardipak.com/email-assets/dc-logo-192.png" width="48" height="48" alt="DC"'));
  assert.ok(plain.htmlContent.includes("Dipak Chatterjee <span"), "the name beside the logo");
  assert.ok(plain.htmlContent.includes("Security notice"));
  assert.ok(plain.htmlContent.includes("10:52 AM IST"), "when it happened");
  assert.ok(plain.textContent.includes("If this was you, there is nothing to do."));
  assert.ok(!plain.textContent.includes("dc-logo"), "no image address in the plain text");

  reset("u41");
  tables.email_settings = [{ id: "default", appearance_logo_enabled: false }];
  await sendRecoveryUsedNotice(ADMIN_EMAIL, when);
  assert.ok(!sent[0].body.htmlContent.includes("<img"), "logo turned off");

  reset("u42");
  tables.email_settings = [{ id: "default", appearance_logo_enabled: true, appearance_logo_align: "center", appearance_logo_size: "large" }];
  await sendRecoveryUsedNotice(ADMIN_EMAIL, when);
  const centred = sent[0].body.htmlContent;
  assert.ok(centred.includes('<table role="presentation" align="center"'), "centred above the name");
  assert.ok(centred.includes('width="64" height="64"'), "large");
});

test("the sign-in page's view: where the code went and until when, or why it wasn't sent; never the code", async () => {
  reset("u26");
  answer = brevoDown;
  await quietly(() => requestLoginOtp("u26"));
  const down = await getLoginCodeView("u26");
  assert.equal(down.recipient, "si•••@example.org");
  assert.equal(down.code, null, "no code is waiting after a refused send");
  assert.equal(down.problem?.kind, "brevo_unavailable");
  assert.match(down.problem!.message, /isn't responding/);
  assert.match(down.problem!.message, /recovery code/);

  answer = accepted;
  await quietly(() => requestLoginOtp("u26"));
  const code = codeFrom(sent[sent.length - 1].body.subject);
  const ok = await getLoginCodeView("u26");
  assert.equal(ok.problem, null);
  assert.ok(ok.code && Date.parse(ok.code.expiresAt) > Date.now() && ok.code.emails === 1);
  assert.ok(!JSON.stringify(ok).includes(code));
});

function issueRecovery(userId: string, minutes = 30, extra: Row = {}): string {
  const code = generateRecoveryCode();
  tables.admin_recovery_codes.push({
    id: `rc-${nextId++}`,
    user_id: userId,
    code_hash: hashRecoveryCode(normalizeRecoveryCode(code)!),
    created_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + minutes * 60 * 1000).toISOString(),
    used_at: null,
    ...extra,
  });
  return code;
}

test("an owner-issued recovery code completes the second step once, for its own account only", async () => {
  reset("u30");
  await quietly(() => requestLoginOtp("u30"));
  const code = issueRecovery("u30");
  assert.deepEqual((await quietly(() => verifyAdminRecoveryCode("owner", code))).result, { ok: false, reason: "invalid" }, "not for another account");
  // Typed in lower case with spaces: still the same code.
  const typed = code.toLowerCase().replace(/-/g, " ");
  assert.deepEqual((await quietly(() => verifyAdminRecoveryCode("u30", typed))).result, { ok: true });
  assert.ok(tables.admin_recovery_codes[0].used_at, "claimed");
  assert.equal(tables.admin_otp_codes.filter((r) => r.user_id === "u30").length, 0, "the emailed code is no longer needed");
  assert.deepEqual((await quietly(() => verifyAdminRecoveryCode("u30", code))).result, { ok: false, reason: "used" }, "single use");
});

test("expired, malformed and repeated wrong recovery codes are refused and recorded", async () => {
  reset("u31");
  const expired = issueRecovery("u31", 30, { expires_at: new Date(Date.now() - 1000).toISOString() });
  assert.deepEqual((await quietly(() => verifyAdminRecoveryCode("u31", expired))).result, { ok: false, reason: "expired" });
  assert.deepEqual((await quietly(() => verifyAdminRecoveryCode("u31", "123456"))).result, { ok: false, reason: "invalid" });
  for (let i = 0; i < 3; i++) await quietly(() => verifyAdminRecoveryCode("u31", generateRecoveryCode()));
  assert.equal(tables.admin_login_events.filter((e) => e.event === "recovery_rejected").length, 5);
  const good = issueRecovery("u31");
  assert.deepEqual(
    (await quietly(() => verifyAdminRecoveryCode("u31", good))).result,
    { ok: false, reason: "too_many_attempts" },
    "locked for a while after 5 wrong codes, even with a good one"
  );
  assert.ok(!JSON.stringify(tables.admin_login_events).includes(good), "codes never reach the audit trail");
});

test("before the database update is applied, sign-in still works and keeps the fixes; recovery says it isn't switched on", async () => {
  reset("u40");
  legacy = true;
  answer = brevoDown;
  const down = await quietly(() => requestLoginOtp("u40"));
  assert.deepEqual(down.result, { status: "failed", kind: "brevo_unavailable", codeStillLive: false });
  assert.equal(tables.admin_otp_codes.filter((r) => r.user_id === "u40").length, 0, "the unsent code is deleted here too");
  assert.ok(down.lines.some((l) => l.includes("could not record the code_send_failed event")), "the missing audit table is logged, not fatal");

  answer = accepted;
  const ok = await quietly(() => requestLoginOtp("u40"));
  assert.deepEqual(ok.result, { status: "sent", reused: false }, "no phantom cooldown after the refused send");
  const row = tables.admin_otp_codes.find((r) => r.user_id === "u40")!;
  assert.equal("code_ciphertext" in row, false, "only the original columns are written");
  const code = codeFrom(sent[sent.length - 1].body.subject);

  const view = await getLoginCodeView("u40");
  assert.ok(view.code && view.code.emails === 1 && view.code.sentAt === row.created_at, "the code page still says where and until when");
  assert.equal(view.problem, null);

  assert.deepEqual((await quietly(() => verifyAdminRecoveryCode("u40", generateRecoveryCode()))).result, { ok: false, reason: "unavailable" });
  assert.deepEqual((await quietly(() => verifyLoginOtp("u40", code))).result, { ok: true });
});
