# Content policy enforcement — local acceptance report

Date: 2026-12-02. Scope approved: backend, frontend and isolated Supabase local. No hosted migration, environment-file edit, commit or push.

## Outcome

The configured lexical rules now execute before protected writes in PostgreSQL, including authenticated direct RPC/table paths. Django forwards the verified caller JWT and translates a block into HTTP 422 with bounded field/rule metadata. UI content forms retain the rejected draft and allow a corrected retry.

This is a versioned lexical policy, not universal moderation. Current platform block rules are the three phrases `đồ ngu`, `đồ khốn`, `fuck you`. Do not claim all offensive language is detected or that the current hosted GreenStep project has received these guards.

## Before / after

Before: `employee_api.brand_check` ran a Python advisory checker only when explicitly requested. Saving/submitting used `leader_workflow`, callable directly by authenticated users, without an equivalent content guard. A Django-only patch would leave that RPC route open.

After: `content_policy_private.evaluate` is the authoritative engine. Private BEFORE triggers protect the existing entities. The public assessment RPC authorizes a workspace member (or System Admin for platform-only checks); its context argument does not control the context of table enforcement. Tenant users have no USAGE on the private policy schema and cannot alter fixed platform rules.

The older pure Python `check_content` helper remains for compatibility/regression coverage, but no product path uses it to decide moderation. Python only validates the shape of requests before calling SQL assessment.

## Defined behavior

| Condition | Outcome |
|---|---|
| Fixed platform phrase in protected new/changed text | Block, any writing role |
| Tenant banned literal in marketing content | Block |
| Absolute claims, contact patterns, missing required marketing phrases | Warn, not automatic rejection |
| Valid review note quoting the offending text | May request revision/reject; do not freeze the correction workflow |
| Existing violating proposal submitted or approved | Recheck persisted full payload and block |
| Status-only rejection/unrelated historical fields | No blanket retroactive block |
| Normal near-match (`fuck younger`) | Allow for the configured whole-phrase rule |
| Unsupported free-text CSV/XLSX column | Reject unsupported schema; do not silently persist arbitrary text |
| Meta connector lacking verified workspace binding | 503 META_WORKSPACE_CONNECTION_REQUIRED; no credential read or fake live success |

Normalization: NFKC, lowercase, whitespace and selected zero-width/soft-hyphen removal. Fixed platform expressions support bounded character repetitions (1–3) and selected separators (space, dot, underscore, hyphen). No global accent removal. `do ngu`, arbitrary homophones, more repetitions and adversarial semantic rewrites are not claimed as covered.

Input bounds: 128 assessment fields, 8,000 characters per text field, 64,000 normalized characters total and 256 KiB assessment JSON. Tenant rules retain the existing schema constraints, including 50 literal terms per list and 80 characters per term. No tenant regex execution.

## Protected persistence surfaces

| Entity | Text / transitions protected |
|---|---|
| approvals | title, payload; persisted content rechecked on promotion to pending/approved/escalated |
| ad_contents | headline, description, CTA, image prompt; promotion checks |
| strategies | objective, message, audience, rationale, generation text leaves |
| campaigns | name |
| workspace_tasks | title, description; existing status/link-only updates retain their semantics |
| workspace_teams | name |
| workspace_recruitment_settings | public description |
| workspace_join_requests | applicant message |
| business_profiles | industry, target_customer, primary_goal, product_service |
| workspaces | name |
| profiles | full_name |
| competitor_insights | keyword, parsed research prose / legacy summary |
| platform_private.companies | legal_entity, notes |

Identifiers, email addresses, URLs, financial numbers and filenames are not scanned indiscriminately. JSON flattening excludes metadata/identifier/URL leaves. Existing reports are generated artifacts and have no user-authored report-note field in this API; no such field was invented. Historical audit/revision records are preserved, not censored.

Business-profile name and marketing text previously used two HTTP writes. The new `save_business_profile` RPC commits both atomically; both Django and the direct Supabase frontend adapter use it. Its permissions and field bounds are checked independently at DB level.

Generator requests are assessed before the provider, and returned ad text is assessed before responding. Generated strategies use the same protected persistence path. Tests stub providers; there were no real generation/advertising calls during QA.

## Evidence

### Red tests first

- Initial pgTAP failed because assess_content_policy and the private schema did not exist.
- Initial transport test mapped a DB rejection to SUPABASE_UNAVAILABLE and lacked details propagation.
- Initial UI test could not show field-rule metadata or mark the field invalid.
- Initial profile adapter test showed there was no single transactional RPC.
- Initial import tests showed unsupported columns were accepted and per-row errors lacked the column.

### Verified results

| Layer | Result | Limits |
|---|---|---|
| Supabase pgTAP | 20 files, 382 tests PASS, repeated after reset of the isolated stack | Includes 51 new policy assertions |
| Django suite | 92/92 tests PASS | Unit/API suite includes mocks; real JWT checks below are separate |
| Real local JWT pipeline | PASS for Employee, Leader, Marketing Manager, System Admin | Django TestClient invokes real authentication/JWKS/Data API; not a hosted or browser session |
| Rejected create atomicity | PASS: no target, approval, revision or notification survives | pgTAP compares persisted data; API runner independently checks approvals |
| Rejected edit atomicity | PASS: original body/version retained | Local DB |
| Promotion checks | PASS: old violating content blocked on submit and Leader/MM approve | Local fixture simulates pre-rollout data |
| Safe correction | PASS: clean draft saves; reviewer can quote violation in revision request | Real JWT retry and pgTAP |
| Cross-tenant / platform isolation | PASS: foreign policy access rejected; System Admin gains no tenant-content access | Authenticated local JWT claims / real JWT |
| Profile atomicity | PASS: rejected profile body rolls back earlier workspace-name change | Includes successful corrected RPC |
| Rollback rehearsal | PASS: rollback DDL exercised inside a transaction, then rolled back; all 13 guards remain | No permanent removal; hosted not touched |
| UI | 60 files, 162/162 tests PASS; EN/VI blocked-draft tests retain input and retry | Component tests, not a full browser end-to-end claim |
| Lint / build / diff | npm lint, npm build and git diff --check pass | Existing frontend lint warnings and large-bundle warning remain |
| Python lint | Changed policy/adapters/tests pass ruff | Meta module retains 52 pre-existing findings, down from 58 on main; no unrelated mass reformat |
| Hosted | NOT DEPLOYED / NOT VERIFIED | Separate authorization required |
| Malware / PDF / image / video semantics | NOT IMPLEMENTED | Outside this lexical text policy |

### Per-file database results (all PASS)

01_rls_helpers; 02_create_workspace_with_admin; 03_last_admin_protection; 04_auth_and_campaign_integrity; 05_admin_multi_workspace_privacy; 05_membership_schema; 06_audit_log_triggers; 06_membership_workflows; 07_membership_privacy; 07_performance_indexes; 08_membership_delivery_and_password; 09_leader_workflows; 10_leader_hosted_compatibility; 11_manager_artifact_privacy; 12_platform_workflows; 13_platform_suspension; 14_platform_invitations; 15_employee_tasks; 16_brand_safety_rules; 17_content_policy.

### Commands

```powershell
npx --yes supabase@2.121.0 test db --workdir .tmp/content-policy-test
npx --yes supabase@2.121.0 db reset --local --workdir .tmp/content-policy-test
npx --yes supabase@2.121.0 test db --workdir .tmp/content-policy-test
.\.venv\Scripts\python.exe manage.py test CastraServices --noinput
.\.venv\Scripts\python.exe docs/UI/demo/verify_content_policy_local.py
```

Frontend: `npm test -- --maxWorkers=2`, `npm run lint`, `npm run build` from CastraView. Tool logs reside in ignored `.tmp/content-policy-*`; they must not be committed wholesale. The real-JWT runner captures local credentials in memory and never prints/saves passwords or tokens.

## Error handling

DB message: CONTENT_POLICY_BLOCKED. DETAIL contains only fieldErrors, ruleIds, severity and policyVersion. SupabaseDataClient whitelists and bounds those identifiers before returning HTTP 422 in the existing error envelope. No offending text, database traceback or arbitrary DB detail is returned.

The API client retains metadata. Inline errors are wired to content creation/editing, business-profile fields and company creation; shared membership dialogs retain their input and present a policy error summary. No success navigation occurs after a rejected request. Tests prove corrected retry in EN and VI.

## Changed files by responsibility

- `supabase/migrations/20261202060000_content_policy_enforcement.sql`: engine, authorized assessment, private write guards, transactional profile RPC.
- `supabase/tests/17_content_policy.test.sql`: lexical corpus, real role-scoped RPC/table operations, rollback, legacy transitions and tenant boundaries.
- `CastraServices/content_policy.py`, `brand_safety.py`, `employee_api.py`: SQL assessment adapter, input validation and optional-check integration.
- `CastraServices/supabase_client.py`, `leader_workflow_api.py`, `platform_api.py`, `membership_api.py`, `manager_tools_api.py`, `workspace_api.py`: sanitized error propagation, generator preflight and atomic profile save.
- `CastraServices/campaign_api.py`: unsupported import columns and safe row/column errors.
- `CastraServices/agent_api.py`: before-provider and after-output checks; no raw provider exception in response.
- `CastraServices/meta_ads_api.py`: restore existing scoped-connector guard; text guard inside the quarantined handler boundary. This does not enable the connector.
- `CastraServices/test_content_policy.py`, `test_brand_safety.py`, `tests.py`: regressions and updated transport fixtures without removing prior functional assertions.
- Frontend transport/action hooks, `ContentPolicyErrors`, `utils/contentPolicy`, composer/review/company/profile forms and EN/VI Brand Safety labels: retained drafts and readable field errors.
- Frontend tests for blocked draft/retry and atomic profile adapter; demo runner and local launcher under docs/UI/demo/.

Pre-existing working-tree repairs and personal documents were preserved; the whole `git diff` also contains those earlier changes. No commit was made.

## Rollout and rollback

1. Review this report and the new migration. Hosted preflight must check function/table compatibility, effective grants/policies, affected UI versions and historical record volume without printing content.
2. Take an approved backup and use a coordinated maintenance window. Deploy the migration and matching API/frontend together. Before migration, existing hosted write paths do not have these DB guards; new profile saves/checks require the new RPCs.
3. Do not infer hosted protection from local PASS results. No production user/workspace was modified here.
4. Rollback requires restoring compatible application code before removing new RPCs. The companion rollback SQL is a review artifact, not an automatically executed action. Removing the guard reopens the lexical-policy gap.

Remaining limits: small fixed phrase set, no semantic multilingual model, selected evasions only, no anti-malware/document OCR, no real provider invocation, no complete browser regression of every secondary form. A feedback quotation is permitted as feedback; this is not a semantic certification that the feedback is respectful. PostgreSQL superusers/administrators remain trusted and can alter schema—this policy protects ordinary application roles, not a compromised DB administrator.
