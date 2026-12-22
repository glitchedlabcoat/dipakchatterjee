// Closing the dashboard tab signs the admin out.
//
// The browser asks first ("Leave site?"). If the admin leaves anyway, the
// page's last act is a beacon to /api/admin/session-close, which cuts the
// dashboard session down to a short grace window and marks it "closing".
// A reload uses that window to pick the session back up; opening the
// dashboard any other way ends it; another dashboard tab that is still
// open keeps it alive.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mockModule } from "@/tests/unit/helpers/mock-module";

process.env.APP_ENCRYPTION_KEY = "test-signing-key-for-admin-session-cookies-0002";

const ADMIN = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

// --- fakes for the two route handlers -------------------------------------
type CookieSet = { name: string; value: string; options: { maxAge?: number } };
const jar = new Map<string, string>();
let sets: CookieSet[] = [];
let deletes: string[] = [];
let signedInAs: string | null = ADMIN;
let signOuts = 0;

mockModule("next/headers", {
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set: (name: string, value: string, options: { maxAge?: number }) => {
      jar.set(name, value);
      sets.push({ name, value, options });
    },
    delete: (name: string) => {
      jar.delete(name);
      deletes.push(name);
    },
  }),
});
mockModule("@/utils/supabase/server", {
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: signedInAs ? { id: signedInAs } : null }, error: null }),
      signOut: async () => {
        signOuts++;
        return { error: null };
      },
    },
  }),
});
class FakeNextResponse extends Response {
  static json(body: unknown, init?: ResponseInit) {
    return new Response(JSON.stringify(body), { ...init, headers: { "content-type": "application/json" } });
  }
}
mockModule("next/server", { NextResponse: FakeNextResponse });

const {
  TAB_CLOSE_GRACE_SECONDS,
  closingSessionTtlSeconds,
  decideSessionPing,
  opensInThisTab,
  parseSessionPing,
  pingForPageLoad,
} = await import("@/lib/admin-tab-close");
const {
  OTP_SESSION_COOKIE,
  createClosingSessionToken,
  createOtpSessionToken,
  createPending2faToken,
  verifyOtpSessionToken,
  verifyPending2faToken,
} = await import("@/lib/otp-session");
const closeRoute = await import("@/app/api/admin/session-close/route");
const heartbeatRoute = await import("@/app/api/admin/heartbeat/route");

function resetFakes(sessionToken: string | null, user: string | null = ADMIN) {
  jar.clear();
  if (sessionToken) jar.set(OTP_SESSION_COOKIE, sessionToken);
  sets = [];
  deletes = [];
  signedInAs = user;
  signOuts = 0;
}

function ping(reason?: string) {
  const body = reason === undefined ? undefined : JSON.stringify({ reason });
  return heartbeatRoute.POST(new Request("http://localhost/api/admin/heartbeat", { method: "POST", body }));
}

// --- the rules ------------------------------------------------------------
test("only a reload counts as staying; any other page load after a close counts as reopening", () => {
  assert.equal(pingForPageLoad("reload"), "reload");
  for (const type of ["navigate", "back_forward", "prerender", undefined, null, ""]) {
    assert.equal(pingForPageLoad(type), "open", `navigation type ${JSON.stringify(type)}`);
  }
});

test("a closing session ends when the dashboard is reopened, and resumes on a reload or from a tab still open", () => {
  const live = { closing: false };
  const closing = { closing: true };
  assert.equal(decideSessionPing(closing, "open"), "end");
  assert.equal(decideSessionPing(closing, "reload"), "refresh");
  assert.equal(decideSessionPing(closing, "activity"), "refresh");
  for (const reason of ["open", "reload", "activity"] as const) {
    assert.equal(decideSessionPing(live, reason), "refresh", `live session, ${reason}`);
    assert.equal(decideSessionPing(null, reason), "reject", `no session, ${reason}`);
  }
});

test("the heartbeat body is read defensively: no body, junk or unknown reasons mean ordinary activity", () => {
  assert.equal(parseSessionPing(""), "activity");
  assert.equal(parseSessionPing("not json"), "activity");
  assert.equal(parseSessionPing(JSON.stringify({ reason: "nonsense" })), "activity");
  assert.equal(parseSessionPing(JSON.stringify({ reason: "open" })), "open");
  assert.equal(parseSessionPing(JSON.stringify({ reason: "reload" })), "reload");
  assert.equal(parseSessionPing(JSON.stringify(["open"])), "activity");
  assert.equal(parseSessionPing("null"), "activity");
});

test("the grace window is short and never lengthens a session", () => {
  const now = Date.UTC(2026, 11, 22, 10, 30, 0);
  assert.ok(TAB_CLOSE_GRACE_SECONDS >= 10 && TAB_CLOSE_GRACE_SECONDS <= 60);
  assert.equal(closingSessionTtlSeconds(now + 14 * 60 * 1000, now), TAB_CLOSE_GRACE_SECONDS);
  assert.equal(closingSessionTtlSeconds(now + 12_400, now), 12);
  assert.equal(closingSessionTtlSeconds(now + 400, now), 0);
  assert.equal(closingSessionTtlSeconds(now - 5_000, now), 0);
});

test("only an ordinary same-tab link click counts as leaving on purpose", () => {
  const click = { defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
  assert.equal(opensInThisTab({ ...click, anchorTarget: "" }), true);
  assert.equal(opensInThisTab({ ...click, anchorTarget: "_self" }), true);
  assert.equal(opensInThisTab({ ...click, anchorTarget: null }), false, "not a link");
  assert.equal(opensInThisTab({ ...click, anchorTarget: "_blank" }), false, "opens another tab");
  assert.equal(opensInThisTab({ ...click, anchorTarget: "", defaultPrevented: true }), false, "handled in the page (Next.js Link)");
  assert.equal(opensInThisTab({ ...click, anchorTarget: "", ctrlKey: true }), false);
  assert.equal(opensInThisTab({ ...click, anchorTarget: "", metaKey: true }), false);
  assert.equal(opensInThisTab({ ...click, anchorTarget: "", shiftKey: true }), false);
  assert.equal(opensInThisTab({ ...click, anchorTarget: "", button: 1 }), false, "middle click");
});

// --- the signed cookie ----------------------------------------------------
test("a closing session token still opens the dashboard but says it is closing", () => {
  const closing = verifyOtpSessionToken(createClosingSessionToken(ADMIN, 30));
  assert.equal(closing?.userId, ADMIN);
  assert.equal(closing?.closing, true);
  assert.ok(closing!.exp <= Date.now() + 30_000);
  assert.equal(verifyOtpSessionToken(createOtpSessionToken(ADMIN))?.closing, false);
  assert.equal(verifyOtpSessionToken(createClosingSessionToken(ADMIN, -1)), null, "expired");
});

test("the token kinds can't stand in for each other", () => {
  assert.equal(verifyOtpSessionToken(createPending2faToken(ADMIN)), null, "a mid-2FA token is not a session");
  assert.equal(verifyPending2faToken(createClosingSessionToken(ADMIN, 30)), null);
  const [, user, exp, sig] = createClosingSessionToken(ADMIN, 30).split(".");
  assert.equal(verifyOtpSessionToken(["otp_verified", user, exp, sig].join(".")), null, "relabelled token fails the signature");
});

// --- POST /api/admin/session-close (the beacon) ---------------------------
test("the close beacon cuts a live session down to the grace window and marks it closing", async () => {
  resetFakes(createOtpSessionToken(ADMIN));
  const res = await closeRoute.POST();
  assert.equal(res.status, 204);
  assert.equal(sets.length, 1);
  assert.equal(sets[0].name, OTP_SESSION_COOKIE);
  assert.equal(sets[0].options.maxAge, TAB_CLOSE_GRACE_SECONDS);
  const after = verifyOtpSessionToken(sets[0].value);
  assert.equal(after?.userId, ADMIN);
  assert.equal(after?.closing, true);
  assert.ok(after!.exp <= Date.now() + TAB_CLOSE_GRACE_SECONDS * 1000);
});

test("the close beacon never extends a session and ignores anything that isn't one", async () => {
  resetFakes(createOtpSessionToken(ADMIN, 8));
  await closeRoute.POST();
  assert.ok(verifyOtpSessionToken(sets[0].value)!.exp <= Date.now() + 8_000);

  for (const token of [null, "garbage", createPending2faToken(ADMIN), createOtpSessionToken(ADMIN, -1)]) {
    resetFakes(token);
    const res = await closeRoute.POST();
    assert.equal(res.status, 204);
    assert.equal(sets.length, 0, `nothing set for ${token === null ? "no cookie" : "a non-session cookie"}`);
  }
});

// --- POST /api/admin/heartbeat --------------------------------------------
test("reopening the dashboard after a close signs the admin out completely", async () => {
  resetFakes(createClosingSessionToken(ADMIN, 30));
  const res = await ping("open");
  assert.equal(res.status, 401);
  assert.deepEqual(await res.json(), { ok: false, ended: true });
  assert.deepEqual(deletes, [OTP_SESSION_COOKIE]);
  assert.equal(signOuts, 1, "the Supabase sign-in is ended too");
  assert.equal(jar.has(OTP_SESSION_COOKIE), false);
});

test("a reload after the dialog keeps the admin signed in for a fresh 15 minutes", async () => {
  resetFakes(createClosingSessionToken(ADMIN, 30));
  const res = await ping("reload");
  assert.equal(res.status, 200);
  const after = verifyOtpSessionToken(jar.get(OTP_SESSION_COOKIE));
  assert.equal(after?.closing, false);
  assert.ok(after!.exp > Date.now() + 14 * 60 * 1000);
  assert.equal(signOuts, 0);
});

test("another dashboard tab that is still open keeps the session (plain heartbeat, no body)", async () => {
  resetFakes(createClosingSessionToken(ADMIN, 30));
  const res = await ping();
  assert.equal(res.status, 200);
  assert.equal(verifyOtpSessionToken(jar.get(OTP_SESSION_COOKIE))?.closing, false);
});

test("opening the dashboard normally (a fresh sign-in, a second tab) just renews the session", async () => {
  resetFakes(createOtpSessionToken(ADMIN));
  const res = await ping("open");
  assert.equal(res.status, 200);
  assert.equal(signOuts, 0);
  assert.equal(verifyOtpSessionToken(jar.get(OTP_SESSION_COOKIE))?.closing, false);
});

test("no heartbeat revives a missing, expired or someone else's session", async () => {
  for (const [token, user] of [
    [null, ADMIN],
    [createOtpSessionToken(ADMIN, -1), ADMIN],
    [createClosingSessionToken(OTHER, 30), ADMIN],
    [createOtpSessionToken(ADMIN), null],
  ] as const) {
    resetFakes(token, user);
    for (const reason of ["open", "reload", undefined]) {
      const res = await ping(reason);
      assert.equal(res.status, 401);
      assert.deepEqual(await res.json(), { ok: false });
      assert.equal(sets.length, 0);
      assert.equal(signOuts, 0);
    }
  }
});
