import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site-url';
import { getHomepageAnchorPlan, getHomepageSections } from '@/lib/queries/homepage';
import { getPublishedPostDates } from '@/lib/queries/posts';
import { buildSitemapEntries, type SitemapPost } from '@/lib/sitemap';

// Reads published content (posts, phases, whether the Notable People
// gallery exists), so it's generated per request from cached reads instead
// of once at build time: a build-time run would query Supabase during
// `next build`, which CI can't do (see the force-dynamic note in
// app/(site)/layout.tsx). DO NOT REMOVE: without it Next prerenders this
// route at build time.
export const dynamic = 'force-dynamic';

// The entries themselves (which pages, which dates) are lib/sitemap.ts's
// buildSitemapEntries.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [plan, sections, posts] = await Promise.all([
    getHomepageAnchorPlan(),
    getHomepageSections(),
    // A failed posts read still serves the public pages, instead of a 500
    // that would hide every URL from search engines until the next fetch.
    getPublishedPostDates().catch((err: unknown): SitemapPost[] => {
      console.error('[sitemap] posts:', err instanceof Error ? err.message : err);
      return [];
    }),
  ]);

  return buildSitemapEntries({
    baseUrl: SITE_URL,
    hasNotablePeople: Boolean(plan.notablePeopleFeatureId),
    posts,
    phaseIds: ((sections.phases as { id: string }[] | null) ?? []).map((phase) => phase.id),
  });
}
