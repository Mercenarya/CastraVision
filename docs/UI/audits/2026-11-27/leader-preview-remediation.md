# Leader Overview / Performance: implementation and verification status

Date: 27 November 2026. Status: reference-layout correction implemented and visually checked with isolated fixtures; hosted end-to-end acceptance remains pending.

## Correction after the two supplied reference images

The first implementation changed the page composition too far from the reference. It has been replaced with separate reference-layout views rather than a generic financial dashboard:

- Overview: scope breadcrumb, original large heading/actions, Copilot quota strip, five compact KPI cards, grouped daily-chart frame on the left, pending-content table, campaign table, fixed 320px Team/insight column on desktop.
- Performance: original header/actions, recommendation banner, three budget/ROAS cards, channel baseline/proposed bars, allocation-summary strip, directives sidebar and full-width editable variance matrix.
- Removed the extra inner page padding: the shared Leader layout already supplies the reference's 24px/32px content inset.
- Added locally scoped theme variables. No global color substitution for other roles was made.
- Kept the existing legacy preview intact as the comparison source.
- Fixed local control typography against legacy unlayered `font: inherit` styles where necessary; no broad global CSS reset was introduced.
- Existing filters are available in compact expandable controls inside the chart/allocation panels, preserving the reference's uninterrupted top-level composition.
- Save Draft and submit actions use the existing budget-proposal RPC. Invalid/unbalanced allocations are blocked; repeat Save Draft is disabled after a confirmed save until the form changes. These paths have service-fixture tests, not a hosted acceptance claim.

### Screenshot evidence

Files in `screenshots/`:

- `leader-overview-original-preview-1872.png`: original running development preview.
- `leader-overview-reference-layout-1872.png`: corrected production view components, rendered using isolated visual fixtures.
- `leader-performance-reference-layout-1872.png`: corrected production view components, rendered using isolated visual fixtures.

The visual fixture entry is `CastraView/scripts/leader-reference-check.html`. It displays an explicit fixture banner, uses a separate browser context, disables fetch and made **zero API/Supabase requests** during the capture. It is not imported into the application entry or generated production bundle. It does not establish Leader permissions, GreenStep data persistence or hosted behavior. Its review-table rows are visual fixtures; the actual application's review table continues to query the scoped proposal service.

Browser checks: desktop 1872px; narrow 390px viewport for both pages, with document width 390px and no overflowing section/header/aside. Missing daily observations retain the grouped-chart frame and an explicit unavailable message; period totals are never transformed into fabricated daily bars. Missing AI/provider quota and projected ROAS remain unavailable inside the corresponding reference panels.

Latest targeted run: **5 files, 15 tests PASS**. Lint and build pass; existing project warnings remain. New tests additionally verify balanced draft payloads, repeated-save prevention and rejection of invalid/unbalanced allocations.

## Reference verified

The running development preview at `/dashboard-preview?role=leader` was opened through the browser and inspected at a 1440 x 1000 viewport. The actual preview routing is authoritative for this task:

- Overview renders `LeaderDashboard` -> `LeaderDashboardView`.
- Performance & Insights renders `BudgetOptimizationPage`.
- The file named `LeaderPerformance.jsx` is not the component currently routed by this preview. It must not silently replace the reference.

The live Leader entry point renders `LeaderWorkspace` -> `WorkflowPerformance`. Before this change both Overview and Performance used the same compact analytics form/table. Marketing Manager uses a separate path and is not switched to the new Leader presentation.

## Difference register

| Area | Preview | Live before change | Implementation / remaining work |
| --- | --- | --- | --- |
| Overview header | Large title, scope subtitle, sync/review actions | Generic panel heading and duplicated Team strip | Added scoped header and actions; removed duplicate strip only on the two target pages |
| Overview KPIs | Five cards: campaigns, task completion, reviews, ROAS, overdue | Four financial values inside a form panel | Five cards wired to analytics and the existing task-summary API; task counters explicitly identify their all-assigned-Team scope |
| Overview body | Two-column performance/review/campaign area plus task/insight panels | Channel table only | Added channel visualization, paginated pending-content review table, searchable assigned campaigns and task panel |
| Performance header | Budget-allocation title and actions | Same generic analytics panel | Separate title, filters and CSV action |
| Performance layout | Three cards, channel distribution and recommendation column | Four cards and forms stacked vertically | Three cards and two-column layout; existing budget/recommendation workflows retained |
| Loading / failure | Illustrative preview values always present | Query panel | Hide stale analytics while loading; preserve failure versus empty state and disable export without rows |
| Dates / currency | Illustrative period and USD values | Date fields | Existing scoped date/currency contract preserved, with period shortcuts and custom dates |
| AI / quota | Hard-coded forecast, confidence, Copilot usage and anomaly values | No provider-backed equivalents | Do not reproduce unsupported claims; explicitly show missing capability and keep the existing rule-based proposal path |

## Data contracts and boundaries

- `leader/analytics/` -> `leader_workflow(analytics)`: aggregate observations by channel, single currency, scoped campaign and Team checks. No daily time series is returned by the current RPC.
- `leader/campaigns/`: scoped campaign page, including currency and baseline allocations. Selector uses the same loaded page rather than issuing another identical campaign query.
- `employee/summary/` and `employee/list/`: authoritative scoped task totals and a clearly labeled first six active-task sample. Totals are not inferred from that sample.
- `leader/proposals/`: pending ad-content page with server-side search/pagination. Review opens the selected proposal in the existing controlled review workflow.
- Existing recommendation and budget forms still create proposals through the existing service and RPC; no direct status mutation or advertising-platform execution was added.

No backend, migration, RLS, `.env`, role mapping or credential change has been made for this task. Backend/local permission is requested separately. Hosted writes are not authorized by the current task until a concrete preflight is reviewed.

## GreenStep: historical inventory only

The existing saved audit dated **23 November 2026** identifies candidate workspace `42f901f0-39d5-443b-a951-a10f55e9cddc` with:

- 3 recorded Team IDs.
- 3 campaigns.
- 13 tasks: 3 blocked, 4 in progress, 4 completed, 2 todo.
- 14 proposals: 4 approved, 7 pending, 2 revision requested, 1 rejected.
- 2 distinct task assignees in that recorded task list. This does **not** establish that the workspace has only two Employees.

These are saved historical counts, not a fresh hosted preflight. Existing task titles include repeated demo labels; no deletion or deduplication was attempted.

### Required live preflight before creating anything

1. Verify the exact active GreenStep UUID from a valid session; do not select the first similar name.
2. Inventory memberships and Team assignments without printing unnecessary personal data.
3. Determine deficits against the requested one Marketing Manager, two Leaders, six Employees, three Teams, four campaigns, twelve tasks and ten proposals.
4. Check available accounts before requesting permission to create missing identities; never reset existing passwords.
5. Inspect time-series coverage, metric provenance and import labeling. Synthetic demonstration observations must not be represented as verified business measurements. The current analytics filters `metric_provenance='observed'`; the policy for including labeled demo rows needs agreement before any seed is run.
6. Prepare an idempotent, workspace-locked plan with stable request IDs and an exact run manifest. Use business RPC transitions for proposals, reviews and task updates. Audit/notifications must be generated by those operations.
7. Submit the target UUID, counts, actors, run identifier and narrowly scoped cleanup plan for hosted approval.

## Verification performed

- Targeted Vitest run: **5 files, 13 tests passed**. Includes new screen tests and existing workflow loading, service, Employee service and Manager overview checks.
- New screen tests cover zero versus unavailable ratios, CSV data, campaign navigation, stale-request isolation, permission errors, disabled export, exact proposal navigation and search focus during refresh.
- These tests use explicit service fixtures. They do not establish hosted database persistence or RLS behavior for any real role.
- Frontend build passed after the main layout implementation; final lint/build are rerun before handoff.
- Existing preview inspected in browser. The browser currently has a different demo Marketing Manager session, not a verified GreenStep Leader session; it was not relabeled as a Leader or used as proof of Leader authorization.
- Screenshot file persistence through the browser connector rejected the workspace path. Inline preview inspection succeeded; saved before/after acceptance screenshots remain outstanding.

## Outstanding acceptance work

- Sign in with the actual GreenStep Leader session, capture before/after evidence at identical viewport/language and inspect console/network behavior.
- Check responsive layout at 1440, 1280 and 390 pixels, including long names and horizontal table scrolling.
- Verify both Leader identities and the Employee/Manager/System Admin boundaries using real session credentials, without using a service-role key as permission evidence.
- Complete daily chart / detailed output data only if backend/local extension is approved; otherwise show the honest aggregate visualization and document the difference from the preview.
- Fresh GreenStep preflight, concrete hosted approval and actual data creation have not occurred.

No commit or push performed. Existing unrelated working-tree deletions were left untouched.
