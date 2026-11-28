# CastraVision - Database Design Document

Version 1.0 | 26 November 2026 | Git revision `b418057baee4b511913b8aa65869485884111d43`

# Document control

| Attribute | Value |
| --- | --- |
| Document title | CastraVision Database Design Document |
| Prepared for | CastraVision project team |
| Version / date | 1.0 / 26 November 2026 |
| Status | Implementation-aligned draft; DB Owner review pending |
| Source basis | 26 repository migrations, application RPC/API code and Django model metadata |
| Excluded evidence | No hosted database catalog dump, no customer row inspection and no secret/environment-file extraction |
| Reference template | 6.databasedesign.pdf: structure only; none of its domain entities are adopted |

## Revision history

| Version | Date | Description |
| --- | --- | --- |
| 1.0 | 26 Nov 2026 | Replaced the unrelated sample with an implementation-aligned CastraVision design, including ERDs, all application columns and explicit implementation boundaries. |

> **Evidence boundary** This document describes the intended physical schema produced by the normal migration path at repository revision b418057. Docker was not running and no hosted catalog was queried for this document. Deployment drift, hosted compatibility branches and physical query plans require separate verification. No database change was performed.

# Contents

The PDF contains an automatically generated, linked table of contents.

# 1. Introduction

## 1.1 Purpose

This document maps CastraVision business concepts to the relational entities, keys, constraints, indexes and controlled transactions implemented in the repository. It supports development, review, demonstration and future schema maintenance of a multi-tenant marketing operations web application.

## 1.2 Scope

The principal database is Supabase PostgreSQL. Supabase Auth supplies verified identities; application tables organize businesses, Teams, campaign plans, assignments, proposals, reviews, observations and outputs. The current application additionally has a Django ORM database and a separate file-based Meta Ads integration store. These are documented as distinct persistence boundaries, not conflated into one schema.

| Boundary | Implemented responsibility |
| --- | --- |
| Supabase Auth / auth schema | Identity, email verification, password handling and sessions/JWTs. Only the identity FK boundary is modeled; managed Auth internals are not recreated. |
| public schema | 23 application-defined tables for tenant operations. |
| membership_private | password_setup plus private onboarding/identity helpers. |
| platform_private | 4 administrative tables and privileged platform helpers. |
| workflow_private / employee_private | Helper functions and validation; no standalone workflow/task tables are defined in these schemas. |
| Django ORM database | 3 CastraServices model tables plus framework-managed tables; configured separately from Supabase. |
| Meta integration JSON files | Integration dataset/cache/draft records, outside PostgreSQL FK, transaction and RLS enforcement. |

## 1.3 Database technology and design principles

Supabase is built on PostgreSQL, a relational DBMS. The schema uses native uuid keys, timezone-aware timestamptz values, numeric monetary values, JSONB payloads and the pgvector extension. It does not use MySQL CHAR(36) identifiers, AUTO_INCREMENT or MySQL-style timestamp clauses from the reference template.

The design is relational at its identity and tenant boundaries, with composite keys and foreign keys preventing invalid workspace/Team combinations. JSONB is used deliberately for flexible configuration, snapshots and polymorphic proposal payloads. This is a pragmatic hybrid design; the presence of JSON snapshots and cached metrics means the document does not claim strict third-normal-form purity for every field.

## 1.4 Roles are authorization assignments, not separate account tables

| Application role | Authority source | Main scope | Important boundary |
| --- | --- | --- | --- |
| System Admin | Trusted Auth app_metadata platform_role=system_admin (legacy trusted app role fallback exists) | Platform directory, company lifecycle, Manager invitations and platform events | No implicit business membership or tenant campaign/task/content access |
| Marketing Manager | workspace_members.role = admin | Workspace-wide business administration, membership/Team management, review, Manager reports, business rules | Not a platform administrator; strategy self-approval is the explicit exception |
| Leader | workspace_members.role = manager plus Team membership | Campaign coordination and task assignment/review within assigned Teams | Cannot provision a Marketing Manager; cannot approve own submissions or over-threshold budget changes |
| Employee | workspace_members.role = member plus Team membership | Own tasks, authored proposals, approved references and recipient notifications within permitted scope | Cannot approve proposals; private Manager report artifacts remain inaccessible |

> **Terminology** The database enum remains workspace_role(admin, manager, member). The UI role labels are Marketing Manager, Leader and Employee respectively. System Admin comes from trusted Auth application metadata and is not another enum value in workspace_members. User-editable user_metadata and email naming patterns are not valid permission sources.

## 1.5 Source and verification method

All 26 SQL migrations were read in timestamp order. A limited documentation extractor collected CREATE TABLE, ALTER TABLE, declared constraints and indexes, including the static import CHECK nested in a DO guard. DDL definitions were checked against the write RPCs and the read paths. All 258 application columns have reviewed descriptions; all 74 extracted physical FK definitions resolve to a documented table/key or the managed auth.users(id) boundary.

The extractor is not a PostgreSQL executor. Dynamic policy creation and function-body rewriting are explained from the SQL sources rather than claimed as live catalog observations. Existing SQL tests are cited as acceptance evidence definitions; no new PASS total is asserted without executing them.

# 2. Database model and relationship diagrams

## 2.1 Table overview

### Identity and tenancy

| Table Name | Short Description |
| --- | --- |
| public.profiles | Supplementary application profile for a Supabase Auth identity. The primary key is also the foreign key to auth.users; no password is stored here. (5 columns.) |
| public.workspaces | Tenant root representing a business workspace. Its owner is an Auth identity; workspace membership, not owner_id alone, supplies the operational role. (4 columns.) |
| public.workspace_members | Many-to-many association between identities and workspaces, with the legacy three-value workspace role. A person may legitimately belong to several workspaces. (5 columns.) |
| public.business_profiles | Shared business context, marketing objectives, budget preferences and Brand Safety configuration. The unique workspace index enforces at most one profile per workspace. (13 columns.) |

### Teams and membership onboarding

| Table Name | Short Description |
| --- | --- |
| public.workspace_teams | A named operational Team within one workspace. Team names are unique within that workspace after trimming and lowercasing. (4 columns.) |
| public.workspace_team_members | Assignment of an existing workspace member to a Team in the same workspace. Composite foreign keys prevent cross-workspace assignment. (3 columns.) |
| public.workspace_recruitment_settings | Opt-in company-directory settings. Only the configured public description and company identity are published by the directory RPC. (4 columns.) |
| public.workspace_join_requests | A verified identity requests admission to a business. Approval records the reviewer and may assign an initial Team; registration alone does not create membership. (10 columns.) |
| public.workspace_invitations | Marketing Manager invitation to a prospective Employee or Leader. Acceptance, expiry and email-delivery state are distinct concerns. (15 columns.) |
| public.membership_notifications | Recipient-scoped notifications about admission, invitations and membership changes. This is separate from proposal/task notifications. (8 columns.) |
| membership_private.password_setup | Private boolean evidence that an Auth password has been set. It stores neither a password nor a password hash; Auth remains authoritative. (2 columns.) |

### Campaign execution and review

| Table Name | Short Description |
| --- | --- |
| public.campaigns | Internal campaign plan owned by a workspace and one Team, with a currency and a fixed allocation envelope. This table is distinct from the file-based Meta integration campaign dataset. (12 columns.) |
| public.workspace_tasks | A concrete assignment to one Employee in a campaign and Team. The optional linked proposal is an approvals row, not an ad_contents row. (16 columns.) |
| public.strategies | Persisted strategy target, including objectives, recommended channels and generation metadata. Review state is held in approvals rather than in a strategy status column. (14 columns.) |
| public.ad_contents | Advertising-content target containing channel-specific copy. Full workflow payload and revision history are also stored through approvals and proposal_revisions. (14 columns.) |
| public.budget_proposals | Budget target retained for compatibility with the original schema. Current multi-channel allocation detail is in approvals.payload; the target may use channel=multi_channel. (10 columns.) |
| public.approvals | Canonical workflow envelope for content, strategy, budget and pause-variant proposals. Contains author, Team, campaign, payload, review state, version and idempotency identifiers. (17 columns.) |
| public.proposal_revisions | Versioned snapshots and review actions for an approvals row. Uniqueness of approval_id plus version prevents duplicate revision numbers. (9 columns.) |

### Measurement, knowledge and outputs

| Table Name | Short Description |
| --- | --- |
| public.campaign_performance | Daily imported observations with raw counts, monetary metrics, source and row provenance. Currency is obtained from the related campaign; it is not a column on this table. (22 columns.) |
| public.strategy_context_embeddings | Tenant-scoped text context and optional 1536-dimensional vector for retrieval. source_id is a polymorphic source identifier, not a physical foreign key. (7 columns.) |
| public.competitor_insights | Persisted competitor tracking terms and optional summaries. The presence of a record does not prove that an external analysis provider has been configured. (6 columns.) |
| public.reports | Report request and output record. Current Manager reports store a bounded Base64 artifact and data snapshot inside params; they do not require a public file URL. (8 columns.) |
| public.notifications | Recipient-specific proposal, task and other business notifications. Read state is boolean; membership_notifications uses a separate read_at timestamp. (9 columns.) |
| public.audit_logs | Tenant-scoped audit events with actor and before/after snapshots. Client updates and deletes are blocked; workspace-cascade deletion is an explicit exception. (9 columns.) |

### Platform administration

| Table Name | Short Description |
| --- | --- |
| platform_private.companies | Private platform registry extending a workspace with administrative identity, slug, status and optimistic version. It is not a second copy of a company business profile. (12 columns.) |
| platform_private.manager_invitations | Private platform workflow for appointing a Marketing Manager. It is intentionally separate from business invitations to Employee or Leader. (11 columns.) |
| platform_private.audit_events | Private platform-administration audit trail. changes is a controlled administrative payload rather than unrestricted tenant campaign content. (6 columns.) |
| platform_private.event_receipts | Per-System-Admin read receipts for a platform event. Composite primary key permits one receipt per event and identity. (3 columns.) |

Diagram legend: solid arrows are physical child-to-parent FKs; dashed arrows are semantic references validated by workflow logic. A 1 : many label permits zero child rows unless another process requires them. Composite workspace keys are shown where central to isolation. Cross-cutting Auth/workspace FKs omitted from a drawing remain fully documented in Section 3.

## 2.2 Identity, workspace and Team ERD

The Auth user is managed by Supabase. Workspace membership and Team assignment are separate relations. Each solid arrow points from a child FK to its parent key; edge labels give the parent-to-child multiplicity.

![2.2 Identity, workspace and Team ERD](diagrams/erd-identity-teams.svg)

The Auth user is managed by Supabase. Workspace membership and Team assignment are separate relations. Each solid arrow points from a child FK to its parent key; edge labels give the parent-to-child multiplicity.

## 2.3 Campaign, task and proposal ERD

approvals is the canonical review envelope. workspace_tasks.proposal_id references approvals.id. The polymorphic approval target links are deliberately dashed because PostgreSQL does not declare a target_id FK to three different tables.

![2.3 Campaign, task and proposal ERD](diagrams/erd-workflow.svg)

approvals is the canonical review envelope. workspace_tasks.proposal_id references approvals.id. The polymorphic approval target links are deliberately dashed because PostgreSQL does not declare a target_id FK to three different tables.

## 2.4 Membership onboarding ERD

Email verification establishes identity, not business access. Applications and invitations converge on workspace membership through controlled RPCs; notifications and email delivery use separate records.

![2.4 Membership onboarding ERD](diagrams/erd-onboarding.svg)

Email verification establishes identity, not business access. Applications and invitations converge on workspace membership through controlled RPCs; notifications and email delivery use separate records.

* Shortened box title: recruitment_settings = public.workspace_recruitment_settings. password_setup belongs to membership_private. Auth FKs for reviewer/recipient and Team FKs are fully listed in Section 3.

## 2.5 Measurement, context and report ERD

Campaign observations are currency-scoped through campaigns. The report artifact is embedded in reports.params in the implemented Manager workflow; it is not a separate files table.

![2.5 Measurement, context and report ERD](diagrams/erd-measurement.svg)

Campaign observations are currency-scoped through campaigns. The report artifact is embedded in reports.params in the implemented Manager workflow; it is not a separate files table.

## 2.6 Platform administration ERD

The administrative entities are in platform_private. A System Admin is a trusted Auth role, not an extra users/admins table. Only administrative projections should cross the platform RPC boundary.

![2.6 Platform administration ERD](diagrams/erd-platform.svg)

The administrative entities are in platform_private. A System Admin is a trusted Auth role, not an extra users/admins table. Only administrative projections should cross the platform RPC boundary.

# 3. Physical data dictionary

Coverage: 28 application-defined Supabase tables and 258 columns. NULL=No means the column is NOT NULL, including primary-key implications. PK/FK/UQ abbreviate primary key, foreign key and single-column unique constraint. Composite and conditional uniqueness rules are stated below the relevant table and in the index register. PostgreSQL NO ACTION is the default when ON DELETE is not specified; it is not a cascade.

### Identity and tenancy

## 3.1 public.profiles

Supplementary application profile for a Supabase Auth identity. The primary key is also the foreign key to auth.users; no password is stored here.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK/FK | Auth identity key, also the profile primary key; deleted with auth.users. |
| full_name | text | Yes | - | Optional display name; not an authorization source. |
| avatar_url | text | Yes | - | Optional avatar reference; not a credential. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |
| updated_at | timestamptz | No | - | Last update timestamp; maintained by the relevant trigger or write RPC. Default: now(). |

Primary key: id. RLS: enabled.

Physical relationships:
- (id) -> auth.users(id); ON DELETE CASCADE.

DDL source migrations: 20261004083830, 20261006010000.

## 3.2 public.workspaces

Tenant root representing a business workspace. Its owner is an Auth identity; workspace membership, not owner_id alone, supplies the operational role.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: uuid_generate_v4(). |
| name | text | No | - | Trimmed workspace name, 1-100 characters after the integrity migration. |
| owner_id | uuid | No | FK | Auth identity owning the workspace. A separate FK does not itself grant a platform role. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |

Primary key: id. RLS: enabled.

Physical relationships:
- (owner_id) -> auth.users(id); ON DELETE NO ACTION.

Constraints:
- `check (char_length(btrim(name)) between 1 and 100)`

DDL source migrations: 20261004083830, 20261006010000, 20261015090000.

## 3.3 public.workspace_members

Many-to-many association between identities and workspaces, with the legacy three-value workspace role. A person may legitimately belong to several workspaces.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| workspace_id | uuid | No | PK/FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| user_id | uuid | No | PK/FK | Supabase Auth identity associated with this association or recipient. |
| role | workspace_role | No | - | Legacy workspace_role enum: admin=Marketing Manager, manager=Leader, member=Employee. Default: 'member'. |
| invited_email | text | Yes | - | Optional legacy invitation email; the current invitation workflow uses workspace_invitations. |
| joined_at | timestamptz | No | - | Time the identity joined this workspace. Default: now(). |

Primary key: workspace_id,user_id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- (user_id) -> auth.users(id); ON DELETE CASCADE.

> **Implementation note** Composite PK (workspace_id, user_id). There is no independent membership id. The last admin means the last Marketing Manager in that workspace, not the last System Admin.

DDL source migrations: 20261004083830, 20261006010000.

## 3.4 public.business_profiles

Shared business context, marketing objectives, budget preferences and Brand Safety configuration. The unique workspace index enforces at most one profile per workspace.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: uuid_generate_v4(). |
| workspace_id | uuid | No | FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| industry | text | Yes | - | Industry context used for marketing configuration. |
| company_size | text | Yes | - | Stored category: micro, sme or enterprise. |
| target_customer | text | Yes | - | Description of the target customer segment. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |
| updated_at | timestamptz | No | - | Last update timestamp; maintained by the relevant trigger or write RPC. Default: now(). |
| product_service | text | Yes | - | Primary product or service of the business. |
| primary_goal | text | Yes | - | Primary marketing goal. |
| preferred_channels | jsonb | No | - | JSON array of preferred marketing channels. Default: '[]'::jsonb. |
| monthly_budget | numeric | No | - | Configured monthly budget, constrained to 0 through 1,000,000,000. Default: 0. |
| currency | text | No | - | Configured business currency: VND or USD. Default: 'VND'. |
| brand_safety_rules | jsonb | No | - | Validated rules object: schemaVersion, bannedTerms, requiredTerms, warnAbsoluteClaims and warnPersonalData. Default: rules v1 object; empty phrase arrays; both warnings enabled. |

Primary key: id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

Constraints:
- `check (company_size in ('micro','sme','enterprise'))`
- `check (monthly_budget >= 0 and monthly_budget <= 1000000000)`
- `check (currency in ('VND', 'USD'))`
- `check(employee_private.valid_brand_rules(brand_safety_rules))`

> **Implementation note** The workspace FK plus uq_business_profiles_workspace creates a 1 to 0..1 relationship. Rules validation enforces the five-key v1 object; each phrase list has at most 50 trimmed, case-insensitively unique phrases of 1-80 characters, with no overlap between banned and required lists.

DDL source migrations: 20261004083830, 20261006010000, 20261006011000, 20261120141452.

### Teams and membership onboarding

## 3.5 public.workspace_teams

A named operational Team within one workspace. Team names are unique within that workspace after trimming and lowercasing.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: gen_random_uuid(). |
| workspace_id | uuid | No | FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| name | text | No | - | 1-80 trimmed characters; workspace-local case-insensitive unique name. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |

Primary key: id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

Constraints:
- `check (length(btrim(name)) between 1 and 80)`
- `unique(workspace_id,id)`

DDL source migrations: 20261117063244.

## 3.6 public.workspace_team_members

Assignment of an existing workspace member to a Team in the same workspace. Composite foreign keys prevent cross-workspace assignment.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| workspace_id | uuid | No | PK/FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| user_id | uuid | No | PK/FK | Must already exist in workspace_members for the same workspace. |
| team_id | uuid | No | PK/FK | Must identify a Team in the same workspace. |

Primary key: workspace_id,user_id,team_id. RLS: enabled.

Physical relationships:
- (workspace_id,user_id) -> public.workspace_members(workspace_id,user_id); ON DELETE CASCADE.
- (workspace_id,team_id) -> public.workspace_teams(workspace_id,id); ON DELETE CASCADE.

DDL source migrations: 20261117063244.

## 3.7 public.workspace_recruitment_settings

Opt-in company-directory settings. Only the configured public description and company identity are published by the directory RPC.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| workspace_id | uuid | No | PK/FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| accepting_join_requests | boolean | No | - | Whether the business accepts directory-based applications. Default: false. |
| public_description | text | No | - | Public directory text, at most 300 characters; not an employee roster. Default: ''. |
| updated_at | timestamptz | No | - | Last update timestamp; maintained by the relevant trigger or write RPC. Default: now(). |

Primary key: workspace_id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

Constraints:
- `check (length(public_description)<=300)`

DDL source migrations: 20261117063244.

## 3.8 public.workspace_join_requests

A verified identity requests admission to a business. Approval records the reviewer and may assign an initial Team; registration alone does not create membership.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: gen_random_uuid(). |
| workspace_id | uuid | No | FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| applicant_id | uuid | No | FK | Auth identity applying for workspace admission. |
| message | text | No | - | Application message, at most 1,000 characters. Default: ''. |
| status | text | No | - | Stored lifecycle value; allowed values are listed in the table constraints below. Default: 'pending'. |
| requested_at | timestamptz | No | - | Time the request was submitted. Default: now(). |
| reviewed_at | timestamptz | Yes | - | Time of review or cancellation. |
| reviewed_by | uuid | Yes | FK | Reviewer or cancellation actor, according to the operation. |
| rejection_reason | text | Yes | - | Required for a rejected request; 1-500 trimmed characters when present. |
| assigned_team_id | uuid | Yes | FK | Optional Team selected when admission creates membership. |

Primary key: id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- (applicant_id) -> auth.users(id); ON DELETE CASCADE.
- (reviewed_by) -> auth.users(id); ON DELETE NO ACTION.
- (workspace_id,assigned_team_id) -> public.workspace_teams(workspace_id,id); ON DELETE NO ACTION.

Constraints:
- `check (length(message)<=1000)`
- `check (status in ('pending','approved','rejected','cancelled'))`
- `check (rejection_reason is null or length(btrim(rejection_reason)) between 1 and 500)`
- `check(status <> 'rejected' or rejection_reason is not null)`

> **Implementation note** Only one pending request per (workspace, applicant) is allowed by a partial unique index. A request can be approved without a Team, but Team-scoped execution still requires an explicit valid Team assignment.

DDL source migrations: 20261117063244.

## 3.9 public.workspace_invitations

Marketing Manager invitation to a prospective Employee or Leader. Acceptance, expiry and email-delivery state are distinct concerns.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: gen_random_uuid(). |
| workspace_id | uuid | No | FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| normalized_email | text | No | - | Lowercase trimmed email, at most 254 characters, with a basic email-format CHECK. |
| invited_role | public.workspace_role | No | - | Only member (Employee) or manager (Leader); cannot appoint a Marketing Manager here. Default: 'member'. |
| team_id | uuid | Yes | FK | Operational Team scope. A composite Team/workspace FK enforces tenant consistency where declared. |
| invited_by | uuid | No | FK | Auth identity of the inviting Marketing Manager. |
| expires_at | timestamptz | No | - | Invitation expiry boundary. An expired pending row need not have an expired status value. Default: (now()+interval '7 days'). |
| status | text | No | - | Stored lifecycle value; allowed values are listed in the table constraints below. Default: 'pending'. |
| accepted_by | uuid | Yes | FK | Auth identity that accepted the invitation; absent before acceptance. |
| accepted_at | timestamptz | Yes | - | Time the invitation was accepted. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |
| delivery_status | text | No | - | Email-delivery lifecycle, independent of membership acceptance. Default: 'pending'. |
| last_sent_at | timestamptz | Yes | - | Time email was last successfully dispatched. |
| delivery_attempt_id | uuid | Yes | - | Identifier of the claimed delivery attempt. |
| delivery_lease_until | timestamptz | Yes | - | Lease boundary used to serialize delivery attempts. |

Primary key: id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- (invited_by) -> auth.users(id); ON DELETE NO ACTION.
- (accepted_by) -> auth.users(id); ON DELETE NO ACTION.
- (workspace_id,team_id) -> public.workspace_teams(workspace_id,id); ON DELETE NO ACTION.

Constraints:
- `check (normalized_email=lower(btrim(normalized_email)) and length(normalized_email)<=254 and normalized_email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$')`
- `check (invited_role in ('member','manager'))`
- `check (status in ('pending','accepted','revoked'))`
- `check (delivery_status in ('pending','sent','failed'))`

> **Implementation note** Only one pending invitation per (workspace, normalized_email). Expired is a time-derived condition; it is not a stored status in this table. The composite Team FK is DEFERRABLE INITIALLY DEFERRED.

DDL source migrations: 20261117063244.

## 3.10 public.membership_notifications

Recipient-scoped notifications about admission, invitations and membership changes. This is separate from proposal/task notifications.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: gen_random_uuid(). |
| workspace_id | uuid | No | FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| recipient_id | uuid | No | FK | Auth identity permitted to read this notification. |
| event_type | text | No | - | Membership event category, e.g. join_requested or invitation_accepted. |
| request_id | uuid | Yes | FK | Optional physical FK to workspace_join_requests, not an idempotency key on this table. |
| invitation_id | uuid | Yes | FK | Optional physical FK to workspace_invitations. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |
| read_at | timestamptz | Yes | - | Time the recipient marked this event as read; NULL means unread. |

Primary key: id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- (recipient_id) -> auth.users(id); ON DELETE CASCADE.
- (request_id) -> public.workspace_join_requests(id); ON DELETE SET NULL.
- (invitation_id) -> public.workspace_invitations(id); ON DELETE SET NULL.

Constraints:
- `check (event_type in ('join_requested','join_approved','join_rejected','invitation_created','invitation_accepted','membership_removed','membership_updated'))`

DDL source migrations: 20261117063244.

## 3.11 membership_private.password_setup

Private boolean evidence that an Auth password has been set. It stores neither a password nor a password hash; Auth remains authoritative.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| user_id | uuid | No | PK/FK | Auth identity whose password-setup completion is tracked. |
| completed | boolean | No | - | Whether the controlled Auth password-tracking logic considers setup complete. Default: false. |

Primary key: user_id. RLS: enabled.

Physical relationships:
- (user_id) -> auth.users(id); ON DELETE CASCADE.

DDL source migrations: 20261117063244.

### Campaign execution and review

## 3.12 public.campaigns

Internal campaign plan owned by a workspace and one Team, with a currency and a fixed allocation envelope. This table is distinct from the file-based Meta integration campaign dataset.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: gen_random_uuid(). |
| workspace_id | uuid | No | FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| team_id | uuid | No | FK | Operational Team scope. A composite Team/workspace FK enforces tenant consistency where declared. |
| name | text | No | - | 1-120 trimmed characters. |
| budget | numeric | No | - | Fixed internal campaign envelope: finite numeric from 0 through 1,000,000,000. |
| currency | text | No | - | VND or USD; analytics aggregates one currency at a time. |
| channels | text[] | No | - | One to three channel labels: Meta, Google Ads or TikTok. |
| allocations | jsonb | No | - | JSON object mapping campaign channel labels to planned amounts. Default: '{}'. |
| status | text | No | - | Stored lifecycle value; allowed values are listed in the table constraints below. Default: 'draft'. |
| created_by | uuid | No | FK | Auth identity that created the record; assigned by a trusted write path. |
| request_id | uuid | No | - | Client-generated idempotency identifier; uniqueness scope is specified below. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |

Primary key: id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- (created_by) -> auth.users(id); ON DELETE NO ACTION.
- (team_id,workspace_id) -> public.workspace_teams(id,workspace_id); ON DELETE NO ACTION.

Constraints:
- `check (length(btrim(name)) between 1 and 120)`
- `check (budget>=0 and budget<=1000000000 and budget::text not in ('NaN','Infinity','-Infinity'))`
- `check (currency in ('USD','VND'))`
- `check (cardinality(channels) between 1 and 3 and channels <@ array['Meta','Google Ads','TikTok'])`
- `check (status in ('draft','active','paused','completed'))`
- `unique(id,workspace_id)`
- `unique(workspace_id,created_by,request_id)`

DDL source migrations: 20261118091000.

## 3.13 public.workspace_tasks

A concrete assignment to one Employee in a campaign and Team. The optional linked proposal is an approvals row, not an ad_contents row.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: gen_random_uuid(). |
| workspace_id | uuid | No | FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| team_id | uuid | No | FK | Operational Team scope. A composite Team/workspace FK enforces tenant consistency where declared. |
| campaign_id | uuid | No | FK | Internal campaign scope; paired with workspace_id in the foreign key where declared. |
| assignee_id | uuid | No | FK | Auth identity assigned to execute the task; RPC requires an Employee in the campaign Team. |
| assigned_by | uuid | No | FK | Auth identity of the assigning Leader or Marketing Manager. |
| title | text | No | - | 1-120 trimmed characters. |
| description | text | No | - | Task instructions, at most 4,000 characters. Default: ''. |
| due_at | timestamptz | Yes | - | Optional deadline; task RPC rejects non-finite dates and expects an explicit timezone. |
| status | text | No | - | Stored lifecycle value; allowed values are listed in the table constraints below. Default: 'todo'. |
| proposal_id | uuid | Yes | FK | Optional FK to approvals.id. The task remains a separate lifecycle from proposal review. |
| version | integer | No | - | Optimistic concurrency version. A stale expectedVersion is rejected by the write RPC. Default: 1. |
| request_id | uuid | No | - | Client-generated idempotency identifier; uniqueness scope is specified below. |
| request_payload | jsonb | No | - | Original request snapshot used to detect a retry with conflicting input. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |
| updated_at | timestamptz | No | - | Last update timestamp; maintained by the relevant trigger or write RPC. Default: now(). |

Primary key: id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- (assignee_id) -> auth.users(id); ON DELETE NO ACTION.
- (assigned_by) -> auth.users(id); ON DELETE NO ACTION.
- (proposal_id) -> public.approvals(id); ON DELETE NO ACTION.
- (team_id,workspace_id) -> public.workspace_teams(id,workspace_id); ON DELETE NO ACTION.
- (campaign_id,workspace_id) -> public.campaigns(id,workspace_id); ON DELETE NO ACTION.

Constraints:
- `check (length(btrim(title)) between 1 and 120)`
- `check (length(description)<=4000)`
- `check (status in ('todo','in_progress','blocked','completed','cancelled'))`
- `check (version>0)`
- `unique(workspace_id,assigned_by,request_id)`

> **Implementation note** The task-scope trigger/RPC checks same-workspace campaign, matching Team and permitted assignee. Some of these rules are stronger than the individual FKs. Task completion is independent of proposal approval.

DDL source migrations: 20261120104659.

## 3.14 public.strategies

Persisted strategy target, including objectives, recommended channels and generation metadata. Review state is held in approvals rather than in a strategy status column.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: uuid_generate_v4(). |
| workspace_id | uuid | No | FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| business_profile_id | uuid | Yes | FK | Optional business context FK; trigger verifies matching workspace. |
| objective | text | Yes | - | Strategy objective; the workflow may initialize it from the proposal title. |
| expected_budget | numeric | Yes | - | Expected budget for the strategy. |
| recommended_channels | jsonb | Yes | - | JSON channel/budget allocation data. |
| key_message | text | Yes | - | Core marketing message. |
| target_segment | text | Yes | - | Audience segment description. |
| ai_reasoning | text | Yes | - | Stored rationale; its existence does not establish that an external model was used. |
| created_by | uuid | Yes | FK | Auth identity that created the record; assigned by a trusted write path. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |
| team_id | uuid | Yes | FK | Operational Team scope. A composite Team/workspace FK enforces tenant consistency where declared. |
| campaign_id | uuid | Yes | FK | Internal campaign scope; paired with workspace_id in the foreign key where declared. |
| generation | jsonb | Yes | - | Full generation or strategy payload, including source/provider metadata where supplied. |

Primary key: id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- (business_profile_id) -> public.business_profiles(id); ON DELETE NO ACTION.
- (created_by) -> auth.users(id); ON DELETE NO ACTION.
- (team_id,workspace_id) -> public.workspace_teams(id,workspace_id); ON DELETE NO ACTION.
- (campaign_id,workspace_id) -> public.campaigns(id,workspace_id); ON DELETE NO ACTION.

> **Implementation note** No status column is declared here. Use the related approvals envelope to determine review state. A payload reference called strategyId in a template request may identify the strategy approval; the RPC resolves its target strategy row.

DDL source migrations: 20261004083830, 20261006010000, 20261118091000.

## 3.15 public.ad_contents

Advertising-content target containing channel-specific copy. Full workflow payload and revision history are also stored through approvals and proposal_revisions.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: uuid_generate_v4(). |
| workspace_id | uuid | No | FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| strategy_id | uuid | Yes | FK | Optional source strategy FK; cross-workspace references are rejected. |
| channel | text | No | - | Persisted channel code: facebook, google or tiktok. |
| headline | text | Yes | - | Short advertising headline. |
| description | text | Yes | - | Primary body copy. |
| cta | text | Yes | - | Call-to-action copy. |
| image_prompt | text | Yes | - | Optional legacy visual-generation prompt; not proof that an image was generated. |
| tone | text | Yes | - | Optional tone label, initially neutral. Default: 'neutral'. |
| status | text | No | - | Stored lifecycle value; allowed values are listed in the table constraints below. Default: 'draft'. |
| created_by | uuid | Yes | FK | Auth identity that created the record; assigned by a trusted write path. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |
| team_id | uuid | Yes | FK | Operational Team scope. A composite Team/workspace FK enforces tenant consistency where declared. |
| campaign_id | uuid | Yes | FK | Internal campaign scope; paired with workspace_id in the foreign key where declared. |

Primary key: id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- (strategy_id) -> public.strategies(id); ON DELETE NO ACTION.
- (created_by) -> auth.users(id); ON DELETE NO ACTION.
- (team_id,workspace_id) -> public.workspace_teams(id,workspace_id); ON DELETE NO ACTION.
- (campaign_id,workspace_id) -> public.campaigns(id,workspace_id); ON DELETE NO ACTION.

Constraints:
- `check (channel in ('facebook','google','tiktok'))`
- `check (status in ('draft','pending','approved','rejected'))`

> **Implementation note** Target status is a projection of the review envelope: a revision_requested approval maps content status back to draft. Do not replace the approval state machine with this four-value column.

DDL source migrations: 20261004083830, 20261006010000, 20261118091000.

## 3.16 public.budget_proposals

Budget target retained for compatibility with the original schema. Current multi-channel allocation detail is in approvals.payload; the target may use channel=multi_channel.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: uuid_generate_v4(). |
| workspace_id | uuid | No | FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| channel | text | No | - | Budget channel marker; current workflow can store multi_channel. |
| current_allocation | numeric | Yes | - | Current allocation/envelope captured in the target. |
| proposed_allocation | numeric | Yes | - | Proposed allocation/envelope captured in the target. |
| estimated_cpa | numeric | Yes | - | Optional estimated CPA. It is not a measured raw observation. |
| status | text | No | - | Stored lifecycle value; allowed values are listed in the table constraints below. Default: 'pending'. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |
| team_id | uuid | Yes | FK | Operational Team scope. A composite Team/workspace FK enforces tenant consistency where declared. |
| campaign_id | uuid | Yes | FK | Internal campaign scope; paired with workspace_id in the foreign key where declared. |

Primary key: id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- (team_id,workspace_id) -> public.workspace_teams(id,workspace_id); ON DELETE NO ACTION.
- (campaign_id,workspace_id) -> public.campaigns(id,workspace_id); ON DELETE NO ACTION.

Constraints:
- `check (status in ('pending','approved','rejected','edited'))`

> **Implementation note** For a multi-channel proposal, the per-channel amounts are in approvals.payload.allocations. Approving a valid budget proposal updates internal campaigns.allocations; it does not by itself publish or update a Meta/Google/TikTok advertising account.

DDL source migrations: 20261004083830, 20261006010000, 20261118091000.

## 3.17 public.approvals

Canonical workflow envelope for content, strategy, budget and pause-variant proposals. Contains author, Team, campaign, payload, review state, version and idempotency identifiers.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: uuid_generate_v4(). |
| workspace_id | uuid | No | FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| target_type | text | No | - | Discriminator: ad_content, budget_proposal, strategy or pause_variant. |
| target_id | uuid | No | - | Polymorphic target UUID; no physical FK because it can reference different entity types. |
| status | text | No | - | Stored lifecycle value; allowed values are listed in the table constraints below. Default: 'pending'. |
| reviewer_id | uuid | Yes | FK | Auth identity that last reviewed the proposal. |
| reject_reason | text | Yes | - | Review note/reason; the current workflow also uses it for revision or escalation notes. |
| reviewed_at | timestamptz | Yes | - | Time of the most recent decision operation. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |
| team_id | uuid | Yes | FK | Operational Team scope. A composite Team/workspace FK enforces tenant consistency where declared. |
| campaign_id | uuid | Yes | FK | Internal campaign scope; paired with workspace_id in the foreign key where declared. |
| created_by | uuid | Yes | FK | Auth identity that created the record; assigned by a trusted write path. |
| title | text | Yes | - | Human-readable title displayed in the workflow. |
| payload | jsonb | No | - | Canonical full proposal content, including content hook, budget allocations or a strategy snapshot. Default: '{}'. |
| version | integer | No | - | Optimistic concurrency version. A stale expectedVersion is rejected by the write RPC. Default: 1. |
| request_id | uuid | Yes | - | Client-generated idempotency identifier; uniqueness scope is specified below. |
| last_decision_request | uuid | Yes | - | Idempotency identifier for the latest review decision. |

Primary key: id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- (reviewer_id) -> auth.users(id); ON DELETE NO ACTION.
- (created_by) -> auth.users(id); ON DELETE NO ACTION.
- (team_id,workspace_id) -> public.workspace_teams(id,workspace_id); ON DELETE NO ACTION.
- (campaign_id,workspace_id) -> public.campaigns(id,workspace_id); ON DELETE NO ACTION.

Constraints:
- `check (target_type in ('ad_content','budget_proposal','strategy','pause_variant'))`
- `check (status in ('draft','pending','approved','rejected','edited','revision_requested','escalated'))`
- `check (version>0)`

> **Implementation note** Dashed ERD relationships represent target_type + target_id, validated by trigger/RPC logic rather than a physical FK. pause_variant targets an existing approved ad_contents row. Approval states include legacy edited; the current review loop uses revision_requested.

DDL source migrations: 20261004083830, 20261006010000, 20261118091000.

## 3.18 public.proposal_revisions

Versioned snapshots and review actions for an approvals row. Uniqueness of approval_id plus version prevents duplicate revision numbers.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: gen_random_uuid(). |
| workspace_id | uuid | No | FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| approval_id | uuid | No | FK | Parent workflow envelope in approvals. |
| version | integer | No | - | Revision number unique within approval_id; coordinated with approvals.version. |
| actor_id | uuid | No | FK | Auth identity responsible for the recorded event or revision. |
| operation | text | No | - | Workflow action such as create, revise, submit, revision or approve. |
| payload | jsonb | No | - | Structured workflow content. The corresponding RPC validates its shape and permitted values. |
| note | text | No | - | Reviewer or revision note. Default: ''. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |

Primary key: id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- (approval_id) -> public.approvals(id); ON DELETE CASCADE.
- (actor_id) -> auth.users(id); ON DELETE NO ACTION.

Constraints:
- `unique(approval_id,version)`

DDL source migrations: 20261118091000.

### Measurement, knowledge and outputs

## 3.19 public.campaign_performance

Daily imported observations with raw counts, monetary metrics, source and row provenance. Currency is obtained from the related campaign; it is not a column on this table.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: uuid_generate_v4(). |
| workspace_id | uuid | No | FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| channel | text | No | - | Persisted observation channel: facebook, google or tiktok. |
| campaign_name | text | Yes | - | Imported campaign label; campaign_id supplies the stronger internal relationship. |
| ctr | numeric | Yes | - | Stored row-level CTR percentage; aggregate CTR must be recalculated. |
| cpa | numeric | Yes | - | Stored row-level CPA; aggregate CPA must be recalculated from raw totals. |
| roas | numeric | Yes | - | Stored row-level ROAS; aggregate ROAS must be recalculated from raw totals. |
| impressions | bigint | Yes | - | Observed impressions; nullable for historical data. |
| spend | numeric | Yes | - | Observed spend in the associated campaign currency. |
| record_date | date | No | - | Date of the observation, used for reporting-period filters. |
| source | text | No | - | Transport/source class: csv_import or sandbox_api. Default: 'csv_import'. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |
| clicks | bigint | No | - | Raw click count; constrained nonnegative and not greater than known impressions. Default: 0. |
| conversions | bigint | No | - | Raw conversion count. Default: 0. |
| revenue | numeric | No | - | Observed revenue; current import validation rejects non-finite values. Default: 0. |
| import_batch_id | uuid | Yes | - | Import-batch correlation UUID; no import-batch parent table/FK is defined. |
| source_filename | text | Yes | - | Original imported filename metadata. |
| source_row | integer | Yes | - | 1-based input-row number, positive when present. |
| created_by | uuid | Yes | FK | Auth identity that created the record; assigned by a trusted write path. |
| metric_provenance | text | No | - | Observed/legacy provenance marker. Current analytics filters observed rows; default legacy_unknown does not prove an observation. Default: 'legacy_unknown'. |
| team_id | uuid | Yes | FK | Operational Team scope. A composite Team/workspace FK enforces tenant consistency where declared. |
| campaign_id | uuid | Yes | FK | Internal campaign scope; paired with workspace_id in the foreign key where declared. |

Primary key: id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- (created_by) -> auth.users(id); ON DELETE SET NULL.
- (team_id,workspace_id) -> public.workspace_teams(id,workspace_id); ON DELETE NO ACTION.
- (campaign_id,workspace_id) -> public.campaigns(id,workspace_id); ON DELETE NO ACTION.

Constraints:
- `check (channel in ('facebook','google','tiktok'))`
- `check (source in ('csv_import','sandbox_api'))`
- `check (ctr is null or (ctr >= 0 and ctr <= 100))`
- `check (cpa is null or cpa >= 0)`
- `check (roas is null or roas >= 0)`
- `check (impressions is null or impressions >= 0)`
- `check (spend is null or spend >= 0)`
- `check (clicks is null or clicks >= 0)`
- `check (clicks is null or impressions is null or clicks <= impressions)`
- `check (conversions is null or conversions >= 0)`
- `check (revenue is null or revenue >= 0)`
- `check (source_row is null or source_row >= 1)`
- `check ( (clicks is null or clicks>=0) and (conversions is null or conversions>=0) and (revenue is null or (revenue>=0 and revenue::text not in ('NaN','Infinity','-Infinity'))) and (source_row is null or source_row>=1) and (clicks is null or impressions is null or clicks<=impressions) ) not valid`

> **Implementation note** clicks/conversions/revenue were backfilled to zero and made NOT NULL on the normal migration path. That historical zero is not proof of a measured event. metric_provenance defaults to legacy_unknown; current analytics includes observed data only. The later campaign_raw_input_valid CHECK is NOT VALID for historical rows, while the original named range constraints are subsequently validated.

DDL source migrations: 20261004083830, 20261006010000, 20261015090000, 20261015090100, 20261118090000, 20261118091000.

## 3.20 public.strategy_context_embeddings

Tenant-scoped text context and optional 1536-dimensional vector for retrieval. source_id is a polymorphic source identifier, not a physical foreign key.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: uuid_generate_v4(). |
| workspace_id | uuid | No | FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| source_type | text | No | - | Source entity category for the context. |
| source_id | uuid | Yes | - | Optional source UUID; polymorphic, without a physical FK. |
| content | text | No | - | Text passage used as retrieval context. |
| embedding | vector(1536) | Yes | - | Optional pgvector value with exactly 1,536 dimensions. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |

Primary key: id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.

> **Implementation note** The initial schema creates an IVFFlat cosine index (lists=100). This is an existing implementation choice, not evidence of measured recall or that a RAG provider is active. Query plans and real-embedding recall require separate measurement.

DDL source migrations: 20261004083830, 20261005020000, 20261006010000.

## 3.21 public.competitor_insights

Persisted competitor tracking terms and optional summaries. The presence of a record does not prove that an external analysis provider has been configured.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: uuid_generate_v4(). |
| workspace_id | uuid | No | FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| keyword | text | No | - | Tracking term or brand/domain; unique per workspace after trimming and lowercasing. |
| summary | text | Yes | - | Optional persisted summary. Provenance must be verified before presenting it as market evidence. |
| created_by | uuid | Yes | FK | Auth identity that created the record; assigned by a trusted write path. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |

Primary key: id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- (created_by) -> auth.users(id); ON DELETE NO ACTION.

DDL source migrations: 20261004083830, 20261006010000.

## 3.22 public.reports

Report request and output record. Current Manager reports store a bounded Base64 artifact and data snapshot inside params; they do not require a public file URL.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: uuid_generate_v4(). |
| workspace_id | uuid | No | FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| format | text | No | - | Persisted output format: pdf or csv. |
| params | jsonb | Yes | - | JSON request parameters, selected-campaign snapshot, fingerprint and private Base64 artifact for Manager reports. |
| file_url | text | Yes | - | Nullable legacy output URL; current Manager artifact path uses params instead of a public link. |
| status | text | No | - | Stored lifecycle value; allowed values are listed in the table constraints below. Default: 'processing'. |
| requested_by | uuid | Yes | FK | Auth identity requesting the report; does not override the Manager-only artifact guard. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |

Primary key: id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- (requested_by) -> auth.users(id); ON DELETE NO ACTION.

Constraints:
- `check (format in ('pdf','csv'))`
- `check (status in ('processing','ready','failed'))`

> **Implementation note** For params.source=marketing_manager_v1, a restrictive SELECT policy requires the admin workspace role (Marketing Manager), even if an Employee requested an older-format report. The API limits rendered file content to 512 KiB; the Base64 representation is larger. Download is authenticated and not a public object-storage URL.

DDL source migrations: 20261004083830, 20261006010000.

## 3.23 public.notifications

Recipient-specific proposal, task and other business notifications. Read state is boolean; membership_notifications uses a separate read_at timestamp.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: uuid_generate_v4(). |
| workspace_id | uuid | No | FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| user_id | uuid | No | FK | Recipient Auth identity. RLS also checks relevant workspace membership. |
| type | text | No | - | Business event category, e.g. task_assigned or proposal_pending. |
| message | text | No | - | Notification text. |
| is_read | boolean | No | - | Read/unread flag. Default: false. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |
| entity_id | uuid | Yes | - | Optional polymorphic business-resource UUID; no physical FK. |
| entity_type | text | Yes | - | Resource category used for navigation. |

Primary key: id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- (user_id) -> auth.users(id); ON DELETE CASCADE.

DDL source migrations: 20261004083830, 20261006010000, 20261118091000.

## 3.24 public.audit_logs

Tenant-scoped audit events with actor and before/after snapshots. Client updates and deletes are blocked; workspace-cascade deletion is an explicit exception.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: uuid_generate_v4(). |
| workspace_id | uuid | No | FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| actor_id | uuid | Yes | FK | Auth identity responsible for the recorded event or revision. |
| action | text | No | - | Audit operation; trigger emits create/update/delete and trusted RPCs may use business action names. |
| entity_type | text | No | - | Entity/table discriminator; trigger records table names, e.g. workspace_members. |
| entity_id | uuid | Yes | - | Affected row UUID; workspace_members uses user_id because it has no standalone id. |
| before_value | jsonb | Yes | - | JSON snapshot before change. |
| after_value | jsonb | Yes | - | JSON snapshot after change. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |

Primary key: id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- (actor_id) -> auth.users(id); ON DELETE NO ACTION.

> **Implementation note** Automatic row audit is attached to ad_contents, budget_proposals, approvals, workspace_members, business_profiles and workspace_tasks. Other events can be written explicitly by trusted code; do not claim that every table has the row trigger. Timestamp-only updates are ignored. Ordinary mutation is blocked, but workspace ON DELETE CASCADE remains permitted after the parent is gone.

DDL source migrations: 20261004083830, 20261006010000.

### Platform administration

## 3.25 platform_private.companies

Private platform registry extending a workspace with administrative identity, slug, status and optimistic version. It is not a second copy of a company business profile.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| workspace_id | uuid | No | PK/FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| slug | text | No | UQ | Unique platform identifier, lowercase alphanumeric with hyphens; length at most 63. |
| legal_entity | text | No | - | Administrative legal-entity label. |
| domain | text | No | - | Optional domain text; not defined as globally unique. Default: ''. |
| notes | text | No | - | Administrative notes; not tenant campaign payload. Default: ''. |
| status | text | No | - | Active or Inactive. Inactive is enforced at protected tenant data access/write boundaries. Default: 'Active'. |
| version | int | No | - | Optimistic concurrency version. A stale expectedVersion is rejected by the write RPC. Default: 1. |
| created_by | uuid | Yes | FK | Auth identity that created the record; assigned by a trusted write path. |
| request_id | uuid | Yes | - | Client-generated idempotency identifier; uniqueness scope is specified below. |
| request_payload | jsonb | Yes | - | Original request snapshot used to detect a retry with conflicting input. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |
| updated_at | timestamptz | No | - | Last update timestamp; maintained by the relevant trigger or write RPC. Default: now(). |

Primary key: workspace_id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- (created_by) -> auth.users(id); ON DELETE NO ACTION.

Constraints:
- `unique (slug)`
- `check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug)<=63)`
- `check (status in ('Active','Inactive'))`
- `check (version>0)`
- `unique(created_by,request_id)`

DDL source migrations: 20261119204654.

## 3.26 platform_private.manager_invitations

Private platform workflow for appointing a Marketing Manager. It is intentionally separate from business invitations to Employee or Leader.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: gen_random_uuid(). |
| workspace_id | uuid | No | FK | Workspace tenant scope; references the tenant root where a physical FK is declared. |
| normalized_email | text | No | - | Manager invitation recipient, normalized/validated by platform workflow. |
| created_by | uuid | No | FK | Auth identity that created the record; assigned by a trusted write path. |
| status | text | No | - | Stored lifecycle value; allowed values are listed in the table constraints below. Default: 'pending'. |
| expires_at | timestamptz | No | - | Invitation expiry boundary. An expired pending row need not have an expired status value. Default: now()+interval '7 days'. |
| accepted_by | uuid | Yes | FK | Auth identity that accepted the invitation; absent before acceptance. |
| delivery_status | text | No | - | Email-delivery lifecycle, independent of membership acceptance. Default: 'pending'. |
| attempt_id | uuid | Yes | - | Identifier of the claimed email-delivery attempt. |
| attempt_at | timestamptz | Yes | - | Time the delivery attempt was recorded. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |

Primary key: id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE CASCADE.
- (created_by) -> auth.users(id); ON DELETE NO ACTION.
- (accepted_by) -> auth.users(id); ON DELETE NO ACTION.

Constraints:
- `check (status in ('pending','accepted','revoked'))`
- `check (delivery_status in ('pending','sending','sent','failed'))`

> **Implementation note** A partial unique index permits only one pending Manager invitation per workspace. Acceptance re-checks the authority of the inviting platform actor. Expiry is time-derived, independent of delivery status.

DDL source migrations: 20261119204654.

## 3.27 platform_private.audit_events

Private platform-administration audit trail. changes is a controlled administrative payload rather than unrestricted tenant campaign content.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| id | uuid | No | PK | Primary identifier of this record. Default: gen_random_uuid(). |
| workspace_id | uuid | Yes | FK | Optional tenant reference; preserved event sets this field NULL when the workspace is deleted. |
| actor_id | uuid | No | FK | Auth identity responsible for the recorded event or revision. |
| action | text | No | - | Platform administrative operation name. |
| changes | jsonb | No | - | Sanitized administrative change details. Default: '{}'. |
| created_at | timestamptz | No | - | Database record creation timestamp; timezone-aware. Default: now(). |

Primary key: id. RLS: enabled.

Physical relationships:
- (workspace_id) -> public.workspaces(id); ON DELETE SET NULL.
- (actor_id) -> auth.users(id); ON DELETE NO ACTION.

> **Implementation note** Platform events survive workspace deletion through ON DELETE SET NULL. A private administrative audit trail is not a cryptographic hash-chain merely because it is protected from ordinary mutation.

DDL source migrations: 20261119204654.

## 3.28 platform_private.event_receipts

Per-System-Admin read receipts for a platform event. Composite primary key permits one receipt per event and identity.

| Column | SQL type | Null | Key | Meaning and default |
| --- | --- | --- | --- | --- |
| event_id | uuid | No | PK/FK | Platform event being acknowledged. |
| user_id | uuid | No | PK/FK | Auth identity acknowledging the platform notification. |
| read_at | timestamptz | No | - | Time the recipient marked this event as read; NULL means unread. Default: now(). |

Primary key: event_id,user_id. RLS: enabled.

Physical relationships:
- (event_id) -> platform_private.audit_events(id); ON DELETE NO ACTION.
- (user_id) -> auth.users(id); ON DELETE NO ACTION.

DDL source migrations: 20261119204654.

## 3.29 Supabase-managed identity boundary

auth.users is a Supabase-managed table rather than an application-created users/admins hierarchy. The repository explicitly depends on id as the uuid identity FK target and uses verified-email/password/app-metadata attributes through trusted code. This document intentionally does not fabricate a complete managed-Auth column dictionary from the sample. Password hashes, tokens and live user records were not inspected or included.

## 3.30 Django auxiliary persistence

The following metadata was read from Django model definitions, without querying user rows. Default table names are case-sensitive as reported by _meta.db_table. Django field types below are model types, not a claim that all environments map them to the same SQL storage type. The settings select DATABASE_URL when present and otherwise a local SQLite database; therefore a pure Supabase-only description would be inaccurate.

### CastraServices_knowledgechunk

ORM knowledge-ingestion representation. It stores content/hash, external source identifiers, metadata and optional 1536-dimensional embedding; it is distinct from public.strategy_context_embeddings.

| Column | Django type | NULL | Key / relation |
| --- | --- | --- | --- |
| id | BigAutoField | No | PK  |
| source | CharField(32) | No |  |
| external_id | CharField(160) | No |  |
| title | CharField(255) | No |  |
| content | TextField | No |  |
| content_hash | CharField(64) | No |  |
| metadata | JSONField | No |  |
| embedding | VectorField | Yes |  |
| embedded_at | DateTimeField | Yes |  |
| created_at | DateTimeField | No |  |
| updated_at | DateTimeField | No |  |

### CastraServices_businessaccount

ORM business profile bound one-to-one to Django AUTH_USER_MODEL. It is not the authoritative definition of the Supabase workspace role or a replacement for public.business_profiles.

| Column | Django type | NULL | Key / relation |
| --- | --- | --- | --- |
| id | BigAutoField | No | PK  |
| user_id | OneToOneField | No | UQ FK -> auth_user |
| business_name | CharField(120) | No |  |
| industry | CharField(120) | No |  |
| business_size | CharField(20) | No |  |
| target_customers | TextField(500) | No |  |
| primary_goal | CharField(300) | No |  |
| product_service | CharField(500) | No |  |
| preferred_channels | JSONField | No |  |
| monthly_budget | PositiveBigIntegerField | No |  |
| currency | CharField(3) | No |  |
| updated_at | DateTimeField | No |  |

### CastraServices_campaignimport

ORM import log with filename, row count and normalized JSON rows. It is distinct from the workflow import_batch_id correlation on campaign_performance.

| Column | Django type | NULL | Key / relation |
| --- | --- | --- | --- |
| id | BigAutoField | No | PK  |
| user_id | ForeignKey | No | FK -> auth_user |
| filename | CharField(255) | No |  |
| row_count | PositiveIntegerField | No |  |
| normalized_rows | JSONField | No |  |
| created_at | DateTimeField | No |  |

Django framework tables, such as auth_user, django_session and django_migrations, belong to the configured ORM database. A framework password field, if present, must not be treated as permission to copy Supabase passwords or as proof that Django credentials are synchronized with Supabase Auth. Authentication and authorization must follow the actual verified-token integration path.

# 4. Data flows and transaction semantics

## 4.1 Identity, company admission and Team assignment

| Step | Data transition | Authorization / integrity boundary |
| --- | --- | --- |
| 1. Verify identity | Supabase Auth verifies the email and handles password setup; profiles mirrors supplementary identity data. | Email verification does not create a workspace role. password_setup stores completion only. |
| 2. Select company | The directory exposes opt-in company names and public descriptions. | No public employee roster or campaign data. |
| 3. Request or invite | Create workspace_join_requests or workspace_invitations. | One pending request/invitation under the corresponding partial unique key. |
| 4. Review / accept | A guarded RPC records reviewer/acceptance state and inserts workspace_members. | Manager authority, identity, invitation email, expiry and current sender authority are checked. |
| 5. Assign Team | Insert workspace_team_members for an existing membership and same-workspace Team. | Composite FKs plus controlled role checks. |
| 6. Notify / audit | Write recipient notifications and the relevant audit event. | Read scope stays recipient-/workspace-specific. |

Marketing Manager appointment follows platform_private.manager_invitations and the platform acceptance RPC, rather than the Employee/Leader invitation endpoint. The older create_workspace_with_admin function still exists in history, but execute access was revoked from public/anon/authenticated in the membership workflow migration. It must not be presented as open self-service business registration.

## 4.2 Campaign, task and content lifecycle

A Marketing Manager creates/assigns Teams before a Leader creates an internal campaign in an allowed Team. A Leader or Marketing Manager then assigns a task to an Employee in that campaign Team. workspace_tasks.proposal_id links to the approvals workflow envelope. Saving a draft creates/updates the target plus the envelope and revision history through the guarded workflow transaction.

| Current state | Operation | Result / guard |
| --- | --- | --- |
| draft | Author submits | pending; other authors cannot read a private draft. |
| pending | Reviewer requests revision | revision_requested with non-empty feedback; content target may project status=draft. |
| revision_requested | Author revises and resubmits | New version/revision; proposal returns to pending. |
| pending | Reviewer escalates | escalated; subsequent review requires Marketing Manager. |
| pending / escalated | Approve or reject | approved / rejected; expectedVersion and reviewer role are checked. |
| Any permitted write | Retry same request identifier | Idempotent result for matching input; REQUEST_CONFLICT for conflicting reuse. |

> **Self-approval exception** A reviewer cannot approve their own submission. The explicit exception is Marketing Manager (admin) approving their own strategy. It is recorded as a workflow decision/revision. The exception does not grant a Leader self-approval and does not apply to their own content or budget proposal.

Task state is independent: todo, in_progress, blocked, completed or cancelled. An Employee cannot cancel through the task update command; a completed task has restricted transitions. Setting completed neither approves an attached proposal nor publishes an advertisement.

## 4.3 Budget envelope and concurrency

The budget payload contains totalBudget and one allocation object per configured campaign channel: channel, current and proposed. Validation requires nonnegative finite values, unique allowed channels, both allocation totals equal to the campaign budget and a current baseline equal to campaigns.allocations. A channel change over 20 percent (or a positive amount from a zero baseline) requires Marketing Manager review; a Leader cannot approve it.

Row locks serialize campaign/proposal decisions. Advisory transaction locks protect request-key operations; approvals.version and workspace_tasks.version reject stale writes. Approving a budget proposal updates the internal campaign allocation JSON in the same transaction. External advertising-platform publication is a separate integration operation and must not be inferred from internal approval.

## 4.4 Imported observations, provenance and reporting

An import batch is correlated by import_batch_id and source_row on campaign_performance; no campaign_import_batches parent table exists in the migrations. The import workflow checks campaign/Team scope and source input. Historical raw-metric backfill and the metric_provenance marker must not be interpreted as measured data. Current analytics filters observed rows, valid campaign scope, period and one currency.

| Metric | Aggregate definition | Zero denominator |
| --- | --- | --- |
| ROAS | SUM(revenue) / SUM(spend) | NULL (unavailable), not an invented positive value |
| CPA | SUM(spend) / SUM(conversions) | NULL (unavailable) |
| CTR (%) | 100 * SUM(clicks) / SUM(impressions) | NULL (unavailable) |
| Channel share (%) | 100 * channel spend / total spend | No meaningful share when total spend is zero |

Do not average row-level CPA/ROAS/CTR values or add amounts across currencies. UI labels Meta, Google Ads and TikTok map to persisted observation/content codes facebook, google and tiktok. The observations table does not itself store currency; the current query restricts observations through matching campaign currency.

Manager report creation renders actual PDF/CSV content, enforces a 512 KiB content limit, and inserts one reports row containing the ready state, parameters, snapshot, fingerprint and Base64 artifact. The request identifier is used as reports.id and conflicting retries are rejected. A source-specific restrictive RLS guard keeps new Manager artifacts inaccessible to non-Managers; download goes through an authenticated API rather than a public file URL.

## 4.5 Brand Safety configuration

business_profiles.brand_safety_rules is the shared company configuration. The five-key schema includes schemaVersion=1, literal bannedTerms and requiredTerms arrays, and boolean warnings for absolute claims/personal data. Configuration changes use existing business-profile authorization and audit rules. Checks are performed by the internal rule provider; a check result is not persisted as a separate brand_safety_results table in the documented migrations. It is not an AI/legal certification.

# 5. Integrity, authorization and audit

## 5.1 Tenant and Team boundaries

Workspace FKs establish tenant ownership. Composite FKs between (team_id, workspace_id), (campaign_id, workspace_id) and the matching parents prevent references across businesses. workspace_team_members also references the composite workspace membership, so a Team assignment cannot create business membership implicitly. Trigger/RPC checks cover semantic relationships that individual foreign keys cannot express.

Legacy rows with NULL Team/campaign provenance are intentionally not automatically assigned to a Default Team by the workflow migration. Team-restricted users must not gain access merely because an earlier design discussion proposed such a backfill. The implemented scope allows the relevant Manager-only handling of unknown-provenance rows; migration/backfill requires a separately reviewed operation.

## 5.2 JWT, RLS and controlled RPC writes

The browser authenticates through Supabase. The Django authentication layer verifies the Bearer identity, and SupabaseDataClient forwards the user token to the Data API. Normal business access must not silently become a service-role request. SECURITY DEFINER RPCs are privileged entry points: they check auth.uid(), current membership/Team scope, active workspace and input allowlists; search_path is fixed and EXECUTE is restricted. RLS protects direct reads, while sensitive mutations require the guarded transaction paths.

RLS is enabled on all 28 application-defined tables in this migration-derived inventory. RLS being enabled does not mean every role has a permissive policy or table grants. membership_private and platform_private retain narrow private-table access; public wrapper RPCs return controlled projections. Dynamic policies added by the suspension migrations combine with the business and Team policies rather than replacing them.

## 5.3 Platform status and System Admin isolation

platform_private.companies.status is Active or Inactive. Restrictive tenant policies, write triggers and protected RPC/API checks block inactive business operations, including calls with a previously issued JWT. Platform administration remains able to view administrative state and reactivate a company. The explicit System Admin identity check also blocks business access even if a legacy workspace membership is still present.

System Admin directory data includes controlled administrative/company counts and Manager-invitation information; it does not automatically grant access to employee personal profiles, business-profile content or marketing campaign payloads. The separate Meta JSON integration boundary requires its own assessment and must not inherit an unverified PostgreSQL-RLS guarantee.

## 5.4 Audit semantics and retention

Row audit triggers are attached to six specified tables: ad_contents, budget_proposals, approvals, workspace_members, business_profiles and workspace_tasks. They write actor_id from auth.uid(), tenant scope from the changed row, before/after JSON and an entity identifier. workspace_members has no id, so its entity_id is user_id. Updates that only change updated_at do not create an extra business event.

audit_logs ordinary UPDATE/DELETE/TRUNCATE are revoked, including from service_role, and a mutation trigger rejects updates/deletes. The trigger explicitly permits child deletion when a workspace has already ceased to exist under ON DELETE CASCADE. Therefore these tenant logs are not an indefinite-retention archive. platform_private.audit_events uses ON DELETE SET NULL on workspace_id and is a separate trail. Neither mechanism alone proves cryptographic tamper evidence or a hash-chain.

## 5.5 Deletion behavior

| Relationship class | Declared behavior | Design consequence |
| --- | --- | --- |
| Workspace -> most tenant tables | ON DELETE CASCADE | Business deletion can remove dependent business data and tenant audit rows; review a retention policy before exposing deletion. |
| Workspace -> platform audit events | ON DELETE SET NULL | Administrative event remains without its former workspace FK. |
| Auth user -> profile / memberships / recipient notifications | CASCADE on the declared relationships | User removal can remove associations and personal notification data. |
| Auth user -> workspaces.owner_id, tasks and various author/reviewer fields | Often NO ACTION unless explicitly SET NULL / CASCADE | Deleting an account is not universally safe; ownership, references and last-Manager protection must be handled first. |
| Invitation/request -> membership notification pointer | ON DELETE SET NULL | Recipient notification may remain without the originating resource pointer. |

# 6. Physical access paths and operational requirements

## 6.1 Index strategy

The inventory contains 38 explicitly created indexes, in addition to indexes PostgreSQL creates for PK/UNIQUE constraints. Tenant/date and tenant/Team/status prefixes support scoped browsing. Partial unique indexes enforce one pending admission or invitation and request idempotency. PostgreSQL does not automatically create indexes on every referencing FK column; an FK and a performance index are separate design decisions.

The audit actor/time and notification user/time indexes were retained by the performance migration. The removed candidate idx_audit_logs_workspace_entity_action_time is not created by that migration. The initial vector index remains IVFFlat cosine, lists=100. This document makes no new query-latency or ANN-recall claim; EXPLAIN measurements on representative data are required before changing the index strategy.

| Access pattern | Declared index / mechanism |
| --- | --- |
| Membership identity lookup | idx_workspace_members_user; composite membership PK |
| Campaign Team listing | campaigns_workspace_team |
| Review queue by Team and status | approvals_workspace_team_status |
| Own task list | workspace_tasks_assignee |
| Audit by actor and time | idx_audit_logs_workspace_actor_time |
| Latest recipient notifications | idx_notifications_user_created_time; membership_notifications_recipient |
| Pending-request/invitation uniqueness | workspace_join_requests_one_pending; workspace_invitations_one_pending; platform_manager_pending |
| Case-normalized competitor name | idx_competitor_workspace_keyword_unique |

## 6.2 Software and environment requirements

| Component | Repository-aligned requirement / responsibility |
| --- | --- |
| Database | Supabase PostgreSQL with uuid-ossp and vector extensions as declared by the initial migration. No exact hosted server version was verified in this document. |
| Auth | Supabase Auth; verified identity and trusted role metadata. No duplicated application password store. |
| Backend | Python/Django and dependencies from requirements.txt; separate ORM database configuration. JWT/Data API access for business workflows. |
| Frontend | React 19 + Vite 8; API and Supabase client configuration supplied at runtime/build as implemented. |
| Local database tests | Supabase CLI plus Docker for an isolated local stack. Docker was unavailable during this documentation pass. |
| Compute / storage sizing | Use measured workload and the deployment plan. No CPU/RAM/storage minimum or SLA is invented from the unrelated reference template. |
| Secrets | Keep server secret/service-role and provider credentials out of frontend code, report examples and source-control commits. |

## 6.3 Migration, verification and rollback practice

Use forward-only, timestamp-ordered migration files and do not edit previously applied SQL. Test the full migration chain and role/RLS acceptance suite on an isolated local stack before a hosted rollout. Treat hosted compatibility migrations as baseline-dependent code, not as proof that every environment has the same migration history. A schema-only catalog comparison is the next verification step before declaring the hosted database identical to this document.

Before a production migration, obtain the required database-owner approval, back up the target and verify the restore procedure. Reverting an application build does not reverse a schema migration. Prefer an explicit forward correction over destructive rollback when deployed data has already adopted new columns or private report semantics. No reset, rollback, migration deployment, account creation or production data export was performed for this documentation task.

# 7. Implementation boundaries and open design items

| Item | Current implementation | Design consequence / follow-up |
| --- | --- | --- |
| Meta Ads persistence | meta_ads_api.py builds an external/fixture dataset and writes config/meta_campaigns_store.json; _load_store rebuilds the store. | This is not a PostgreSQL campaign/adset/ad schema. Document file-level concurrency, durability, tenant binding and refresh overwrite risks before treating it as authoritative. |
| Proposed Meta normalization | No meta_ad_accounts, meta_adsets or meta_ads SQL tables are defined in these migrations. | If introduced later, design workspace-scoped external-ID uniqueness and explicit external/internal campaign mapping in a new reviewed migration; these are proposals, not existing tables. |
| Polymorphic proposal/source links | approvals.target_id and embedding/notification entity IDs do not universally have FKs. | Keep discriminator validation, same-tenant checks and controlled write paths; do not draw dashed relationships as physical constraints. |
| Historical metrics | Some raw metrics were backfilled; metric_provenance distinguishes legacy_unknown from observed. | Do not label all stored zeroes or row ratios as measured evidence. Verify provenance before analytics. |
| Vector retrieval | An embedding table and vector index exist. | A schema capability does not prove that an embedding provider, RAG pipeline or recall target is working. |
| Competitor analysis | Tracking terms and summaries can be stored. | No external provider guarantee follows from these tables; avoid fabricated market metrics. |
| Private report storage | Base64 file content is kept in reports.params by the Manager workflow. | Not object storage; monitor row/bloat/size implications and preserve source-specific RLS guards if storage is redesigned. |
| Audit retention | Workspace deletion cascades tenant audit rows; platform events can retain a NULL workspace reference. | If long-term retention is required, define a separately reviewed archive policy instead of claiming permanent retention now. |
| Hosted parity | 26 migration files and static code inspected; no hosted catalog query. | Confirm actual deployed versions, column nullability, grants and constraint validation with the DB Owner before final submission as an as-deployed specification. |

# Appendix A. Complete declared index register

This list records explicit CREATE INDEX definitions. PostgreSQL-generated PK/UNIQUE indexes are described with their table constraints in Section 3 and are not double-counted here. Source statements are migration definitions rather than a live pg_indexes dump.

### public.workspace_members

```sql
create index if not exists idx_workspace_members_user
  on public.workspace_members(user_id);
```

### public.business_profiles

```sql
create index if not exists idx_business_profiles_workspace
  on public.business_profiles(workspace_id);
```

```sql
create unique index if not exists uq_business_profiles_workspace
  on public.business_profiles(workspace_id);
```

### public.campaign_performance

```sql
create index idx_campaign_perf_workspace_date on public.campaign_performance(workspace_id, record_date);
```

```sql
create index if not exists idx_campaign_perf_workspace_batch
  on public.campaign_performance(workspace_id, import_batch_id)
  where import_batch_id is not null;
```

```sql
create index if not exists idx_campaign_perf_created_by
  on public.campaign_performance(created_by)
  where created_by is not null;
```

```sql
create index campaign_perf_team_date on public.campaign_performance(workspace_id,team_id,record_date);
```

```sql
create index campaign_perf_batch_row on public.campaign_performance(workspace_id,import_batch_id,source_row);
```

### public.strategies

```sql
create index if not exists idx_strategies_workspace
  on public.strategies(workspace_id);
```

### public.strategy_context_embeddings

```sql
create index idx_embeddings_vector on public.strategy_context_embeddings
  using ivfflat (embedding vector_cosine_ops) with (lists = 100);
```

```sql
create index if not exists idx_strategy_embeddings_workspace
  on public.strategy_context_embeddings(workspace_id);
```

### public.ad_contents

```sql
create index if not exists idx_ad_contents_workspace
  on public.ad_contents(workspace_id);
```

### public.budget_proposals

```sql
create index if not exists idx_budget_proposals_workspace
  on public.budget_proposals(workspace_id);
```

### public.approvals

```sql
create index if not exists idx_approvals_workspace
  on public.approvals(workspace_id);
```

```sql
create unique index approvals_request_unique on public.approvals(workspace_id,created_by,request_id) where request_id is not null;
```

```sql
create index approvals_workspace_team_status on public.approvals(workspace_id,team_id,status,created_at desc);
```

### public.notifications

```sql
create index idx_notifications_user_unread on public.notifications(user_id, is_read);
```

```sql
create index if not exists idx_notifications_workspace
  on public.notifications(workspace_id);
```

```sql
create index if not exists idx_notifications_user_created_time
  on public.notifications (user_id, created_at desc);
```

### public.audit_logs

```sql
create index idx_audit_logs_workspace_time on public.audit_logs(workspace_id, created_at desc);
```

```sql
create index if not exists idx_audit_logs_workspace_actor_time
  on public.audit_logs (workspace_id, actor_id, created_at desc);
```

### public.competitor_insights

```sql
create index if not exists idx_competitor_insights_workspace
  on public.competitor_insights(workspace_id);
```

```sql
create unique index idx_competitor_workspace_keyword_unique
  on public.competitor_insights(workspace_id, lower(btrim(keyword)));
```

### public.reports

```sql
create index if not exists idx_reports_workspace
  on public.reports(workspace_id);
```

### public.workspace_teams

```sql
create unique index workspace_teams_name_unique on public.workspace_teams(workspace_id,lower(btrim(name)));
```

### public.workspace_join_requests

```sql
create unique index workspace_join_requests_one_pending on public.workspace_join_requests(workspace_id,applicant_id) where status='pending';
```

```sql
create index workspace_join_requests_inbox on public.workspace_join_requests(workspace_id,status,requested_at desc);
```

```sql
create index workspace_join_requests_own on public.workspace_join_requests(applicant_id,requested_at desc);
```

### public.workspace_invitations

```sql
create unique index workspace_invitations_one_pending on public.workspace_invitations(workspace_id,normalized_email) where status='pending';
```

```sql
create index workspace_invitations_own on public.workspace_invitations(normalized_email,created_at desc);
```

### public.membership_notifications

```sql
create index membership_notifications_recipient on public.membership_notifications(recipient_id,created_at desc);
```

```sql
create unique index membership_notifications_request_once on public.membership_notifications(recipient_id,event_type,request_id) where request_id is not null;
```

```sql
create unique index membership_notifications_invite_once on public.membership_notifications(recipient_id,event_type,invitation_id) where invitation_id is not null;
```

### public.campaigns

```sql
create index campaigns_workspace_team on public.campaigns(workspace_id,team_id,created_at desc);
```

### public.proposal_revisions

```sql
create index proposal_revisions_workspace on public.proposal_revisions(workspace_id,approval_id);
```

### platform_private.manager_invitations

```sql
create unique index platform_manager_pending on platform_private.manager_invitations(workspace_id) where status='pending';
```

### platform_private.audit_events

```sql
create index platform_events_time on platform_private.audit_events(created_at desc,id);
```

### public.workspace_tasks

```sql
create index workspace_tasks_assignee on public.workspace_tasks(workspace_id,assignee_id,created_at desc,id);
```

# Appendix B. RPC and acceptance-test traceability

| Concern | Implementation source | Acceptance definition (not rerun here) |
| --- | --- | --- |
| Identity / workspace integrity | 20261015090000_auth_profile_and_input_integrity.sql | 04_auth_and_campaign_integrity.test.sql |
| Last Marketing Manager protection | 20261013041254_last_admin_protection.sql | 03_last_admin_protection.test.sql |
| Tenant audit | 20261021042614_audit_log_triggers.sql + hosted baseline compatibility | 06_audit_log_triggers.test.sql |
| Onboarding / membership | 20261117063244 + 20261117063248 migrations | 05_membership_schema / 06_membership_workflows / 07_membership_privacy / 08_membership_delivery_and_password tests |
| Campaign / proposal workflow | 20261118091000 + 20261118092000 migrations | 09_leader_workflows.test.sql |
| Private Manager artifacts | 20261118195135_marketing_manager_report_files.sql; manager_tools_api.py | 11_manager_artifact_privacy.test.sql |
| Platform directory / status / invitations | 20261119204654 through 20261119212558 migrations | 12_platform_workflows / 13_platform_suspension / 14_platform_invitations tests |
| Own Employee tasks | 20261120104659_employee_assigned_tasks.sql | 15_employee_tasks.test.sql |
| Brand Safety rules | 20261120141452_employee_brand_safety_rules.sql; employee API/provider | 16_brand_safety_rules.test.sql |

Key public transaction entry points include leader_workflow, employee_tasks, membership_review_request, membership_accept_invitation, membership_invite, membership_create_team, platform_create, platform_update and platform_accept_manager_invitation. Access to each must follow its current GRANT/REVOKE and actor checks. Names listed from historical DDL do not alone imply current public execute access.

# Appendix C. Reproducible source register

Source paths are repository-relative. The schema inventory retains original DDL statements, file/statement locations and all reviewed field descriptions are in design_content.py. The editable Markdown and SVG diagram files are delivered alongside the PDF.

| Migration file | SHA-256 prefix |
| --- | --- |
| 20261004083830_init_schema.sql | bd193453315efc0a |
| 20261005020000_harden_rls_policies.sql | 7e077ef16d6f0548 |
| 20261006010000_supabase_auth_role_policies.sql | 3c7e72f4e6fc5c60 |
| 20261006011000_expand_business_profile.sql | e713196b68838bf1 |
| 20261013041250_rls_helpers_and_onboarding_rpc.sql | eba5020c28aa4a08 |
| 20261013041254_last_admin_protection.sql | 84940155d6a5a0fa |
| 20261015090000_auth_profile_and_input_integrity.sql | 22daf5fdd5950376 |
| 20261015090100_backfill_campaign_raw_metrics.sql | 22c2cabad565f083 |
| 20261016090000_admin_multi_workspace_privacy.sql | f112631662da43a3 |
| 20261017090000_fix_workspace_reference_trigger.sql | eb066c5dc9aa659b |
| 20261021042614_audit_log_triggers.sql | 2ddec180a0b8b403 |
| 20261022072840_performance_indexes.sql | b9d9931a94370b65 |
| 20261117063244_membership_join_schema.sql | ae9382c78422100e |
| 20261117063248_membership_join_workflows.sql | 0cb86d7aa2701c7f |
| 20261118090000_reconcile_import_columns.sql | fbc10a9e7be3539c |
| 20261118091000_leader_workflow_schema.sql | 421e840903a3ad79 |
| 20261118092000_leader_workflow_rpc.sql | 505765099e0c3ab8 |
| 20261118103827_leader_hosted_baseline_compatibility.sql | 47c39d98463a93f4 |
| 20261118195135_marketing_manager_report_files.sql | 2cd6f0d6186803d2 |
| 20261119204654_platform_registry_and_manager_invitations.sql | 441cfda5e9431556 |
| 20261119205026_platform_tenant_suspension_and_delivery.sql | 66cfd933e65b2af2 |
| 20261119210050_platform_hardening_and_registry_sync.sql | a2e58e3a21815bb8 |
| 20261119212558_platform_access_and_invitation_hardening.sql | 919807c98d9337df |
| 20261120104659_employee_assigned_tasks.sql | da23e342752ccd72 |
| 20261120141452_employee_brand_safety_rules.sql | 866b9c02d7dd5a97 |
| 20261121013422_hosted_platform_compatibility.sql | 2e68929837eb9295 |

CastraServices/models.py | SHA-256 prefix: 52ecb2540bb33dd9

CastraVision/settings.py | SHA-256 prefix: 7c05dd197834a914

CastraServices/authentication.py | SHA-256 prefix: c1a40b88e95ec9c2

CastraServices/identity.py | SHA-256 prefix: 6c15365b95759ed7

CastraServices/supabase_client.py | SHA-256 prefix: 144b1ffa4f90681a

CastraServices/manager_tools_api.py | SHA-256 prefix: 8c4414ab6717035e

CastraServices/meta_ads_api.py | SHA-256 prefix: 10087ee216a635ef

CastraView/src/auth/permissions.js | SHA-256 prefix: 1b30974332cf5293

> **Completion criteria** The delivered PDF includes every extracted application column, five module ERDs, the role-to-storage mapping, current JSONB semantics, all explicitly declared indexes and implementation limitations. Physical FK endpoints are checked against the inventory. This is documentation completion, not certification of live hosted state or external advertising delivery.
