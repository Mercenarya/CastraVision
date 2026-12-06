# CastraVision Database Design

## Latest hosted refresh — 03 December 2026

- [Vietnamese team-lead handoff PDF](2026-12-03-hosted/Bao-cao-gui-nhom-truong-Meta-Ads-Supabase-2026-12-03.pdf), [editable Markdown](2026-12-03-hosted/Bao-cao-gui-nhom-truong-Meta-Ads-Supabase-2026-12-03.md), and [complete handoff ZIP](2026-12-03-hosted/Bao-cao-gui-nhom-truong-Meta-Ads-Supabase-2026-12-03.zip): full evidence, 12 findings, field mapping, source references, schema dictionary, migration reconciliation and proposed acceptance checks. Explicitly distinguishes committed main from the uncommitted local connector guard.
- [Updated ERD PDF](2026-12-03-hosted/CastraVision_ERD_2026-12-03.pdf): nine vector diagrams with all captured fields and physical FK relationships.
- [Hosted schema report PDF](2026-12-03-hosted/CastraVision_Database_Design_2026-12-03.pdf) and [editable Markdown](2026-12-03-hosted/CastraVision_Database_Design_2026-12-03.md): as-deployed field dictionary, Meta component mappings and reconciliation notes.
- [Mermaid ERD source](2026-12-03-hosted/all-relations.mmd) and [schema-only metadata](2026-12-03-hosted/hosted-schema-metadata.json).

The refresh was captured with read-only catalog SELECTs from the hosted project. It covers 47 tables / 432 columns / 98 physical FKs, including existing Django/framework persistence. Five Meta tables, `workspace_env_settings`, and additional fields in existing application tables are absent from the previous application inventory. Main still resolves to `198538f`; no Meta DDL is present in its migration files and no corresponding new history entry identifies the Meta changes. The current Meta API still uses a JSON store, so the mapping report explicitly identifies missing persistence paths rather than claiming integration is complete. No hosted data or schema was modified; no environment file was read.

Regenerate the snapshot with `capture_hosted_catalog.py` using the existing Supabase CLI login, then `export_hosted_diagrams.py`. The latter needs the existing virtualenv's ReportLab and system Python's pypdf. No new dependency was installed. The older files below remain the historical 26-November baseline; they are not an as-deployed specification for the new Meta schema.

## Deliverables

- `CastraVision_Database_Design.pdf`: English capstone-style report formatted against the supplied reference, with linked contents and bookmarks.
- `CastraVision_Database_Design.md`: editable report content.
- `diagrams/`: five vector SVG relationship diagrams.
- `schema-inventory.json`: migration-derived application schema inventory.
- `django-model-inventory.json`: separate Django model metadata, without user records.
- `document-validation.json`: generated coverage and source revision summary.

## Evidence boundary

Prepared from repository revision `b418057baee4b511913b8aa65869485884111d43`, using 26 migration files and the relevant application code. Covers 28 application-defined Supabase tables, 258 columns, 74 declared foreign keys and 38 explicit indexes. Supabase-managed Auth internals and Django auxiliary persistence are documented separately.

No hosted catalog query, database mutation, environment-file inspection or customer row inspection was performed. The document distinguishes physical foreign keys from logical associations, current behavior from proposed improvements, and application labels from stored role values. The reference PDF supplies structure only.

## Verification

- Revision 1.1 uses the reference's A4 margins, Times New Roman 13-point typography, document-control/revision tables, separate contents/list-of-figure pages, numbered body headers/footers and five-column data dictionaries. Additional technical detail is retained in appendices. See `document-validation.json` for the current page count.
- Generated PDF: no blank pages, replacement glyphs or text blocks outside safe page bounds.
- Visually inspected all page contact sheets and full-size ERD/data-dictionary samples.
- Generator checks every application column has a reviewed description and all extracted physical FK endpoints resolve.
- `npm run lint`: succeeded; 18 existing frontend warnings.
- `npm run build`: succeeded; existing bundle-size warning.
- `git diff --check`: succeeded. No commit or push performed.

## Regeneration

Run `format_template.py` from this directory or the repository root with Python and ReportLab installed. It imports `build_document.py`, applies the supplied reference's presentation, reads migrations without executing SQL and writes the PDF, Markdown, SVGs and inventory in this directory. Fonts are read from Windows Times New Roman, Arial and Consolas. Running `build_document.py` directly recreates the superseded original presentation. The Markdown retains the full editable content; the precise reference layout is implemented in the PDF formatter. `extract_schema.py` is a limited documentation extractor, not a PostgreSQL parser/executor; changes to SQL syntax require review before using its results as evidence.

The separate Django model inventory must be refreshed from model metadata when those models change. The current generator deliberately asserts the reviewed 28-table / 258-column baseline so schema drift requires a conscious documentation update.
