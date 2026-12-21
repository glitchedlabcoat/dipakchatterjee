// lib/reports/documents/seo-audit-2026-12-18.ts
//
// The six documents of the SEO audit of 18 December 2026 (GitHub-flavoured
// Markdown), shown read-only in the dashboard by
// app/admin/(protected)/changelogs/reports/[set]/[report]/page.tsx. The
// text is the audit's, except the executive summary's note on where the
// reports are kept, updated when they were published here.
// Keys are the document slugs in lib/reports/registry.ts. Each document is a
// template literal, with \`, \${ and backslashes escaped. Links between
// documents keep the audit's file names ("TECHNICAL-SEO.md#ts-01");
// resolveReportLink (lib/reports/registry.ts) maps them to dashboard pages. The
// audit's evidence files are not included.
//
// Only lib/reports/content.ts imports this, and only the report
// page imports that: the text is read on the server, never bundled for
// the browser.

export const SEO_AUDIT_2026_12_18: Record<string, string> = {
  "executive-summary": `# SEO Audit — Executive Summary

**Site:** https://janatardipak.com, the portfolio and citizen-service site of Dipak Chatterjee (দীপক চট্টোপাধ্যায়), Chanchal, Malda\\
**Audit date:** 18 December 2026 · **Repository HEAD:** \`0154b40\` (production matches it, by build timestamp)\\
**Type:** independent, read-only technical, on-page, content and performance audit. No code, configuration, DNS, hosting, database or storage was changed.

| Report | Covers |
|---|---|
| [TECHNICAL-SEO.md](TECHNICAL-SEO.md) | Architecture verification, route inventory, crawling and indexing, canonicals, structured data, the indexing assessment |
| [ON-PAGE-SEO.md](ON-PAGE-SEO.md) | Page-by-page table, titles, descriptions, headings, links, images, Bengali checks |
| [CONTENT-AUDIT.md](CONTENT-AUDIT.md) | The 302-post inventory, the historical archive, entity naming, dates, thin content |
| [PERFORMANCE.md](PERFORMANCE.md) | Lab measurements, images, caching, accessibility |
| [REMEDIATION-ROADMAP.md](REMEDIATION-ROADMAP.md) | Prioritised plan with complexity, dependencies and sequencing |
| [evidence/](evidence/) | Lab output, post inventory, robots/sitemap copies, Facebook-crawler capture, screenshots (kept with the developer; not published in the dashboard) |

---

## A. Overall condition

**The site has a sound technical foundation, but it is under-optimised for discovery and presentation. Nothing blocks indexing.**

**What works:**

- HTTPS with clean host canonicalisation (\`http\`/\`www\` → apex).
- Fully server-rendered content: every headline, post body and archive link is in the HTML without JavaScript.
- Correct self-canonicals on posts.
- Correct 404s with \`noindex\` for missing or unpublished content.
- A valid robots.txt that keeps the admin area out of crawling.
- Bengali text that is encoded and rendered correctly.

**What holds the site back** comes from a handful of root causes:

1. **Discovery of the archive.**
   - The sitemap lists 3 URLs; the site has about 305 public ones, including **302 posts going back to 4 May 2015**.
   - The only HTML path to older posts is a 26-page "View More" chain, and every page of it declares page 1 as its canonical.
   - The 2015 post is at least 27 clicks from the homepage.
2. **Presentation of individual posts.**
   - Every post inherits the homepage's Open Graph data, so **each post shares on Facebook as the homepage**. Facebook is, by the code's own account, the main source of visitors.
   - Every post carries the same English meta description.
   - Bengali headlines are cut to about 31 visible characters in the title tag.
   - The homepage title is just "Janatar Dipak".
3. **Entity and language signals.**
   - Pages declare English while the content is Bengali.
   - The Bengali name দীপক চট্টোপাধ্যায়, used in 71 posts, appears nowhere in site-level metadata.
   - The structured data packs search phrases into \`alternateName\` and has no article-level markup.
4. **Image weight.**
   - Thumbnails are unresized PNG screenshots of 300–460 KB, all loaded eagerly. That means about 2.8 MB of images on the homepage and 4.2 MB on archive page 1.
   - Lab LCP: 4.3 s on the homepage and 11.3 s on the archive (slow mobile profile).

**SEO readiness:** indexable, but not ready to compete well. Most of the high-impact fixes are small code changes (P1 in the roadmap), and none requires new content or infrastructure changes.

## Findings by severity

| Severity | Count | IDs |
|---|---|---|
| Critical | **0** | — |
| High | **6** | TS-01, TS-02, TS-03, CA-01, PF-01, PF-02 |
| Medium | **19** | TS-04, TS-05, TS-06, TS-12, OP-01–OP-08, CA-02, CA-03, CA-04, CA-06, PF-03, PF-04, AX-01 |
| Low | **14** | TS-07–TS-11, TS-13, OP-09, OP-10, CA-05, CA-07, CA-08, PF-05, PF-06, AX-02 |
| **Total** | **39** | |

Of these, 35 are confirmed by evidence. TS-13 and CA-04 are *potential* risks; CA-07 is an observation for the owner to decide on; and CA-08 is an opportunity. The TS-12 configuration is confirmed but its impact is potential. CA-03's date-shift effect depends on how \`published_at\` is stored.

## The five most important issues

| # | Issue | Evidence (summary) | Report |
|---|---|---|---|
| 1 | **Every post shares as the homepage.** \`og:url\`, \`og:title\` and \`og:image\` on all 302 posts are the homepage's. | Facebook's own crawler (\`facebookexternalhit\`) receives \`og:url=https://janatardipak.com\` on post pages | [TS-03](TECHNICAL-SEO.md#ts-03) |
| 2 | **The sitemap omits all 302 posts.** 3 URLs, all with \`lastmod\` = build time. | Live \`sitemap.xml\`; \`app/sitemap.ts\` | [TS-01](TECHNICAL-SEO.md#ts-01) |
| 3 | **The historical archive is buried and de-emphasised.** Pages 2–26 canonicalise to page 1; the 2015 post is 27 clicks deep; posts don't link to each other. | All 26 archive pages fetched; canonical identical on each | [TS-02](TECHNICAL-SEO.md#ts-02), [CA-01](CONTENT-AUDIT.md#ca-01), [OP-06](ON-PAGE-SEO.md#op-06) |
| 4 | **Heavy, eagerly loaded images.** 189 of 302 thumbnails are PNG screenshots; 18 image preloads compete with the hero image. | HEAD sizes; lab LCP 4.3 s (home) and 11.3 s (archive) | [PF-01](PERFORMANCE.md#pf-01), [PF-02](PERFORMANCE.md#pf-02) |
| 5 | **Weak page metadata for a Bengali audience.** One English description on 300+ Bengali pages; titles cut to about 31 characters; brand-only homepage title; \`lang="en"\`. | 10 of 10 sampled posts identical; 289 of 302 titles truncated | [OP-01](ON-PAGE-SEO.md#op-01)–[OP-03](ON-PAGE-SEO.md#op-03), [TS-04](TECHNICAL-SEO.md#ts-04) |

## The first five fixes

1. **Per-page Open Graph and Twitter metadata** for posts and pages, then re-scrape key posts in Facebook's Sharing Debugger ([R-01](REMEDIATION-ROADMAP.md#r-01--per-page-open-graph-and-twitter-metadata)).
2. **A complete sitemap** built from published posts and their \`updated_at\` dates, then submitted in Search Console ([R-02](REMEDIATION-ROADMAP.md#r-02--a-complete-sitemap-with-real-dates)).
3. **Self-canonical archive pagination**, with 404s for out-of-range pages ([R-03](REMEDIATION-ROADMAP.md#r-03--self-canonical-archive-pagination-invalid-pages-return-404)).
4. **Lazy-load below-the-fold images** and give the hero priority ([R-04](REMEDIATION-ROADMAP.md#r-04--lazy-load-below-the-fold-images-prioritise-the-hero)).
5. **Per-post Bengali descriptions and full titles**, using one Bengali-safe truncation helper; the owner sets the homepage title and headline ([R-05](REMEDIATION-ROADMAP.md#r-05--a-bengali-safe-text-helper-used-for-descriptions-and-excerpts), [R-06](REMEDIATION-ROADMAP.md#r-06--title-handling-and-the-homepage-title-and-headline)).

The first four are low-complexity code changes with no dependencies. Together they address four of the six High findings outright and begin a fifth: CA-01 is completed by R-08 and R-14. The sixth High finding, PF-01, is the image pipeline (R-13).

## Architecture as verified (differences from the historical description)

The stack matches the description: Next.js App Router (**16.4.2**), React 19, TypeScript, Tailwind 4, Supabase, Cloudflare R2, the previous email provider, Render, and DNS at Hostinger. Differences worth knowing:

- Public media is served from R2's **\`r2.dev\` development URL**, not a custom domain ([TS-12](TECHNICAL-SEO.md#ts-12)).
- The Render service runs in **US West** while its visitors are in India. The HTML can't be cached, because of the per-request CSP nonce ([PF-04](PERFORMANCE.md#pf-04)).
- **\`dipakchatterjee.onrender.com\`** serves a duplicate copy of the site; its canonical tags mitigate the duplication ([TS-07](TECHNICAL-SEO.md#ts-07)).
- No analytics are installed, by design. The domain is verified in Google Search Console (DNS TXT record).

---

## H. Missing information and limitations

### Information that requires Google Search Console or other external data

This audit could not see any of the following, and did not estimate or invent any of it:

| Needed | Why it matters | Source |
|---|---|---|
| Index coverage of \`/posts/\` URLs ("Indexed", "Crawled/Discovered – currently not indexed") | Confirms the real effect of TS-01, TS-02, CA-01 and CA-04 | Search Console → Pages |
| Google-selected canonicals for \`/notable-works?page=N\` | Shows whether Google honours or ignores the page-1 canonical | URL Inspection |
| Sitemap processing and discovered-URL counts | Baseline before and after R-02 | Search Console → Sitemaps |
| Search queries, impressions, clicks, CTR, average position, including Bengali-name queries | Rankings and traffic; the value of the title and description changes | Search Console → Performance |
| Core Web Vitals field data (LCP, INP, CLS) | Only lab data exists here; INP is unmeasured | Search Console CWV / CrUX / PageSpeed Insights with an API key |
| Manual actions and structured-data reports | Risk from TS-05 | Search Console |
| Crawl stats (hosts crawled, including \`onrender.com\`; response times) | TS-07, PF-04 | Search Console → Settings → Crawl stats |
| Backlink profile | Authority and external discovery | Search Console → Links, or a third-party tool |
| Referral traffic from Facebook and WhatsApp | The real value of R-01 (no analytics by design) | Facebook Page insights, or host logs |
| Bing indexing | Secondary engine; \`lang\` signals | Bing Webmaster Tools |

### Information not establishable from code or the public site

- The number and age of **unpublished drafts**. This needs admin access; drafts are correctly hidden.
- Whether \`published_at\` stores true instants or imported local times. This decides whether 119 posts display the wrong date ([CA-03](CONTENT-AUDIT.md#ca-03)).
- Who authors the posts: the posts refer to Dipak Chatterjee in the third person ([TS-06](TECHNICAL-SEO.md#ts-06)).
- Whether "Janatar Dipak" is a popular epithet for him or only the site's name ([TS-05](TECHNICAL-SEO.md#ts-05)).
- The Render plan, region settings and dashboard configuration (the region was inferred from DNS), and which hostname UptimeRobot monitors.
- The accuracy of the 2015 and 2017 post dates. The brief said the archive starts in 2016 ([CONTENT D.1](CONTENT-AUDIT.md#d1-content-inventory)).

### Limitations encountered during the audit

1. **No PageSpeed Insights or CrUX data.** The keyless PageSpeed Insights API returned HTTP 429.
2. **The Playwright browser tool could not start** (it is configured for a Chrome channel that isn't installed). Lab measurements instead used the locally installed Playwright Chromium, through an already-cached \`playwright-core\` package; nothing was installed. Each lab figure comes from **one run**, from one location (India), so treat the numbers as indicative.
3. **No live probe of \`/admin\` or \`/api\` routes.** The session's safety guard blocked a status-code probe because its list included cron endpoints that could have side effects. It was not retried, and the conclusions about private routes come from source code (marked as such).
4. **No database access.** The Supabase connector is not authorised, and the audit was read-only. Content analysis used the public archive (all 302 headlines, dates and excerpts) plus 10 fully fetched posts, so body-length and embed-share findings are sample-based.
5. **Facebook embeds** render client-side. How Googlebot's renderer treats them could not be observed.
6. Image byte counts come from HTTP \`Content-Length\`; browser resource timing reports 0 for cross-origin images.

### Restrictions observed

- Read-only GET and HEAD requests only, to public URLs.
- No form submissions, no sign-in attempts, no emails sent, no cron or webhook calls, no configuration changes.
- No secrets were copied: \`.env.example\` was read for variable names only.
- The audit itself changed nothing and committed nothing. After it was finished, on 18 December 2026, the owner asked for these six reports to be published in the dashboard's Changelogs (v1.21.0). The evidence files stay with the developer and are not published.
`,
  "technical-seo": `# Technical SEO — JanatarDipak.com

**Audit date:** 18 December 2026 · **Production:** https://janatardipak.com · **Repository HEAD:** \`0154b40\` (9 Nov 2026) · **Scope:** read-only; nothing in the repository, hosting, DNS, database or storage was changed.

Related reports: [EXECUTIVE-SUMMARY.md](EXECUTIVE-SUMMARY.md) · [ON-PAGE-SEO.md](ON-PAGE-SEO.md) · [CONTENT-AUDIT.md](CONTENT-AUDIT.md) · [PERFORMANCE.md](PERFORMANCE.md) · [REMEDIATION-ROADMAP.md](REMEDIATION-ROADMAP.md) · raw test output in [evidence/](evidence/)

## How to read this report

**Evidence labels**

| Label | Meaning |
|---|---|
| **Live** | Observed in production HTTP responses on 18 Dec 2026 (read-only GET/HEAD requests). |
| **Source** | Established from the repository at \`0154b40\`. |
| **Lab** | Synthetic browser measurement (method in [PERFORMANCE.md](PERFORMANCE.md)). |
| **Inferred** | Reasoned from the above; not observed directly. |

**Severity**

| Severity | Meaning |
|---|---|
| Critical | Blocks indexing of important pages, or causes de-indexing. |
| High | Materially reduces discovery, indexing or presentation of a large share of public pages. |
| Medium | A quality gap affecting many pages, or a significant risk. |
| Low | Minor, cosmetic, or narrow in scope. |

**Status:** *Confirmed* means the evidence shows the issue exists. *Potential* means a risk that the evidence supports but does not show causing harm.

---

## 1. Reconnaissance

### 1.1 Architecture as verified

| Area | Historical description | Verified state | Evidence |
|---|---|---|---|
| Framework | Next.js App Router | **Next.js 16.4.2**, App Router, Turbopack build; React 19; TypeScript 5; Tailwind CSS 4. Request middleware lives in \`proxy.ts\` (Next 16 replaces \`middleware.ts\`). | Source: \`package.json\`, \`node_modules/next/package.json\` |
| Database / auth | Supabase | Confirmed. Public pages read through a cookie-free anon client wrapped in \`unstable_cache\` (600 s) with tag-based invalidation from admin saves. | Source: \`utils/supabase/public.ts\`, \`lib/cache.ts:44-82\` |
| Media | Cloudflare R2 | Confirmed, but the public bucket is served from an **\`r2.dev\` development URL** (\`pub-83167c00…r2.dev\`), not a custom domain. Legacy Supabase Storage URLs are still allowed. | Live: every image URL; Source: \`next.config.ts:25-38\`, \`.env.example\` (\`R2_PUBLIC_DOMAIN\` "e.g. pub-xxxxxxxx.r2.dev") |
| Email | The previous email provider | Confirmed (not SEO-relevant). | Source: the previous provider's client (removed in v1.25.0) |
| Hosting | Render | Confirmed: \`x-render-origin-server: Render\` and \`rndr-id\` headers; \`www\` CNAME → \`dipakchatterjee.onrender.com\` → \`gcp-us-west1-1.origin.onrender.com\` (US West region, inferred from the hostname). \`output: "standalone"\`. No \`render.yaml\` in the repo, so the service configuration lives in the Render dashboard and was not inspected. | Live: headers, DNS |
| DNS | Hostinger | Confirmed: nameservers \`hermes.dns-parking.com\`, \`artemis.dns-parking.com\`. | Live: DNS |
| Cloudflare | R2 only | Consistent. The \`Server: cloudflare\` and \`CF-RAY\` headers on HTML responses come from **Render's own edge** (served from Mumbai, \`BOM\`), not an owner-managed Cloudflare zone. The domain's nameservers are Hostinger's. | Live: headers, DNS |

**Differences from the historical description, and additions to it**

1. Public media uses the \`r2.dev\` URL rather than a custom domain (see [TS-12](#ts-12)).
2. Render's default hostname \`dipakchatterjee.onrender.com\` publicly serves a full copy of the site (see [TS-07](#ts-07)).
3. Undocumented integrations: SMS (Twilio / Fast2SMS, optional), and an UptimeRobot keep-alive on \`/api/ping\` (\`app/api/ping/route.ts\`).
4. No analytics or tag managers are installed. The privacy page states this, and the HTML contains no tags.
5. A \`google-site-verification\` TXT record exists on the apex, so the domain is verified in Google Search Console. The dossiers record that GSC reported \`http://\`/\`www.\` variants under "Page with redirect" (fixed on 17 Sep 2026).
6. The production build matches HEAD (Inferred). The live sitemap's build timestamp is \`2026-11-09T09:43:12Z\` (15:13 IST), two minutes after commit \`0154b40\` (15:11 IST).

### 1.2 Rendering strategy

- **Every public page renders dynamically per request.** \`proxy.ts:145-151\` issues a fresh CSP nonce per request, and \`app/(site)/layout.tsx:48\` sets \`dynamic = "force-dynamic"\`. HTML responses carry \`Cache-Control: private, no-cache, no-store\` (Live). This is a deliberate security trade-off; nothing here recommends weakening it.
- Caching happens at the data layer instead: \`unstable_cache\` with a 600 s revalidate window, plus targeted tag invalidation on admin saves (\`lib/cache.ts\`).
- **Indexable content is server-rendered.** Post titles, bodies, archive cards and archive pagination links are all present in the initial HTML (Live). There are three exceptions:
  - Facebook embeds render client-side through the XFBML SDK (\`components/embeds/FacebookEmbed.tsx\`).
  - "View More" appends batches with JavaScript, but it is a real \`<a href="/notable-works?page=N">\` (\`components/posts/NotableWorksArchive.tsx:102-116\`).
  - \`RevealOnScroll\` wrappers ship with \`opacity-0\` until hydration. The text is in the HTML (\`components/RevealOnScroll.tsx:91-98\`).
- **Static metadata routes:** \`/robots.txt\`, \`/sitemap.xml\`, \`/icon/32\` and \`/icon/48\` are prerendered (\`x-nextjs-cache: HIT\`). The sitemap is therefore frozen at build time.

### 1.3 Metadata implementation and inheritance

| Level | File | Sets |
|---|---|---|
| Root layout | \`app/layout.tsx:19-37\` | \`metadataBase\` (\`https://janatardipak.com\`), a default title and description. Both defaults are overridden on every public page. |
| (site) layout | \`app/(site)/layout.tsx:92-118\` | \`title.default\` = \`site_title\` setting ("Janatar Dipak"); \`title.template\` = \`"%s - {site_title}"\`; \`description\`; \`keywords\` (from \`search_tags\`); **an \`openGraph\` object with \`url: SITE_URL\`** |
| (site) layout | \`app/(site)/layout.tsx:128-157, 202\` | JSON-LD \`@graph\` with \`WebSite\` and \`Person\`, on every public page |
| Homepage | \`app/(site)/page.tsx:59-63\` | \`alternates.canonical: "/"\` |
| Post | \`app/(site)/posts/[id]/page.tsx:37-53\` | \`title\` (truncated) and \`alternates.canonical\` only |
| Phase | \`app/(site)/phases/[id]/page.tsx:35-52\` | \`title\` and \`alternates.canonical\` only |
| Notable Works | \`app/(site)/notable-works/page.tsx:18-21\` | Static \`title\` and \`canonical: "/notable-works"\` for every \`?page=\` |
| Complaints / Privacy | \`app/(site)/complaints/page.tsx:9-13\`, \`app/(site)/privacy/page.tsx:33-37\` | \`title\`, \`description\`, \`canonical\` |
| 404 | \`app/not-found.tsx:22-24\` | \`title\` (Next.js adds \`noindex\`) |

Admins edit the site title, description and search tags in **Admin → Settings → Search snippet** (\`app/admin/(protected)/settings/SeoSnippetForm.tsx\`).

### 1.4 Content sources

Content comes from Supabase tables: \`site_settings\`, \`posts\` + \`post_media\`, \`features\` + \`feature_media\`, \`phases\`, \`organizations\`, \`cta_buttons\`, \`nav_links\`, \`header_actions\`, \`footer_blocks\` + \`footer_links\` and \`social_links\` (\`types/database.types.ts\`).

- \`posts\` has \`id\` (UUID), \`title\`, \`body\` (Markdown), \`published_at\`, **\`updated_at\`**, \`is_published\`, \`is_pinned\`, \`links\` (JSON), \`thumbnail_url\`. It has **no slug and no per-post description column**.
- \`phases\` has no \`updated_at\`.
- Live counts (walked \`/notable-works?page=1…26\`):
  - **302 published posts**, 4 May 2015 → 29 Oct 2026. The 22 Oct dossier recorded 257.
  - **0 published phases.** Published phases are appended to the homepage automatically (\`lib/homepage-layout.ts\`) and none appear there.

### 1.5 Internationalisation

There is none:

- No i18n library and no locale routes.
- \`<html lang="en">\` is hard-coded (\`app/layout.tsx:43\`).
- Dates are formatted \`en-US\` in the server's timezone (\`lib/post-date.ts:8-15\`).
- Web fonts are Latin-only (\`app/layout.tsx:7-17\`, \`subsets: ["latin"]\`). Bengali renders with system fonts, correctly in testing ([evidence/post-page-mobile.png](evidence/post-page-mobile.png)).
- All 302 post titles are Bengali; the interface chrome is English.

### 1.6 Existing SEO implementation and history

| Date (dossier) | Change |
|---|---|
| 13 Sep 2026 | \`app/robots.ts\`, \`app/sitemap.ts\` added |
| 15 Sep 2026 | Search snippet editor, \`search_tags\` feeding \`keywords\` and the JSON-LD graph |
| 17 Sep 2026 | \`metadataBase\` and the \`SITE_URL\` constant (after the GSC "Page with redirect" report); per-page self-canonicals; **deliberate decision to canonicalise \`/notable-works?page=N\` to page 1** |
| 27 Sep 2026 | \`/privacy\` added to the sitemap |
| 22 Oct 2026 | "View More" archive with a crawlable link fallback |

---

## 2. Route inventory and classification

| Route | Class | Intended indexing | Live state |
|---|---|---|---|
| \`/\` | Public, indexable (homepage / profile) | Index | 200; canonical \`https://janatardipak.com\`; in sitemap |
| \`/notable-works\` | Public, indexable (archive hub) | Index | 200; self-canonical; in sitemap |
| \`/notable-works?page=2…26\` | Public, paginated archive (the crawl path to older posts) | Index, or at least crawl | 200; **canonical → page 1** ([TS-02](#ts-02)); not in sitemap |
| \`/notable-works?page=27+\`, \`?page=0\`, \`?page=abc\` | Invalid | Should 404 or redirect | 200 ([TS-09](#ts-09)) |
| \`/posts/[id]\` (302 published) | Dynamic content | Index | 200; self-canonical; **not in sitemap** ([TS-01](#ts-01)) |
| \`/posts/[unknown or unpublished id]\` | Missing content | Not indexed | **404 + \`noindex\`** ✔ |
| \`/phases/[id]\` | Dynamic content | Index when published | No published phases; unknown id → 404 + \`noindex\` ✔ |
| \`/complaints\` | Public citizen-service page | Index (owner decision) | 200; self-canonical; not in sitemap |
| \`/privacy\` | Public legal page | Index (low priority) | 200; self-canonical; in sitemap |
| \`/admin/login\`, \`/admin/verify-otp\` | Authentication | Not indexed | \`Disallow\` in robots.txt; no \`noindex\` (Source, [TS-11](#ts-11)) |
| \`/admin/*\` (protected) | Administration | Not indexed | \`proxy.ts\` redirects unauthenticated requests to \`/admin/login\`; \`Disallow\` (Source) |
| \`/dashboard/*\` | Reserved admin prefix | Not indexed | Redirect (Source); not in robots.txt |
| \`/api/posts\` | Public JSON (View More batches) | Not indexed | Not disallowed |
| \`/api/ping\` | Uptime keep-alive | Not indexed | Not disallowed |
| \`/api/cron/*\`, the previous provider's webhook route (removed in v1.25.0), \`/api/admin/*\`, \`/api/complaints/upload-url\` | Internal | Not indexed | Secret- or session-gated, mostly POST (Source) |
| Server actions (complaints, admin) | Internal | n/a | POST to page URLs; not crawlable |
| \`/robots.txt\`, \`/sitemap.xml\`, \`/icon/32\`, \`/icon/48\`, \`/favicon.ico\` | Metadata | n/a | 200 |
| Any unmatched path | Not found | Not indexed | 404 + \`noindex\` ✔ |

A live probe of the admin and API routes was not run (see Limitations in [EXECUTIVE-SUMMARY.md](EXECUTIVE-SUMMARY.md#h-missing-information-and-limitations)). Their behaviour above comes from source.

---

## 3. Findings

| ID | Finding | Severity | Status |
|---|---|---|---|
| [TS-01](#ts-01) | Sitemap omits all 302 posts; \`lastmod\` is the build time | High | Confirmed |
| [TS-02](#ts-02) | Paginated archive pages canonicalise to page 1 | High | Confirmed |
| [TS-03](#ts-03) | Every subpage shares the homepage's Open Graph / Twitter metadata | High | Confirmed |
| [TS-04](#ts-04) | Language declared \`en\`; Bengali content unmarked | Medium | Confirmed |
| [TS-05](#ts-05) | JSON-LD stuffed with search phrases; thin \`Person\` entity | Medium | Confirmed |
| [TS-06](#ts-06) | No \`BlogPosting\`, \`BreadcrumbList\` or \`ProfilePage\` markup | Medium | Confirmed |
| [TS-12](#ts-12) | Public media served from an \`r2.dev\` development URL | Medium | Confirmed (impact potential) |
| [TS-07](#ts-07) | \`dipakchatterjee.onrender.com\` serves a duplicate site | Low | Confirmed (mitigated) |
| [TS-08](#ts-08) | Uppercase post IDs return 200 with uppercase self-canonicals | Low | Confirmed |
| [TS-09](#ts-09) | Out-of-range or invalid archive pages return 200 | Low | Confirmed |
| [TS-10](#ts-10) | \`http://www\` takes a two-hop redirect | Low | Confirmed |
| [TS-11](#ts-11) | Private routes rely on robots.txt alone | Low | Confirmed (source) |
| [TS-13](#ts-13) | Metadata streaming could move head tags into \`<body>\` for Googlebot | Low | Potential |

<a id="ts-01"></a>
### TS-01 — Sitemap omits every post; \`lastmod\` is the build time

- **Affected:** https://janatardipak.com/sitemap.xml · \`app/sitemap.ts:4-30\`
- **Category:** Crawling and indexing
- **Evidence (Live):** the sitemap has exactly three \`<url>\` entries: \`/\`, \`/notable-works\`, \`/privacy\`. All three have \`<lastmod>2026-11-09T09:43:12.782Z</lastmod>\`, which is the build time: \`new Date()\` runs once at build because the route is prerendered (\`x-nextjs-cache: HIT\`). The archive exposes **302** published post URLs, so the sitemap covers 3 of roughly 305 public URLs. \`/complaints\` is also missing. Copy: [evidence/sitemap-2026-12-18.xml](evidence/sitemap-2026-12-18.xml).
- **Severity:** High · Confirmed
- **Explanation:** a sitemap is the one discovery channel that doesn't depend on following links. With no posts listed, Google can discover older posts only by crawling the paginated archive, which [TS-02](#ts-02) weakens. Google uses \`lastmod\` only when it is consistently accurate; a build timestamp on every URL teaches it to ignore the field. \`changefreq\` and \`priority\` are ignored by Google.
- **Potential SEO impact:** slow or incomplete discovery and recrawling of the 2015–2025 archive; no reliable freshness signal for new or edited posts.
- **Recommended correction:**
  1. Generate entries from published posts (\`id\`, \`updated_at\`), published phases, and \`/complaints\` if the owner wants it indexed.
  2. Set \`lastmod\` from real data (\`posts.updated_at\`; for the homepage and archive, the newest post's date).
  3. Make the route request-time with a cached query (for example \`revalidate = 600\`, reusing \`getPostsList\`'s cached client) so new posts appear without a deploy. The \`(site)\` layout comment explains that CI builds lack Supabase environment variables, so the route must not query at build time.
  4. At about 300 URLs a single file is fine (the limit is 50,000).
- **Verification:** count \`<url>\` entries against the archive total; validate the XML; submit in Search Console → Sitemaps and compare discovered URLs; inspect five pre-2021 posts with the URL Inspection tool.

<a id="ts-02"></a>
### TS-02 — Paginated archive pages declare page 1 as their canonical

- **Affected:** \`/notable-works?page=2\` … \`?page=26\` · \`app/(site)/notable-works/page.tsx:18-21\`
- **Category:** Canonicalisation / crawlability
- **Evidence (Live):** all 26 archive pages return \`<link rel="canonical" href="https://janatardipak.com/notable-works"/>\` and the same \`<title>Notable Works - Janatar Dipak</title>\`, yet each lists a different set of 12 posts. The 17 Sep 2026 dossier records this as a deliberate choice to "consolidate near-duplicate paginated content".
- **Severity:** High · Confirmed
- **Explanation:** Google's pagination guidance (Search Central, "Pagination, incremental page loading") says not to use the first page of a sequence as the canonical, and to give each page its own canonical. Pages 2–26 are not near-duplicates: they share no posts with page 1. A canonical pointing at page 1 asks Google to fold them into page 1. Pages Google treats as duplicates are usually crawled less, and these are the **only** HTML path to about 290 older posts.
- **Potential SEO impact:** delayed or missing discovery and infrequent recrawling of historical posts. Google may also ignore the conflicting canonical, which makes the outcome unpredictable.
- **Recommended correction:**
  1. Replace the static \`metadata\` with \`generateMetadata({ searchParams })\`. Page 1 keeps \`canonical: "/notable-works"\`; page N > 1 gets \`canonical: "/notable-works?page=N"\` and a distinct title (for example "Notable Works — Page N").
  2. Keep these pages indexable. Don't use \`noindex\`: Google treats long-term \`noindex\` pages like \`nofollow\` and stops following their links.
  3. Pair this with [TS-09](#ts-09).
  4. This reverses the 17 Sep decision, for the reason above.
- **Verification:** \`curl\` pages 2, 13 and 26 and confirm the canonical is self-referencing; in URL Inspection, the "User-declared canonical" for \`?page=20\` should equal that URL.

<a id="ts-03"></a>
### TS-03 — Every subpage shares the homepage's Open Graph and Twitter metadata

- **Affected:** all 302 \`/posts/[id]\`, \`/notable-works\` (all pages), \`/complaints\`, \`/privacy\`, \`/phases/[id]\` · \`app/(site)/layout.tsx:102-117\`; \`app/(site)/posts/[id]/page.tsx:49-52\`
- **Category:** Metadata / social sharing
- **Evidence (Live, fetched as \`facebookexternalhit/1.1\`):** \`/posts/eecc83b6-9e72-47d5-8956-2dc85318c765\` returns \`og:url\` = \`https://janatardipak.com\`, \`og:title\` = "Janatar Dipak", \`og:type\` = \`website\`, \`og:image\` = the homepage hero portrait, and \`twitter:title\` = "Janatar Dipak". The same holds for all ten sampled posts. Capture: [evidence/post-head-as-facebookexternalhit.txt](evidence/post-head-as-facebookexternalhit.txt).
- **Root cause:** the \`(site)\` layout's \`generateMetadata\` returns an \`openGraph\` object with \`url: SITE_URL\`. Next merges metadata per top-level key, and no child route defines \`openGraph\`, so every page inherits the homepage's object unchanged.
- **Severity:** High · Confirmed
- **Explanation:** Facebook treats \`og:url\` as the canonical URL of a shared object: it scrapes that URL and aggregates engagement there. A shared post link therefore renders as the homepage card, not the post. The code records that most visitors arrive through Facebook's in-app browser (\`components/RevealOnScroll.tsx:10-12\`).
- **Potential SEO impact:** this is not a Google ranking factor. The impact is on click-through and referral traffic from Facebook, WhatsApp and X (every post previews identically), and on engagement attribution, which accrues to the homepage. Rated High because of how important that channel is to this site.
- **Recommended correction:**
  1. Remove \`url\` (and the page-specific fields) from the layout's \`openGraph\`, or set \`openGraph\` per page.
  2. For posts: \`type: "article"\`, \`url: /posts/{id}\`, \`title\`: the full post title, \`description\`: the body excerpt (see [ON-PAGE OP-01](ON-PAGE-SEO.md#op-01)), \`images\`: \`thumbnail_url\` or the first image, falling back to the hero; \`publishedTime\`, \`modifiedTime\`, \`locale: "bn_IN"\`. Mirror the fields under \`twitter\`.
  3. For other pages, set at least \`url\` and \`title\`.
- **Verification:** run three posts through Facebook's Sharing Debugger ("Scrape Again") and confirm \`og:url\` equals the post URL and the preview shows the post title and image.

<a id="ts-04"></a>
### TS-04 — The declared language contradicts the content

- **Affected:** every page · \`app/layout.tsx:43\`
- **Category:** Language configuration
- **Evidence (Live):**
  - \`<html lang="en">\` on every page.
  - 302 of 302 post titles and bodies are Bengali.
  - The homepage's visible text holds 1,165 Bengali characters against 3,044 Latin letters.
  - No \`og:locale\`, no \`Content-Language\` header.
  - No \`lang\` attribute on any Bengali block.
- **Severity:** Medium · Confirmed
- **Explanation:** Google says it determines language from visible content and does not use \`lang\` attributes, so the direct Google impact is small. The real costs are elsewhere:
  - Screen readers read Bengali text with English rules (WCAG 3.1.1 / 3.1.2 failure).
  - Browsers may offer to "translate from English".
  - Bing documents the \`lang\` attribute and \`content-language\` as language hints.
- **Recommended correction:**
  - Mark Bengali content precisely:
    - \`lang="bn"\` on the post \`<article>\` (title and body);
    - on archive and feed card titles and excerpts;
    - on any other Bengali block.
  - Keep \`lang="en"\` on \`<html>\` for the English interface. If the owner considers the site Bengali-first, invert this: \`lang="bn"\` on \`<html>\` and \`lang="en"\` on English blocks.
  - Add \`og:locale: "bn_IN"\` on posts.
  - Do **not** add \`hreflang\`: no alternate-language versions exist.
- **Verification:** view source; check that the axe or Lighthouse "valid lang" audits pass; listen to a post with a screen reader.

<a id="ts-05"></a>
### TS-05 — JSON-LD is stuffed with search phrases; the \`Person\` entity is thin

- **Affected:** every public page · \`app/(site)/layout.tsx:128-157\`; the \`site_settings.search_tags\` value
- **Category:** Structured data
- **Evidence (Live):**
  - Both \`WebSite\` and \`Person\` carry \`alternateName: ["Janatar Dipak","janatardipak","জনতার দীপক","Dipak Chatterjee","Dipak Chatterjee Chanchal","Social Worker Malda"]\` plus a \`keywords\` string of the same terms.
  - \`Person\` has only \`name\`, \`url\`, \`description\` (the site's meta description), \`alternateName\` and \`keywords\`.
  - A \`<meta name="keywords">\` tag repeats the list.
  - The JSON-LD parses as valid JSON.
- **Severity:** Medium · Confirmed
- **Explanation:**
  - \`alternateName\` means another name for the same entity. "Social Worker Malda" and "Dipak Chatterjee Chanchal" are search phrases, not names.
  - The \`Person\` is also given the website's name and the domain as aliases.
  - Google's structured-data guidelines prohibit markup that misrepresents content. The manual-action risk is low, but the markup adds nothing and blurs the entity.
  - \`keywords\` on \`Person\` and \`<meta name="keywords">\` are not used by Google.
- **What's missing, though grounded in the site's own content:**
  - \`image\` (the hero portrait);
  - \`sameAs\` (the site links to \`https://www.facebook.com/dipak.chatterjee.180\`);
  - the Bengali name **দীপক চট্টোপাধ্যায়**, used in 71 post titles and excerpts ([CONTENT CA-02](CONTENT-AUDIT.md#ca-02)).
- **Recommended correction:**
  - \`WebSite\`: \`name: "Janatar Dipak"\`, \`alternateName: ["জনতার দীপক"]\`, \`inLanguage: ["bn","en"]\`, \`publisher: {"@id": "…/#person"}\`.
  - \`Person\`: \`name: "Dipak Chatterjee"\`, \`alternateName: ["দীপক চট্টোপাধ্যায়"]\`, \`image\`, \`sameAs: [<Facebook profile>]\`, and a \`description\` the owner approves.
  - Stop emitting \`search_tags\` into \`alternateName\` and \`keywords\`, and drop the \`keywords\` meta tag (harmless but unused).
  - Add "Janatar Dipak" to the \`Person\` only if the owner confirms it is an epithet people use for him; this audit could not verify that.
- **Verification:** Schema Markup Validator and Rich Results Test, with no errors or warnings.

<a id="ts-06"></a>
### TS-06 — No page-level structured data for posts, breadcrumbs or the profile

- **Affected:** \`/posts/[id]\` (302), \`/\`, \`/notable-works\`
- **Category:** Structured data
- **Evidence (Live):** every page carries only the layout's \`WebSite\` + \`Person\` graph. There is no \`BlogPosting\`/\`Article\`, \`BreadcrumbList\`, \`ProfilePage\` or \`CollectionPage\`.
- **Severity:** Medium · Confirmed
- **Explanation:**
  - Article markup gives Google an explicit headline, dates, image and publisher for 302 dated, news-style pages.
  - \`BreadcrumbList\` clarifies hierarchy and can show breadcrumbs in results. It needs a visible breadcrumb ([ON-PAGE OP-06](ON-PAGE-SEO.md#op-06)).
  - \`ProfilePage\` fits a homepage centred on one person.
- **Recommended correction:**
  - **Per post, \`BlogPosting\`:**
    - \`headline\`: the full title;
    - \`datePublished\`: \`published_at\`, with an explicit offset;
    - \`dateModified\`: \`updated_at\`;
    - \`image\`;
    - \`inLanguage: "bn"\`;
    - \`mainEntityOfPage\`: the canonical URL;
    - \`about\` and \`publisher\`: \`#person\`.
  - **Authorship:** posts are written in the third person *about* Dipak Chatterjee (for example "…জানিয়েছেন সমাজসেবী ও শিক্ষক দীপক চট্টোপাধ্যায়"). Set \`author\` only after the owner confirms who writes them.
  - **Breadcrumbs:** \`BreadcrumbList\` Home › Notable Works › post.
  - **Homepage:** \`ProfilePage\` with \`mainEntity: #person\`.
  - Don't add \`Organization\`: no registered organisation is verifiable from the site.
- **Verification:** Rich Results Test on three posts; Search Console enhancement reports.

<a id="ts-12"></a>
### TS-12 — Public media is served from an \`r2.dev\` development URL

- **Affected:** every image, including \`og:image\` · \`R2_PUBLIC_DOMAIN\` (Render environment)
- **Category:** Media delivery
- **Evidence (Live):**
  - All media URLs are \`https://pub-83167c0040384deb90845050fc6c18f9.r2.dev/…\`.
  - Responses carry \`Cache-Control: public, max-age=31536000, immutable\`, which is good.
  - There is no edge-cache status header.
- **Severity:** Medium · Confirmed (configuration); impact Potential
- **Explanation:**
  - Cloudflare documents \`r2.dev\` public URLs as rate-limited and intended for development. Edge caching and bot or WAF controls need a custom domain.
  - For search, image URLs (Google Images, \`og:image\`) are tied to a development hostname. Moving later changes every image URL, and old URLs work only as long as \`r2.dev\` access stays enabled.
  - A traffic spike (for example a widely shared post) could be throttled, breaking images and link previews.
- **Recommended correction (owner decision; has a dependency):**
  - An R2 custom domain requires the domain to be an active Cloudflare zone. DNS is currently at Hostinger. The 17 Oct 2026 dossier records that the Cloudflare *hosting* migration was reverted and DNS left unchanged.
  - Options:
    - **(a)** Move DNS only to Cloudflare. The site stays on Render. Attach a media subdomain (for example \`media.janatardipak.com\`) to the bucket.
    - **(b)** Keep \`r2.dev\` and accept the limits.
  - Decide before the image pipeline work in [PERFORMANCE PF-01](PERFORMANCE.md#pf-01), because new image URLs would follow from it.
- **Verification:** repeat requests to the media domain show an edge-cache hit; \`og:image\` resolves on the new host.

<a id="ts-07"></a>
### TS-07 — Render's default hostname serves a full duplicate of the site

- **Evidence (Live):** \`https://dipakchatterjee.onrender.com/\` returns 200 with the full homepage. Its canonical points to \`https://janatardipak.com\`.
- **Severity:** Low · Confirmed (mitigated by the canonical)
- **Recommended correction:** in \`proxy.ts\`, 301 any request whose \`Host\` is not \`janatardipak.com\` to the same path on \`SITE_URL\`. First confirm which hostname UptimeRobot pings, and exempt \`/api/ping\` if it is the \`onrender.com\` one. Alternatively, use a Render setting that disables the default subdomain, if the plan offers one.
- **Verification:** \`curl -I https://dipakchatterjee.onrender.com/notable-works\` returns a 301 to the apex.

<a id="ts-08"></a>
### TS-08 — Uppercase post IDs return 200 with an uppercase self-canonical

- **Evidence (Live):** \`/posts/DC7B70DE-ED05-4BDC-A21E-F126F24EA8D0\` returns 200 with \`canonical\` \`…/posts/DC7B70DE-…\`.
- **Root cause:** the canonical is built from the URL parameter (\`app/(site)/posts/[id]/page.tsx:51\`), and Postgres UUID comparison is case-insensitive.
- **Severity:** Low · Confirmed (no evidence that anyone links uppercase IDs)
- **Recommended correction:** build the canonical from \`post.id\` (the database value); \`permanentRedirect\` any non-lowercase ID to lowercase; reject strings that aren't UUIDs before querying.
- **Verification:** \`curl -I\` on the uppercase URL returns 308 to the lowercase URL.

<a id="ts-09"></a>
### TS-09 — Archive pages beyond the end, and invalid page values, return 200

- **Evidence (Live):**
  - \`?page=27\` and \`?page=999\` return 200 with "There are no more posts here."
  - \`?page=0\` and \`?page=abc\` return 200 and render page 1, because \`parseArchivePage\` clamps the value (\`lib/post-cards.ts:47-50\`).
- **Severity:** Low today (all of these canonicalise to page 1). It becomes a soft-404 problem once [TS-02](#ts-02) is fixed.
- **Recommended correction:** \`notFound()\` when the page is past the last page; redirect \`?page=1\`, \`0\` and non-numeric values to \`/notable-works\`.
- **Verification:** \`curl\` returns 404 for \`?page=27\` and 308 for \`?page=abc\`.

<a id="ts-10"></a>
### TS-10 — \`http://www\` takes a two-hop redirect

- **Evidence (Live):** \`http://www.janatardipak.com/\` → 301 \`https://www.janatardipak.com/\` → 301 \`https://janatardipak.com/\`. The other host and protocol variants redirect in one hop; trailing slashes 308 to the slash-less URL.
- **Severity:** Low · Confirmed. Both redirects happen at Render's edge, before the app. Google follows chains of this length without problems.
- **Recommended correction:** no code action. If Render's custom-domain settings allow the \`www\` redirect to target the HTTPS apex directly, use that.

<a id="ts-11"></a>
### TS-11 — Private routes rely on robots.txt alone

- **Evidence (Source):**
  - \`app/robots.ts:6-13\` disallows \`/admin/\` and \`/admin/*\`.
  - No \`robots\` metadata or \`X-Robots-Tag\` exists anywhere outside \`robots.ts\`.
  - \`/dashboard/*\` and \`/api/*\` are not listed.
  - \`proxy.ts:196-201\` redirects unauthenticated \`/admin/*\` and \`/dashboard/*\` requests to \`/admin/login\`.
  - Not live-verified (see Limitations).
- **Severity:** Low · Confirmed (source)
- **Explanation:** robots.txt stops crawling, not indexing. A disallowed URL linked from elsewhere can still appear as a URL-only result. Admin content is behind authentication, so the realistic exposure is the login URL showing in results.
- **Recommended correction:**
  - Add \`robots: { index: false, follow: false }\` metadata to the admin login, OTP and protected layouts.
  - Add an \`X-Robots-Tag: noindex\` response header for \`/admin/:path*\`, \`/dashboard/:path*\` and \`/api/:path*\` in \`next.config.ts\` headers.
  - Add \`Disallow: /api/\` and \`Disallow: /dashboard/\` to robots.txt. Public pages call \`/api/posts\` only on click, so rendering is unaffected.
  - Google can't see a \`noindex\` on a disallowed URL. The header is defence in depth for crawlers that ignore robots.txt, and for the case where the \`Disallow\` is ever removed.
  - Authentication is unchanged.
- **Verification:** \`curl -I /admin/login\` shows \`X-Robots-Tag: noindex\`.

<a id="ts-13"></a>
### TS-13 — Metadata streaming could move head tags into \`<body>\` for Googlebot (potential)

- **Evidence:**
  - **Source:** Next 16.4.2 streams \`generateMetadata\` output into \`<body>\` for any user agent outside its "HTML-limited bot" list (\`node_modules/next/dist/docs/…/generate-metadata.md\`, "Streaming metadata"). That list (\`node_modules/next/dist/shared/lib/router/utils/html-bots.js\`) matches \`Google-InspectionTool\`, \`AdsBot-Google\`, \`Bingbot\` and others, but **not the plain \`Googlebot\` token**.
  - **Live:** for both a Chrome user agent and the Googlebot smartphone user agent, \`<title>\`, the description and the canonical are currently in \`<head>\`. The \`(site)\` layout awaits its data before the shell flushes, and \`(site)\` has no \`loading.tsx\`.
- **Severity:** Low · Potential
- **Explanation:** Google documents that it only honours \`rel="canonical"\` in \`<head>\`. The risk would materialise if a \`loading.tsx\` or a Suspense boundary is ever added above public pages.
- **Recommended correction:** either set \`htmlLimitedBots\` in \`next.config.ts\` to a pattern that includes \`Googlebot\` (alongside Next's defaults), or add a regression check to CI. The check fetches a post with the Googlebot user agent and asserts that \`rel="canonical"\` appears before \`</head>\`.
- **Verification:** the regression check itself.

---

## 4. Indexing and crawlability assessment (report section F)

**Pages that should be indexed:**

- \`/\`;
- \`/notable-works\` and its paginated pages, as crawl hubs;
- all 302 \`/posts/[id]\`;
- \`/phases/[id]\`, once phases are published;
- \`/complaints\` (a public service entry point; the owner decides);
- \`/privacy\`.

**Pages that should not be indexed:**

- \`/admin/*\`, \`/dashboard/*\` and \`/api/*\`;
- 404s and archive pages past the end;
- host and case variants: \`www\`, \`http\`, \`onrender.com\`, uppercase UUIDs.

**Does the sitemap represent the public site?** No. It lists 3 of about 305 public URLs, about 1% ([TS-01](#ts-01)).

**Is historical content discoverable?**

- **Technically, yes, through plain HTML links.** No JavaScript is needed: the "View More" control is a real link to \`?page=N+1\`.
- **In practice, the path is long and weakly signalled.**
  - The homepage links only the six newest posts.
  - The 2015 post sits on page 26, at least **27 clicks** from the homepage.
  - Every intermediate page declares itself a duplicate of page 1 ([TS-02](#ts-02)).
  - No sitemap entry backs any of them up ([TS-01](#ts-01)).
  - Detail: [CONTENT CA-01](CONTENT-AUDIT.md#ca-01).

**Do internal links support crawling?** Partly. Archive pages link onward correctly, but post pages are dead ends: they link only to the homepage, navigation and footer ([ON-PAGE OP-06](ON-PAGE-SEO.md#op-06)).

**Are admin and internal routes excluded?**

- **Crawling:** adequately. \`/admin\` is disallowed and redirects to login.
- **Indexing:** there is no \`noindex\` defence in depth, and \`/api/*\` and \`/dashboard/*\` are not disallowed ([TS-11](#ts-11)).

**Duplicate URL handling:**

- **Correct:**
  - \`http\`→\`https\` and \`www\`→apex redirects;
  - trailing slash → 308;
  - uppercase host;
  - tracking parameters (\`?utm_source=…&fbclid=…\`) keep the clean self-canonical.
- **Remaining:** the \`onrender.com\` host ([TS-07](#ts-07)) and uppercase UUIDs ([TS-08](#ts-08)).

**Deleted or unpublished posts:** \`getPostById\` filters on \`is_published\` (\`lib/queries/posts.ts:78-95\`). Unknown and draft IDs return **404 with \`noindex\`** (Live). That is correct.

---

## 5. What is already working

- HTTPS everywhere and HSTS (deliberately without \`includeSubDomains\`). Host canonicalisation by 301s, and one constant (\`lib/site-url.ts\`) behind \`metadataBase\`, the sitemap and robots.txt.
- Content is fully server-rendered. Titles, bodies and archive links are present without JavaScript.
- Self-referencing canonicals on the homepage, posts, \`/complaints\` and \`/privacy\`; tracking parameters canonicalised away.
- Correct 404 status with \`noindex\` for missing posts, phases and paths. The 404 page is rendered dynamically, so it carries the CSP nonce.
- robots.txt is valid and references the sitemap. Security headers and the CSP do not block Googlebot's same-origin script fetches.
- The favicon is offered at 48×48, a multiple of 48 px, as Google's favicon guidelines require.
`,
  "on-page-seo": `# On-Page SEO — JanatarDipak.com

**Audit date:** 18 December 2026 · Evidence labels and severity scale: see [TECHNICAL-SEO.md](TECHNICAL-SEO.md#how-to-read-this-report). Findings already covered in another report are cross-referenced, not repeated.

**Method:**

- Production HTML fetched with the Googlebot smartphone user agent (and a Chrome user agent for comparison) for:
  - the homepage;
  - all 26 archive pages;
  - 10 posts spanning 2015–2026;
  - \`/complaints\`, \`/privacy\`;
  - 404 cases.
- Signals were extracted with a parser (title, meta, canonical, Open Graph, headings, images, links, JSON-LD) and checked against source.

---

## C. Page-by-page summary

| URL | Page type | Title | Meta description | H1 | Canonical | Main issues | Severity |
|---|---|---|---|---|---|---|---|
| https://janatardipak.com/ | Homepage / profile | "Janatar Dipak" (13 chars) | "Dipak Chatterjee and his works as a Public Figure in Chanchal, Malda." (70 chars) | "About Dipak", **twice** (mobile and desktop hero copies) | \`https://janatardipak.com\` ✔ | Brand-only title ([OP-03](#op-03)); generic, duplicated H1 ([OP-04](#op-04)); dead \`#about\` link ([OP-09](#op-09)); keyword-stuffed JSON-LD ([TS-05](TECHNICAL-SEO.md#ts-05)); 24 eager images ([PF-02](PERFORMANCE.md#pf-02)) | Medium |
| https://janatardipak.com/notable-works | Archive hub (page 1) | "Notable Works - Janatar Dipak" | Inherited sitewide default | "A record of service, community work, and public action." (the same wording as the homepage feed's H2) | Self ✔ | Generic inherited description ([OP-01](#op-01)); "Read More" anchors ([OP-05](#op-05)) | Medium |
| https://janatardipak.com/notable-works?page=2 … \`?page=26\` | Paginated archive | "Notable Works - Janatar Dipak" on all 26 | Inherited default | Same as page 1 | **→ page 1** | Canonical to page 1, identical titles ([TS-02](TECHNICAL-SEO.md#ts-02)) | High |
| https://janatardipak.com/posts/{uuid} (302 pages) | Post | Bengali headline cut at 50 UTF-16 units + "... - Janatar Dipak" (289/302 cut) | **The same English sitewide default on every post** | Full Bengali headline ✔ (one H1) | Self ✔ | Duplicate description ([OP-01](#op-01)); truncated title ([OP-02](#op-02)); Open Graph = homepage ([TS-03](TECHNICAL-SEO.md#ts-03)); \`lang="en"\` ([TS-04](TECHNICAL-SEO.md#ts-04)); no \`BlogPosting\` ([TS-06](TECHNICAL-SEO.md#ts-06)); generic alt text ([OP-07](#op-07)); embed-only media ([OP-08](#op-08)); dead-end linking ([OP-06](#op-06)) | High |
| https://janatardipak.com/phases/{uuid} | Phase | \`phase.title\` + suffix | Inherited default | Title ✔ (the period is a \`<p>\` styled as a heading) | Self ✔ | No live pages (0 published). Would inherit homepage Open Graph and the generic description. | Low |
| https://janatardipak.com/complaints | Citizen-service form | "Submit a Complaint - Janatar Dipak" | Own ✔ ("File a complaint with Dipak Chatterjee's office and get a reference number for follow-up.") | "Tell us what's wrong. We'll try to help." | Self ✔ | Not in sitemap ([TS-01](TECHNICAL-SEO.md#ts-01)); Open Graph = homepage ([TS-03](TECHNICAL-SEO.md#ts-03)); English-only ([CA-07](CONTENT-AUDIT.md#ca-07)) | Low |
| https://janatardipak.com/privacy | Legal | "Privacy & Copyright - Janatar Dipak" | Own ✔ | "Privacy & Copyright" | Self ✔ | Open Graph = homepage ([TS-03](TECHNICAL-SEO.md#ts-03)) | Low |
| e.g. https://janatardipak.com/posts/00000000-0000-0000-0000-000000000000 | 404 | "Page not found — Dipak Chatterjee - Janatar Dipak" | — | "Page not found" | None ✔ | 404 + \`noindex\` ✔; double brand in title ([OP-10](#op-10)) | Low |

### Sampled posts (10 of 302)

Title lengths are in visible Bengali characters (grapheme clusters). Body word counts are Bengali words below the H1.

| Post | Published (as displayed) | Headline length | Kept in \`<title>\` | Body words | Primary media | Alt text |
|---|---|---|---|---|---|---|
| \`/posts/dc7b70de-ed05-4bdc-a21e-f126f24ea8d0\` | 29 Oct 2026 | 74 | 36 | 94 | Facebook embed (client-side) | — |
| \`/posts/eecc83b6-9e72-47d5-8956-2dc85318c765\` | 4 May 2015 (oldest) | 20 | 20 | 97 | Uploaded image | "Media attachment" |
| \`/posts/4904584d-83e8-4303-b6b4-da1a42145334\` | 24 Jul 2017 | 13 | 13 | 92 | Uploaded image | "Media attachment" |
| \`/posts/c0b415e5-33f1-491a-88c4-da1b4fff7e63\` | 30 Oct 2019 | 24 | 24 | 112 | Uploaded image | "Media attachment" |
| \`/posts/97b337fa-ccae-43b8-9482-4a6cce8ba1cb\` | 12 Dec 2020 | 29 | 29 | 71 | Uploaded image | "Media attachment" |
| \`/posts/b48e3665-3b7d-46ef-a062-520e1c7a97db\` | 31 Dec 2021 | 55 | 26 | 47 | Facebook embed | — |
| \`/posts/abdc6395-071c-4566-91ae-7c12738c35d7\` | 31 Dec 2022 | 51 | 32 | 43 | Facebook embed | — |
| \`/posts/cb16a5a9-45b8-41e3-b2cb-ef854a18de65\` | 25 Dec 2023 | 63 | 30 | 105 | Facebook embed | — |
| \`/posts/23f0de8e-1bbb-4782-8189-08cc59d3bd65\` | 25 Dec 2024 | 63 | 30 | 37 | Facebook embed | — |
| \`/posts/d51aa49f-415e-4d64-a869-2ac72b8101c8\` | 22 Dec 2025 | 106 | 33 | 75 | Facebook embed | — |

All ten posts have exactly one H1 (the full headline), a self-referencing canonical, the sitewide description, homepage Open Graph and no internal link to any other post. The full 302-post inventory (ID, date, title, excerpt) is in [evidence/post-inventory-2026-12-18.json](evidence/post-inventory-2026-12-18.json).

---

## Findings

| ID | Finding | Severity | Status |
|---|---|---|---|
| [OP-01](#op-01) | Every post and archive page uses the sitewide English meta description | Medium | Confirmed |
| [OP-02](#op-02) | Post titles cut to about 31 visible Bengali characters in \`<title>\` | Medium | Confirmed |
| [OP-03](#op-03) | Homepage title is the brand only | Medium | Confirmed |
| [OP-04](#op-04) | Homepage H1 is "About Dipak", and the hero is rendered twice | Medium | Confirmed |
| [OP-05](#op-05) | Every post link's anchor text is "Read More"; card titles aren't links | Medium | Confirmed |
| [OP-06](#op-06) | Post pages are internal-linking dead ends; no breadcrumb | Medium | Confirmed |
| [OP-07](#op-07) | Post image alt text is generic or empty | Medium | Confirmed |
| [OP-08](#op-08) | Posts whose media is a Facebook embed have no image in their HTML | Medium | Confirmed |
| [OP-09](#op-09) | The "About" navigation link points at a missing anchor | Low | Confirmed |
| [OP-10](#op-10) | The 404 title repeats the brand under public routes | Low | Confirmed |

<a id="op-01"></a>
### OP-01 — Every post and archive page uses the sitewide English meta description

- **Affected:** 302 posts, 26 archive pages · \`app/(site)/posts/[id]/page.tsx:49-52\`, \`app/(site)/notable-works/page.tsx:18-21\` (neither sets \`description\`), inherited from \`app/(site)/layout.tsx:99,107\`
- **Evidence (Live):** 10 of 10 sampled posts and every archive page carry \`<meta name="description" content="Dipak Chatterjee and his works as a Public Figure in Chanchal, Malda.">\`. The text is English on Bengali pages.
- **Severity:** Medium · Confirmed
- **Explanation and impact:** the meta description is not a ranking factor, but it is the default snippet. When a description is generic or doesn't match the page, Google usually writes its own snippet, which is likely here since the description is English and the page Bengali. The site gets no per-page control over how 300+ pages are summarised in results or in non-Facebook link previews.
- **Recommended correction:**
  - **Posts:** derive the description from the post's own body. Strip Markdown, take about 150–160 characters, and cut on a word boundary with \`Intl.Segmenter("bn", { granularity: "word" })\`, so Bengali conjuncts are never split. This uses existing content only.
  - **Archive pages:** a short page-specific line.
  - **Phases:** use \`summary\`.
  - The same helper fixes the card excerpts in [CONTENT CA-05](CONTENT-AUDIT.md#ca-05).
- **Verification:** view source on three posts; after recrawl, spot-check snippets in Search Console → Performance → Pages.

<a id="op-02"></a>
### OP-02 — Post titles cut to about 31 visible Bengali characters in \`<title>\`

- **Affected:** 289 of 302 posts · \`lib/truncate-title.ts:8-21\` (limit 50) applied in \`app/(site)/posts/[id]/page.tsx:50\`
- **Evidence:**
  - **Live:** \`<title>মিহি নাইলন জালে আটকে পাখি মৃত্যুর ঘটনায় বন দপ্তর... - Janatar Dipak</title>\` for a 74-character headline (the H1 shows it in full).
  - **Source:** the limit counts UTF-16 code units, so each Bengali vowel sign and conjunct component uses one unit.
  - **Archive inventory:** headlines have a median of 109 code units and 16 words, and 289 of 302 exceed 50. The kept part has a median of 31 visible characters (range 13–39).
- **Severity:** Medium · Confirmed
- **Explanation and impact:** Google already shortens displayed titles by pixel width, so cutting in code removes words from the title element without improving display. On average about half the headline never reaches the title. Google may substitute the H1 in results, which is unpredictable.
- **Recommended correction:**
  - Use the full headline in \`<title>\`.
  - If a cap is wanted, cap at about 70 visible characters with \`Intl.Segmenter\` on a word boundary and a single "…" character.
  - Keep or shorten the " - Janatar Dipak" suffix (owner preference).
  - The \`<title>\` is also the browser-tab text, so one length decision covers both.
- **Verification:** view source on posts with long headlines.

<a id="op-03"></a>
### OP-03 — The homepage title is the brand only

- **Affected:** https://janatardipak.com/ · \`site_settings.site_title\` (Admin → Settings → Search snippet); title template at \`app/(site)/layout.tsx:103-106\`
- **Evidence (Live):**
  - \`<title>Janatar Dipak</title>\` (13 characters).
  - The richer root default, "Dipak Chatterjee — Social Worker, Educationist & Public Life" (\`app/layout.tsx:34\`), is always overridden.
  - The person's name appears in neither script.
- **Severity:** Medium · Confirmed
- **Explanation and impact:** the homepage is the primary page for the person. Searches for his name, in English or Bengali, meet a title that doesn't contain it. The title element is among the strongest on-page relevance signals.
- **Recommended correction:**
  - **Content (admin, no code):** a title built only from facts the site already states. For example: "Dipak Chatterjee (দীপক চট্টোপাধ্যায়) | Janatar Dipak — Chanchal, Malda". The English name is in the header and footer, the Bengali name in 71 posts, and Chanchal and Malda in the footer and description.
  - **Code:** \`site_title\` also feeds the \`%s - {site_title}\` suffix on every page. Give the homepage its own \`title.absolute\`, or add a separate short brand setting for the suffix, so a fuller homepage title doesn't lengthen every other title.
- **Verification:** view source.

<a id="op-04"></a>
### OP-04 — The homepage H1 is "About Dipak", and the hero is rendered twice

- **Affected:** https://janatardipak.com/ · \`app/(site)/page.tsx:145-186\` (mobile hero H1 at \`:160\`), \`components/DesktopHero.tsx:46\`; organisation logos \`components/OrganizationLogos.tsx:121-135\`
- **Evidence (Live):**
  - The HTML contains two \`<h1>About Dipak</h1>\`: one inside \`md:hidden\`, one inside \`hidden md:block\`.
  - The bio paragraph and the portrait \`<img>\` are duplicated the same way.
  - Every organisation logo is rendered twice (a mobile list and a desktop grid).
  - In the lab, one H1 is visible at a time.
- **Severity:** Medium · Confirmed
- **Explanation and impact:** Google tolerates more than one H1. The bigger issue is the wording: the visible H1 is a generic "About Dipak" with no full name. The duplicated blocks add repeated text and image elements to the HTML. No accessibility failure: \`display:none\` hides the copies from assistive technology.
- **Recommended correction:**
  - **Content (admin):** a hero headline that names the person. The owner chooses the wording.
  - **Code:** one responsive hero DOM using CSS grid or ordering, so a single H1, a single bio and a single portrait exist. Do the same for the organisation logos.
- **Verification:** \`document.querySelectorAll("h1").length === 1\`.

<a id="op-05"></a>
### OP-05 — Every post link's anchor text is "Read More"; card titles aren't links

- **Affected:** homepage feed (6 links), every archive page (12 links each) · \`components/posts/PostsFeed.tsx:44-57\`, \`components/posts/NotableWorksArchive.tsx:38-47\`
- **Evidence (Live):** each card has the headline as plain \`<h3>\` text and a separate link reading "Read More →". Across the archive, all 302 internal links to posts share that same anchor text.
- **Severity:** Medium · Confirmed
- **Explanation and impact:** anchor text is one of the ways Google understands a target page, and none of the 302 posts receives descriptive internal anchor text. A screen-reader links list shows 12 identical "Read More" entries per page (WCAG 2.4.4 relies on the surrounding context).
- **Recommended correction:** make the \`<h3>\` headline the link to the post. Keep "Read More" as a visual affordance: either inside the same link, or \`aria-hidden\` with the card itself clickable.
- **Verification:** the link text in view source equals the headline.

<a id="op-06"></a>
### OP-06 — Post pages are internal-linking dead ends; no breadcrumb

- **Affected:** all 302 posts · \`app/(site)/posts/[id]/page.tsx:138-144\`
- **Evidence (Live):**
  - Internal links on a post are \`/\`, \`/#about\`, \`/#public-life\`, \`/#works\`, \`/#contact\`, \`/complaints\`, \`/privacy\`.
  - There is no link to \`/notable-works\` and none to any other post.
  - The only contextual link is "Back to Home".
- **Severity:** Medium · Confirmed
- **Explanation and impact:** crawl paths and link equity stop at each post, so older posts can be reached only through pagination ([CONTENT CA-01](CONTENT-AUDIT.md#ca-01)). Visitors arriving from Facebook land on a post with no path into the rest of the archive.
- **Recommended correction:**
  1. A visible breadcrumb, Home › Notable Works › {headline}, with \`BreadcrumbList\` ([TS-06](TECHNICAL-SEO.md#ts-06)).
  2. "Newer post" and "Older post" links, using the same ordering as the archive.
  3. A short "More from {month year}" list built from publication dates. Topics would need classification that doesn't exist yet ([CA-08](CONTENT-AUDIT.md#ca-08)).
- **Verification:** a crawler shows every post reachable at a depth of 4 or less once paired with [CA-01](CONTENT-AUDIT.md#ca-01).

<a id="op-07"></a>
### OP-07 — Post image alt text is generic or empty

- **Affected:** all post card images (homepage, archive) and single post images · \`components/MediaPlayer.tsx:81\` (default \`"Media attachment"\`), \`components/posts/PostImageCarousel.tsx:57\` (\`alt=""\`)
- **Evidence (Live):**
  - 6 of 6 homepage card images, every archive card image and 4 of 4 sampled post images use \`alt="Media attachment"\`.
  - Multi-image posts use \`alt=""\`.
  - Good examples elsewhere: the "Notable People" gallery uses people's names; organisation logos use organisation names; the hero uses "Portrait of Dipak Chatterjee". The header avatar's empty alt is correct, since the name sits beside it.
- **Severity:** Medium · Confirmed
- **Explanation and impact:** informative images contribute nothing to image search or to Google's understanding of the page. This also fails WCAG 1.1.1.
- **Recommended correction:**
  - Pass the post headline, or the media caption when one exists, as alt text for card and post images.
  - In carousels, use "{headline} — photo n of m".
  - Optionally add an alt or caption field per \`post_media\` item in the admin later.
- **Verification:** no \`alt="Media attachment"\` remains in the HTML.

<a id="op-08"></a>
### OP-08 — Posts whose media is a Facebook embed have no image in their HTML

- **Affected:** 6 of 10 sampled posts (all sampled posts from 2021 onwards); the share across all 302 is unknown · \`app/(site)/posts/[id]/page.tsx:110-133, 179-183\`
- **Evidence (Live):**
  - These posts render their primary media only through the client-side XFBML SDK (\`div.fb-post\` / \`div.fb-video\` plus \`connect.facebook.net\`).
  - The post's thumbnail, which appears on its archive card, is not rendered on the post page.
  - \`og:image\` falls back to the homepage hero ([TS-03](TECHNICAL-SEO.md#ts-03)).
- **Severity:** Medium · Confirmed
- **Explanation and impact:** these pages offer no crawlable image for Google Images or for \`BlogPosting.image\`, and link previews show the portrait instead of the post's image.
- **Recommended correction:** render \`thumbnail_url\` on the post page with descriptive alt text. It can act as the embed's placeholder or sit above it. Use it as \`og:image\` and as the \`BlogPosting\` image.
- **Verification:** each sampled post has at least one \`<img>\` with meaningful alt text, and \`og:image\` matches it.

<a id="op-09"></a>
### OP-09 — The "About" navigation link points at a missing anchor

- **Evidence (Live):** the header nav and footer Quick Links both link "About" to \`/#about\`. The homepage contains no \`id="about"\`: the IDs present are \`main\`, \`public-life\`, \`works\` and \`contact\`. \`id="about"\` renders only when an "About"-type feature is published (\`components/features/FeatureSection.tsx:52\`).
- **Severity:** Low · Confirmed
- **Recommended correction:** publish an About section with owner-supplied content ([CA-06](CONTENT-AUDIT.md#ca-06)), or point the link at \`#main\` in Settings → Navigation.

<a id="op-10"></a>
### OP-10 — The 404 title repeats the brand under public routes

- **Evidence (Live):** \`/posts/{unknown}\` shows the title "Page not found — Dipak Chatterjee - Janatar Dipak": the \`(site)\` template wraps the title from \`app/not-found.tsx:22-24\`.
- **Severity:** Low · Confirmed (cosmetic; the page is correctly 404 with \`noindex\`)
- **Recommended correction:** use \`title: { absolute: "Page not found — Janatar Dipak" }\`.

---

## Bengali-language on-page checks

| Check | Result |
|---|---|
| Unicode and encoding | ✔ \`<meta charset="utf-8">\`. Bengali text is intact in the H1s, titles, excerpts and JSON-LD (validated as JSON) across 26 archive pages and 10 posts. No mojibake. |
| Rendering | ✔ Bengali renders correctly with system fonts ([evidence/post-page-mobile.png](evidence/post-page-mobile.png)). The web fonts are Latin-only, which costs nothing for Bengali text. |
| Title quality | Headlines are descriptive and news-style, but long (median 16 words), and the code cuts them ([OP-02](#op-02)). |
| Description quality | An English sitewide description on Bengali pages ([OP-01](#op-01)). |
| Language declaration | \`lang="en"\` everywhere; Bengali content unmarked ([TS-04](TECHNICAL-SEO.md#ts-04)). |
| Mixed-language metadata | A Bengali headline with the English brand suffix is acceptable. The English description and English Open Graph title on Bengali posts are not ([OP-01](#op-01), [TS-03](TECHNICAL-SEO.md#ts-03)). |
| URL slugs and encoding | Post URLs are UUIDs: no Bengali in URLs, so no percent-encoding problems, but no readable words either. Changing URL schemes is optional and long-term ([REMEDIATION-ROADMAP.md](REMEDIATION-ROADMAP.md)). |
| Transliteration consistency | The English interface uses "Dipak Chatterjee"; Bengali posts use "দীপক চট্টোপাধ্যায়" (the formal Bengali surname, of which "Chatterjee" is the anglicised form). Both are used consistently. Neither is linked to the other in metadata or structured data ([CA-02](CONTENT-AUDIT.md#ca-02)). The brand "Janatar Dipak" / "জনতার দীপক" is consistent. |
| Dates | English month names and the server's UTC clock on Bengali posts ([CA-03](CONTENT-AUDIT.md#ca-03)). |
`,
  "content-audit": `# Content Audit — JanatarDipak.com

**Audit date:** 18 December 2026 · Evidence labels and severity scale: see [TECHNICAL-SEO.md](TECHNICAL-SEO.md#how-to-read-this-report).

**Integrity rule followed:** this audit invents no biographical facts, positions, achievements, affiliations, dates or statistics about Dipak Chatterjee. Every content suggestion below either reuses text the site already publishes or is marked as something **the owner must supply**. No database records were read directly or modified.

**Method:**

- Walked the public archive (\`/notable-works?page=1…26\`) to inventory every published post (ID, displayed date, headline, 140-character excerpt).
- Fetched 10 representative posts in full.
- Reviewed the homepage sections and the public pages.

Inventory file: [evidence/post-inventory-2026-12-18.json](evidence/post-inventory-2026-12-18.json).

---

## D.1 Content inventory

| Metric | Value |
|---|---|
| Published posts | **302** (the 22 Oct 2026 dossier recorded 257, so 45 more have been published since) |
| Date range | 4 May 2015 → 29 Oct 2026 |
| Posts by year | 2015: 1 · 2016: 0 · 2017: 1 · 2018: 0 · 2019: 5 · 2020: 24 · 2021: 54 · 2022: 26 · 2023: 41 · 2024: 37 · 2025: 64 · 2026: 49 |
| Headline language | Bengali, 302 of 302 |
| Headline length | Median 109 UTF-16 units / 16 words (range 4–30 words) |
| Duplicate headlines | 0 |
| Untitled posts | 0 |
| Posts with a card image | 302 of 302 |
| Body length (sample of 10) | 37–112 Bengali words |
| Sampled posts whose primary media is a Facebook embed | 6 of 10 (all six sampled from 2021–2026) |
| Mentions in headline/excerpt: চাঁচল (Chanchal) | 205 of 302 |
| Mentions: মালদা/মালদহ (Malda) | 89 of 302 |
| Mentions: দীপক চট্টোপাধ্যায় (the Bengali name) | 71 of 302 |
| Mentions: জনতার দীপক (the site's brand) | 0 of 302 |
| Published phases | 0 |
| Unpublished (draft) posts | Unknown: needs a signed-in admin (correctly excluded from public pages) |

**Discrepancy to confirm with the owner:** the brief describes posts "dating back to 2016". The archive actually starts on **4 May 2015** (one post), has none in 2016 or 2018, and only one in 2017. These dates may be correct. If they came from an import, the owner should check them against the original Facebook posts. The audit did not change them.

**Homepage content (live):**

- A hero, whose headline is "About Dipak", with a biography paragraph clamped to five lines behind "Read More" (the full text is in the HTML).
- "Organizations Worked With" (five logos).
- A "Notable People" gallery (five named people).
- The six newest posts.
- The footer office address.
- There is no separate About section.

---

## Findings

| ID | Finding | Severity | Status |
|---|---|---|---|
| [CA-01](#ca-01) | The historical archive is reachable only through a 26-page chain | High | Confirmed |
| [CA-02](#ca-02) | The Bengali name is absent from site-level signals | Medium | Confirmed |
| [CA-03](#ca-03) | Publication dates: UTC clock, English format, no machine-readable dates | Medium | Confirmed (effect on 119 posts depends on stored data) |
| [CA-04](#ca-04) | Short and embed-dependent posts carry a thin-content risk | Medium | Potential |
| [CA-06](#ca-06) | No dedicated profile or About page | Medium | Confirmed |
| [CA-05](#ca-05) | Card excerpts cut through Bengali conjuncts; some repeat the headline | Low | Confirmed |
| [CA-07](#ca-07) | Interface language differs from content language | Low | Observation (owner decision) |
| [CA-08](#ca-08) | No topical or place-based grouping | Low | Opportunity |

<a id="ca-01"></a>
### CA-01 — The historical archive is reachable only through a 26-page chain

- **Affected:** the 290 posts beyond the homepage's six; above all the 2015–2021 posts.
- **Evidence (Live):** the homepage links the 6 newest posts. \`/notable-works\` lists 12 per page, newest (and pinned) first. Each year sits on these pages:

  | Year | Archive pages |
  |---|---|
  | 2026 | 1–5 |
  | 2025 | 5–10 |
  | 2024 | 10–13 |
  | 2023 | 13–16 |
  | 2022 | 16–19 |
  | 2021 | 19–23 |
  | 2020 | 23–25 |
  | 2019 | 25 |
  | 2017, 2015 | 26 |

  - The 2015 post is at least **27 clicks** from the homepage: home → archive page 1 → 25 "View More" hops → post.
  - There are no year, month or topic entry points, and no public search.
  - Pages 2–26 canonicalise to page 1 ([TS-02](TECHNICAL-SEO.md#ts-02)), and no post is in the sitemap ([TS-01](TECHNICAL-SEO.md#ts-01)). Posts don't link to each other ([OP-06](ON-PAGE-SEO.md#op-06)).
- **Severity:** High · Confirmed
- **Explanation and impact:** pages buried deep, with weak signals, are crawled less often and receive little internal link equity. Visitors almost never page 20 or more times. The 2019–2021 posts are effectively hidden from both people and crawlers.
- **Recommended correction (in order):**
  1. Fix the sitemap ([TS-01](TECHNICAL-SEO.md#ts-01)) and the pagination canonicals ([TS-02](TECHNICAL-SEO.md#ts-02)).
  2. Add **year archive pages**, for example \`/notable-works/2021\`, each listing all posts of that year. The largest year has 64 posts, so one page per year is enough. Link them from \`/notable-works\` with counts ("2021 · 54 posts"). Every post is then within three clicks of the archive hub.
  3. Add newer/older links on posts ([OP-06](ON-PAGE-SEO.md#op-06)).

  This needs no new content: it reorganises existing \`published_at\` data.
- **Verification:** crawl the site with a desktop crawler (for example Screaming Frog) and confirm the maximum crawl depth to any post is 4 or less.

<a id="ca-02"></a>
### CA-02 — The Bengali name is absent from site-level signals

- **Evidence (Live):**
  - The posts refer to him as **দীপক চট্টোপাধ্যায়** (71 of 302 headlines and excerpts).
  - Yet the homepage title, description, H1, header and footer, and the JSON-LD \`Person\` use only "Dipak Chatterjee". The live homepage HTML contains "দীপক চট্টোপাধ্যায়" only twice, inside post-card text.
  - "জনতার দীপক", the site's Bengali brand, appears in no post. It exists only in the \`keywords\` meta tag and JSON-LD \`alternateName\` ([TS-05](TECHNICAL-SEO.md#ts-05)).
- **Severity:** Medium · Confirmed
- **Explanation and impact:** many of the site's readers search in Bengali. Nothing site-level connects the Bengali name, the English name and the brand to one entity, so name searches in Bengali depend on individual posts happening to match.
- **Recommended correction (uses only names the site already publishes):**
  - Add \`alternateName: ["দীপক চট্টোপাধ্যায়"]\` to the \`Person\` JSON-LD ([TS-05](TECHNICAL-SEO.md#ts-05)).
  - Include the Bengali name in the homepage title ([OP-03](ON-PAGE-SEO.md#op-03)).
  - Owner decision: show the Bengali name visibly near the English one, for example in the header subtitle or the hero.
- **Verification:** view source; Search Console → Performance → Queries for Bengali name searches (needs GSC access).

<a id="ca-03"></a>
### CA-03 — Publication dates: UTC clock, English format, no machine-readable dates

- **Affected:** all 302 posts and every card · \`lib/post-date.ts:8-15\`
- **Evidence:**
  - **Source:** \`formatPostDate\` calls \`toLocaleString("en-US", …)\` with no \`timeZone\`, so it formats in the server's timezone. Render runs in UTC; this is recorded in the 22 Oct 2026 dossier and the comment at \`lib/post-cards.ts:7-9\`.
  - **Live:** every one of the 302 cards shows a time, for example "October 29, 2026 at 12:58 AM".
  - **119 of 302 posts (39%)** show a time of 6:30 PM or later. In India Standard Time (UTC+5:30), those instants fall on the **next calendar day**.
  - There is no \`<time datetime>\` element, no visible or structured "updated" date, and no \`datePublished\` in structured data ([TS-06](TECHNICAL-SEO.md#ts-06)).
- **Severity:** Medium
- **Status:** Confirmed for the formatting. The 119-post date shift assumes \`published_at\` stores the true instant, as the admin editor intends. Verify by comparing three late-evening posts with their Facebook originals.
- **Explanation and impact:**
  - Google reads a page's date from visible dates and structured data. A visible date a day early, with no structured date to correct it, risks inconsistent dates in results.
  - Bengali readers see English month names.
- **Recommended correction:**
  - Format with \`timeZone: "Asia/Kolkata"\`. Cards and posts are both server-rendered, so hydration stays consistent.
  - Wrap dates in \`<time dateTime={published_at}>\`.
  - Emit \`datePublished\` and \`dateModified\` ([TS-06](TECHNICAL-SEO.md#ts-06)).
  - Owner decision: an English (\`en-IN\`) or Bengali (\`bn-IN\`, with Bengali month names and numerals) date format.
- **Verification:** a post published at 23:30 IST shows that date; the structured-data test shows matching dates.

<a id="ca-04"></a>
### CA-04 — Short and embed-dependent posts carry a thin-content risk

- **Evidence (Live, a sample of 10 of 302):**
  - Post bodies run 37–112 Bengali words.
  - Six of the ten rely on a Facebook video or post for their substance. Google sees that embed as a cross-origin frame loaded by JavaScript, not as page content.
  - Two of those six have 43 and 37 words of text.
- **Severity:** Medium · Potential. The sample is small, and indexing status needs Search Console.
- **Explanation and impact:** pages with little unique text are often crawled but not indexed ("Crawled – currently not indexed"). Short, factual local statements are legitimate content; the risk is concentrated in posts whose text is only a caption for a video.
- **Recommended correction:**
  1. Check Search Console → Pages first, for \`/posts/\` URLs under "Crawled – currently not indexed" or "Discovered – currently not indexed".
  2. For important video posts, the **owner or office** adds a short factual summary: what was said, where, and when. This must not be machine-generated or inferred.
  3. Render the post thumbnail on the page ([OP-08](ON-PAGE-SEO.md#op-08)).
- **Verification:** the indexed share of \`/posts/\` URLs in Search Console, before and after.

<a id="ca-05"></a>
### CA-05 — Card excerpts cut through Bengali conjuncts; some repeat the headline

- **Evidence:**
  - **Source:** \`excerpt()\` slices 140 UTF-16 code units (\`lib/post-cards.ts:41-44\`, duplicated in \`components/posts/PostsFeed.tsx:15-20\`).
  - **Live:** **18 of 302** excerpts end in a dangling hasanta (্), leaving a broken conjunct. Example: "…দীপক চট্টোপাধ্…".
  - **36 of 302** excerpts begin with the headline's own words: the body repeats the title.
- **Severity:** Low · Confirmed
- **Recommended correction:** use the same grapheme- and word-safe truncation helper as [OP-01](ON-PAGE-SEO.md#op-01), and remove the duplicate implementation in \`PostsFeed.tsx\`. Optionally skip a leading sentence that repeats the headline.

<a id="ca-06"></a>
### CA-06 — No dedicated profile or About page

- **Evidence (Live):**
  - The biography exists only as the homepage hero paragraph. It mentions an M.Sc. in Microbiology, over 20 years in education and school administration, and Chanchal / North Malda.
  - The "About" navigation target is missing ([OP-09](ON-PAGE-SEO.md#op-09)).
  - There is no page covering his public work, organisations or history in depth, though the homepage has the organisation logos and the "Notable People" gallery.
- **Severity:** Medium · Confirmed
- **Explanation and impact:** for a personal portfolio, a single clamped paragraph is thin support for name queries and for Google's understanding of the entity.
- **Recommended correction:**
  - Create an About or profile page (or publish an About feature). All text must be written or approved by the owner.
  - Mark it up as \`ProfilePage\` ([TS-06](TECHNICAL-SEO.md#ts-06)) and link it from the navigation.
  - Existing verified material it can reuse: the hero biography, the organisations list (designations and names), the phases feature (currently unused), and links to key posts.

<a id="ca-07"></a>
### CA-07 — Interface language differs from content language (observation)

- **Evidence (Live):** the navigation, buttons, complaint form, privacy notice, archive headings and dates are in English. All posts are in Bengali. The 27 Sep 2026 dossier records an open question to the owner about a Bengali version of the privacy and complaint text.
- **Severity:** Low · Owner decision. **No translation is recommended by this audit.**
- **If Bengali versions are added:** give each its own URL, and use \`hreflang\` only between true translations. Mark the language of each block correctly ([TS-04](TECHNICAL-SEO.md#ts-04)).

<a id="ca-08"></a>
### CA-08 — No topical or place-based grouping (opportunity)

- **Evidence:** the posts are strongly local (Chanchal in 205 of 302 headlines and excerpts), and they cover recurring kinds of event (protests, commemorations, civic problems), visible in the headlines. The \`posts\` table has no category or tag column.
- **Severity:** Low · Long-term opportunity
- **Recommended correction:** if the owner wants topic hubs, add a tag field, classify posts editorially (manually, not automatically), and build tag pages plus "related posts" from them. Until then, year archives ([CA-01](#ca-01)) give most of the crawl benefit with no editorial work.

---

## D.2 Duplicate and near-duplicate content

- **Exact duplicates:** none among the 302 headlines.
- **Near-duplicates:** not assessable from excerpts alone (no database access). 36 bodies open with their own headline ([CA-05](#ca-05)), which is harmless.
- **Site-level duplication:**
  - the hero is rendered twice ([OP-04](ON-PAGE-SEO.md#op-04));
  - \`/notable-works\` repeats the homepage feed's heading;
  - the identical description on 300+ pages ([OP-01](ON-PAGE-SEO.md#op-01));
  - Render's duplicate host ([TS-07](TECHNICAL-SEO.md#ts-07)).

## D.3 Internal-linking opportunities (summary)

| Opportunity | Where | Reference |
|---|---|---|
| Headline as the link text on every card | Homepage feed, archive | [OP-05](ON-PAGE-SEO.md#op-05) |
| Breadcrumb + newer/older links on posts | \`/posts/[id]\` | [OP-06](ON-PAGE-SEO.md#op-06) |
| Year archive pages linked from \`/notable-works\` | Archive | [CA-01](#ca-01) |
| A working "About" target | Header and footer | [OP-09](ON-PAGE-SEO.md#op-09), [CA-06](#ca-06) |
| Phase pages linked from the homepage, once published | Homepage | \`components/phases/PhaseEntry.tsx:40-45\` already links them |

## D.4 Strengths

- Original, first-hand, local content: hundreds of dated posts about specific places and events in Chanchal and Malda. That is hard to replicate and valuable for local queries.
- Consistent naming within each script; no duplicate headlines; every post has an image on its card.
- Unpublished and deleted posts are excluded from public pages and return 404 with \`noindex\` ([TECHNICAL-SEO §4](TECHNICAL-SEO.md#4-indexing-and-crawlability-assessment-report-section-f)).
`,
  "performance": `# Performance and Accessibility — JanatarDipak.com

**Audit date:** 18 December 2026 · Evidence labels and severity scale: see [TECHNICAL-SEO.md](TECHNICAL-SEO.md#how-to-read-this-report).

This report keeps four kinds of evidence strictly apart:

1. **Measured (field) data:** real-user Core Web Vitals.
2. **Lab results:** synthetic page loads in a local browser.
3. **Source and HTTP findings:** facts read from code and response headers.
4. **Inferred risks:** reasoned, not measured.

---

## E.1 Measured (field) results

**None available.**

- No real-user Core Web Vitals (CrUX) data was obtained. The PageSpeed Insights API returned HTTP 429 (the shared keyless quota was exhausted), and there was no access to Search Console's Core Web Vitals report.
- The site deliberately runs no analytics ([privacy page](https://janatardipak.com/privacy)), so there is no first-party RUM either.
- **Nothing in this report is a measured Core Web Vitals value.** A low-traffic site may also simply lack CrUX data.

## E.2 Lab results

**Method:**

- Tool: headless Chromium 153 (the locally installed Playwright build, driven by a script; nothing was installed). Viewport 412×823 at DPR 2.625 with a mobile user agent and the HTTP cache disabled.
- Two profiles per page:
  - **Unthrottled**: the local connection, from India.
  - **Slow 4G + 4× CPU**: 150 ms RTT, 1.6 Mbps down, Lighthouse-like.
- Metrics came from the browser's own \`PerformanceObserver\` (LCP, layout shifts, long tasks) and Navigation Timing.
- **One run per cell**, so expect sizeable run-to-run variance. Raw output: [evidence/lab-vitals-2026-12-18.json](evidence/lab-vitals-2026-12-18.json).

| Page | Profile | TTFB | FCP | LCP (element) | CLS | Total blocking time* |
|---|---|---|---|---|---|---|
| \`/\` | Unthrottled | 787 ms | 2,788 ms | **3,888 ms** (hero portrait \`<img>\`) | 0 | 0 ms |
| \`/\` | Slow 4G + 4× CPU | 476 ms | 2,436 ms | **4,320 ms** (hero portrait) | 0.003 | 47 ms |
| \`/notable-works\` | Unthrottled | 317 ms | 724 ms | 2,424 ms (a card thumbnail) | **0.330** | 38 ms |
| \`/notable-works\` | Slow 4G + 4× CPU | 280 ms | 2,080 ms | **11,280 ms** (a card thumbnail) | 0.000 | 240 ms |
| \`/posts/eecc83b6…\` (image post, 2015) | Unthrottled | 1,021 ms | 1,500 ms | 1,500 ms (body text) | 0 | 0 ms |
| \`/posts/eecc83b6…\` | Slow 4G + 4× CPU | 1,143 ms | 2,240 ms | 2,240 ms (body text) | 0 | 13 ms |
| \`/posts/dc7b70de…\` (Facebook embed, 2026) | Unthrottled | 337 ms | 1,836 ms | 1,836 ms (body text) | 0 | 0 ms |
| \`/posts/dc7b70de…\` | Slow 4G + 4× CPU | 449 ms | 1,492 ms | 1,492 ms (body text) | 0 | 80 ms |

\\*Total blocking time is the sum of long-task time over 50 ms before the measurement cut-off. It is a lab stand-in only.

**INP was not measured.** It needs real interactions and field data.

**Reading the lab numbers against Google's thresholds** (good: LCP ≤ 2.5 s, CLS ≤ 0.1, INP ≤ 200 ms; these are field thresholds applied to lab values for orientation only):

- The homepage LCP is the hero image, at 3.9–4.3 s.
- The archive's LCP collapses to 11.3 s on a slow mobile connection.
- The archive showed a CLS of 0.33 in one run.
- Post pages, where LCP is text, are within range.
- Main-thread work is light (TBT ≤ 240 ms). JavaScript is about 150 KB compressed in 11–12 chunks; CSS is 12 KB.

**Page weight (HTTP \`Content-Length\` of each image; the browser's resource timing reports 0 bytes for cross-origin images):**

| Page | Images | Image bytes | Other |
|---|---|---|---|
| \`/\` | 18 unique (24 \`<img>\` elements) | **≈2.8 MB** (6 post thumbnails = 2.0 MB) | HTML 18 KB compressed (89 KB raw); JS ≈151 KB; CSS 12 KB; fonts 84 KB (2 × woff2, Latin) |
| \`/notable-works\` page 1 | 13 | **≈4.2 MB** (12 thumbnails of 295–461 KB each) | Similar |

---

## E.3 Source and HTTP findings

| ID | Finding | Severity | Status |
|---|---|---|---|
| [PF-01](#pf-01) | Card thumbnails are oversized, unresized PNG screenshots | High | Confirmed |
| [PF-02](#pf-02) | No image is lazy-loaded, so 18 image preloads compete with the LCP image | High | Confirmed |
| [PF-03](#pf-03) | Card images reserve no space, causing layout shift | Medium | Confirmed (lab CLS 0.33 once) |
| [PF-04](#pf-04) | HTML can't be cached and is served from a US-West origin | Medium | Confirmed (impact inferred) |
| [PF-05](#pf-05) | The Facebook SDK loads on embed posts and logs errors | Low | Confirmed |
| [PF-06](#pf-06) | Sections server-render at \`opacity: 0\` until JavaScript reveals them | Low | Confirmed (risk inferred) |
| — | Media served from \`r2.dev\` (see [TS-12](TECHNICAL-SEO.md#ts-12)) | — | Cross-reference |

<a id="pf-01"></a>
### PF-01 — Card thumbnails are oversized, unresized PNG screenshots

- **Affected:** the homepage feed, every archive page, \`og:image\` once [TS-03](TECHNICAL-SEO.md#ts-03) is fixed · \`components/MediaPlayer.tsx:76-86\`, \`components/posts/PostsFeed.tsx:26-37\`, \`next.config.ts:71-83\`
- **Evidence:**
  - **Live:** 189 of 302 card images are PNG (111 JPEG, 2 AVIF). Recent thumbnails are PNG screenshots of 295–461 KB each. One sampled thumbnail is **424×637 px at 461 KB**, displayed in a card about 350 CSS px wide.
  - **Source:** every image is a plain \`<img>\` (next/image is deliberately unused, so \`images.minimumCacheTTL\` has no effect). There is no \`srcset\`/\`sizes\`, no resizing at upload and no WebP/AVIF conversion.
  - The hero (1024×1024 JPEG, 98 KB) is reasonable.
- **Severity:** High · Confirmed
- **Impact:** this is the main reason the archive's lab LCP reaches 11.3 s on slow mobile, and it wastes data for mobile visitors (≈4.2 MB per archive page). It degrades LCP, which Google measures as part of page experience; it is not a ranking override.
- **Recommended correction:**
  - At upload time, produce a card-size variant (for example 640 px wide, WebP or JPEG at quality 75–80) plus a large variant. The project already depends on \`browser-image-compression\`, which the complaint uploader uses (\`components/complaints/ComplaintMediaPicker.tsx\`); the admin uploader doesn't use it yet.
  - Store both URLs and use \`srcset\`/\`sizes\` on cards.
  - Re-process the existing 189 PNG thumbnails once with a script. Keep the originals; this needs approval, since it writes to R2 and the database.
  - Don't route images through Render's next/image optimiser: the dossiers record memory pressure on that host.
- **Verification:** the archive's page 1 image weight falls below about 600 KB; lab LCP is under 2.5 s on Slow 4G.

<a id="pf-02"></a>
### PF-02 — No image is lazy-loaded, so 18 image preloads compete with the LCP image

- **Affected:** the homepage (24 \`<img>\`, 0 lazy) and the archive (13 \`<img>\`, 0 lazy)
- **Evidence:**
  - **Live:** React 19 emits \`<link rel="preload" as="image">\` for every non-lazy image in the server-rendered shell. The homepage requests **18 image preloads**: 15 in \`<head>\` (6 site-media: hero and logos; 3 "Notable People" photos; 6 post thumbnails), placed ahead of the stylesheet and scripts, plus 3 more (the avatar and two "Notable People" photos) in the \`Link:\` response header, alongside two fonts.
  - **Lab:** homepage FCP was 2.4–2.8 s, against 0.7–2.1 s for the archive. That is consistent with this contention (Inferred; not isolated experimentally).
- **Severity:** High · Confirmed
- **Recommended correction:**
  - Give every below-the-fold \`<img>\` \`loading="lazy"\` and \`decoding="async"\` (cards, logos, galleries, phase photos). React then stops preloading them.
  - Give the visible hero image \`fetchPriority="high"\`.
  - Render a single hero \`<img>\` ([OP-04](ON-PAGE-SEO.md#op-04)).
- **Verification:** view source shows one image preload (the hero); lab LCP on \`/\` improves.

<a id="pf-03"></a>
### PF-03 — Card images reserve no space, causing layout shift

- **Evidence:**
  - **Source:** card images are \`class="w-full max-h-[520px] object-contain"\`, with no \`width\`/\`height\` and no aspect-ratio box (\`components/MediaPlayer.tsx:85\`).
  - **Lab:** one unthrottled \`/notable-works\` run recorded a single shift of **0.33** on the card article and its text block, just as the thumbnails arrived. The throttled run recorded 0.0002, because the images landed after the observed window. A CLS this large is enough to fail the threshold in the field for some visitors.
- **Severity:** Medium · Confirmed (source) / lab-observed
- **Recommended correction:**
  - Wrap card media in a fixed aspect-ratio box, for example \`aspect-[4/3]\` with \`object-cover\`, or emit \`width\`/\`height\` from the stored variant's dimensions.
  - Galleries and phase photos already use aspect boxes (\`PublicLifeGallery\`, \`PhaseGallery\`, \`PhaseFullGallery\`).
- **Verification:** repeated lab runs show archive CLS below 0.1.

<a id="pf-04"></a>
### PF-04 — HTML can't be cached and is served from a US-West origin

- **Evidence:**
  - **Live:** every HTML response is \`Cache-Control: private, no-cache, no-store\` (required by the per-request CSP nonce in \`proxy.ts\`).
  - The edge serving visitors is Mumbai (\`CF-RAY …-BOM\`), but the origin is \`gcp-us-west1-1.origin.onrender.com\`, so every page view makes an India → US-West round trip.
  - Lab TTFB was 280–1,143 ms. The first homepage request of the session took 5.2 s in total (likely a cold render).
  - Data queries are cached in-process (600 s), so the database is not on the critical path for cache hits.
- **Severity:** Medium · Confirmed (configuration); impact Inferred
- **Recommended correction:** keep the CSP as it is (no weakening). Options, in order of effort:
  - **(a)** Accept; keep the data-cache hit rate high.
  - **(b)** Move the Render service to its **Singapore** region, closer to the audience. Render cannot change a service's region in place, so this means creating a new service and moving the custom domain; that is a planned migration.
  - **(c)** Long-term, evaluate a hash-based CSP for fully static pages. This is a substantial change, and only worthwhile if TTFB proves to matter in field data.
- **Verification:** compare TTFB from India before and after.

<a id="pf-05"></a>
### PF-05 — The Facebook SDK loads on embed posts and logs errors

- **Evidence (Lab):** on embed posts, \`connect.facebook.net\` and \`www.facebook.com\` load, and the console shows Meta SDK errors ("ErrorUtils caught an error: Cannot listen to an undefined element"). In 6 of 10 sampled posts this is the primary media ([OP-08](ON-PAGE-SEO.md#op-08)).
- **Severity:** Low · Confirmed. LCP on these pages is text and unaffected; the INP impact is unknown.
- **Recommended correction:** show the post thumbnail as a static placeholder and load the SDK when the embed nears the viewport. (A click-to-load gate existed and was removed on 28 Sep 2026; re-adding one is a product decision.)

<a id="pf-06"></a>
### PF-06 — Sections server-render at \`opacity: 0\` until JavaScript reveals them

- **Evidence:** \`components/RevealOnScroll.tsx:91-98\` wraps homepage sections and feed cards (7 wrappers on \`/\`) in \`opacity-0 translate-y-8\` until hydration and the IntersectionObserver fire. A 1.2 s fallback timer guarantees they appear even if the observer never fires.
- **Severity:** Low · Confirmed (risk inferred)
- **Impact:** the content is in the HTML and crawlable. Elements at zero opacity aren't LCP candidates, so the risk is a delayed LCP if a revealed block were ever the largest above-the-fold element; today the hero is the LCP and isn't wrapped.
- **Recommended correction:** none required. Keep the hero out of \`RevealOnScroll\`.

**Positives:**

- Images on R2 carry \`Cache-Control: public, max-age=31536000, immutable\`; HTML is gzip-compressed; fonts are self-hosted via \`next/font\` and preloaded.
- JavaScript cost is low.
- Post pages are fast (text LCP ≤ 2.3 s even throttled).

---

## E.4 Accessibility

| ID | Finding | Severity | Status |
|---|---|---|---|
| [AX-01](#ax-01) | Several text colours fail WCAG AA contrast | Medium | Confirmed |
| [AX-02](#ax-02) | Embed iframes have generic titles | Low | Confirmed |
| — | Bengali content declared as English ([TS-04](TECHNICAL-SEO.md#ts-04)) | — | Cross-reference |
| — | Generic or empty image alt text ([OP-07](ON-PAGE-SEO.md#op-07)) | — | Cross-reference |
| — | Repeated "Read More" link text ([OP-05](ON-PAGE-SEO.md#op-05)) | — | Cross-reference |

<a id="ax-01"></a>
### AX-01 — Several text colours fail WCAG AA contrast

- **Evidence:** contrast ratios computed from the live theme colours and \`tailwind.config.ts\`:

  | Foreground / background | Ratio | Used for |
  |---|---|---|
  | Saffron \`#C1832B\` on paper \`#FBF9F4\` | **3.05:1** | "Back to Home", "Read More", card dates |
  | Saffron on white | **3.21:1** | Archive card dates and links |
  | White on saffron | **3.21:1** | "Submit a Complaint" button (14 px semibold) |
  | \`ink-400\` \`#7B8494\` on paper | **3.58:1** | Post dates, "Showing X of Y posts" |
  | \`ink-600\` \`#4C5566\` on paper | 7.13:1 ✔ | Body text |

  WCAG 2.x AA requires 4.5:1 for normal-size text.
- **Severity:** Medium · Confirmed
- **Recommended correction:**
  - Use a darker saffron for text on light backgrounds. \`saffron-600\` \`#A76F22\` reaches only 4.04:1; a shade around \`#8A5A1A\` (5.61:1) passes.
  - Use navy text on saffron buttons (5.13:1). \`CtaButtonGroup\` chooses text colour with \`isLightColor\` (\`lib/color.ts:17-21\`, a 0.6 luma threshold). That function classifies saffron as dark and picks white (3.21:1); a WCAG contrast comparison would pick navy. The header's solid action style hard-codes \`text-white\` (\`components/site/SiteHeader.tsx:51-52\`).
  - Darken \`ink-400\` for small text.
  - The theme's primary colour is admin-configurable, so document the contrast constraint in Settings.

<a id="ax-02"></a>
### AX-02 — Embed iframes have generic titles

- **Evidence:** \`components/posts/PostEmbed.tsx:89\` sets \`title="youtube embed"\` / \`"instagram embed"\`.
- **Severity:** Low
- **Recommended correction:** use "{post headline} — video on YouTube".

**Accessibility strengths observed:**

- A skip link to \`#main\` (\`app/(site)/layout.tsx:204-209\`).
- Labelled complaint-form fields with \`aria-describedby\` and \`aria-invalid\`.
- Carousel and lightbox controls with \`aria-label\`, \`aria-current\` and \`aria-roledescription\`.
- \`prefers-reduced-motion\` respected.
- The mobile menu button exposes \`aria-expanded\` and \`aria-controls\`.
- The viewport meta is correct.
- Hidden hero duplicates use \`display:none\`, so assistive technology meets one H1.
`,
  "remediation-roadmap": `# Remediation Roadmap — JanatarDipak.com

**Audit date:** 18 December 2026 · Finding IDs refer to [TECHNICAL-SEO.md](TECHNICAL-SEO.md) (TS), [ON-PAGE-SEO.md](ON-PAGE-SEO.md) (OP), [CONTENT-AUDIT.md](CONTENT-AUDIT.md) (CA) and [PERFORMANCE.md](PERFORMANCE.md) (PF, AX).

**Ground rules for implementation:**

- **Nothing in this roadmap has been implemented.**
- Every item that changes stored data (images in R2, post records) or infrastructure (DNS, the Render region) needs the owner's explicit approval first.
- Content changes (titles, headlines, biography, summaries) must be written or approved by the owner. No facts are to be invented.
- No item weakens the CSP, the authentication or any other security control.
- This repository's \`AGENTS.md\` requires reading the bundled Next.js 16 docs before writing code. The relevant guides are in \`node_modules/next/dist/docs/01-app/03-api-reference/\`: \`04-functions/generate-metadata.md\`, \`03-file-conventions/01-metadata/sitemap.md\`, \`05-config/01-next-config-js/htmlLimitedBots.md\`, \`04-functions/not-found.md\`.

**Scales (estimates, not commitments):**

- **Complexity:** Low means under half a day of development; Medium is 1–3 days; High is more than 3 days, or a migration needing coordination.
- **Priority:** P1 immediate, P2 short-term, P3 medium-term, P4 long-term.

There are **no Critical findings**: nothing blocks indexing today. "Immediate" therefore means the High-severity items that are also cheap to fix.

---

## Immediate fixes (P1)

### R-01 — Per-page Open Graph and Twitter metadata
- **Fixes:** [TS-03](TECHNICAL-SEO.md#ts-03) (High); prepares [OP-08](ON-PAGE-SEO.md#op-08)
- **Complexity:** Low–Medium · **Dependencies:** none (R-05's description helper is useful but optional)
- **Expected benefit:** shared post links on Facebook, WhatsApp and X show the post's own headline, image and URL instead of the homepage card. Engagement accrues to the right URL.
- **Approach:**
  1. In \`app/(site)/layout.tsx\`, keep only the site-wide fields in \`openGraph\` (\`siteName\`, a default image) and drop \`url\`.
  2. In \`app/(site)/posts/[id]/page.tsx\` \`generateMetadata\`, return \`openGraph\` with \`type: "article"\`, \`url\`, \`title\`, \`description\`, \`images\` (\`thumbnail_url\` or the first image, else the hero), \`publishedTime\`, \`modifiedTime\` and \`locale: "bn_IN"\`, plus a matching \`twitter\` block.
  3. Give the other pages at least \`url\` and \`title\`.
  4. After deploying, run the ten most-shared posts through Facebook's Sharing Debugger with "Scrape Again", because Facebook caches old previews.

### R-02 — A complete sitemap with real dates
- **Fixes:** [TS-01](TECHNICAL-SEO.md#ts-01) (High); supports [CA-01](CONTENT-AUDIT.md#ca-01)
- **Complexity:** Low · **Dependencies:** none
- **Expected benefit:** all 302 posts (and any future posts and phases) become discoverable without crawling 26 archive pages, and \`lastmod\` gives a trustworthy freshness signal.
- **Approach:**
  1. Rewrite \`app/sitemap.ts\` to query published posts (\`id\`, \`updated_at\`) and published phases through the cached public client, rendered at request time with a revalidate window. It must not query at build time, because CI has no Supabase environment variables (see the comment in \`app/(site)/layout.tsx\`).
  2. Add \`/complaints\` if the owner wants it indexed.
  3. Drop \`changefreq\` and \`priority\`.
  4. Submit the sitemap in Search Console.

### R-03 — Self-canonical archive pagination; invalid pages return 404
- **Fixes:** [TS-02](TECHNICAL-SEO.md#ts-02) (High), [TS-09](TECHNICAL-SEO.md#ts-09)
- **Complexity:** Low · **Dependencies:** none
- **Expected benefit:** Google treats pages 2–26 as distinct pages and follows their links to older posts, and out-of-range pages stop being soft 404s.
- **Approach:**
  1. Replace the static \`metadata\` in \`app/(site)/notable-works/page.tsx\` with \`generateMetadata({ searchParams })\`. Page N > 1 gets \`canonical: /notable-works?page=N\` and the title "Notable Works — Page N".
  2. Call \`notFound()\` past the last page.
  3. Redirect \`?page=1\`, \`0\` and non-numeric values to \`/notable-works\`.
  4. Record that this deliberately reverses the 17 Sep 2026 pagination decision, and why.

### R-04 — Lazy-load below-the-fold images; prioritise the hero
- **Fixes:** [PF-02](PERFORMANCE.md#pf-02) (High)
- **Complexity:** Low · **Dependencies:** none
- **Expected benefit:** the hero image stops competing with 17 other preloads, so homepage LCP should improve. Mobile data use on first view also drops.
- **Approach:**
  1. Add \`loading="lazy"\` and \`decoding="async"\` to \`MediaPlayer\`, \`OrganizationLogos\`, the gallery and phase images, and the card images.
  2. Add \`fetchPriority="high"\` to the visible hero \`<img>\`.
  3. Re-run the lab script and confirm only the hero is preloaded.

---

## Short-term improvements (P2)

### R-05 — A Bengali-safe text helper, used for descriptions and excerpts
- **Fixes:** [OP-01](ON-PAGE-SEO.md#op-01), [CA-05](CONTENT-AUDIT.md#ca-05)
- **Complexity:** Low · **Dependencies:** none
- **Expected benefit:** 300+ pages get their own Bengali description drawn from their own text, and card excerpts no longer break conjuncts.
- **Approach:**
  1. Write one helper: strip Markdown, then truncate on word boundaries with \`Intl.Segmenter("bn", { granularity: "word" })\`, ending with "…".
  2. Use it for the post \`description\` (about 155 characters), the archive cards and \`PostsFeed\`. Remove the duplicate \`excerpt()\` from \`PostsFeed\`.

### R-06 — Title handling, and the homepage title and headline
- **Fixes:** [OP-02](ON-PAGE-SEO.md#op-02), [OP-03](ON-PAGE-SEO.md#op-03), content part of [OP-04](ON-PAGE-SEO.md#op-04)
- **Complexity:** Low · **Dependencies:** owner wording for the homepage title and hero headline
- **Expected benefit:** post titles keep their full headline, and the homepage title contains the person's name in both scripts.
- **Approach:**
  - **Code:**
    - Remove the 50-unit cut, or cap at about 70 visible characters using the R-05 helper.
    - Give the homepage \`title.absolute\`, or add a short brand-suffix setting, so the homepage title isn't also the suffix on every other page.
  - **Admin:**
    - The owner sets the homepage title, for example "Dipak Chatterjee (দীপক চট্টোপাধ্যায়) | Janatar Dipak — Chanchal, Malda".
    - The owner sets a hero headline that names him.

### R-07 — Structured-data rework
- **Fixes:** [TS-05](TECHNICAL-SEO.md#ts-05), [TS-06](TECHNICAL-SEO.md#ts-06), [CA-02](CONTENT-AUDIT.md#ca-02)
- **Complexity:** Medium · **Dependencies:**
  - R-08, because \`BreadcrumbList\` must match a visible breadcrumb.
  - The owner confirms post authorship and the \`Person\` description.
- **Expected benefit:** a clean, accurate entity graph that links the English name, the Bengali name and the brand. Article dates and images for 302 posts. Eligibility for breadcrumb display.
- **Approach:**
  - **Clean the layout graph:**
    - \`WebSite\`, with \`alternateName\` "জনতার দীপক" and \`inLanguage\` set.
    - \`Person\`, with \`alternateName\` "দীপক চট্টোপাধ্যায়", \`image\`, \`sameAs\` (the Facebook profile) and an approved \`description\`.
    - Stop emitting \`search_tags\` into \`alternateName\` and \`keywords\`, and remove \`<meta name="keywords">\`.
  - **Per post:** a \`BlogPosting\` with \`headline\`, \`datePublished\`, \`dateModified\`, \`image\`, \`inLanguage: "bn"\`, \`mainEntityOfPage\`, \`publisher\`/\`about\` pointing to \`#person\`, and \`author\` once confirmed.
  - **Homepage:** \`ProfilePage\`.
  - **Check:** validate with the Rich Results Test.

### R-08 — Post-page navigation: breadcrumb and newer/older links
- **Fixes:** [OP-06](ON-PAGE-SEO.md#op-06); supports [CA-01](CONTENT-AUDIT.md#ca-01)
- **Complexity:** Medium · **Dependencies:** none
- **Expected benefit:** every post links onward into the archive. Crawl depth falls, and visitors arriving from Facebook can keep reading.
- **Approach:**
  1. A visible breadcrumb: Home › Notable Works › headline.
  2. Newer and older post links, with cached queries ordered exactly like the archive (pinned flag, \`published_at\`, \`created_at\`, \`id\`).
  3. Optionally, a "More from {month year}" list.

### R-09 — Language markup
- **Fixes:** [TS-04](TECHNICAL-SEO.md#ts-04)
- **Complexity:** Low · **Dependencies:** an owner decision on whether the site is English-chrome with Bengali content, or Bengali-first
- **Expected benefit:** correct screen-reader pronunciation and browser behaviour; accurate signals for Bing.
- **Approach:** add \`lang="bn"\` to the post \`<article>\`, card headlines and excerpts, and any other Bengali blocks; add \`og:locale\` \`bn_IN\` on posts. Don't add \`hreflang\`.

### R-10 — Image alt text and linked card headlines
- **Fixes:** [OP-07](ON-PAGE-SEO.md#op-07), [OP-05](ON-PAGE-SEO.md#op-05)
- **Complexity:** Low · **Dependencies:** none
- **Expected benefit:** descriptive anchor text on 302 internal links; informative alt text on every post image (image search and WCAG 1.1.1).
- **Approach:**
  - Pass \`alt={post.title}\` (or the caption) to \`MediaPlayer\` and \`PostImageCarousel\`.
  - Wrap card \`<h3>\` headlines in the post link, and keep "Read More" as a visual affordance only.

### R-11 — One hero and one organisation list in the DOM
- **Fixes:** code part of [OP-04](ON-PAGE-SEO.md#op-04); helps [PF-02](PERFORMANCE.md#pf-02)
- **Complexity:** Low–Medium · **Dependencies:** none (pairs with R-06's headline)
- **Expected benefit:** a single H1, no duplicated bio or portrait, and fewer image elements.
- **Approach:** merge the mobile and desktop hero into one responsive structure (CSS grid ordering; the headline overlay can be done with CSS), keeping \`DesktopHero\`'s Read More state. Do the same for \`OrganizationLogos\`.

### R-12 — URL hygiene and private-route signals
- **Fixes:** [TS-07](TECHNICAL-SEO.md#ts-07), [TS-08](TECHNICAL-SEO.md#ts-08), [TS-11](TECHNICAL-SEO.md#ts-11), [TS-13](TECHNICAL-SEO.md#ts-13), [OP-09](ON-PAGE-SEO.md#op-09), [OP-10](ON-PAGE-SEO.md#op-10)
- **Complexity:** Low · **Dependencies:** confirm which hostname UptimeRobot pings (for the host redirect)
- **Expected benefit:** no duplicate hosts or case variants, defence-in-depth \`noindex\` for private routes, and a guard against a future regression in metadata placement.
- **Approach:**
  1. In \`proxy.ts\`, 301 non-canonical hosts (exempting \`/api/ping\` if needed).
  2. Build the post canonical from \`post.id\`; redirect uppercase IDs to lowercase; validate the UUID before querying.
  3. Add \`robots: { index: false }\` to the admin layouts and an \`X-Robots-Tag: noindex\` header for \`/admin\`, \`/dashboard\` and \`/api\`; add \`Disallow: /api/\` and \`Disallow: /dashboard/\`.
  4. Point the "About" navigation at an existing target, or publish an About section (R-21).
  5. Give the 404 page \`title.absolute\`.
  6. Add a CI smoke test that fetches a post with the Googlebot user agent and asserts the canonical, \`og:url\` and description appear before \`</head>\` (or set \`htmlLimitedBots\`).

### R-16 — Show a real image on embed-only posts; defer the Facebook SDK
- **Fixes:** [OP-08](ON-PAGE-SEO.md#op-08), [PF-05](PERFORMANCE.md#pf-05)
- **Complexity:** Low–Medium · **Dependencies:** R-01 (the same image becomes \`og:image\`)
- **Expected benefit:** crawlable images and better previews for embed posts (6 of 10 in the sample), and less third-party script on load.
- **Approach:** render \`thumbnail_url\` with alt text as the embed's placeholder; load the XFBML SDK when the embed nears the viewport. No consent gate unless the owner reinstates one.

---

## Medium-term improvements (P3)

### R-13 — Image pipeline: resized modern formats, \`srcset\` and reserved space
- **Fixes:** [PF-01](PERFORMANCE.md#pf-01), [PF-03](PERFORMANCE.md#pf-03)
- **Complexity:** Medium–High · **Dependencies:**
  - Decide R-19 (the media domain) first if possible, since new variant URLs follow from it.
  - Owner approval to write new objects to R2 and update \`post_media\` / \`thumbnail_url\`.
- **Expected benefit:** archive page weight falls from about 4.2 MB to well under 1 MB; lab LCP on slow mobile should fall from 11.3 s towards the 2.5 s target; card layout shift disappears.
- **Approach:**
  1. Generate a card variant (about 640 px, WebP or JPEG q75–80) and a large variant at upload.
  2. Use \`srcset\`/\`sizes\`, and put card media in an aspect-ratio box.
  3. Backfill the 189 existing PNG thumbnails with a one-off script that keeps the originals.
  4. Don't use next/image on Render, because of the recorded memory constraints.

### R-14 — Year archive pages
- **Fixes:** [CA-01](CONTENT-AUDIT.md#ca-01) (High)
- **Complexity:** Medium · **Dependencies:** R-02, R-03
- **Expected benefit:** every post within about three clicks of \`/notable-works\`; historical years become browsable entry points for visitors and crawlers.
- **Approach:** add a \`/notable-works/[year]\` route listing that year's posts (at most 64 today, so one page each), linked from \`/notable-works\` with counts. Self-canonical, included in the sitemap, with \`CollectionPage\` and \`BreadcrumbList\` markup.

### R-15 — Publication dates
- **Fixes:** [CA-03](CONTENT-AUDIT.md#ca-03)
- **Complexity:** Low · **Dependencies:**
  - First verify three late-evening posts against their Facebook originals, to confirm \`published_at\` stores true instants.
  - The owner chooses an \`en-IN\` or \`bn-IN\` date format.
- **Expected benefit:** correct calendar dates for an Indian audience (119 posts currently show the previous day, if stored instants are correct); machine-readable dates.
- **Approach:** add \`timeZone: "Asia/Kolkata"\` to \`formatPostDate\`; render \`<time dateTime>\`; feed the same values into R-07.

### R-17 — Contrast and embed titles
- **Fixes:** [AX-01](PERFORMANCE.md#ax-01), [AX-02](PERFORMANCE.md#ax-02)
- **Complexity:** Low · **Dependencies:** owner agreement on a darker text shade of the brand saffron
- **Expected benefit:** WCAG AA contrast for links, dates and the complaint button; descriptive iframe titles.
- **Approach:**
  - Use a text-specific saffron (about \`#8A5A1A\`, 5.61:1 on paper) and darken \`ink-400\`.
  - Switch \`isLightColor\` to a WCAG contrast comparison.
  - Use headline-based iframe titles.

### R-18 — Evidence-led content follow-up
- **Fixes:** [CA-04](CONTENT-AUDIT.md#ca-04)
- **Complexity:** ongoing editorial work · **Dependencies:** Search Console Page indexing data; owner time
- **Expected benefit:** short or video-only posts that Google declines to index gain enough original text to be worth indexing.
- **Approach:**
  1. List the \`/posts/\` URLs reported as "Crawled – currently not indexed".
  2. For the most important of them, the office writes a short factual summary of the event or video. Nothing is machine-generated or inferred.

---

## Long-term strategy (P4)

### R-19 — Decide the media domain
- **Fixes:** [TS-12](TECHNICAL-SEO.md#ts-12)
- **Complexity:** High · **Dependencies:** an owner decision to move DNS (not hosting) from Hostinger to Cloudflare. The October revert concerned *hosting* and left DNS unchanged, so this would be a fresh decision.
- **Expected benefit:** a production-grade, edge-cached media host on the site's own domain; image URLs that will survive future changes.
- **Approach:** if approved, move DNS to Cloudflare in DNS-only mode for the Render records, attach \`media.janatardipak.com\` to the R2 bucket, update \`R2_PUBLIC_DOMAIN\`, and keep \`r2.dev\` enabled during the transition so existing URLs keep working.

### R-20 — Origin region and TTFB
- **Fixes:** [PF-04](PERFORMANCE.md#pf-04)
- **Complexity:** High · **Dependencies:** field data showing TTFB or LCP problems (R-24)
- **Expected benefit:** lower TTFB for visitors in India.
- **Approach:** only if justified, create a Render service in Singapore, move the custom domain, then retire the Oregon service. This is not recommended without field evidence.

### R-21 — A profile / About page
- **Fixes:** [CA-06](CONTENT-AUDIT.md#ca-06), [OP-09](ON-PAGE-SEO.md#op-09)
- **Complexity:** Medium · **Dependencies:** owner-written or owner-approved biography
- **Expected benefit:** a dedicated, linkable page for name queries and entity understanding.
- **Approach:** publish the existing "About" feature type, or a new \`/about\` route, with owner content. Mark it up as \`ProfilePage\` and link it from the navigation and footer.

### R-22 — Topic and place grouping
- **Fixes:** [CA-08](CONTENT-AUDIT.md#ca-08)
- **Complexity:** High (data model plus editorial work) · **Dependencies:** R-14 in place; owner time to classify posts
- **Expected benefit:** topical hubs and better "related posts" links.
- **Approach:** add a tags table, classify editorially, then build tag pages and related-post links from those tags.

### R-23 — Readable URLs (optional; not recommended now)
- **Fixes:** the URL readability noted in [ON-PAGE (Bengali checks)](ON-PAGE-SEO.md#bengali-language-on-page-checks)
- **Complexity:** Medium–High · **Dependencies:** a redirect strategy
- **Expected benefit:** small. Words in URLs are a minor signal for Google, and migrating 302 working URLs carries risk.
- **Approach:** if ever wanted, add slugs for *new* posts only (\`/posts/{id}/{slug}\` or \`/posts/{slug}\`), keep every existing UUID URL resolving, and 301 old URLs to new ones.

### R-24 — Monitoring programme
- **Complexity:** Low (setup) · **Dependencies:** access to Search Console and Bing Webmaster Tools
- **Expected benefit:** the ability to measure what this audit could only infer.
- **Approach:**
  - **Search Console:** submit the sitemap; review Page indexing for \`/posts/\` and \`/notable-works?page=\`, Performance (including Bengali-name queries), Core Web Vitals and Enhancements every month.
  - **Bing Webmaster Tools:** verify the site and import from Search Console.
  - **PageSpeed Insights:** get a free API key and run scheduled checks on \`/\`, \`/notable-works\` and two posts.
  - **Facebook Sharing Debugger:** check after every metadata change.
  - **CI:** keep the R-12 smoke test.

---

## Recommended sequence

1. **Week 1:** R-01, R-02, R-03, R-04 (all P1, low complexity, no dependencies). Deploy, submit the sitemap, re-scrape key posts on Facebook.
2. **Weeks 2–3:** R-05, R-06 (with owner wording), R-09, R-10, R-11, R-12, R-16, then R-08 followed by R-07.
3. **Weeks 4–8:** R-15, R-17, R-14; decide R-19, then R-13; start R-18 once Search Console data from steps 1–2 has accumulated (allow 2–4 weeks for recrawling).
4. **Quarterly and beyond:** R-21, R-22, R-20 (only with evidence), R-24 throughout.

## Traceability: finding → roadmap item

| Finding | Severity | Roadmap |
|---|---|---|
| TS-01 Sitemap omits posts | High | R-02 |
| TS-02 Pagination canonical to page 1 | High | R-03 |
| TS-03 Homepage Open Graph on all pages | High | R-01 |
| CA-01 Deep archive chain | High | R-02, R-03, R-08, R-14 |
| PF-01 Oversized PNG thumbnails | High | R-13 |
| PF-02 No lazy loading / preload flood | High | R-04, R-11 |
| TS-04 \`lang="en"\` on Bengali content | Medium | R-09 |
| TS-05 JSON-LD keyword stuffing | Medium | R-07 |
| TS-06 No BlogPosting / Breadcrumb / ProfilePage | Medium | R-07, R-08 |
| TS-12 \`r2.dev\` media host | Medium | R-19 |
| OP-01 Sitewide description | Medium | R-05 |
| OP-02 Truncated post titles | Medium | R-06 |
| OP-03 Brand-only homepage title | Medium | R-06 |
| OP-04 Generic, duplicated H1 | Medium | R-06, R-11 |
| OP-05 "Read More" anchors | Medium | R-10 |
| OP-06 Post dead ends | Medium | R-08 |
| OP-07 Generic alt text | Medium | R-10 |
| OP-08 Embed-only posts lack images | Medium | R-01, R-16 |
| CA-02 Bengali name absent | Medium | R-06, R-07 |
| CA-03 Dates (UTC, format, markup) | Medium | R-15, R-07 |
| CA-04 Thin-content risk | Medium | R-18, R-16 |
| CA-06 No profile page | Medium | R-21 |
| PF-03 Layout shift on cards | Medium | R-13 |
| PF-04 Uncacheable HTML, US origin | Medium | R-20 |
| AX-01 Contrast | Medium | R-17 |
| TS-07 onrender.com duplicate | Low | R-12 |
| TS-08 Uppercase UUIDs | Low | R-12 |
| TS-09 Invalid page values 200 | Low | R-03 |
| TS-10 Two-hop www redirect | Low | No action (Render setting if available) |
| TS-11 Private routes robots-only | Low | R-12 |
| TS-13 Metadata streaming risk | Low | R-12 |
| OP-09 Dead \`#about\` link | Low | R-12, R-21 |
| OP-10 404 title | Low | R-12 |
| CA-05 Broken excerpts | Low | R-05 |
| CA-07 Interface language | Low | Owner decision |
| CA-08 No topic grouping | Low | R-22 |
| PF-05 Facebook SDK | Low | R-16 |
| PF-06 \`opacity-0\` reveal | Low | No action needed |
| AX-02 Iframe titles | Low | R-17 |
`,
};
