# 02: Investigation of admin-managed sections and navigation

**Date:** 21 December 2026, 09:31 IST (paused at 09:37, resumed after) · **Type:** read-only investigation, no files changed

## Prompt (summary)

A pasted brief asked for a read-only investigation, with no code or data changes, of how the admin panel manages three homepage parts: **About Dipak**, **Notable People** and **Record of Service**.

- **The goal:** visitors and search engines can identify those three parts, while they stay dynamic. Admins must be able to add, remove, rename, reorder and unpublish them, and the public HTML and navigation must follow, with no links to removed or nonexistent destinations.
- **Deliverables:** trace the flow from admin panel to public site. Split the conclusions into four groups:
  - already supported
  - admin configuration only
  - code changes required
  - Search Console or other outside checks
- **Constraints:** no hard-coded section lists, no schema markup added just to force sitelinks, and no promises about which sitelinks Google shows.

## How admin changes reached the public site

- **Section order:** `site_settings.homepage_layout`, saved from the Arrangement page (`app/admin/(protected)/arrangement/`). Visibility is set per section:
  - `features.is_published` and `phases.is_published` for galleries and phases
  - `site_settings.show_organizations_section` and `show_posts_feed_section` for the two fixed sections

  The homepage (`app/(site)/page.tsx`) renders only published sections, in the order given by `computeHomepageOrder` in `lib/homepage-layout.ts`. The hero is always first.
- **Menu:** rows of `nav_links` (label, URL, `is_visible`, order), edited in Settings → Header → Navigation Links. The live menu was four real rows (About `/#about`, Public Life `/#public-life`, Notable Works `/#works`, Contact `/#contact`). They were created on 11 Sep 2026, and the page data confirmed they weren't the code's fallback list.
- **Footer links:** `footer_links` inside a Quick Links block (Settings → General → Footer builder), a separate list from the menu.
- **Cache:** every admin save clears the public cache, so changes appeared immediately.
- **What crawlers received:** plain server-rendered `<a href>` links. Googlebot and a browser received identical homepage HTML.

## The three parts on the live site

| Label | What it was | What the admin could change | Destination | Link |
|---|---|---|---|---|
| About Dipak | Hero `<h1>` (`site_settings.hero_headline`) and bio, rendered twice (mobile and desktop) | The text, not the position | None: `id="about"` rendered only for a published "About"-type feature, and the admin panel can't create one | "About" → `/#about`, **dead** in the header and footer |
| Notable People | An Image Gallery feature whose `<h2>` is its title | Title, media, published flag, delete, order | `/#public-life` (fixed for every gallery) | "Public Life" → `/#public-life`, worked |
| Record of Service | The posts feed, whose `<h2>` was hard-coded: "A record of service, community work, and public action." | Order, visibility, post count; **not the heading** | `/#works`, and the archive `/notable-works` (self-canonical, in the sitemap) | "Notable Works" → `/#works`, worked |

## Confirmed gaps

| ID | Gap | Smallest fix proposed |
|---|---|---|
| C1 | The posts heading, the archive `<h1>` and the archive title "Notable Works" were hard-coded, with no settings field | A new `site_settings` field, which needs a migration |
| C2 | Links weren't tied to sections. Hiding, unpublishing or deleting a section left dead `/#` links, URL fields accepted any text, and nothing warned the admin | A shared helper that computes the homepage's anchor IDs; filter links on the server; warn in the admin |
| C3 | The hard-coded fallback menu (with the dead `/#about`) came back whenever no menu link was visible | Use the fallback only when the query fails |
| C4 | Every gallery rendered `id="public-life"`, so a second gallery would duplicate it | The first gallery keeps `public-life`; later ones get `feature-<id>` |
| C5 | Hidden menu rows were still sent in the RSC payload | Filter on the server before passing props |

Existing SEO roadmap items confirmed but left alone: duplicate hero `<h1>` (R-11), 3-URL sitemap (R-02), archive `og:url` pointing at the homepage (R-01), JSON-LD keyword stuffing (R-07).

## Verification

- Read the code of the public layout, homepage, header, footer, section components, Arrangement, Features and the Settings managers.
- Read-only GET requests of the live `/`, `/notable-works` and `/sitemap.xml`, as Googlebot and as a browser. Decoded the RSC payload to identify the source of the menu rows.
- Live homepage IDs: `main`, `public-life`, `works`, `contact`. No `about`, no duplicates.
- `npm test`: 128/128 passed. No test covered menus or sections.
- Not checked: the signed-in admin screens, and whether an unpublished About-type feature row exists.

## Questions put to the owner (answered in report 03)

1. Should the Record of Service heading be admin-editable, or plain fixed text?
2. Should Record of Service link to `/#works` or to `/notable-works`?
3. Should About point at the hero, or at a real About section or page?
4. Should links to removed sections be hidden automatically, or only flagged to the admin?

## Files changed

None. The full write-up was later published as `outputs/navigation-sections-2026-12-21/INVESTIGATION.md`.
