# Media safety — local acceptance and hosted handoff

Date: 04 December 2026 (Asia/Bangkok). Implementation is in the existing isolated worktree `.tmp/publish-dat`. No commit, push or hosted media DDL was performed. The primary running checkout was not replaced with code that depends on an unapplied hosted schema.

## What is implemented

- Private `media-quarantine` bucket; immutable UUID object keys; server-computed SHA-256 and byte counts; no client overwrite/read policy on quarantined objects.
- Three media tables and append-only internal processing events; JWT-scoped upload/status/access/cancel RPC/API; current Workspace/Team and tenant-active checks.
- Dedicated PostgreSQL worker role, leased atomic jobs, retry deadlines and stale-worker rejection. A concurrent cancellation cannot be resurrected by a claim.
- Central local orchestrator checks ClamAV first; a positive malware verdict is terminal before any decoder runs. Decoder has no network, database credentials or service key.
- Tesseract vie/eng, PDF page rendering and all-frame short-MP4 decoding; NudeNet320n executes with its bundled model hash verified. No paid cloud AI was called.
- CSV/XLSX import consumes only a permitted immutable asset. The trusted server parses exact verified bytes; direct user-RPC import cannot bypass scanning. Server-generated sandbox data has a separate server-only bridge.
- Proposal media links check asset purpose/campaign/state. New external media/avatar URLs are rejected; legacy external URLs remain unverified, not retroactively scanned.
- Employee/Leader/Marketing Manager share the creative upload component; both registered Manager and Leader import screens use the scan gate. Status polling does not mark upload completion as scan approval.
- Failed upload attempts are cancelled; expired uploading metadata no longer permanently occupies quota. A local-only dry-run/apply reconciler removes verified stale private objects.

## Verified results

| Layer | Actual evidence |
|---|---|
| Database | 21 files, 406 pgTAP assertions PASS; dedicated local migration reset and seed replay PASS |
| Django | Full CastraServices suite: 100 tests PASS |
| Frontend | Full suite: 62 files, 164 tests PASS with `--maxWorkers=2`; focused upload/import tests rerun after final ref cleanup |
| Worker boundaries | 10 unit tests PASS, including terminal malware verdict and 60k-text input bounds |
| Real engines | 6 container tests PASS: actual ClamAV clean/EICAR, English OCR + model inference, Vietnamese OCR, two-page PDF, intermediate video frame/audio coverage |
| Real HTTP + Auth + Storage + worker | Clean CSV allowed, preview 200 and commit 201; EICAR blocked; image text violation blocked; blocked access 409 |
| Roles | Employee owns/reads its creative; assigned Leader and Marketing Manager read it (200). Foreign Employee, nonmember and System Admin tenant access denied (403) |
| Delivery | Authorized asset access 200, signed object download 200, exact hash matches; requested TTL 60 seconds |
| Concurrency | Two simultaneous restricted-role connections claim exactly one job; concurrent cancel/claim leaves the cancelled asset cancelled |
| Cleanup | Dry-run preserves the stale fixture object; explicit local apply deletes that object and records `OBJECT_PURGED` |
| Browser | Real local Marketing Manager completed upload → scan → preview → import → history. Synthetic violating PNG displayed blocked. No console error in the checked journey |
| Quality | Ruff on new/core media Python and helpers PASS; frontend lint/build PASS with existing warnings; whitespace check PASS; Gitleaks working-tree whitelist: 64 files, 0 findings. Existing Meta API has the same 52 Ruff diagnostics before/after. See `verification.json` |

One frontend test hit the five-second timeout while full suites and Docker operations ran concurrently; its isolated rerun passed. The complete frontend suite passed with two workers. A missing test-only `waitFor` import was fixed. These are not hidden as a clean first run.

Real engine boundary tests pass an explicit antivirus fixture verdict to the decoder where appropriate; they do not alone prove the full pipeline. The separate `real-integration.json` is the actual Auth/API/Storage/ClamAV/decoder/database integration evidence. EICAR was generated inside a disposable container, never as a file in the host workspace.

The browser evidence covers the two changed Manager journeys, not every screen in all roles, full accessibility conformance or visual regression against a baseline.

## Important limits

**Visual calibration is not established.** Model inference on synthetic images is verified, but a licensed representative positive/negative corpus and per-label accuracy are not available. Every visual asset therefore stays `review_required` unless malware/text blocks it. No manual override UI was added. This is deliberately not advertised as automatic image approval.

Version 1 does not classify every sensitive category, inspect audio speech, guarantee detection of all malware, or prove legal compliance. Videos with audio are flagged as unchecked. Text matching uses the existing bounded corpus and configured brand terms. Excessive separator runs or incomplete coverage are held for review. OCR can miss unreadable text; it is not universal DLP.

Maximums: CSV/XLSX 5 MB and 2,000 import rows; PDF 10 MB/10 pages; JPEG/PNG 10 MB/20 MP; MP4 20 MB/10 seconds/300 actual decoded frames, at most 1080p. Extracted text is capped at 64,000 characters. Limit/provider failures remain inaccessible.

The orchestrator has a server-only privileged Storage key; this is a trusted service boundary. The decoder has none. Client authorization is never inferred from that key. A leaked server key or malicious database owner is outside the tenant-role guarantee. Already-issued signed URLs may work until their short expiry after access revocation.

## Independent review and fixes

The fresh-context reviewer identified four Important issues, all addressed with red/green regressions: decoder overriding ClamAV FOUND, overlapping text exceeding evaluator bounds, failed uploads exhausting quota, and the sandbox-import regression. Additional real concurrency testing found and fixed a cancel/claim resurrection race. Lease-specific spool paths prevent stale decoder results from replacing a new attempt.

## Hosted readiness and exact scope to approve

Read-only catalog preflight on project `oviqgptccjjdaaqxabwv`: all five required helpers/tables exist; no media schema/table/bucket/worker-role or migration-history conflict exists. See `hosted-preflight.json`. No hosted media migration, rehearsal, user creation or file upload was executed.

The proposed hosted DDL consists of exactly:

1. `supabase/migrations/20261203204033_media_safety_schema.sql`
2. `supabase/migrations/20261203205526_media_safety_consumption.sql`

Before applying, archive the current workflow function and ACL metadata, run the reviewed SQL rehearsal only after approval, and coordinate a maintenance window for API/frontend changes. Old import clients will be intentionally rejected after cutover. Deploy the matching code, provision the dedicated worker login through a private configuration channel, start one central Docker worker and verify hosted operations using separately approved test fixtures. Do not run a blanket `db push` over unrelated migrations or reset hosted data.

Rollback must stop new media intake/workers, restore the archived legacy workflow definition/grants with a matching old application version, and preserve the private quarantine and scan evidence. Do not expose blocked objects or silently enable unscanned imports as an automatic fallback. Removal of metadata/objects or hosted users is a separate destructive operation, not part of this handoff.

Until that cutover is approved and performed, the earlier hosted TEXT content policy remains the shared protection; the new MEDIA subsystem is local only.
