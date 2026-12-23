// app/(site)/notable-people/page.tsx
//
// "Notable People": the homepage gallery that holds #public-life, shown
// as a plain list (every person's photo, name and role) instead of a
// slideshow — where that gallery's "Read More" goes. Everything comes from
// Admin -> Features (the gallery's title, subtitle and slides, each slide's
// title and caption) through getNotablePeopleSection(), the same cached
// rows the homepage renders.
//
// Exists only while that gallery is published: otherwise this is a 404,
// the sitemap leaves it out, and links to it are dropped (lib/site-links.ts).
//
// Title and H1: the gallery's title. Description: its subtitle, names and
// roles (lib/page-descriptions.ts).

import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { getNotablePeopleSection } from "@/lib/queries/homepage";
import { getSiteSettings } from "@/lib/queries/settings";
import { notablePeopleDescription } from "@/lib/page-descriptions";
import { NOTABLE_PEOPLE_PATH } from "@/lib/site-links";
import { pageOpenGraph, siteSocial } from "@/lib/social-metadata";
import { FEATURE_TYPE_LABELS, type FeatureWithMedia } from "@/types/domain";

function pageTitle(feature: FeatureWithMedia): string {
  return feature.title?.trim() || FEATURE_TYPE_LABELS[feature.type];
}

export async function generateMetadata(): Promise<Metadata> {
  const [feature, settings] = await Promise.all([getNotablePeopleSection(), getSiteSettings()]);
  if (!feature) return {};

  const title = pageTitle(feature);
  const description = notablePeopleDescription(feature) || undefined;
  return {
    title,
    description,
    alternates: { canonical: NOTABLE_PEOPLE_PATH },
    openGraph: pageOpenGraph(siteSocial(settings), { path: NOTABLE_PEOPLE_PATH, title, description }),
  };
}

export default async function NotablePeoplePage() {
  const feature = await getNotablePeopleSection();
  if (!feature) notFound();

  const people = feature.feature_media;

  return (
    <main id="main" className="bg-paper-100 min-h-screen">
      <div className="max-w-6xl mx-auto px-5 md:px-8 py-12 md:py-16">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--theme-primary)] hover:opacity-80 mb-8"
        >
          Back to Home
        </Link>

        <h1 className="font-display text-3xl md:text-4xl text-navy-900 leading-tight max-w-2xl">{pageTitle(feature)}</h1>
        {feature.subtitle && <p className="mt-3 text-ink-600 leading-relaxed max-w-2xl">{feature.subtitle}</p>}
        {feature.body_markdown && (
          <div className="mt-4 text-ink-600 leading-relaxed max-w-2xl [&_p]:mb-4">
            <ReactMarkdown>{feature.body_markdown}</ReactMarkdown>
          </div>
        )}

        {people.length > 0 && (
          <ul className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {people.map((person) => (
              <li key={person.id}>
                <article className="h-full bg-white border border-line rounded-lg overflow-hidden">
                  {person.kind === "video" ? (
                    <video
                      src={person.public_url}
                      controls
                      controlsList="nodownload"
                      playsInline
                      preload="metadata"
                      className="w-full aspect-[4/5] object-cover bg-navy-900"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={person.public_url}
                      alt={person.title ?? person.caption ?? ""}
                      loading="lazy"
                      decoding="async"
                      className="w-full aspect-[4/5] object-cover object-top bg-navy-900"
                    />
                  )}
                  {(person.title || person.caption) && (
                    <div className="p-5">
                      {person.title && <h2 className="font-display text-xl text-navy-900">{person.title}</h2>}
                      {person.caption && <p className="mt-1 text-sm text-ink-600 leading-relaxed">{person.caption}</p>}
                    </div>
                  )}
                </article>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
