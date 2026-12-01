# Marketing Manager: live audit and remediation

Date: 2026-11-30. Workspace: GreenStep Việt Nam — Demo (`42f901f0-39d5-443b-a951-a10f55e9cddc`).

The application is running on `http://127.0.0.1:5173/` with Django on port 8000. Verified with the existing demo Marketing Manager and, for workflow/cross-role checks, existing Leader/Employee accounts. Passwords, tokens and environment files are excluded from this report. No commit/push, hosted migration, email, external ad write or role/password change was performed in this audit.

## Interpretation

There are **12 main navigation entries**. Eleven rendered successfully with live workspace data or explicit supported states. Meta Ads is blocked for a real connector defect. Rendering a page is not proof that every button or external service works; the table records exactly what was exercised.

| Area | Evidence and result | Limit |
|---|---|---|
| Overview | Browser renders November data and role counts; one campaign's 90 performance rows were independently summed through caller-JWT RLS reads and matched analytics. Spend 10,470,000 VND, revenue 44,100,000 VND, conversions 630, ROAS 4.21203438. | These persisted observations are **synthetic demo data**, not actual advertising outcomes. All-workspace dashboard: 333 rows at initial check. |
| Workspace Members | API/browser show 9 memberships, 7 Teams, 0 pending requests, 8 invitations. Prior same-day browser checks created one QA Team, saved/restored recruitment settings and preserved a member's multiple-Team assignment. | No fresh Gmail delivery/acceptance, member removal or role change was performed here. See [personnel evidence](workspace-members-remediation.md). |
| Role Management | Fixed live route using demo member fixtures and fallback counts 3/4/7. Browser now reads **1 Marketing Manager, 2 Leaders, 6 Employees**. True zero remains zero; loading/error does not show samples. Actual workspace ID is used in export. | Matrix is documentation of scoped rules, not an authorization mechanism. API/RLS remains authoritative. Role changes occur through personnel workflows, not this read-only page. |
| Approvals | Created one separate QA Leader content proposal, Manager requested revision, Leader revised/resubmitted, Manager approved. Fresh read: approved, five history entries. Browser audit details show the pending→approved transition for this exact proposal. | Existing presentation proposals were not consumed. This test does not prove every strategy/budget/rejection/escalation branch; no external ad is published. |
| Meta Ads | Found global-account reads, fabricated local fallback/products and unconditional live success. Quarantined legacy HTTP handlers; read/write return explicit 503; browser has no H.derma fallback or Live badge and creation is disabled. | **Not operational.** Requires a verified workspace-scoped connection. User confirmed account authorization and requested [design preparation](../../specs/2026-11-30-workspace-meta-connection.md); hosted schema is not approved by that answer. |
| Audit Log | Caller-JWT read works; browser detail displays exact QA transition. Browser CSV export produced a 65,549-byte CSV at verification. Fixed entity text filter to query on keyboard Enter, with input kept mounted; quick-filter buttons synchronize draft text. | No UPDATE/DELETE or sensitive payload exposure added. Export size changes as audit rows grow. |
| Budget & ROAS | Page renders scoped observations and per-channel arithmetic. Actual API aggregate was compared to raw performance rows. | Rule-based allocation suggestions are not provider forecasts. No new budget proposal or external budget change was exercised in this audit. |
| Reports | Created and persisted CSV (408 bytes) and actual PDF (18,420 bytes), downloaded both again and compared bytes. CSV parsed with expected metrics; PDF has `%PDF-` and EOF markers. Browser download button also produced a PDF Blob with matching size/magic. Leader/Employee company-report requests return 403. | Structural PDF verification, not a pixel review of every glyph. No report-email feature is claimed. |
| Competitor Insights | Added **three actual company profiles** with six sourced observations, three sample products/prices and three explicitly labeled manual implications. Supabase API fresh read and real browser render verified; Allbirds editor save tested through the UI. | Public manual research, not automated tracking or private competitor ad metrics. Old hypothetical demo competitors were preserved and remain labeled unresearched. |
| Campaign Import | Existing persisted import history renders. A one-row CSV preview returned row_count=1 and error_count=0 without writing another batch. | No new commit/import batch was written in this audit to avoid contaminating demo performance totals. |
| Content Studio | Manual editor route renders; separate QA content persisted and completed the actual review/revision/approval API workflow. | Paid AI generation not called; editing is not evidence of a working external AI provider. |
| Settings | Business profile and editable internal Brand Safety rules read successfully. Existing shared account security/avatar functionality and tests retained. | Manager password was not changed here. Notification preferences currently persist only in browser localStorage and are **not consumed by server delivery**; wording now states this limit explicitly. This is not a completed server-side preferences feature. |

## Changes and persistence

- Competitor research uses the existing `public.competitor_insights.summary` TEXT field as bounded versioned JSON: observation date, official website, market/positioning, products, currency, source URLs, evidence basis and manual implications. No schema change was necessary.
- POST/PATCH runs under verified Marketing Manager identity and forwards the caller JWT. `workspace_id` and `created_by` come from authentication, never client fields. PATCH filters both row ID and verified workspace; missing/other-tenant row returns 404. Legacy free text is not upgraded into verified evidence automatically.
- Backend rejects unsupported fields/metrics, missing evidence, unsafe source URLs, future dates, invalid currencies, negative/nonfinite prices and oversized profiles. No URL is fetched by the API. React escapes text and only renders HTTPS links.
- Added API-authorized PATCH and frontend research editor; Enter applies the page-local competitor search. Workspace changes unmount the editor and discard stale data. Save errors retain the draft.
- Role counts, permissions wording/export failure messages and actual workspace export metadata corrected; no permission policy weakened.
- Quarantined Meta provider after authorization checks. It cannot be enabled with a client/environment flag. This is deliberate loss of the unsafe fallback, not proof of completed Meta integration.

Additive hosted rows: three sourced competitors, two reports, one QA content proposal (plus related workflow/history/audit/notifications). No existing presentation record was reset or deleted. `QA — Kiểm chứng Marketing Manager 30-11` ends approved. Report IDs, proposal ID and raw-read verification are in [machine-readable evidence](manager-live-acceptance.json).

## Public research provenance

Observed 2026-11-30, summarized manually from official sources:

- [Biti's corporate page](https://bitis.com.vn/pages/corporate/) and [Hunter EZ Fit product](https://bitis.com.vn/products/giay-the-thao-biti-s-hunter-nam-ez-fit-mau-den-hsm014700den): sample listed price **930,000 VND** including VAT; the fashion positioning/material statements are attributed to the company.
- [Ananas Basas listing](https://ananas.vn/product-list/?attribute=basas&category=&gender=) and [ADI001 insole](https://ananas.vn/product-detail/adi001/): sample Basas Evergreen Low Top **580,000 VND**; a recycled-foam insole claim is not generalized to every shoe.
- [Allbirds Cruiser US product](https://www.allbirds.com/products/mens-cruiser-medium-grey): displayed **105 USD**, final sale; material descriptions are company claims. Stock depends on variant. No currency conversion or direct price-ranking is inferred.

These are point-in-time product observations, not brand average prices, market share, ad spend, revenue or CPA/ROAS. Website price/availability can change. Public research fixture: [source data](../../demo/greenstep-public-competitors-20261130.json).

## Reproduction and test boundaries

- `CastraView/scripts/seed_greenstep_public_competitors.py`: read-only by default; `--apply` adds only approved scoped public research and performs a readback. Existing differing sourced data is preserved for review.
- `CastraView/scripts/verify_manager_audit.py --apply`: additive, deterministic QA IDs; user JWTs only. It must be reviewed before reuse. Do not remove demo labels or turn synthetic observations into performance claims.
- Fresh backend suite: **39 tests PASS** across research, Manager tools/reporting, membership, Leader, Brand Safety and Employee API tests. These are isolated Django tests with mocked external clients, not a fresh local Supabase integration run.
- Final frontend suite: **156 tests / 58 files PASS** after all code edits, including Audit Log keyboard search and Meta unavailable-state regression tests.
- Auth security: **12/12 PASS**. Membership/onboarding service contracts: **11/11 PASS**.
- Ruff passes for the new research/guard/API/tests and new audit scripts. Legacy `meta_ads_api.py` retains pre-existing formatting/type/lint issues outside the narrow quarantine change; do not interpret the scoped Ruff result as a clean full-repo lint.
- Docker daemon is unavailable at final audit time. No local Supabase reset/migration/email integration test was run. Hosted request/response and RLS read checks above are actual API calls, not mocks.
- Final `npm run lint`: PASS with 18 existing warnings. `npm run build`: PASS; existing large JavaScript bundle warning remains (~1.26 MB before gzip). Scoped Gitleaks scan of the 25 named task files: **0 findings**; no environment files or history were read/scanned. `git diff --check`: PASS (Windows LF/CRLF notice only).

Remaining acceptance work is explicit: workspace-specific Meta implementation and deployment approval; actual SMTP/Gmail invitation delivery; server-consumed notification preferences; destructive membership and every unexercised budget/strategy branch. This report does not claim all subfunctions are production-ready.
