-- The email logo (Admin > Emails > Appearance): a switch to turn it off
-- and its alignment in the header. Additive and re-runnable.
--
-- Every email now shows a logo by default: the site's own "DC" icon (the
-- browser-tab icon, served for emails at /email-logo.png) unless an
-- administrator uploaded a different one (appearance_logo_url/_path,
-- 20261223010000_email_appearance.sql).
--
-- The running app works before this is applied: the logo is then always
-- on, at the left, and the page refuses only "off" and "centred" with a
-- message naming this file.

alter table public.email_settings
  add column if not exists appearance_logo_enabled boolean not null default true,
  add column if not exists appearance_logo_align text;

alter table public.email_settings drop constraint if exists email_settings_appearance_logo_align;
alter table public.email_settings
  add constraint email_settings_appearance_logo_align check (
    appearance_logo_align is null or appearance_logo_align in ('left', 'center')
  );

comment on column public.email_settings.appearance_logo_enabled is
  'Show a logo in the header of every email: the uploaded logo, else the site''s DC icon.';
comment on column public.email_settings.appearance_logo_align is
  'Logo position: left (beside the name) or center (above it). NULL = left.';
comment on column public.email_settings.appearance_logo_url is
  'Uploaded email logo (public R2 URL), or NULL for the site''s DC icon.';
