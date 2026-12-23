-- How every site-generated email looks (Admin > Emails > Appearance):
-- an optional logo, its size, whether the name shows beside it, the
-- header and accent colours, a shared footer line and an optional link
-- to the website. Structured values only, never HTML: the templates
-- (lib/email/templates.ts) escape the text and re-check every value
-- before it reaches a style attribute.
--
-- Additive and re-runnable. NULL (and the two boolean defaults) mean the
-- original look: navy header, saffron label, no logo, no footer line,
-- no website link. Until this is applied the site sends emails exactly
-- as before, and the Appearance page says this update is needed.
--
-- The logo is an image the admin uploads to the public media bucket
-- (site-media/email-logo/...), like the hero image and avatar. Its URL,
-- storage path and natural size (so emails can give the <img> an exact
-- width and height) are all set together or all NULL.
--
-- No new policy: email_settings keeps its admin read policy, and writes
-- still go only through the service-role client after requireAdmin().

alter table public.email_settings
  add column if not exists appearance_logo_url text,
  add column if not exists appearance_logo_path text,
  add column if not exists appearance_logo_width integer,
  add column if not exists appearance_logo_height integer,
  add column if not exists appearance_logo_size text,
  add column if not exists appearance_show_brand_name boolean not null default true,
  add column if not exists appearance_header_color text,
  add column if not exists appearance_accent_color text,
  add column if not exists appearance_footer_text text,
  add column if not exists appearance_show_website_link boolean not null default false;

alter table public.email_settings drop constraint if exists email_settings_appearance_logo;
alter table public.email_settings
  add constraint email_settings_appearance_logo check (
    (appearance_logo_url is null and appearance_logo_path is null
      and appearance_logo_width is null and appearance_logo_height is null)
    or (appearance_logo_url like 'https://%'
      and appearance_logo_path like 'site-media/email-logo/%'
      and appearance_logo_width between 1 and 4000
      and appearance_logo_height between 1 and 4000)
  );

alter table public.email_settings drop constraint if exists email_settings_appearance_logo_size;
alter table public.email_settings
  add constraint email_settings_appearance_logo_size check (
    appearance_logo_size is null or appearance_logo_size in ('small', 'medium', 'large')
  );

alter table public.email_settings drop constraint if exists email_settings_appearance_colors;
alter table public.email_settings
  add constraint email_settings_appearance_colors check (
    (appearance_header_color is null or appearance_header_color ~ '^#[0-9A-Fa-f]{6}$')
    and (appearance_accent_color is null or appearance_accent_color ~ '^#[0-9A-Fa-f]{6}$')
  );

alter table public.email_settings drop constraint if exists email_settings_appearance_footer_text;
alter table public.email_settings
  add constraint email_settings_appearance_footer_text check (
    appearance_footer_text is null or char_length(appearance_footer_text) between 1 and 300
  );

comment on column public.email_settings.appearance_logo_url is
  'Email header logo (public R2 URL), or NULL for the name only.';
comment on column public.email_settings.appearance_logo_path is
  'Storage key of the logo, deleted when it is replaced or removed.';
comment on column public.email_settings.appearance_logo_width is
  'Natural width of the logo in pixels (for the <img> width/height).';
comment on column public.email_settings.appearance_logo_height is
  'Natural height of the logo in pixels.';
comment on column public.email_settings.appearance_logo_size is
  'Logo display height: small (32 px), medium (48 px) or large (64 px). NULL = medium.';
comment on column public.email_settings.appearance_show_brand_name is
  'Show the sender name beside the logo. Without a logo the name always shows.';
comment on column public.email_settings.appearance_header_color is
  'Header band and button colour (#RRGGBB). NULL = #151F33 (navy).';
comment on column public.email_settings.appearance_accent_color is
  'Colour of the label beside the name in the header (#RRGGBB). NULL = #C1832B (saffron).';
comment on column public.email_settings.appearance_footer_text is
  'Plain text added under every email''s own footer (max 300 characters). NULL = none.';
comment on column public.email_settings.appearance_show_website_link is
  'Add a link to the website under the footer.';
