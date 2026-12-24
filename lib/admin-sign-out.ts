// lib/admin-sign-out.ts
//
// The confirmation shown when an administrator presses "Sign out" in the
// dashboard (components/admin/SignOutButton.tsx): its wording and the
// small state machine behind it. Pure, no React or DOM, so it's tested
// directly (tests/unit/admin-sign-out.test.ts).
//
// "Stay signed in" is the safe default and has the focus when the dialog
// opens; cancelling (that button, Escape, or a click outside the dialog)
// changes nothing. Only "Sign out" runs the existing sign-out
// (app/admin/session-actions.ts logoutAdmin: the Supabase session and the
// dashboard session cookie both go), and nothing can cancel it once it
// has started. If it fails, the dialog stays open with a message.
//
// This is the dashboard's own button only. Closing the tab still gets the
// browser's own "Leave site?" warning (components/admin/TabCloseGuard.tsx),
// whose wording pages can't change; the inactivity sign-out
// (components/admin/SessionTimer.tsx) doesn't ask.

export type SignOutCopy = {
  title: string;
  message: string;
  cancelLabel: string;
  confirmLabel: string;
  pendingLabel: string;
};

/**
 * What signing back in will take. With 2FA on (lib/feature-flags.ts) that
 * is the password and an emailed code, or an owner-issued recovery code;
 * with it off, the email address and password only.
 */
export function signOutConfirmCopy(twoFactorRequired: boolean): SignOutCopy {
  return {
    title: "Sign out of the admin dashboard?",
    message: twoFactorRequired
      ? "You’ll be signed out. To sign back in, you’ll need your password and a one-time code sent to your admin email. If email delivery is unavailable, use an owner-issued recovery code."
      : "You’ll be signed out. To sign back in, you’ll need your email address and password.",
    cancelLabel: "Stay signed in",
    confirmLabel: "Sign out",
    pendingLabel: "Signing out…",
  };
}

export const SIGN_OUT_FAILED_MESSAGE = "You’re still signed in: signing out didn’t go through. Check your connection and try again.";

export type SignOutPhase = "idle" | "confirming" | "signing-out";
export type SignOutState = { phase: SignOutPhase; error: string | null };
export type SignOutEvent = { type: "open" } | { type: "cancel" } | { type: "confirm" } | { type: "failed" };

export const INITIAL_SIGN_OUT_STATE: SignOutState = { phase: "idle", error: null };

export function signOutReducer(state: SignOutState, event: SignOutEvent): SignOutState {
  switch (event.type) {
    case "open":
      return state.phase === "idle" ? { phase: "confirming", error: null } : state;
    case "cancel":
      // Once the sign-out has started, it finishes (or fails): no cancelling halfway.
      return state.phase === "confirming" ? INITIAL_SIGN_OUT_STATE : state;
    case "confirm":
      return state.phase === "confirming" ? { phase: "signing-out", error: null } : state;
    case "failed":
      return state.phase === "signing-out" ? { phase: "confirming", error: SIGN_OUT_FAILED_MESSAGE } : state;
  }
}
