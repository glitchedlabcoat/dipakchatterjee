// app/admin/(protected)/changelogs/reports/[set]/[report]/page.tsx
//
// One document of a report set (lib/reports/registry.ts), linked from its
// changelog entry on the Changelogs tab. Static text from the repository:
// no Supabase query, and the Markdown is rendered here on the server.
// An unknown set or document shows the 404 page (noindex); like every
// admin page behind (protected)/loading.tsx, the status is already 200 by
// then, because the layout has started streaming.
// Auth is already enforced by app/admin/(protected)/layout.tsx and the
// proxy.ts admin gate, same as every sibling page.

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import ReportMarkdown from "@/components/admin/ReportMarkdown";
import { getReportDoc, reportHref } from "@/lib/reports/registry";
import { getReportMarkdown } from "@/lib/reports/content";

type Params = Promise<{ set: string; report: string }>;

// A calendar date (YYYY-MM-DD), read in UTC so it never shifts a day.
function formatDate(date: string) {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(
    parsed,
  );
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { set, report } = await params;
  const found = getReportDoc(set, report);
  return {
    title: found
      ? `${found.doc.title} - ${found.set.title} - Dashboard | Dipak Chatterjee`
      : "Report not found - Dashboard | Dipak Chatterjee",
  };
}

export default async function ReportPage({ params }: { params: Params }) {
  const { set: setSlug, report: docSlug } = await params;
  const found = getReportDoc(setSlug, docSlug);
  const markdown = found ? getReportMarkdown(found.set.slug, found.doc.slug) : undefined;
  if (!found || markdown === undefined) notFound();

  const { set, doc } = found;

  return (
    <div className="max-w-4xl">
      <Link
        href="/admin/changelogs"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-600 hover:text-navy-900 mb-6"
      >
        <ChevronLeft className="w-4 h-4" />
        Back to Changelogs
      </Link>

      <p className="text-sm font-semibold text-saffron-600 mb-3">
        {set.title} · {formatDate(set.date)}
      </p>

      <nav aria-label={`${set.title} reports`} className="mb-6 flex flex-wrap gap-2">
        {set.docs.map((d) => {
          const active = d.slug === doc.slug;
          return (
            <Link
              key={d.slug}
              href={reportHref(set, d)}
              aria-current={active ? "page" : undefined}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                active
                  ? "border-navy-900 bg-navy-900 text-white"
                  : "border-line bg-white text-ink-600 hover:border-navy-900/40 hover:text-navy-900"
              }`}
            >
              {d.title}
            </Link>
          );
        })}
      </nav>

      <article className="bg-white border border-line rounded-2xl p-6 md:p-10 shadow-sm">
        <ReportMarkdown markdown={markdown} set={set} />
      </article>
    </div>
  );
}
