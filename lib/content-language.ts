// lib/content-language.ts
//
// Which language a block of public text is in, for its lang attribute
// (SEO audit R-09) and og:locale. The site is Bengali-first in its
// content and English in its interface: <html lang="en"> stays (the
// navigation, buttons, forms, dates and the dashboard are English), and
// every Bengali block says so itself.
//
// Posts: each post has a language, Bengali unless an admin marks it
// English (posts.language). A Bengali post may also carry an English
// headline an admin wrote (posts.title_en), marked lang="en". Nothing is
// translated or generated here; an empty English headline shows nothing.
//
// Admin-written site text (the hero headline and bio) has no language
// field: scriptLanguage() tells Bengali from English by its letters, the
// two scripts having no letters in common.
//
// Before supabase/migrations/20261223000000_post_language_and_home_title.sql
// is applied the columns are absent; absent means Bengali, no English
// headline. Pure (no server-only imports).

export const CONTENT_LANGUAGES = ["bn", "en"] as const;
export type ContentLanguage = (typeof CONTENT_LANGUAGES)[number];

export const DEFAULT_CONTENT_LANGUAGE: ContentLanguage = "bn";

/** The page's own language: <html lang> in app/layout.tsx. */
export const INTERFACE_LANGUAGE: ContentLanguage = "en";

export const CONTENT_LANGUAGE_LABELS: Record<ContentLanguage, string> = {
  bn: "Bengali (বাংলা)",
  en: "English",
};

/** og:locale for each language; India for both, where the site and its readers are. */
const OG_LOCALES: Record<ContentLanguage, string> = { bn: "bn_IN", en: "en_IN" };

/** Anything but an explicit "en" is Bengali: the default, and what every existing post is. */
export function toContentLanguage(value: unknown): ContentLanguage {
  return value === "en" ? "en" : DEFAULT_CONTENT_LANGUAGE;
}

export function postLanguage(post: { language?: string | null }): ContentLanguage {
  return toContentLanguage(post.language);
}

export function ogLocale(language: ContentLanguage): string {
  return OG_LOCALES[language];
}

/** Whitespace collapsed to single spaces and trimmed; "" for nothing. */
export function oneLine(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

/**
 * A Bengali post's English headline, as the admin wrote it, or null: none
 * was written, it is blank, or the post itself is in English (its headline
 * already is the English one).
 */
export function englishHeadline(post: { language?: string | null; title_en?: string | null }): string | null {
  if (postLanguage(post) === "en") return null;
  return oneLine(post.title_en) || null;
}

const BENGALI_LETTER = /[\u0980-\u09FF]/gu;
const LATIN_LETTER = /[A-Za-z]/g;

/** "bn" or "en" by which script has more letters; null for text with neither (digits, symbols, nothing). */
export function scriptLanguage(text: string | null | undefined): ContentLanguage | null {
  const value = text ?? "";
  const bengali = value.match(BENGALI_LETTER)?.length ?? 0;
  const latin = value.match(LATIN_LETTER)?.length ?? 0;
  if (bengali === 0 && latin === 0) return null;
  return bengali >= latin ? "bn" : "en";
}

/**
 * The lang attribute for a block inside a page whose language is `around`:
 * the block's language when it differs, otherwise undefined (it inherits).
 */
export function langAttribute(language: ContentLanguage | null, around: ContentLanguage = INTERFACE_LANGUAGE) {
  return language && language !== around ? language : undefined;
}
