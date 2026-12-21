# 03: Owner decisions and implementation

**Date:** 21 December 2026, 09:47–10:05 IST · **Type:** code changes (local, uncommitted)

## Prompts

> 1. admin editable 2. the archive page 3. point at the hero 4. the site hides them automatically
> basically, the admin panel abstracts complex code and shows only what the admin cares. and the page itself should seem like an html page with proper css, something that seo tools can crawl and index upon. but underneath, proper codes are required in the backend to make the site function and abstract what's not needed to be shown.

> perform the necessary changes and lemme know

## Decisions applied

| Question (report 02) | Decision | How it was implemented |
|---|---|---|
| Record of Service heading | Admin-editable | New `site_settings.works_title` and `works_heading`, plus a settings card |
| Record of Service link | Archive page | An admin edit, made easy by a destination picker |
| About link | The hero | The hero is wrapped in `id="about"`, so the existing `/#about` works |
| Links to missing sections | Hidden automatically | Filtered on the server, with a warning in the admin |

## What changed

### The core rule: `lib/site-links.ts` (new, pure)

**`planHomepageAnchors()`** derives every homepage anchor ID from `homepage_layout` plus the published features and phases:

| Section | ID |
|---|---|
| Hero | `about`, unless a published About-type feature owns it |
| First gallery in page order | `public-life` |
| Later galleries, stats strips, custom sections | `feature-<id>` |
| Phases | `phase-<id>` |
| Posts feed, while shown | `works` |
| Footer | `contact` |
| Main content | `main` |

The other exported helpers:

- **`isLiveHref()`:** returns false for an empty link, or for a homepage fragment link (`/#id`, `#id` or `https://janatardipak.com/#id`) whose ID isn't rendered.
- **`normalizeSiteHref()`:** rewrites a bare `#id` as `/#id`.
- **`publicLinks()`:** keeps only visible, live links.
- **`resolveNavLinks()`:** sends only `{id, label, url}` to the browser, and uses the fallback menu only when the `nav_links` query fails (`null`).
- **`siteDestinations()`:** builds the admin picker's options.

### Public site

- **`app/(site)/layout.tsx`:** filters nav links, header actions and footer quick links on the server.
- **`app/(site)/page.tsx`:**
  - filters the hero CTA buttons
  - wraps both hero copies in the planned ID
  - takes the section order and section IDs from the plan
- **`lib/queries/homepage.ts` (new):** the cached homepage-sections query moved here from `page.tsx`, with the same cache key and tags, plus a per-request `getHomepageAnchorPlan()`.
- **`components/site/SiteHeader.tsx`:** the client-side fallback and visibility filter are removed; it renders the props it's given.
- **`components/features/FeatureSection.tsx`:** each section takes an `anchorId` prop, and stats sections now get an ID.
- **`components/posts/PostsFeed.tsx`** and **`app/(site)/notable-works/page.tsx`:** the heading comes from settings, with a label above it when a name is set. The archive uses `generateMetadata` for its title; the canonical is unchanged.
- **`app/globals.css`:** `scroll-padding-top` (4rem, 5rem from `md`), so anchors land below the sticky header.

### Record of Service settings

- **`supabase/migrations/20261221000000_works_section_labels.sql` (new):** adds nullable `works_title` and `works_heading` to `site_settings`. **Not applied yet.**
- **`lib/works-labels.ts` (new):** fallbacks of "Notable Works" and the original heading sentence, and the 80/200 character limits.
- **`updateWorksLabels`** in `app/admin/(protected)/settings/actions.ts`: trims, caps, saves a blank field as NULL, writes the activity log, and refreshes the settings cache. Before the migration it shows a plain error.
- **`WorksLabelsForm.tsx` (new):** the Settings → Sections card.
- **`types/database.types.ts`:** the two new columns.

### Admin abstraction

- **`components/admin/LinkTargets.tsx` (new):** a `<datalist>` destination picker (free text still allowed) and a warning: "Not shown on the site right now…".
- These are wired into the `NavLinksManager`, `HeaderActionsManager`, `FooterBlocksManager` and `CtaButtonsManager` editors.
- The settings page fetches published features and phases on the General, Header and Hero tabs.

## Verification

- `tsc --noEmit` and ESLint: clean.
- `npm test`: 144/144 passed, 16 of them new in `tests/unit/site-links.test.ts` and `works-labels.test.ts`, written before the code.
- `next build`: passes. It stopped once on Next.js 16.4.2's own security-upgrade notice (`next/dist/lib/upgrade/nudge.js`) and passed on the re-run.
- **Local render:** the built site was served against a local PostgREST stand-in (`127.0.0.1:54399`, never production) and fetched as Googlebot:
  - **Scenario A, today's content:** IDs `main, about, public-life, works, contact`; no duplicates and no dead fragment links; headings and titles unchanged.
  - **Scenario B, after the admin edits, with the posts feed hidden, a hidden nav row and a second gallery:**
    - every `/#works` link was gone from the header, the footer and the hero CTA
    - the hidden row was absent from the HTML and the RSC payload
    - the second gallery had `id="feature-g2"`
    - the archive's `<title>` was "Record of Service - Janatar Dipak", with the label and `<h1>` from settings and the canonical unchanged
- The stand-in build output (`.next`) was deleted afterwards, and the local servers were stopped.
- **Not checked:** the signed-in admin screens (compiler only), and the homepage posts label with a name set (it uses the same code path as the archive page, which passed).

## Pending (needs the owner's go-ahead)

1. Apply the migration with `supabase db push`.
2. Commit and push to `main`, which triggers the Render deploy.
3. **Admin edits after the deploy:**
   - Settings → Sections: Section name "Record of Service".
   - Navigation Links and Footer Quick Links: rename About → About Dipak, Public Life → Notable People, and Notable Works → Record of Service, pointing the last at `/notable-works`.
4. Search Console: URL Inspection on `/` and `/notable-works`.

Separately, Next.js 16.4.2 has a security advisory. An upgrade (`next upgrade --agent=security`) was offered as its own task.
