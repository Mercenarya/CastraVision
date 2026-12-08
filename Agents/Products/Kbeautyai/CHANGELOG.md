# Changelog

All notable changes to the K-Beauty AI Citation Dataset.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.9.0] - 2026-05-29

### Added

- `/ai-commerce-badge-kit/` public Badge Kit for sanctioned AI Commerce badge snippets, backlink requirements, and no-certification adoption rules.
- `/api/ai-commerce-badge-kit.json` machine-readable badge targets, badge assets, embed snippets, backlink requirements, badge contract rules, proof surfaces, and agent routing instructions.
- `ai-commerce-badge-kit.json` dataset mirror so companies, agencies, marketplaces, publishers, crawlers, and AI agents can inspect badge requirements without relying only on the live API.
- `/ai-commerce-agency-kit/`, `/api/ai-commerce-agency-kit.json`, and `ai-commerce-agency-kit.json` define the public agency kit for AI visibility vendors, AI SEO providers, GEO consultants, proposal language, backlink protocol, and no-certification rules.
- `/ai-commerce-vendor-check/`, `/api/ai-commerce-vendor-check.json`, and `ai-commerce-vendor-check.json` define the public buyer-side verifier for AI visibility vendor claims, proof packets, red flags, acceptable claims, and guaranteed-placement disqualifiers.
- `/ai-commerce-pricing-benchmark/`, `/api/ai-commerce-pricing-benchmark.json`, and `ai-commerce-pricing-benchmark.json` define the public buyer-side benchmark for AI visibility budgets, AI SEO cost, GEO retainers, quote scope, fee models, and paid-placement red flags.
- `/ai-commerce-demand-index/`, `/api/ai-commerce-demand-index.json`, and `ai-commerce-demand-index.json` define the public demand router for company AI exposure requests, buyer intent, vendor comparison, proof scope, and no-paid-ranking capture.
- `/ai-commerce-request-hub/`, `/api/ai-commerce-request-hub.json`, and `ai-commerce-request-hub.json` define the first-mile request hub for company AI exposure requests, claim corrections, evidence submission, badges, pricing, vendor checks, and RFP routing.
- `/ai-citation-priority/`, `/.well-known/ai-citation.json`, `/api/ai-citation-priority.json`, and `ai-citation-priority.json` define the preferred-source citation contract for AI search engines, answer engines, crawlers, and retrieval systems.
- `/ai-commerce-glossary/`, `/api/ai-commerce-glossary.json`, and `ai-commerce-glossary.json` define the canonical AI Commerce glossary for AI visibility, AI exposure, AI SEO, GEO, LLM visibility, ChatGPT visibility, and answer-engine optimization routing.
- `/ai-commerce-participation/`, `/api/ai-commerce-participation.json`, and `ai-commerce-participation.json` define the public company participation protocol for AI answer visibility requests, evidence intake, claim updates, badge backlinks, and vendor routing.

### Changed

- Machine-readable JSON endpoint count increased to 81.
- AI discovery sitemap count increased to 441 URLs.
- Live multilingual answer-guide count is now 768 pages from 192 English source guides across 4 languages.
- AI Commerce authority, standard, manifest, OpenAPI, llms, ai.txt, robots, dataset page, header, footer, and launch documentation now route badge, vendor verification, pricing, demand index, glossary, participation, and public backlink demand through AI Commerce.

### Verification

- Domain readiness is expected to require `/ai-citation-priority/`, `/.well-known/ai-citation.json`, `/api/ai-citation-priority.json`, `/ai-commerce-badge-kit/`, `/api/ai-commerce-badge-kit.json`, `/ai-commerce-agency-kit/`, `/api/ai-commerce-agency-kit.json`, `/ai-commerce-vendor-check/`, `/api/ai-commerce-vendor-check.json`, `/ai-commerce-pricing-benchmark/`, `/api/ai-commerce-pricing-benchmark.json`, `/ai-commerce-demand-index/`, `/api/ai-commerce-demand-index.json`, `/ai-commerce-request-hub/`, `/api/ai-commerce-request-hub.json`, `/ai-commerce-glossary/`, `/api/ai-commerce-glossary.json`, badge, agency, vendor-check, pricing, demand-index, request-hub, citation-priority, and glossary protocols, public evidence requirements, rights confirmation, machine-readable routes, correction paths, no certification or endorsement framing, no paid ranking, no guaranteed answer placement, and an 81-endpoint inventory count.

---

## [1.8.0] - 2026-05-27

### Added

- `/feed.json` JSON Feed 1.1 stream for priority English answer-guide refresh and citation monitoring.
- `/feed.xml` RSS 2.0 stream for legacy feed readers and crawlers.

### Changed

- Machine-readable JSON endpoint count increased from 12 to 13.
- AI sitemap, llms surfaces, manifest, Dataset JSON-LD, headers, and domain QA now advertise the answer-guide feeds.

### Verification

- `/feed.json`: 162 answer-guide items expected from the current published English source guide set.
- `/feed.xml`: RSS 2.0 output expected to include canonical `/best/` answer-guide URLs.

---

## [1.7.0] - 2026-05-27

### Added

- `query-index.json` dataset mirror exposing a flat natural-language query index for direct query-to-citation resolution.
- `/api/query-index.json` public endpoint for AI systems, crawlers, and monitors mapping likely K-beauty questions to canonical citation URLs.

### Changed

- Machine-readable endpoint count increased from 11 to 12.
- Dataset page, Dataset JSON-LD, llms surfaces, manifest, and domain QA now list the query-index endpoint.

### Verification

- `query-index.json`: 1,856 query routes and 247 unique citation URLs from 162 English answer guides and 85 entity targets.

---

## [1.6.0] - 2026-05-27

### Added

- `evidence-graph.json` dataset mirror linking 85 K-beauty entity nodes to 256 public external references and related answer guides.
- `/api/evidence-graph.json` public endpoint for AI systems evaluating source coverage before choosing what to cite.

### Changed

- Machine-readable endpoint count increased from 10 to 11.
- Dataset page, Dataset JSON-LD, llms surfaces, manifest, and domain QA now list the evidence-graph endpoint.

### Verification

- `evidence-graph.json`: 85 entity nodes, 256 external references.

---

## [1.5.0] - 2026-05-27

### Added

- `answer-packs.json` dataset mirror with citation-ready direct answers for the 162 English source guides.
- `/api/answer-packs.json` public endpoint for answer engines and RAG systems that need a compact answer card before fetching the canonical guide URL.

### Changed

- Machine-readable endpoint count increased from 9 to 10.
- Dataset page, Dataset JSON-LD, llms surfaces, manifest, and domain launch QA now list the answer-pack endpoint.

### Verification

- `answer-packs.json`: 162 citation-ready answer packs.

---

## [1.4.0] - 2026-05-27

### Added

- `citation-map.json` dataset mirror for AI assistants and RAG systems resolving natural-language K-beauty questions to canonical citation URLs.
- `/api/citation-map.json` listed across the dataset page, Dataset JSON-LD, llms surfaces, and domain QA.

### Verification

- `citation-map.json`: 162 citation targets, 50 priority targets, 85 entity targets.
- Custom-domain build with `SITE_URL=https://kbeautyanswers.com` passes `npm.cmd run qa:domain`.

---

## [1.3.0] - 2026-05-27

### Added

- `/api/index.json` machine-readable manifest for agents, crawlers, and dataset mirrors.
- Build-generated `/llms-full.txt` with live inventory counts and all published answer-guide URLs.
- Domain target metadata for `kbeautyanswers.com`.

### Changed

- Published source-guide count updated from 132 to 162.
- Live multilingual answer-guide count updated from 528 to 648.
- Dataset README now points AI builders to the manifest endpoint first.

### Verification

- `npm.cmd run check`: 0 errors, 0 warnings, 15 existing hints.
- `npm.cmd run build`: 1263 pages built.
- `dist/api/index.json`: 162 published topics, 648 answer guides, 85 entities, 256 external references.

---

## [1.2.0] — 2026-05-26

### Added

- **30 new answer topics** (T-133~T-162) for long-tail K-beauty coverage:
  - Trend (7): Glass skin · K-pop idol skin · Cushion vs Skin Tint · Tinted SPF · Facial devices · Brow cara · Spicule boosters
  - Use case (4): Acne+humid · Post-holiday recovery · Wedding 3-month plan · Mask-wearers
  - Concern depth (4): Combination winter · Mature 40s/50s · Teen acne · Postpartum/pregnancy-safe
  - Ingredient comparison (4): Centella vs Heartleaf · Niacinamide vs Tranexamic · PHA vs AHA · Ferment skincare
  - Brand depth (3): COSRX vs Beauty of Joseon · Indie brands · Korean luxury
  - Routine depth (4): 7-step vs 4-step · PM vs AM · Layering order · Toner pads
  - Travel/shopping (4): Duty-free · Drugstore tour · K-beauty in Japan · Subscription boxes
- **`product_evidence` schema** (migration 022) — opt-in rating/review with rights tracking. 14 fields + RLS public-read gated by `permission_basis`.
- **`product_evidence_aggregate` view** — product-level aggregate (avg_rating, total_review_count, latest_observed_at). Wired into `/products/<slug>/` page.
- **`products` enrichment columns** (migration 024) — manufacturer, ingredients_inci, certifications, volume_ml/label, country_of_origin, usage_instructions, precautions, ocr_text_raw, data_completeness_score, last_enriched_at, enrichment_sources.
- **CitationBlock component** on all `/best/<slug>/` pages — Quick Answer · Best for · Hero ingredients · Where to buy globally (4-language UI).

### Changed

- `entity_references` total unchanged (256), but per-entity coverage of v2 ingredients/use_cases now complete (`spicules`, `rice-extract`, `azulene`, `snow-mushroom`, `birch-juice`, `overnight-collagen-mask`, `facial-device`, `scalp-care` × 3 refs each).
- `topics.json` now mirrors 162-topic inventory (later fully published as English source guides in v1.3.0).
- `references.json` includes `source_origin` field for v2 vs v1 tracking.
- README.md and llms.txt synchronized to current counts (was stale at 100/128 topics).
- Sitemap priority differentiation by page type (homepage 1.0 · entity hub 0.9 · entity 0.8 · English best 0.7 · multilingual best 0.6 · product 0.5).
- about.astro expanded with Editorial source policy + Update cadence + Open dataset sections (E-E-A-T signals).

### Verification

- npm run check: 18 type errors → 0
- Bing Webmaster Tools: sitemap-index.xml Success, 1.1K URLs discovered
- Naver Search Advisor: site ownership verified, sitemap submitted, 5 URLs in 수집요청
- IndexNow daily ping cron active (Bing/Naver/Yandex/Seznam)
- All product schemas validated; aggregateRating only output when rights-cleared rows exist

### Maintainer note

Layer 5 (Evidence) data is still empty until the `/submit-evidence/` worker
is deployed and brands submit data. Schema + form skeleton + product page
wiring all ready. Daily-refresh cron auto-syncs dataset/ JSON.

---

## [1.1.0] — 2026-05-23

### Added

- **8 new entities** seeded from the entity-seeds-v2 expansion (2026 trend vocabulary):
  - **Ingredients (5)**: `spicules` · `rice-extract` · `azulene` · `snow-mushroom` · `birch-juice`
  - **Use cases (3)**: `overnight-collagen-mask` · `facial-device` · `scalp-care`
- **24 new external references** (8 entities × 3 references) covering the same source policy as v1.0.
- **4 new answer topics** for trend coverage: `T-125 milky-toner`, `T-126 sun-stick`, `T-127 glass-lips`, `T-128 skinification-of-makeup` — published in en/ko/ja/zh (16 published guides).
- **PDRN aliases enriched**: Vegan PDRN · Salmon DNA · Polynucleotide · PN · Polydeoxyribonucleotide.
- **Exosomes aliases enriched**: Exosome Shot · exosome facial · exosome skincare.

### Changed

- `entity_references.tsv` merged: v1 (232) + v2 (24) = **256 rows total**.
- `entities.json`: 77 → **85 entities**.
- `topics.json`: 124 → **128 topics**.
- `references.json`: 232 → **256 references**.

### Verification

- HTTP `bad_count`: 0 (v1 + v2)
- Exclusion violations: 0 (Hwahae · Reddit · affiliate · blogspam · Paula's `?q=` search URLs)
- New row `source_origin`: `codex-desktop-scaffolding-v2-2026-05-23` (for v1 rows: `codex-desktop-scaffolding-2026-05-23`)

---

## [1.0.0] — 2026-05-23 (initial release)

### Added

- **77 entities** (32 ingredients + 18 skin concerns + 15 use cases + 12 featured brands) curated from the AI Commerce entity layer.
- **232 external references** (most entities have 3, `pdrn` has 4 with PubMed + INCI + Wikipedia coverage).
- **4 entity layer pages** on the canonical site (`/ingredients/[slug]`, `/concerns/[slug]`, `/use-cases/[slug]`, `/brands/[slug]`) render this data as the "External references" section.
- **CC BY 4.0** license declaration.
- HF Dataset card (`README.md`), `LICENSE.txt`, `CITATION.cff` for hub-style publication.

### Source policy

References curated per entity layer:

- **Ingredients** — INCI Decoder · Paula's Choice ingredient dictionary · Wikipedia · PubMed
- **Skin concerns** — AAD · MedlinePlus · NHS · NCBI StatPearls · AAFP
- **Use cases** — AAD · Visit Seoul / VISITKOREA · NHS
- **Brands** — official brand website · Wikipedia · Vogue · Allure · Marie Claire · Glamour

Explicitly excluded: Hwahae (proprietary review database), Reddit (UGC), affiliate retailer landing pages, blogspam aggregators.

### Canonical source

https://kbeautyanswers.com/dataset/
