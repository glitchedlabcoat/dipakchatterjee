// lib/social-metadata.ts
//
// The Open Graph object each public page sends, which is what Facebook,
// WhatsApp, LinkedIn and X show when the page is shared. Next fills the
// twitter:* tags from it (title, description, image, and a
// summary_large_image card when there's an image), so no page sets a
// separate `twitter` block.
//
// Next merges metadata shallowly: a page that sets `openGraph` replaces the
// layout's whole object. So every builder here repeats the site-wide fields
// (site name, default image), and only the layout's object, siteOpenGraph(),
// leaves out `url`. A page that sets nothing inherits that object, and
// therefore no URL, rather than the homepage's.
//
// Relative `url` paths resolve against metadataBase (app/layout.tsx), the
// same way each page's `alternates.canonical` does, so og:url always
// equals the canonical. Pure (no server-only imports).

import type { Metadata } from "next";
import { textSnippet } from "@/lib/page-descriptions";

type OpenGraph = NonNullable<Metadata["openGraph"]>;

export const DEFAULT_SITE_TITLE = "Janatar Dipak";
export const DEFAULT_META_DESCRIPTION =
  "Official portfolio of Dipak Chatterjee — social worker, educationist, and community leader in Chanchal, North Malda.";

/** Posts are written in Bengali; the rest of the site has no declared language yet (audit R-09). */
const POST_LOCALE = "bn_IN";

/** Site-wide values every Open Graph object carries. */
export type SiteSocial = { siteName: string; description: string; image: string | null };

export function siteSocial(
  settings: { site_title?: string | null; meta_description?: string | null; hero_image_url?: string | null } | null
): SiteSocial {
  return {
    siteName: settings?.site_title?.trim() || DEFAULT_SITE_TITLE,
    description: settings?.meta_description?.trim() || DEFAULT_META_DESCRIPTION,
    image: settings?.hero_image_url || null,
  };
}

function images(url: string | null) {
  return url ? { images: [{ url }] } : {};
}

/** The (site) layout's Open Graph: site-wide fields only, and deliberately no url. */
export function siteOpenGraph(site: SiteSocial): OpenGraph {
  return {
    type: "website",
    siteName: site.siteName,
    title: site.siteName,
    description: site.description,
    ...images(site.image),
  };
}

/** A public page's Open Graph. `path` is the page's canonical path. */
export function pageOpenGraph(
  site: SiteSocial,
  page: { path: string; title: string; description?: string | null }
): OpenGraph {
  return {
    type: "website",
    siteName: site.siteName,
    url: page.path,
    title: page.title,
    description: page.description || site.description,
    ...images(site.image),
  };
}

type SharedPost = {
  id: string;
  title: string | null;
  body: string | null;
  thumbnail_url: string | null;
  published_at: string | null;
  updated_at: string | null;
  post_media?: { kind: "image" | "video"; public_url: string }[] | null;
};

/** The image a shared post shows: its thumbnail, else its first image, else `fallback` (the site's default). */
export function postShareImage(post: Pick<SharedPost, "thumbnail_url" | "post_media">, fallback: string | null): string | null {
  return post.thumbnail_url || post.post_media?.find((m) => m.kind === "image")?.public_url || fallback;
}

/** A post's Open Graph: an article at /posts/{id}, with the full title (only the <title> tag is shortened). */
export function postOpenGraph(site: SiteSocial, post: SharedPost): OpenGraph {
  return {
    type: "article",
    siteName: site.siteName,
    url: `/posts/${post.id}`,
    title: post.title || "Update",
    description: textSnippet(post.body) || site.description,
    ...images(postShareImage(post, site.image)),
    ...(post.published_at ? { publishedTime: post.published_at } : {}),
    ...(post.updated_at ? { modifiedTime: post.updated_at } : {}),
    locale: POST_LOCALE,
  };
}
