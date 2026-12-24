// scripts/export-email-logo.tsx
//
// Writes the email copy of the site's "DC" tab icon:
//   source: lib/brand-mark.tsx, the drawing behind the browser-tab icon
//           (app/icon.tsx: PNG, 32 and 48 px; public/favicon.ico: an ICO
//           file holding those two PNGs). ICO isn't an email image format,
//           and 48 px is soft on high-density screens.
//   target: public/email-assets/dc-logo-192.png, PNG, 8-bit RGBA
//           (transparent background), 192 x 192 px, rendered by the same
//           code (next/og ImageResponse) at a larger size. Emails show it
//           at 32, 48 or 64 px (lib/email/appearance.ts LOGO_SIZES).
//
// Run it only if the mark itself changes: `npm run email:logo`. The file
// is then a new image, so give it a new name (and update
// SITE_LOGO_PATH in lib/email/appearance.ts and the checksum in
// tests/unit/email-logo.test.ts): email apps and their image proxies keep
// copies of an image by its address, so a changed image at an old address
// may never be fetched again.
//
// Usage: npx tsx scripts/export-email-logo.tsx [--check]
//   --check  compare with the committed file instead of writing it.

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { brandMark } from "../lib/brand-mark";
import { SITE_LOGO_FILE, SITE_LOGO_PIXELS } from "../lib/email/appearance";

const target = path.join(process.cwd(), "public", ...SITE_LOGO_FILE.split("/"));

async function main() {
  const response = new ImageResponse(brandMark(SITE_LOGO_PIXELS), { width: SITE_LOGO_PIXELS, height: SITE_LOGO_PIXELS });
  const png = Buffer.from(await response.arrayBuffer());
  if (process.argv.includes("--check")) {
    const same = readFileSync(target).equals(png);
    console.log(same ? `${SITE_LOGO_FILE} matches the DC mark (${png.length} bytes).` : `${SITE_LOGO_FILE} differs from the DC mark.`);
    process.exit(same ? 0 : 1);
  }
  writeFileSync(target, png);
  console.log(`Wrote ${SITE_LOGO_FILE} (${png.length} bytes, ${SITE_LOGO_PIXELS} x ${SITE_LOGO_PIXELS} px).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
