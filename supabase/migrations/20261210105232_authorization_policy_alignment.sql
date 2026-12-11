-- Align direct Data API access with the Manager-only competitor API and Meta RBAC.
-- No business rows, memberships, passwords or existing content are rewritten.
begin;

drop policy if exists competitor_manager_scope on public.competitor_insights;
create policy competitor_manager_scope on public.competitor_insights
  as restrictive for all to authenticated
  using (public.has_workspace_role(workspace_id,array['admin']::public.workspace_role[]))
  with check (public.has_workspace_role(workspace_id,array['admin']::public.workspace_role[]));

do $alignment$
declare v_table text; v_live text;
begin
  foreach v_table in array array['meta_ad_sets','meta_ad_creatives','meta_ads'] loop
    v_live := 'deleted_at is null and sync_status <> ''DELETED''';
    if v_table <> 'meta_ad_creatives' then
      v_live := v_live || ' and status not in (''DELETED'',''ARCHIVED'')';
    end if;
    execute format('drop policy if exists %I on public.%I',v_table||'_operator_write',v_table);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.has_workspace_role(workspace_id,array[''admin'']::public.workspace_role[]) or (public.has_workspace_role(workspace_id,array[''manager'']::public.workspace_role[]) and (%s)))',v_table||'_operator_insert',v_table,v_live);
    execute format('create policy %I on public.%I for update to authenticated using (public.has_workspace_role(workspace_id,array[''admin'',''manager'']::public.workspace_role[])) with check (public.has_workspace_role(workspace_id,array[''admin'']::public.workspace_role[]) or (public.has_workspace_role(workspace_id,array[''manager'']::public.workspace_role[]) and (%s)))',v_table||'_operator_update',v_table,v_live);
    execute format('create policy %I on public.%I for delete to authenticated using (public.has_workspace_role(workspace_id,array[''admin'']::public.workspace_role[]))',v_table||'_admin_delete',v_table);
    -- Remains effective even if another permissive policy is added later.
    execute format('create policy %I on public.%I as restrictive for delete to authenticated using (public.has_workspace_role(workspace_id,array[''admin'']::public.workspace_role[]))',v_table||'_delete_manager_scope',v_table);
  end loop;
end $alignment$;

-- Raw REST writes must use the same immutable evaluator as the backend preflight.
create trigger zz_content_policy before insert or update on public.meta_ad_sets
  for each row execute function content_policy_private.guard_write('content','name','targeting');
create trigger zz_content_policy before insert or update on public.meta_ad_creatives
  for each row execute function content_policy_private.guard_write('content','name','title','body');
create trigger zz_content_policy before insert or update on public.meta_ads
  for each row execute function content_policy_private.guard_write('content','name');

revoke all on function public.is_workspace_member(uuid),public.workspace_role(uuid),public.has_workspace_role(uuid,public.workspace_role[]) from public,anon;
grant execute on function public.is_workspace_member(uuid),public.workspace_role(uuid),public.has_workspace_role(uuid,public.workspace_role[]) to authenticated;

notify pgrst,'reload schema';
commit;
