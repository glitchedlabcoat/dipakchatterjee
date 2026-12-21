# 05: A reports folder, with one report per prompt

**Date:** 21 December 2026, 10:35 IST · **Type:** documentation

## Prompt

> i meant a report in reports folder for chatgpt to read from it. make a report for every prompt run

## What was done

- Created `reports/` at the repository root. A `README.md` explains the naming and keeps an index, and the folder holds one self-contained report for each prompt of this session (reports 01 to 05).
- The two keep-alive heartbeat prompts (09:47 and 10:17) are not reported, because they do no work.
- Saved a standing rule in Claude Code's memory for this project. After every prompt that does work, Claude writes a report here and adds it to the index.

## Files changed

- `reports/README.md` (new)
- `reports/2026-12-21-01-session-start-and-plugins.md` (new)
- `reports/2026-12-21-02-navigation-investigation.md` (new)
- `reports/2026-12-21-03-navigation-implementation.md` (new)
- `reports/2026-12-21-04-dashboard-report.md` (new)
- `reports/2026-12-21-05-reports-folder.md` (new, this file)

## Open

- **Visibility to ChatGPT:** `reports/` is untracked, like `outputs/` and `past_sessions_dossiers/`. If ChatGPT reads the repository through GitHub, the folder has to be committed and pushed. Otherwise the files must be shared another way.
- **Release still pending, as in report 03:** apply the migration, then commit and push v1.22.0. Both wait for the owner's go-ahead.
