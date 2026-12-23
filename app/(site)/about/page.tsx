// app/(site)/about/page.tsx
//
// "About Dipak": the hero's headline, full bio, portrait and badge on a
// page of their own — where the homepage hero's "Read More" goes. Every
// word comes from Settings -> Hero & Bio (and the portrait from Media &
// Display) through lib/hero-content.ts, the same source the homepage hero
// uses, so the two never disagree. The hero has no hide switch, so this
// page always exists.
//
// Title and H1: the hero headline. Description: the start of the bio.

import Link from "next/link";
import type { Metadata } from "next";
import { getSiteSettings } from "@/lib/queries/settings";
import { heroContent, HERO_PORTRAIT_ALT } from "@/lib/hero-content";
import { plainTextSnippet } from "@/lib/page-descriptions";
import { ABOUT_PATH } from "@/lib/site-links";
import { pageOpenGraph, siteSocial } from "@/lib/social-metadata";
import { langAttribute, scriptLanguage } from "@/lib/content-language";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const hero = heroContent(settings);
  const description = plainTextSnippet(hero.body) || undefined;
  return {
    title: hero.headline,
    description,
    alternates: { canonical: ABOUT_PATH },
    openGraph: pageOpenGraph(siteSocial(settings), { path: ABOUT_PATH, title: hero.headline, description }),
  };
}

/** Blank lines in the bio separate paragraphs. */
function paragraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export default async function AboutPage() {
  const hero = heroContent(await getSiteSettings());
  const hasBadge = Boolean(hero.badgeTitle || hero.badgeSubtitle);

  return (
    <main id="main" className="bg-paper-100 min-h-screen">
      <article className="max-w-6xl mx-auto px-5 md:px-8 py-12 md:py-16">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--theme-primary)] hover:opacity-80 mb-8"
        >
          Back to Home
        </Link>

        <div className="grid grid-cols-1 md:grid-cols-[1.2fr_0.8fr] gap-10 md:gap-14 items-start">
          <div>
            {/* lang="bn" on whichever of the two the admin wrote in Bengali. */}
            <h1
              lang={langAttribute(scriptLanguage(hero.headline))}
              className="font-display text-3xl md:text-4xl text-navy-900 leading-tight"
            >
              {hero.headline}
            </h1>
            <div
              lang={langAttribute(scriptLanguage(hero.body))}
              className="mt-6 space-y-4 text-ink-600 text-base md:text-lg leading-relaxed max-w-2xl"
            >
              {paragraphs(hero.body).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </div>

          {hero.imageUrl && (
            <figure className="w-full max-w-md mx-auto md:mx-0">
              <div className="rounded-lg overflow-hidden bg-navy-800 aspect-[4/5] shadow-[0_18px_40px_-16px_rgba(21,31,51,0.35)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={hero.imageUrl}
                  alt={HERO_PORTRAIT_ALT}
                  fetchPriority="high"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              {hasBadge && (
                <figcaption className="mt-4 border-l-2 border-[var(--theme-primary)] pl-4">
                  {hero.badgeSubtitle && <p className="text-xs text-ink-400">{hero.badgeSubtitle}</p>}
                  {hero.badgeTitle && <p className="font-display text-base text-navy-900">{hero.badgeTitle}</p>}
                </figcaption>
              )}
            </figure>
          )}
        </div>
      </article>
    </main>
  );
}
