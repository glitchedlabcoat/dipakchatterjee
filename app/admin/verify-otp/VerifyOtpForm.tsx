// app/admin/verify-otp/VerifyOtpForm.tsx
//
// Step 2 of the two-step login flow. Only ever reachable with a valid
// admin_pending_2fa cookie (proxy.ts bounces anyone else back to
// /admin/login before this page even renders) — see that file and
// app/admin/login/actions.ts for the rest of the flow.
//
// It says where the code went and until when, or why it couldn't be sent
// (from the server's record, never the code). "Send the code again"
// repeats the same code while it's valid, so any email that arrives
// works. If no email can be delivered, an owner-issued recovery code
// completes the step instead (lib/admin-recovery-code.ts).
//
// The code goes into six digit boxes (components/admin/OtpCodeInput.tsx):
// one labelled input under the boxes, so screen readers, paste and
// one-time-code autofill see a single field. Hints about what was typed
// and the server's answers share one message area, linked to the field
// and announced; after a refused code the field is focused again with
// the code selected, ready to retype.

"use client";

import { useEffect, useRef, useState } from "react";
import { ShieldCheck, Loader2, CircleAlert, KeyRound } from "lucide-react";
import { requestLoginOtp, verifyLoginOtp, verifyRecoveryCode } from "@/app/admin/login/actions";
import type { LoginCodeView } from "@/lib/otp-login";
import OtpCodeInput from "@/components/admin/OtpCodeInput";
import { LOGIN_CODE_NOTICE_KEY, readLoginCodeNotice } from "@/lib/login-code-notice";

const NEW_CODE_COOLDOWN_SECONDS = 30;

function istTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) + " IST";
}

export default function VerifyOtpForm({
  brandName,
  brandSubtitle,
  initialView,
}: {
  brandName: string;
  brandSubtitle: string;
  initialView: LoginCodeView;
}) {
  const [view, setView] = useState<LoginCodeView>(initialView);
  const [code, setCode] = useState("");
  // A hint about what was typed (OtpCodeInput), and whether the server refused the last code.
  const [hint, setHint] = useState<string | null>(null);
  const [codeRejected, setCodeRejected] = useState(false);
  const otpRef = useRef<HTMLInputElement>(null);
  const [recovery, setRecovery] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [newCodeCooldown, setNewCodeCooldown] = useState(0);
  // The sign-in form's message, if the server had no record to show.
  const [carried, setCarried] = useState<string | null>(null);

  useEffect(() => {
    try {
      const notice = readLoginCodeNotice(sessionStorage.getItem(LOGIN_CODE_NOTICE_KEY), Date.now());
      sessionStorage.removeItem(LOGIN_CODE_NOTICE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from this tab's storage after hydration
      if (notice && !initialView.problem) setCarried(notice);
    } catch {
      // Storage blocked: nothing to carry over.
    }
  }, [initialView.problem]);

  useEffect(() => {
    if (newCodeCooldown <= 0) return;
    const timer = setInterval(() => setNewCodeCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [newCodeCooldown]);

  function goToDashboard() {
    // Hard navigation so /admin/(protected)/layout.tsx's server-side
    // session check reads the freshly-set cookie directly.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/admin");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setHint(null);
    setLoading(true);
    try {
      const result = await verifyLoginOtp(code);
      if (!result.ok) {
        setError(result.message);
        setCodeRejected(true);
        setLoading(false);
        // Back to the field, code selected, so typing replaces it.
        otpRef.current?.focus();
        otpRef.current?.select();
        return;
      }
      goToDashboard();
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
      setLoading(false);
    }
  }

  async function handleRecovery(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const result = await verifyRecoveryCode(recovery);
      if (!result.ok) {
        setError(result.message);
        setLoading(false);
        return;
      }
      goToDashboard();
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
      setLoading(false);
    }
  }

  async function handleNewCode() {
    if (newCodeCooldown > 0) return;
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const result = await requestLoginOtp();
      if (result.step === "verified") {
        goToDashboard();
        return;
      }
      if (result.step === "error") {
        setError(result.message);
        return;
      }
      setView(result.view);
      if (result.outcome === "cooldown") {
        setNewCodeCooldown(result.retryAfterSeconds ?? NEW_CODE_COOLDOWN_SECONDS);
        setInfo(result.message);
        return;
      }
      setNewCodeCooldown(NEW_CODE_COOLDOWN_SECONDS);
      // The problem box shows why (from the server's record, else this answer).
      setCarried(result.outcome === "failed" && !result.view.problem ? result.message : null);
      if (result.outcome === "failed") return;
      setInfo(
        result.outcome === "resent"
          ? "The same code was sent again. Use the code from any email you get for this sign-in."
          : "A new code was sent."
      );
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  const where = view.recipient ?? "your email address";
  const problemMessage = view.problem?.message ?? carried;

  return (
    <div className="min-h-screen bg-paper-100 flex items-center justify-center px-5">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <p className="font-display text-2xl text-navy-900">{brandName}</p>
          <p className="text-sm text-ink-400 mt-1">{brandSubtitle}</p>
        </div>

        {problemMessage && (
          <div className="mb-4 rounded-md border border-rust/40 bg-white px-4 py-3 text-sm text-navy-900 flex gap-2" role="alert">
            <CircleAlert className="w-4 h-4 text-rust mt-0.5 shrink-0" aria-hidden="true" />
            <p>{problemMessage}</p>
          </div>
        )}

        {!useRecovery ? (
          <form onSubmit={handleSubmit} className="bg-white border border-line rounded-xl p-6 space-y-5">
            <div className="flex items-center gap-2 text-navy-900">
              <ShieldCheck className="w-5 h-5 text-saffron-600 shrink-0" />
              <p className="text-sm font-semibold">Enter your verification code</p>
            </div>
            <p id="otp-help" className="text-xs text-ink-400 -mt-3">
              {view.code ? (
                <>
                  A 6-digit code was sent to {where}
                  {view.code.sentAt ? ` at ${istTime(view.code.sentAt)}` : ""}. It works until {istTime(view.code.expiresAt)}.
                  {view.code.emails > 1 ? " Every email for this sign-in carries the same code." : ""} Check your spam folder too.
                </>
              ) : problemMessage ? (
                <>No code is waiting for {where}. Send the code again, or use a recovery code.</>
              ) : (
                <>A 6-digit code goes to {where}. Check your spam folder too.</>
              )}
            </p>

            <div>
              <label htmlFor="otp" className="sr-only">
                6-digit code
              </label>
              <OtpCodeInput
                id="otp"
                ref={otpRef}
                value={code}
                onChange={(next) => {
                  setCode(next);
                  setCodeRejected(false);
                }}
                invalid={codeRejected || Boolean(hint)}
                describedBy="otp-help otp-message"
                onHint={setHint}
              />
            </div>

            {(hint || error) && (
              <p id="otp-message" className="text-sm text-rust" role="alert">
                {hint ?? error}
              </p>
            )}
            {info && (
              <p className="text-sm text-forest" role="status">
                {info}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || code.length !== 6}
              className="w-full bg-saffron hover:bg-saffron-600 disabled:opacity-60 text-white font-semibold py-3 rounded-md transition-colors flex items-center justify-center gap-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? "Please wait…" : "Verify & Sign In"}
            </button>

            <button
              type="button"
              onClick={handleNewCode}
              disabled={loading || newCodeCooldown > 0}
              className="w-full text-xs font-semibold text-ink-400 hover:text-navy-900 disabled:opacity-60 disabled:hover:text-ink-400"
            >
              {newCodeCooldown > 0 ? `Send the code again in ${newCodeCooldown}s` : "Send the code again"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRecovery} className="bg-white border border-line rounded-xl p-6 space-y-5">
            <div className="flex items-center gap-2 text-navy-900">
              <KeyRound className="w-5 h-5 text-saffron-600 shrink-0" />
              <p className="text-sm font-semibold">Use a recovery code</p>
            </div>
            <p className="text-xs text-ink-400 -mt-3">
              For when the login-code email can&apos;t reach you. The site owner creates a one-time code for your account (it
              works once, for your account only, and expires). Its use is recorded and you&apos;ll be emailed a notice.
            </p>
            <div>
              <label htmlFor="recovery" className="sr-only">
                Recovery code
              </label>
              <input
                id="recovery"
                type="text"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                required
                autoFocus
                maxLength={40}
                value={recovery}
                onChange={(e) => setRecovery(e.target.value)}
                placeholder="XXXXX-XXXXX-XXXXX-XXXXX"
                className="w-full rounded-md border border-line bg-white px-4 py-3 text-center text-base tracking-wider font-mono text-ink focus:border-saffron focus:outline-none"
              />
            </div>
            {error && (
              <p className="text-sm text-rust" role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={loading || recovery.trim().length < 20}
              className="w-full bg-saffron hover:bg-saffron-600 disabled:opacity-60 text-white font-semibold py-3 rounded-md transition-colors flex items-center justify-center gap-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? "Checking…" : "Sign in with the recovery code"}
            </button>
          </form>
        )}

        <p className="mt-4 text-center text-xs text-ink-400 space-x-3">
          <button
            type="button"
            onClick={() => {
              setUseRecovery((v) => !v);
              setError(null);
              setInfo(null);
              setHint(null);
            }}
            className="hover:text-navy-900 underline"
          >
            {useRecovery ? "Enter the emailed code instead" : "Can't get the email? Use a recovery code"}
          </button>
          <a href="/admin/login" className="hover:text-navy-900 underline">
            Back to sign in
          </a>
        </p>
      </div>
    </div>
  );
}
