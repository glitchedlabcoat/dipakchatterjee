// proxy.ts  (project root — replaces middleware.ts under Next.js 16)
//
// Runs on every request (matcher below excludes only static assets).
// Two independent jobs:
//
//   1. Security headers, site-wide: a fresh per-request CSP nonce is
//      generated and set on both the outgoing request (so Next.js's own
//      hydration/RSC inline scripts pick it up automatically — see
//      node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md)
//      and the response (so the browser enforces it). This requires
//      every page to render dynamically — /admin/login and the 404 page
//      are explicitly forced dynamic (see their files) specifically so
//      this holds site-wide with no exceptions.
//
//   2. Admin auth gate, /admin/* (and /dashboard/*, reserved for the
//      same protected area) only: refresh the Supabase session and
//      require a live dashboard session, the signed admin_otp_session
//      cookie (lib/otp-session.ts). It lasts 15 minutes and the
//      heartbeat renews it while the admin is active, so it is the
//      15-minute inactivity sign-out. The rule itself is
//      decideAdminRequest() in lib/admin-access.ts. A visitor without
//      one goes to /admin/login; one who's passed the password check
//      but not yet the 2FA code (the admin_pending_2fa cookie, set
//      right after password verification — see
//      app/admin/login/actions.ts) goes to /admin/verify-otp instead,
//      so a stuck step 1 doesn't look like a failed login. A signed-in
//      admin is redirected away from both /admin/login and
//      /admin/verify-otp. Scoped to these prefixes so public pages
//      never pay for an extra Supabase auth round trip.
//
//      This holds whether 2FA (lib/feature-flags.ts: the owner's switch,
//      ENABLE_ADMIN_2FA=true) is on or off: with it off,
//      requestLoginOtp() grants the dashboard session straight after the
//      password, and /admin/verify-otp is never reached. A session in
//      its short "closing" window after the tab was closed
//      (lib/admin-tab-close.ts) still counts here; the page that loads
//      then decides whether it resumes (a reload) or ends.
//      Until v1.25.1 a Supabase session alone counted as signed in
//      with 2FA off; Supabase sessions last for days, so admins were
//      still signed in when they came back hours later.
//
// A Server Action invoked from a client component on one of these
// pages (e.g. LoginForm.tsx's requestLoginOtp()) POSTs back to that
// same page's own URL — so the instant requestLoginOtp() grants the
// dashboard session, that page already looks "signed in" to the check
// above. Substituting a redirect Response for
// a Server Action's own request corrupts Next's action-response
// protocol (it isn't the encoded result the client's fetch is
// expecting) and surfaces to the browser as a bare "Failed to fetch" —
// the action never gets to return its result, so LoginForm.tsx's own
// window.location.assign("/admin") never runs, even though the user
// really is signed in underneath. `isServerAction` below exempts these
// requests from every redirect branch for that reason: the action
// itself decides what to return (including throwing a normal,
// try/catch-able error if it's genuinely unauthorized), and the client
// does its own navigation once that resolves.
//
// Note: proxy.ts always runs on the Node.js runtime (not Edge), so the
// full Supabase SSR client works here without any edge-compatibility
// workarounds.

import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/utils/supabase/middleware";
import { decideAdminRequest } from "@/lib/admin-access";
import {
  OTP_SESSION_COOKIE,
  PENDING_2FA_COOKIE,
  verifyOtpSessionToken,
  verifyPending2faToken,
} from "@/lib/otp-session";

function supabaseHost(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").host;
  } catch {
    return "";
  }
}

const SUPABASE_HOST = supabaseHost();

// Cloudflare R2 — every admin media URL (and, once R2_COMPLAINT_BUCKET_NAME
// is configured, complaint attachments) resolves to one of these hosts.
// R2_PUBLIC_DOMAIN serves the public admin-media bucket directly (see
// lib/r2.ts); every *presigned* URL points at the S3 endpoint instead
// (see lib/r2-complaints.ts) — admin's signed GET for a private complaint
// attachment, the browser's own direct signed PUT when uploading one, and
// the admin's direct media upload. The AWS SDK signs those virtual-hosted
// style, i.e. on the bucket's own subdomain
// (<bucket>.<account>.r2.cloudflarestorage.com), and CSP host matching is
// exact, so each bucket host is listed alongside the bare endpoint (which
// path-style URLs, used for non-DNS-safe bucket names, still need). All of
// them need to be allowed here or the browser blocks the request outright
// regardless of the URL being correctly signed; CSP is enforced
// independently of (and before) the actual HTTP response.
const R2_PUBLIC_HOST = process.env.R2_PUBLIC_DOMAIN ?? "";
const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID ?? "";
const R2_ENDPOINT_HOST = R2_ACCOUNT_ID ? `${R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : "";
const R2_BUCKET_HOSTS = R2_ENDPOINT_HOST
  ? [process.env.R2_BUCKET_NAME, process.env.R2_COMPLAINT_BUCKET_NAME]
      .filter(Boolean)
      .map((bucket) => `${bucket}.${R2_ENDPOINT_HOST}`)
  : [];
const R2_SIGNED_SOURCES = [R2_ENDPOINT_HOST, ...R2_BUCKET_HOSTS]
  .filter(Boolean)
  .map((host) => `https://${host}`)
  .join(" ");
const R2_IMG_SOURCES = [R2_PUBLIC_HOST ? `https://${R2_PUBLIC_HOST}` : "", R2_SIGNED_SOURCES].filter(Boolean).join(" ");

function buildCsp(nonce: string): string {
  const isDev = process.env.NODE_ENV === "development";

  // style-src allows 'unsafe-inline': the site's dynamic theming (CTA
  // button colors, the gallery's transform/transition, per-request CSS
  // custom properties) relies on inline `style="..."` attributes, which
  // CSP nonces cannot cover (nonces only apply to <style> elements, not
  // to the style attribute on arbitrary elements). script-src is kept
  // strict — that's the directive that actually stops injected-script
  // XSS — so this is a deliberate, scoped trade-off, not a blanket
  // weakening of the policy.
  // connect.facebook.net (script-src) is what serves the Facebook JS
  // SDK loaded by components/embeds/FacebookEmbed.tsx — inert in
  // browsers that honor 'strict-dynamic' (which ignores host allowlists
  // entirely and instead trusts scripts injected by already-nonced
  // script, which next/script's runtime is), but a required fallback
  // for the browsers that don't. www.facebook.com/web.facebook.com in
  // frame-src and www.facebook.com in connect-src are what the SDK
  // itself needs once loaded, to actually render/fetch the embedded
  // post.
  return `
    default-src 'self';
    script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://connect.facebook.net${isDev ? " 'unsafe-eval'" : ""};
    style-src 'self' 'unsafe-inline';
    img-src 'self' blob: data: https://${SUPABASE_HOST}${R2_IMG_SOURCES ? ` ${R2_IMG_SOURCES}` : ""};
    media-src 'self' https://${SUPABASE_HOST}${R2_IMG_SOURCES ? ` ${R2_IMG_SOURCES}` : ""};
    connect-src 'self' https://${SUPABASE_HOST} wss://${SUPABASE_HOST} https://www.facebook.com${R2_SIGNED_SOURCES ? ` ${R2_SIGNED_SOURCES}` : ""};
    font-src 'self';
    object-src 'none';
    base-uri 'self';
    form-action 'self';
    frame-ancestors 'none';
    frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://www.facebook.com https://web.facebook.com https://www.instagram.com;
    upgrade-insecure-requests;
  `
    .replace(/\s{2,}/g, " ")
    .trim();
}

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const { pathname } = request.nextUrl;
  const isAdminRoute = pathname.startsWith("/admin") || pathname.startsWith("/dashboard");

  let response = NextResponse.next({ request: { headers: requestHeaders } });

  if (isAdminRoute) {
    const { user } = await updateSession(request, response);
    const isLoginRoute = pathname === "/admin/login";
    const isVerifyOtpRoute = pathname === "/admin/verify-otp";
    // See the comment above: never substitute a redirect for a Server
    // Action's own request, only for an actual page load.
    const isServerAction = request.headers.has("next-action");

    // Both cookies are bound to whichever user set them — a stale
    // cookie from a previous account (or a signed session for a user
    // who's since signed out) doesn't count for either. Expired ones
    // verify as null.
    const otpSession = verifyOtpSessionToken(request.cookies.get(OTP_SESSION_COOKIE)?.value);
    const pending2fa = verifyPending2faToken(request.cookies.get(PENDING_2FA_COOKIE)?.value);

    // Server actions are never redirected (see the header):
    // requireAdmin()/requireOwner() (and the login actions' own checks)
    // are the authorization boundary for actions.
    const target = decideAdminRequest({
      userId: user?.id ?? null,
      sessionUserId: otpSession?.userId ?? null,
      pendingUserId: pending2fa?.userId ?? null,
      route: isLoginRoute ? "login" : isVerifyOtpRoute ? "verify" : "protected",
      isServerAction,
    });
    if (target) response = NextResponse.redirect(new URL(target, request.url));
  }

  response.headers.set("Content-Security-Policy", csp);
  return response;
}

// email-assets/ holds the images emails load (public/email-assets, the
// DC logo): plain files, fetched by email apps' image proxies, which need
// neither a CSP nor the admin check, so they skip this entirely.
export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico|email-assets/).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
