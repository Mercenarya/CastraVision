# CastraVision Database Design - Hosted Schema Refresh

Version 1.2 supplement | 03 December 2026 | English capstone report

Repository: `198538fee579c4075f99041ffcaa3f7a59464884`. Project: `oviqgptccjjdaaqxabwv`.
Catalog captured at: `2026-12-03T15:04:57.387697+00:00`.

## 1. Evidence and scope

The hosted catalog contains **47 tables, 432 columns and 98 declared foreign keys** in public, platform_private and membership_private. This total includes existing Django/framework tables; it is not the count of newly designed application entities.

Read-only catalog inspection only: no business records, credentials, environment files, migration bodies or Meta API payloads were extracted. Auth internals are excluded; auth.users is shown only as an external identity boundary. RLS is enabled on all captured tables; enabled RLS alone is not proof that all policies or RPCs are correct.

## 2. Repository and migration reconciliation

origin/main and local HEAD both resolve to 198538f at the time of inspection. The fetch found no newer main commit. Existing uncommitted work was preserved.

The hosted migration history has 18 entries. It contains no Meta-named migration. The new Meta tables/fields are therefore observable schema drift, but their creating SQL/version cannot be inferred from the catalog. Request the exact migration files from the team lead; do not fabricate migration timestamps or replay initial migrations against hosted.

The local uncommitted 20261202060000 content-policy migration is not recorded in hosted history. Absence of a history entry does not by itself prove whether equivalent SQL was run manually.

### Tables absent from the previous 26-November application inventory

- `public.CastraServices_businessaccount`
- `public.CastraServices_campaignimport`
- `public.CastraServices_knowledgechunk`
- `public.auth_group`
- `public.auth_group_permissions`
- `public.auth_permission`
- `public.auth_user`
- `public.auth_user_groups`
- `public.auth_user_user_permissions`
- `public.django_admin_log`
- `public.django_content_type`
- `public.django_migrations`
- `public.django_session`
- `public.meta_ad_accounts`
- `public.meta_ad_creatives`
- `public.meta_ad_sets`
- `public.meta_ads`
- `public.meta_sync_logs`
- `public.workspace_env_settings`

Django/framework tables in this list were excluded from the old application inventory; they must not automatically be described as newly created.

### Column-name differences against the previous inventory

- `public.ad_contents`: added `last_synced_at`, `meta_ad_id`, `meta_creative_id`, `sync_error_log`, `sync_status`; absent none.
- `public.campaigns`: added `ad_account_id`, `daily_budget`, `deleted_at`, `last_synced_at`, `lifetime_budget`, `meta_campaign_id`, `objective`, `sync_error_log`, `sync_status`; absent none.

Historical raw metric columns are nullable in hosted. This differs from normal-path assumptions in the previous report; use this catalog dictionary for the as-deployed nullability.

## 3. Meta component-to-database field alignment

| Component | UI / API field | Observed DB destination | Status / limitation |
|---|---|---|---|
| Campaign identity | campaign_id / campaign_name | campaigns.meta_campaign_id / campaigns.name | Internal campaigns.id remains UUID; Meta ID is text. Existing API still uses JSON store. |
| Campaign configuration | objective / status / daily_budget | campaigns.objective / status / daily_budget | Fields exist; adapter and write path not yet connected to hosted tables. |
| Account association | ad_account_id | campaigns.ad_account_id; meta_ad_accounts.ad_account_id | Text association only; no FK from campaigns to meta_ad_accounts was observed. |
| Ad set identity | adset_id / adset_name | meta_ad_sets.meta_adset_id / name | meta_ad_sets.id is internal UUID; campaign_id FK points to campaigns.id. |
| Targeting | targeting / targeting_summary | meta_ad_sets.targeting (jsonb) | Current UI sends a text summary; needs an explicit structured mapping. |
| Ad identity | ad_id / ad_name | meta_ads.meta_ad_id / name | meta_ads.adset_id references internal UUID, not the external text ID. |
| Creative | headline / body / cta / image_url | meta_ad_creatives.title / body / cta_type / media_url | Candidate field mapping; image/video/media selection and CTA semantics need adapter validation. |
| Creative linkage | creative identity / content | meta_ads.creative_id; meta_ad_creatives.ad_content_id | Declared physical FKs; Meta external IDs stored separately. |
| Product presentation | product_name / product_sku / product_price | No dedicated matching columns in captured Meta tables | Do not silently store in name/body or claim persisted; explicit product model/mapping needed. |
| Media presentation | creative_type / video_url / thumbnail_url | media_url / video_id / image_hash (partial) | Not a one-to-one mapping; absent UI aliases must be documented. |
| Daily metrics | spend / impressions / clicks / conversions / revenue | campaign_performance (campaign/day/channel) | No Meta ad/ad-set FK or Meta daily insights table observed; not equivalent to ad-level storage. |
| Derived metrics | total_* / avg_roas / avg_cpa / avg_ctr | Calculated projections from raw metrics | No matching persisted aggregate columns; use sum(revenue)/sum(spend), not mean of ROAS. |
| UI state | toggle_active / delivery_status / period | Derived from status/effective_status and dates | Presentation fields are not separate observed DB columns. |
| Synchronization | meta_synced / sync errors | sync_status / last_synced_at / sync_error_log; meta_sync_logs | Columns exist; presence alone does not prove the existing API writes them. |

### Critical relation boundaries

- Internal primary keys are UUIDs. External Meta IDs are text and must not be substituted into UUID foreign keys.
- campaigns.ad_account_id and meta_ad_sets.meta_campaign_id are not declared foreign keys to their text-ID counterparts.
- Individual workspace_id FKs do not, by themselves, enforce same-workspace pairing of every campaign/ad-set/creative reference. Additional policies/triggers/RPC checks require separate review.
- The current meta_ads_api.py reads/writes config/meta_campaigns_store.json. The local scoped-connector guard remains in place; schema existence does not prove an operational scoped Meta connector.
- workspace_env_settings contains encrypted_payload/configured_keys metadata columns. No contents were read and the encryption implementation was not verified by this schema inspection.

## 4. Relationship diagrams

SVGs show full fields, nullability and physical FK links. External parent boxes intentionally omit fields. The Mermaid source includes all captured tables and declared FK links; it does not invent polymorphic or text-ID relations.

### Meta Ads: hosted entities and identifiers

![Meta Ads: hosted entities and identifiers](01-meta-ads.svg)

### Identity, Workspace and Team scope

![Identity, Workspace and Team scope](02-identity-teams.svg)

### Marketing content and approval workflow

![Marketing content and approval workflow](03-content-workflow.svg)

### Performance, reports and notifications

![Performance, reports and notifications](04-measurement.svg)

### Invitations and join requests

![Invitations and join requests](05-membership.svg)

### Platform administration and workspace configuration

![Platform administration and workspace configuration](06-platform.svg)

### Existing Django / auxiliary persistence

![Existing Django / auxiliary persistence](07-legacy-1.svg)

### Existing Django / auxiliary persistence

![Existing Django / auxiliary persistence](07-legacy-2.svg)

### Existing Django / auxiliary persistence

![Existing Django / auxiliary persistence](07-legacy-3.svg)

## 5. Complete as-deployed data dictionary

PK/FK/UQ are column memberships in declared constraints. Composite uniqueness must be read from the constraint register; a member column alone is not necessarily unique.

### membership_private.password_setup

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| user_id | uuid | No | PK/FK |
| completed | boolean | No | - |

- P `password_setup_pkey` (user_id).
- F `password_setup_user_id_fkey` (user_id) -> auth.users(id); ON DELETE CASCADE.

### platform_private.audit_events

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | Yes | FK |
| actor_id | uuid | No | FK |
| action | text | No | - |
| changes | jsonb | No | - |
| created_at | timestamp with time zone | No | - |

- F `audit_events_actor_id_fkey` (actor_id) -> auth.users(id); ON DELETE NO ACTION.
- P `audit_events_pkey` (id).
- F `audit_events_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE SET NULL.

### platform_private.companies

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| workspace_id | uuid | No | PK/FK |
| slug | text | No | UQ |
| legal_entity | text | No | - |
| domain | text | No | - |
| notes | text | No | - |
| status | text | No | - |
| version | integer | No | - |
| created_by | uuid | Yes | FK/UQ |
| request_id | uuid | Yes | UQ |
| request_payload | jsonb | Yes | - |
| created_at | timestamp with time zone | No | - |
| updated_at | timestamp with time zone | No | - |

- F `companies_created_by_fkey` (created_by) -> auth.users(id); ON DELETE NO ACTION.
- U `companies_created_by_request_id_key` (created_by, request_id).
- P `companies_pkey` (workspace_id).
- U `companies_slug_key` (slug).
- F `companies_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### platform_private.event_receipts

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| event_id | uuid | No | PK/FK |
| user_id | uuid | No | PK/FK |
| read_at | timestamp with time zone | No | - |

- F `event_receipts_event_id_fkey` (event_id) -> platform_private.audit_events(id); ON DELETE NO ACTION.
- P `event_receipts_pkey` (event_id, user_id).
- F `event_receipts_user_id_fkey` (user_id) -> auth.users(id); ON DELETE NO ACTION.

### platform_private.manager_invitations

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK |
| normalized_email | text | No | - |
| created_by | uuid | No | FK |
| status | text | No | - |
| expires_at | timestamp with time zone | No | - |
| accepted_by | uuid | Yes | FK |
| delivery_status | text | No | - |
| attempt_id | uuid | Yes | - |
| attempt_at | timestamp with time zone | Yes | - |
| created_at | timestamp with time zone | No | - |

- F `manager_invitations_accepted_by_fkey` (accepted_by) -> auth.users(id); ON DELETE NO ACTION.
- F `manager_invitations_created_by_fkey` (created_by) -> auth.users(id); ON DELETE NO ACTION.
- P `manager_invitations_pkey` (id).
- F `manager_invitations_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.CastraServices_businessaccount

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | bigint | No | PK |
| business_name | character varying(120) | No | - |
| industry | character varying(120) | No | - |
| business_size | character varying(20) | No | - |
| target_customers | text | No | - |
| primary_goal | character varying(300) | No | - |
| product_service | character varying(500) | No | - |
| preferred_channels | jsonb | No | - |
| monthly_budget | bigint | No | - |
| currency | character varying(3) | No | - |
| updated_at | timestamp with time zone | No | - |
| user_id | integer | No | FK/UQ |

- P `CastraServices_businessaccount_pkey` (id).
- F `CastraServices_businessaccount_user_id_f923c303_fk_auth_user_id` (user_id) -> public.auth_user(id); ON DELETE NO ACTION.
- U `CastraServices_businessaccount_user_id_key` (user_id).

### public.CastraServices_campaignimport

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | bigint | No | PK |
| filename | character varying(255) | No | - |
| row_count | integer | No | - |
| normalized_rows | jsonb | No | - |
| created_at | timestamp with time zone | No | - |
| user_id | integer | No | FK |

- P `CastraServices_campaignimport_pkey` (id).
- F `CastraServices_campaignimport_user_id_dcb6fe80_fk_auth_user_id` (user_id) -> public.auth_user(id); ON DELETE NO ACTION.

### public.CastraServices_knowledgechunk

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | bigint | No | PK |
| source | character varying(32) | No | UQ |
| external_id | character varying(160) | No | UQ |
| title | character varying(255) | No | - |
| content | text | No | - |
| content_hash | character varying(64) | No | - |
| metadata | jsonb | No | - |
| embedding | vector(1536) | Yes | - |
| embedded_at | timestamp with time zone | Yes | - |
| created_at | timestamp with time zone | No | - |
| updated_at | timestamp with time zone | No | - |

- P `CastraServices_knowledgechunk_pkey` (id).
- U `unique_knowledge_chunk` (source, external_id).

### public.ad_contents

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK |
| strategy_id | uuid | Yes | FK |
| channel | text | No | - |
| headline | text | Yes | - |
| description | text | Yes | - |
| cta | text | Yes | - |
| image_prompt | text | Yes | - |
| tone | text | Yes | - |
| status | text | No | - |
| created_by | uuid | Yes | FK |
| created_at | timestamp with time zone | No | - |
| team_id | uuid | Yes | FK |
| campaign_id | uuid | Yes | FK |
| meta_creative_id | text | Yes | - |
| meta_ad_id | text | Yes | - |
| sync_status | text | No | - |
| last_synced_at | timestamp with time zone | Yes | - |
| sync_error_log | text | Yes | - |

- F `ad_contents_campaign_id_workspace_id_fkey` (campaign_id, workspace_id) -> public.campaigns(id, workspace_id); ON DELETE NO ACTION.
- F `ad_contents_created_by_fkey` (created_by) -> auth.users(id); ON DELETE NO ACTION.
- P `ad_contents_pkey` (id).
- F `ad_contents_strategy_id_fkey` (strategy_id) -> public.strategies(id); ON DELETE NO ACTION.
- F `ad_contents_team_id_workspace_id_fkey` (team_id, workspace_id) -> public.workspace_teams(id, workspace_id); ON DELETE NO ACTION.
- F `ad_contents_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.approvals

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK |
| target_type | text | No | - |
| target_id | uuid | No | - |
| status | text | No | - |
| reviewer_id | uuid | Yes | FK |
| reject_reason | text | Yes | - |
| reviewed_at | timestamp with time zone | Yes | - |
| created_at | timestamp with time zone | No | - |
| team_id | uuid | Yes | FK |
| campaign_id | uuid | Yes | FK |
| created_by | uuid | Yes | FK |
| title | text | Yes | - |
| payload | jsonb | No | - |
| version | integer | No | - |
| request_id | uuid | Yes | - |
| last_decision_request | uuid | Yes | - |

- F `approvals_campaign_id_workspace_id_fkey` (campaign_id, workspace_id) -> public.campaigns(id, workspace_id); ON DELETE NO ACTION.
- F `approvals_created_by_fkey` (created_by) -> auth.users(id); ON DELETE NO ACTION.
- P `approvals_pkey` (id).
- F `approvals_reviewer_id_fkey` (reviewer_id) -> auth.users(id); ON DELETE NO ACTION.
- F `approvals_team_id_workspace_id_fkey` (team_id, workspace_id) -> public.workspace_teams(id, workspace_id); ON DELETE NO ACTION.
- F `approvals_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.audit_logs

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK |
| actor_id | uuid | Yes | FK |
| action | text | No | - |
| entity_type | text | No | - |
| entity_id | uuid | Yes | - |
| before_value | jsonb | Yes | - |
| after_value | jsonb | Yes | - |
| created_at | timestamp with time zone | No | - |

- F `audit_logs_actor_id_fkey` (actor_id) -> auth.users(id); ON DELETE NO ACTION.
- P `audit_logs_pkey` (id).
- F `audit_logs_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.auth_group

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | integer | No | PK |
| name | character varying(150) | No | UQ |

- U `auth_group_name_key` (name).
- P `auth_group_pkey` (id).

### public.auth_group_permissions

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | bigint | No | PK |
| group_id | integer | No | FK/UQ |
| permission_id | integer | No | FK/UQ |

- F `auth_group_permissio_permission_id_84c5c92e_fk_auth_perm` (permission_id) -> public.auth_permission(id); ON DELETE NO ACTION.
- F `auth_group_permissions_group_id_b120cbf9_fk_auth_group_id` (group_id) -> public.auth_group(id); ON DELETE NO ACTION.
- U `auth_group_permissions_group_id_permission_id_0cd325b0_uniq` (group_id, permission_id).
- P `auth_group_permissions_pkey` (id).

### public.auth_permission

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | integer | No | PK |
| name | character varying(255) | No | - |
| content_type_id | integer | No | FK/UQ |
| codename | character varying(100) | No | UQ |

- F `auth_permission_content_type_id_2f476e4b_fk_django_co` (content_type_id) -> public.django_content_type(id); ON DELETE NO ACTION.
- U `auth_permission_content_type_id_codename_01ab375a_uniq` (content_type_id, codename).
- P `auth_permission_pkey` (id).

### public.auth_user

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | integer | No | PK |
| password | character varying(128) | No | - |
| last_login | timestamp with time zone | Yes | - |
| is_superuser | boolean | No | - |
| username | character varying(150) | No | UQ |
| first_name | character varying(150) | No | - |
| last_name | character varying(150) | No | - |
| email | character varying(254) | No | - |
| is_staff | boolean | No | - |
| is_active | boolean | No | - |
| date_joined | timestamp with time zone | No | - |

- P `auth_user_pkey` (id).
- U `auth_user_username_key` (username).

### public.auth_user_groups

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | bigint | No | PK |
| user_id | integer | No | FK/UQ |
| group_id | integer | No | FK/UQ |

- F `auth_user_groups_group_id_97559544_fk_auth_group_id` (group_id) -> public.auth_group(id); ON DELETE NO ACTION.
- P `auth_user_groups_pkey` (id).
- F `auth_user_groups_user_id_6a12ed8b_fk_auth_user_id` (user_id) -> public.auth_user(id); ON DELETE NO ACTION.
- U `auth_user_groups_user_id_group_id_94350c0c_uniq` (user_id, group_id).

### public.auth_user_user_permissions

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | bigint | No | PK |
| user_id | integer | No | FK/UQ |
| permission_id | integer | No | FK/UQ |

- F `auth_user_user_permi_permission_id_1fbb5f2c_fk_auth_perm` (permission_id) -> public.auth_permission(id); ON DELETE NO ACTION.
- P `auth_user_user_permissions_pkey` (id).
- F `auth_user_user_permissions_user_id_a95ead1b_fk_auth_user_id` (user_id) -> public.auth_user(id); ON DELETE NO ACTION.
- U `auth_user_user_permissions_user_id_permission_id_14a6b632_uniq` (user_id, permission_id).

### public.budget_proposals

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK |
| channel | text | No | - |
| current_allocation | numeric | Yes | - |
| proposed_allocation | numeric | Yes | - |
| estimated_cpa | numeric | Yes | - |
| status | text | No | - |
| created_at | timestamp with time zone | No | - |
| team_id | uuid | Yes | FK |
| campaign_id | uuid | Yes | FK |

- F `budget_proposals_campaign_id_workspace_id_fkey` (campaign_id, workspace_id) -> public.campaigns(id, workspace_id); ON DELETE NO ACTION.
- P `budget_proposals_pkey` (id).
- F `budget_proposals_team_id_workspace_id_fkey` (team_id, workspace_id) -> public.workspace_teams(id, workspace_id); ON DELETE NO ACTION.
- F `budget_proposals_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.business_profiles

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK |
| industry | text | Yes | - |
| company_size | text | Yes | - |
| target_customer | text | Yes | - |
| created_at | timestamp with time zone | No | - |
| updated_at | timestamp with time zone | No | - |
| product_service | text | Yes | - |
| primary_goal | text | Yes | - |
| preferred_channels | jsonb | No | - |
| monthly_budget | numeric | No | - |
| currency | text | No | - |
| brand_safety_rules | jsonb | No | - |

- P `business_profiles_pkey` (id).
- F `business_profiles_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.campaign_performance

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK |
| channel | text | No | - |
| campaign_name | text | Yes | - |
| ctr | numeric | Yes | - |
| cpa | numeric | Yes | - |
| roas | numeric | Yes | - |
| impressions | bigint | Yes | - |
| spend | numeric | Yes | - |
| record_date | date | No | - |
| source | text | No | - |
| created_at | timestamp with time zone | No | - |
| clicks | bigint | Yes | - |
| conversions | bigint | Yes | - |
| revenue | numeric | Yes | - |
| import_batch_id | uuid | Yes | - |
| source_filename | text | Yes | - |
| source_row | integer | Yes | - |
| created_by | uuid | Yes | FK |
| metric_provenance | text | No | - |
| team_id | uuid | Yes | FK |
| campaign_id | uuid | Yes | FK |

- F `campaign_performance_campaign_id_workspace_id_fkey` (campaign_id, workspace_id) -> public.campaigns(id, workspace_id); ON DELETE NO ACTION.
- F `campaign_performance_created_by_fkey` (created_by) -> auth.users(id); ON DELETE SET NULL.
- P `campaign_performance_pkey` (id).
- F `campaign_performance_team_id_workspace_id_fkey` (team_id, workspace_id) -> public.workspace_teams(id, workspace_id); ON DELETE NO ACTION.
- F `campaign_performance_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.campaigns

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK/UQ |
| workspace_id | uuid | No | FK/UQ |
| team_id | uuid | No | FK |
| name | text | No | - |
| budget | numeric | No | - |
| currency | text | No | - |
| channels | text[] | No | - |
| allocations | jsonb | No | - |
| status | text | No | - |
| created_by | uuid | No | FK/UQ |
| request_id | uuid | No | UQ |
| created_at | timestamp with time zone | No | - |
| ad_account_id | text | Yes | - |
| meta_campaign_id | text | Yes | - |
| objective | text | No | - |
| daily_budget | numeric | Yes | - |
| lifetime_budget | numeric | Yes | - |
| sync_status | text | No | - |
| last_synced_at | timestamp with time zone | Yes | - |
| sync_error_log | text | Yes | - |
| deleted_at | timestamp with time zone | Yes | - |

- F `campaigns_created_by_fkey` (created_by) -> auth.users(id); ON DELETE NO ACTION.
- U `campaigns_id_workspace_id_key` (id, workspace_id).
- P `campaigns_pkey` (id).
- F `campaigns_team_id_workspace_id_fkey` (team_id, workspace_id) -> public.workspace_teams(id, workspace_id); ON DELETE NO ACTION.
- U `campaigns_workspace_id_created_by_request_id_key` (workspace_id, created_by, request_id).
- F `campaigns_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.competitor_insights

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK |
| keyword | text | No | - |
| summary | text | Yes | - |
| created_by | uuid | Yes | FK |
| created_at | timestamp with time zone | No | - |

- F `competitor_insights_created_by_fkey` (created_by) -> auth.users(id); ON DELETE NO ACTION.
- P `competitor_insights_pkey` (id).
- F `competitor_insights_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.django_admin_log

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | integer | No | PK |
| action_time | timestamp with time zone | No | - |
| object_id | text | Yes | - |
| object_repr | character varying(200) | No | - |
| action_flag | smallint | No | - |
| change_message | text | No | - |
| content_type_id | integer | Yes | FK |
| user_id | integer | No | FK |

- F `django_admin_log_content_type_id_c4bce8eb_fk_django_co` (content_type_id) -> public.django_content_type(id); ON DELETE NO ACTION.
- P `django_admin_log_pkey` (id).
- F `django_admin_log_user_id_c564eba6_fk_auth_user_id` (user_id) -> public.auth_user(id); ON DELETE NO ACTION.

### public.django_content_type

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | integer | No | PK |
| app_label | character varying(100) | No | UQ |
| model | character varying(100) | No | UQ |

- U `django_content_type_app_label_model_76bd3d3b_uniq` (app_label, model).
- P `django_content_type_pkey` (id).

### public.django_migrations

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | bigint | No | PK |
| app | character varying(255) | No | - |
| name | character varying(255) | No | - |
| applied | timestamp with time zone | No | - |

- P `django_migrations_pkey` (id).

### public.django_session

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| session_key | character varying(40) | No | PK |
| session_data | text | No | - |
| expire_date | timestamp with time zone | No | - |

- P `django_session_pkey` (session_key).

### public.membership_notifications

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK |
| recipient_id | uuid | No | FK |
| event_type | text | No | - |
| request_id | uuid | Yes | FK |
| invitation_id | uuid | Yes | FK |
| created_at | timestamp with time zone | No | - |
| read_at | timestamp with time zone | Yes | - |

- F `membership_notifications_invitation_id_fkey` (invitation_id) -> public.workspace_invitations(id); ON DELETE SET NULL.
- P `membership_notifications_pkey` (id).
- F `membership_notifications_recipient_id_fkey` (recipient_id) -> auth.users(id); ON DELETE CASCADE.
- F `membership_notifications_request_id_fkey` (request_id) -> public.workspace_join_requests(id); ON DELETE SET NULL.
- F `membership_notifications_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.meta_ad_accounts

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK/UQ |
| ad_account_id | text | No | UQ |
| account_name | text | No | - |
| page_id | text | No | - |
| pixel_id | text | No | - |
| token_status | text | No | - |
| last_synced_at | timestamp with time zone | Yes | - |
| created_at | timestamp with time zone | No | - |
| updated_at | timestamp with time zone | No | - |

- P `meta_ad_accounts_pkey` (id).
- U `meta_ad_accounts_workspace_id_ad_account_id_key` (workspace_id, ad_account_id).
- F `meta_ad_accounts_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.meta_ad_creatives

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK/UQ |
| ad_content_id | uuid | Yes | FK |
| meta_creative_id | text | Yes | UQ |
| page_id | text | No | - |
| name | text | No | - |
| title | text | No | - |
| body | text | No | - |
| cta_type | text | No | - |
| link_url | text | No | - |
| media_url | text | No | - |
| image_hash | text | No | - |
| video_id | text | No | - |
| sync_status | text | No | - |
| last_synced_at | timestamp with time zone | Yes | - |
| sync_error_log | text | Yes | - |
| deleted_at | timestamp with time zone | Yes | - |
| created_at | timestamp with time zone | No | - |
| updated_at | timestamp with time zone | No | - |

- F `meta_ad_creatives_ad_content_id_fkey` (ad_content_id) -> public.ad_contents(id); ON DELETE SET NULL.
- P `meta_ad_creatives_pkey` (id).
- F `meta_ad_creatives_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- U `meta_ad_creatives_workspace_id_meta_creative_id_key` (workspace_id, meta_creative_id).

### public.meta_ad_sets

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK/UQ |
| campaign_id | uuid | Yes | FK |
| meta_adset_id | text | Yes | UQ |
| meta_campaign_id | text | Yes | - |
| name | text | No | - |
| status | text | No | - |
| effective_status | text | No | - |
| daily_budget | numeric | Yes | - |
| lifetime_budget | numeric | Yes | - |
| optimization_goal | text | No | - |
| billing_event | text | No | - |
| targeting | jsonb | No | - |
| start_time | timestamp with time zone | Yes | - |
| end_time | timestamp with time zone | Yes | - |
| sync_status | text | No | - |
| last_synced_at | timestamp with time zone | Yes | - |
| sync_error_log | text | Yes | - |
| deleted_at | timestamp with time zone | Yes | - |
| created_at | timestamp with time zone | No | - |
| updated_at | timestamp with time zone | No | - |

- F `meta_ad_sets_campaign_id_fkey` (campaign_id) -> public.campaigns(id); ON DELETE SET NULL.
- P `meta_ad_sets_pkey` (id).
- F `meta_ad_sets_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- U `meta_ad_sets_workspace_id_meta_adset_id_key` (workspace_id, meta_adset_id).

### public.meta_ads

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK/UQ |
| adset_id | uuid | Yes | FK |
| creative_id | uuid | Yes | FK |
| ad_content_id | uuid | Yes | FK |
| meta_ad_id | text | Yes | UQ |
| meta_adset_id | text | Yes | - |
| meta_creative_id | text | Yes | - |
| name | text | No | - |
| status | text | No | - |
| effective_status | text | No | - |
| sync_status | text | No | - |
| last_synced_at | timestamp with time zone | Yes | - |
| sync_error_log | text | Yes | - |
| deleted_at | timestamp with time zone | Yes | - |
| created_at | timestamp with time zone | No | - |
| updated_at | timestamp with time zone | No | - |

- F `meta_ads_ad_content_id_fkey` (ad_content_id) -> public.ad_contents(id); ON DELETE SET NULL.
- F `meta_ads_adset_id_fkey` (adset_id) -> public.meta_ad_sets(id); ON DELETE SET NULL.
- F `meta_ads_creative_id_fkey` (creative_id) -> public.meta_ad_creatives(id); ON DELETE SET NULL.
- P `meta_ads_pkey` (id).
- F `meta_ads_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- U `meta_ads_workspace_id_meta_ad_id_key` (workspace_id, meta_ad_id).

### public.meta_sync_logs

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK |
| actor_id | uuid | Yes | FK |
| action | text | No | - |
| entity_type | text | No | - |
| entity_id | text | Yes | - |
| meta_id | text | Yes | - |
| request_payload | jsonb | No | - |
| response_payload | jsonb | No | - |
| http_status | integer | Yes | - |
| sync_status | text | No | - |
| error_code | text | Yes | - |
| created_at | timestamp with time zone | No | - |

- F `meta_sync_logs_actor_id_fkey` (actor_id) -> auth.users(id); ON DELETE SET NULL.
- P `meta_sync_logs_pkey` (id).
- F `meta_sync_logs_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.notifications

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK |
| user_id | uuid | No | FK |
| type | text | No | - |
| message | text | No | - |
| is_read | boolean | No | - |
| created_at | timestamp with time zone | No | - |
| entity_id | uuid | Yes | - |
| entity_type | text | Yes | - |

- P `notifications_pkey` (id).
- F `notifications_user_id_fkey` (user_id) -> auth.users(id); ON DELETE CASCADE.
- F `notifications_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.profiles

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK/FK |
| full_name | text | Yes | - |
| avatar_url | text | Yes | - |
| created_at | timestamp with time zone | No | - |
| updated_at | timestamp with time zone | No | - |

- F `profiles_id_fkey` (id) -> auth.users(id); ON DELETE CASCADE.
- P `profiles_pkey` (id).

### public.proposal_revisions

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK |
| approval_id | uuid | No | FK/UQ |
| version | integer | No | UQ |
| actor_id | uuid | No | FK |
| operation | text | No | - |
| payload | jsonb | No | - |
| note | text | No | - |
| created_at | timestamp with time zone | No | - |

- F `proposal_revisions_actor_id_fkey` (actor_id) -> auth.users(id); ON DELETE NO ACTION.
- F `proposal_revisions_approval_id_fkey` (approval_id) -> public.approvals(id); ON DELETE CASCADE.
- U `proposal_revisions_approval_id_version_key` (approval_id, version).
- P `proposal_revisions_pkey` (id).
- F `proposal_revisions_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.reports

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK |
| format | text | No | - |
| params | jsonb | Yes | - |
| file_url | text | Yes | - |
| status | text | No | - |
| requested_by | uuid | Yes | FK |
| created_at | timestamp with time zone | No | - |

- P `reports_pkey` (id).
- F `reports_requested_by_fkey` (requested_by) -> auth.users(id); ON DELETE NO ACTION.
- F `reports_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.strategies

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK |
| business_profile_id | uuid | Yes | FK |
| objective | text | Yes | - |
| expected_budget | numeric | Yes | - |
| recommended_channels | jsonb | Yes | - |
| key_message | text | Yes | - |
| target_segment | text | Yes | - |
| ai_reasoning | text | Yes | - |
| created_by | uuid | Yes | FK |
| created_at | timestamp with time zone | No | - |
| team_id | uuid | Yes | FK |
| campaign_id | uuid | Yes | FK |
| generation | jsonb | Yes | - |

- F `strategies_business_profile_id_fkey` (business_profile_id) -> public.business_profiles(id); ON DELETE NO ACTION.
- F `strategies_campaign_id_workspace_id_fkey` (campaign_id, workspace_id) -> public.campaigns(id, workspace_id); ON DELETE NO ACTION.
- F `strategies_created_by_fkey` (created_by) -> auth.users(id); ON DELETE NO ACTION.
- P `strategies_pkey` (id).
- F `strategies_team_id_workspace_id_fkey` (team_id, workspace_id) -> public.workspace_teams(id, workspace_id); ON DELETE NO ACTION.
- F `strategies_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.strategy_context_embeddings

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK |
| source_type | text | No | - |
| source_id | uuid | Yes | - |
| content | text | No | - |
| embedding | vector(1536) | Yes | - |
| created_at | timestamp with time zone | No | - |

- P `strategy_context_embeddings_pkey` (id).
- F `strategy_context_embeddings_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.workspace_env_settings

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK/UQ |
| encrypted_payload | text | No | - |
| configured_keys | text[] | No | - |
| updated_by | uuid | Yes | FK |
| created_at | timestamp with time zone | No | - |
| updated_at | timestamp with time zone | No | - |

- P `workspace_env_settings_pkey` (id).
- F `workspace_env_settings_updated_by_fkey` (updated_by) -> auth.users(id); ON DELETE SET NULL.
- F `workspace_env_settings_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- U `workspace_env_settings_workspace_id_key` (workspace_id).

### public.workspace_invitations

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK |
| normalized_email | text | No | - |
| invited_role | workspace_role | No | - |
| team_id | uuid | Yes | FK |
| invited_by | uuid | No | FK |
| expires_at | timestamp with time zone | No | - |
| status | text | No | - |
| accepted_by | uuid | Yes | FK |
| accepted_at | timestamp with time zone | Yes | - |
| created_at | timestamp with time zone | No | - |
| delivery_status | text | No | - |
| last_sent_at | timestamp with time zone | Yes | - |
| delivery_attempt_id | uuid | Yes | - |
| delivery_lease_until | timestamp with time zone | Yes | - |

- F `workspace_invitations_accepted_by_fkey` (accepted_by) -> auth.users(id); ON DELETE NO ACTION.
- F `workspace_invitations_invited_by_fkey` (invited_by) -> auth.users(id); ON DELETE NO ACTION.
- P `workspace_invitations_pkey` (id).
- F `workspace_invitations_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- F `workspace_invitations_workspace_id_team_id_fkey` (workspace_id, team_id) -> public.workspace_teams(workspace_id, id); ON DELETE NO ACTION.

### public.workspace_join_requests

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK |
| applicant_id | uuid | No | FK |
| message | text | No | - |
| status | text | No | - |
| requested_at | timestamp with time zone | No | - |
| reviewed_at | timestamp with time zone | Yes | - |
| reviewed_by | uuid | Yes | FK |
| rejection_reason | text | Yes | - |
| assigned_team_id | uuid | Yes | FK |

- F `workspace_join_requests_applicant_id_fkey` (applicant_id) -> auth.users(id); ON DELETE CASCADE.
- P `workspace_join_requests_pkey` (id).
- F `workspace_join_requests_reviewed_by_fkey` (reviewed_by) -> auth.users(id); ON DELETE NO ACTION.
- F `workspace_join_requests_workspace_id_assigned_team_id_fkey` (workspace_id, assigned_team_id) -> public.workspace_teams(workspace_id, id); ON DELETE NO ACTION.
- F `workspace_join_requests_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.workspace_members

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| workspace_id | uuid | No | PK/FK |
| user_id | uuid | No | PK/FK |
| role | workspace_role | No | - |
| invited_email | text | Yes | - |
| joined_at | timestamp with time zone | No | - |

- P `workspace_members_pkey` (workspace_id, user_id).
- F `workspace_members_user_id_fkey` (user_id) -> auth.users(id); ON DELETE CASCADE.
- F `workspace_members_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.workspace_recruitment_settings

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| workspace_id | uuid | No | PK/FK |
| accepting_join_requests | boolean | No | - |
| public_description | text | No | - |
| updated_at | timestamp with time zone | No | - |

- P `workspace_recruitment_settings_pkey` (workspace_id).
- F `workspace_recruitment_settings_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.workspace_tasks

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| workspace_id | uuid | No | FK/UQ |
| team_id | uuid | No | FK |
| campaign_id | uuid | No | FK |
| assignee_id | uuid | No | FK |
| assigned_by | uuid | No | FK/UQ |
| title | text | No | - |
| description | text | No | - |
| due_at | timestamp with time zone | Yes | - |
| status | text | No | - |
| proposal_id | uuid | Yes | FK |
| version | integer | No | - |
| request_id | uuid | No | UQ |
| request_payload | jsonb | No | - |
| created_at | timestamp with time zone | No | - |
| updated_at | timestamp with time zone | No | - |

- F `workspace_tasks_assigned_by_fkey` (assigned_by) -> auth.users(id); ON DELETE NO ACTION.
- F `workspace_tasks_assignee_id_fkey` (assignee_id) -> auth.users(id); ON DELETE NO ACTION.
- F `workspace_tasks_campaign_id_workspace_id_fkey` (campaign_id, workspace_id) -> public.campaigns(id, workspace_id); ON DELETE NO ACTION.
- P `workspace_tasks_pkey` (id).
- F `workspace_tasks_proposal_id_fkey` (proposal_id) -> public.approvals(id); ON DELETE NO ACTION.
- F `workspace_tasks_team_id_workspace_id_fkey` (team_id, workspace_id) -> public.workspace_teams(id, workspace_id); ON DELETE NO ACTION.
- U `workspace_tasks_workspace_id_assigned_by_request_id_key` (workspace_id, assigned_by, request_id).
- F `workspace_tasks_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

### public.workspace_team_members

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| workspace_id | uuid | No | PK/FK |
| user_id | uuid | No | PK/FK |
| team_id | uuid | No | PK/FK |

- P `workspace_team_members_pkey` (workspace_id, user_id, team_id).
- F `workspace_team_members_workspace_id_team_id_fkey` (workspace_id, team_id) -> public.workspace_teams(workspace_id, id); ON DELETE CASCADE.
- F `workspace_team_members_workspace_id_user_id_fkey` (workspace_id, user_id) -> public.workspace_members(workspace_id, user_id); ON DELETE CASCADE.

### public.workspace_teams

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK/UQ |
| workspace_id | uuid | No | FK/UQ |
| name | text | No | - |
| created_at | timestamp with time zone | No | - |

- P `workspace_teams_pkey` (id).
- F `workspace_teams_workspace_id_fkey` (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- U `workspace_teams_workspace_id_id_key` (workspace_id, id).

### public.workspaces

| Column | PostgreSQL type | Nullable | Key membership |
|---|---|---|---|
| id | uuid | No | PK |
| name | text | No | - |
| owner_id | uuid | No | FK |
| created_at | timestamp with time zone | No | - |

- F `workspaces_owner_id_fkey` (owner_id) -> auth.users(id); ON DELETE NO ACTION.
- P `workspaces_pkey` (id).

## 6. Hosted migration history (recorded versions only)

| Version | Name |
|---|---|
| 20261004083830 | init_schema |
| 20261005020000 | harden_rls_policies |
| 20261006010000 | supabase_auth_role_policies |
| 20261006011000 | expand_business_profile |
| 20261117063244 | membership_join_schema |
| 20261117063248 | membership_join_workflows |
| 20261118090000 | reconcile_import_columns |
| 20261118091000 | leader_workflow_schema |
| 20261118092000 | leader_workflow_rpc |
| 20261118103827 | leader_hosted_baseline_compatibility |
| 20261118195135 | marketing_manager_report_files |
| 20261119204654 | platform_registry_and_manager_invitations |
| 20261119205026 | platform_tenant_suspension_and_delivery |
| 20261119210050 | platform_hardening_and_registry_sync |
| 20261119212558 | platform_access_and_invitation_hardening |
| 20261120104659 | employee_assigned_tasks |
| 20261120141452 | employee_brand_safety_rules |
| 20261121013422 | hosted_platform_compatibility |
