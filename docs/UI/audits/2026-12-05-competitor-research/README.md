# GreenStep Demo: sourced competitor profiles

Date: 05 December 2026. Hosted workspace:
`42f901f0-39d5-443b-a951-a10f55e9cddc` (GreenStep Việt Nam — Demo).

## Cause and change

The database had two competitor names with plain-text legacy summaries. The
UI deliberately excluded those summaries from sourced-profile counts because
they lacked schemaVersion, observations, dates and source URLs. This was missing
research data, not an empty competitor table.

Updated the two existing records, preserving IDs, names and creation timestamps:

- Ananas Vietnam: `31115304-7940-4f49-85ba-bbbc6078826f`.
- Biti's Hunter: `e4589317-04b5-4bca-8a5c-239c0cd3aed0`.

Public source pages were consulted via web search and opened directly:

- https://ananas.vn/product-detail/av00000/
- https://bitis.com.vn/products/giay-the-thao-biti-s-hunter-core-nam-mau-den-hsm011400den

Each profile has a sampled product/price, market, positioning, three sourced
findings, observation date and a separately labelled research hypothesis for
GreenStep. Prices are observations of the official listings, not a guaranteed
future price or brand-wide average. Company product claims are explicitly
labelled company statements; no private spend, ROAS, market share or revenue
was invented. Data is manually collected, not an automatic monitoring feed.

## Persistence and verification

Saved structured JSON in existing `public.competitor_insights.summary`, through
the existing `/api/manager/competitors/` PATCH endpoint with an authorized demo
Marketing Manager JWT. The backend validated the schema and performed the
database write under the user context. No schema/policy/environment edits.

- Exact ID/name preflight and backup: PASS (`before.json`).
- Manager PATCH then GET: PASS for both exact research payloads.
- `hasLegacySummary=false` for both; valid structured research returned.
- Expected page counts: 2 sourced profiles, 6 observations, 2 distinct URLs.
- Direct database readback verified IDs/names/timestamps unchanged, no duplicates.
- API readback stored at `after.json`, without credentials/session tokens.
- Diagnostic session revoked; no email sent or passwords/roles changed.
- Frontend competitor component tests: 2/2 PASS.
- Frontend lint/build: exit 0, pre-existing warnings remain.
- Ruff helper check and git diff --check: PASS.

The visible GreenStep Demo Manager should press **Làm mới** on Competitor
Insights. Product cards, source links, the comparison table and research
suggestions now have persisted input. Private advertising data remains
unconfigured. No new signed-in browser screenshot was captured in this task;
verification used the actual Manager API and existing UI component tests.
