// components/admin/ReportMarkdown.tsx
//
// Renders one report document (lib/reports/registry.ts) for the dashboard. A server
// component: react-markdown and remark-gfm run on the server only, and the
// page ships as plain HTML. Styles are set per element here because the
// project has no typography plugin.
//
// Links: "#..." stays on the page; a link to another document of the set
// ("TECHNICAL-SEO.md#ts-01") goes to its dashboard page; external links
// open in a new tab; anything else (the audit's evidence files, which
// aren't published) is shown as plain text instead of a broken link.

import Link from "next/link";
import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";
import { resolveReportLink, type ReportSet } from "@/lib/reports/registry";
import { reportRehypePlugins, reportRemarkPlugins } from "@/lib/reports/markdown";

const LINK_CLASS =
  "font-medium text-navy-900 underline decoration-saffron/70 underline-offset-2 hover:decoration-navy-900 transition-colors";

function reportComponents(set: ReportSet): Components {
  return {
    h1: ({ id, children }) => (
      <h1 id={id} className="font-display text-2xl md:text-3xl text-navy-900 leading-tight mb-5 scroll-mt-24">
        {children}
      </h1>
    ),
    h2: ({ id, children }) => (
      <h2 id={id} className="font-display text-xl md:text-2xl text-navy-900 leading-snug mt-10 mb-4 scroll-mt-24">
        {children}
      </h2>
    ),
    h3: ({ id, children }) => (
      <h3 id={id} className="text-lg font-semibold text-navy-900 leading-snug mt-8 mb-3 scroll-mt-24">
        {children}
      </h3>
    ),
    h4: ({ id, children }) => (
      <h4 id={id} className="text-base font-semibold text-navy-900 mt-6 mb-2 scroll-mt-24">
        {children}
      </h4>
    ),
    h5: ({ id, children }) => (
      <h5 id={id} className="text-sm font-semibold text-navy-900 mt-5 mb-2 scroll-mt-24">
        {children}
      </h5>
    ),
    h6: ({ id, children }) => (
      <h6 id={id} className="text-sm font-semibold text-ink-600 mt-5 mb-2 scroll-mt-24">
        {children}
      </h6>
    ),
    // The finding anchors made by rehypeReportAnchors: empty, but a jump
    // to one should stop just above the heading that follows it.
    span: ({ id }) => <span id={id} className="block scroll-mt-24" />,
    p: ({ children }) => <p className="my-3 leading-relaxed">{children}</p>,
    ul: ({ children }) => <ul className="list-disc pl-6 my-3 space-y-1.5">{children}</ul>,
    ol: ({ start, children }) => (
      <ol start={start} className="list-decimal pl-6 my-3 space-y-1.5">
        {children}
      </ol>
    ),
    li: ({ children }) => (
      <li className="leading-relaxed pl-1 [&>ol]:my-1.5 [&>ul]:my-1.5 [&>p]:my-1.5">{children}</li>
    ),
    blockquote: ({ children }) => (
      <blockquote className="my-4 border-l-4 border-saffron/60 bg-paper-100 px-4 py-1 rounded-r-lg">
        {children}
      </blockquote>
    ),
    hr: () => <hr className="my-8 border-line" />,
    strong: ({ children }) => <strong className="font-semibold text-navy-900">{children}</strong>,
    code: ({ children }) => (
      <code className="font-mono text-[0.85em] bg-paper-100 border border-line/60 rounded px-1 py-0.5 break-words">
        {children}
      </code>
    ),
    pre: ({ children }) => (
      <pre className="my-4 overflow-x-auto rounded-lg border border-line bg-paper-100 p-4 text-xs [&_code]:border-0 [&_code]:bg-transparent [&_code]:p-0">
        {children}
      </pre>
    ),
    table: ({ children }) => (
      <div className="my-5 overflow-x-auto rounded-lg border border-line">
        <table className="w-full border-collapse text-sm">{children}</table>
      </div>
    ),
    thead: ({ children }) => <thead className="bg-paper-100">{children}</thead>,
    th: ({ children }) => (
      <th className="border-b border-line px-3 py-2 text-left align-bottom font-semibold text-navy-900">
        {children}
      </th>
    ),
    td: ({ children }) => <td className="border-t border-line/70 px-3 py-2 align-top">{children}</td>,
    a: ({ href, children }) => {
      const link = resolveReportLink(href, set);
      switch (link.kind) {
        case "anchor":
          return (
            <a href={link.href} className={LINK_CLASS}>
              {children}
            </a>
          );
        case "report":
          return (
            <Link href={link.href} className={LINK_CLASS}>
              {children}
            </Link>
          );
        case "external":
          return (
            <a href={link.href} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
              {children}
            </a>
          );
        default:
          return (
            <span className="text-navy-900" title="Kept with the developer; not published in the dashboard">
              {children}
            </span>
          );
      }
    },
  };
}

export default function ReportMarkdown({ markdown, set }: { markdown: string; set: ReportSet }) {
  return (
    <div className="text-sm md:text-[15px] text-ink-600 break-words">
      <ReactMarkdown
        remarkPlugins={reportRemarkPlugins}
        rehypePlugins={reportRehypePlugins}
        components={reportComponents(set)}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
