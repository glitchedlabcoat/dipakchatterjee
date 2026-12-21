// lib/queries/homepage.ts
//
// The homepage's "sections" content (published features with media,
// published phases, organizations, hero CTA buttons), tagged
// TAG_SECTIONS, plus the anchor plan derived from it. Moved out of
// app/(site)/page.tsx so app/(site)/layout.tsx can read the same cache
// entry: the header and footer need to know which homepage sections are
// on the page so they never render a link to one that isn't (see
// lib/site-links.ts). Settings and the posts feed have their own,
// separately-tagged caches (lib/queries/settings.ts, lib/queries/posts.ts).

import { cache } from "react";
import { createPublicClient } from "@/utils/supabase/public";
import { PUBLIC_CACHE_TAG, PUBLIC_REVALIDATE_SECONDS, TAG_SECTIONS, createTrackedCache } from "@/lib/cache";
import { getSiteSettings } from "@/lib/queries/settings";
import { planHomepageAnchors } from "@/lib/site-links";
import { worksLabels } from "@/lib/works-labels";
import type { FeatureWithMedia, Phase } from "@/types/domain";

export const getHomepageSections = cache(
  createTrackedCache(
    "/:sections",
    async () => {
      const supabase = createPublicClient();

      // .limit(200) on every branch below: a safety cap, not real pagination —
      // this content is admin-curated and small today, but these queries had
      // no upper bound at all, unlike the admin posts/features list pages
      // (see app/admin/(protected)/features/page.tsx for the same reasoning).
      const [{ data: features }, { data: phases }, { data: organizations }, { data: ctaButtons }] = await Promise.all([
        supabase
          .from("features")
          .select("*, feature_media(*)")
          .eq("is_published", true)
          .order("display_order", { ascending: true })
          .order("display_order", { foreignTable: "feature_media", ascending: true })
          .limit(200),
        supabase
          .from("phases")
          .select("*")
          .eq("is_published", true)
          .order("sort_order", { ascending: true })
          .limit(200),
        supabase.from("organizations").select("*").order("display_order", { ascending: true }).limit(200),
        supabase.from("cta_buttons").select("*").order("display_order", { ascending: true }).limit(200),
      ]);

      return { features, phases, organizations, ctaButtons };
    },
    ["homepage-sections"],
    { revalidate: PUBLIC_REVALIDATE_SECONDS, tags: [TAG_SECTIONS, PUBLIC_CACHE_TAG] }
  )
);

/**
 * Which ids the homepage renders right now, computed once per request
 * and shared by the layout (header/footer link filtering) and the
 * homepage itself (section ids, hero id, CTA filtering).
 */
export const getHomepageAnchorPlan = cache(async () => {
  const [settings, { features, phases }] = await Promise.all([getSiteSettings(), getHomepageSections()]);
  return planHomepageAnchors({
    storedOrder: settings?.homepage_layout,
    features: (features as FeatureWithMedia[] | null) ?? [],
    phases: (phases as Phase[] | null) ?? [],
    showPostsFeed: settings?.show_posts_feed_section !== false,
    heroLabel: settings?.hero_headline?.trim() || "Hero",
    postsLabel: worksLabels(settings).title,
  });
});

/**
 * The gallery shown at /notable-people: the published gallery that holds
 * #public-life on the homepage (the first one in page order), read from
 * the same cached rows the homepage renders. null when no gallery is
 * published, which makes /notable-people a 404 and drops every link to it.
 *
 * Known limit: the data model has no field that marks a gallery as
 * "Notable People", so this follows page order, like #public-life. An
 * admin who moves another gallery above it moves the page with it.
 */
export const getNotablePeopleSection = cache(async (): Promise<FeatureWithMedia | null> => {
  const [{ features }, plan] = await Promise.all([getHomepageSections(), getHomepageAnchorPlan()]);
  if (!plan.notablePeopleFeatureId) return null;
  return ((features as FeatureWithMedia[] | null) ?? []).find((f) => f.id === plan.notablePeopleFeatureId) ?? null;
});
