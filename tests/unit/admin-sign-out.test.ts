// The dashboard's "Sign out" confirmation (lib/admin-sign-out.ts, used by
// components/admin/SignOutButton.tsx): its exact wording with 2FA on and
// off, and that only "Sign out" signs out. Cancelling leaves the session
// alone, and a sign-out that has started can't be cancelled halfway.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  INITIAL_SIGN_OUT_STATE,
  SIGN_OUT_FAILED_MESSAGE,
  signOutConfirmCopy,
  signOutReducer,
  type SignOutEvent,
  type SignOutState,
} from "@/lib/admin-sign-out";

test("with 2FA on, the dialog says a password and an emailed code (or a recovery code) will be needed", () => {
  assert.deepEqual(signOutConfirmCopy(true), {
    title: "Sign out of the admin dashboard?",
    message:
      "You’ll be signed out. To sign back in, you’ll need your password and a one-time code sent to your admin email. If email delivery is unavailable, use an owner-issued recovery code.",
    cancelLabel: "Stay signed in",
    confirmLabel: "Sign out",
    pendingLabel: "Signing out…",
  });
});

test("with 2FA off, it doesn't claim an emailed code or a recovery code is needed", () => {
  const copy = signOutConfirmCopy(false);
  assert.equal(copy.title, "Sign out of the admin dashboard?");
  assert.equal(copy.message, "You’ll be signed out. To sign back in, you’ll need your email address and password.");
  assert.ok(!/code|email delivery/i.test(copy.message));
  assert.equal(copy.cancelLabel, "Stay signed in");
  assert.equal(copy.confirmLabel, "Sign out");
});

const run = (...events: SignOutEvent["type"][]): SignOutState =>
  events.reduce<SignOutState>((state, type) => signOutReducer(state, { type } as SignOutEvent), INITIAL_SIGN_OUT_STATE);

test("pressing Sign out only asks; cancelling (Stay signed in, Escape, backdrop) goes back without signing out", () => {
  assert.deepEqual(run("open"), { phase: "confirming", error: null });
  assert.deepEqual(run("open", "cancel"), INITIAL_SIGN_OUT_STATE);
  assert.deepEqual(run("open", "open"), { phase: "confirming", error: null }, "a second press changes nothing");
  assert.deepEqual(run("confirm"), INITIAL_SIGN_OUT_STATE, "no sign-out without the question being asked");
  assert.deepEqual(run("cancel"), INITIAL_SIGN_OUT_STATE);
});

test("confirming signs out; once started it can't be cancelled; a failure asks again with a message", () => {
  assert.deepEqual(run("open", "confirm"), { phase: "signing-out", error: null });
  assert.deepEqual(run("open", "confirm", "cancel"), { phase: "signing-out", error: null }, "Escape while signing out is ignored");
  assert.deepEqual(run("open", "confirm", "confirm"), { phase: "signing-out", error: null }, "a double click signs out once");
  assert.deepEqual(run("open", "confirm", "failed"), { phase: "confirming", error: SIGN_OUT_FAILED_MESSAGE });
  assert.ok(SIGN_OUT_FAILED_MESSAGE.startsWith("You’re still signed in"));
  assert.deepEqual(run("open", "confirm", "failed", "cancel"), INITIAL_SIGN_OUT_STATE, "and can then be cancelled");
  assert.deepEqual(run("open", "confirm", "failed", "confirm"), { phase: "signing-out", error: null }, "or retried");
  assert.deepEqual(run("open", "failed"), { phase: "confirming", error: null }, "a stray failure changes nothing");
});
