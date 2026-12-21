# 09: Google expanded sitelinks: read-only audit

**Date:** 21 December 2026, from 12:26 IST · **Type:** read-only audit. No code, database, content, configuration or production changes.

## Prompt

A pasted brief with a screenshot of a Google result: the main result for a game's website, with five named sitelinks beneath it. The brief asks whether JanatarDipak.com can support a result like that for three candidate sitelinks: **About Dipak**, **Notable People** and **Record of Service**. It asks whether the homepage needs to change, or whether these destinations need their own public URLs and more content. The brief also set limits:

- Audit only.
- Verify everything against the repository and the live site.
- Don't promise that sitelinks will appear.
- Don't write an implementation prompt.

**Labels used below:** **[Fact]** means verified today in the repository (HEAD `d6b2ec4`) or in the live HTML fetched as Googlebot. **[Inference]** means my reading of facts or of Google's documentation. **[Rec]** marks a recommendation, and **[Owner]** marks a decision for the site owner.

## 1. Executive answer

- **The homepage doesn't need to change for these sitelinks to be possible.** No redesign and no homepage code change is required. [Inference]
- **The real gap is destinations.** Only one of the three candidates, Record of Service, has its own URL: `/notable-works`, with its own title, H1, canonical and sitemap entry. [Fact]
  - **About Dipak** is the homepage's own hero: `/#about` is the top of `/`. [Fact]
  - **Notable People** is a homepage section, `/#public-life`, whose text is five names, each with a one-line role. [Fact]
- **Why that matters:** Google says sitelinks come from analysing "the link structure of your site", and its URL guidance says "Google Search generally doesn't support URL fragments". That guidance is about fragments that change content, not about anchors to sections. [Fact] So a fragment of the main result's own URL is a weak candidate for a sitelink with its own label and description. No Google document promises either outcome. [Inference]
- **Second gap: link text.** It doesn't match the headings, and fixing it takes only admin edits, which are already on the owner's list (report 07). The menu says "About", "Public Life" and "Notable Works", while the headings say "About Dipak", "Notable People" and "A record of service, …". [Fact]
- **Best supported, most likely: a hybrid.** The homepage keeps its sections as summaries. About Dipak and Notable People each get their own page, and the menu points at those pages. Phases already work this way: a summary on the homepage, plus `/phases/<id>`. [Rec] Nothing can guarantee that Google shows sitelinks, which labels it picks, or when.

## 2. Destinations

**About Dipak**
- **Content today:** the hero, made up of the headline "About Dipak", a bio, a portrait and CTA buttons. [Fact]
- **URL:**
  - `/#about`, a wrapper around both copies of the hero on `/`.
  - `/about` returns 404.
- **Title, H1, description:**
  - No title of its own: it is the homepage, titled "Janatar Dipak".
  - The H1 "About Dipak" appears twice, once in the mobile copy and once in the desktop copy.
  - The description is the site-wide one.
- **Admin control:**
  - Text: Settings → Hero & Bio, for the headline, body, badge and CTA buttons.
  - Image: Settings → Media & Display.
  - Menu link: Settings → Header & Navigation.
- **In the server HTML:** yes. The bio appears twice (mobile and desktop) and is clamped to 5 lines on screen until "Read More" is clicked.

**Notable People**
- **Content today:** the first Image Gallery section, titled "Notable People". It has 5 slides, each a name (slide title) and a one-line role (caption), about 220 characters of text in all. [Fact]
- **URL:**
  - `/#public-life` only.
  - `/notable-people` returns 404.
- **Title, H1, description:** no page of its own. On the homepage it's an H2, "Notable People".
- **Admin control:**
  - Admin › Features: title, subtitle, published, slideshow interval, and the slides with their title and caption.
  - Position and show/hide: Admin › Arrangement.
  - The menu label still says "Public Life".
- **In the server HTML:** yes. All 5 slides are server-rendered. The section starts at opacity 0 and becomes visible when it scrolls into view, or after a 1.2 s fallback.

**Record of Service**
- **Content today:** the 6 newest posts in the homepage feed, plus the full archive, which loads 12 posts at a time with "View More". [Fact]
- **URL:**
  - `/notable-works`: 200, canonical to itself, listed in the sitemap.
  - `/#works` on the homepage.
  - `?page=N` pages have their canonical set to `/notable-works`.
  - `/record-of-service` returns 404.
- **Title, H1, description:**
  - Title: "Notable Works - Janatar Dipak".
  - H1: "A record of service, community work, and public action.", the same text as the homepage's H2.
  - Description: the site-wide one.
  - Once the owner saves the section name, the title becomes "Record of Service - Janatar Dipak" and a label of the same name appears above the H1.
- **Admin control:**
  - Settings → Homepage Sections → "Posts section & archive" sets the name and heading.
  - The same tab sets the number of posts on the homepage.
  - Show/hide and order: Admin › Arrangement.
  - The posts themselves: Admin › Posts.
- **In the server HTML:** yes. The first 12 cards are in the HTML, and "View More" is a real link to `?page=2`.

## 3. What already works [Fact]

- **Main-result signals:**
  - Homepage: returns 200, with the title "Janatar Dipak" and the canonical `https://janatardipak.com`.
  - Site name: `og:site_name` and the WebSite structured data both give "Janatar Dipak".
  - Favicon: `/favicon.ico` returns 200, and the page links 32 px and 48 px PNG icons.
- **Crawling:** `robots.txt` allows everything except `/admin/` and points to the sitemap. No `noindex` or `nosnippet` was found on the pages checked.
- **Homepage section IDs (v1.22.0, live):** `main, about, public-life, works, contact`. They are unique, and every homepage-section link has a matching ID.
- **Unavailable sections drop out of navigation automatically:**
  - The server removes links to hidden, unpublished or deleted sections from the menu, footer links, header buttons and hero buttons.
  - Hidden menu rows never reach the browser.
- **Server-rendered:** all public text is in the HTML, so no JavaScript is needed to read it.
- **Admin control today:**
  - Labels and destinations of every menu, footer, header and hero link, with a picker of live pages and sections. Menu links also have show/hide.
  - Section order and show/hide.
  - The gallery's title and slides.
  - The hero text.
  - The posts section name and heading, which the archive's title follows.
- **Precedent for admin-managed pages:**
  - Every phase gets `/phases/<id>` with its own title, canonical, H1 and full text.
  - Every post gets `/posts/<id>`.
- **Earlier reports checked:** the v1.22.0 changes described in reports 02, 03, 06 and 07 are in HEAD and live. The new label fields are empty because the owner hasn't saved them yet.

## 4. Confirmed gaps and risks

**Relevant to sitelinks**

- **G1. Two of the three candidates have no URL of their own.** [Fact] `/about` and `/notable-people` return 404, and the only way to reach those sections is a fragment of the homepage.
- **G2. Link text doesn't match the destination.** [Fact]
  - Menu "About" points at the H1 "About Dipak".
  - "Public Life" points at "Notable People".
  - The menu's and hero's "Notable Works" links point at `/#works`, not at the archive.

  Google's guidance: "Ensure that your internal links' anchor text is concise and relevant to the page they're pointing to." Fixing this takes only the admin edits already pending.
- **G3. Notable People has little text.** [Fact] It has five names and roles, and no prose. [Inference] Even with its own page, that is a thin basis for a title link and a snippet.
- **G4. The archive repeats the homepage heading word for word.** [Fact] Its title stays "Notable Works" until the owner saves the new section name. Google: "Avoid repetitions in your content."
- **G5. The homepage H1 and bio appear twice in the HTML** (the mobile and desktop copies; CSS hides one). [Fact] [Inference] This is low risk, but it is repetition.

**General SEO (not specific to sitelinks)**

- **R1. No per-page meta descriptions.** [Fact] Every public page except `/privacy` and `/complaints` uses the site-wide description, and the admin can only edit that one. Google "primarily uses the content on the page" for snippets.
  - [Inference] The example screenshot shows the *same* description under every sitelink. Distinct descriptions are good practice, but they aren't what makes that layout appear.
- **R2. `og:url` and `og:title` are the same on every page:** the homepage URL and "Janatar Dipak", set in the layout. [Fact] Google lists `og:title` among its title-link sources. Low risk.
- **R3. The sitemap lists only `/`, `/notable-works` and `/privacy`.** [Fact]
  - Not listed: `/complaints`, the posts (`/posts/<id>`) and the phases (`/phases/<id>`).
  - `lastmod` is always the time of the request.
- **R4. The largest PNG icon is 48 px.** [Fact] Google recommends "larger than 48x48px". (`/favicon.ico` was not measured.)
- **R5. The WebSite `alternateName` is the list of search tags**, such as "Dipak Chatterjee" and "Social Worker Malda", rather than alternative names for the site. [Fact] [Inference] It may weaken the site-name signal, and has no effect on sitelinks.
- **R6. The admin can only create Image Gallery sections, and can't edit a section's body text.** [Fact] "About", "Stats" and "Custom" sections render if they exist in the database, but the admin can't create them. This matters for options B and C: there is no admin-editable "About" prose apart from the Hero & Bio text.

## 5. Options

**A. Keep the homepage sections and only fix the link text**
- **SEO clarity:** low for About Dipak and Notable People (fragments of the main result); good for Record of Service once the menu points at `/notable-works`.
- **For administrators:** rename three links and save the section name.
- **Complexity:** none (admin only).
- **New content:** none.

**B. Separate pages replace the homepage sections**
- **SEO clarity:** high for each page.
- **For administrators:** content moves off the homepage, which loses its summary sections. This goes against the brief's "no homepage redesign".
- **Complexity:** medium to high.
- **New content:** a fuller bio, and text for each person.

**C. Hybrid (recommended)**
- **How it works:** the homepage keeps its sections as summaries. Each section gets its own page and links to it, as phases do, and the menu points at the pages.
- **SEO clarity:** high, and the homepage looks the same.
- **For administrators:** they edit in the same places as today. [Inference] A page could appear when its section is published and disappear (with its links removed) when it's hidden, as homepage links do now. One optional field per page, for example a description, may be wanted.
- **Complexity:** medium.
  - Two public routes, entries in the sitemap and in the link picker.
  - No homepage redesign.
- **New content:**
  - About: the Hero & Bio text, ideally longer than on the homepage.
  - Notable People: the names and roles to start with; more text per person helps.

**How well C fits the current content model** [Inference, from verified fields]

- **An About page:**
  - **Text:** it could use the existing `hero_headline` and `hero_body` without new database fields. It would then repeat the homepage text unless a longer bio is written.
  - **Fields needed:** a separate bio, or a description, would need new fields.
- **A Notable People page:**
  - **Data:** it could show the first published Image Gallery (the same rule that gives that gallery the `public-life` ID) without schema changes.
  - **URL:** features have no slug, so a stable, readable URL tied to *a specific* gallery would need a new field (a migration).
- **Per-page descriptions:** no fields exist for them today.

## 6. Recommended next step

**[Owner] One decision:** should About Dipak and Notable People get their own pages (option C)? If yes, confirm three things for each page:

1. Its address (for example `/about` and `/notable-people`).
2. Its content source: About = Hero & Bio, possibly a longer version; Notable People = the "Notable People" gallery.
3. Whether more text will be written for each person.

Whatever is decided, the pending admin edits (the three link renames and the "Record of Service" section name) are worth doing now. They close G2 and part of G4 at no cost.

## 7. Unknowns

Search Console isn't available in this environment (no sign-in or API access). These remain unknown:

- **Indexing:** whether Google has indexed `/` and `/notable-works`, which canonical it chose, and when it last crawled them.
- **Current results:** whether any sitelinks show today, and which site name and favicon Google displays.
- **Queries:** which search terms bring impressions (for example "Janatar Dipak", "জনতার দীপক", "Dipak Chatterjee"). [Inference] Whether the name is shared by other people affects whether Google treats it as a search for this site.
- **Reports:** the state of Search Console's internal-links, sitemap and page-indexing reports.
- **Live search results:** not checked. Searching Google would contact a third party, which the brief excludes.

## 8. Evidence

**Repository (HEAD `d6b2ec4`)**

- **`app/(site)/layout.tsx`:**
  - L95–121: title template, site-wide description, `openGraph` with `url: SITE_URL`.
  - L131–160: WebSite and Person JSON-LD, with `alternateName` taken from the search tags.
  - L173–179: server-side link filtering.
  - L218: JSON-LD on every public page.
- **`app/(site)/page.tsx`:**
  - L60–64: canonical `/`.
  - L118: hero anchor wrapper.
  - L138 and `components/DesktopHero.tsx:46`: the two H1s.
  - L167–201: sections in admin order.
- **Labels and anchors:**
  - `lib/site-links.ts`: L28–32 (fixed IDs), L54 `planHomepageAnchors`, L184 `resolveNavLinks`, L195 `siteDestinations`.
  - `lib/works-labels.ts:9–12`: default labels.
- **Sections:**
  - `components/features/FeatureSection.tsx`: L83–108 (gallery section), L160–173 (types).
  - `components/PublicLifeGallery.tsx`: L117–147 (every slide rendered, alt text from the slide title).
  - `components/RevealOnScroll.tsx`: L20 (1.2 s fallback), L96 (starts at opacity 0).
  - `components/posts/PostsFeed.tsx:74`: posts heading.
- **Public pages:**
  - `app/(site)/notable-works/page.tsx`: L24–29 (title, canonical), L57–60 (label, H1).
  - `app/(site)/phases/[id]/page.tsx`: L35–52 (title, canonical, no description), L75 (H1).
  - `app/(site)/posts/[id]/page.tsx:37–51`.
- **Crawling and icon:**
  - `app/sitemap.ts`: L8–27 (three URLs; `lastModified: new Date()`).
  - `app/robots.ts:4–14`.
  - `app/icon.tsx:12–16`: 32 and 48 px icons.
- **Admin:**
  - `app/admin/(protected)/settings/page.tsx`: L238–249 (General tab), L251–270 (Homepage Sections), L272–278 (Header & Navigation), L280–284 (Hero & Bio).
  - `SeoSnippetForm.tsx:147–182`: site title, description, search tags.
  - `LandingForm.tsx:73–89`: headline, body.
  - `app/admin/(protected)/features/FeatureForm.tsx`: L76–84 (type fixed to Image Gallery), L89–147 (fields, no body text).
  - `app/admin/(protected)/features/actions.ts:38`: new sections are always galleries.
  - `components/admin/MediaManager.tsx:392–399`: slide title and caption.
  - `app/admin/(protected)/phases/PhaseForm.tsx:99–139`.
  - `app/admin/(protected)/arrangement/page.tsx:1–8, 41`.
- **Schema:** `types/database.types.ts`: `features` L533, `phases` L768, `nav_links` L708, `footer_links` L610, `site_settings` L940. Features have no slug and no description field.

**Production (read-only GET requests as Googlebot, 21 Dec 2026, about 12:40 IST)**

- `https://janatardipak.com/`: 200
- `/notable-works`: 200
- `/notable-works?page=2`: 200, canonical `/notable-works`
- `/robots.txt`: 200
- `/sitemap.xml`: 200, 3 URLs
- `/favicon.ico`: 200
- `/about`, `/notable-people`, `/record-of-service`: 404
- No phase links were on the homepage.

**Official Google sources** (read 21 Dec 2026; no "last updated" dates were shown)

- Sitelinks: <https://developers.google.com/search/docs/appearance/sitelinks>. Sitelinks are automated and shown "only … when we think they'll be useful". The best practices are informative, compact titles and headings; a logical structure; concise, relevant link text; and no repetition. A sitelink can be removed only by removing the page or using `noindex`.
- Title links: <https://developers.google.com/search/docs/appearance/title-link>. Sources are the `<title>`, the main visible title, headings, `og:title`, anchor text and WebSite structured data.
- Snippets: <https://developers.google.com/search/docs/appearance/snippet>. Google "primarily uses the content on the page" and sometimes the meta description. Create unique descriptions.
- Site names: <https://developers.google.com/search/docs/appearance/site-names>. WebSite structured data on the home page "is most important"; only one name per site.
- Favicon: <https://developers.google.com/search/docs/appearance/favicon-in-search>. It must be square and crawlable; larger than 48×48 px is recommended; it isn't guaranteed to show.
- Link best practices: <https://developers.google.com/search/docs/crawling-indexing/links-crawlable>. Anchor text should be descriptive, concise and relevant; every important page should be linked from at least one other page.
- URL structure: <https://developers.google.com/search/docs/crawling-indexing/url-structure>. "Google Search generally doesn't support URL fragments", in the context of fragments that change content.

## Files changed in this prompt

`reports/2026-12-21-09-sitelinks-audit.md` (new, this file) and the index in `reports/README.md`. Both are local and uncommitted. No application files were touched.
