// app/(site)/notable-works/page.tsx
//
// Full archive of every published post, pinned posts first, then newest
// first — same ordering as the homepage feed, just without its limit.
// The first batch renders here; "View More" (components/posts/
// NotableWorksArchive.tsx) appends the next batches in place, so the
// archive reads as one list. ?page=N still renders batch N on its own:
// it's where the View More link points without JavaScript (and for
// crawlers), and it keeps old shared ?page= links working.
//
// The page title, heading and the label above it are admin-editable
// (Settings -> Sections -> "Posts section & archive"; lib/works-labels.ts),
// read through the same cached getSiteSettings() as the layout. The
// heading doubles as the page's meta description. This is where the
// homepage posts section's "Read More" goes.
//
// Each page has its own URL (v1.27.0, reversing v1.15.0's single canonical
// for the whole archive): /notable-works?page=N, for N > 1, is its own
// canonical, titled "{archive title} — Page N". ?page=1 and malformed
// values 308 to /notable-works; a well-formed page past the last one is a
// 404 (Next adds noindex). The rules are lib/post-cards.ts's
// parseArchiveRequest/checkArchiveRange.

import { cache } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getPostsList } from "@/lib/queries/posts";
import { getSiteSettings } from "@/lib/queries/settings";
import { worksLabels } from "@/lib/works-labels";
import { pageOpenGraph, siteSocial } from "@/lib/social-metadata";
import {
  ARCHIVE_PAGE_SIZE,
  archivePageHref,
  checkArchiveRange,
  parseArchiveRequest,
  toPostsPage,
} from "@/lib/post-cards";
import type { PostWithMedia } from "@/types/domain";
import NotableWorksArchive from "@/components/posts/NotableWorksArchive";

type SearchParams = Promise<{ page?: string | string[] }>;

// One posts query per request, shared by generateMetadata and the page
// (React cache() keyed on the page number). null when Supabase fails: the
// count is then unknown, and checkArchiveRange lets the page stand with
// its empty state instead of answering 404.
const getArchiveList = cache(async (page: number): Promise<{ posts: PostWithMedia[]; count: number } | null> => {
  try {
    return await getPostsList({ page, pageSize: ARCHIVE_PAGE_SIZE });
  } catch (err) {
    console.error("[notable-works]", err instanceof Error ? err.message : err);
    return null;
  }
});

/** The page this request may show, or a redirect/404 (both throw, so call them outside any try). */
async function resolveArchivePage(searchParams: SearchParams) {
  const request = parseArchiveRequest((await searchParams).page);
  if (request.kind === "redirect") permanentRedirect(request.to);
  if (request.kind === "notFound") notFound();

  const list = await getArchiveList(request.page);
  if (checkArchiveRange(request.page, list?.count ?? null).kind === "notFound") notFound();
  return { page: request.page, list };
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const [settings, { page }] = await Promise.all([getSiteSettings(), resolveArchivePage(searchParams)]);
  const labels = worksLabels(settings);
  const title = page > 1 ? `${labels.title} — Page ${page}` : labels.title;
  const path = archivePageHref(page);
  return {
    title,
    description: labels.heading,
    alternates: { canonical: path },
    openGraph: pageOpenGraph(siteSocial(settings), { path, title, description: labels.heading }),
  };
}

export default async function NotableWorksPage({ searchParams }: { searchParams: SearchParams }) {
  const [settings, { page, list }] = await Promise.all([getSiteSettings(), resolveArchivePage(searchParams)]);
  const initial = toPostsPage(page, list ?? { posts: [], count: 0 });
  const labels = worksLabels(settings);

  return (
    <main className="bg-paper-100 min-h-screen">
      <div className="max-w-6xl mx-auto px-5 md:px-8 py-12 md:py-16">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--theme-primary)] hover:opacity-80 mb-8"
        >
          Back to Home
        </Link>

        {labels.eyebrow && <p className="text-[var(--theme-primary)] font-semibold text-sm mb-3">{labels.eyebrow}</p>}
        <h1 className="font-display text-3xl md:text-4xl text-navy-900 leading-tight max-w-xl mb-10">
          {labels.heading}
        </h1>

        {page > 1 && (
          <p className="-mt-6 mb-8 text-sm text-ink-600">
            Showing older posts.{" "}
            <Link href="/notable-works" className="font-semibold text-[var(--theme-primary)] hover:underline">
              Start from the latest
            </Link>
          </p>
        )}

        {initial.posts.length === 0 ? (
          <p className="text-ink-400 text-sm">
            {page > 1 ? "There are no more posts here." : "Updates will appear here soon."}
          </p>
        ) : (
          <NotableWorksArchive initial={initial} />
        )}
      </div>
    </main>
  );
}
