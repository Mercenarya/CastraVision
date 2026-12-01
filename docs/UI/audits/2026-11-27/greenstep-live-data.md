# GreenStep hosted Leader demonstration

This file supplements `leader-preview-remediation.md`. Its earlier statements that hosted writes had not been authorized and daily observations were unavailable describe the earlier checkpoint, not the current implementation.

## Approved scope

- Project: `oviqgptccjjdaaqxabwv`.
- Workspace: `42f901f0-39d5-443b-a951-a10f55e9cddc` — GreenStep Việt Nam — Demo.
- User explicitly requested persisted hosted demonstration data and approved one additional Leader and four additional Employees.
- Existing account credentials, unrelated workspaces and the existing non-demo H.derma campaign must not be modified.
- No schema changes, backend edits, commit or push.

## Data and access path

`CastraView/scripts/seed_greenstep_leader_views.py` locks execution to the project and workspace above. Its default mode is read-only. New Auth identities use the existing management connection; business records use verified user JWTs through existing APIs/RPCs. No service credential is embedded in frontend code.

The new Leader belongs only to Research. New Employees are assigned to Content (two), Advertising (one) and Research (one). The existing Leader's three Team assignments remain intact.

The new campaign has a VND 90,000,000 planning budget across Meta, Google Ads and TikTok. Imported demo observations fill missing daily/channel cells in the four demo campaigns for 29 October–27 November 2026. Existing filled cells are skipped. These are **synthetic teaching observations persisted in the real database**, not verified advertising results. Their source filenames and the live interface explicitly disclose this distinction.

Proposal/task fixtures exercise draft, pending, revision/resubmission/approval, rejection, completion and overdue states through the existing workflow. Audit entries and notifications come from those operations, not fabricated audit inserts.

## Frontend

The daily chart now reads `campaign_performance` through the logged-in Supabase client and RLS. Filters include workspace, assigned Teams, currency, campaign, date bounds and observed-row provenance. Pagination is bounded; oversized or denied queries fail visibly rather than displaying partial totals. CPA and ROAS are computed from summed raw measures, with undefined denominators shown as unavailable.

The existing analytics RPC remains the source of aggregate cards. The chart does not invent daily values from period aggregates. Copilot quota and projected ROAS remain unconfigured.

## Private demo credentials

New credentials are encrypted with Windows DPAPI in `docs/UI/.tmp/greenstep-leader-20261127.bin`; Git ignores this path. They are not included in the audit JSON files or this document. The same Windows user can display them locally with:

```powershell
.\.venv\Scripts\python.exe -X utf8 CastraView\scripts\seed_greenstep_leader_views.py --confirm-workspace 42f901f0-39d5-443b-a951-a10f55e9cddc --show-demo-logins
```

Do not copy this output into Git or public logs. The command only decrypts local demo login details; it does not write to Supabase.

## Verification

Hosted read-back confirmed:

| Item | Final count |
| --- | ---: |
| Marketing Managers | 1 |
| Leaders | 2 |
| Employees | 6 |
| Teams | 3 |
| Campaigns visible to the original Leader | 5 |
| Tasks | 21 |
| Performance observations, 29 October–27 November | 270 |
| Distinct observation dates | 30 |

There are four demo campaigns with observations and one existing non-demo campaign left untouched. The run added 210 performance observations; replayed imports returned `reused=true` without increasing that total. Nine zero-conversion observations exercise unavailable CPA handling.

Both the API campaign read and a direct RLS-protected performance query rejected/filtered the Content campaign for the Research-only Leader. An isolated login with that Leader displayed only Research and its two existing campaigns. An isolated Employee 3 login displayed the assigned task, own pending proposal and Content Team campaigns.

- Actual GreenStep Leader login in an isolated browser context; no preview or mocked fetch responses.
- Overview displayed five scoped campaigns, persisted task totals, pending proposals and daily chart bars from the hosted database.
- Performance displayed the new campaign's VND 90,000,000 budget, three channel baselines, measured ROAS and editable variance matrix.
- Targeted frontend checks: six test files, 19 tests passed. Lint and production build passed; pre-existing lint and bundle-size warnings remain.
- Hosted counts and isolation results are recorded separately in `greenstep-leader-hosted-seed.json`.

A transient `AUTH_UNAVAILABLE` / HTTP 503 occurred during the first verification attempt. A subsequent login/read succeeded. The seed helper only retries this specific pre-operation authentication failure; it does not retry arbitrary failed writes. This task does not establish continuous hosted service availability.

The browser connector refused to persist screenshots to this workspace path. Inline screenshot inspection and live DOM checks succeeded; no saved screenshot is claimed.
