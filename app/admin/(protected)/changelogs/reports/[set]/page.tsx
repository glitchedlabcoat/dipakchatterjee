// app/admin/(protected)/changelogs/reports/[set]/page.tsx
//
// A report set's own address opens its first document (the executive
// summary for the SEO audit). Unknown sets are a 404.

import { notFound, redirect } from "next/navigation";
import { getReportSet, reportHref } from "@/lib/reports/registry";

export default async function ReportSetPage({ params }: { params: Promise<{ set: string }> }) {
  const { set: setSlug } = await params;
  const set = getReportSet(setSlug);
  if (!set || set.docs.length === 0) notFound();
  redirect(reportHref(set, set.docs[0]));
}
