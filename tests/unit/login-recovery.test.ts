// The pure pieces behind the v1.31.0 sign-in fixes (after the 24 Dec 2026
// lockout): classifying Brevo's refusals into messages an admin can act
// on, the owner-issued recovery codes and the SQL that stores them, and
// the encrypted copy of a live login code that lets "Send the code again"
// repeat the same code.
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

process.env.APP_ENCRYPTION_KEY = randomBytes(32).toString("hex");

const {
  classifyLoginCodeFailure,
  decodeFailureDetail,
  describeLoginCodeProblem,
  encodeFailureDetail,
  isWorthRetrying,
  loginCodeFailureMessage,
} = await import("@/lib/login-code-failure");
const {
  formatRecoveryCode,
  generateRecoveryCode,
  hashRecoveryCode,
  normalizeRecoveryCode,
  parseRecoveryMinutes,
  recoveryCodeInsertSql,
  RECOVERY_CODE_LENGTH,
} = await import("@/lib/admin-recovery-code");
const { decryptOtp, encryptOtp, generateOtp } = await import("@/lib/otp");

const fail = (status: number | null, code: string, message = "", outcomeUnknown = false, retryable = false) => ({
  ok: false as const,
  status,
  code,
  message,
  outcomeUnknown,
  retryable,
});

test("the three answers Brevo gave on 24 Dec 2026 all read as 'Brevo isn't responding' and are worth one more try", () => {
  const timeout = fail(null, "timeout", "Brevo did not answer within 8 seconds.", true);
  const unavailable = fail(503, "http_503", "Service Unavailable", true);
  const edge403 = fail(403, "http_403", "Forbidden");
  for (const f of [timeout, unavailable, edge403]) {
    assert.equal(classifyLoginCodeFailure(f), "brevo_unavailable");
    assert.equal(isWorthRetrying(f), true);
  }
  assert.match(loginCodeFailureMessage("brevo_unavailable"), /status\.brevo\.com/);
  assert.match(loginCodeFailureMessage("brevo_unavailable"), /recovery code/);
});

test("definite refusals from Brevo's API are named and not retried", () => {
  const ip = fail(401, "unauthorized", "We have detected you are using an unrecognised IP address 74.220.52.69");
  assert.equal(classifyLoginCodeFailure(ip), "ip_not_authorised");
  assert.equal(isWorthRetrying(ip), false);
  assert.match(loginCodeFailureMessage("ip_not_authorised"), /Authorised IPs/);
  assert.equal(classifyLoginCodeFailure(fail(401, "unauthorized", "Key not found")), "key_rejected");
  assert.equal(classifyLoginCodeFailure(fail(402, "not_enough_credits", "No credits")), "account_problem");
  assert.equal(classifyLoginCodeFailure(fail(403, "permission_denied", "Not allowed")), "account_problem");
  assert.equal(classifyLoginCodeFailure(fail(400, "invalid_parameter", "sender is not valid")), "sender_rejected");
  const limited = fail(429, "too_many_requests", "slow down", false, true);
  assert.equal(classifyLoginCodeFailure(limited), "rate_limited");
  assert.equal(isWorthRetrying(limited), true);
});

test("failure details round-trip through the audit log, and unknown text falls back safely", () => {
  const detail = encodeFailureDetail("brevo_unavailable", "Brevo http_503: Service Unavailable (2 attempts)");
  assert.deepEqual(decodeFailureDetail(detail), { kind: "brevo_unavailable", brevoDetail: "Brevo http_503: Service Unavailable (2 attempts)" });
  assert.deepEqual(decodeFailureDetail("something else"), { kind: "unknown", brevoDetail: "" });
  assert.deepEqual(decodeFailureDetail(null), { kind: "unknown", brevoDetail: "" });
  assert.ok(encodeFailureDetail("unknown", "x".repeat(900)).length <= 500);
});

test("with a code still waiting, the message says an arriving email still works and that re-sending repeats it", () => {
  const live = describeLoginCodeProblem("brevo_unavailable", true);
  assert.match(live, /still works/);
  assert.match(live, /repeats the same code/);
  assert.equal(describeLoginCodeProblem("key_rejected", false), loginCodeFailureMessage("key_rejected"));
});

test("recovery codes: 20 Crockford characters in four groups, forgiving to type, hashed for storage", () => {
  const code = generateRecoveryCode();
  assert.match(code, /^[0-9A-HJKMNP-TV-Z]{5}(-[0-9A-HJKMNP-TV-Z]{5}){3}$/);
  const normalized = normalizeRecoveryCode(code)!;
  assert.equal(normalized.length, RECOVERY_CODE_LENGTH);
  assert.equal(normalizeRecoveryCode(` ${code.toLowerCase().replace(/-/g, " ")} `), normalized);
  assert.equal(normalizeRecoveryCode("0O1IL-00000-00000-00000"), "00111000000000000000", "look-alikes fold");
  assert.equal(normalizeRecoveryCode("123456"), null);
  assert.equal(normalizeRecoveryCode("UUUUU-UUUUU-UUUUU-UUUUU"), null, "U isn't in the alphabet");
  assert.match(hashRecoveryCode(normalized), /^[0-9a-f]{64}$/);
  assert.notEqual(hashRecoveryCode(normalized), hashRecoveryCode(normalizeRecoveryCode(generateRecoveryCode())!));
  assert.equal(formatRecoveryCode("ABCDEFGHJKMNPQRSTVWX"), "ABCDE-FGHJK-MNPQR-STVWX");
  const many = new Set(Array.from({ length: 200 }, generateRecoveryCode));
  assert.equal(many.size, 200);
});

test("recovery validity: default 30 minutes, 5 to 1440, anything else refused", () => {
  assert.equal(parseRecoveryMinutes(undefined), 30);
  assert.equal(parseRecoveryMinutes("60"), 60);
  assert.equal(parseRecoveryMinutes("4"), null);
  assert.equal(parseRecoveryMinutes("1441"), null);
  assert.equal(parseRecoveryMinutes("10m"), null);
  assert.equal(parseRecoveryMinutes(""), null);
});

test("the recovery SQL holds the hash and the email only, for exactly one admin, and can't be bent by the input", () => {
  const code = generateRecoveryCode();
  const hash = hashRecoveryCode(normalizeRecoveryCode(code)!);
  const sql = recoveryCodeInsertSql("Owner@Example.org", hash, 30);
  assert.ok(sql.includes(hash));
  assert.ok(!sql.includes(code) && !sql.includes(normalizeRecoveryCode(code)!), "never the code itself");
  assert.ok(sql.includes("'owner@example.org'"));
  assert.match(sql, /where \(select count\(\*\) from target\) = 1/);
  assert.match(sql, /interval '30 minutes'/);
  assert.throws(() => recoveryCodeInsertSql("x'; drop table profiles; --@example.org", hash, 30), /valid email/);
  assert.throws(() => recoveryCodeInsertSql("a@example.org", "not-a-hash", 30), /hash/);
  assert.throws(() => recoveryCodeInsertSql("a@example.org", hash, 99999), /range/);
  // An apostrophe is legal in an address and is doubled, not trusted.
  assert.ok(recoveryCodeInsertSql("o'neil@example.org", hash, 30).includes("'o''neil@example.org'"));
});

test("the live login code's encrypted copy opens only for its own account and only untampered", () => {
  const code = generateOtp();
  const sealed = encryptOtp(code, "user-a");
  assert.ok(!sealed.includes(code));
  assert.equal(decryptOtp(sealed, "user-a"), code);
  assert.equal(decryptOtp(sealed, "user-b"), null, "bound to the account");
  const parts = sealed.split(".");
  const flipped = parts[3].startsWith("A") ? `B${parts[3].slice(1)}` : `A${parts[3].slice(1)}`;
  assert.equal(decryptOtp([...parts.slice(0, 3), flipped].join("."), "user-a"), null, "tampering is detected");
  assert.equal(decryptOtp(null, "user-a"), null);
  assert.equal(decryptOtp("garbage", "user-a"), null);
  assert.notEqual(encryptOtp(code, "user-a"), sealed, "a fresh IV every time");
});

test("the sign-in form's hand-over message is read once, only while fresh, and only as text", async () => {
  const { readLoginCodeNotice, LOGIN_CODE_NOTICE_MAX_AGE_MS } = await import("@/lib/login-code-notice");
  const now = Date.now();
  assert.equal(readLoginCodeNotice(JSON.stringify({ message: "Brevo isn't responding", at: now - 1000 }), now), "Brevo isn't responding");
  assert.equal(readLoginCodeNotice(JSON.stringify({ message: "old", at: now - LOGIN_CODE_NOTICE_MAX_AGE_MS - 1 }), now), null);
  assert.equal(readLoginCodeNotice(JSON.stringify({ message: 42, at: now }), now), null);
  assert.equal(readLoginCodeNotice("not json", now), null);
  assert.equal(readLoginCodeNotice(null, now), null);
  assert.equal(readLoginCodeNotice(JSON.stringify({ message: "x".repeat(2000), at: now }), now)!.length, 600);
});
