# Hosted migration preflight — 04 December 2026

Target: `oviqgptccjjdaaqxabwv`. Current checkout: `main` at `b9543b4`.

The user authorized applying all migrations. The linked history has 19 entries; the current checkout has 29 SQL migrations (including the local text-policy migration). Ten versions have no history entry, although several objects already exist on hosted. Nothing was marked applied solely because a table exists.

## Actual rehearsal

All ten missing main migration bodies were executed together in a transaction, with a five-second lock timeout and a 60-second statement timeout. A postcondition caught `PREFLIGHT_SECURITY_REGRESSION`: the October helper replacement removes the current `platform_private.business_actor()` and `platform_private.workspace_active()` conditions. The transaction was rolled back; migration-history entries were not inserted. Follow-up checks confirm the original 19 history entries and the existing guards remain unchanged.

Other concrete incompatible effects in those historical bodies:

- `20261013041250` grants `authenticated` execution on `create_workspace_with_admin`, while the current approved membership workflow revokes self-provisioning. It also replaces newer membership helpers.
- `20261015090000` replaces operator performance policies with member SELECT/INSERT policies. This is broader than the current approved employee flow.
- `20261013041254` replaces the current membership-identity immutability guard; a reconciliation must preserve it while retaining last-admin and cascade behavior.

Therefore a blanket `db push --include-all` must not be used as-is. The next reviewable change should be a forward reconciliation migration, preserving current authorization, with local authenticated/JWT tests. It must include any necessary prerequisite fixes and run atomically with any historical replay it protects; merely marking missing history as applied is not sufficient. The original migration files should remain immutable.

## Scope and next step

No hosted reset, permanent schema change, role change, test account creation, business-row mutation, or Git commit/push was performed. Schema/ACL snapshots and transaction diagnostics are retained in the local ignored `.tmp/hosted-migration-rollout-20261204` directory; no environment file was read.

The media migrations are on `Dat`, not this `main` checkout. Applying their consumption migration alone would intentionally reject the old import RPC before the matching application is deployed. A media rollout therefore needs the matching API/frontend and worker, not a blind schema-only deployment.

The applicable AGENTS.md only permits source changes in `CastraView/` and `docs/UI/`. Running the existing hosted migrations is authorized by the latest user request. Creating a new backend/Supabase reconciliation migration and local tests requires an explicit scope exception; it is a new code change beyond executing existing migration files.

See `result.json` for the exact pending list and rollback verification.
