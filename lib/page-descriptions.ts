// lib/page-descriptions.ts
//
// Meta descriptions for the dedicated pages (/about, /notable-people),
// built only from what an admin entered: the start of the hero bio, or the
// gallery's own subtitle, names and roles. Nothing here writes copy of its
// own, so a description can never say something the page doesn't.
//
// Pure (no server-only imports).

/** Roughly what Google shows of a description; longer text is cut. */
export const DESCRIPTION_MAX = 160;

/** `text` on one line, cut at a word boundary with "…" when longer than `max`. */
export function textSnippet(text: string | null | undefined, max = DESCRIPTION_MAX): string {
  const flat = (text ?? "").replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;

  const room = flat.slice(0, max - 1);
  const lastSpace = room.lastIndexOf(" ");
  const cut = lastSpace > max / 2 ? room.slice(0, lastSpace) : room;
  return `${cut.replace(/[\s,;:.\-–—]+$/, "")}…`;
}

type GallerySlide = { title: string | null; caption: string | null };

/** "Subtitle: Name, role; Name, role", from the gallery's own fields; "" when it has no text. */
export function notablePeopleDescription(feature: { subtitle: string | null; feature_media: GallerySlide[] }): string {
  const people = feature.feature_media
    .map((m) => [m.title?.trim(), m.caption?.trim()].filter(Boolean).join(", "))
    .filter(Boolean)
    .join("; ");
  const lead = feature.subtitle?.trim() ?? "";

  if (lead && people) return textSnippet(`${lead}${/[.!?:]$/.test(lead) ? "" : ":"} ${people}`);
  return textSnippet(lead || people);
}
