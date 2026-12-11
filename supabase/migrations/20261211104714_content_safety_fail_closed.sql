begin;

-- Preserve the existing marketing rules; extend the platform floor for all contexts.
alter function content_policy_private.evaluate(jsonb,jsonb,text) rename to evaluate_v1;
revoke all on function content_policy_private.evaluate_v1(jsonb,jsonb,text) from public,anon,authenticated;
create function content_policy_private.evaluate(p_fields jsonb,p_rules jsonb default null,p_context text default 'content') returns jsonb
language plpgsql immutable set search_path='' as $$
declare v_result jsonb; v_field text; v_value jsonb; v_text text; v_rule record; v_findings jsonb;
begin
 v_result:=content_policy_private.evaluate_v1(p_fields,p_rules,p_context);
 -- Feedback is also subject to the platform floor; quoting abuse no longer exempts it.
 select coalesce(jsonb_agg(case when f->>'code'='PLATFORM_ABUSE' then f||'{"severity":"block"}'::jsonb else f end),'[]'::jsonb)
 into v_findings from jsonb_array_elements(v_result->'findings') f;
 for v_field,v_value in select * from jsonb_each(p_fields) loop
  v_text:=translate(content_policy_private.normalized(v_value#>>'{}'),
   'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ',
   'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd');
  for v_rule in select * from (values
   ('PLATFORM_ABUSE_004','(^|[^[:alnum:]_])(d[ ._-]*m[ ._-]*m|d[ ._-]*c[ ._-]*m|v[ ._-]*c[ ._-]*l|v[ ._-]*l|c[ ._-]*c)($|[^[:alnum:]_])'),
   ('PLATFORM_ABUSE_005','(^|[^[:alnum:]_])(dit[ ._-]+me|du[ ._-]+ma|du[ ._-]+me|con[ ._-]+cac|cai[ ._-]+lon|con[ ._-]+lon|bu[ ._-]+cac|vai[ ._-]+lon)($|[^[:alnum:]_])')
  ) rules(id,pattern) loop
   if v_text ~ v_rule.pattern then
    v_findings:=v_findings||jsonb_build_array(jsonb_build_object('field',v_field,'ruleId',v_rule.id,'code','PLATFORM_ABUSE','severity','block'));
   end if;
  end loop;
 end loop;
 -- Accent-sensitive short terms prevent false matches on "các", "ngủ", etc.
 for v_field,v_value in select * from jsonb_each(p_fields) loop
  v_text:=content_policy_private.normalized(v_value#>>'{}');
  if v_text ~ '(^|[^[:alnum:]_])(ngu|cặc|lồn|địt|đụ|fuck|fucking|shit|bitch|asshole)($|[^[:alnum:]_])' then
   v_findings:=v_findings||jsonb_build_array(jsonb_build_object('field',v_field,'ruleId','PLATFORM_ABUSE_006','code','PLATFORM_ABUSE','severity','block'));
  end if;
 end loop;
 return jsonb_build_object('decision',case when exists(select 1 from jsonb_array_elements(v_findings) f where f->>'severity'='block') then 'block' when jsonb_array_length(v_findings)>0 then 'warn' else 'allow' end,'findings',v_findings,'policyVersion','1.1.0');
end $$;
revoke all on function content_policy_private.evaluate(jsonb,jsonb,text) from public,anon,authenticated;

-- Decision notes were not covered by the content payload trigger.
drop trigger if exists zz_content_feedback on public.approvals;
create trigger zz_content_feedback before insert or update on public.approvals
for each row execute function content_policy_private.guard_write('feedback','reject_reason');
drop trigger if exists zz_content_feedback on public.proposal_revisions;
create trigger zz_content_feedback before insert or update on public.proposal_revisions
for each row execute function content_policy_private.guard_write('feedback','note');

-- An old successful scan cannot authorize files after this stricter rollout.
create or replace function media_private.policy_revision(p_ws uuid) returns text
language sql stable security definer set search_path='' as $$
 select md5('media-v2-text-v1.1.0-strict-chest:'||coalesce((select brand_safety_rules::text from public.business_profiles where workspace_id=p_ws),'default'));
$$;

create or replace function public.media_worker_readiness() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('policyVersion',content_policy_private.evaluate('{"body":"Readiness probe"}',null,'prose')->>'policyVersion','visualPolicy','strict-chest-v2');
$$;
revoke all on function public.media_worker_readiness() from public,anon,authenticated,service_role;
grant execute on function public.media_worker_readiness() to media_worker;

-- Inline previews previously bypassed the asset-ID authorization path.
create or replace function media_private.has_external_media(p_value jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare k text; v jsonb;
begin
 if jsonb_typeof(p_value)='object' then
  for k,v in select * from jsonb_each(p_value) loop
   if lower(k) in ('previewdataurl','imageurl','image_url','videourl','video_url','mediaurl','media_url','embed_html','creative_url','avatar_url','avatarurl') and v not in ('null'::jsonb,'""'::jsonb) then return true;end if;
   if media_private.has_external_media(v) then return true;end if;
  end loop;
 elsif jsonb_typeof(p_value)='array' then
  for v in select * from jsonb_array_elements(p_value) loop
   if media_private.has_external_media(v) then return true;end if;
  end loop;
 end if;
 return false;
end $$;

create or replace function media_private.guard_proposal_assets() returns trigger
language plpgsql security definer set search_path='' as $$
declare v_id jsonb; v_asset jsonb; a jsonb; v_ids jsonb:=coalesce(new.payload->'mediaAssetIds','[]');
begin
 if jsonb_typeof(v_ids)<>'array' or jsonb_array_length(v_ids)>5 then raise exception 'VALIDATION_ERROR';end if;
 for v_id in select * from jsonb_array_elements(v_ids) loop
  a:=public.media_asset_command(new.workspace_id,'authorize_use',jsonb_build_object('id',v_id#>>'{}','purpose','creative','campaignId',new.campaign_id));
 end loop;
 if new.payload ? 'mediaAssets' then
  if jsonb_typeof(new.payload->'mediaAssets')<>'array' or jsonb_array_length(new.payload->'mediaAssets')>5 then raise exception 'VALIDATION_ERROR';end if;
  for v_asset in select * from jsonb_array_elements(new.payload->'mediaAssets') loop
   if coalesce(v_asset->>'url','')<>'' then raise exception 'MEDIA_NOT_ALLOWED';end if;
   if not(v_ids @> jsonb_build_array(v_asset->'id')) or coalesce((v_asset->>'local_validation_only')::boolean,false) then raise exception 'MEDIA_NOT_ALLOWED';end if;
  end loop;
 end if;
 if media_private.has_external_media(new.payload) then raise exception 'MEDIA_NOT_ALLOWED';end if;
 return new;
end $$;
notify pgrst,'reload schema';
commit;
