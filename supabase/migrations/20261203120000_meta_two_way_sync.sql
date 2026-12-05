-- Giai đoạn 2: Cấu trúc DB cho đồng bộ 2 chiều (Two-way Sync + Full CRUD) với Meta Marketing API (v26.0+/v27.0)

-- 1. Mở rộng bảng campaigns nội bộ
alter table public.campaigns
  add column if not exists ad_account_id text,
  add column if not exists meta_campaign_id text,
  add column if not exists objective text not null default 'OUTCOME_SALES',
  add column if not exists daily_budget numeric,
  add column if not exists lifetime_budget numeric,
  add column if not exists sync_status text not null default 'PENDING'
    check (sync_status in ('PENDING', 'SYNCED', 'SYNC_FAILED', 'DELETED')),
  add column if not exists last_synced_at timestamptz,
  add column if not exists sync_error_log text,
  add column if not exists deleted_at timestamptz;

create unique index if not exists idx_campaigns_workspace_meta_id
  on public.campaigns(workspace_id, meta_campaign_id)
  where meta_campaign_id is not null;

-- 2. Mở rộng bảng ad_contents nội bộ
alter table public.ad_contents
  add column if not exists meta_creative_id text,
  add column if not exists meta_ad_id text,
  add column if not exists sync_status text not null default 'PENDING'
    check (sync_status in ('PENDING', 'SYNCED', 'SYNC_FAILED', 'DELETED')),
  add column if not exists last_synced_at timestamptz,
  add column if not exists sync_error_log text;

-- 3. Bảng tài khoản quảng cáo Meta theo Workspace
create table if not exists public.meta_ad_accounts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  ad_account_id text not null,
  account_name text not null default '',
  page_id text not null default '',
  pixel_id text not null default '',
  token_status text not null default 'valid' check (token_status in ('valid', 'expired', 'unconfigured')),
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, ad_account_id)
);

-- 4. Bảng Ad Sets đồng bộ từ/lên Meta
create table if not exists public.meta_ad_sets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete set null,
  meta_adset_id text,
  meta_campaign_id text,
  name text not null,
  status text not null default 'PAUSED' check (status in ('ACTIVE', 'PAUSED', 'ARCHIVED', 'DELETED')),
  effective_status text not null default 'PAUSED',
  daily_budget numeric,
  lifetime_budget numeric,
  optimization_goal text not null default 'LINK_CLICKS',
  billing_event text not null default 'IMPRESSIONS',
  targeting jsonb not null default '{}'::jsonb,
  start_time timestamptz,
  end_time timestamptz,
  sync_status text not null default 'PENDING'
    check (sync_status in ('PENDING', 'SYNCED', 'SYNC_FAILED', 'DELETED')),
  last_synced_at timestamptz,
  sync_error_log text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, meta_adset_id)
);

-- 5. Bảng Ad Creatives đồng bộ từ/lên Meta
create table if not exists public.meta_ad_creatives (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  ad_content_id uuid references public.ad_contents(id) on delete set null,
  meta_creative_id text,
  page_id text not null default '',
  name text not null,
  title text not null default '',
  body text not null default '',
  cta_type text not null default 'LEARN_MORE',
  link_url text not null default '',
  media_url text not null default '',
  image_hash text not null default '',
  video_id text not null default '',
  sync_status text not null default 'PENDING'
    check (sync_status in ('PENDING', 'SYNCED', 'SYNC_FAILED', 'DELETED')),
  last_synced_at timestamptz,
  sync_error_log text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, meta_creative_id)
);

-- 6. Bảng Ads đồng bộ từ/lên Meta
create table if not exists public.meta_ads (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  adset_id uuid references public.meta_ad_sets(id) on delete set null,
  creative_id uuid references public.meta_ad_creatives(id) on delete set null,
  ad_content_id uuid references public.ad_contents(id) on delete set null,
  meta_ad_id text,
  meta_adset_id text,
  meta_creative_id text,
  name text not null,
  status text not null default 'PAUSED' check (status in ('ACTIVE', 'PAUSED', 'ARCHIVED', 'DELETED')),
  effective_status text not null default 'PAUSED',
  sync_status text not null default 'PENDING'
    check (sync_status in ('PENDING', 'SYNCED', 'SYNC_FAILED', 'DELETED')),
  last_synced_at timestamptz,
  sync_error_log text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, meta_ad_id)
);

-- 7. Bảng Nhật ký đồng bộ Meta Ads (Audit Log chi tiết)
create table if not exists public.meta_sync_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('CREATE', 'READ', 'PULL_SYNC', 'UPDATE', 'DELETE', 'PUBLISH')),
  entity_type text not null check (entity_type in ('campaign', 'adset', 'creative', 'ad', 'insights', 'account')),
  entity_id text,
  meta_id text,
  request_payload jsonb not null default '{}'::jsonb,
  response_payload jsonb not null default '{}'::jsonb,
  http_status integer,
  sync_status text not null check (sync_status in ('SUCCESS', 'FAILED', 'RATE_LIMITED', 'TOKEN_EXPIRED')),
  error_code text,
  created_at timestamptz not null default now()
);

create index if not exists idx_meta_sync_logs_workspace_created
  on public.meta_sync_logs(workspace_id, created_at desc);

-- Bật RLS theo từng Workspace
alter table public.meta_ad_accounts enable row level security;
alter table public.meta_ad_sets enable row level security;
alter table public.meta_ad_creatives enable row level security;
alter table public.meta_ads enable row level security;
alter table public.meta_sync_logs enable row level security;

-- Chính sách đọc cho thành viên Workspace
drop policy if exists "meta_ad_accounts_member_select" on public.meta_ad_accounts;
create policy "meta_ad_accounts_member_select" on public.meta_ad_accounts
  for select to authenticated using (public.is_workspace_member(workspace_id));

drop policy if exists "meta_ad_sets_member_select" on public.meta_ad_sets;
create policy "meta_ad_sets_member_select" on public.meta_ad_sets
  for select to authenticated using (public.is_workspace_member(workspace_id));

drop policy if exists "meta_ad_creatives_member_select" on public.meta_ad_creatives;
create policy "meta_ad_creatives_member_select" on public.meta_ad_creatives
  for select to authenticated using (public.is_workspace_member(workspace_id));

drop policy if exists "meta_ads_member_select" on public.meta_ads;
create policy "meta_ads_member_select" on public.meta_ads
  for select to authenticated using (public.is_workspace_member(workspace_id));

drop policy if exists "meta_sync_logs_member_select" on public.meta_sync_logs;
create policy "meta_sync_logs_member_select" on public.meta_sync_logs
  for select to authenticated using (public.is_workspace_member(workspace_id));

-- Chính sách ghi cho Operator (admin / manager)
drop policy if exists "meta_ad_accounts_admin_write" on public.meta_ad_accounts;
create policy "meta_ad_accounts_admin_write" on public.meta_ad_accounts
  for all to authenticated
  using (public.has_workspace_role(workspace_id, array['admin']::public.workspace_role[]))
  with check (public.has_workspace_role(workspace_id, array['admin']::public.workspace_role[]));

drop policy if exists "meta_ad_sets_operator_write" on public.meta_ad_sets;
create policy "meta_ad_sets_operator_write" on public.meta_ad_sets
  for all to authenticated
  using (public.has_workspace_role(workspace_id, array['admin', 'manager']::public.workspace_role[]))
  with check (public.has_workspace_role(workspace_id, array['admin', 'manager']::public.workspace_role[]));

drop policy if exists "meta_ad_creatives_operator_write" on public.meta_ad_creatives;
create policy "meta_ad_creatives_operator_write" on public.meta_ad_creatives
  for all to authenticated
  using (public.has_workspace_role(workspace_id, array['admin', 'manager']::public.workspace_role[]))
  with check (public.has_workspace_role(workspace_id, array['admin', 'manager']::public.workspace_role[]));

drop policy if exists "meta_ads_operator_write" on public.meta_ads;
create policy "meta_ads_operator_write" on public.meta_ads
  for all to authenticated
  using (public.has_workspace_role(workspace_id, array['admin', 'manager']::public.workspace_role[]))
  with check (public.has_workspace_role(workspace_id, array['admin', 'manager']::public.workspace_role[]));

drop policy if exists "meta_sync_logs_operator_insert" on public.meta_sync_logs;
create policy "meta_sync_logs_operator_insert" on public.meta_sync_logs
  for insert to authenticated
  with check (public.has_workspace_role(workspace_id, array['admin', 'manager', 'member']::public.workspace_role[]));

