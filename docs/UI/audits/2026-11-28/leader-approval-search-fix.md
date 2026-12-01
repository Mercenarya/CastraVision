# Leader approval search — 28 November 2026

## Findings

Typing previously updated the query parameters on every character. `WorkflowPanel` removed its children during each request, so the search input disappeared with the results and focus was lost.

A read-only runtime API check using the existing GreenStep Employee and Leader identities found:

- Proposal `61a29f7c-4c92-4fa5-826f-52912f5f8d1f`, title `DEMO29 — Nội dung GreenStep Eco — Lê Thu Hà`, belonged to the expected Employee and Employee QA campaign.
- Employee search returned one item: `draft`, version 1.
- The same Leader search returned zero items. Another author's private draft is intentionally excluded until submission.

No proposal was submitted, revised or approved during this investigation. No database, policy, backend, credential or environment file was changed.

## Change and verification

`LeaderApprovalQueue` separates text being typed from the applied search. Enter or the Search button applies the trimmed query and returns to page one. Repeating the same search reloads results. Filters remain mounted while the result region loads or fails. CSV export uses the applied search. Reset clears both input and applied search. Empty approval results explain private-draft visibility in English and Vietnamese.

Regression tests use the real query hook with mocked transport: no request while typing; explicit submission and retained focus during loading; Review opens the returned ID; export/reset consistency; usable filters for empty/error results; repeated search discovers a newly submitted result without changing scope. These tests do not constitute a new hosted submission/approval demonstration.

The demo guide now explicitly requires Employee submission before Leader searching, with Enter/Search to apply or repeat a query.
