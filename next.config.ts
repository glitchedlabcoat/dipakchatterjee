import type { NextConfig } from "next";

// Static security headers (the CSP itself is set in proxy.ts, since it
// needs a fresh per-request nonce — see that file for why).
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  // HTTPS-only for a year once a browser has seen it. No
  // includeSubDomains: that would also force HTTPS on every subdomain
  // of the apex, and not all of them are guaranteed to serve it.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

// Supabase Storage stays in remotePatterns below for legacy media not
// yet moved by scripts/migrate-supabase-to-r2.ts; R2_PUBLIC_DOMAIN is
// added alongside it (not in place of it) so next/image keeps working
// for both during — and indefinitely after — that migration. Guarded
// on the env var actually being set so a build/dev run without R2
// configured yet doesn't fail Next's remotePatterns validation.
const remotePatterns: NonNullable<NextConfig["images"]>["remotePatterns"] = [
  {
    protocol: "https",
    hostname: "utkwwtdkhqvdshbjwikm.supabase.co",
    pathname: "/storage/v1/object/public/**",
  },
];

if (process.env.R2_PUBLIC_DOMAIN) {
  remotePatterns.push({
    protocol: "https",
    hostname: process.env.R2_PUBLIC_DOMAIN,
  });
}

const nextConfig = {
  // Bundles a minimal server + only the deps actually used into
  // .next/standalone — much smaller/lighter than `next start` on a
  // memory-constrained container (e.g. Render's free tier).
  output: "standalone",
  // Framework fingerprinting: Next.js sends an `X-Powered-By: Next.js`
  // response header by default — no reason to advertise the stack.
  poweredByHeader: false,
  reactStrictMode: true,
  // Explicit, not just relying on the (also false) default: never ship
  // browser source maps from a production build.
  productionBrowserSourceMaps: false,

  // Next's Data Cache (the in-memory side of unstable_cache — see
  // lib/cache.ts) defaults to a 50MB in-process LRU. Every entry today is
  // small Postgres row/aggregate data (verified: no image/video bytes are
  // ever cached), but on a 512MB container recovering from repeated V8
  // heap-OOM crashes (exit 134 — see the NODE_OPTIONS note in .env.example),
  // an explicit, tighter ceiling costs nothing and removes one more
  // variable from that budget instead of relying on an implicit default.
  cacheMaxMemorySize: 20 * 1024 * 1024, // 20MB

  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        // Images that emails load (public/email-assets: the DC logo). A day
        // of caching instead of public/'s default max-age=0, so email apps'
        // image proxies can keep a copy. A changed image gets a new file
        // name (scripts/export-email-logo.tsx), so this never serves a
        // stale one for long.
        source: "/email-assets/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
      },
    ];
  },

  images: {
    // Note: this only affects images rendered through next/image's
    // built-in Optimization API — this codebase deliberately renders
    // every image as a plain <img> (see the
    // `eslint-disable-next-line @next/next/no-img-element` comments
    // throughout), so minimumCacheTTL is inert today. Kept here (rather
    // than left out) so it's already correct the moment anything does
    // start using next/image, and because remotePatterns below is
    // required either way for next/image to be usable against Supabase
    // Storage URLs at all.
    minimumCacheTTL: 86400, // 24 hours
    remotePatterns,
  },
  experimental: {
    serverActions: {
      // Was 30mb for the old complaint-form FormData path; that path now
      // uploads media directly to R2 via presigned URLs (see
      // app/api/complaints/upload-url/route.ts) and every remaining
      // Server Action in the app only ever sends small JSON payloads.
      // Kept deliberately small (not the 1MB default) on this
      // memory-constrained host — see app/api/admin/upload/route.ts for
      // why an oversized request body is a real OOM risk here.
      bodySizeLimit: "1mb",
    },
  },
} satisfies NextConfig;

export default nextConfig;
