// lib/login-code-notice.ts
//
// The sign-in form hands the login-code outcome message (e.g. "Brevo
// isn't responding…") to /admin/verify-otp through this tab's
// sessionStorage, in case the server has no record of it to show (the
// audit table from migration 20261224000000 not applied yet). It holds a
// message only: never a code or an address.

export const LOGIN_CODE_NOTICE_KEY = "admin-login-code-notice";
/** Older notices are ignored. */
export const LOGIN_CODE_NOTICE_MAX_AGE_MS = 2 * 60 * 1000;

export function readLoginCodeNotice(raw: string | null, now: number): string | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { message?: unknown; at?: unknown };
    if (typeof parsed.message !== "string" || typeof parsed.at !== "number") return null;
    if (now - parsed.at > LOGIN_CODE_NOTICE_MAX_AGE_MS || parsed.at > now + 5000) return null;
    return parsed.message.slice(0, 600);
  } catch {
    return null;
  }
}
