// lib/reports/markdown.ts
//
// How the dashboard turns a report's Markdown into HTML, shared by
// components/admin/ReportMarkdown.tsx and the unit tests:
//
// - remark-gfm, for the reports' tables (GitHub-flavoured Markdown).
// - rehypeReportAnchors, which gives every heading the id GitHub would
//   give it (so "#r-01--per-page-open-graph-and-twitter-metadata" lands
//   where it does on GitHub), and turns the `<a id="ts-01"></a>` markers
//   the reports put before each finding into empty anchor elements.
//
// No other raw HTML is rendered: react-markdown shows it as plain text,
// and this plugin leaves anything that isn't exactly such a marker as
// text too.

import remarkGfm from "remark-gfm";
import type { Options } from "react-markdown";

// The few hast fields this plugin reads or writes (hast is the HTML tree
// between remark-rehype and react-markdown's renderer).
interface HastNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

const ANCHOR_OPEN = /^<a id="([a-z0-9-]+)">$/;
const ANCHOR_CLOSE = /^<\/a>$/;

// GitHub's heading ids: lower case, punctuation and symbols dropped
// (letters, combining marks such as Bengali vowel signs, digits, "_" and
// "-" kept), each whitespace character becomes "-". So
// "R-01 — Per-page Open Graph" becomes "r-01--per-page-open-graph".
export function slugify(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, "")
    .replace(/\s/g, "-");
}

function textOf(node: HastNode): string {
  if (node.type === "text") return node.value ?? "";
  return (node.children ?? []).map(textOf).join("");
}

function isAnchor(node: HastNode): boolean {
  return node.type === "element" && node.tagName === "span" && typeof node.properties?.id === "string";
}

function isBlankText(node: HastNode): boolean {
  return node.type === "text" && !(node.value ?? "").trim();
}

export function rehypeReportAnchors() {
  return (tree: HastNode) => {
    // Repeated heading text gets "-1", "-2"... as on GitHub.
    const seen = new Map<string, number>();

    const walk = (node: HastNode) => {
      if (!node.children) return;
      const out: HastNode[] = [];

      for (const child of node.children) {
        if (child.type === "raw") {
          const value = (child.value ?? "").trim();
          const open = ANCHOR_OPEN.exec(value);
          if (open) {
            out.push({ type: "element", tagName: "span", properties: { id: open[1] }, children: [] });
          } else if (!ANCHOR_CLOSE.test(value)) {
            out.push({ type: "text", value: child.value ?? "" });
          }
          continue;
        }

        walk(child);

        if (child.type === "element" && /^h[1-6]$/.test(child.tagName ?? "")) {
          const base = slugify(textOf(child));
          const count = seen.get(base);
          seen.set(base, (count ?? 0) + 1);
          child.properties = { ...child.properties, id: count === undefined ? base : `${base}-${count}` };
        }

        // The marker sits on its own line before a finding's heading, so it
        // arrives as a paragraph holding only the anchor: unwrap it, so it
        // leaves no empty paragraph (and gap) behind.
        if (
          child.type === "element" &&
          child.tagName === "p" &&
          child.children?.some(isAnchor) &&
          child.children.every((c) => isAnchor(c) || isBlankText(c))
        ) {
          out.push(...child.children.filter(isAnchor));
          continue;
        }

        out.push(child);
      }

      node.children = out;
    };

    walk(tree);
  };
}

export const reportRemarkPlugins: NonNullable<Options["remarkPlugins"]> = [remarkGfm];
export const reportRehypePlugins: NonNullable<Options["rehypePlugins"]> = [rehypeReportAnchors];
