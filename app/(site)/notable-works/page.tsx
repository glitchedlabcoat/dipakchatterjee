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

import Link from "next/link";
import type { Metadata } from "next";
import { getPostsListOrEmpty } from "@/lib/queries/posts";
import { getSiteSettings } from "@/lib/queries/settings";
import { worksLabels } from "@/lib/works-labels";
import { ARCHIVE_PAGE_SIZE, parseArchivePage, toPostsPage } from "@/lib/post-cards";
import NotableWorksArchive from "@/components/posts/NotableWorksArchive";

export async function generateMetadata(): Promise<Metadata> {
  const labels = worksLabels(await getSiteSettings());
  return {
    title: labels.title,
    description: labels.heading,
    alternates: { canonical: "/notable-works" },
  };
}

export default async function NotableWorksPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;
  const page = parseArchivePage(pageParam);

  const [settings, list] = await Promise.all([
    getSiteSettings(),
    getPostsListOrEmpty({ page, pageSize: ARCHIVE_PAGE_SIZE }),
  ]);
  const initial = toPostsPage(page, list);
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
