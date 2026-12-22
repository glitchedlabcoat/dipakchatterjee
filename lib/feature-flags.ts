// lib/feature-flags.ts
//
// Single source of truth for admin login 2FA: after a correct password,
// a 6-digit code is emailed (through Brevo) to the account that is
// signing in and must be entered before the dashboard opens
// (app/admin/login/actions.ts, lib/otp-login.ts).
//
// The owner's manual switch: off unless ENABLE_ADMIN_2FA=true is set on
// Render ("true" in any case, spaces ignored). Render applies it at the
// next deploy, so use "Save and deploy" when turning it on or off. Remove
// the variable (or set it to anything else) to turn 2FA off again. In
// production a code that can't be sent blocks the sign-in; locally,
// without Brevo, the code is printed in the terminal. The 15-minute
// inactivity sign-out and the sign-out on closing the tab apply either
// way (lib/admin-access.ts, lib/admin-tab-close.ts).

export function isAdmin2faRequired(env: Record<string, string | undefined> = process.env): boolean {
  return env.ENABLE_ADMIN_2FA?.trim().toLowerCase() === "true";
}

export const FEATURE_FLAGS = {
  REQUIRE_OTP: isAdmin2faRequired(),
};
