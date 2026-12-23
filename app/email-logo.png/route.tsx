// app/email-logo.png/route.tsx
//
// The site's "DC" icon (the browser-tab icon, app/icon.tsx) as a 192 px
// PNG for the header of every email the site sends
// (lib/email/appearance.ts SITE_LOGO_PATH). Same drawing
// (lib/brand-mark.tsx), just larger: emails show it at up to 64 px, so
// this stays sharp on high-density screens.
//
// Prerendered at build time ("force-static"): a plain file for the image
// proxies of Gmail, Outlook and the rest, with nothing per request.

import { ImageResponse } from "next/og";
import { brandMark } from "@/lib/brand-mark";
import { SITE_LOGO_PIXELS } from "@/lib/email/appearance";

export const dynamic = "force-static";

export function GET() {
  return new ImageResponse(brandMark(SITE_LOGO_PIXELS), { width: SITE_LOGO_PIXELS, height: SITE_LOGO_PIXELS });
}
