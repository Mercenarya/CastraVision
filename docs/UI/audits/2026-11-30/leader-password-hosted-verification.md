# Leader password change — hosted verification

Verified on 2026-11-30 through the actual frontend at http://127.0.0.1:5173,
using the existing GreenStep demo Leader and the configured hosted Supabase
project. No schema, role, membership, email or application implementation changed.

## Results

| Check | Result |
| --- | --- |
| Log in with existing demo credentials | PASS |
| Submit actual Settings password form with incorrect current password | Rejected; password unchanged |
| Submit actual form with correct current password and temporary new password | PASS; UI confirmed and cleared fields |
| Independent Supabase Auth login using new password | PASS; same user ID |
| Independent login using previous password after change | Rejected: invalid_credentials |
| Django Leader context using new login JWT | HTTP 200; same user ID and Leader membership |
| Restore original password using the application's password service | PASS |
| Independent login using restored original password | PASS; same user ID |
| Login using temporary password after restoration | Rejected: invalid_credentials |

The real form called the existing changeAccountPassword service. Authentication
probes used a separate, non-persistent Supabase client. No password or token is
included in this report, printed, or written to the repository. Test credentials
were held in memory and cleared after restoration. A one-use loopback bridge used
for the isolated browser was stopped and its temporary script removed.

An initial test wait timed out because it expected the Vietnamese error while the
browser used English. The actual form correctly displayed “The current password
is incorrect.” No password change occurred during that first attempt. The final
run checked the active locale and completed the full change-and-restore cycle.

This supersedes the earlier report's limitation that password verification only
used mocked transport. This verifies password changes for the tested demo Leader;
it does not establish MFA, email delivery or session revocation behavior.
