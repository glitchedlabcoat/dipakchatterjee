// lib/brand-mark.tsx
//
// The site's "DC" mark: bold saffron letters on a transparent background.
// One drawing, used at every size so the copies can't drift apart:
//   - app/icon.tsx: the browser-tab icon (32 and 48 px).
//   - scripts/export-email-logo.tsx: the same mark as a 192 px PNG file,
//     public/email-assets/dc-logo-192.png, for the header of the site's
//     emails (lib/email/appearance.ts SITE_LOGO_PATH). Re-run it, and
//     give the file a new name, if this drawing changes.
//   - app/email-logo.png/route.tsx: that PNG at its older address, for
//     emails sent before v1.32.0.
// public/favicon.ico is a static copy of the 32 and 48 px icons.
//
// The proportions are the original icon's: letters at 0.625 of the size,
// and 2 px tighter letter spacing at 32 and 48 px, scaling up with the
// size above that.

export const BRAND_MARK_COLOR = "#C1832B";

/** The mark drawn for an ImageResponse of `size` x `size` pixels. */
export function brandMark(size: number) {
  const fontSize = Math.round(size * 0.625);
  const letterSpacing = -Math.max(2, Math.round(size / 24));
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "transparent",
      }}
    >
      <div
        style={{
          fontSize,
          fontWeight: 700,
          fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
          color: BRAND_MARK_COLOR,
          letterSpacing: `${letterSpacing}px`,
        }}
      >
        DC
      </div>
    </div>
  );
}
