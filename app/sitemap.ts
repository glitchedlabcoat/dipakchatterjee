import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site-url';
import { getHomepageAnchorPlan } from '@/lib/queries/homepage';
import { ABOUT_PATH, ARCHIVE_PATH, NOTABLE_PEOPLE_PATH } from '@/lib/site-links';

// Reads published content (is there a Notable People gallery?), so it's
// generated per request from the cached homepage data instead of once at
// build time: a build-time run would query Supabase during `next build`,
// which CI can't do (see the force-dynamic note in app/(site)/layout.tsx).
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = SITE_URL;
  const plan = await getHomepageAnchorPlan();

  // Core static routes. /notable-people only while its gallery is
  // published: otherwise that page is a 404 (lib/site-links.ts).
  const routes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${baseUrl}${ABOUT_PATH}`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    ...(plan.notablePeopleFeatureId
      ? [
          {
            url: `${baseUrl}${NOTABLE_PEOPLE_PATH}`,
            lastModified: new Date(),
            changeFrequency: 'monthly' as const,
            priority: 0.7,
          },
        ]
      : []),
    {
      url: `${baseUrl}${ARCHIVE_PATH}`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.2,
    },
  ];

  return routes;
}
