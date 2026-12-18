// lib/reports/content.ts
//
// The Markdown of every report document, by set and document slug (see
// lib/reports/registry.ts). Imported only by the server-rendered report page,
// so none of this text reaches a client bundle or the Changelogs page.

import { SEO_AUDIT_2026_12_18 } from "@/lib/reports/documents/seo-audit-2026-12-18";

const CONTENT: Record<string, Record<string, string>> = {
  "seo-audit-2026-12-18": SEO_AUDIT_2026_12_18,
};

// Own-property lookups only, so a URL segment such as "constructor" or
// "__proto__" can't reach Object.prototype.
export function getReportMarkdown(setSlug: string, docSlug: string): string | undefined {
  if (!Object.hasOwn(CONTENT, setSlug)) return undefined;
  const docs = CONTENT[setSlug];
  return Object.hasOwn(docs, docSlug) ? docs[docSlug] : undefined;
}
