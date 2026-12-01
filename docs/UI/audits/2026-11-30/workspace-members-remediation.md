# Workspace Members and submitted search verification

## Changes and causes

- Personnel search directly fed each keystroke into the server query. Removed the
  overlaid search SVG and separated draft input from the applied query. Enter
  submits trimmed text and resets pagination. IME confirmation does not search.
- Applied the same shared submitted-search behavior to the shared task board,
  Employee Tasks, Employee Submissions, Leader campaigns/Meta lists, Leader
  pending reviews, and the onboarding company directory. Previously fixed
  Employee campaigns and Leader Approvals/My Proposals retain their Enter flow.
- Reviewed remaining search handlers: preview screens and locally filtered
  lists do not reload server data per keystroke. Header suggestions remain a
  separate autocomplete feature, outside table search.
- Legacy unlayered CSS styled labels as grids and inputs at full width. Removed
  the overlaid icon, replaced the recruitment checkbox with an accessible
  switch, and explicitly sized membership confirmation and Team checkboxes.
  No new CSS files or dependencies were added.
- Recruitment is now labelled as company configuration, with an explanation of
  the separate applicant directory and the save action. Disabled recruitment
  hides the company from the public applicant directory; it does not revoke
  existing members or automatically approve applicants.
- Teams are separate rows rather than concatenated names. New names are trimmed,
  empty names rejected and duplicates in the loaded Workspace list rejected
  before writing. The server remains authoritative for concurrent conflicts.
- Membership refresh retains resources only within the same user/Workspace,
  keeping settings and dialogs mounted. Background polling no longer replaces
  the whole personnel area with loading text. Query result rows are hidden while
  new filters load, preventing stale rows under a different query.
- Member assignment previously initialized only the first Team and could silently
  drop other Teams on save. It now preserves all memberships and exposes explicit
  checkboxes. Marketing Manager provisioning controls remain unavailable here.
- The embedded task area uses one Vietnamese section title, without a second
  Team assignments heading. Filter controls and Refresh tasks share a baseline.
- Dialog submits have a synchronous in-flight guard. If an invitation was saved
  but email delivery failed, retry resends that invitation instead of recreating
  it. The recipient, role and Team remain locked for that saved invitation.

## Hosted browser checks

Explicitly authorized: create one QA Team in GreenStep, save/restore recruitment,
and save an existing demo membership assignment without changing role or Teams.
Used actual frontend forms and the existing user-scoped API. No schema edits,
emails, new accounts, role changes or removals were performed.

| Check | Observed result |
| --- | --- |
| Personnel typing several partial strings | 0 requests; input retained |
| Personnel Enter search | 1 personnel request; correct single employee row |
| Task typing several partial strings | 0 task-list requests |
| Task Enter search | 1 `/api/employee/list/` request; matching T02 task |
| Embedded duplicate Team assignments heading | Absent |
| Refresh task/input bottom alignment | 0 px difference at desktop viewport |
| Create Team through modal | One persisted Team, dialog closed, visible in list |
| Save recruitment through UI | New setting persisted; company found when enabled |
| Restore recruitment | Original flag and public description restored and reread |
| Save existing Employee assignment | Role and complete Team list unchanged; dialog closed |
| Read requests/invitations | 0 requests and 8 invitations at verification time |

The retained QA Team is `QA — Workspace Members 30-11`, ID
`e8a3c63b-6615-4ac5-99d9-abe9d78fccfe`. Existing Teams were not renamed or removed.
The original GreenStep recruitment flag was false and was restored to false.

An initial resource-count probe looked for `/employee/tasks/`; the actual endpoint
is `/employee/list/`. The final probe used that endpoint and observed one request
after Enter. Pending resource timings were allowed to complete before counting.

## Coverage and limits

Regression tests cover personnel Enter search, recruitment payload, duplicate
Team prevention, multi-Team preservation, shared task searches, IME Enter,
company search, Leader campaigns, saved-invitation email retry, request approval
payload, explicit membership-removal confirmation, background refresh and scope
isolation. Email/review/removal mutations in these tests use mocked services.

Hosted request approval/rejection, sending/resending invitation emails and member
removal were not executed: there were no pending requests and those writes were
outside the approved verification scope. Existing invitation list reads do not
prove delivery to Gmail. No new task was created on hosted during this check.

## Final checks

- Full frontend suite: 54 files, 150 tests PASS.
- `npm run lint`: exit 0; 18 existing warnings, no new warnings.
- `npm run build`: exit 0; existing large-bundle warning remains.
- `git diff --check` on the frontend and this report: PASS.
- No commit, push, backend/schema changes or dependency installation.
