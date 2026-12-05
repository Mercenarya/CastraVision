# Plan: docs/UI/plans/2026-12-04-media-safety-implementation.md

Execution: sequential in existing isolated worktree .tmp/publish-dat. No commit/push.
Ruling: Keep existing staged cutover documentation untouched. Copy only media task files to the primary checkout after verification.
Pre-flight: Task 1 RPC contract feeds Tasks 2/4/5; task 3 ScanResult feeds task 4; task 2 routes feed task 6.
Ruling: Visual detection remains review-required pending calibrated corpus; do not manufacture accuracy evidence.

Local baseline: 20 files/382 tests before media. New schema/permissions + consumption: 21 files/406 tests PASS before final fixes. Backend 98 tests PASS; frontend 62 files/164 tests PASS before Manager import wiring fix. Real HTTP integration: clean CSV allowed + preview 200 + commit 201; EICAR and OCR image blocked; blocked downloads 409; cross-user/nonmember/System Admin 403. Reset/replay of dedicated stack PASS.
Ruling: Only the networked orchestrator has server Storage credentials; decoder has no network or credentials. PostgreSQL worker uses a dedicated narrow role. Storage service key is a trusted orchestrator boundary, not a tenant authorization source.
Final reviewer found 4 Important issues: terminal Clam verdict, oversized overlap, failed-upload quota, legacy sandbox import. Regression tests written and fixes in progress; no Critical finding.

Final: all four Important reviewer findings fixed with RED→GREEN regressions. Full backend 100 tests and frontend 62 files/164 tests PASS. No Critical findings. Additional cancel/claim regression reproduced the issue and passed after the SQL update-state predicate fix.
Final: dedicated final reset/replay PASS, followed by all 21 DB files/406 assertions PASS. Real full integration, signed access, double-claim race, cancel/claim race and dry-run/apply cleanup rerun successfully after that reset.
Final: worker 10 unit tests and 6 real container-engine tests PASS. Frontend lint/build PASS with pre-existing warnings. New/core media Python/helpers Ruff PASS. Meta API retains the same 52 pre-existing Ruff diagnostics; no broad formatting was applied. Whitespace PASS and scoped redacted Gitleaks 0 findings; no Git-history/.env scan performed.
Ruling: The primary checkout receives documentation/evidence only until hosted media cutover is approved. This refines the earlier copy-after-verification note: shipping code against unapplied hosted schema would break imports. Cost: the local implementation stays in the isolated worktree for now.
Final: independent review completed; no additional Minor findings were recorded. Visual calibration and exhaustive all-role GUI testing remain explicitly unclaimed. No commit/push, hosted media DDL or hosted media test data writes.
