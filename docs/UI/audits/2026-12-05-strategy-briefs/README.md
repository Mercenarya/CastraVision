# GreenStep: complete Employee Strategy Reference

Date: 05 December 2026. Scope: the two existing approved strategies in workspace
`42f901f0-39d5-443b-a951-a10f55e9cddc` on hosted project
`oviqgptccjjdaaqxabwv`. The user explicitly requested persisted reference content.

## What was corrected

- GreenStep Eco had message/audience/rationale but no structured brief.
- EcoRun had a legacy approval payload. Its message/objective and the strategy's
  stored Meta/TikTok allocation were not exposed through the nested structure
  consumed by `EmployeeStrategyBrief`.
- Both now contain audience, objective, customer needs, requirements, solution,
  deliverables, message, rationale, tone, CTA, KPIs, constraints, channel allocation
  and source/provenance notes.
- Added copy/storyboard/FAQ deliverables, acceptance criteria, Employee–Leader–MM
  handoff and explicit missing product facts. No unsupported product claim was
  introduced as a verified fact. Budgets and allocations are stored demo plans;
  KPIs are definitions/targets, not claimed campaign results.

## Persistence and approval semantics

Content is in `approvals.payload.strategy.brief` and the corresponding
`strategies.generation.strategy.brief`. The legacy EcoRun payload was adapted
without deleting its original top-level fields. Its allocation is copied from
the existing `strategies.recommended_channels` (Meta 67%, TikTok 33%).

These are user-authorized **operator supplements to demo references**, not new
Marketing Manager approval decisions. Existing approval version, reviewer,
review time, status, author, campaign, Team and all other approval fields were
preserved. Original strategy columns were preserved too, except the generation
document and any database-managed update timestamp. Supplement provenance is
visible in the reference's sources and constraints.

The normal workflow forbids revising an already approved proposal; it was not
weakened. A narrowly scoped Management API transaction performed the requested
demo-data enrichment. There were no policy/schema/role/password changes. Exact
snapshot checks abort the transaction on concurrent modifications.

`before.json` preserves the original approval and strategy records. `after.json`
contains the verified readback. Existing audit triggers recorded three approval
update events (two EcoRun passes, one Eco pass). Their `actor_id` is NULL:
the operator change is not falsely attributed to a demo Marketing Manager.
No new approval/revision event was fabricated.

## Verification

- Hosted readback: both approval payloads equal their strategy generation.
- Original approval decision fields preserved: PASS for both.
- Existing Employee Lê Thu Hà: real authenticated API list includes both entries;
  both detail APIs return the exact persisted payload and approved status.
- All 13 content sections populated; each allocation totals 100%.
- Verification rerun with `--verify-only`: PASS; it performs no content writes.
- `EmployeeReferences.test.jsx`: 4/4 PASS, including EN/VI rendering and
  approved-only display. This is a component test, not a new browser screenshot.
- `npm run lint`: exit 0, 20 existing warnings.
- `npm run build`: exit 0, existing bundle-size warning.
- Ruff on the new helper: PASS. `git diff --check`: PASS.
- No commit or push.

The diagnostic Employee session was created without sending email and revoked
after read verification. No token/password/secret is stored in these artifacts.

## View the result

Employee → Strategy Reference → Refresh → Read strategy for either entry.
The list remains a compact summary; the full brief appears in the detail view.
The content is clearly labelled illustrative demo data, not validated market
research or a verified product specification.
