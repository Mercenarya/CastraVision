# Internal Media Safety Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Execute sequentially; do not delegate without separate authorization.

**Goal:** Quarantine uploaded files until internal malware, OCR and scoped visual checks finish, with enforceable tenant permissions and visible results.

**Architecture:** Shared Supabase stores private objects, immutable asset metadata and leased jobs. Django authorizes user operations using the caller's JWT; a central self-hosted worker scans asynchronously. PostgreSQL owns authorization and state transitions, while isolated decoder processes never receive Supabase credentials.

**Tech Stack:** Existing Django/React/Supabase; separate Python worker image with ClamAV, Tesseract 5 (vie/eng), FFmpeg/ffprobe, Pillow, PDF renderer and NudeNet 320n/ONNX. Resolve available versions, licenses and model SHA-256 into a worker-specific pinned manifest before installation; do not change the application's unrelated dependency pins.

**Spec:** `docs/UI/specs/2026-12-04-media-safety-assessment.md`, version 1 approved by the user on 04 December 2026, including backend, Supabase local, worker/container and required dependencies. Hosted media schema remains separately gated.

## Execution status — 04 December 2026

The checklist below preserves the original requested verification depth; unchecked individual cases are not represented as passing. The actual acceptance matrix and limitations are authoritative in `docs/UI/audits/2026-12-04/media-safety/README.md` and `verification.json`.

- [x] Tasks 1–2: local database/RLS/job contract and authenticated quarantine API implemented; full 406-assertion database suite passes after final clean reset.
- [x] Tasks 3–4: pinned internal engines, credential-free decoder, bounded orchestrator, actual OCR/ClamAV and leased-worker pipeline tested.
- [x] Tasks 5–6: import/creative guards and registered Manager/Leader upload screens connected; full backend/frontend regression suites pass.
- [x] Task 7: reproducible guarded local helpers, sanitized evidence, hosted read-only preflight and rollout/rollback documentation prepared.
- [ ] Positive/negative visual corpus calibration and per-category effectiveness measurement: not established. All visual media remain held; no auto-release or manual override was added.
- [ ] Full graphical journeys for every role, all accessibility/visual baselines and every UI timer/race permutation from the original checklist: not claimed. Real API role tests and the two changed Manager browser journeys are recorded instead.
- [ ] Hosted media rollout: awaiting separate user approval; do not infer it from local acceptance.

Actual CLI-created migrations are `20261203204033_media_safety_schema.sql` and `20261203205526_media_safety_consumption.sql` (UTC timestamps). They supersede the draft three-file/date placeholders below; the schema migration also contains the RPCs. No commit/push was made. Do not run the draft commit instructions.

## Global Constraints

- No paid cloud AI or external content-processing provider. Hosted Supabase remains the shared data store.
- No `.env` reads, edits or credential output; runtime configuration comes through the process environment or the existing application settings boundary.
- CSV/XLSX maximum 5,000,000 bytes and existing 2,000-row import limit; PDF 10,000,000 bytes/10 pages; JPEG/PNG 10,000,000 bytes/20 megapixels.
- MP4 maximum 20,000,000 bytes, 10 seconds and 300 decoded frames. Inspect every decoded frame within the limit. Audio is not inspected in version 1 and requires review.
- One CPU media job at a time. Oversized, unsupported, stale-signature, timeout, unavailable-model and incomplete-scan cases must never become `allowed`.
- Detection scope is malware, readable text rules and selected exposed-body labels; do not claim universal sensitive-content detection or legal compliance.
- External URLs are not scanned assets. No unrestricted URL downloader or public bucket.
- Keep current role mapping: database `admin` = Marketing Manager, `manager` = Leader, `member` = Employee. System Admin gets no tenant media access merely from its platform role.
- Modify only the files needed for this subsystem. No redesign, repository-wide formatting, unrelated Meta schema change, hosted reset or history rewrite.
- No commits/pushes during this implementation without a current explicit Git instruction.

## Review Focus

1. Bytes can change after validation: hash/version binding must hold from upload through scan, proposal linking and import consumption (Tasks 1, 2, 5).
2. Tenant membership or policy can change during a long job: recheck current authorization and policy revision before access/linking; stale policy requires rescan (Tasks 1, 4, 5).
3. Upload succeeds while DB finalization fails: incomplete assets stay inaccessible and reconciliation removes only verified orphan objects (Tasks 2, 4).
4. Compressed/decoded content exceeds declared size or video metadata lies: bound decompression, total pixels, actual frame count and process lifetime (Task 3).
5. Worker lease expires and another worker takes over: stale workers cannot publish results or replace a newer decision (Tasks 1, 4).

## Task 1 — Database contract, quarantine and authorization

**Files:** Create `supabase/migrations/20261204090000_media_safety_schema.sql`, `supabase/migrations/20261204090001_media_safety_rpc.sql`, `supabase/tests/18_media_safety.test.sql`.

**Interfaces:**

- Tables: `public.media_assets`, `public.media_scan_jobs`, `public.media_scan_findings`; private helpers in `media_private`.
- Asset includes UUID, workspace/team/campaign, uploader, purpose (`creative`, `campaign_import`, `avatar`), original filename, immutable object key, declared/detected MIME, expected/verified byte size and SHA-256, policy revision, timestamps and state.
- States: `uploading -> queued -> scanning -> allowed | blocked | review_required | error`; retries `error -> queued` are server controlled. Never transition directly from uploading to allowed.
- Jobs include asset version, attempt count, random lease token, lease expiry, worker ID, next attempt and bounded error code. Findings include rule/provider/version, severity, confidence, page/frame/timecode and coverage; no full OCR text or raw sensitive content.
- User RPC `media_asset_command(p_workspace_id uuid, p_command text, p_data jsonb) returns jsonb`: `begin`, `finalize`, `list`, `detail`, `cancel`, `authorize_use`. Identity is always `auth.uid()`; IDs provided by clients do not establish permission.
- Worker RPCs: `media_claim_job(p_worker_id text)`, `media_finish_job(p_job_id uuid,p_lease_token uuid,p_result jsonb)` and `media_fail_job(p_job_id uuid,p_lease_token uuid,p_code text)`. EXECUTE only for a dedicated server worker role, never `anon`/`authenticated`.
- Storage bucket `media-quarantine` is private. No user SELECT/UPDATE/DELETE on quarantined objects and no client-overwrite path. Upload uses Django's authenticated server bridge rather than reusable client upload credentials.

- [ ] Write JWT/`authenticated` tests for each tenant role, two Teams/two workspaces, inactive tenant, removed membership, unconfirmed user, client-forged uploader/status/hash and System Admin lacking tenant membership. Expect explicit denial without rows or audit effects.
- [ ] Run the isolated local stack tests and record the initial failures.
- [ ] Implement SECURITY DEFINER RPCs with empty `search_path`, fully qualified objects, explicit EXECUTE grants, bounded payloads and existing `workflow_private.require_team`/active-tenant helpers after verifying their role semantics. Employee can manage own assets; Leader assigned Team assets; Marketing Manager own workspace assets. Avatar assets are owner-only and remain bound to a valid workspace for this version.
- [ ] Add atomic claim via row locking/SKIP LOCKED, at most three attempts, 180-second lease with heartbeat, and lease-token compare-and-swap completion. Expired/stale workers cannot finish. `authorize_use` checks current policy revision, exact hash, state and role/Team every time.
- [ ] Add append-only media audit events with separate actor and worker identity, never forged user IDs; verify failed transactions produce no success events.
- [ ] Test orphan/incomplete metadata, expired lease takeover, duplicate finalize, stale policy, cancelled job, stale completion, direct table writes and Storage access. Rerun all pgTAP files, not just the new file.

## Task 2 — Authenticated upload and access APIs

**Files:** Create `CastraServices/media_api.py`, `CastraServices/media_storage.py`, `CastraServices/media_contract.py`, `CastraServices/test_media_api.py`; modify `CastraServices/urls.py` only for media routes.

**Interfaces:**

- `POST /api/media/assets/`: multipart file + purpose + teamId + campaignId when required. Returns `202 {assetId,state,version}` after immutable quarantine upload and successful finalization.
- `GET /api/media/assets/?campaignId=...` and `GET /api/media/assets/<uuid>/`: only permitted sanitized metadata/findings; list pagination limit 50.
- `POST /api/media/assets/<uuid>/access/`: current JWT authorization, exact asset version, `allowed` state; returns a signed URL with TTL 60 seconds. Quarantine/error/review returns `409 MEDIA_NOT_ALLOWED`.
- `media_storage.put_quarantine(asset_id, version, stream)` returns object key, byte size and server-computed hash. Stream with byte limit; never concatenate a user filename into a filesystem/object path. Privileged storage client remains server-only and is not used to decide user authorization.

- [ ] Add failing tests for missing JWT, spoofed workspace, cross-Team asset ID, excessive bytes, partial upload, DB failure after object creation and attempts to access non-allowed assets.
- [ ] Implement streaming size/hash calculation and cheap magic/extension checks. Malware scanning precedes expensive document/media decoding. CSV must pass bounded UTF-8/text validation; XLSX ZIP is recognized as one specific allowed format, not a general archive bypass.
- [ ] Use server-generated UUID object keys and `upsert=false`. On Storage/DB disagreement leave state inaccessible; safe cleanup must confirm the object belongs to the failed attempt.
- [ ] Add rate/resource limits: five queued assets per uploader and fifty per workspace, transactionally enforced at begin; return `429` without storing another object. No reliance on Django's per-process cache for these limits.
- [ ] Run API tests with user JWT forwarding and local Storage integration. Confirm access TTL, old URL expiry and documented inability to revoke an already issued URL instantly.

## Task 3 — Isolated scanner engines and truthful coverage

**Files:** Create `workers/media/Dockerfile`, `workers/media/requirements.txt`, `workers/media/model-manifest.json`, `workers/media/THIRD_PARTY_NOTICES.md`, `workers/media/scanners.py`, `workers/media/limits.py`, `workers/media/tests/test_scanners.py`, `workers/media/tests/test_real_engines.py`, `compose.media.yml`.

**Interfaces:** `scan_file(path, declared_type, policy_fields) -> ScanResult`; result contains detected MIME, verified size/hash, engine/model versions, completed stages, coverage, findings and error code. It contains no database credentials, signed URLs or arbitrary callable commands.

- [ ] Add failing unit tests for unsupported magic, MIME mismatch, image pixel limit, XLSX expanded byte/member limits, PDF page limit/encryption/embedded attachment or active content, lying MP4 metadata, frame 301, audio, timeout and unavailable provider.
- [ ] Pin actual installable versions/image digests/model SHA in the manifest; record NudeNet AGPL notice and dependency licenses. Download only from recorded upstream sources. Do not fabricate version numbers or model accuracy.
- [ ] Configure ClamAV on a private container network with no host-published port; require VERSION response and signature age at most 48 hours. `FOUND` blocks, `ERROR`, size-limit or stale signature prevents release. Use bounded INSTREAM transport, no filename shell interpolation.
- [ ] OCR JPEG/PNG and rendered PDF pages using Tesseract vie+eng. Bound per-page OCR to 15 seconds, total extracted text to 64,000 characters and total job to 120 seconds. OCR confidence/coverage uncertainty means review, not proof that no text exists.
- [ ] Run NudeNet320n against each image/rendered page/video frame. Initially any selected exposed-body finding at score >=0.20 requires review; this is a conservative routing value, not a validated accuracy threshold. No automatic visual block based on this uncalibrated threshold. Until calibration evidence is approved, visual assets cannot be auto-released; negative detections alone do not prove safety.
- [ ] Decode all frames in allowed MP4s, cap actual decoded count at 300, record scanned frame count/timecodes; any unprocessed frame, audio track or limit violation requires review. Restrict decoder protocols to local files, with network disabled, read-only container filesystem, dropped capabilities, non-root user and bounded CPU/RAM/PIDs/temp space.
- [ ] Real engine checks: EICAR generated only inside disposable test container; clean file; synthetic English/Vietnamese prohibited-text images; two-page PDF; short video with text on a single intermediate frame; audio video; corrupt/oversized fixtures. Assert actual engine versions and coverage. Mock tests are reported separately.
- [ ] Add a sourced, authorized visual evaluation corpus and per-label false-positive/false-negative report. If suitable positive samples are unavailable, report that limitation and keep `review_required`; do not invent a successful recognition benchmark.

## Task 4 — Central worker, policy evaluation and recovery

**Files:** Create `workers/media/main.py`, `workers/media/repository.py`, `workers/media/tests/test_worker.py`, `CastraServices/management/commands/run_media_worker.py`; extend `compose.media.yml` and the local RPC test only as needed.

**Interfaces:** `process_one(repository, scanner, worker_id) -> bool` claims one job, downloads exact private version, verifies hash, invokes isolated engines, evaluates OCR through the authoritative database text rules, and commits a lease-bound decision.

- [ ] Write failing tests for altered bytes, duplicate delivery, worker death, missing signature/model, policy revision changed mid-job, removed uploader and stale lease completion.
- [ ] Implement a networked orchestrator with narrowly scoped worker credentials; decoder/scanner child containers receive only job files and bounded JSON input/output, not credentials. No Docker socket inside a decoder container. Dedicated worker role may read quarantine and perform only worker RPCs; do not grant broad client data access.
- [ ] Add worker-only `media_assess_text(p_job_id,p_lease_token,p_fields)` in the RPC migration, reusing the existing evaluator and current workspace rules after lease verification. Do not store or forward full OCR as public findings. Truncate/overflow routes to review rather than silently scanning a prefix.
- [ ] Decision precedence: malware/text block -> blocked; uncertainty/unsupported coverage/uncalibrated visual -> review_required; scanner operational failure -> error; only complete checks under a current policy can yield allowed. There is no manual override UI or malware override in this version.
- [ ] Add safe retries with 30/120/300-second delays and max three attempts; terminal error remains inaccessible. Reconcile stale uploading assets older than one hour and verified orphans in dry-run by default; do not remove accepted user data.
- [ ] Integration test actual local queue + Storage + worker, including two simultaneous claimants and stale lease rejection. Measure image/PDF/video runtimes, peak memory and queue throughput; avoid fixed performance promises.

## Task 5 — Close existing import, proposal and URL bypasses

**Files:** Modify `CastraServices/campaign_api.py`, `CastraServices/leader_workflow_api.py`, `CastraServices/meta_ads_api.py`; create `CastraServices/test_media_consumption.py`, `supabase/migrations/20261204090002_media_safety_consumption.sql`; extend `18_media_safety.test.sql`.

**Interfaces:** `authorize_use` returns exact object/version/purpose under current authorization. Imports consume `assetId`, not untrusted replacement bytes. Proposal payload uses `mediaAssetIds` with a maximum of five. Worker decisions cannot be supplied by clients.

- [ ] Test that both preview and persist import operations refuse absent/not-allowed/wrong-purpose assets before `_read_rows`. Test renamed extensions, same name/different bytes, cross-campaign reuse, rejected scan and stale policy; zero partial performance rows must be written.
- [ ] Replace the raw upload import flow with quarantine -> scan -> authorized server download -> existing parser -> atomic import RPC. Preserve existing row validation, idempotency and campaign currency/Team checks. CSV/XLSX can pass without a visual model when their complete applicable checks succeed.
- [ ] Enforce media links at DB/RPC submission and revision as well as API boundaries. Check exact asset ID/version/hash, allowed state, matching campaign/Team and current authorization. Direct authenticated Data API/RPC calls must not bypass the check.
- [ ] Reject newly supplied external avatar/image/video URLs in upload-enabled user editing paths until a safe importer exists. Use scanned asset IDs; keep legacy URL rendering explicitly unverified, with no claim of retrospective scanning. Provider-owned read-only Meta URLs remain outside this upload guarantee; do not add a URL downloader or rewrite the unrelated Meta data store.
- [ ] Verify new Meta creative mutations cannot introduce raw user media URLs through alternate body fields; reject unsupported media mutation instead of claiming safety. Enumerate actual reachable fields in the evidence report.
- [ ] Test old and new role workflows together. Avoid changing unrelated text proposal behavior; text-only submissions continue to work.

## Task 6 — Upload UI, status and consumption feedback

**Files:** Create `CastraView/src/services/mediaService.js`, `CastraView/src/services/mediaService.test.js`, `CastraView/src/components/media/MediaUpload.jsx`, `CastraView/src/components/media/MediaStatus.jsx`, their `.test.jsx` files; modify `CastraView/src/leader/screens/WorkflowComposer.jsx`, `CastraView/src/leader/screens/WorkflowImport.jsx`, `CastraView/src/components/settings/AccountSecurityTab.jsx` and locale files only where these flows are mounted. Verify Employee/Manager reuse these components before adding more files.

**Interfaces:** Service methods `uploadMedia({file,purpose,teamId,campaignId,signal})`, `getMediaAsset(assetId,{signal})`, `getMediaAccess(assetId)` use existing authenticated `apiClient`. Components receive `purpose`, campaign/Team scope and `onAllowed(asset)`; no direct component fetches or fabricated scan success.

- [ ] Add tests for uploading/queued/scanning/blocked/review_required/error/allowed, retry status fetch, cancellation, changed campaign, late polling responses and read-only roles.
- [ ] Build existing shadcn/Tailwind components with Vietnamese status copy, clear scoped coverage and provider failure messages. No new CSS file or UI dependencies. Distinguish upload completion from scan completion.
- [ ] Poll every two seconds while visible/pending; pause in hidden tabs, abort on unmount/scope change, stop at terminal state. Preserve typed fields during status refresh.
- [ ] Enable import or creative linking only after the server returns allowed for that purpose/version; keep server validation authoritative. Show file/name/hash short prefix, not full sensitive OCR or private object URLs. No preview of quarantined files.
- [ ] Run focused component/service tests, `npm run lint`, `npm run build` and relevant existing Employee/Leader/Manager tests. Record pre-existing warnings separately.

## Task 7 — Reproducible local acceptance and hosted handoff

**Files:** Create `docs/UI/test-guides/media-safety-local.md`, `docs/UI/audits/2026-12-04/media-safety/README.md`, `docs/UI/audits/2026-12-04/media-safety/acceptance.json`, `docs/UI/demo/media_safety_local.py`. Update this plan's checkboxes and the spec status as work completes.

- [ ] Create a separate `CastraVision-media-safety-test` stack with collision-checked API/DB/Storage ports and synthetic users only; never reset the existing local stack or use real user accounts. Helper requires explicit local confirmation and validates target container/project/loopback addresses before DB writes.
- [ ] Run all Supabase DB tests, API tests, real worker tests and browser checks for Employee, Leader and Marketing Manager. Verify System Admin cannot read tenant assets without a legitimate tenant membership. Retain sanitized statuses, engine versions, timing and test totals.
- [ ] Demonstrate clean CSV import, EICAR blocked, image OCR violation blocked, visual uncertainty held for review, audio/video coverage limitation held for review, scanner-down held in error, cross-tenant access denied and stale/overwritten bytes rejected. State explicitly which demonstrations use real providers versus mocks.
- [ ] Run the full local migration reset/replay only on the dedicated test stack, then repeat regression. Run Python lint on changed files, frontend lint/build, `git diff --check` on task changes and redacted secret scan. Print findings counts/paths only.
- [ ] Document central-worker startup, signature refresh, recovery, model license/hash, private credentials, unsupported categories, rate/size limits, storage retention and rollback. Rollback must not expose quarantined files or silently revert to unscanned import.
- [ ] Prepare a hosted preflight, targeted migration list and backup/rollback procedure; request separate hosted approval with concrete local results. Do not apply media migrations or upload test media to hosted before approval.

## Definition of done

Local implementation is accepted only when a real file's upload, immutable storage, queued scan, result, authorization and consumption are demonstrated end to end with the above negative tests. A mocked verdict, rendered status badge or completed package installation is insufficient. Shared hosted media is a later cutover milestone, not implied by local acceptance. Until positive visual calibration exists, truthful `review_required` is the expected result for visual media, not an unfinished check disguised as `allowed`.

## Plan self-review

All nine design sections map to the seven tasks above. Hash binding, stale policy, non-atomic storage, decoder expansion and stale leases each have named owning tests. Existing raw import and URL mutation paths are included, rather than protecting only a new upload endpoint. No hosted permission or universal image-safety claim is inferred from this design approval.
