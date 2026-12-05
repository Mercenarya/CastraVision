-- Lưu trữ cấu hình tích hợp & token (.env) được mã hóa Fernet theo từng Workspace.
create table if not exists public.workspace_env_settings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null unique references public.workspaces(id) on delete cascade,
  encrypted_payload text not null,
  configured_keys text[] not null default '{}'::text[],
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.workspace_env_settings enable row level security;

drop policy if exists "workspace_env_settings_admin_select" on public.workspace_env_settings;
create policy "workspace_env_settings_admin_select"
  on public.workspace_env_settings
  for select
  to authenticated
  using (public.has_workspace_role(workspace_id, array['admin']::public.workspace_role[]));

drop policy if exists "workspace_env_settings_admin_insert" on public.workspace_env_settings;
create policy "workspace_env_settings_admin_insert"
  on public.workspace_env_settings
  for insert
  to authenticated
  with check (public.has_workspace_role(workspace_id, array['admin']::public.workspace_role[]));

drop policy if exists "workspace_env_settings_admin_update" on public.workspace_env_settings;
create policy "workspace_env_settings_admin_update"
  on public.workspace_env_settings
  for update
  to authenticated
  using (public.has_workspace_role(workspace_id, array['admin']::public.workspace_role[]))
  with check (public.has_workspace_role(workspace_id, array['admin']::public.workspace_role[]));

drop policy if exists "workspace_env_settings_admin_delete" on public.workspace_env_settings;
create policy "workspace_env_settings_admin_delete"
  on public.workspace_env_settings
  for delete
  to authenticated
  using (public.has_workspace_role(workspace_id, array['admin']::public.workspace_role[]));

