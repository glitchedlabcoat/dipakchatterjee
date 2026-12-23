// app/(site)/page.tsx
//
// Public homepage. Hero copy, hero image, and CTA buttons come from
// site_settings/cta_buttons (editable at /admin/settings -> Hero & Bio),
// falling back to the original static index.html copy when unset. The
// hero and its bio/CTAs always render first — everything after it
// (Organizations, the posts feed, and every Feature section) renders in
// the order and visibility chosen in Settings -> Homepage Sections (see
// lib/homepage-layout.ts), so an admin can show/hide and reorder them
// without a code change.
//
// The hero itself renders twice: a `md:hidden` mobile-only version
// (heading overlaid on the image, body copy/CTAs live below it in
// normal flow so nothing overlaps or blocks taps) and a `hidden
// md:block` desktop version (components/DesktopHero.tsx) with the
// side-by-side layout. Both show the bio clipped to five lines with a
// "Read More" link to /about, where the full bio is (components/HeroBio.tsx).
//
// "Read More" links: the hero's goes to /about, the Notable People
// gallery's to /notable-people (only that gallery, and only while it's
// published: see lib/site-links.ts's notablePeopleFeatureId), and the posts
// section's to the /notable-works archive. The headline and bio come from
// lib/hero-content.ts, the same source the /about page uses.
//
// "Submit a complaint" only ever appears once per viewport — in the
// header nav (and its mobile drawer) — so it isn't duplicated beside the
// hero CTA buttons.
//
// Phases is unified into the same Modular Sections list as Image
// Gallery features (managed from /admin/features) and renders
// interleaved with them here — each phase gets its own key in
// sectionOrder (phase:<id>, alongside feature:<id>) so its position
// among Organizations/Features/Posts follows the exact order chosen in
// that unified admin list (see lib/homepage-layout.ts).
//
// Every section id (and the hero's "about" id) comes from
// lib/site-links.ts's planHomepageAnchors — the same plan the layout uses
// to drop header/footer links to sections that aren't on this page — so
// a link and its target can never disagree, and no two sections share
// an id.

import type { Metadata } from "next";
import { getSiteSettings } from "@/lib/queries/settings";
import { getHomepageAnchorPlan, getHomepageSections } from "@/lib/queries/homepage";
import { ABOUT_PATH, NOTABLE_PEOPLE_PATH, publicLinks } from "@/lib/site-links";
import { heroContent, HERO_PORTRAIT_ALT } from "@/lib/hero-content";
import { worksLabels } from "@/lib/works-labels";
import { getPostsListOrEmpty } from "@/lib/queries/posts";
import { homeTitle, pageOpenGraph, siteSocial } from "@/lib/social-metadata";
import { langAttribute, scriptLanguage } from "@/lib/content-language";
import type { CtaButton, FeatureWithMedia, Organization, Phase, SiteSettings } from "@/types/domain";
import FeatureSection from "@/components/features/FeatureSection";
import PostsFeed from "@/components/posts/PostsFeed";
import PhaseEntry from "@/components/phases/PhaseEntry";
import OrganizationsSection from "@/components/OrganizationsSection";
import CtaButtonGroup from "@/components/CtaButtonGroup";
import RevealOnScroll from "@/components/RevealOnScroll";
import HeroBio from "@/components/HeroBio";
import DesktopHero from "@/components/DesktopHero";
import { featureIdFromKey, phaseIdFromKey, ORGANIZATIONS_SECTION_KEY, POSTS_SECTION_KEY } from "@/lib/homepage-layout";

// The description still comes from app/(site)/layout.tsx's
// generateMetadata (settings-driven). The title is the layout's default,
// the search title (site_title), unless Settings -> Search snippet sets a
// homepage title (site_settings.home_title, R-06): that one is
// title.absolute, so the search title stays the short " - ..." suffix of
// every other page. This also adds the homepage's own canonical, which
// used to live as a blanket default on the root layout, and its own Open
// Graph: the homepage is now the only page whose og:url is the site root
// (lib/social-metadata.ts; the layout's has no url).
export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const site = siteSocial(settings);
  const title = homeTitle(settings);
  return {
    ...(title ? { title: { absolute: title } } : {}),
    alternates: {
      canonical: "/",
    },
    openGraph: pageOpenGraph(site, { path: "/", title: title ?? site.siteName }),
  };
}

// DO NOT REMOVE. This page has no dynamic segment, and app/(site)/layout.tsx
// now also forces dynamic for the same reason (see the comment there for
// the full story, including the CI build break this caused in 889408d) —
// but this export is kept here too as a belt-and-suspenders guard in case
// this page is ever moved out from under that layout. `dynamic` only
// controls route/HTML caching, not the `unstable_cache` fetch below.
export const dynamic = "force-dynamic";

// The homepage's "sections" content (features, phases, organizations,
// CTA buttons) comes from getHomepageSections() in
// lib/queries/homepage.ts, tagged TAG_SECTIONS. Settings and the posts
// feed come from their own shared, separately-tagged caches (see
// lib/queries/settings.ts and lib/queries/posts.ts) so an admin save to
// any one of settings/posts/sections only busts that one's cache entry,
// not the other two. See app/(site)/layout.tsx and lib/cache.ts for why
// this is cached at the data-fetch layer (unstable_cache) rather than
// via page-level ISR.

export default async function HomePage() {
  const [settings, { features, phases, organizations, ctaButtons }, anchorPlan] = await Promise.all([
    getSiteSettings(),
    getHomepageSections(),
    getHomepageAnchorPlan(),
  ]);
  const s = settings as SiteSettings | null;
  const { posts } = await getPostsListOrEmpty({ page: 1, pageSize: s?.notable_works_limit ?? 6 });

  const { headline, body, badgeSubtitle, badgeTitle } = heroContent(s);
  const themePrimary = s?.theme_primary_color || "#C1832B";
  const orgMaxPerRow = s?.org_max_per_row ?? 6;
  const orgs = (organizations as Organization[]) ?? [];
  // Same rule as the header/footer: a button to a homepage section that
  // isn't on the page (e.g. "View Notable Works" while the posts feed is
  // hidden) isn't rendered.
  const ctas = publicLinks((ctaButtons as CtaButton[]) ?? [], anchorPlan.liveIds);
  const featureList = (features as FeatureWithMedia[]) ?? [];
  const featureMap = new Map(featureList.map((f) => [f.id, f]));
  const phaseList = (phases as Phase[]) ?? [];
  const phaseMap = new Map(phaseList.map((p) => [p.id, p]));

  const sectionOrder = anchorPlan.order;

  return (
    <main id="main">
      {/* The hero's anchor ("about" unless a published About section owns
          it) wraps both hero copies, so "/#about" lands on the hero on every
          breakpoint without a duplicate id. */}
      <div id={anchorPlan.heroAnchorId ?? undefined}>
        {/* Mobile-only hero: ONLY the heading sits over the photo (with a
            gradient behind it for legibility). Body copy and CTAs live
            below it in normal document flow — never overlapping it, so
            nothing is ever visually blocked or untappable. */}
        <section className="md:hidden border-b border-line">
          <div className="relative w-full aspect-[4/5] overflow-hidden">
            {s?.hero_image_url ? (
              // fetchPriority: the hero is the page's largest visible image
              // (its LCP), and the only image the homepage preloads; every
              // image further down is loading="lazy". DesktopHero shares
              // this URL, so the two copies make one preload.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={s.hero_image_url}
                alt={HERO_PORTRAIT_ALT}
                fetchPriority="high"
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 w-full h-full bg-navy-900" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-navy-900 via-navy-900/30 to-transparent" />

            <div className="absolute inset-x-0 bottom-0 px-5 pb-6">
              <h1
                id="hero-heading-mobile"
                lang={langAttribute(scriptLanguage(headline))}
                className="font-display text-4xl leading-[1.1] text-white"
              >
                {headline}
              </h1>
            </div>
          </div>

          <div className="px-5 pt-6 pb-10 bg-paper-100">
            <HeroBio text={body} href={ABOUT_PATH} describedBy="hero-heading-mobile" />

            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              <CtaButtonGroup buttons={ctas} themePrimary={themePrimary} />
            </div>
          </div>
        </section>

        {/* Desktop hero — side-by-side layout (components/DesktopHero.tsx). */}
        <section className="hidden md:block ledger-lines border-b border-line">
          <DesktopHero
            headline={headline}
            body={body}
            readMoreHref={ABOUT_PATH}
            ctas={ctas}
            themePrimary={themePrimary}
            heroImageUrl={s?.hero_image_url}
            badgeSubtitle={badgeSubtitle}
            badgeTitle={badgeTitle}
          />
        </section>
      </div>

      {sectionOrder.map((key) => {
        if (key === ORGANIZATIONS_SECTION_KEY) {
          if (s?.show_organizations_section === false) return null;
          return <OrganizationsSection key={key} organizations={orgs} maxPerRow={orgMaxPerRow} />;
        }

        if (key === POSTS_SECTION_KEY) {
          if (s?.show_posts_feed_section === false) return null;
          return <PostsFeed key={key} posts={posts} labels={worksLabels(s)} />;
        }

        const featureId = featureIdFromKey(key);
        if (featureId) {
          const feature = featureMap.get(featureId);
          if (!feature) return null;
          return (
            <RevealOnScroll key={key}>
              <FeatureSection
                feature={feature}
                anchorId={anchorPlan.featureAnchorIds.get(feature.id)}
                readMoreHref={feature.id === anchorPlan.notablePeopleFeatureId ? NOTABLE_PEOPLE_PATH : undefined}
              />
            </RevealOnScroll>
          );
        }

        const phaseId = phaseIdFromKey(key);
        if (phaseId) {
          const phase = phaseMap.get(phaseId);
          if (!phase) return null;
          return (
            <RevealOnScroll key={key}>
              <PhaseEntry phase={phase} />
            </RevealOnScroll>
          );
        }

        return null;
      })}
    </main>
  );
}
