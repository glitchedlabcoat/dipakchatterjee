// lib/admin-access.ts
//
// Who counts as signed in to the admin dashboard. Pure functions, no
// Next.js imports, so proxy.ts (the page gate), lib/admin-guard.ts (server
// actions and admin API routes) and the login action share one rule.
//
// The dashboard session is the signed admin_otp_session cookie
// (lib/otp-session.ts). It lasts 15 minutes; the heartbeat
// (app/api/admin/heartbeat/route.ts) renews it while the admin is active.
// The Supabase sign-in underneath lasts for days and renews itself, so it
// is never enough on its own: without a live dashboard session the admin
// is signed out, whether 2FA (lib/feature-flags.ts) is on or off. Until
// v1.25.1, with 2FA off, the Supabase sign-in alone let an admin back in
// hours later; the 15-minute limit only held while a tab stayed open.

export type AdminRoute = "login" | "verify" | "protected";

export type AdminRequest = {
  /** The Supabase user, or null when not signed in. */
  userId: string | null;
  /** The user named by a valid, unexpired admin_otp_session cookie. */
  sessionUserId: string | null;
  /** The user named by a valid, unexpired admin_pending_2fa cookie. */
  pendingUserId: string | null;
  route: AdminRoute;
  /** Server actions are let through; requireAdmin() checks them. */
  isServerAction: boolean;
};

export type AdminRedirect = "/admin" | "/admin/login" | "/admin/verify-otp";

export function hasActiveAdminSession(userId: string | null, sessionUserId: string | null): boolean {
  return Boolean(userId && sessionUserId && sessionUserId === userId);
}

/** Where to send a page request under /admin (or /dashboard), or null to let it through. */
export function decideAdminRequest(request: AdminRequest): AdminRedirect | null {
  if (request.isServerAction) return null;

  const active = hasActiveAdminSession(request.userId, request.sessionUserId);
  const pending = Boolean(request.userId && request.pendingUserId && request.pendingUserId === request.userId);

  switch (request.route) {
    case "verify":
      if (active) return "/admin";
      // A code can only be checked after the password step.
      return pending ? null : "/admin/login";
    case "login":
      // The login page shows even mid-2FA: signing in again is how a
      // stuck step gets a fresh code.
      return active ? "/admin" : null;
    case "protected":
      if (active) return null;
      return pending ? "/admin/verify-otp" : "/admin/login";
  }
}

/**
 * How recent a password sign-in must be to start a dashboard session.
 * The login form starts the session seconds after the password check;
 * an old Supabase session (an admin who walked away hours ago) must not
 * be able to start a new 15-minute window without the password.
 */
export const PASSWORD_SIGN_IN_MAX_AGE_MS = 10 * 60 * 1000;

type AmrEntry = { method?: unknown; timestamp?: unknown };

/**
 * Whether the Supabase session's last password sign-in is recent, read
 * from the access token's `amr` claim ({ method, timestamp } entries,
 * timestamps in seconds). Returns null when the token doesn't say (no
 * claims, or the plain string form of `amr`), so a format change can't
 * lock admins out; the caller then keeps the earlier behaviour.
 */
export function isRecentPasswordSignIn(
  claims: { amr?: unknown } | null | undefined,
  nowMs: number,
  maxAgeMs: number = PASSWORD_SIGN_IN_MAX_AGE_MS
): boolean | null {
  const amr = claims?.amr;
  if (!Array.isArray(amr) || amr.length === 0) return null;
  const entries = amr.filter((entry): entry is AmrEntry => Boolean(entry) && typeof entry === "object");
  if (entries.length === 0) return null;
  const timed = entries.filter((entry) => typeof entry.timestamp === "number" && Number.isFinite(entry.timestamp));
  if (timed.length === 0) return null;
  const passwordTimes = timed.filter((entry) => entry.method === "password").map((entry) => (entry.timestamp as number) * 1000);
  if (passwordTimes.length === 0) return false;
  return nowMs - Math.max(...passwordTimes) <= maxAgeMs;
}
