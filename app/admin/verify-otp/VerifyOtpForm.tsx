// app/admin/verify-otp/VerifyOtpForm.tsx
//
// Step 2 of the two-step login flow. Only ever reachable with a valid
// admin_pending_2fa cookie (proxy.ts bounces anyone else back to
// /admin/login before this page even renders) — see that file and
// app/admin/login/actions.ts for the rest of the flow.

"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, Loader2 } from "lucide-react";
import { requestLoginOtp, verifyLoginOtp } from "@/app/admin/login/actions";

const NEW_CODE_COOLDOWN_SECONDS = 30;

export default function VerifyOtpForm({ brandName, brandSubtitle }: { brandName: string; brandSubtitle: string }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [newCodeCooldown, setNewCodeCooldown] = useState(0);

  useEffect(() => {
    if (newCodeCooldown <= 0) return;
    const timer = setInterval(() => setNewCodeCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [newCodeCooldown]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = await verifyLoginOtp(code);
      if (!result.ok) {
        setError(result.message);
        setLoading(false);
        return;
      }
      // Hard navigation so /admin/(protected)/layout.tsx's server-side
      // session check reads the freshly-set cookie directly.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setLoading(false);
    }
  }

  async function handleNewCode() {
    if (newCodeCooldown > 0) return;
    setError(null);
    setLoading(true);
    try {
      const result = await requestLoginOtp();
      if (result.step === "verified") {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- same reason as handleSubmit above
        window.location.assign("/admin");
        return;
      }
      if (result.step === "cooldown") {
        setNewCodeCooldown(result.retryAfterSeconds);
        setError(`Please wait ${result.retryAfterSeconds}s before requesting another code.`);
        return;
      }
      setNewCodeCooldown(NEW_CODE_COOLDOWN_SECONDS);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send a new code.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper-100 flex items-center justify-center px-5">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <p className="font-display text-2xl text-navy-900">{brandName}</p>
          <p className="text-sm text-ink-400 mt-1">{brandSubtitle}</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white border border-line rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-2 text-navy-900">
            <ShieldCheck className="w-5 h-5 text-saffron-600 shrink-0" />
            <p className="text-sm font-semibold">Enter your verification code</p>
          </div>
          <p className="text-xs text-ink-400 -mt-3">A 6-digit code was sent to the admin&apos;s email.</p>

          <div>
            <label htmlFor="otp" className="sr-only">
              6-digit code
            </label>
            <input
              id="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              className="w-full rounded-md border border-line bg-white px-4 py-3 text-center text-2xl tracking-[0.5em] text-ink focus:border-saffron focus:outline-none"
            />
          </div>

          {error && (
            <p className="text-sm text-rust" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || code.length !== 6}
            className="w-full bg-saffron hover:bg-saffron-600 disabled:opacity-60 text-white font-semibold py-3 rounded-md transition-colors flex items-center justify-center gap-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? "Verifying…" : "Verify & Sign In"}
          </button>

          <button
            type="button"
            onClick={handleNewCode}
            disabled={loading || newCodeCooldown > 0}
            className="w-full text-xs font-semibold text-ink-400 hover:text-navy-900 disabled:opacity-60 disabled:hover:text-ink-400"
          >
            {newCodeCooldown > 0 ? `Send a new code in ${newCodeCooldown}s` : "Send a new code"}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-ink-400">
          <a href="/admin/login" className="hover:text-navy-900 underline">
            Back to sign in
          </a>
        </p>
      </div>
    </div>
  );
}
