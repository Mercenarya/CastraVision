# Employee campaign search and strategy references

Date: 30 November 2026. No commit or push.

## Assigned Campaigns

The original screen passed every typed character directly into `useWorkflowQuery`. Its loading wrapper unmounted the search controls, causing a request and loss of input focus while typing.

The search now keeps draft input separate from the applied query. Keyboard Enter applies trimmed text and resets pagination. Repeating Enter reloads the same search. Clearing the input and pressing Enter clears the applied query. Status filters continue using the applied search. Refresh reloads the current results. There is no added Enter/Search button; the keyboard hint is translated into Vietnamese and English. Filters stay mounted while results load or fail.

## Strategy Reference

The previous detail view displayed only message and rationale, although stored strategies already contained audience and allocation data.

Approved strategy details now show structured fields: audience, marketing objective, customer needs, content requirements, proposed approach, deliverables, key message, rationale, tone, CTA, evaluation criteria, constraints, channel allocation and sources. Legacy message/rationale/segment remain readable. Missing fields explicitly say they are not yet provided. The approved-strategy check remains in place; Employee controls do not write brief data.

## User-approved hosted additions

The user explicitly selected a manually authored GreenStep demo brief saved on hosted Supabase, with illustrative provenance. Four new strategies were submitted and approved using the existing Marketing Manager JWT workflow, then read back through the Employee JWT API. This uses the existing schema and RPC; no service-role business write, new provider, paid AI call, migration, role/account update or old-strategy replacement occurred.

The four previously verified Content Team campaigns are covered. Payloads store the structured material in `approvals.payload.strategy.brief` and the compatible strategy payload in `strategies.generation`; audience remains in `strategy.segment` / `strategies.target_segment`. Revisions retain the creation/approval history. Existing RPC validation requires the provider compatibility value `deterministic-fallback`; the payload warning and brief provenance explicitly identify the actual authoring process as manual demonstration content.

Customer ages, needs and proposed approaches are labeled demo assumptions. They are not presented as actual market research, product certifications or demonstrated business results. Allocation is labeled a strategy plan, not actual ad spend. KPI explanations distinguish measured results from unconfigured targets.

IDs, per-campaign brief contents and Employee read-back results are in [strategy-briefs-hosted.json](strategy-briefs-hosted.json). The additive script defaults to read-only, requires the exact workspace argument, checks real roles, restricts campaign IDs and keeps an ignored resumable manifest. Existing approved strategies were preserved.

## Validation

- Four scoped frontend test files / 12 tests pass: keyboard-only campaign search, retained controls/focus, trimmed query, pagination reset, status preservation, search clearing, approved-brief rendering, legacy/missing data, rejected approval state, EN/VI, and related Employee/composer regressions.
- Lint and build pass with existing warnings; no package changes.
- Scoped `git diff --check` passes.
- Four hosted approved brief details independently read back with Employee JWT and matched the authored payload; schema and RLS were unchanged.

These are automated component tests plus hosted API read-back. They do not claim a fresh full browser walkthrough of all Employee screens.
