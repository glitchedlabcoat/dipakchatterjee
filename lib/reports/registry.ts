// lib/reports/registry.ts
//
// Registry of the long-form reports the admin dashboard can show, grouped
// in sets (one set = one audit, with its several documents). A changelog
// entry links to a set's documents (lib/changelog-data.ts `reports`), and
// app/admin/(protected)/changelogs/reports/[set]/[report]/page.tsx renders
// one document.
//
// Metadata only: the Markdown itself lives in lib/reports/documents/, read
// through lib/reports/content.ts, which only the report page imports. Keeping it out of here keeps it out of the
// Changelogs page and out of any client bundle that imports these helpers.

export interface ReportDoc {
  slug: string;
  // The document's file name in the original audit, so links between the
  // documents ("TECHNICAL-SEO.md#ts-01") resolve to the matching page.
  file: string;
  title: string;
  description: string;
}

export interface ReportSet {
  slug: string;
  title: string;
  date: string; // YYYY-MM-DD
  docs: ReportDoc[];
}

export interface ReportLinkItem {
  title: string;
  description: string;
  href: string;
}

export const REPORT_SETS: ReportSet[] = [
  {
    slug: "navigation-sections-2026-12-21",
    title: "Navigation and homepage sections",
    date: "2026-12-21",
    docs: [
      {
        slug: "summary",
        file: "SUMMARY.md",
        title: "Summary and admin steps",
        description:
          "What changed for visitors, search engines and admins, and the few settings to change after the release. Start here.",
      },
      {
        slug: "investigation",
        file: "INVESTIGATION.md",
        title: "Investigation",
        description:
          "How sections and links reached the public site before this change, what was wrong with them, and how it was checked.",
      },
      {
        slug: "technical-changes",
        file: "TECHNICAL-CHANGES.md",
        title: "Technical changes and verification",
        description: "The rules behind the change, every file and database change, and how it was tested.",
      },
    ],
  },
  {
    slug: "seo-audit-2026-12-18",
    title: "SEO audit",
    date: "2026-12-18",
    docs: [
      {
        slug: "executive-summary",
        file: "EXECUTIVE-SUMMARY.md",
        title: "Executive summary",
        description: "The overall verdict, the number of findings, the five biggest issues and the first five fixes. Start here.",
      },
      {
        slug: "technical-seo",
        file: "TECHNICAL-SEO.md",
        title: "Technical SEO",
        description: "How Google finds and reads the site: sitemap, robots.txt, canonical links, structured data and indexing.",
      },
      {
        slug: "on-page-seo",
        file: "ON-PAGE-SEO.md",
        title: "On-page SEO",
        description: "Titles, descriptions, headings, links and images, page by page, with checks specific to Bengali text.",
      },
      {
        slug: "content-audit",
        file: "CONTENT-AUDIT.md",
        title: "Content audit",
        description: "The 302 posts back to 2015: how easy they are to reach, names and places, dates and short posts.",
      },
      {
        slug: "performance",
        file: "PERFORMANCE.md",
        title: "Performance and accessibility",
        description: "Speed measurements, image sizes, caching, colour contrast and other accessibility checks.",
      },
      {
        slug: "remediation-roadmap",
        file: "REMEDIATION-ROADMAP.md",
        title: "Remediation roadmap",
        description: "What to fix, in what order, and roughly how much work each fix is.",
      },
    ],
  },
];

export const REPORTS_BASE_PATH = "/admin/changelogs/reports";

export function getReportSet(setSlug: string): ReportSet | undefined {
  return REPORT_SETS.find((set) => set.slug === setSlug);
}

export function getReportDoc(setSlug: string, docSlug: string): { set: ReportSet; doc: ReportDoc } | undefined {
  const set = getReportSet(setSlug);
  const doc = set?.docs.find((d) => d.slug === docSlug);
  return set && doc ? { set, doc } : undefined;
}

export function reportHref(set: ReportSet, doc: ReportDoc): string {
  return `${REPORTS_BASE_PATH}/${set.slug}/${doc.slug}`;
}

// For a changelog entry: the set's documents as plain links, no Markdown.
// Throws on an unknown slug so a typo fails the build, not the page.
export function reportLinksFor(setSlug: string): ReportLinkItem[] {
  const set = getReportSet(setSlug);
  if (!set) throw new Error(`Unknown report set: ${setSlug}`);
  return set.docs.map((doc) => ({ title: doc.title, description: doc.description, href: reportHref(set, doc) }));
}

export type ResolvedReportLink =
  // A #fragment on the same page.
  | { kind: "anchor"; href: string }
  // Another document of the same set (or this one), with its #fragment.
  | { kind: "report"; href: string }
  | { kind: "external"; href: string }
  // A relative link to something the dashboard doesn't have, such as the
  // audit's evidence files: rendered as plain text, not a broken link.
  | { kind: "unavailable" };

export function resolveReportLink(href: string | undefined, set: ReportSet): ResolvedReportLink {
  if (!href) return { kind: "unavailable" };
  if (href.startsWith("#")) return { kind: "anchor", href };
  if (/^https?:\/\//i.test(href)) return { kind: "external", href };

  const hashAt = href.indexOf("#");
  const path = hashAt === -1 ? href : href.slice(0, hashAt);
  const fragment = hashAt === -1 ? "" : href.slice(hashAt);
  const doc = set.docs.find((d) => d.file === path);
  if (doc) return { kind: "report", href: reportHref(set, doc) + fragment };

  return { kind: "unavailable" };
}
