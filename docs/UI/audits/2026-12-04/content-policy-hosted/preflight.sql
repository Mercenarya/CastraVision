SELECT jsonb_build_object(
      'project','oviqgptccjjdaaqxabwv',
      'schemaExists',to_regnamespace('content_policy_private') IS NOT NULL,
      'assessmentExists',to_regprocedure('public.assess_content_policy(uuid,jsonb,text)') IS NOT NULL,
      'profileExists',to_regprocedure('public.save_business_profile(uuid,text,jsonb)') IS NOT NULL,
      'historyCount',(SELECT count(*) FROM supabase_migrations.schema_migrations WHERE version='20261202060000'),
      'managerMembership',(SELECT count(*) FROM public.workspace_members WHERE workspace_id='484517cd-6487-4bc9-9808-390033672e49' AND user_id='42c3889b-9bc9-45f4-a00b-77db84296b45' AND role='admin'),
      'existingTriggers',(SELECT coalesce(jsonb_agg(jsonb_build_object('schema',n.nspname,'table',c.relname,'name',t.tgname)), '[]'::jsonb)
         FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace
         WHERE NOT t.tgisinternal AND n.nspname IN ('public','platform_private')),
      'prerequisites',jsonb_build_array(
        to_regprocedure('employee_private.valid_brand_rules(jsonb)') IS NOT NULL,
        to_regprocedure('workflow_private.actor_role(uuid)') IS NOT NULL,
        to_regprocedure('workflow_private.require_team(uuid,uuid)') IS NOT NULL,
        to_regprocedure('membership_private.require_manager(uuid)') IS NOT NULL,
        to_regprocedure('membership_private.actor()') IS NOT NULL,
        to_regprocedure('platform_private.require_active(uuid)') IS NOT NULL,
        to_regprocedure('platform_private.actor()') IS NOT NULL)) AS result;