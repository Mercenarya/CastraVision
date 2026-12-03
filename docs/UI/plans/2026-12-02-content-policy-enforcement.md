# Content policy enforcement implementation plan

Goal: enforce the reviewed lexical policy at transactional data-write boundaries, retain drafts on errors and provide local evidence.

Architecture: one PostgreSQL policy evaluator, private write guards and authenticated assessment RPC. Django forwards JWTs and sanitizes field errors; frontend displays those errors without discarding input. No service-role bypass or hosted changes.

Spec: ../specs/2026-12-02-content-policy-enforcement.md. User approved design and backend/local exception on 2026-12-02. Execute sequentially in the current session; no commits or new dependencies.

## Review focus
- Historical violating content can still be rejected or fixed without freezing unrelated safe edits.
- JSON text, task fields, company metadata and direct RPC/table writes cannot silently escape the guard.
- An unauthorised caller must not learn private rules through errors.
- Unicode/evasion matching must retain word boundaries and avoid unbounded regexes.
- A blocked multi-row workflow rolls back versions, revisions and notifications together.

## Tasks

- [x] 1. Add local SQL regression tests for evaluator normalization, boundary cases and authenticated write paths. Confirm they fail against baseline. Start an isolated disposable local stack; never reset an existing stack.
- [x] 2. Add one new migration: private fixed platform rules; normalize/evaluate/assert helpers; field-context mapping; write/promotion guards; narrowly scoped authenticated assessment RPC. Validate tenant rule schema and keep original text unchanged. Add tests for legacy rejection, malformed inputs, tenant isolation and no partial writes.
- [x] 3. Adapt existing brand-check facade and generator preflight/output checks to the DB evaluator. Map CONTENT_POLICY_BLOCKED with sanitized structured metadata through SupabaseDataClient and existing API envelope. Add Python tests first, then implementation; test no provider call on blocked input and no success on failure.
- [x] 4. Propagate field details through services/actions and existing forms. Add a reusable accessible field-error component and EN/VI messages; preserve input and allow safe retry. Component tests first, then implementation.
- [x] 5. Exercise import allowlists and safe handling of unsupported/free-text columns; no antivirus claim. Test direct authenticated RPC/table writes, each actual role and atomic rollback with fixture users.
- [x] 6. Run full pgTAP, reset only isolated test stack, rerun; run focused/full applicable Python and frontend tests, lint/build and diff check. Record exact results and unverified surfaces.
- [x] 7. Write a local manual demo guide, read-only evidence queries, rollback instructions and acceptance matrix in docs/UI/. Hosted remains unmodified and unverified.

Interfaces: policy assessment returns {decision, findings, policyVersion}; findings contain field, ruleId, severity only. A block raises CONTENT_POLICY_BLOCKED with JSON DETAIL containing fieldErrors/ruleIds/severity/policyVersion. API uses existing error.details. User strings never enter rejection logs.
