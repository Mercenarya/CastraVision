# System Admin: UI fixes and functional audit

Date: 05 December 2026. No commit/push. The user subsequently approved backend
and Supabase local work, chose aggregate membership counts without quotas, and
has not yet selected a Gmail recipient. No hosted schema change is needed.

## Fixed defects

1. Dashboard registration rendered an SVG plus and a second plus in the EN/VI
   translation. Removed the text plus; preserved the icon and create navigation.
2. Company Management creation rendered an SVG plus and literal text plus.
   Removed the text plus; preserved the icon and create navigation.
3. Both company directories could show an empty page after the data shrank while
   the user was on a later page. Clamp the displayed page to the available page
   count. Both regressions were reproduced with failing tests before the fix.

## Evidence and boundaries

- System Admin component/validation suites: **20/20 PASS**.
- Shared account UI suite (`WorkflowAccount.test.jsx`): **3/3 PASS**.
- Directory request hook tests: **2/2 PASS** (25 frontend tests in total).
- Platform API/delivery unit tests: **9/9 PASS**.
- Real Auth → Django → Supabase local API/RLS acceptance: **66/66 checks PASS**.
  These are checks, not 66 separate product features. See `api-results.json`.
- Local target guard: `CastraVision-platform-test`, API `127.0.0.1:61321`;
  Docker project label verified. No hosted write, real invitation email, account
  suspension or production account/password change was performed for this audit.
- Lint/build exit 0; 20 existing lint warnings and bundle-size warning remain.
- Ruff on the audit helper and `git diff --check`: PASS.

The existing local integration harness was rerun using current application code
and the existing isolated platform database; it was not reset. Test users and
companies are disposable local fixtures. The initial extended acceptance check
expected the wrong HTTP status for revoked invitations; code inspection showed
the documented API mapping is **410**, with `INVITATION_REVOKED`. The corrected
test verifies both the status and code; application behavior was not loosened.

## Function inventory

| Function group | Result | Evidence / limit |
|---|---|---|
| Dashboard directory and aggregate cards | PASS for covered cases | Real directory API; component data rendering; tenant totals do not expose employee rosters |
| Dashboard/company create buttons | FIXED + PASS | One SVG plus, clean text; both navigate to creation form |
| Company search, account-email search, header search | PASS | Component tests; filtering is client-side and does not send a request for each character |
| Active/Inactive filters | PASS | Actual rendered rows filtered in tests |
| Sorting and pagination | PASS; pagination edge fixed | Newest, name and headcount checks; pagination reset/clamp checks |
| Company creation and input validation | PASS | Real local persistent create; concurrent same-request create returns same company; UI duplicate-slug and Gmail checks |
| Company detail and aggregate privacy | PASS | Real local detail; history and headcount; business roster/campaign payload absent |
| Edit company metadata | PASS | Name/status and notes persisted/read back; immutable slug update rejected |
| Suspend a company | PASS | UI confirmation; previously issued MM/Leader/Employee JWTs blocked at direct REST, business API and RPC |
| Reactivate a company | PASS | Business access restored with existing membership |
| Create initial/additional MM invitation | PASS | Real local invitation records; existing MM preserved |
| Send invitation | PASS locally | Delivery status sent through local SMTP; hosted Gmail delivery not tested |
| Resend invitation | Partially verified | Rapid resend rejected with 429; successful resend after cooldown was not separately exercised in this audit |
| Revoke invitation | PASS | Persisted revoked status; recipient acceptance rejected with 410 / INVITATION_REVOKED |
| Reissue after revoke | PASS | New invitation ID created |
| Recipient accepts invitation | PASS locally | Wrong recipient rejected; correct recipient receives MM membership; retry is idempotent |
| Platform events/history and read receipts | PASS | Safe metadata; real persisted read state plus UI notification interaction test |
| Platform authorization | PASS for covered roles | Anonymous denied; MM/Leader/Employee denied; System Admin cannot read tenant business profile |
| Account settings / sign-out menu | PASS for current UI locally | Browser profile write/readback, wrong password rejection, real password change, old/new login, sign-out, session restoration and local preferences verified; no hosted account changed |
| Connection check and membership counts | IMPLEMENTED + PASS | The user chose no quota. Aggregate memberships replace seat placeholders. Actual successful directory RPC yields checkedAt/databaseLatencyMs and guarded backend/database status |

## Follow-up completion after user clarification

`GET /api/platform/companies/` now adds `connectionHealth` after the existing
user-JWT directory RPC succeeds. It measures this RPC's elapsed time; there is
no extra query, no service-role probe, no SMTP send and no schema change. It is
point-in-time application connectivity, **not infrastructure uptime/CPU/RAM**.
Database failures never return a healthy status or upstream private diagnostic;
the UI clears old health on a failed refresh. Active percentages were renamed
as Active rather than implying measured operational uptime.

Company Management displays total memberships. A person in two businesses counts
twice; this is not a unique-person count or an enforced seat quota. Company
detail explicitly states no membership limit. Obsolete seat calculations and
unconfigured quota/telemetry placeholder cards were removed.

Real Chrome UI testing used a disposable local System Admin only. Saved name
and job title through the form; verified Auth metadata and `public.profiles`.
Submitted a wrong current password (rejected), then changed with the correct
password (success). Signed out, confirmed old-password login rejected and
new-password login successful. Reload restored the correct role, session and
saved name. Notification preferences persisted across tab remount and their
original value was restored. These preferences remain browser-local and do not
configure SMTP delivery. See `browser-account-results.json`.

Hosted email settings read-only preflight confirms email enabled and email
confirmation required. Public settings do not establish custom SMTP delivery.
The user answered that they do not yet know which Gmail should receive the test;
**no real Gmail message has been sent or claimed delivered**. A recipient and
receipt confirmation remain required to complete that one external check.

## How to review

Refresh the application browser. Both green buttons should show a single plus.
The integration checks above use real local data and JWTs. Frontend interactions
were exercised through component tests and the signed-in local browser workflow
described above. Screenshot export was unavailable through the browser tool's
configured filesystem roots; sanitized assertion results were recorded instead.
This report does not claim that every hosted flow has been tested.
