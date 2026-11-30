# Workspace-scoped Meta connection — proposed design

Status: design only. No hosted schema change and no external advertising write.

## Approval and present state

On 2026-11-30 the user confirmed GreenStep is authorized to use the currently configured Meta advertising account and requested preparation of a separate connection design. This is not evidence that every workspace or every Leader is authorized for that external account, and is not permission to publish ads or increase spending.

The current legacy adapter uses one process-wide account, invents fallback campaigns/products and reports them as live. Its four HTTP handlers are now quarantined **after** workspace authentication/role checks. They return `503 META_WORKSPACE_CONNECTION_REQUIRED`, without invoking Graph, reading connector credentials, or changing the shared JSON store. The UI disables creation and removes fabricated live metrics. The legacy implementation remains for comparison; removing the guard alone is not an acceptable implementation.

## Phase 1: verified Marketing Manager read access

1. Add a private connection record: `id`, `workspace_id` FK, `ad_account_id`, `status` (pending/verified/disconnected), `verified_at`, `verified_by`, and optimistic `version`. Initially allow one active account per workspace, and one workspace per account to prevent accidental cross-tenant sharing. Account ID is an external identifier, not an application role.
2. Store the actual token/app secret only on the server in the existing operator-controlled secret mechanism. Do not put them in the connection row, browser, audit payload, URL, exception message or repository. A private server reference resolves the credentials; clients cannot supply that reference.
3. Provision the binding through an operator-controlled administrative procedure. Marketing Managers cannot associate arbitrary account IDs through an unchecked request field. Record the user's authorization and verify the configured Graph account identity, currency, timezone and granted permissions. Do not print credentials during verification.
4. Expose a narrow user-JWT RPC returning only the verified account identifier/status for the current authenticated Marketing Manager. `auth.uid()` must be present; resolve active membership from the database; reject inactive tenants and other workspaces. `SECURITY DEFINER` uses a fixed empty `search_path`, fully qualified names, no dynamic SQL, and explicit `EXECUTE` grants to authenticated only. Private table direct writes stay revoked. System Admin authority alone does not grant read access to advertising data.
5. Django forwards the caller JWT to that RPC, then resolves the server credential for the verified account. Graph calls use authorization headers, pinned supported version, bounded timeouts and cursor pagination. Do not follow arbitrary upstream `next` URLs or silently truncate. Validate account context on every request, including already-issued JWTs after disconnection.
6. Return actual campaign/adset/ad IDs and upstream status with a retrieval timestamp. Product SKU, price, conversions, revenue and ROAS stay unavailable unless retrieved from the corresponding verified source. A campaigns listing is not an Insights response. No placeholder zeros or invented product catalog.
7. Initially restrict hierarchy access to Marketing Manager. Leader read access requires explicit mapping from external campaigns to assigned internal Team/campaign IDs; workspace membership alone does not authorize the whole ad account. Employee access remains denied.

## Phase 2: separately approved advertising mutations

Mutation support needs separate approval because it changes an external advertising service. Require explicit confirmation, current object version, permitted fields, request idempotency, object ancestry/account checks and immutable application audit. New campaigns default to PAUSED. Budget, publish, delete and activation require distinct permissions and confirmation. Upstream rejection returns failure; no local success fallback. A workflow proposal approval must never automatically imply ad publication.

## Tests and rollout

- Local fixtures: Manager A can resolve A only; Manager B, Leader, Employee, anonymous and platform-only identities cannot access A; inactive/disconnected connections reject an old JWT; forged workspace/account/object IDs fail.
- Mock Graph tests: invalid/expired token, permission denial, timeout, malformed response, cursor pagination, currency, redacted errors, no synthetic fallback and no persistent writes during GET.
- Hosted read smoke test only after separate migration approval and account preflight. Compare a small list of IDs/counts to the user's Ads Manager; do not perform live mutations to prove read access.
- Deploy schema/RPC behind a disabled connector, run checks, provision only the approved GreenStep binding, then enable verified read access. Failed preflight leaves it disconnected.
- Rollback: disconnect the binding and return the explicit unavailable state. Preserve connection/audit history and existing business data; do not drop data tables or rewrite applied migrations.

No SQL migration is proposed for execution in this audit. The reviewable migration and local test results must be provided before requesting hosted deployment approval.
