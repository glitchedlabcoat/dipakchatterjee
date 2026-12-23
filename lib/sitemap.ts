// lib/sitemap.ts
//
// The entries of /sitemap.xml (app/sitemap.ts), built from data the route
// has already read. Pure (no server-only imports), so it's unit-tested.
//
// - Public pages carry no lastModified: none of them has a stored edit
//   date, and stamping the request time ("now") on every fetch told search
//   engines they all changed constantly.
// - Every published post is listed at its canonical /posts/{id}, with its
//   updated_at as lastModified (kept current by the posts_set_updated_at
//   trigger).
// - Published phases are listed without a date: phases have no updated_at.
// - No changefreq or priority: Google ignores both.

import type { MetadataRoute } from "next";
import { ABOUT_PATH, ARCHIVE_PATH, NOTABLE_PEOPLE_PATH } from "@/lib/site-links";

export type SitemapPost = { id: string; updated_at: string | null };

/** An ISO timestamp for a stored date, or undefined when there's none or it can't be read. */
function isoDate(value: string | null): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export function buildSitemapEntries({
  baseUrl,
  hasNotablePeople,
  posts,
  phaseIds,
}: {
  baseUrl: string;
  /** /notable-people exists only while its gallery is published (lib/site-links.ts). */
  hasNotablePeople: boolean;
  posts: SitemapPost[];
  phaseIds: string[];
}): MetadataRoute.Sitemap {
  const staticPaths = [
    "",
    ABOUT_PATH,
    ...(hasNotablePeople ? [NOTABLE_PEOPLE_PATH] : []),
    ARCHIVE_PATH,
    "/complaints",
    "/privacy",
  ];

  return [
    ...staticPaths.map((path) => ({ url: `${baseUrl}${path}` })),
    ...posts.map((post) => {
      const lastModified = isoDate(post.updated_at);
      return lastModified
        ? { url: `${baseUrl}/posts/${post.id}`, lastModified }
        : { url: `${baseUrl}/posts/${post.id}` };
    }),
    ...phaseIds.map((id) => ({ url: `${baseUrl}/phases/${id}` })),
  ];
}
