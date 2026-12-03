-- One authoritative lexical evaluator. No historical data rewrite or new role privileges.
begin;
set local lock_timeout='5s';
set local statement_timeout='45s';
create schema content_policy_private;
revoke all on schema content_policy_private from public,anon,authenticated;

create function content_policy_private.normalized(p_text text) returns text
language sql immutable set search_path='' as $$
 select btrim(regexp_replace(translate(lower(normalize(p_text,NFKC)),chr(8203)||chr(8204)||chr(8205)||chr(65279)||chr(173),''),'[[:space:]]+',' ','g'));
$$;

create function content_policy_private.literal_hit(p_text text,p_term text) returns boolean
language sql immutable set search_path='' as $$
 select p_text ~ ('(^|[^[:alnum:]_])'||regexp_replace(content_policy_private.normalized(p_term),'([\\.^$|?*+(){}\[\]])','\\\1','g')||'($|[^[:alnum:]_])');
$$;

create function content_policy_private.evaluate(p_fields jsonb,p_rules jsonb default null,p_context text default 'content') returns jsonb
language plpgsql immutable set search_path='' as $$
declare
 v_field text;v_value jsonb;v_text text;v_rule record;v_term text;v_index int;v_all text:='';v_size int:=0;
 v_findings jsonb:='[]';v_severity text;v_default jsonb:='{"schemaVersion":1,"bannedTerms":[],"requiredTerms":[],"warnAbsoluteClaims":true,"warnPersonalData":true}';
begin
 if p_context is null or p_context not in ('content','prose','feedback') or p_fields is null or jsonb_typeof(p_fields)<>'object'
 or (select count(*) from jsonb_object_keys(p_fields))>128 or octet_length(p_fields::text)>262144 then
  raise exception using message='VALIDATION_ERROR',errcode='P0001';end if;
 p_rules:=coalesce(p_rules,v_default);
 if not employee_private.valid_brand_rules(p_rules) then raise exception using message='VALIDATION_ERROR',errcode='P0001';end if;
 for v_field,v_value in select * from jsonb_each(p_fields) loop
  if length(v_field)>160 or v_field !~ '^[[:alnum:]_.\[\]-]+$' or jsonb_typeof(v_value)<>'string' or length(v_value#>>'{}')>8000 then
   raise exception using message='VALIDATION_ERROR',errcode='P0001';end if;
  v_text:=content_policy_private.normalized(v_value#>>'{}');v_size:=v_size+length(v_text);v_all:=v_all||' '||v_text;
  if v_size>64000 then raise exception using message='VALIDATION_ERROR',errcode='P0001';end if;
  v_severity:=case when p_context='feedback' then 'warn' else 'block' end;
  -- Fixed bounded expressions, not tenant-provided regex. Repeats 1..3; separators . _ - or whitespace.
  for v_rule in select * from (values
    ('PLATFORM_ABUSE_001','(^|[^[:alnum:]_])đ{1,3}[ ._-]*ồ{1,3}[ ._-]+n{1,3}[ ._-]*g{1,3}[ ._-]*u{1,3}($|[^[:alnum:]_])'),
    ('PLATFORM_ABUSE_002','(^|[^[:alnum:]_])đ{1,3}[ ._-]*ồ{1,3}[ ._-]+k{1,3}[ ._-]*h{1,3}[ ._-]*ố{1,3}[ ._-]*n{1,3}($|[^[:alnum:]_])'),
    ('PLATFORM_ABUSE_003','(^|[^[:alnum:]_])f{1,3}[ ._-]*u{1,3}[ ._-]*c{1,3}[ ._-]*k{1,3}[ ._-]+y{1,3}[ ._-]*o{1,3}[ ._-]*u{1,3}($|[^[:alnum:]_])')
  ) rules(id,pattern) loop
   if v_text ~ v_rule.pattern then v_findings:=v_findings||jsonb_build_array(jsonb_build_object('field',v_field,'ruleId',v_rule.id,'code','PLATFORM_ABUSE','severity',v_severity));end if;
  end loop;
  if p_context='content' then
   v_index:=0;
   for v_term in select jsonb_array_elements_text(p_rules->'bannedTerms') loop
    if content_policy_private.literal_hit(v_text,v_term) then v_findings:=v_findings||jsonb_build_array(jsonb_build_object('field',v_field,'ruleId','BRAND_BANNED_'||v_index,'code','BANNED_TERM','termIndex',v_index,'severity','block'));end if;
    v_index:=v_index+1;
   end loop;
   if (p_rules->>'warnAbsoluteClaims')::boolean and v_text ~ '(guaranteed results|100% guaranteed|risk[- ]free|zero risk|cam kết 100%|bảo đảm 100%|an toàn tuyệt đối|không rủi ro|chữa khỏi hoàn toàn)' then
    v_findings:=v_findings||jsonb_build_array(jsonb_build_object('field',v_field,'ruleId','ABSOLUTE_CLAIM','code','ABSOLUTE_CLAIM','severity','warn'));end if;
   if (p_rules->>'warnPersonalData')::boolean and (v_text ~ '[[:alnum:]._%+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,}' or v_text ~ '(^|[^[:alnum:]_])(\+84|0)([ .()-]*[0-9]){9,10}($|[^0-9])') then
    v_findings:=v_findings||jsonb_build_array(jsonb_build_object('field',v_field,'ruleId','PERSONAL_DATA_PATTERN','code','PERSONAL_DATA','severity','warn'));end if;
  end if;
 end loop;
 if p_context='content' then
  v_index:=0;
  for v_term in select jsonb_array_elements_text(p_rules->'requiredTerms') loop
   if not content_policy_private.literal_hit(v_all,v_term) then v_findings:=v_findings||jsonb_build_array(jsonb_build_object('field','content','ruleId','BRAND_REQUIRED_'||v_index,'code','MISSING_REQUIRED_TERM','termIndex',v_index,'severity','warn'));end if;
   v_index:=v_index+1;
  end loop;
 end if;
 return jsonb_build_object('decision',case when exists(select 1 from jsonb_array_elements(v_findings) f where f->>'severity'='block') then 'block' when jsonb_array_length(v_findings)>0 then 'warn' else 'allow' end,'findings',v_findings,'policyVersion','1.0.0');
end $$;

-- Flatten text leaves only. IDs, URLs, provider/channel metadata are not moderation subjects.
create function content_policy_private.text_fields(p_value jsonb,p_prefix text default '') returns jsonb
language sql immutable set search_path='' as $$
 with recursive leaves(path,value,depth) as (
  select p_prefix,p_value,0
  union all
  select case when l.path='' then e.key else l.path||'.'||e.key end,e.value,l.depth+1
  from leaves l cross join lateral (
   select key,value from jsonb_each(case when jsonb_typeof(l.value)='object' then l.value else '{}' end)
   union all select (ordinality-1)::text,value from jsonb_array_elements(case when jsonb_typeof(l.value)='array' then l.value else '[]' end) with ordinality
  ) e
  where l.depth<12 and e.key !~* '(url|uri|email|(^|_)id$|Id$|^channel$|^source$|^provider$|^currency$|^model$)'
 ) select coalesce(jsonb_object_agg(path,value),'{}') from leaves where jsonb_typeof(value)='string';
$$;

create function content_policy_private.rules(p_workspace uuid) returns jsonb
language plpgsql volatile security definer set search_path='' as $$declare v jsonb;begin
 select brand_safety_rules into v from public.business_profiles where workspace_id=p_workspace for share;
 return v;
end $$;

create function content_policy_private.assert_allowed(p_fields jsonb,p_rules jsonb,p_context text) returns void
language plpgsql immutable set search_path='' as $$declare v jsonb;v_errors jsonb;v_ids jsonb;begin
 v:=content_policy_private.evaluate(p_fields,p_rules,p_context);
 if v->>'decision'='block' then
  select jsonb_object_agg(field,ids) into v_errors from (select f->>'field' field,jsonb_agg(distinct f->>'ruleId') ids from jsonb_array_elements(v->'findings') f where f->>'severity'='block' group by f->>'field') x;
  select jsonb_agg(distinct f->>'ruleId') into v_ids from jsonb_array_elements(v->'findings') f where f->>'severity'='block';
  raise exception using message='CONTENT_POLICY_BLOCKED',errcode='P0001',detail=jsonb_build_object('fieldErrors',v_errors,'ruleIds',v_ids,'severity','block','policyVersion',v->>'policyVersion')::text;
 end if;
end $$;

create function public.assess_content_policy(p_workspace_id uuid,p_fields jsonb,p_context text default 'content') returns jsonb
language plpgsql volatile security definer set search_path='' as $$declare v_rules jsonb;begin
 if p_workspace_id is null then perform platform_private.actor();
 else perform workflow_private.actor_role(p_workspace_id);perform platform_private.require_active(p_workspace_id);v_rules:=content_policy_private.rules(p_workspace_id);end if;
 return content_policy_private.evaluate(p_fields,v_rules,p_context);
end $$;
revoke all on function public.assess_content_policy(uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.assess_content_policy(uuid,jsonb,text) to authenticated;

create function content_policy_private.guard_write() returns trigger
language plpgsql security definer set search_path='' as $$
declare v_new jsonb:=to_jsonb(new);v_old jsonb:='{}';v_fields jsonb:='{}';v_key text;v_workspace uuid;v_rules jsonb;v_context text:=tg_argv[0];v_promote boolean:=false;
begin
 if tg_op='UPDATE' then v_old:=to_jsonb(old);end if;
 v_workspace:=nullif(v_new->>'workspace_id','')::uuid;
 if tg_table_name='workspaces' then v_workspace:=(v_new->>'id')::uuid;end if;
 -- Check identity/scope before consulting private tenant rules. Normal RLS/RPC checks still apply.
 if auth.uid() is not null and current_setting('role',true) not in ('none','postgres') then
  -- This schema is inaccessible directly. The existing platform RPC authorizes callers;
  -- workspace bootstrap also legitimately creates its registry row inside a private trigger.
  if tg_table_schema='platform_private' then null;
  elsif tg_table_name='profiles' then
   if (v_new->>'id')::uuid<>auth.uid() then raise exception using message='PERMISSION_DENIED',errcode='P0001';end if;
  elsif tg_table_name='workspaces' and (v_new->>'owner_id')::uuid=auth.uid() then null;
  elsif tg_table_name='workspaces' and exists(select 1 from auth.users where id=auth.uid() and coalesce(raw_app_meta_data->>'platform_role',raw_app_meta_data->>'role')='system_admin') then perform platform_private.actor();
  elsif tg_table_name='workspace_join_requests' and (v_new->>'applicant_id')::uuid=auth.uid() then perform membership_private.actor();
  else
   perform workflow_private.actor_role(v_workspace);
   if v_new->>'team_id' is not null then perform workflow_private.require_team(v_workspace,(v_new->>'team_id')::uuid);end if;
  end if;
 end if;
 if tg_table_name in ('approvals','ad_contents') and tg_op='UPDATE' then
  v_promote:=v_new->>'status' in ('pending','approved','escalated') and v_new->>'status' is distinct from v_old->>'status';
 end if;
 for v_key in select unnest(tg_argv[1:tg_nargs-1]) loop
  if (tg_op='INSERT' or v_promote or v_new->v_key is distinct from v_old->v_key) and v_new->v_key is not null and v_new->v_key<>'null'::jsonb then
   if tg_table_name='competitor_insights' and v_key='summary' then
    begin v_fields:=v_fields||content_policy_private.text_fields((v_new->>v_key)::jsonb,'research');
    exception when invalid_text_representation then v_fields:=v_fields||jsonb_build_object(v_key,v_new->v_key);end;
   else v_fields:=v_fields||content_policy_private.text_fields(v_new->v_key,v_key);end if;
  end if;
 end loop;
 -- Nothing new to validate: status-only updates must not freeze legacy records or rejection.
 if v_fields='{}'::jsonb then return new;end if;
 if v_context='content' then v_rules:=content_policy_private.rules(v_workspace);end if;
 perform content_policy_private.assert_allowed(v_fields,v_rules,v_context);
 return new;
end $$;

create trigger zz_content_policy before insert or update on public.approvals for each row execute function content_policy_private.guard_write('content','title','payload');
create trigger zz_content_policy before insert or update on public.ad_contents for each row execute function content_policy_private.guard_write('content','headline','description','cta','image_prompt');
create trigger zz_content_policy before insert or update on public.strategies for each row execute function content_policy_private.guard_write('content','objective','key_message','target_segment','ai_reasoning','generation');
create trigger zz_content_policy before insert or update on public.campaigns for each row execute function content_policy_private.guard_write('prose','name');
create trigger zz_content_policy before insert or update on public.workspace_tasks for each row execute function content_policy_private.guard_write('prose','title','description');
create trigger zz_content_policy before insert or update on public.workspace_teams for each row execute function content_policy_private.guard_write('prose','name');
create trigger zz_content_policy before insert or update on public.workspace_recruitment_settings for each row execute function content_policy_private.guard_write('prose','public_description');
create trigger zz_content_policy before insert or update on public.workspace_join_requests for each row execute function content_policy_private.guard_write('prose','message');
create trigger zz_content_policy before insert or update on public.business_profiles for each row execute function content_policy_private.guard_write('prose','industry','target_customer','primary_goal','product_service');
create trigger zz_content_policy before insert or update on public.workspaces for each row execute function content_policy_private.guard_write('prose','name');
create trigger zz_content_policy before insert or update on public.profiles for each row execute function content_policy_private.guard_write('prose','full_name');
create trigger zz_content_policy before insert or update on public.competitor_insights for each row execute function content_policy_private.guard_write('prose','keyword','summary');
create trigger zz_content_policy before insert or update on platform_private.companies for each row execute function content_policy_private.guard_write('prose','legal_entity','notes');
revoke all on all functions in schema content_policy_private from public,anon,authenticated;
-- The existing profile endpoint used two HTTP writes. Keep both in one transaction.
create function public.save_business_profile(p_workspace_id uuid,p_name text,p_profile jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' as $$declare v_profile public.business_profiles;begin
 perform membership_private.require_manager(p_workspace_id);perform platform_private.require_active(p_workspace_id);
 if p_name is null or length(btrim(p_name)) not between 1 and 120 or p_profile is null or jsonb_typeof(p_profile)<>'object'
 or not(p_profile ?& array['industry','company_size','target_customer','product_service','primary_goal','preferred_channels','monthly_budget','currency'])
 or exists(select 1 from jsonb_object_keys(p_profile) k where k<>all(array['industry','company_size','target_customer','product_service','primary_goal','preferred_channels','monthly_budget','currency']))
 or jsonb_typeof(p_profile->'industry')<>'string' or length(btrim(p_profile->>'industry')) not between 1 and 120
 or jsonb_typeof(p_profile->'target_customer')<>'string' or length(btrim(p_profile->>'target_customer')) not between 1 and 500
 or jsonb_typeof(p_profile->'company_size')<>'string' or p_profile->>'company_size' not in ('micro','sme','enterprise')
 or jsonb_typeof(p_profile->'currency')<>'string' or p_profile->>'currency' not in ('VND','USD')
 or jsonb_typeof(p_profile->'product_service')<>'string' or length(p_profile->>'product_service')>500
 or jsonb_typeof(p_profile->'primary_goal')<>'string' or length(p_profile->>'primary_goal')>300
 or jsonb_typeof(p_profile->'monthly_budget')<>'number' or (p_profile->>'monthly_budget')::numeric not between 0 and 1000000000
 or jsonb_typeof(p_profile->'preferred_channels')<>'array' then raise exception using message='VALIDATION_ERROR',errcode='P0001';end if;
 if jsonb_array_length(p_profile->'preferred_channels')>3 or exists(select 1 from jsonb_array_elements_text(p_profile->'preferred_channels') c where c<>all(array['Meta','Google Ads','TikTok'])) then raise exception using message='VALIDATION_ERROR',errcode='P0001';end if;
 update public.workspaces set name=btrim(p_name) where id=p_workspace_id;
 insert into public.business_profiles(workspace_id,industry,company_size,target_customer,product_service,primary_goal,preferred_channels,monthly_budget,currency)
 values(p_workspace_id,p_profile->>'industry',p_profile->>'company_size',p_profile->>'target_customer',p_profile->>'product_service',p_profile->>'primary_goal',p_profile->'preferred_channels',(p_profile->>'monthly_budget')::numeric,p_profile->>'currency')
 on conflict(workspace_id) do update set industry=excluded.industry,company_size=excluded.company_size,target_customer=excluded.target_customer,product_service=excluded.product_service,primary_goal=excluded.primary_goal,preferred_channels=excluded.preferred_channels,monthly_budget=excluded.monthly_budget,currency=excluded.currency returning * into v_profile;
 return jsonb_build_object('ok',true,'profile',to_jsonb(v_profile));
exception when invalid_text_representation or numeric_value_out_of_range then raise exception using message='VALIDATION_ERROR',errcode='P0001';
end $$;
revoke all on function public.save_business_profile(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.save_business_profile(uuid,text,jsonb) to authenticated;
notify pgrst,'reload schema';

DO $catalog_verify$
BEGIN
  IF (SELECT count(*) FROM pg_trigger WHERE tgname='zz_content_policy' AND NOT tgisinternal)<>13 THEN
    RAISE EXCEPTION 'Expected 13 policy triggers';
  END IF;
  IF has_schema_privilege('authenticated','content_policy_private','USAGE')
     OR has_function_privilege('anon','public.assess_content_policy(uuid,jsonb,text)','EXECUTE')
     OR has_function_privilege('anon','public.save_business_profile(uuid,text,jsonb)','EXECUTE') THEN
    RAISE EXCEPTION 'Policy privileges are broader than approved';
  END IF;
  IF NOT has_function_privilege('authenticated','public.assess_content_policy(uuid,jsonb,text)','EXECUTE')
     OR NOT has_function_privilege('authenticated','public.save_business_profile(uuid,text,jsonb)','EXECUTE') THEN
    RAISE EXCEPTION 'Authenticated RPC privilege missing';
  END IF;
END;
$catalog_verify$;
SET LOCAL ROLE authenticated;
DO $functional_verify$
DECLARE result jsonb; blocked boolean:=false;
BEGIN
  PERFORM set_config('request.jwt.claims','{"sub":"42c3889b-9bc9-45f4-a00b-77db84296b45","role":"authenticated"}',true);
  result:=public.assess_content_policy('484517cd-6487-4bc9-9808-390033672e49','{"body":"Comfortable shoes for everyday use."}');
  IF result->>'decision'='block' THEN RAISE EXCEPTION 'Clean text unexpectedly blocked'; END IF;
  result:=public.assess_content_policy('484517cd-6487-4bc9-9808-390033672e49','{"body":"F.U.C.K Y.O.U"}');
  IF result->>'decision'<>'block' THEN RAISE EXCEPTION 'Bounded evasion was not blocked'; END IF;
  result:=public.assess_content_policy('484517cd-6487-4bc9-9808-390033672e49','{"body":"đồ ngu"}');
  IF result->>'decision'<>'block' THEN RAISE EXCEPTION 'Vietnamese rule was not blocked'; END IF;
  result:=public.assess_content_policy('484517cd-6487-4bc9-9808-390033672e49','{"note":"Remove phrase đồ ngu before resubmitting"}','feedback');
  IF result->>'decision'='block' THEN RAISE EXCEPTION 'Correction feedback unexpectedly blocked'; END IF;
  BEGIN
    PERFORM public.membership_create_team('484517cd-6487-4bc9-9808-390033672e49','QA đồ ngu policy cutover');
  EXCEPTION WHEN SQLSTATE 'P0001' THEN
    IF SQLERRM<>'CONTENT_POLICY_BLOCKED' THEN RAISE; END IF;
    blocked:=true;
  END;
  IF NOT blocked THEN RAISE EXCEPTION 'SECURITY DEFINER team RPC bypassed policy'; END IF;
  -- A successful clean create is deliberately rolled back in its subtransaction.
  BEGIN
    PERFORM public.membership_create_team('484517cd-6487-4bc9-9808-390033672e49','QA policy cutover rollback only 20261204');
    RAISE EXCEPTION USING ERRCODE='ZX001',MESSAGE='Deliberate clean smoke rollback';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
  END;
  IF EXISTS(SELECT 1 FROM public.workspace_teams WHERE workspace_id='484517cd-6487-4bc9-9808-390033672e49'
    AND name IN ('QA policy cutover rollback only 20261204','QA đồ ngu policy cutover')) THEN
    RAISE EXCEPTION 'Temporary team survived smoke checks';
  END IF;
END;
$functional_verify$;
RESET ROLE;
INSERT INTO supabase_migrations.schema_migrations(version,name,statements)
      VALUES('20261202060000','content_policy_enforcement',ARRAY[$migration$-- One authoritative lexical evaluator. No historical data rewrite or new role privileges.
begin;
create schema content_policy_private;
revoke all on schema content_policy_private from public,anon,authenticated;

create function content_policy_private.normalized(p_text text) returns text
language sql immutable set search_path='' as $$
 select btrim(regexp_replace(translate(lower(normalize(p_text,NFKC)),chr(8203)||chr(8204)||chr(8205)||chr(65279)||chr(173),''),'[[:space:]]+',' ','g'));
$$;

create function content_policy_private.literal_hit(p_text text,p_term text) returns boolean
language sql immutable set search_path='' as $$
 select p_text ~ ('(^|[^[:alnum:]_])'||regexp_replace(content_policy_private.normalized(p_term),'([\\.^$|?*+(){}\[\]])','\\\1','g')||'($|[^[:alnum:]_])');
$$;

create function content_policy_private.evaluate(p_fields jsonb,p_rules jsonb default null,p_context text default 'content') returns jsonb
language plpgsql immutable set search_path='' as $$
declare
 v_field text;v_value jsonb;v_text text;v_rule record;v_term text;v_index int;v_all text:='';v_size int:=0;
 v_findings jsonb:='[]';v_severity text;v_default jsonb:='{"schemaVersion":1,"bannedTerms":[],"requiredTerms":[],"warnAbsoluteClaims":true,"warnPersonalData":true}';
begin
 if p_context is null or p_context not in ('content','prose','feedback') or p_fields is null or jsonb_typeof(p_fields)<>'object'
 or (select count(*) from jsonb_object_keys(p_fields))>128 or octet_length(p_fields::text)>262144 then
  raise exception using message='VALIDATION_ERROR',errcode='P0001';end if;
 p_rules:=coalesce(p_rules,v_default);
 if not employee_private.valid_brand_rules(p_rules) then raise exception using message='VALIDATION_ERROR',errcode='P0001';end if;
 for v_field,v_value in select * from jsonb_each(p_fields) loop
  if length(v_field)>160 or v_field !~ '^[[:alnum:]_.\[\]-]+$' or jsonb_typeof(v_value)<>'string' or length(v_value#>>'{}')>8000 then
   raise exception using message='VALIDATION_ERROR',errcode='P0001';end if;
  v_text:=content_policy_private.normalized(v_value#>>'{}');v_size:=v_size+length(v_text);v_all:=v_all||' '||v_text;
  if v_size>64000 then raise exception using message='VALIDATION_ERROR',errcode='P0001';end if;
  v_severity:=case when p_context='feedback' then 'warn' else 'block' end;
  -- Fixed bounded expressions, not tenant-provided regex. Repeats 1..3; separators . _ - or whitespace.
  for v_rule in select * from (values
    ('PLATFORM_ABUSE_001','(^|[^[:alnum:]_])đ{1,3}[ ._-]*ồ{1,3}[ ._-]+n{1,3}[ ._-]*g{1,3}[ ._-]*u{1,3}($|[^[:alnum:]_])'),
    ('PLATFORM_ABUSE_002','(^|[^[:alnum:]_])đ{1,3}[ ._-]*ồ{1,3}[ ._-]+k{1,3}[ ._-]*h{1,3}[ ._-]*ố{1,3}[ ._-]*n{1,3}($|[^[:alnum:]_])'),
    ('PLATFORM_ABUSE_003','(^|[^[:alnum:]_])f{1,3}[ ._-]*u{1,3}[ ._-]*c{1,3}[ ._-]*k{1,3}[ ._-]+y{1,3}[ ._-]*o{1,3}[ ._-]*u{1,3}($|[^[:alnum:]_])')
  ) rules(id,pattern) loop
   if v_text ~ v_rule.pattern then v_findings:=v_findings||jsonb_build_array(jsonb_build_object('field',v_field,'ruleId',v_rule.id,'code','PLATFORM_ABUSE','severity',v_severity));end if;
  end loop;
  if p_context='content' then
   v_index:=0;
   for v_term in select jsonb_array_elements_text(p_rules->'bannedTerms') loop
    if content_policy_private.literal_hit(v_text,v_term) then v_findings:=v_findings||jsonb_build_array(jsonb_build_object('field',v_field,'ruleId','BRAND_BANNED_'||v_index,'code','BANNED_TERM','termIndex',v_index,'severity','block'));end if;
    v_index:=v_index+1;
   end loop;
   if (p_rules->>'warnAbsoluteClaims')::boolean and v_text ~ '(guaranteed results|100% guaranteed|risk[- ]free|zero risk|cam kết 100%|bảo đảm 100%|an toàn tuyệt đối|không rủi ro|chữa khỏi hoàn toàn)' then
    v_findings:=v_findings||jsonb_build_array(jsonb_build_object('field',v_field,'ruleId','ABSOLUTE_CLAIM','code','ABSOLUTE_CLAIM','severity','warn'));end if;
   if (p_rules->>'warnPersonalData')::boolean and (v_text ~ '[[:alnum:]._%+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,}' or v_text ~ '(^|[^[:alnum:]_])(\+84|0)([ .()-]*[0-9]){9,10}($|[^0-9])') then
    v_findings:=v_findings||jsonb_build_array(jsonb_build_object('field',v_field,'ruleId','PERSONAL_DATA_PATTERN','code','PERSONAL_DATA','severity','warn'));end if;
  end if;
 end loop;
 if p_context='content' then
  v_index:=0;
  for v_term in select jsonb_array_elements_text(p_rules->'requiredTerms') loop
   if not content_policy_private.literal_hit(v_all,v_term) then v_findings:=v_findings||jsonb_build_array(jsonb_build_object('field','content','ruleId','BRAND_REQUIRED_'||v_index,'code','MISSING_REQUIRED_TERM','termIndex',v_index,'severity','warn'));end if;
   v_index:=v_index+1;
  end loop;
 end if;
 return jsonb_build_object('decision',case when exists(select 1 from jsonb_array_elements(v_findings) f where f->>'severity'='block') then 'block' when jsonb_array_length(v_findings)>0 then 'warn' else 'allow' end,'findings',v_findings,'policyVersion','1.0.0');
end $$;

-- Flatten text leaves only. IDs, URLs, provider/channel metadata are not moderation subjects.
create function content_policy_private.text_fields(p_value jsonb,p_prefix text default '') returns jsonb
language sql immutable set search_path='' as $$
 with recursive leaves(path,value,depth) as (
  select p_prefix,p_value,0
  union all
  select case when l.path='' then e.key else l.path||'.'||e.key end,e.value,l.depth+1
  from leaves l cross join lateral (
   select key,value from jsonb_each(case when jsonb_typeof(l.value)='object' then l.value else '{}' end)
   union all select (ordinality-1)::text,value from jsonb_array_elements(case when jsonb_typeof(l.value)='array' then l.value else '[]' end) with ordinality
  ) e
  where l.depth<12 and e.key !~* '(url|uri|email|(^|_)id$|Id$|^channel$|^source$|^provider$|^currency$|^model$)'
 ) select coalesce(jsonb_object_agg(path,value),'{}') from leaves where jsonb_typeof(value)='string';
$$;

create function content_policy_private.rules(p_workspace uuid) returns jsonb
language plpgsql volatile security definer set search_path='' as $$declare v jsonb;begin
 select brand_safety_rules into v from public.business_profiles where workspace_id=p_workspace for share;
 return v;
end $$;

create function content_policy_private.assert_allowed(p_fields jsonb,p_rules jsonb,p_context text) returns void
language plpgsql immutable set search_path='' as $$declare v jsonb;v_errors jsonb;v_ids jsonb;begin
 v:=content_policy_private.evaluate(p_fields,p_rules,p_context);
 if v->>'decision'='block' then
  select jsonb_object_agg(field,ids) into v_errors from (select f->>'field' field,jsonb_agg(distinct f->>'ruleId') ids from jsonb_array_elements(v->'findings') f where f->>'severity'='block' group by f->>'field') x;
  select jsonb_agg(distinct f->>'ruleId') into v_ids from jsonb_array_elements(v->'findings') f where f->>'severity'='block';
  raise exception using message='CONTENT_POLICY_BLOCKED',errcode='P0001',detail=jsonb_build_object('fieldErrors',v_errors,'ruleIds',v_ids,'severity','block','policyVersion',v->>'policyVersion')::text;
 end if;
end $$;

create function public.assess_content_policy(p_workspace_id uuid,p_fields jsonb,p_context text default 'content') returns jsonb
language plpgsql volatile security definer set search_path='' as $$declare v_rules jsonb;begin
 if p_workspace_id is null then perform platform_private.actor();
 else perform workflow_private.actor_role(p_workspace_id);perform platform_private.require_active(p_workspace_id);v_rules:=content_policy_private.rules(p_workspace_id);end if;
 return content_policy_private.evaluate(p_fields,v_rules,p_context);
end $$;
revoke all on function public.assess_content_policy(uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.assess_content_policy(uuid,jsonb,text) to authenticated;

create function content_policy_private.guard_write() returns trigger
language plpgsql security definer set search_path='' as $$
declare v_new jsonb:=to_jsonb(new);v_old jsonb:='{}';v_fields jsonb:='{}';v_key text;v_workspace uuid;v_rules jsonb;v_context text:=tg_argv[0];v_promote boolean:=false;
begin
 if tg_op='UPDATE' then v_old:=to_jsonb(old);end if;
 v_workspace:=nullif(v_new->>'workspace_id','')::uuid;
 if tg_table_name='workspaces' then v_workspace:=(v_new->>'id')::uuid;end if;
 -- Check identity/scope before consulting private tenant rules. Normal RLS/RPC checks still apply.
 if auth.uid() is not null and current_setting('role',true) not in ('none','postgres') then
  -- This schema is inaccessible directly. The existing platform RPC authorizes callers;
  -- workspace bootstrap also legitimately creates its registry row inside a private trigger.
  if tg_table_schema='platform_private' then null;
  elsif tg_table_name='profiles' then
   if (v_new->>'id')::uuid<>auth.uid() then raise exception using message='PERMISSION_DENIED',errcode='P0001';end if;
  elsif tg_table_name='workspaces' and (v_new->>'owner_id')::uuid=auth.uid() then null;
  elsif tg_table_name='workspaces' and exists(select 1 from auth.users where id=auth.uid() and coalesce(raw_app_meta_data->>'platform_role',raw_app_meta_data->>'role')='system_admin') then perform platform_private.actor();
  elsif tg_table_name='workspace_join_requests' and (v_new->>'applicant_id')::uuid=auth.uid() then perform membership_private.actor();
  else
   perform workflow_private.actor_role(v_workspace);
   if v_new->>'team_id' is not null then perform workflow_private.require_team(v_workspace,(v_new->>'team_id')::uuid);end if;
  end if;
 end if;
 if tg_table_name in ('approvals','ad_contents') and tg_op='UPDATE' then
  v_promote:=v_new->>'status' in ('pending','approved','escalated') and v_new->>'status' is distinct from v_old->>'status';
 end if;
 for v_key in select unnest(tg_argv[1:tg_nargs-1]) loop
  if (tg_op='INSERT' or v_promote or v_new->v_key is distinct from v_old->v_key) and v_new->v_key is not null and v_new->v_key<>'null'::jsonb then
   if tg_table_name='competitor_insights' and v_key='summary' then
    begin v_fields:=v_fields||content_policy_private.text_fields((v_new->>v_key)::jsonb,'research');
    exception when invalid_text_representation then v_fields:=v_fields||jsonb_build_object(v_key,v_new->v_key);end;
   else v_fields:=v_fields||content_policy_private.text_fields(v_new->v_key,v_key);end if;
  end if;
 end loop;
 -- Nothing new to validate: status-only updates must not freeze legacy records or rejection.
 if v_fields='{}'::jsonb then return new;end if;
 if v_context='content' then v_rules:=content_policy_private.rules(v_workspace);end if;
 perform content_policy_private.assert_allowed(v_fields,v_rules,v_context);
 return new;
end $$;

create trigger zz_content_policy before insert or update on public.approvals for each row execute function content_policy_private.guard_write('content','title','payload');
create trigger zz_content_policy before insert or update on public.ad_contents for each row execute function content_policy_private.guard_write('content','headline','description','cta','image_prompt');
create trigger zz_content_policy before insert or update on public.strategies for each row execute function content_policy_private.guard_write('content','objective','key_message','target_segment','ai_reasoning','generation');
create trigger zz_content_policy before insert or update on public.campaigns for each row execute function content_policy_private.guard_write('prose','name');
create trigger zz_content_policy before insert or update on public.workspace_tasks for each row execute function content_policy_private.guard_write('prose','title','description');
create trigger zz_content_policy before insert or update on public.workspace_teams for each row execute function content_policy_private.guard_write('prose','name');
create trigger zz_content_policy before insert or update on public.workspace_recruitment_settings for each row execute function content_policy_private.guard_write('prose','public_description');
create trigger zz_content_policy before insert or update on public.workspace_join_requests for each row execute function content_policy_private.guard_write('prose','message');
create trigger zz_content_policy before insert or update on public.business_profiles for each row execute function content_policy_private.guard_write('prose','industry','target_customer','primary_goal','product_service');
create trigger zz_content_policy before insert or update on public.workspaces for each row execute function content_policy_private.guard_write('prose','name');
create trigger zz_content_policy before insert or update on public.profiles for each row execute function content_policy_private.guard_write('prose','full_name');
create trigger zz_content_policy before insert or update on public.competitor_insights for each row execute function content_policy_private.guard_write('prose','keyword','summary');
create trigger zz_content_policy before insert or update on platform_private.companies for each row execute function content_policy_private.guard_write('prose','legal_entity','notes');
revoke all on all functions in schema content_policy_private from public,anon,authenticated;
-- The existing profile endpoint used two HTTP writes. Keep both in one transaction.
create function public.save_business_profile(p_workspace_id uuid,p_name text,p_profile jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' as $$declare v_profile public.business_profiles;begin
 perform membership_private.require_manager(p_workspace_id);perform platform_private.require_active(p_workspace_id);
 if p_name is null or length(btrim(p_name)) not between 1 and 120 or p_profile is null or jsonb_typeof(p_profile)<>'object'
 or not(p_profile ?& array['industry','company_size','target_customer','product_service','primary_goal','preferred_channels','monthly_budget','currency'])
 or exists(select 1 from jsonb_object_keys(p_profile) k where k<>all(array['industry','company_size','target_customer','product_service','primary_goal','preferred_channels','monthly_budget','currency']))
 or jsonb_typeof(p_profile->'industry')<>'string' or length(btrim(p_profile->>'industry')) not between 1 and 120
 or jsonb_typeof(p_profile->'target_customer')<>'string' or length(btrim(p_profile->>'target_customer')) not between 1 and 500
 or jsonb_typeof(p_profile->'company_size')<>'string' or p_profile->>'company_size' not in ('micro','sme','enterprise')
 or jsonb_typeof(p_profile->'currency')<>'string' or p_profile->>'currency' not in ('VND','USD')
 or jsonb_typeof(p_profile->'product_service')<>'string' or length(p_profile->>'product_service')>500
 or jsonb_typeof(p_profile->'primary_goal')<>'string' or length(p_profile->>'primary_goal')>300
 or jsonb_typeof(p_profile->'monthly_budget')<>'number' or (p_profile->>'monthly_budget')::numeric not between 0 and 1000000000
 or jsonb_typeof(p_profile->'preferred_channels')<>'array' then raise exception using message='VALIDATION_ERROR',errcode='P0001';end if;
 if jsonb_array_length(p_profile->'preferred_channels')>3 or exists(select 1 from jsonb_array_elements_text(p_profile->'preferred_channels') c where c<>all(array['Meta','Google Ads','TikTok'])) then raise exception using message='VALIDATION_ERROR',errcode='P0001';end if;
 update public.workspaces set name=btrim(p_name) where id=p_workspace_id;
 insert into public.business_profiles(workspace_id,industry,company_size,target_customer,product_service,primary_goal,preferred_channels,monthly_budget,currency)
 values(p_workspace_id,p_profile->>'industry',p_profile->>'company_size',p_profile->>'target_customer',p_profile->>'product_service',p_profile->>'primary_goal',p_profile->'preferred_channels',(p_profile->>'monthly_budget')::numeric,p_profile->>'currency')
 on conflict(workspace_id) do update set industry=excluded.industry,company_size=excluded.company_size,target_customer=excluded.target_customer,product_service=excluded.product_service,primary_goal=excluded.primary_goal,preferred_channels=excluded.preferred_channels,monthly_budget=excluded.monthly_budget,currency=excluded.currency returning * into v_profile;
 return jsonb_build_object('ok',true,'profile',to_jsonb(v_profile));
exception when invalid_text_representation or numeric_value_out_of_range then raise exception using message='VALIDATION_ERROR',errcode='P0001';
end $$;
revoke all on function public.save_business_profile(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.save_business_profile(uuid,text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
$migration$]::text[]);
COMMIT;
SELECT to_regnamespace('content_policy_private') IS NOT NULL AS policy_schema_exists,
  (SELECT count(*) FROM pg_trigger WHERE tgname='zz_content_policy' AND NOT tgisinternal) AS policy_triggers,
  (SELECT count(*) FROM supabase_migrations.schema_migrations WHERE version='20261202060000') AS history_count;
