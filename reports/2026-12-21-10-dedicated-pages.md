# 10: Dedicated pages for About Dipak and Notable People, homepage "Read More" links, no arrows

**Date:** 21 December 2026, 14:49 to about 15:20 IST · **Type:** code changes (local and uncommitted when written; released as v1.23.0, see report 11)

## Prompt

A pasted brief, plus two follow-ups from the owner:

- **Pages:** create `/about` (About Dipak) and `/notable-people` (Notable People), and keep `/notable-works` as Record of Service.
- **Homepage links:** on the homepage, add a visible link reading exactly "Read More", with no arrow, to each destination. Keep the hero's look, and keep all content admin-managed.
- **Hidden sections:** hide links to unavailable sections.
- **Restrictions:** no migrations without approval, no deploy, and no claim that Google will show sitelinks.
- **Owner's answers (14:58):**
  - The hero's existing "Read More ⌄ / Read Less" expand button becomes the `/about` link.
  - Arrows come off the post-card and phase "Read More" links too.
- **Owner (15:07):** "check for any other arrows. all of them need to go".

## Result

Google chooses sitelinks and their descriptions itself. These changes give it, and visitors, three clear, crawlable destinations, but they guarantee nothing.

**About Dipak, `/about`**
- **Content:** the hero headline as the single H1, the full bio (blank lines start new paragraphs), the portrait, and the badge if one is set.
- **Source:** Settings → Hero & Bio, through the same code the homepage hero uses.
- **Title:** "{hero headline} - Janatar Dipak"; today that's "About Dipak - Janatar Dipak".
- **Description:** the first 160 characters of the bio, cut at a word.
- **Canonical:** itself.
- **Availability:** the hero has no hide switch, so this page always exists.

**Notable People, `/notable-people`**
- **Content:** the gallery's title as the single H1, its subtitle, and every slide as a list item with photo, name (H2) and role (caption).
- **Source:** Admin › Features. Today that is the five slides of the "Notable People" gallery.
- **Title:** "{gallery title} - Janatar Dipak".
- **Description:** built only from the slides' names and roles, for example "Kartik Maharaj, Spiritual Leader; …".
- **Canonical:** itself.
- **Availability:** the page is a 404 while no gallery is published.

**Record of Service, `/notable-works`**
- Same URL and canonical as before.
- Its description is now the admin-set section heading.
- Its title already followed the admin-set section name.

**Homepage "Read More" links**
- **Hero:** links to `/about`. It replaces the expand button: same position and style, without the chevron, always visible, and present in the server HTML. The bio is still clipped to 5 lines with the fade. In-place expanding and Read Less are gone, and the desktop portrait no longer grows; it stays at its resting 4:5 shape.
- **Notable People gallery:** links to `/notable-people`, under the gallery heading. Only the gallery that holds `#public-life` gets this link.
- **Posts section:** links to `/notable-works`. It replaces "View All Works →", in the same button style.
- **Accessibility:** each section link is tied to its section heading with `aria-describedby`, so screen readers hear the context, while the visible text stays exactly "Read More".

**Arrows removed from the public site**
- The "→" after every "Read More": post cards on the homepage and archive, and phases.
- "View All Works →".
- The arrow icon on "Back to Home" on `/notable-works`, `/complaints`, `/privacy`, post pages and phase pages.
- "←" on the 404 page.
- The hero's ⌄/⌃ chevrons.

**Kept, so the owner can say otherwise:**
- **Previous/next buttons on the four slideshows** (homepage gallery, phase slideshow and lightbox, post image carousel). The arrow *is* the button, and each has a screen-reader name such as "Previous slide", so removing them would remove the control.
- **The admin panel's arrows:** reorder up/down, back links, inbox pagination and dashboard shortcuts. None of them are public.

**Links follow visibility:** a menu, footer or hero-button link to `/notable-people` is now shown only while its gallery is published. The rule is the same one that already applied to `/#public-life`, it covers the full-URL and trailing-slash forms, and it applies in the admin's link warnings too.

**Sitemap:**
- Always lists `/about`.
- Lists `/notable-people` only while its gallery is published.
- `/notable-works` is unchanged.
- The sitemap is now generated per request from the cached homepage data. It has to read published content, and a build-time run would query the database during `next build`.

**Admin link picker:** it now offers "Page: {headline} (full bio)" for `/about` and, while the gallery is published, "Page: {gallery title} (full gallery)" for `/notable-people`.

## Decisions

- **No schema change.** Everything comes from existing fields: `site_settings` hero fields, `features`/`feature_media`, and the `works_*` labels.
- **Gap, reported rather than fixed:** no field marks a gallery as "Notable People". `/notable-people` follows the project's existing rule, "the first published gallery on the homepage", which is the same gallery that gets `#public-life`. If an admin moves another gallery above it, the page and the link move with it. Fixing this properly needs a schema change: for example, a field on `features` that marks the gallery whose page is `/notable-people`, chosen in Admin › Features. That needs a migration and owner approval, so it wasn't done.
- **What `/about` leaves out:** the hero's call-to-action buttons. They are navigation ("View Notable Works", "Follow on Facebook"), not profile content.
- **Shared fallback copy:** the homepage's original hero text, shown while the headline or bio is blank, moved unchanged into `lib/hero-content.ts`, so `/about` and the hero always match.

## Files

- **New:**
  - `app/(site)/about/page.tsx`
  - `app/(site)/notable-people/page.tsx`
  - `lib/hero-content.ts`
  - `lib/page-descriptions.ts`
  - `tests/unit/hero-content.test.ts`
  - `tests/unit/page-descriptions.test.ts`
- **Renamed and rewritten:** `components/ExpandableBio.tsx` → `components/HeroBio.tsx`.
- **Changed:**
  - `app/(site)/page.tsx`
  - `components/DesktopHero.tsx` (no longer a client component)
  - `components/features/FeatureSection.tsx`
  - `components/posts/PostsFeed.tsx`
  - `components/posts/NotableWorksArchive.tsx`
  - `components/phases/PhaseEntry.tsx`
  - `app/(site)/{notable-works,complaints,privacy}/page.tsx`
  - `app/(site)/{posts,phases}/[id]/page.tsx`
  - `app/not-found.tsx`
  - `app/sitemap.ts`
  - `lib/site-links.ts`
  - `lib/queries/homepage.ts`
  - `app/admin/(protected)/settings/page.tsx`
  - `tests/unit/site-links.test.ts`
- **Not touched:** authentication, CSP, configuration, the database and migrations, and the deployment.

## Verification

- **Type check and lint:** `tsc --noEmit` clean; `eslint app components lib tests` clean.
- **Unit tests:** `npm test` passes 157/157 (144 existing and 13 new). The new tests were written first and failed for the missing code before it was added.
- **Build:** `next build` passes. The first attempt stopped on Next.js's own security-upgrade notice and passed on the re-run, as earlier today.
- **Rendered output:** checked against a local stand-in database, never production, using the live hero and gallery's public content. Scenario A passed every check, and so did scenario B (no published gallery, posts feed hidden).
  - **Status codes:**
    - `/`, `/about`, `/notable-works`, `/complaints`, `/privacy` and a post page: 200.
    - `/notable-people`: 200 in A, 404 in B.
    - An unknown URL: 404.
  - **Metadata:** each page's title, single H1, self-canonical and description were as listed above.
  - **Homepage "Read More" targets:**
    - Hero: `/about` (in both the mobile and desktop copies).
    - Gallery: `/notable-people` (A only).
    - Posts section: `/notable-works` (A only).
    - Every link reads exactly "Read More".
  - **Arrows:** no arrow characters or arrow icons on any page checked, except the slideshow previous/next buttons.
  - **Scenario B:** no `/notable-people` link anywhere, including the page's data payload, and the sitemap leaves it out. The menu link to `/notable-works` stays, because that page still exists.
- **Screenshots:** headless Edge, desktop and mobile, live versus local, with the live portrait loaded locally.
  - **Hero:** looks the same at rest; the only difference is the missing chevron after "Read More".
  - **New pages:** both lay out correctly.
  - **Caveat:** the mobile captures are cut off at the right in *both* live and local. That's Edge's minimum headless window width, not this change, so no separate horizontal-overflow check was done for the new pages.
- **Clean-up:** the local servers were stopped, and the build made against the stand-in (`.next`) was deleted.

## Open

1. **Owner (admin, no code):** point the menu and footer links at the new pages, with descriptive labels:
   - "About Dipak" → `/about`
   - "Notable People" → `/notable-people`
   - "Record of Service" → `/notable-works`

   Also set the section name to "Record of Service" (Settings → Sections → Posts section & archive). Google's guidance favours concise, relevant anchor text, and "Read More" is generic, so these menu labels carry the descriptive text.
2. **Release:** done as v1.23.0, with its changelog entry (report 11).
3. **Owner decision (optional):** a field that marks the Notable People gallery (needs a migration), if the position-based rule isn't reliable enough.
4. **After deploy:** in Search Console, run URL Inspection on `/about` and `/notable-people` and request indexing.
5. **Next.js security notice:** `next build` showed Next.js's recommendation to upgrade 16.4.2 because of a known vulnerability. It was offered earlier today as a separate task and is still open.
