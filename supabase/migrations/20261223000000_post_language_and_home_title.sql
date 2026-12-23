-- Bengali-first posts (SEO audit R-09) and a homepage title of its own
-- (R-06). Additive and re-runnable. The running app works before this is
-- applied: public reads use select("*") and treat a missing column as
-- its default, and an admin save that needs a new column says that this
-- database update is missing instead of failing silently.
--
-- posts.language
--   The language a post's headline and text are written in. Every
--   existing post is Bengali, so the default 'bn' is right for all of
--   them; 'en' is only for a post an admin marks as written in English.
--   It sets the lang attribute of the post's headline, text and card,
--   and og:locale (bn_IN or en_IN).
--
-- posts.title_en
--   An optional English headline an admin writes. It is shown under the
--   Bengali headline on the post page, marked lang="en". Nothing is ever
--   translated or generated: NULL shows nothing.
--
-- site_settings.home_title
--   An optional <title> for the homepage alone. NULL keeps today's
--   homepage title, the search title (site_title), which stays the
--   " - ..." suffix of every other page's title.

alter table public.posts
  add column if not exists language text not null default 'bn',
  add column if not exists title_en text;

alter table public.posts drop constraint if exists posts_language_check;
alter table public.posts
  add constraint posts_language_check check (language in ('bn', 'en'));

alter table public.posts drop constraint if exists posts_title_en_length;
alter table public.posts
  add constraint posts_title_en_length check (title_en is null or char_length(title_en) between 1 and 200);

comment on column public.posts.language is
  'Language of the headline and text: bn (Bengali, default) or en. Sets lang attributes and og:locale.';
comment on column public.posts.title_en is
  'Optional English headline written by an admin, shown under the headline with lang="en". NULL = none; never generated.';

alter table public.site_settings
  add column if not exists home_title text;

alter table public.site_settings drop constraint if exists site_settings_home_title_length;
alter table public.site_settings
  add constraint site_settings_home_title_length check (home_title is null or char_length(home_title) between 1 and 120);

comment on column public.site_settings.home_title is
  'Homepage <title> only (title.absolute). NULL = the search title (site_title), which stays the suffix of other pages.';
