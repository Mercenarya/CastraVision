-- READ ONLY catalog checks. This file does not deploy or rehearse DDL.
select jsonb_build_object(
 'schemaExists',to_regnamespace('media_private') is not null,
 'assetTableExists',to_regclass('public.media_assets') is not null,
 'bucketExists',exists(select 1 from storage.buckets where id='media-quarantine'),
 'workerRoleExists',exists(select 1 from pg_roles where rolname='media_worker'),
 'legacyWorkflowExists',to_regprocedure('public.leader_workflow(uuid,text,jsonb)') is not null,
 'prerequisites',jsonb_build_array(
   to_regclass('public.workspace_teams') is not null,
   to_regclass('public.campaigns') is not null,
   to_regprocedure('workflow_private.actor_role(uuid)') is not null,
   to_regprocedure('workflow_private.require_team(uuid,uuid)') is not null,
   to_regprocedure('content_policy_private.evaluate(jsonb,jsonb,text)') is not null),
 'historyConflicts',(select count(*) from supabase_migrations.schema_migrations
   where version in ('20261203204033','20261203205526'))
) as preflight;
