// scripts/export-email-logo.tsx
//
// Writes the email copies of the site's "DC" tab icon:
//   source: lib/brand-mark.tsx, the drawing behind the browser-tab icon
//           (app/icon.tsx: PNG, 32 and 48 px; public/favicon.ico: an ICO
//           file holding those two PNGs). ICO isn't an email image format,
//           and 48 px is soft on high-density screens.
//   targets:
//     public/email-assets/dc-logo-192.png: the logo inside every email's
//       header. PNG, 8-bit RGBA (transparent background), 192 x 192 px,
//       rendered by the same code (next/og ImageResponse) at a larger
//       size. Emails show it at 32, 48 or 64 px (LOGO_SIZES).
//     public/email-assets/dc-avatar-512.png: the same mark on the emails'
//       navy header colour, 512 x 512 px, for a picture that inboxes show
//       in a circle beside the sender (a contact photo the owner sets in
//       their own address book, a profile photo). The letters are smaller
//       than in the logo so a circular crop never cuts them. Nothing on the
//       site uses it, and an email can't set that picture
//       (docs/email-system.md, "The picture beside the sender").
//
// Run it only if the mark itself changes: `npm run email:logo`. A file is
// then a new image, so give it a new name (and update SITE_LOGO_PATH or
// SITE_AVATAR_FILE in lib/email/appearance.ts and the checksums in
// tests/unit/email-logo.test.ts): email apps and their image proxies keep
// copies of an image by its address, so a changed image at an old address
// may never be fetched again.
//
// Usage: npx tsx scripts/export-email-logo.tsx [--check]
//   --check  compare with the committed files instead of writing them.

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { brandMark } from "../lib/brand-mark";
import {
  DEFAULT_HEADER_COLOR,
  SITE_AVATAR_FILE,
  SITE_AVATAR_PIXELS,
  SITE_LOGO_FILE,
  SITE_LOGO_PIXELS,
} from "../lib/email/appearance";

/** The mark at 80% of the avatar's size, centred on the header colour: inside a circle's safe area. */
function avatar(size: number) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: DEFAULT_HEADER_COLOR }}>
      <div style={{ width: Math.round(size * 0.8), height: Math.round(size * 0.8), display: "flex" }}>{brandMark(Math.round(size * 0.8))}</div>
    </div>
  );
}

const FILES = [
  { file: SITE_LOGO_FILE, pixels: SITE_LOGO_PIXELS, draw: brandMark },
  { file: SITE_AVATAR_FILE, pixels: SITE_AVATAR_PIXELS, draw: avatar },
];

async function main() {
  let allSame = true;
  for (const { file, pixels, draw } of FILES) {
    const target = path.join(process.cwd(), "public", ...file.split("/"));
    const response = new ImageResponse(draw(pixels), { width: pixels, height: pixels });
    const png = Buffer.from(await response.arrayBuffer());
    if (process.argv.includes("--check")) {
      const same = readFileSync(target).equals(png);
      allSame &&= same;
      console.log(same ? `${file} matches the DC mark (${png.length} bytes).` : `${file} differs from the DC mark.`);
      continue;
    }
    writeFileSync(target, png);
    console.log(`Wrote ${file} (${png.length} bytes, ${pixels} x ${pixels} px).`);
  }
  if (process.argv.includes("--check")) process.exit(allSame ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
