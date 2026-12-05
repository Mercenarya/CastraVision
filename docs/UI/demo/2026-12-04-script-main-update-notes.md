# Demo script update against main

Updated on 4 December 2026 (Asia/Bangkok).

## Git integration

- Fast-forwarded `main` from `b9543b4` to `origin/main` at `afef891`.
- Incoming commits: `ead9b8c` (removed demonstration fallback data), `afef891` (Meta API accessibility).
- Tracked files had no local modifications; checked incoming paths against untracked paths and found no collisions. Existing untracked files were preserved. No commit, push or reset.

## Read-only hosted check

Project: `oviqgptccjjdaaqxabwv`. Workspace: GreenStep Việt Nam — Demo, `42f901f0-39d5-443b-a951-a10f55e9cddc`.

Admin API reads confirmed 2 campaigns, 2 tasks, 2 strategies, 3 approvals, 4 performance rows, 2 competitor entries and 1 report metadata row. These reads do not establish per-role UI access or successful report downloads. No hosted writes were made for this task.

Primary campaign is EcoRun Q4 (`83c9b13d-dd09-4b99-a3e7-52d379609349`), with a 45,000,000 VND planned budget. Performance dates are 1–4 December 2026, not the November dates used in the older script. Aggregate spend is 6,050,000 VND, revenue 29,400,000 VND, conversions 70, ROAS 4.8595 and CPA approximately 86,428.57 VND. Values are seeded illustrative metrics, not verified external advertising outcomes.

The pending budget proposes 30,000,000 → 35,000,000 VND (16.67%). It is not an above-20% escalation example. The Leader authored it, so it also must not be used to demonstrate self-approval.

There is no prepared revision-requested proposal or completed task in this snapshot. The script now distinguishes the new proposal A from the pre-existing pending TikTok proposal B, and makes the full revision loop an optional final follow-up. Competitor rows currently contain names and short summaries, without source URLs/dates in those summaries; they must not be presented as verified public research.

## Checks run on this checkout

- `npm run lint`: exit 0, existing warnings remain.
- `npm run build`: exit 0, bundle-size warning remains.
- Three selected Vitest files (auth refresh, global loading dialog, Leader settings): 8/8 passed.
- `manage.py test CastraServices.test_meta_two_way_sync --noinput`: 12/12 passed. These provider-oriented tests use mocked requests; they do not prove successful live Meta operations.
- `git diff --check`: passed.

The old 18/28 E2E checklist belongs to its stated earlier baseline and was not relabelled as a fresh result. No full hosted E2E run, real Meta mutation, AI call, data reset or account change was performed during this script update.
