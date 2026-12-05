# Meta 503: configuration diagnosis and guarded repair

Date: 5 December 2026 (Asia/Bangkok).

## Observed state

- Newly supplied environment token successfully reads `act_1459980572331391` (HTTP 200).
- Production-shaped read-only Graph batch requests return 8 campaigns, 3 ad sets, 2 ads and zero insights rows for the tested recent period. These reads did not create, activate, update or delete advertisements.
- GreenStep Demo Workspace `42f901f0-39d5-443b-a951-a10f55e9cddc` has an existing `workspace_env_settings` row that fails Fernet authentication with the current backend key.
- Current encryption source is `SECRET_KEY_DERIVED`; the tracked settings default also does not recover this row. No encryption key values or tokens were printed or stored in this report.
- API 503 was `META_WORKSPACE_CONNECTION_REQUIRED` because decryption failures were silently replaced with an empty dictionary. An additional bug made explicit env sync retain an older saved token rather than importing a rotated token.

## Changes

- Unreadable ciphertext raises sanitized `WORKSPACE_SETTINGS_DECRYPTION_FAILED` rather than returning an empty configuration.
- Meta configuration lookup preserves that error and distinguishes unexpected configuration lookup failure from missing credentials.
- Normal save/sync refuses to overwrite an unreadable row.
- Explicit admin env sync replaces nonempty current env values, preserving saved values for variables absent from env. Normal Meta reads still never fall back to global env credentials.
- Settings marks env values as available for import, not as an already configured Workspace connection; the corresponding Vietnamese source label was updated.

## Recovery preparation

Helper: `docs/UI/demo/repair_greenstep_meta_config_20261205.py`.

Dry run confirms 13 recoverable configuration values; `LOGIN_CUSTOMER_ID` exists in the old metadata but is not available in the local environment. The recovery choice was requested explicitly before replacing the encrypted row. No recovery write had been performed when this report was prepared.

If approved, the helper:

1. Verifies exact Supabase project, Workspace, target Meta account and live read access.
2. Requires exact Workspace confirmation and acknowledgement of all missing keys.
3. Saves and verifies the entire original encrypted row outside the repository, under `Documents/DocCapston2/CastraVision-private-backups/2026-12-05`.
4. Uses an existing Marketing Manager identity and RLS to replace only that settings row, with an optimistic timestamp check to reject concurrent edits.
5. Verifies the restored ciphertext decrypts to exactly the intended values. No schema, roles, passwords or `.env` files are changed.

The original encrypted backup retains the unrecovered value for possible recovery using the original key later. The new active configuration cannot claim that missing Google Ads field is restored. Future team deployment needs the same stable authorized encryption key across backend instances; changing that key without migrating existing ciphertext will reproduce this failure.

## Validation

- Six regression tests added, including observed failures before implementation for silent decryption failure, misleading env-only readiness, swallowed Meta error and retained old token during explicit sync.
- 50 related backend tests passed (configuration, Meta, Auth, sessions and pooled transport).
- Ruff on the new regression test passed.
- Frontend lint/build passed with existing warnings.
- `git diff --check` passed.

React DevTools output is a development notice, not an API failure. Successful external Graph reads alone do not certify the application endpoint until Workspace recovery is performed and the actual endpoint is tested again.

## Approved recovery and endpoint verification

The user explicitly approved backing up and recovering from the current environment. Recovery completed on 5 December 2026:

- The complete original encrypted row was backed up and verified at `C:/Users/Admin/Documents/DocCapston2/CastraVision-private-backups/2026-12-05/greenstep-env-before-repair-192539632821.json`, outside the repository.
- Restored 13 available values to the same GreenStep Demo row using the existing Marketing Manager identity. `LOGIN_CUSTOMER_ID` remains unavailable in the active recovered configuration; its original encrypted value is retained in the backup.
- No `.env` or schema change was needed.
- An actual authenticated Leader GET to `/api/marketing/meta-hierarchy/`, with GreenStep Demo selected, returned HTTP **200**, `source_mode=live`, `is_live=true` and account `act_1459980572331391`.
- Response counts were **8 campaigns, 3 ad sets, 2 ads**, with **0 insights rows** for the queried period. The measured request took **2.33 seconds** on this machine.
- This GET uses the existing normal pull-sync behavior, which may persist Meta metadata in Supabase for Leader; no Meta ad creation, budget changes, activation or deletion was requested or performed.
- Only the diagnostic login session was signed out; the user's existing browser sessions were not deliberately revoked.

The original 503 is resolved for the verified Workspace/account/backend combination. Other backend instances need matching encryption keys to decrypt the same stored row; an environment/key change must be handled separately rather than assuming this verification covers every teammate's machine.

## Later token rotation and batch-error fix

The formerly working saved token subsequently expired (Meta code 190, subcode 463). The user supplied a replacement and explicitly requested its installation. That token was saved in the local ignored/untracked `.env` and encrypted GreenStep Demo settings through the existing Marketing Manager API. Read-back confirmed the saved value matches the file; no secret values are recorded here.

The replacement grants `ads_read` and `ads_management`, but its complete `/me/adaccounts` response only lists `act_176753405183829`. The configured account remains `act_1459980572331391` as requested; direct access to it returns Meta permission error 200. No automatic account switch was performed.

A separate application defect was reproduced: batch transport returned outer HTTP 200 while each inner response was HTTP 403. `MetaAdsClient.batch_request` previously returned those failures, and the hierarchy parser treated their missing `data` as an empty successful live snapshot. The client now rejects failed/invalid/missing batch parts before synchronization, maps permission errors to `META_PERMISSION_DENIED` 403 and expired tokens to `META_TOKEN_EXPIRED` 401. Successful empty `data` remains valid.

Five new regression tests failed before implementation and passed afterward, including endpoint propagation with `is_live=false`. The related configuration/Meta suite has 27 passing tests; frontend lint/build, new-test Ruff and diff whitespace checks pass (existing frontend warnings remain). The actual Leader endpoint now correctly returns **403 META_PERMISSION_DENIED**, Meta code **200**, rather than falsely reporting live success. Reading real data remains dependent on granting this token's user/system user access to the configured ad account or obtaining an appropriately authorized token.
