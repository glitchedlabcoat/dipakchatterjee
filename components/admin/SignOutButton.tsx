// components/admin/SignOutButton.tsx
//
// The dashboard's "Sign out" button. It asks first, in a modal dialog
// (wording and rules: lib/admin-sign-out.ts): "Stay signed in" has the
// focus and leaves the session as it is; "Sign out" runs the sign-out.
// A native <dialog> opened with showModal(): the browser keeps keyboard
// focus inside it, hides the page behind it from screen readers, closes it
// on Escape (here: the same as "Stay signed in") and puts the focus back on
// this button afterwards.
"use client";

import { useEffect, useId, useReducer, useRef } from "react";
import { LogOut, Loader2 } from "lucide-react";
import { logoutAdmin } from "@/app/admin/session-actions";
import { disarmTabCloseGuard } from "@/components/admin/TabCloseGuard";
import { INITIAL_SIGN_OUT_STATE, signOutConfirmCopy, signOutReducer } from "@/lib/admin-sign-out";

export default function SignOutButton({ twoFactorRequired }: { twoFactorRequired: boolean }) {
  const [state, dispatch] = useReducer(signOutReducer, INITIAL_SIGN_OUT_STATE);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stayRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const messageId = useId();
  const copy = signOutConfirmCopy(twoFactorRequired);
  const open = state.phase !== "idle";
  const signingOut = state.phase === "signing-out";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // The safe choice has the focus whenever the question is (re)asked:
  // when the dialog opens, and after a failed attempt.
  useEffect(() => {
    if (state.phase === "confirming") stayRef.current?.focus();
  }, [state.phase, state.error]);

  async function signOut() {
    if (state.phase !== "confirming") return;
    dispatch({ type: "confirm" });
    try {
      // Clears both the Supabase session and the dashboard session cookie
      // (see app/admin/session-actions.ts): signing out of Supabase alone
      // would leave that cookie valid for its remaining TTL.
      await logoutAdmin();
    } catch {
      dispatch({ type: "failed" });
      return;
    }
    // Signed out on purpose: no "Leave site?" dialog for the redirect below.
    disarmTabCloseGuard();

    // Deliberately NOT using router.push()/router.refresh() here.
    // Calling both together races Next's client-side router cache
    // against the admin layout's server-side redirect check, which is
    // what was causing the render loop. A hard navigation guarantees
    // every server component re-reads cookies from scratch, with no
    // stale client cache involved.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/admin/login");
  }

  return (
    <>
      <button
        type="button"
        onClick={() => dispatch({ type: "open" })}
        disabled={signingOut}
        aria-haspopup="dialog"
        className="w-full flex items-center gap-2 px-3 py-2.5 rounded-md text-sm font-medium text-paper-100/70 hover:bg-white/10 hover:text-white transition-colors disabled:opacity-60"
      >
        {signingOut ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
        {signingOut ? copy.pendingLabel : copy.confirmLabel}
      </button>

      <dialog
        ref={dialogRef}
        role="alertdialog"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        aria-busy={signingOut}
        onCancel={(e) => {
          // Escape: the same as "Stay signed in"; ignored once signing out.
          e.preventDefault();
          dispatch({ type: "cancel" });
        }}
        onClick={(e) => {
          // A click on the dimmed backdrop (the dialog element itself, outside its panel).
          if (e.target === e.currentTarget) dispatch({ type: "cancel" });
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-line bg-white p-0 text-left text-ink shadow-xl backdrop:bg-navy-900/60"
      >
        <div className="p-6">
          <h2 id={titleId} className="text-lg font-semibold text-navy-900">
            {copy.title}
          </h2>
          <p id={messageId} className="mt-2 text-sm leading-relaxed text-ink-600">
            {copy.message}
          </p>
          {state.error && (
            <p role="alert" className="mt-3 text-sm text-rust">
              {state.error}
            </p>
          )}
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              ref={stayRef}
              type="button"
              onClick={() => dispatch({ type: "cancel" })}
              disabled={signingOut}
              className="inline-flex items-center justify-center rounded-md bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron disabled:opacity-60"
            >
              {copy.cancelLabel}
            </button>
            <button
              type="button"
              onClick={signOut}
              disabled={signingOut}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-rust px-4 py-2 text-sm font-semibold text-rust hover:bg-rust/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rust disabled:opacity-60"
            >
              {signingOut && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              {signingOut ? copy.pendingLabel : copy.confirmLabel}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
