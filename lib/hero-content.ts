// lib/hero-content.ts
//
// The hero's text and portrait (Settings -> Hero & Bio, Media & Display),
// resolved once for both places that show them: the homepage hero and
// the /about page. Sharing this keeps the two identical, so the hero's
// "Read More" always leads to the same headline and bio, in full.
//
// The fallbacks are the homepage's original copy, shown while the fields
// are blank (moved here from app/(site)/page.tsx unchanged).
//
// Pure (no server-only imports).

import type { SiteSettings } from "@/types/domain";

export const FALLBACK_HERO_HEADLINE = "A life spent teaching, organising, and showing up when it matters.";
export const FALLBACK_HERO_BODY =
  "Dipak Chatterjee has spent over two decades as a schoolteacher and headmaster in Chanchal, North Malda, alongside a parallel life of community organising. This is his record of work, and a direct line for anyone who needs help.";

export const HERO_PORTRAIT_ALT = "Portrait of Dipak Chatterjee";

export type HeroContent = {
  headline: string;
  body: string;
  imageUrl: string | null;
  /** Empty when the dashboard field is blank: no placeholder badge text. */
  badgeTitle: string;
  badgeSubtitle: string;
};

type HeroFields = Partial<
  Pick<SiteSettings, "hero_headline" | "hero_body" | "hero_image_url" | "hero_badge_title" | "hero_badge_subtitle">
>;

export function heroContent(settings: HeroFields | null | undefined): HeroContent {
  return {
    headline: settings?.hero_headline?.trim() || FALLBACK_HERO_HEADLINE,
    body: settings?.hero_body?.trim() || FALLBACK_HERO_BODY,
    imageUrl: settings?.hero_image_url || null,
    badgeTitle: settings?.hero_badge_title?.trim() || "",
    badgeSubtitle: settings?.hero_badge_subtitle?.trim() || "",
  };
}
