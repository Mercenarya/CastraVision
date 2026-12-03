begin;
-- Keep legacy business validation, but raw file import is now a server-only operation.
alter function public.leader_workflow(uuid,text,jsonb) set schema media_private;
revoke all on function media_private.leader_workflow(uuid,text,jsonb) from public,anon,authenticated,service_role;
create function public.leader_workflow(p_workspace_id uuid,p_command text,p_data jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if p_command='import' then raise exception 'MEDIA_USE_IMPORT_API';end if;
 return media_private.leader_workflow(p_workspace_id,p_command,p_data);
end $$;
revoke all on function public.leader_workflow(uuid,text,jsonb) from public,anon;
grant execute on function public.leader_workflow(uuid,text,jsonb) to authenticated;

create function public.media_commit_import(p_workspace_id uuid,p_actor_id uuid,p_asset_id uuid,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a jsonb; v_result jsonb; v_claims text:=current_setting('request.jwt.claims',true);
begin
 -- Only Django's server bridge can execute. It verifies the JWT before supplying actor identity.
 perform set_config('request.jwt.claims',jsonb_build_object('sub',p_actor_id,'role','authenticated')::text,true);
 a:=public.media_asset_command(p_workspace_id,'authorize_use',jsonb_build_object('id',p_asset_id,'purpose','campaign_import','campaignId',p_data->>'campaignId'));
 v_result:=media_private.leader_workflow(p_workspace_id,'import',p_data);
 perform set_config('request.jwt.claims',coalesce(v_claims,''),true);
 return v_result;
end $$;
revoke all on function public.media_commit_import(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.media_commit_import(uuid,uuid,uuid,jsonb) to service_role;
create function public.media_commit_sandbox_import(p_workspace_id uuid,p_actor_id uuid,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_result jsonb; v_claims text:=current_setting('request.jwt.claims',true);
begin
 perform set_config('request.jwt.claims',jsonb_build_object('sub',p_actor_id,'role','authenticated')::text,true);
 if workflow_private.actor_role(p_workspace_id) not in ('admin','manager') then raise exception 'PERMISSION_DENIED';end if;
 if p_data->>'filename'<>'sandbox_campaigns_2026-10.json' then raise exception 'VALIDATION_ERROR';end if;
 v_result:=media_private.leader_workflow(p_workspace_id,'import',p_data);
 perform set_config('request.jwt.claims',coalesce(v_claims,''),true);
 return v_result;
end $$;
revoke all on function public.media_commit_sandbox_import(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.media_commit_sandbox_import(uuid,uuid,jsonb) to service_role;

create function media_private.has_external_media(p_value jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare k text; v jsonb;
begin
 if jsonb_typeof(p_value)='object' then
  for k,v in select * from jsonb_each(p_value) loop
   if k in ('image_url','video_url','imageUrl','videoUrl','mediaUrl','embed_html','avatar_url','avatarUrl','creative_url') and v not in ('null','""') then return true;end if;
   if media_private.has_external_media(v) then return true;end if;
  end loop;
 elsif jsonb_typeof(p_value)='array' then
  for v in select * from jsonb_array_elements(p_value) loop if media_private.has_external_media(v) then return true;end if;end loop;
 end if;
 return false;
end $$;
revoke all on function media_private.has_external_media(jsonb) from public,anon,authenticated;
create function media_private.guard_proposal_assets() returns trigger language plpgsql security definer set search_path='' as $$
declare v_id jsonb; a jsonb;
begin
 if jsonb_typeof(coalesce(new.payload->'mediaAssetIds','[]'))<>'array' or jsonb_array_length(coalesce(new.payload->'mediaAssetIds','[]'))>5 then raise exception 'VALIDATION_ERROR';end if;
 for v_id in select * from jsonb_array_elements(coalesce(new.payload->'mediaAssetIds','[]')) loop
  a:=public.media_asset_command(new.workspace_id,'authorize_use',jsonb_build_object('id',v_id#>>'{}','purpose','creative','campaignId',new.campaign_id));
 end loop;
 if media_private.has_external_media(new.payload) then raise exception 'MEDIA_NOT_ALLOWED';end if;
 return new;
end $$;
revoke all on function media_private.guard_proposal_assets() from public,anon,authenticated;
create trigger zz_media_asset_links before insert or update of payload,status on public.approvals for each row execute function media_private.guard_proposal_assets();

create function media_private.guard_avatar_url() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if coalesce(new.avatar_url,'')<>'' then
  if tg_op='INSERT' then
   if not exists(select from public.profiles p where p.id=new.id and p.avatar_url=new.avatar_url) then raise exception 'MEDIA_NOT_ALLOWED';end if;
  elsif new.avatar_url is distinct from old.avatar_url then raise exception 'MEDIA_NOT_ALLOWED';end if;
 end if;
 return new;
end $$;
revoke all on function media_private.guard_avatar_url() from public,anon,authenticated;
create trigger zz_media_avatar_url before insert or update of avatar_url on public.profiles for each row execute function media_private.guard_avatar_url();
commit;
