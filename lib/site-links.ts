// lib/site-links.ts
//
// One source of truth for "where can a link on the public site point
// right now?". Shared by the public layout/homepage (which drop dead
// links before rendering) and the admin link managers (which offer the
// same destinations in a picker and warn about a link the site is
// currently hiding), so both always agree.
//
// Homepage section anchors are derived from the same data the homepage
// renders from — site_settings.homepage_layout plus the published
// features/phases (see lib/homepage-layout.ts) — never from a hard-coded
// list. A link to "/#some-section" is rendered only while a section with
// that id is actually on the page; hiding, unpublishing or deleting the
// section hides the link with it, and showing the section again brings
// the link back, with no change to the link itself.
//
// Pure: no server-only imports, so the admin's client components can use
// isLiveHref() for live feedback while an admin types a URL.

import type { Feature, NavLink, Phase } from "@/types/domain";
import { FEATURE_TYPE_LABELS } from "@/types/domain";
import { computeHomepageOrder, featureIdFromKey, phaseIdFromKey, POSTS_SECTION_KEY } from "@/lib/homepage-layout";
import { SITE_URL } from "@/lib/site-url";

// The hero sits at the top of every homepage. It takes the "about" id so
// the long-standing "About" nav link lands on it — unless a published
// About-type feature section exists, which has always owned that id.
const HERO_OR_ABOUT_ID = "about";
const FIRST_GALLERY_ID = "public-life";
const POSTS_FEED_ID = "works";
const MAIN_ID = "main"; // <main id="main">, the skip-link target
const FOOTER_ID = "contact"; // <footer id="contact">, on every page

// The dedicated pages behind the homepage sections. /about shows the hero
// (always on the homepage, so always live); /notable-people shows the
// gallery that holds #public-life, so it exists only while that gallery
// is published, and links to it follow the gallery's visibility exactly
// like "/#public-life" links do.
export const ABOUT_PATH = "/about";
export const NOTABLE_PEOPLE_PATH = "/notable-people";
export const ARCHIVE_PATH = "/notable-works";
const PAGE_NEEDS_SECTION: Record<string, string> = { [NOTABLE_PEOPLE_PATH]: FIRST_GALLERY_ID };

export type HomepageAnchor = { id: string; label: string };

export type HomepageAnchorPlan = {
  /** Section keys in render order (same as computeHomepageOrder). */
  order: string[];
  /** id for the element wrapping the hero, or null when an About feature owns "about". */
  heroAnchorId: string | null;
  /** feature id -> the id attribute of its <section>. */
  featureAnchorIds: Map<string, string>;
  /** Every navigable homepage section, in page order (labels are for the admin). */
  anchors: HomepageAnchor[];
  /** Every id a "/#..." link may target right now. */
  liveIds: Set<string>;
  /** The gallery shown at /notable-people (the one holding #public-life), or null when none is published. */
  notablePeopleFeatureId: string | null;
};

/**
 * Works out the id of every homepage section from the published content.
 * `features` and `phases` must be the published rows only — the ones the
 * homepage actually renders.
 */
export function planHomepageAnchors(input: {
  storedOrder: unknown;
  features: Pick<Feature, "id" | "type" | "title" | "display_order">[];
  phases: Pick<Phase, "id" | "title" | "sort_order">[];
  showPostsFeed: boolean;
  heroLabel: string;
  postsLabel: string;
}): HomepageAnchorPlan {
  const order = computeHomepageOrder(input.storedOrder, input.features, input.phases);
  const featureById = new Map(input.features.map((f) => [f.id, f]));
  const phaseById = new Map(input.phases.map((p) => [p.id, p]));

  const featureAnchorIds = new Map<string, string>();
  const sectionAnchors: HomepageAnchor[] = [];
  const claimed = new Set<string>();
  let notablePeopleFeatureId: string | null = null;

  // Fixed ids ("about", "public-life") go to the first section of their
  // type in page order; any later one gets its own feature-<id>, so two
  // galleries never share an id.
  function claim(preferred: string | null, fallback: string) {
    if (preferred && !claimed.has(preferred)) {
      claimed.add(preferred);
      return preferred;
    }
    return fallback;
  }

  for (const key of order) {
    if (key === POSTS_SECTION_KEY) {
      if (input.showPostsFeed) sectionAnchors.push({ id: POSTS_FEED_ID, label: input.postsLabel });
      continue;
    }

    const featureId = featureIdFromKey(key);
    if (featureId) {
      const feature = featureById.get(featureId);
      if (!feature) continue;
      const preferred =
        feature.type === "about" ? HERO_OR_ABOUT_ID : feature.type === "public_life_gallery" ? FIRST_GALLERY_ID : null;
      const id = claim(preferred, `feature-${feature.id}`);
      featureAnchorIds.set(feature.id, id);
      if (id === FIRST_GALLERY_ID) notablePeopleFeatureId = feature.id;
      sectionAnchors.push({ id, label: feature.title?.trim() || FEATURE_TYPE_LABELS[feature.type] });
      continue;
    }

    const phaseId = phaseIdFromKey(key);
    if (phaseId) {
      const phase = phaseById.get(phaseId);
      if (phase) sectionAnchors.push({ id: `phase-${phase.id}`, label: phase.title });
    }
    // "organizations" has no anchor.
  }

  const heroAnchorId = claimed.has(HERO_OR_ABOUT_ID) ? null : HERO_OR_ABOUT_ID;
  const anchors: HomepageAnchor[] = [
    ...(heroAnchorId ? [{ id: heroAnchorId, label: input.heroLabel }] : []),
    ...sectionAnchors,
    { id: FOOTER_ID, label: "Contact (footer)" },
  ];

  return {
    order,
    heroAnchorId,
    featureAnchorIds,
    anchors,
    liveIds: new Set([MAIN_ID, ...anchors.map((a) => a.id)]),
    notablePeopleFeatureId,
  };
}

/** "#works" -> "/#works" (so it works from every page, not just the homepage); trims. */
export function normalizeSiteHref(url: string): string {
  const href = url.trim();
  return href.startsWith("#") ? `/${href}` : href;
}

const SITE_ORIGIN = new URL(SITE_URL).origin;

/**
 * The homepage section a link points at: "works" for "/#works", "" for a
 * bare "/#", or null when the link isn't to a section of this site's
 * homepage (another page, another site, mailto:, the homepage itself).
 */
export function homepageFragment(url: string): string | null {
  const href = normalizeSiteHref(url);
  if (!href.includes("#")) return null;
  let parsed: URL;
  try {
    parsed = new URL(href, SITE_URL);
  } catch {
    return null;
  }
  if (parsed.origin !== SITE_ORIGIN || parsed.pathname !== "/") return null;
  return decodeURIComponent(parsed.hash.slice(1));
}

/** "/notable-people" for any link to that page of this site (trailing slash, query and full URL included), else null. */
function sitePath(url: string): string | null {
  try {
    const parsed = new URL(normalizeSiteHref(url), SITE_URL);
    if (parsed.origin !== SITE_ORIGIN) return null;
    return parsed.pathname.length > 1 ? parsed.pathname.replace(/\/+$/, "") : parsed.pathname;
  } catch {
    return null;
  }
}

/**
 * False for an empty link, a homepage-section link whose section isn't on
 * the page now, or a link to a dedicated page whose section isn't either
 * (see PAGE_NEEDS_SECTION).
 */
export function isLiveHref(url: string, liveIds: ReadonlySet<string>): boolean {
  if (url.trim() === "") return false;
  const fragment = homepageFragment(url);
  if (fragment !== null) return fragment !== "" && liveIds.has(fragment);
  const path = sitePath(url);
  const neededSection = path ? PAGE_NEEDS_SECTION[path] : undefined;
  return neededSection === undefined || liveIds.has(neededSection);
}

/** The rows a visitor should see: visible (where the row has a toggle) and live, urls normalized. */
export function publicLinks<T extends { url: string; is_visible?: boolean | null }>(
  rows: T[],
  liveIds: ReadonlySet<string>
): T[] {
  return rows
    .filter((row) => row.is_visible !== false && isLiveHref(row.url, liveIds))
    .map((row) => ({ ...row, url: normalizeSiteHref(row.url) }));
}

export type PublicNavLink = Pick<NavLink, "id" | "label" | "url">;

// Safety net for a database where the nav_links table can't be read at
// all (its query errored). An empty or all-hidden table is an admin's
// choice and renders an empty menu instead.
export const FALLBACK_NAV_LINKS: PublicNavLink[] = [
  { id: "fallback-about", label: "About", url: "/#about" },
  { id: "fallback-public-life", label: "Public Life", url: "/#public-life" },
  { id: "fallback-works", label: "Notable Works", url: "/#works" },
  { id: "fallback-contact", label: "Contact", url: "/#contact" },
];

/**
 * The header nav as sent to the browser: only the visible, live rows and
 * only the fields the header renders (hidden rows never leave the server).
 * `rows` is null when the nav_links query failed.
 */
export function resolveNavLinks(rows: NavLink[] | null, liveIds: ReadonlySet<string>): PublicNavLink[] {
  const source: (PublicNavLink | NavLink)[] = rows ?? FALLBACK_NAV_LINKS;
  return publicLinks(source, liveIds).map(({ id, label, url }) => ({ id, label, url }));
}

export type LinkDestination = { label: string; href: string };

/** What an admin's link managers pass around: picker options plus the ids the site renders now. */
export type LinkTargets = { destinations: LinkDestination[]; liveIds: string[] };

/** Every place a link can usefully point, for the admin's URL picker. */
export function siteDestinations(plan: HomepageAnchorPlan, postsLabel: string, aboutLabel = "About"): LinkDestination[] {
  const gallery = plan.notablePeopleFeatureId ? plan.anchors.find((a) => a.id === FIRST_GALLERY_ID) : undefined;
  return [
    { label: "Homepage (top)", href: "/" },
    ...plan.anchors.map((a) => ({ label: `Homepage section: ${a.label}`, href: `/#${a.id}` })),
    { label: `Page: ${aboutLabel} (full bio)`, href: ABOUT_PATH },
    ...(gallery ? [{ label: `Page: ${gallery.label} (full gallery)`, href: NOTABLE_PEOPLE_PATH }] : []),
    { label: `Page: ${postsLabel} (full archive)`, href: ARCHIVE_PATH },
    { label: "Page: Submit a Complaint", href: "/complaints" },
    { label: "Page: Privacy & Copyright", href: "/privacy" },
  ];
}
