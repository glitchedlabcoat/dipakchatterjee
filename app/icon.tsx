// app/icon.tsx
//
// Code-generated browser tab icon: bold "DC" mark, transparent
// background, brand saffron (drawn by lib/brand-mark.tsx, which the
// emails' logo shares). Two sizes via generateImageMetadata so
// browsers/OS pick whichever fits (32px for tabs, 48px for higher-DPI
// bookmarks/shortcuts). public/favicon.ico is a static fallback with the
// same mark for the legacy same-origin `/favicon.ico` request browsers
// make regardless of the <link> tags this route produces.

import { ImageResponse } from "next/og";
import { brandMark } from "@/lib/brand-mark";

export function generateImageMetadata() {
  return [
    { id: "32", size: { width: 32, height: 32 }, contentType: "image/png" },
    { id: "48", size: { width: 48, height: 48 }, contentType: "image/png" },
  ];
}

export default async function Icon({ id }: { id: Promise<string> }) {
  const iconId = await id;
  const size = iconId === "48" ? 48 : 32;

  return new ImageResponse(brandMark(size), { width: size, height: size });
}
