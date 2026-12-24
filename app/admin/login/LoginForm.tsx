// app/admin/login/LoginForm.tsx
//
// Step 1 of the two-step login flow: email + password only. On success,
// requestLoginOtp() (see ./actions.ts) issues the short-lived
// admin_pending_2fa cookie and sends the OTP, so this hard-navigates on
// to /admin/verify-otp next rather than straight to /admin — except for
// the "verified" step, which grants the real dashboard session right
// away. That happens both as a fail-safe (no email address for the
// account anywhere to challenge against — see lib/otp-login.ts) and
// whenever FEATURE_FLAGS.REQUIRE_OTP is off (lib/feature-flags.ts: off
// unless the owner sets ENABLE_ADMIN_2FA=true on Render).

"use client";

import { useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { Loader2 } from "lucide-react";
import { requestLoginOtp } from "./actions";
import { LOGIN_CODE_NOTICE_KEY } from "@/lib/login-code-notice";

export default function LoginForm({
  brandName,
  brandSubtitle,
  notice = null,
}: {
  brandName: string;
  brandSubtitle: string;
  /** Why the admin is here, e.g. signed out by closing the tab (see page.tsx). */
  notice?: string | null;
}) {
  const supabase = createClient();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [slow, setSlow] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    setSlow(false);
    // Brevo can take a while when it's struggling (the code is tried twice).
    const slowTimer = setTimeout(() => setSlow(true), 6000);
    try {
      await signIn();
    } finally {
      clearTimeout(slowTimer);
    }
  }

  async function signIn() {
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });

    if (signInError) {
      setError("Incorrect email or password. Please try again.");
      setLoading(false);
      return;
    }

    try {
      const result = await requestLoginOtp();
      // Hard navigation (not router.push) so the next page's server-side
      // session/cookie checks (proxy.ts, and that page's own layout) see
      // the freshly-set cookies directly, with no client router cache in
      // the mix.
      if (result.step === "verified") {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- hard navigation so /admin's server-side cookie check sees the freshly-set session (see file header)
        window.location.assign("/admin");
        return;
      }
      if (result.step === "error") {
        setError(result.message);
        setLoading(false);
        return;
      }
      // Sent, or not: /admin/verify-otp shows which, with "Send the code
      // again" and the recovery code (see actions.ts). The message also
      // travels in this tab's sessionStorage, for when the server has no
      // record of it to show (its database update not applied yet).
      if (result.outcome === "failed" && result.message) {
        try {
          sessionStorage.setItem(LOGIN_CODE_NOTICE_KEY, JSON.stringify({ message: result.message, at: Date.now() }));
        } catch {
          // Storage blocked: the page still shows the server's record.
        }
      }
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- same reason as above
      window.location.assign("/admin/verify-otp");
    } catch {
      // Only a network failure or a server crash lands here: the action
      // returns every expected failure.
      setError("Could not reach the server to send your login code. Check your connection and try again.");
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

        {notice && (
          <p className="mb-4 rounded-md border border-line bg-white px-4 py-3 text-sm text-navy-900" role="status">
            {notice}
          </p>
        )}

        <form onSubmit={handleSubmit} className="bg-white border border-line rounded-xl p-6 space-y-5">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-navy-900 mb-1.5">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border border-line bg-white px-4 py-3 text-sm text-ink focus:border-saffron focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-navy-900 mb-1.5">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border border-line bg-white px-4 py-3 text-sm text-ink focus:border-saffron focus:outline-none"
            />
          </div>

          {error && (
            <p className="text-sm text-rust" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-saffron hover:bg-saffron-600 disabled:opacity-60 text-white font-semibold py-3 rounded-md transition-colors flex items-center justify-center gap-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? "Signing in…" : "Sign In"}
          </button>
          {loading && slow && (
            <p className="text-xs text-ink-400 text-center" role="status">
              Still sending your login code; the email service is slow. Please wait…
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
