// The 15-minute inactivity sign-out for the admin dashboard.
//
// The dashboard session is the signed admin_otp_session cookie
// (lib/otp-session.ts): it lasts 15 minutes and the heartbeat renews it
// while the admin is active. The Supabase sign-in underneath lasts for
// days, so it must never be enough on its own, whether 2FA is on or off.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.APP_ENCRYPTION_KEY = "test-signing-key-for-admin-session-cookies-0001";

const { decideAdminRequest, hasActiveAdminSession, isRecentPasswordSignIn, PASSWORD_SIGN_IN_MAX_AGE_MS } = await import(
  "@/lib/admin-access"
);
const { createOtpSessionToken, verifyOtpSessionToken, OTP_SESSION_TTL_SECONDS } = await import("@/lib/otp-session");

const ADMIN = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

test("a Supabase sign-in without a live dashboard session is not signed in (the after-hours bug)", () => {
  assert.equal(hasActiveAdminSession(ADMIN, null), false);
  assert.equal(
    decideAdminRequest({ userId: ADMIN, sessionUserId: null, pendingUserId: null, route: "protected", isServerAction: false }),
    "/admin/login"
  );
});

test("a dashboard session cookie older than 15 minutes no longer counts", () => {
  const stale = createOtpSessionToken(ADMIN, -1); // expired a second ago
  assert.equal(verifyOtpSessionToken(stale), null);
  const fresh = createOtpSessionToken(ADMIN);
  assert.equal(verifyOtpSessionToken(fresh)?.userId, ADMIN);
  assert.equal(OTP_SESSION_TTL_SECONDS, 15 * 60);
});

test("an active session for the same user gets in; another user's session does not", () => {
  assert.equal(hasActiveAdminSession(ADMIN, ADMIN), true);
  assert.equal(hasActiveAdminSession(ADMIN, OTHER), false);
  assert.equal(hasActiveAdminSession(null, ADMIN), false);
  assert.equal(
    decideAdminRequest({ userId: ADMIN, sessionUserId: ADMIN, pendingUserId: null, route: "protected", isServerAction: false }),
    null
  );
  assert.equal(
    decideAdminRequest({ userId: ADMIN, sessionUserId: OTHER, pendingUserId: null, route: "protected", isServerAction: false }),
    "/admin/login"
  );
  assert.equal(
    decideAdminRequest({ userId: null, sessionUserId: null, pendingUserId: null, route: "protected", isServerAction: false }),
    "/admin/login"
  );
});

test("mid-2FA goes to the code screen, not the password form", () => {
  assert.equal(
    decideAdminRequest({ userId: ADMIN, sessionUserId: null, pendingUserId: ADMIN, route: "protected", isServerAction: false }),
    "/admin/verify-otp"
  );
  assert.equal(
    decideAdminRequest({ userId: ADMIN, sessionUserId: null, pendingUserId: ADMIN, route: "verify", isServerAction: false }),
    null
  );
  assert.equal(
    decideAdminRequest({ userId: ADMIN, sessionUserId: null, pendingUserId: null, route: "verify", isServerAction: false }),
    "/admin/login"
  );
});

test("the login page shows unless the session is active; a signed-in admin is sent on to the dashboard", () => {
  assert.equal(
    decideAdminRequest({ userId: ADMIN, sessionUserId: null, pendingUserId: null, route: "login", isServerAction: false }),
    null
  );
  assert.equal(
    decideAdminRequest({ userId: ADMIN, sessionUserId: ADMIN, pendingUserId: null, route: "login", isServerAction: false }),
    "/admin"
  );
  assert.equal(
    decideAdminRequest({ userId: ADMIN, sessionUserId: ADMIN, pendingUserId: null, route: "verify", isServerAction: false }),
    "/admin"
  );
});

test("server actions are never redirected here (requireAdmin checks them)", () => {
  for (const route of ["login", "verify", "protected"] as const) {
    assert.equal(decideAdminRequest({ userId: null, sessionUserId: null, pendingUserId: null, route, isServerAction: true }), null);
  }
});

test("a new dashboard session needs a recent password sign-in when the token says when it happened", () => {
  const now = Date.UTC(2026, 11, 22, 9, 0, 0);
  const secondsAgo = (s: number) => Math.floor((now - s * 1000) / 1000);
  assert.equal(isRecentPasswordSignIn({ amr: [{ method: "password", timestamp: secondsAgo(20) }] }, now), true);
  // Hours later, the same Supabase session can't mint a fresh 15-minute window.
  assert.equal(isRecentPasswordSignIn({ amr: [{ method: "password", timestamp: secondsAgo(3 * 3600) }] }, now), false);
  // The latest password entry decides; other methods are ignored.
  assert.equal(
    isRecentPasswordSignIn(
      { amr: [{ method: "password", timestamp: secondsAgo(7200) }, { method: "otp", timestamp: secondsAgo(5) }, { method: "password", timestamp: secondsAgo(30) }] },
      now
    ),
    true
  );
  assert.equal(isRecentPasswordSignIn({ amr: [{ method: "otp", timestamp: secondsAgo(5) }] }, now), false);
  assert.ok(PASSWORD_SIGN_IN_MAX_AGE_MS >= 5 * 60 * 1000 && PASSWORD_SIGN_IN_MAX_AGE_MS <= 15 * 60 * 1000);
});

test("when the token doesn't say, the check can't decide (null) rather than lock admins out", () => {
  const now = Date.now();
  assert.equal(isRecentPasswordSignIn(null, now), null);
  assert.equal(isRecentPasswordSignIn(undefined, now), null);
  assert.equal(isRecentPasswordSignIn({}, now), null);
  assert.equal(isRecentPasswordSignIn({ amr: ["password"] }, now), null);
  assert.equal(isRecentPasswordSignIn({ amr: [{ method: "password" }] }, now), null);
});
