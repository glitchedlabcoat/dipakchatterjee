// app/email-logo.png/route.tsx
//
// The site's "DC" icon (the browser-tab icon, app/icon.tsx) as a 192 px
// PNG, at the address emails sent before v1.32.0 use for their header
// logo. Kept so those emails keep showing it. Emails sent since then use
// the static copy of the same image, public/email-assets/dc-logo-192.png
// (lib/email/appearance.ts SITE_LOGO_PATH, written by
// scripts/export-email-logo.tsx): byte for byte the same PNG.
//
// Prerendered at build time ("force-static").

import { ImageResponse } from "next/og";
import { brandMark } from "@/lib/brand-mark";
import { SITE_LOGO_PIXELS } from "@/lib/email/appearance";

export const dynamic = "force-static";

export function GET() {
  return new ImageResponse(brandMark(SITE_LOGO_PIXELS), { width: SITE_LOGO_PIXELS, height: SITE_LOGO_PIXELS });
}
