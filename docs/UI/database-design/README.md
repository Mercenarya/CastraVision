# CastraVision Database Design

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
