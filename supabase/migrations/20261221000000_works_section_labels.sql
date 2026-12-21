-- Admin-editable name and heading for the homepage posts section and its
-- /notable-works archive page, edited from Admin > Settings > Sections
-- ("Posts section & archive"). Both are optional: NULL keeps the original
-- copy ("Notable Works" as the archive title, "A record of service,
-- community work, and public action." as the heading) — see
-- lib/works-labels.ts. Additive and nullable, so the running app is
-- unaffected until an admin fills them in.
alter table public.site_settings
  add column if not exists works_title text,
  add column if not exists works_heading text;

comment on column public.site_settings.works_title is
  'Name of the posts section (e.g. "Record of Service"): archive page title and the label above the section heading. NULL = "Notable Works", no label.';
comment on column public.site_settings.works_heading is
  'Heading of the homepage posts section and the archive page. NULL = the original heading.';
