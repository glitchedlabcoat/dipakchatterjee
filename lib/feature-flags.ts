// lib/feature-flags.ts
//
// Single source of truth for admin login 2FA: after a correct password,
// a 6-digit code is emailed (through Brevo) and must be entered before
// the dashboard opens (app/admin/login/actions.ts, lib/otp-login.ts).
//
// On in code since v1.25.1. The earlier opt-in variable
// (ENABLE_ADMIN_2FA) is no longer read, so a leftover "false" on Render
// can't keep it off. The only way to turn it off is the emergency switch
// DISABLE_ADMIN_2FA=true on Render (exactly "true"), for when Brevo can't
// deliver codes and admins would otherwise be locked out; remove it again
// once email works. In production a code that can't be sent blocks the
// sign-in; locally, without Brevo, the code is printed in the terminal.
// The 15-minute inactivity sign-out applies either way
// (lib/admin-access.ts).

export function isAdmin2faRequired(env: Record<string, string | undefined> = process.env): boolean {
  return env.DISABLE_ADMIN_2FA !== "true";
}

export const FEATURE_FLAGS = {
  REQUIRE_OTP: isAdmin2faRequired(),
};
