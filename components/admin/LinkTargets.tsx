// components/admin/LinkTargets.tsx
//
// Two small helpers for every admin link editor (nav links, header
// actions, footer quick links, hero buttons), so an admin picks where a
// link goes instead of having to know the site's anchor ids:
//
//   - <LinkTargetOptions>: a <datalist> of the site's current
//     destinations (each published homepage section, the archive, the
//     complaint form, ...). Point a URL input at it with `list={id}`; the
//     field still accepts any URL typed by hand.
//   - <LinkTargetWarning>: explains, under a link, that the public site
//     is currently hiding it because the homepage section it points at
//     isn't showing (or the link has no destination yet). Same rule the
//     site itself applies (lib/site-links.ts's isLiveHref).

"use client";

import { useMemo } from "react";
import { isLiveHref, type LinkTargets } from "@/lib/site-links";

export function LinkTargetOptions({ id, targets }: { id: string; targets: LinkTargets }) {
  return (
    <datalist id={id}>
      {targets.destinations.map((d) => (
        <option key={d.href} value={d.href} label={d.label} />
      ))}
    </datalist>
  );
}

export function LinkTargetWarning({
  url,
  targets,
  className = "",
}: {
  url: string;
  targets: LinkTargets;
  className?: string;
}) {
  const liveIds = useMemo(() => new Set(targets.liveIds), [targets.liveIds]);
  if (isLiveHref(url, liveIds)) return null;

  return (
    <p role="status" className={`text-xs text-rust ${className}`}>
      {url.trim() === "" || url.trim().endsWith("#")
        ? "Not shown on the site until it has a destination. Pick one from the list."
        : "Not shown on the site right now: that homepage section isn’t showing. It reappears when the section is shown again, or pick another destination."}
    </p>
  );
}
