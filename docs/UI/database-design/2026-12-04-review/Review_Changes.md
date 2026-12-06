# Database Design review 04 December 2026

The hosted PostgreSQL catalog was inspected read-only through the existing Supabase CLI login. No application records, passwords, password hashes, API tokens or .env files were read. No schema/data changes or Git mutations were performed.

## Corrections

- Replaced the migration-only 28-table / 258-column scope with the observed 47-table / 432-column catalog. The total includes 34 application entities and 13 existing Django/framework tables; these are not all newly created tables.
- Added Meta account, ad set, creative, ad and sync-log dictionaries plus workspace_env_settings; updated campaigns and ad_contents fields.
- Updated exact data types, nullable flags, defaults, PK/UQ/CHECK/FK definitions and 121 observed index definitions. Historical nullable data is not described as NOT NULL.
- Replaced malformed PDF-converted Word tables and tiny grouped drawings. The report keeps the supplied academic structure, Times New Roman, gray table headers, black headings and header/footer convention. Dictionaries are rebuilt so split source tables no longer lose their titles or columns.
- Added the Meta relational diagram. Every drawn arrow is a physical catalog FK; polymorphic approvals.target_id, embeddings.source_id, performance.import_batch_id and external text Meta IDs are not falsely presented as FKs. Full external/Auth relationships are retained in the 98-row physical register.
- Removed obsolete statements that Meta writes exclusively to a JSON store. Current service code uses MetaSyncService and user-scoped SupabaseDataClient. Schema existence is still not evidence of successful external delivery.
- Updated the table of contents and page numbering in Word and verified the exported layout. The final report has 84 pages, including a complete 47-table dictionary, constraints and index/FK appendices.

## Deliverables

- CastraVision_Database_Design_Reviewed.docx: corrected report; original file untouched.
- CastraVision_ERD_Full_Size.pdf: nine vector module diagrams, fully zoomable.
- CastraVision_Database_Diagrams_High_Resolution.zip: compact report diagrams and full-column versions in SVG, PNG and PDF. Every PNG is at least 3,200 pixels wide; SVG/PDF are vector, so zoom does not introduce raster blur.
- diagrams/04-measurement.png: enlarged replacement for the example supplied by the user. The -full version includes every column and a numbered FK mapping register.

## Verification limits

All 47 tables, all 432 field names and all 98 FK definitions were checked against the captured catalog. Nine full-column module images cover all observed tables; cross-module relationships are listed in the complete dictionary/register instead of being invented or crowded into every drawing. RLS flags and constraints are metadata, not certification of every permission, RPC or external Meta operation. Managed Supabase Auth internals are intentionally excluded from the full dictionary. Rendering used native Microsoft Word because the packaged renderer could not find LibreOffice; pages were rasterized for visual review with the bundled PDF runtime.
