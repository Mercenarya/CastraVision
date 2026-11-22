-- Verification-only follow-up to the two unapplied-on-hosted migrations.
-- Fail closed if either supported baseline missed an identity/Active guard.
begin;
do $$declare v_name text;v_source text;begin
 foreach v_name in array array['is_workspace_member','workspace_role'] loop
  select p.prosrc into strict v_source from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname=v_name and pg_get_function_identity_arguments(p.oid)='ws_id uuid';
  if position('platform_private.business_actor()' in v_source)=0
   or position('platform_private.workspace_active(ws_id)' in v_source)=0
   or position('auth.uid()' in v_source)=0 then
   raise exception 'Hosted compatibility guard missing: %',v_name;
  end if;
 end loop;
 if to_regprocedure('public.platform_create(jsonb)') is null
  or to_regprocedure('public.employee_tasks(uuid,text,jsonb)') is null then
  raise exception 'Hosted deployment prerequisites missing';
 end if;
 if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname='admin_workspace_overview'
  and (position('platform_private.business_actor()' in p.prosrc)=0
   or position('platform_private.workspace_active(w.id)' in p.prosrc)=0)) then
  raise exception 'Legacy overview guard missing';
 end if;
end $$;
commit;
