// app/admin/(protected)/settings/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-guard";
import { logDashboardActivity } from "@/lib/activity-log";
import { TAG_SETTINGS, revalidatePublicPages, revalidatePublicTag } from "@/lib/cache";
import { deleteStoredMedia } from "@/lib/storage-delete";
import { SITE_BUCKET } from "@/types/domain";
import { WORKS_HEADING_MAX, WORKS_TITLE_MAX } from "@/lib/works-labels";
import { DATABASE_UPDATE_NEEDED, isMissingColumnError } from "@/lib/missing-column";

// Every `site_settings` mutation below revalidates just TAG_SETTINGS
// rather than the whole public cache (revalidatePublicPages()) — see
// lib/queries/settings.ts for the single cached read this targets.
// Organizations/CTA buttons further down are a different table (no
// dedicated tag for them yet — see TAG_SECTIONS in lib/cache.ts) so
// those keep the coarser flush.
function revalidateSettings() {
  revalidatePublicTag(TAG_SETTINGS);
}

type ImageKind = "hero" | "avatar";

export async function updateSiteImage(
  kind: ImageKind,
  input: { storage_path: string; public_url: string }
) {
  const { supabase, user } = await requireAdmin();

  const { data: current } = await supabase
    .from("site_settings")
    .select("hero_image_path, avatar_path")
    .eq("id", "default")
    .single();

  const oldPath = kind === "hero" ? current?.hero_image_path : current?.avatar_path;

  const patch =
    kind === "hero"
      ? { hero_image_url: input.public_url, hero_image_path: input.storage_path }
      : { avatar_url: input.public_url, avatar_path: input.storage_path };

  const { error } = await supabase
    .from("site_settings")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", "default");

  if (error) throw new Error(error.message);

  if (oldPath) {
    await deleteStoredMedia(supabase, SITE_BUCKET, oldPath);
  }

  await logDashboardActivity(supabase, user, {
    action: "UPDATE_SETTINGS",
    entityType: "settings",
    details: `Updated ${kind === "hero" ? "hero image" : "profile avatar"}`,
  });

  revalidatePath("/admin/settings");
  revalidateSettings();
}

export async function updateHomepageSectionVisibility(key: "organizations" | "posts", visible: boolean) {
  const { supabase, user } = await requireAdmin();

  const patch = key === "organizations" ? { show_organizations_section: visible } : { show_posts_feed_section: visible };

  const { error } = await supabase
    .from("site_settings")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", "default");

  if (error) throw new Error(error.message);

  await logDashboardActivity(supabase, user, {
    action: "UPDATE_SETTINGS",
    entityType: "settings",
    details: `${visible ? "Showed" : "Hid"} the ${key === "organizations" ? "Organizations" : "Notable Works"} homepage section`,
  });

  revalidatePath("/admin/settings");
  revalidatePath("/admin/arrangement");
  revalidateSettings();
}

export type LandingContentInput = {
  hero_headline: string;
  hero_body: string;
  hero_badge_subtitle: string;
  hero_badge_title: string;
};

export async function updateLandingContent(input: LandingContentInput) {
  const { supabase, user } = await requireAdmin();

  const { error } = await supabase
    .from("site_settings")
    .update({
      hero_headline: input.hero_headline || null,
      hero_body: input.hero_body || null,
      hero_badge_subtitle: input.hero_badge_subtitle || null,
      hero_badge_title: input.hero_badge_title || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", "default");

  if (error) throw new Error(error.message);

  await logDashboardActivity(supabase, user, {
    action: "UPDATE_SETTINGS",
    entityType: "settings",
    details: "Updated hero headline/bio",
  });

  revalidatePath("/admin/settings");
  revalidateSettings();
}

export async function updateNotableWorksLimit(value: number) {
  const { supabase, user } = await requireAdmin();

  const clamped = Math.min(48, Math.max(1, Math.round(value)));

  const { error } = await supabase
    .from("site_settings")
    .update({ notable_works_limit: clamped, updated_at: new Date().toISOString() })
    .eq("id", "default");

  if (error) throw new Error(error.message);

  await logDashboardActivity(supabase, user, {
    action: "UPDATE_SETTINGS",
    entityType: "settings",
    details: `Set homepage display limit to ${clamped}`,
  });

  revalidatePath("/admin/settings");
  revalidateSettings();
}

export type WorksLabelsInput = {
  works_title: string;
  works_heading: string;
};

// Name and heading of the homepage posts section and its /notable-works
// archive (lib/works-labels.ts). Blank saves NULL, which restores the
// original copy.
export async function updateWorksLabels(input: WorksLabelsInput) {
  const { supabase, user } = await requireAdmin();

  const title = input.works_title.trim().slice(0, WORKS_TITLE_MAX);
  const heading = input.works_heading.trim().slice(0, WORKS_HEADING_MAX);

  const { error } = await supabase
    .from("site_settings")
    .update({ works_title: title || null, works_heading: heading || null, updated_at: new Date().toISOString() })
    .eq("id", "default");

  if (error) {
    // The columns arrive with supabase/migrations/20261221000000_works_section_labels.sql.
    if (/works_(title|heading)/.test(error.message)) {
      throw new Error("This setting needs a database update that hasn't been applied yet. Ask the developer to apply it.");
    }
    throw new Error(error.message);
  }

  await logDashboardActivity(supabase, user, {
    action: "UPDATE_SETTINGS",
    entityType: "settings",
    details: `Set posts section name to "${title || "(default)"}" and heading to "${heading || "(default)"}"`,
  });

  revalidatePath("/admin/settings");
  revalidateSettings();
}

export async function updateOrgMaxPerRow(value: number) {
  const { supabase } = await requireAdmin();

  const clamped = Math.min(12, Math.max(2, Math.round(value)));

  const { error } = await supabase
    .from("site_settings")
    .update({ org_max_per_row: clamped, updated_at: new Date().toISOString() })
    .eq("id", "default");

  if (error) throw new Error(error.message);

  revalidatePath("/admin/settings");
  revalidateSettings();
}

export type BrandingTextInput = {
  header_name: string;
  header_subtitle: string;
  footer_tagline: string;
  footer_copyright_name: string;
  footer_note: string;
  office_email: string;
};

export async function updateBrandingText(input: BrandingTextInput) {
  const { supabase, user } = await requireAdmin();

  const { error } = await supabase
    .from("site_settings")
    .update({
      header_name: input.header_name || null,
      header_subtitle: input.header_subtitle || null,
      footer_tagline: input.footer_tagline || null,
      footer_copyright_name: input.footer_copyright_name || null,
      footer_note: input.footer_note || null,
      office_email: input.office_email || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", "default");

  if (error) throw new Error(error.message);

  await logDashboardActivity(supabase, user, {
    action: "UPDATE_SETTINGS",
    entityType: "settings",
    details: "Updated branding text (header/footer)",
  });

  revalidatePath("/admin/settings");
  revalidateSettings();
}

export type SeoSettingsInput = {
  site_title: string;
  /** The homepage's own <title>; "" keeps the search title there (site_settings.home_title). */
  home_title: string;
  meta_description: string;
  search_tags: string[];
};

const HOME_TITLE_MAX = 120;

// Drives the browser tab <title>, the Google search snippet (title +
// description), metadata.keywords, and the JSON-LD @graph's
// alternateName/keywords, all via app/(site)/layout.tsx's
// generateMetadata — see SeoSnippetForm.tsx for the live preview shown
// alongside this.
//
// home_title (R-06) arrives with
// supabase/migrations/20261223000000_post_language_and_home_title.sql.
// Until it is applied, a save with the homepage title left blank still
// goes through without that column; one that sets it says the database
// update is missing.
export async function updateSeoSettings(input: SeoSettingsInput) {
  const { supabase, user } = await requireAdmin();

  const siteTitle = input.site_title.trim();
  if (!siteTitle) throw new Error("Search title can't be blank.");

  const homeTitle = input.home_title.replace(/\s+/g, " ").trim();
  if (homeTitle.length > HOME_TITLE_MAX) {
    throw new Error(`The homepage title must be ${HOME_TITLE_MAX} characters or fewer.`);
  }

  const tags = input.search_tags.map((t) => t.trim()).filter(Boolean);

  const patch = {
    site_title: siteTitle,
    meta_description: input.meta_description.trim() || null,
    search_tags: tags,
    updated_at: new Date().toISOString(),
  };
  const save = (values: typeof patch & { home_title?: string | null }) =>
    supabase.from("site_settings").update(values).eq("id", "default");

  let { error } = await save({ ...patch, home_title: homeTitle || null });
  if (isMissingColumnError(error, ["home_title"])) {
    if (homeTitle) throw new Error(`Homepage title: ${DATABASE_UPDATE_NEEDED}`);
    ({ error } = await save(patch));
  }

  if (error) throw new Error(error.message);

  await logDashboardActivity(supabase, user, {
    action: "UPDATE_SETTINGS",
    entityType: "settings",
    details: `Updated SEO snippet (title "${siteTitle}"${homeTitle ? `, homepage title "${homeTitle}"` : ""})`,
  });

  revalidatePath("/admin/settings");
  revalidateSettings();
}

export async function createOrganization(input: {
  name: string;
  logo_url: string;
  logo_path: string;
  external_url?: string;
  designation?: string;
}) {
  const { supabase } = await requireAdmin();

  // Designation and Name are strictly mandatory; External Link stays
  // optional (only rendered as a link when present).
  if (!input.name.trim()) throw new Error("Organization name is required.");
  if (!input.designation?.trim()) throw new Error("Designation / role is required.");

  const { count } = await supabase
    .from("organizations")
    .select("*", { count: "exact", head: true });

  const { data, error } = await supabase
    .from("organizations")
    .insert({
      name: input.name.trim(),
      logo_url: input.logo_url,
      logo_path: input.logo_path,
      external_url: input.external_url?.trim() || null,
      designation: input.designation.trim(),
      display_order: count ?? 0,
    })
    .select("id, display_order, created_at")
    .single();

  if (error) throw new Error(error.message);

  revalidatePath("/admin/settings");
  revalidatePublicPages();

  return data;
}

export async function updateOrganization(
  id: string,
  input: { name?: string; external_url?: string; designation?: string }
) {
  const { supabase } = await requireAdmin();

  // Same mandatory-field rule as createOrganization: a field that's
  // being changed here can't be blanked out, only replaced with
  // another non-empty value.
  if (input.name !== undefined && !input.name.trim()) {
    throw new Error("Organization name is required.");
  }
  if (input.designation !== undefined && !input.designation.trim()) {
    throw new Error("Designation / role is required.");
  }

  const patch: { name?: string; external_url?: string | null; designation?: string } = {};
  if (input.name !== undefined) patch.name = input.name.trim();
  if (input.external_url !== undefined) patch.external_url = input.external_url.trim() || null;
  if (input.designation !== undefined) patch.designation = input.designation.trim();

  const { error } = await supabase.from("organizations").update(patch).eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath("/admin/settings");
  revalidatePublicPages();
}

export async function replaceOrganizationLogo(
  id: string,
  input: { logo_url: string; logo_path: string }
) {
  const { supabase } = await requireAdmin();

  const { data: current } = await supabase
    .from("organizations")
    .select("logo_path")
    .eq("id", id)
    .single();

  const { error } = await supabase
    .from("organizations")
    .update({ logo_url: input.logo_url, logo_path: input.logo_path })
    .eq("id", id);

  if (error) throw new Error(error.message);

  if (current?.logo_path) {
    await deleteStoredMedia(supabase, SITE_BUCKET, current.logo_path);
  }

  revalidatePath("/admin/settings");
  revalidatePublicPages();
}

export async function deleteOrganization(id: string) {
  const { supabase } = await requireAdmin();

  const { data: current } = await supabase
    .from("organizations")
    .select("logo_path")
    .eq("id", id)
    .single();

  const { error } = await supabase.from("organizations").delete().eq("id", id);
  if (error) throw new Error(error.message);

  if (current?.logo_path) {
    await deleteStoredMedia(supabase, SITE_BUCKET, current.logo_path);
  }

  revalidatePath("/admin/settings");
  revalidatePublicPages();
}

export async function reorderOrganizations(orderedIds: string[]) {
  const { supabase } = await requireAdmin();

  await Promise.all(
    orderedIds.map((id, index) =>
      supabase.from("organizations").update({ display_order: index }).eq("id", id)
    )
  );

  revalidatePath("/admin/settings");
  revalidatePublicPages();
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function assertHexColor(value: string, label: string) {
  if (!HEX_COLOR_RE.test(value)) {
    throw new Error(`${label} must be a hex color like #C1832B.`);
  }
}

export async function updateThemeColors(input: {
  theme_primary_color: string;
  theme_secondary_color: string;
}) {
  const { supabase, user } = await requireAdmin();

  assertHexColor(input.theme_primary_color, "Main Theme Color");
  assertHexColor(input.theme_secondary_color, "Secondary Color");

  const { error } = await supabase
    .from("site_settings")
    .update({
      theme_primary_color: input.theme_primary_color,
      theme_secondary_color: input.theme_secondary_color,
      updated_at: new Date().toISOString(),
    })
    .eq("id", "default");

  if (error) throw new Error(error.message);

  await logDashboardActivity(supabase, user, {
    action: "UPDATE_SETTINGS",
    entityType: "settings",
    details: `Updated theme colors (${input.theme_primary_color} / ${input.theme_secondary_color})`,
  });

  revalidatePath("/admin/settings");
  revalidateSettings();
}

export async function createCtaButton(input: { label: string; url: string; color?: string }) {
  const { supabase } = await requireAdmin();

  if (input.color) assertHexColor(input.color, "Button color");

  const { count } = await supabase.from("cta_buttons").select("*", { count: "exact", head: true });

  const { data, error } = await supabase
    .from("cta_buttons")
    .insert({
      label: input.label,
      url: input.url,
      color: input.color || null,
      display_order: count ?? 0,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);

  revalidatePath("/admin/settings");
  revalidatePublicPages();

  return data;
}

export async function updateCtaButton(
  id: string,
  input: { label?: string; url?: string; color?: string | null }
) {
  const { supabase } = await requireAdmin();

  const patch: { label?: string; url?: string; color?: string | null } = {};
  if (input.label !== undefined) patch.label = input.label;
  if (input.url !== undefined) patch.url = input.url;
  if (input.color !== undefined) {
    if (input.color) assertHexColor(input.color, "Button color");
    patch.color = input.color || null;
  }

  const { error } = await supabase.from("cta_buttons").update(patch).eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath("/admin/settings");
  revalidatePublicPages();
}

export async function deleteCtaButton(id: string) {
  const { supabase } = await requireAdmin();

  const { error } = await supabase.from("cta_buttons").delete().eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath("/admin/settings");
  revalidatePublicPages();
}

export async function reorderCtaButtons(orderedIds: string[]) {
  const { supabase } = await requireAdmin();

  await Promise.all(
    orderedIds.map((id, index) =>
      supabase.from("cta_buttons").update({ display_order: index }).eq("id", id)
    )
  );

  revalidatePath("/admin/settings");
  revalidatePublicPages();
}

export async function removeSiteImage(kind: ImageKind) {
  const { supabase } = await requireAdmin();

  const { data: current } = await supabase
    .from("site_settings")
    .select("hero_image_path, avatar_path")
    .eq("id", "default")
    .single();

  const oldPath = kind === "hero" ? current?.hero_image_path : current?.avatar_path;

  const patch =
    kind === "hero"
      ? { hero_image_url: null, hero_image_path: null }
      : { avatar_url: null, avatar_path: null };

  const { error } = await supabase
    .from("site_settings")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", "default");

  if (error) throw new Error(error.message);

  if (oldPath) {
    await deleteStoredMedia(supabase, SITE_BUCKET, oldPath);
  }

  revalidatePath("/admin/settings");
  revalidateSettings();
}
