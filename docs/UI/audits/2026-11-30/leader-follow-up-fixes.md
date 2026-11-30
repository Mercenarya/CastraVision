# Leader search import performance and account follow-up

30 November 2026. No commit/push, dependency, backend, migration or RLS change.

## Changes

- The shared Approvals/My Proposals queue retains keyboard Enter submission and removes the Search button. Draft input, applied search, reset, export scope and pagination behavior are preserved.
- Campaign Import's two panels have a six-unit vertical gap rather than touching borders.
- Performance & Insights exposes campaign/date selection before the metric cards instead of inside a closed disclosure. It states when totals cover multiple campaigns and when a selected campaign is needed for planning allocations. It displays the matching observation count/currency and explicitly explains empty date ranges; errors remain errors. Existing measured metrics, controlled budget proposals and unavailable forecasts are preserved.
- Leader's Business Profile tab no longer includes Content review rules. Other roles' rule management behavior remains unchanged.
- Leader's Account & Security tab retains the scoped `save_profile` form and now includes the existing password form through the optional `passwordOnly` AccountSecurityTab mode. The shared password service verifies the Auth user, reauthenticates with the current password and calls Auth updateUser. No actual password was changed in these checks; integration tests mock that transport.
- Profile settings preview a public HTTPS image URL. LeaderWorkspace passes the stored `actor.avatarUrl` to LeaderLayout; the header renders it through UserAvatar rather than always showing initials. Invalid/non-HTTPS/credential-bearing URLs and image load failures use initials. Remote images use no-referrer. The explanatory text distinguishes preview from a saved profile.

## Hosted checks

Existing Leader JWT API calls for GreenStep's new campaign over 1–30 November returned 90 observations, VND 10,470,000 spend, VND 44,100,000 demo revenue, 630 conversions, ROAS 4.212034 and CPA VND 16,619.0476. Direct observation reads using the same Leader JWT matched the counts and sums. The default all-campaign query returned 333 observations, proving that a missing planning matrix is not equivalent to an empty database. All observations are synthetic demonstration data, not actual advertising results.

A publicly accessible HTTPS test image returned HTTP 200 and image content type. An own-profile `save_profile` avatar update was independently read back through `context`, then the original name/avatar were restored and read again. User ID and workspace role remained unchanged. No credentials were printed. See [leader-settings-performance-check.json](leader-settings-performance-check.json).

## Verification

47 frontend test files / 135 tests passed, covering the newly connected header photo, image fallback, role-specific Settings removal, Leader password-form integration, keyboard search for both queue scopes, visible performance controls, empty/error handling, and prior shared workflows. Lint and build passed with existing warnings. Scoped text diff checks passed.

These are component/service tests plus hosted API and RLS read-back. They do not claim an actual password-change experiment or a complete new browser walkthrough. The demo user's password and original profile were preserved.
