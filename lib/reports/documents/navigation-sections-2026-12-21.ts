// lib/reports/documents/navigation-sections-2026-12-21.ts
//
// The three documents of the navigation and homepage sections work of
// 21 December 2026 (GitHub-flavoured Markdown), shown read-only in the
// dashboard by app/admin/(protected)/changelogs/reports/[set]/[report]/page.tsx.
// Source: outputs/navigation-sections-2026-12-21/*.md.
// Keys are the document slugs in lib/reports/registry.ts. Each document is a
// template literal, with \`, \${ and backslashes escaped. Links between
// documents use their file names ("INVESTIGATION.md#f-1-the-about-link-went-nowhere");
// resolveReportLink (lib/reports/registry.ts) maps them to dashboard pages.

export const NAVIGATION_SECTIONS_2026_12_21: Record<string, string> = {
  "summary": `# Navigation and Homepage Sections: Summary

**Date:** 21 December 2026 · **Release:** v1.22.0

## What this is about

The homepage has three parts that visitors and search engines should be able to recognise by name: **About Dipak**, **Notable People** and **Record of Service**. The sections themselves, and the menu and footer links that lead to them, are managed in the admin panel. This work checked how well the sections and the links fit together, fixed the gaps, and kept everything editable from the admin panel.

Google decides whether, and when, to show extra links (sitelinks) under the site's search result. No change to the site can force them. What the site can do is give Google plain links and clear headings, and that is what this release does.

## Before this release

- The "About" link in the menu and the footer pointed at a place on the homepage that didn't exist, so clicking it did nothing.
- Links weren't tied to the sections they point at. Hiding or removing a section left its links behind, pointing at nothing.
- The Record of Service heading ("A record of service, community work, and public action.") was written into the code, so it couldn't be changed in the admin panel.
- Hiding or deleting every menu link brought back a fixed menu written into the code, including the broken "About" link.
- A second Image Gallery would have shared its page marker with the first, so links would only ever reach the first one.

The details are in the [Investigation](INVESTIGATION.md).

## The owner's decisions

| Question | Decision |
|---|---|
| Should the Record of Service heading be editable in the admin panel? | Yes |
| Where should the Record of Service link go? | The full archive page, \`/notable-works\` |
| Where should the About Dipak link go? | The hero at the top of the homepage |
| What should happen to a link whose section isn't showing? | The site hides it automatically |

## What changed

### For visitors and search engines

- "About" now lands on the hero: the photo, the "About Dipak" heading and the bio.
- A link to a homepage section that isn't showing (hidden, unpublished or deleted) is left out of the page. It comes back by itself when the section is shown again.
- Every section has its own page marker, so no two links collide.
- Links land just below the sticky header instead of underneath it.
- All of it is plain HTML that search engines read without running any script.

### For admins

- **Settings → Sections** has a new card, **Posts section & archive**, with two fields:
  - **Section name** (for example "Record of Service"): a small label above the heading on the homepage and on the archive page. It is also the archive page's title in browser tabs and search results.
  - **Heading:** the large heading of the homepage section and of the archive page.

  A blank field keeps the original wording.
- Every link editor (menu links, header buttons, footer Quick Links, hero buttons) now offers a list of destinations: each homepage section that is showing, the archive page, the complaint form and the privacy page. Typing any other address still works.
- A link that the site is currently hiding says so underneath ("Not shown on the site right now…"), so nothing disappears without an explanation.
- Hiding every menu link now really gives an empty menu.

## After the release: settings to change

These take about two minutes and need no developer. Do them in this order, so the new name already shows in the destination list.

1. **Settings → Sections → Posts section & archive:** set the Section name to **Record of Service**. Change the heading as well if you like.
2. **Settings → Header → Navigation Links:**
   - "About": rename it to **About Dipak**. Leave its destination as it is; it now lands on the hero.
   - "Public Life": rename it to **Notable People**.
   - "Notable Works": rename it to **Record of Service**, then click its destination and pick **Page: Record of Service (full archive)**.
3. **Settings → General → Footer builder → Quick Links:** make the same three changes.

The hero headline "About Dipak" is already set (Settings → Hero & Bio).

## Database update

This release adds two optional settings to the database: the section name and the heading. The developer applies the update once. Until then the site works exactly as before, and the new card shows a message instead of saving.

## Checking in Google

- After the release, open Search Console, run URL Inspection on the homepage and on \`/notable-works\`, and request indexing.
- Google can take days or weeks to crawl the changes.
- The sitemap still lists only three pages. Adding every post to it is a separate fix, R-02 in the remediation roadmap of the SEO audit of 18 December 2026.

More detail: [Technical changes and verification](TECHNICAL-CHANGES.md).
`,
  "investigation": `# Navigation and Homepage Sections: Investigation

**Date:** 21 December 2026 · A read-only look at the code and the live site, made before any change.

## Scope

How the admin panel manages the homepage sections and the links to them, for About Dipak, Notable People and Record of Service. Whether visitors and search engines receive plain links and clear headings for them. What was missing.

## How admin changes reached the public site

- **Section order:** \`site_settings.homepage_layout\`, saved from the Arrangement page. Each section's visibility is its own flag: \`is_published\` for galleries and phases, and \`show_organizations_section\` / \`show_posts_feed_section\` for the organizations list and the posts feed. Only published sections are rendered (\`lib/homepage-layout.ts\`, \`app/(site)/page.tsx\`). The hero is always first and can't be moved.
- **Menu:** rows of the \`nav_links\` table (Settings → Header → Navigation Links), each with a label, a URL, a visibility toggle and a position. The live menu was four real rows created on 11 September 2026, not the fallback menu written into the code.
- **Footer links:** rows of \`footer_links\` inside a Quick Links block (Settings → General → Footer builder). This is a separate list from the menu.
- **Speed:** every save in these screens clears the public cache, so changes appeared at once.
- **What crawlers received:** the menu and footer links were plain \`<a href>\` links in the HTML the server sends. Googlebot and a normal browser received the same homepage HTML.

## The three sections on the live site

| Label | What it was | What the admin could change | Destination | Link to it |
|---|---|---|---|---|
| About Dipak | The hero headline (\`<h1>\` "About Dipak") and bio, rendered twice (mobile and desktop copies). No anchor. | The text (Settings → Hero & Bio), not its position | None. \`#about\` existed only while an "About"-type section was published, and the admin panel can't create one. | "About" → \`/#about\`: **went nowhere**, in the menu and the footer |
| Notable People | An Image Gallery whose \`<h2>\` is its own title | Title, images, published or not, delete (Features); order and show/hide (Arrangement) | \`/#public-life\`, fixed by the section type | "Public Life" → \`/#public-life\`: worked |
| Record of Service | The posts feed. Its \`<h2>\` was fixed text: "A record of service, community work, and public action." | Order, show/hide and the number of posts. **Not the heading.** | \`/#works\`, and the archive page \`/notable-works\` (its own URL, a canonical pointing to itself, listed in the sitemap) | "Notable Works" → \`/#works\`: worked |

## Findings

### F-1 The About link went nowhere

No element on the homepage had \`id="about"\`. On the homepage, clicking the link did nothing at all: the click handler cancelled the normal jump and then found no target. From other pages it opened the homepage at the top.

### F-2 Links weren't tied to sections

Hiding, unpublishing or deleting a section left every link to it in place, pointing at nothing. The admin link fields accepted any text with no check: a new menu link started as \`/#\`, and the footer field suggested a bare \`#anchor\`, which breaks on every page except the homepage. Nothing warned the admin about a dead link.

### F-3 The Record of Service wording was fixed in the code

The posts feed heading, the archive page's \`<h1>\` (the same sentence) and the archive page's title ("Notable Works") were all fixed text. No setting existed for any of them.

### F-4 A fixed fallback menu came back

The header used a built-in menu (About, Public Life, Notable Works, Contact) whenever no menu link was visible. So hiding or deleting every link brought back four links, including the broken \`/#about\`.

### F-5 Every gallery used the same marker

Every Image Gallery rendered \`id="public-life"\`. Publishing a second gallery would have created duplicate ids, and links would always land on the first gallery. There was only one gallery, so nothing was broken yet.

### F-6 Hidden menu links were still sent to the browser

Hidden menu rows weren't rendered as links, but their label and URL were still included in the page's data, because the whole list was handed to the header component. No row was hidden at the time.

### Left for the SEO roadmap

These were confirmed but belong to the SEO audit of 18 December 2026, and this release doesn't change them: the hero \`<h1>\` appears twice (R-11), the sitemap lists only three pages (R-02), the archive page shares the homepage's \`og:url\` (R-01), and the structured data repeats the search tags (R-07).

## Decisions

The owner's four decisions are in the [Summary](SUMMARY.md#the-owners-decisions). The changes that follow from them are in [Technical changes and verification](TECHNICAL-CHANGES.md).

## How this was checked

- Read the code of the public pages, the header, the footer, the section components and the admin screens for features, arrangement, menu, footer, hero and settings.
- Fetched \`/\`, \`/notable-works\` and \`/sitemap.xml\` from the live site with ordinary GET requests, as Googlebot and as a browser. Decoded the page data to confirm that the menu came from real database rows.
- Live homepage ids: \`main\`, \`public-life\`, \`works\` and \`contact\`. No \`about\`, and no duplicates.
- \`npm test\`: 128 of 128 passed. None of the tests covered menus, links or homepage sections.
- Not checked: the admin screens while signed in, and whether an unpublished "About"-type section exists in the database.
`,
  "technical-changes": `# Navigation and Homepage Sections: Technical Changes

**Date:** 21 December 2026 · **Release:** v1.22.0 · The findings these changes fix are in the [Investigation](INVESTIGATION.md).

## The rule

One module, \`lib/site-links.ts\`, decides where a link may point. It works out every homepage anchor from the same data the homepage renders (\`site_settings.homepage_layout\` plus the published galleries, sections and phases), never from a fixed list. The public layout and the homepage filter links with it, and the admin link editors use it for their destination list and their warnings, so the site and the admin panel always agree.

## Anchor ids

| Section | id |
|---|---|
| Hero | \`about\`, unless a published "About"-type section exists. That section keeps \`about\` and the hero gets no id. |
| First Image Gallery in page order | \`public-life\` |
| Any later gallery, a stats strip, a custom section | \`feature-<id>\` |
| Phase | \`phase-<id>\` |
| Posts feed, while shown | \`works\` |
| Footer | \`contact\`, on every page |
| Main content | \`main\` |

The organizations list has no anchor. The id of the hero wraps both of its copies (mobile and desktop), so it never appears twice.

## Link rules

- A link is hidden when it is empty, or when it points at a section of the homepage (\`/#id\`, \`#id\` or \`https://janatardipak.com/#id\`) whose id isn't on the page right now. Links to other pages and other sites are left alone.
- A bare \`#id\` is rewritten as \`/#id\`, so it works from every page.
- The rule covers the menu links, the header buttons and the footer Quick Links (filtered in \`app/(site)/layout.tsx\`) and the hero buttons (filtered in \`app/(site)/page.tsx\`), all on the server.
- Hidden rows never leave the server. The header receives only each link's id, label and URL.
- The fallback menu built into the code is used only when the \`nav_links\` query fails. An empty or all-hidden menu is the admin's choice and stays empty.
- \`html { scroll-padding-top }\` (4rem, 5rem from the \`md\` breakpoint) makes anchor links land below the sticky header.

## Record of Service settings

- **Migration** \`supabase/migrations/20261221000000_works_section_labels.sql\` adds two nullable text columns to \`site_settings\`: \`works_title\` and \`works_heading\`. No default, no backfill, nothing removed.
- **Fallbacks** (\`lib/works-labels.ts\`): with no name set, the archive title stays "Notable Works" and no label is shown. With no heading set, the original sentence stays.
- **Archive page:** \`generateMetadata\` reads the title from the cached site settings. The canonical, \`/notable-works\`, doesn't change.
- **Saving:** \`updateWorksLabels\` in \`app/admin/(protected)/settings/actions.ts\` trims both fields, caps them at 80 and 200 characters, saves a blank field as NULL, writes an activity-log entry and refreshes the settings cache. If the migration hasn't been applied, it shows a plain message instead of a database error.
- **Before the migration:** site settings are read with \`select("*")\`, so the site runs unchanged until the columns exist.

## Data and caching

- The homepage's cached sections query moved from \`app/(site)/page.tsx\` to \`lib/queries/homepage.ts\`, with the same cache key and tags, so the layout and the homepage share one cache entry.
- \`getHomepageAnchorPlan\` runs once per request (React \`cache\`) and is shared by the layout and the homepage.
- Every save that can change a link's visibility (a section, a gallery, a phase, the arrangement, a setting, a link) already refreshes the matching cache tag, so the next page view reflects it.

## Admin panel

- \`components/admin/LinkTargets.tsx\` provides the destination list (a \`<datalist>\`, so any address can still be typed) and the "Not shown on the site right now" note.
- These two pieces are in the menu links, header buttons, footer Quick Links and hero buttons editors.
- The settings page fetches the published galleries, sections and phases (id, type, title and order only) on the General, Header and Hero tabs, to build that list.
- New card: \`WorksLabelsForm\` on the Sections tab.

## Files

- **New:**
  - \`lib/site-links.ts\`, \`lib/works-labels.ts\`, \`lib/queries/homepage.ts\`
  - \`components/admin/LinkTargets.tsx\`, \`app/admin/(protected)/settings/WorksLabelsForm.tsx\`
  - \`supabase/migrations/20261221000000_works_section_labels.sql\`
  - \`tests/unit/site-links.test.ts\`, \`tests/unit/works-labels.test.ts\`
- **Public site:** \`app/(site)/layout.tsx\`, \`app/(site)/page.tsx\`, \`app/(site)/notable-works/page.tsx\`, \`components/site/SiteHeader.tsx\`, \`components/features/FeatureSection.tsx\`, \`components/posts/PostsFeed.tsx\`, \`app/globals.css\`
- **Admin:** \`app/admin/(protected)/settings/page.tsx\`, \`actions.ts\`, \`NavLinksManager.tsx\`, \`HeaderNavigationManager.tsx\`, \`HeaderActionsManager.tsx\`, \`FooterBlocksManager.tsx\`, \`CtaButtonsManager.tsx\`
- **Types:** \`types/database.types.ts\` (the two new columns)

## Verification

- TypeScript and ESLint: clean.
- \`npm test\`: 144 passed, 16 of them new (anchor ids, duplicate prevention, link rules, the fallback menu, the destination list and the Record of Service fallbacks).
- \`next build\` (production): passed.
- The built site was served locally against a stand-in for Supabase loaded with test data, never the production database, and checked as Googlebot:
  - **Today's content:** ids \`main\`, \`about\`, \`public-life\`, \`works\` and \`contact\`; no duplicates and no dead links to homepage sections. Titles and headings were unchanged.
  - **After the admin changes, with the posts feed hidden, a hidden menu row and a second gallery:**
    - Every \`/#works\` link was gone, from the menu, the footer and a hero button.
    - The hidden row appeared nowhere in the HTML or the page data.
    - The second gallery got \`feature-<id>\`.
    - The archive page's title was "Record of Service - Janatar Dipak", with the label and heading from settings, and its canonical was unchanged.
- **Not checked:** the admin screens rendered while signed in (they are checked only by the compiler), and the homepage label above the posts heading with a name set (the archive page uses the same code and passed).
- **Next.js advisory:** the build showed Next.js's own upgrade notice for 16.4.2, the advisory already noted in v1.21.0 (it covers 16.0.0 to 16.4.4). The upgrade is left for a separate change.
`,
};
