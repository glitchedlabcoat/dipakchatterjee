// lib/works-labels.ts
//
// The admin-editable name and heading of the posts section and its
// archive page (Settings -> Sections -> "Posts section & archive").
// site_settings.works_title / works_heading are optional: unset, or on a
// database that hasn't had the 20261221000000 migration yet, the site
// renders exactly what it did before these settings existed.

export const DEFAULT_WORKS_TITLE = "Notable Works";
export const DEFAULT_WORKS_HEADING = "A record of service, community work, and public action.";
export const WORKS_TITLE_MAX = 80;
export const WORKS_HEADING_MAX = 200;

export type WorksLabels = {
  /** Archive page <title> (and the section's name in admin pickers). */
  title: string;
  /** Small label above the heading; only shown once an admin sets a name. */
  eyebrow: string | null;
  /** The section's <h2> on the homepage and the archive page's <h1>. */
  heading: string;
};

export function worksLabels(
  settings: { works_title?: string | null; works_heading?: string | null } | null
): WorksLabels {
  const name = settings?.works_title?.trim() || null;
  return {
    title: name ?? DEFAULT_WORKS_TITLE,
    eyebrow: name,
    heading: settings?.works_heading?.trim() || DEFAULT_WORKS_HEADING,
  };
}
