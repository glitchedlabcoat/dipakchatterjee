# 07: Migration applied by the owner

**Date:** 21 December 2026, 12:14 IST · **Type:** status update

## Prompt

> done, migration applied

## State

- **The owner ran the migration SQL** of `supabase/migrations/20261221000000_works_section_labels.sql` in the Supabase SQL Editor of project `utkwwtdkhqvdshbjwikm`. It adds the nullable `site_settings.works_title` and `works_heading` columns.
- **Live check:** `/` and `/notable-works` both return 200. The archive title is still "Notable Works - Janatar Dipak", which is correct while the new fields are empty.
- **Migration history:** the SQL Editor doesn't record migrations in Supabase's history table. This adds to the drift already noted in report 06, but has no effect on the site.

## Open

1. **Owner:** Settings → Sections → Posts section & archive: set the Section name to "Record of Service" and save. "Saved." confirms the columns work end to end.
2. **Owner, admin edits:**
   - Navigation Links: About → "About Dipak"; Public Life → "Notable People"; Notable Works → "Record of Service", pointing at the archive page.
   - Footer Quick Links: the same three changes.
3. **Owner:** in Search Console, run URL Inspection on `/` and `/notable-works` and request indexing.

## Files changed

`reports/2026-12-21-07-migration-applied.md` (new) and the index in `reports/README.md`. Both are local, uncommitted.
