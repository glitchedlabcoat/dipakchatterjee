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

/** Markdown-free text, cut at Bengali word boundaries without splitting graphemes. */
export function plainTextSnippet(text: string | null | undefined, max = DESCRIPTION_MAX): string {
  const plain = (text ?? "")
    .replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, "$1")
    .replace(/<https?:\/\/[^>]+>/g, " ")
    .replace(/<\/?[^>]+>/g, " ")
    .replace(/^\s{0,3}(?:#{1,6}\s+|>\s?|[-*+]\s+|\d+[.)]\s+)/gm, "")
    .replace(/^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*$/gm, " ")
    .replace(/[`*_~|]/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();

  if (plain.length <= max) return plain;
  if (max <= 1) return max > 0 ? "…" : "";

  const room = max - 1;
  let cutAt = 0;
  for (const part of new Intl.Segmenter("bn", { granularity: "word" }).segment(plain)) {
    const end = part.index + part.segment.length;
    if (end > room) break;
    if (part.isWordLike) cutAt = end;
  }

  // Fall back to grapheme boundaries only if the first word exceeds the limit.
  if (cutAt === 0) {
    for (const part of new Intl.Segmenter("bn", { granularity: "grapheme" }).segment(plain)) {
      const end = part.index + part.segment.length;
      if (end > room) break;
      cutAt = end;
    }
  }

  return `${plain.slice(0, cutAt).replace(/[\s,;:.\-–—]+$/, "")}…`;
}

type GallerySlide = { title: string | null; caption: string | null };

/** "Subtitle: Name, role; Name, role", from the gallery's own fields; "" when it has no text. */
export function notablePeopleDescription(feature: { subtitle: string | null; feature_media: GallerySlide[] }): string {
  const people = feature.feature_media
    .map((m) => [m.title?.trim(), m.caption?.trim()].filter(Boolean).join(", "))
    .filter(Boolean)
    .join("; ");
  const lead = feature.subtitle?.trim() ?? "";

  if (lead && people) return plainTextSnippet(`${lead}${/[.!?:]$/.test(lead) ? "" : ":"} ${people}`);
  return plainTextSnippet(lead || people);
}
