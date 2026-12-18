// lib/reports/*, the dashboard's report viewer: the registry and its
// content, heading ids, link resolution between documents, and every
// published document rendered through the same Markdown pipeline as
// components/admin/ReportMarkdown.tsx (no raw HTML showing, tables
// rendered, every link between documents landing on an id that exists).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Markdown from "react-markdown";

const { REPORT_SETS, REPORTS_BASE_PATH, getReportDoc, getReportSet, reportHref, reportLinksFor, resolveReportLink } =
  await import("@/lib/reports/registry");
const { slugify, reportRehypePlugins, reportRemarkPlugins } = await import("@/lib/reports/markdown");
const { getReportMarkdown } = await import("@/lib/reports/content");
const { CHANGELOG_ENTRIES } = await import("@/lib/changelog-data");

function render(markdown: string): string {
  return renderToStaticMarkup(
    createElement(Markdown, { remarkPlugins: reportRemarkPlugins, rehypePlugins: reportRehypePlugins }, markdown),
  );
}

function decode(value: string): string {
  return value.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'");
}

function idsOf(html: string): Set<string> {
  return new Set(Array.from(html.matchAll(/\sid="([^"]+)"/g), (m) => decode(m[1])));
}

function hrefsOf(html: string): string[] {
  return Array.from(html.matchAll(/<a href="([^"]*)"/g), (m) => decode(m[1]));
}

test("every registered document has Markdown, and nothing else is reachable", () => {
  for (const set of REPORT_SETS) {
    assert.ok(set.docs.length > 0, set.slug);
    assert.equal(new Set(set.docs.map((d) => d.slug)).size, set.docs.length, `duplicate slug in ${set.slug}`);
    assert.equal(new Set(set.docs.map((d) => d.file)).size, set.docs.length, `duplicate file in ${set.slug}`);
    for (const doc of set.docs) {
      const markdown = getReportMarkdown(set.slug, doc.slug);
      assert.equal(typeof markdown, "string", `${set.slug}/${doc.slug}`);
      assert.match(markdown!, /^# \S/, `${doc.slug} starts with its title`);
    }
  }
  assert.equal(getReportMarkdown("seo-audit-2026-12-18", "nope"), undefined);
  assert.equal(getReportMarkdown("nope", "executive-summary"), undefined);
  assert.equal(getReportMarkdown("constructor", "toString"), undefined);
  assert.equal(getReportMarkdown("seo-audit-2026-12-18", "constructor"), undefined);
  assert.equal(getReportMarkdown("__proto__", "toString"), undefined);
  assert.equal(getReportDoc("seo-audit-2026-12-18", "constructor"), undefined);
  assert.equal(getReportSet("toString"), undefined);
});

test("the SEO audit is the six documents, executive summary first", () => {
  const links = reportLinksFor("seo-audit-2026-12-18");
  assert.deepEqual(
    links.map((l) => l.href),
    [
      "executive-summary",
      "technical-seo",
      "on-page-seo",
      "content-audit",
      "performance",
      "remediation-roadmap",
    ].map((slug) => `${REPORTS_BASE_PATH}/seo-audit-2026-12-18/${slug}`),
  );
  for (const link of links) {
    assert.ok(link.title && link.description);
  }
  assert.throws(() => reportLinksFor("nope"), /Unknown report set/);
});

test("the newest changelog entry links the SEO audit's documents", () => {
  const entry = CHANGELOG_ENTRIES[0];
  assert.equal(entry.version, "v1.21.0");
  assert.equal(entry.reports?.length, 6);
  for (const report of entry.reports ?? []) {
    const [setSlug, docSlug] = report.href.slice(REPORTS_BASE_PATH.length + 1).split("/");
    assert.ok(getReportDoc(setSlug, docSlug), report.href);
  }
  // Every other entry stays as it was: no reports.
  assert.ok(CHANGELOG_ENTRIES.slice(1).every((e) => e.reports === undefined));
});

test("slugify matches GitHub's heading ids", () => {
  assert.equal(
    slugify("R-01 — Per-page Open Graph and Twitter metadata"),
    "r-01--per-page-open-graph-and-twitter-metadata",
  );
  assert.equal(
    slugify("R-03 — Self-canonical archive pagination; invalid pages return 404"),
    "r-03--self-canonical-archive-pagination-invalid-pages-return-404",
  );
  assert.equal(slugify("H. Missing information and limitations"), "h-missing-information-and-limitations");
  assert.equal(slugify("D.1 Content inventory"), "d1-content-inventory");
  // Bengali vowel signs and the virama are combining marks: kept.
  assert.equal(slugify("দীপক চট্টোপাধ্যায়"), "দীপক-চট্টোপাধ্যায়");
});

test("resolveReportLink maps links between documents and leaves the rest safe", () => {
  const set = getReportSet("seo-audit-2026-12-18")!;
  const base = `${REPORTS_BASE_PATH}/seo-audit-2026-12-18`;
  assert.deepEqual(resolveReportLink("#ts-01", set), { kind: "anchor", href: "#ts-01" });
  assert.deepEqual(resolveReportLink("TECHNICAL-SEO.md#ts-03", set), {
    kind: "report",
    href: `${base}/technical-seo#ts-03`,
  });
  assert.deepEqual(resolveReportLink("PERFORMANCE.md", set), { kind: "report", href: `${base}/performance` });
  assert.deepEqual(resolveReportLink("https://developers.google.com/search", set), {
    kind: "external",
    href: "https://developers.google.com/search",
  });
  assert.deepEqual(resolveReportLink("evidence/", set), { kind: "unavailable" });
  assert.deepEqual(resolveReportLink("evidence/lab-vitals-2026-12-18.json", set), { kind: "unavailable" });
  assert.deepEqual(resolveReportLink("../../app/sitemap.ts", set), { kind: "unavailable" });
  assert.deepEqual(resolveReportLink("NOT-A-REPORT.md#x", set), { kind: "unavailable" });
  assert.deepEqual(resolveReportLink(undefined, set), { kind: "unavailable" });
  assert.equal(reportHref(set, set.docs[0]), `${base}/executive-summary`);
});

test("the anchor plugin unwraps finding markers and leaves other raw HTML as text", () => {
  const html = render('Intro.\n\n<a id="ts-01"></a>\n### TS-01 — Sitemap\n\nText with <b>bold</b>.\n\n## Same\n\n## Same\n');
  assert.match(html, /<span id="ts-01"><\/span>\s*<h3 id="ts-01--sitemap">TS-01 — Sitemap<\/h3>/);
  assert.doesNotMatch(html, /<p>\s*<span/);
  assert.match(html, /&lt;b&gt;bold&lt;\/b&gt;/);
  assert.match(html, /<h2 id="same">Same<\/h2>\s*<h2 id="same-1">Same<\/h2>/);
});

test("every published document renders cleanly and its links land on real ids", () => {
  for (const set of REPORT_SETS) {
    const rendered = new Map<string, { html: string; ids: Set<string> }>();
    for (const doc of set.docs) {
      const html = render(getReportMarkdown(set.slug, doc.slug)!);
      rendered.set(doc.slug, { html, ids: idsOf(html) });
    }

    let crossLinks = 0;
    for (const doc of set.docs) {
      const { html, ids } = rendered.get(doc.slug)!;
      assert.doesNotMatch(html, /&lt;a id=/, `${doc.slug}: a finding marker shows as text`);
      assert.doesNotMatch(html, /<p>\s*<\/p>/, `${doc.slug}: empty paragraph`);
      assert.match(html, /<table>/, `${doc.slug}: tables render`);
      assert.doesNotMatch(html, /^\|.*\|$/m, `${doc.slug}: a table was left as text`);
      for (const heading of html.matchAll(/<h[1-6]([^>]*)>/g)) {
        assert.match(heading[1], /\sid="[^"]+"/, `${doc.slug}: heading without an id`);
      }

      for (const href of hrefsOf(html)) {
        const link = resolveReportLink(href, set);
        if (link.kind === "anchor") {
          assert.ok(ids.has(href.slice(1)), `${doc.slug}: ${href} has no target`);
        } else if (link.kind === "report") {
          crossLinks++;
          const [path, fragment] = link.href.split("#");
          const targetSlug = path.slice(path.lastIndexOf("/") + 1);
          const target = rendered.get(targetSlug);
          assert.ok(target, `${doc.slug}: ${href} names no document`);
          if (fragment) assert.ok(target.ids.has(fragment), `${doc.slug}: ${href} has no target`);
        } else if (link.kind === "external") {
          assert.match(href, /^https:\/\//, `${doc.slug}: ${href} is not https`);
        } else {
          // Only the unpublished evidence files may be unavailable.
          assert.match(href, /^evidence\//, `${doc.slug}: ${href} would be a dead link`);
        }
      }
    }
    assert.ok(crossLinks > 50, `${set.slug}: expected the documents to link each other (${crossLinks})`);
  }
});
