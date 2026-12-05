# Content policy enforcement — proposed design

Status: design and backend/local exception approved by the user on 2026-12-02. Implementation and local evidence are recorded in ../audits/2026-12-02/content-policy-enforcement.md. No hosted migration or environment-file change was authorized or performed.

## Purpose and boundaries

Prevent defined abusive phrases from being saved or promoted through CastraVision workflows, with repeatable local evidence. Preserve legitimate edits, permissions, existing data and the ability to reject inappropriate historical content. No claim of universal moderation, malware scanning or semantic understanding.

The supplied task explicitly requires an exception before backend changes. AGENTS.md currently permits only CastraView/ and docs/UI/. Existing working-tree changes from the previous frontend repair must remain intact. No commit/push, new dependencies, paid providers, .env reads or hosted writes.

## Findings from source (not live database verification)

| Surface | Existing path | Storage | Current enforcement / gap |
|---|---|---|---|
| Optional content check | ContentSafetyCheck → services/brandSafety → employee_api.brand_check | Reads business_profiles.brand_safety_rules | brand_safety.check_content returns needs_review/no_findings; no write enforcement |
| Proposal creation and drafts | WorkflowComposer → leader_workflow_api.workflow → leader_workflow(submit) | ad_contents / strategies / budget_proposals, approvals, proposal_revisions | RPC validates structure, permissions, scope and transitions; does not invoke the Python content checker |
| Proposal edit | WorkflowInbox/detail → leader_workflow(revise) | approvals.payload and target content; proposal_revisions | Structural validation; no defined abusive-phrase enforcement |
| Submit / approve / revision / reject | leader_workflow(decide) | approvals.status/reject_reason, target status, revisions, notifications | Must distinguish promotion of content from rejection/feedback; cannot block rejection merely because old content violates a new rule |
| Tasks | employee_api.tasks → employee_tasks(create/update) | workspace_tasks | Title/description on create; Employee update only allows status/proposal link/version. Must not invent an Employee task-description editor |
| Campaign names | leader_workflow(create_campaign) | campaigns.name | Length/scope checks; no content policy |
| AI content | agent_api.content_gen_agent → run_agent | Output returned to caller; saving occurs separately | Input before provider and output before response need checks; do not call real provider in tests |
| AI strategy | leader_workflow_api(generate) → generate_strategy → leader_workflow(submit) | strategies.generation, approvals.payload | Same save enforcement required; also validate prompt before provider |
| System Admin company registry | platform_api → platform_create/platform_update | Registry/workspace fields resolved by platform RPC | Name/legalEntity/notes are writable; email/domain/slug use their own validation. No tenant-content access is granted |
| Business profile | workspace_api.profile | workspaces.name, business_profiles marketing text | Separate writes exist; prevalidate complete intended changes before either request; concurrency/atomicity requires attention |
| Membership text | membership_api → membership RPCs | Team names, public recruitment description, join/review text | Additional text-write surfaces, not protected by optional Brand Safety |
| Reports / competitors | manager_tools_api | reports, competitor_insights | Names/notes/research text may be written through Data API; needs field-specific assessment |
| CSV/XLSX import | campaign_api.import_file → workflow import RPC | campaign_performance | Supported fields are channel/period/numeric metrics; channel is allowlisted. No arbitrary marketing-body column should be silently introduced |

Direct-write evidence: source grants authenticated EXECUTE on leader_workflow and employee_tasks; these functions are SECURITY DEFINER. campaigns, proposal_revisions and workspace_tasks grant authenticated SELECT only. Earlier migrations also define write policies for ad_contents/strategies/approvals. Effective table grants and policies must be queried on local after the complete migration chain; this document does not assert hosted grants.

## Alternatives

1. Django-only checker: smallest patch, but direct callable RPC bypass remains. Rejected as the final security boundary.
2. Independent Python and SQL checkers: covers more paths but creates policy drift. Rejected.
3. One authoritative SQL evaluator with transactional write guards, plus a JWT-scoped assessment RPC for Django/frontend: recommended. Existing Python advisory behavior is adapted to the same evaluator rather than kept as a second authoritative engine.

## Proposed policy v1

| Field context | Rules | Outcome / action | Exceptions |
|---|---|---|---|
| Proposal title, ad hook/headline/body/CTA, strategy prose | Small versioned platform abusive-phrase set + configured tenant banned terms | Platform phrase: block create/edit/save/submit/approve. Tenant banned term: block content promotion and proposed content-save paths | No role override; inspect designated text leaves, not URLs/IDs/JSON serialization |
| Campaign/Team/task/company names and task description | Platform abusive phrases | Block new or changed text | Tenant required marketing phrases do not apply to names/tasks |
| Marketing business-profile prose, public recruitment text, report notes, competitor research prose | Platform phrase guard with per-field limits | Block new or changed text | Do not apply substring matching to emails, URLs or identifiers |
| Review notes and explicit issue reporting | Feedback context; suspected phrase is warn | Permit valid rejection/revision so reviewers can explain a violation | Feedback is not permission to publish the quoted text as marketing content; no claim that quotations are semantically understood |
| Absolute promises, contact patterns, missing required brand phrases | Existing brand-review findings | Warn; saving can proceed, show review findings at relevant action | A contact pattern may be a legitimate CTA, not proof of private personal data |
| Existing historical records | No retroactive rewrite or mass rejection | Validate at meaningful new content edits and promotion; retain read/reject/cleanup paths | Status-only task updates and unrelated safe edits must not be blocked by untouched legacy text without an explicit policy decision |

Proposed demonstration phrase set: `đồ ngu`, `đồ khốn`, `fuck you`. Explicit rules have stable IDs; no protected-group slurs are needed for the demo. Review and finalize the bounded set before implementation. A match is evidence of a configured lexical rule, not a legal or contextual judgment.

Normalize a comparison copy only: Unicode normalization supported by local PostgreSQL, case, whitespace and zero-width characters. Delimiter and repeated-character evasions are supported only for explicitly tested patterns. Do not remove accents globally or concatenate all words. Escape configured literals, enforce word boundaries and limit input/rule count/pattern complexity. Reject malformed policy configuration. Empty optional fields remain valid; required-field validation retains ownership of missing input.

## Architecture and transactions

```mermaid
flowchart LR
  UI[UI: preserve draft] --> API[Django: identity + scope + schema]
  API --> RPC[JWT-scoped RPC / Data API]
  Direct[Direct authenticated RPC / allowed table write] --> RPC
  RPC --> Auth[Existing role, tenant and Team authorization]
  Auth --> Guard[One SQL policy evaluator + write guards]
  Guard -->|allow / warn| Commit[Transactional writes + revisions + notifications]
  Guard -->|block| Abort[Rollback entire operation]
  Abort --> Error[Sanitized structured field errors]
  Error --> UI
```

- Private evaluator accepts explicit field/context mapping; fixed platform policy cannot be weakened by tenant configuration.
- Table guards cover writable base entities, not only the frontend command. Promotion checks run on persisted full content under the same transaction/row lock as status/version change.
- PATCH validates the resulting document and meaningful changed fields. No trust in client `checked`, role flags or passed policy version.
- Rule configuration changes and content promotion must have defined transaction/locking semantics; no precheck/commit race.
- Validate before external effects. A blocked request must not send email, call the real generation provider, publish Meta ads or report success.
- Keep current JWT forwarding, RLS, last-manager protection, idempotency and scope checks. Do not introduce service-role writes.
- SECURITY DEFINER helpers must set a fixed/empty search_path, have narrowly granted EXECUTE, validate auth.uid() and scope. No raw cross-tenant checker returning private rules.
- Preserve old revisions/audit logs as historical records; do not attach a retroactive blocker that prevents recording an unchanged historical payload during safe rejection.
- DB exceptions return stable code CONTENT_POLICY_BLOCKED and bounded field/rule metadata. SupabaseDataClient must explicitly sanitize/map this error; raw database error details must not leak.

## Error contract and UI

Use existing `{error:{code,message,details}}` envelope; extend sanitized details with fieldErrors, ruleIds, severity and policyVersion. No raw text excerpts or full payload in logs/errors. Give EN/VI messages at the client.

apiClient currently retains status/code but needs review for details propagation. useWorkflowError/actions must preserve structured details. Show messages beside affected fields in composer/editor/review and other changed forms. Keep typed input, focus and request state on failure. No per-keystroke API checks and no success toast on blocked writes. A returned warn remains distinct from an allow.

## Proposed files (exact subset determined by local path verification)

Backend:
- CastraServices/brand_safety.py (adapt existing advisory facade), employee_api.py, leader_workflow_api.py.
- CastraServices/supabase_client.py (sanitized policy error mapping), views.py only if envelope helper needs extension.
- CastraServices/agent_api.py, campaign_api.py, platform_api.py, workspace_api.py, membership_api.py, manager_tools_api.py only for the identified pre-provider/parse/response boundaries; no unrelated refactor.
- Existing test_brand_safety.py, test_employee_api.py, test_leader_workflow_api.py, test_platform_api.py and targeted tests for the affected APIs; new focused policy tests as needed.

Database:
- One new timestamped content-policy migration under supabase/migrations/; do not edit applied migrations.
- One new focused pgTAP file under supabase/tests/, using the next unused number.
- Local fixture/integration runner only if necessary for HTTP/JWT evidence; no production credentials.

Frontend:
- services/apiClient.js, related action/error hooks, existing content forms and affected Manager/System Admin forms, i18n locale entries and focused component tests.
- docs/UI/ test matrix, evidence report and demonstration guide.

No package changes are planned. No authorization to deploy hosted is inferred from design approval.

## Verification and acceptance

1. Show failing local regression tests before implementing each enforcement path.
2. Unit corpus: exact terms, boundaries, casing, Unicode, defined evasions, normal lookalikes, empty/null/wrong type/limits, malformed rules, warn vs block and review quotation behavior.
3. Query effective local grants/policies; test raw authenticated table writes and RPCs with fixture JWTs for Employee, Leader, Marketing Manager and System Admin's actual permitted fields. Tenant A cannot affect B. Permission denial must not turn into a policy oracle.
4. For blocked create/edit/submit/approve: compare rows, version, state, revision, audit and notification counts before/after. All business changes roll back. Policy rejection logging, if introduced, must not retain offending text or pretend a business event committed.
5. Test persisted legacy violating content at submit/approve; safe rejection remains possible. Test rule changes, stale version and idempotency.
6. Test mixed valid/invalid imported rows without partial commit; arbitrary text columns must not become silently persisted. CSV/XLSX checks do not constitute antivirus or document-content moderation.
7. Test generator input/output with stubs only. Never call paid providers or live Meta during QA.
8. UI tests verify inline error metadata, retained draft, EN/VI, no false success and successful retry after correction.
9. Run applicable Python/pgTAP suites, local reset then pgTAP again on an isolated disposable stack, frontend lint/build/tests, diff check. Never reset existing local data without explicit scope permission.
10. Evidence labels: PASS / FAIL / NOT VERIFIED, with commands and actual output. Hosted remains NOT VERIFIED until separately authorized and executed.

## Rollout / rollback

Deploy compatible error handling before enabling new server enforcement. Test a new isolated local stack only; pin the repo CLI version. New migration validates policy mechanics without scanning/updating historical records. Do not alter old migration hashes. Prepare explicit rollback SQL for new triggers/helpers/grants, document that disabling enforcement reopens the gap, and preserve all business records. Hosted rollout and timing require separate approval after local evidence.

## Approval requested

Approve this architecture and an exception to frontend-only AGENTS.md for the backend files, new migration and tests listed above, on an isolated local stack only. A detailed implementation plan follows the reviewed design; no hosted write permission is requested here.
