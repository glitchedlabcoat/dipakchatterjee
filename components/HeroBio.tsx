// components/HeroBio.tsx
//
// The hero's bio, clipped to CLAMP_LINES with a fade, and a "Read More"
// link to the full bio on its own page (/about). Until 2026-12-21 this was
// ExpandableBio: a button that expanded the bio in place (and grew the
// desktop portrait with it). The owner chose a plain link instead, so the
// full bio lives at a crawlable URL; at rest the hero looks the same.
//
// The paragraph renders with `line-clamp-5` for the first paint
// (server-rendered, before hydration); once mounted it measures the real
// line-height and clips with an explicit max-height instead, which is how
// the clipped text and its fade looked before. The fade only shows when
// the bio is longer than the clip. The link is always rendered, in the
// server HTML, so it works without JavaScript and crawlers can follow it.

"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { langAttribute, scriptLanguage } from "@/lib/content-language";

const CLAMP_LINES = 5;

export default function HeroBio({
  text,
  href,
  describedBy,
  className = "",
  textClassName = "text-ink-600 text-base leading-relaxed",
  fadeFromClassName = "from-paper-100",
}: {
  text: string;
  /** Where "Read More" goes: the page with the full bio. */
  href: string;
  /** id of the hero heading, so assistive tech hears what "Read More" is about. */
  describedBy?: string;
  className?: string;
  textClassName?: string;
  /** Gradient start color, matching whatever surface this sits on — see from-{color} in the bg-gradient-to-t fade. */
  fadeFromClassName?: string;
}) {
  const paragraphRef = useRef<HTMLParagraphElement>(null);
  const [heights, setHeights] = useState<{ collapsed: number; full: number } | null>(null);

  useLayoutEffect(() => {
    const el = paragraphRef.current;
    if (!el) return;

    function measure() {
      if (!el) return;
      const lineHeight = parseFloat(getComputedStyle(el).lineHeight);
      const collapsed = (Number.isFinite(lineHeight) ? lineHeight : el.clientHeight) * CLAMP_LINES;
      // Momentarily lift the clamp to measure the paragraph's true
      // unclamped height, then restore whatever clamp state was active.
      const hadClampClass = el.classList.contains("line-clamp-5");
      el.classList.remove("line-clamp-5");
      const full = el.scrollHeight;
      if (hadClampClass) el.classList.add("line-clamp-5");
      setHeights({ collapsed, full });
    }

    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [text]);

  const overflows = heights ? heights.full > heights.collapsed + 1 : false;

  return (
    <div className={className}>
      <div className="relative overflow-hidden" style={heights ? { maxHeight: heights.collapsed } : undefined}>
        {/* lang="bn" when the bio is written in Bengali; "Read More" stays English. */}
        <p
          ref={paragraphRef}
          lang={langAttribute(scriptLanguage(text))}
          className={`${textClassName} ${heights ? "" : "line-clamp-5"}`}
        >
          {text}
        </p>

        {overflows && (
          <div
            aria-hidden="true"
            className={`absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t ${fadeFromClassName} to-transparent pointer-events-none`}
          />
        )}
      </div>

      <Link
        href={href}
        aria-describedby={describedBy}
        className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-[var(--theme-primary)] hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] focus-visible:ring-offset-2 rounded"
      >
        Read More
      </Link>
    </div>
  );
}
