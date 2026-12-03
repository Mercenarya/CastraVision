-- Private quarantine. No tenant file is released by a client-supplied verdict.
begin;
create schema media_private;
revoke all on schema media_private from public,anon,authenticated;
do $$ begin if not exists(select from pg_roles where rolname='media_worker') then create role media_worker nologin noinherit; end if; end $$;
grant media_worker to postgres;
create table public.media_assets (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id),
 team_id uuid not null, campaign_id uuid, uploader_id uuid not null references auth.users(id),
 purpose text not null check(purpose in ('creative','campaign_import','avatar')),
 filename text not null check(length(filename) between 1 and 255), object_key text unique not null,
 version integer not null default 1 check(version=1), declared_mime text not null default '', detected_mime text,
 size_bytes bigint not null check(size_bytes between 1 and 20000000), sha256 text check(sha256 ~ '^[a-f0-9]{64}$'),
 state text not null default 'uploading' check(state in ('uploading','queued','scanning','allowed','blocked','review_required','error','cancelled')),
 policy_revision text, result_code text, coverage jsonb not null default '{}', engines jsonb not null default '{}',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(team_id,workspace_id) references public.workspace_teams(id,workspace_id),
 foreign key(campaign_id,workspace_id) references public.campaigns(id,workspace_id)
);
create index media_assets_scope on public.media_assets(workspace_id,team_id,created_at desc);
create index media_assets_pending on public.media_assets(workspace_id,uploader_id,state) where state in ('uploading','queued','scanning');
create table public.media_scan_jobs (
 id uuid primary key default gen_random_uuid(), asset_id uuid unique not null references public.media_assets(id),
 attempts integer not null default 0 check(attempts between 0 and 3), lease_token uuid, lease_until timestamptz,
 worker_id text, next_attempt timestamptz not null default now(), finished_at timestamptz, error_code text
);
create table public.media_scan_findings (
 id bigint generated always as identity primary key, asset_id uuid not null references public.media_assets(id),
 rule_id text not null, severity text not null check(severity in ('block','review','warn')), provider text not null,
 confidence numeric check(confidence between 0 and 1), page integer, frame integer, time_seconds numeric,
 created_at timestamptz not null default now()
);
create index media_findings_asset on public.media_scan_findings(asset_id);
create table media_private.events (
 id bigint generated always as identity primary key,asset_id uuid not null references public.media_assets(id),
 actor_id uuid,worker_id text,state text not null,created_at timestamptz not null default now()
);
alter table public.media_assets enable row level security;
alter table public.media_scan_jobs enable row level security;
alter table public.media_scan_findings enable row level security;
alter table media_private.events enable row level security;
create policy media_job_no_client_access on public.media_scan_jobs for all to authenticated using(false) with check(false);
create policy media_findings_no_direct_access on public.media_scan_findings for all to authenticated using(false) with check(false);
revoke all on public.media_assets,public.media_scan_jobs,public.media_scan_findings from public,anon,authenticated,service_role,media_worker;
revoke all on media_private.events from public,anon,authenticated,service_role,media_worker;

create function media_private.policy_revision(p_ws uuid) returns text language sql stable security definer set search_path='' as $$
 select md5('media-v1-text-v1:'||coalesce((select brand_safety_rules::text from public.business_profiles where workspace_id=p_ws),'default'));
$$;
create function media_private.can_access(p_ws uuid,p_team uuid,p_owner uuid,p_purpose text) returns boolean
language sql stable security definer set search_path='' as $$
 select workflow_private.can_team(p_ws,p_team) and
 (p_owner=auth.uid() or (p_purpose<>'avatar' and exists(select 1 from public.workspace_members where workspace_id=p_ws and user_id=auth.uid() and role in ('admin','manager'))));
$$;
create policy media_asset_read on public.media_assets for select to authenticated using(media_private.can_access(workspace_id,team_id,uploader_id,purpose));
grant select on public.media_assets to authenticated;
grant usage on schema media_private to authenticated;
grant execute on function media_private.can_access(uuid,uuid,uuid,text) to authenticated;
revoke all on function media_private.policy_revision(uuid) from public,anon,authenticated;
revoke all on function media_private.can_access(uuid,uuid,uuid,text) from public,anon;

create function public.media_asset_command(p_workspace_id uuid,p_command text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare a public.media_assets; v_team uuid; v_campaign uuid; v_id uuid; v_role text; v_rows jsonb; v_size bigint; v_ext text;
begin
 v_role:=workflow_private.actor_role(p_workspace_id);
 if p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>8192 then raise exception 'VALIDATION_ERROR'; end if;
 if p_command='begin' then
  if exists(select from jsonb_object_keys(p_data) k where k not in ('teamId','campaignId','purpose','filename','size','mime')) then raise exception 'VALIDATION_ERROR';end if;
  v_team:=(p_data->>'teamId')::uuid; v_campaign:=nullif(p_data->>'campaignId','')::uuid;
  perform workflow_private.require_team(p_workspace_id,v_team);
  if v_campaign is not null and not exists(select from public.campaigns where id=v_campaign and workspace_id=p_workspace_id and team_id=v_team) then raise exception 'PERMISSION_DENIED';end if;
  if p_data->>'purpose'='campaign_import' and (v_role='member' or v_campaign is null) then raise exception 'PERMISSION_DENIED';end if;
  if p_data->>'purpose' not in ('creative','campaign_import','avatar') then raise exception 'VALIDATION_ERROR';end if;
  v_ext:=lower(regexp_replace(p_data->>'filename','^.*\.',''));
  v_size:=(p_data->>'size')::bigint;
  if v_ext not in ('csv','xlsx','pdf','jpg','jpeg','png','mp4') or v_size<=0 or v_size>(case when v_ext='mp4' then 20000000 when v_ext in ('csv','xlsx') then 5000000 else 10000000 end) then raise exception 'MEDIA_LIMIT';end if;
  if p_data->>'purpose'='avatar' and v_ext not in ('jpg','jpeg','png') then raise exception 'VALIDATION_ERROR';end if;
  if p_data->>'purpose'='creative' and v_ext not in ('jpg','jpeg','png','pdf','mp4') then raise exception 'VALIDATION_ERROR';end if;
  if p_data->>'purpose'='campaign_import' and v_ext not in ('csv','xlsx') then raise exception 'VALIDATION_ERROR';end if;
  perform pg_advisory_xact_lock(hashtextextended('media-user:'||auth.uid()::text,0));
  perform pg_advisory_xact_lock(hashtextextended('media:'||p_workspace_id::text,0));
  with stale as (
   update public.media_assets set state='cancelled',result_code='UPLOAD_EXPIRED',updated_at=now()
   where workspace_id=p_workspace_id and state='uploading' and created_at<now()-interval '1 hour' returning id
  ) insert into media_private.events(asset_id,worker_id,state) select id,'admission-reconciler','cancelled' from stale;
  if (select count(*) from public.media_assets where workspace_id=p_workspace_id and state in ('uploading','queued','scanning'))>=50
    or (select count(*) from public.media_assets where uploader_id=auth.uid() and state in ('uploading','queued','scanning') and not(state='uploading' and created_at<now()-interval '1 hour'))>=5 then raise exception 'MEDIA_QUEUE_LIMIT';end if;
  v_id:=gen_random_uuid();
  insert into public.media_assets(id,workspace_id,team_id,campaign_id,uploader_id,purpose,filename,object_key,size_bytes,declared_mime)
  values(v_id,p_workspace_id,v_team,v_campaign,auth.uid(),p_data->>'purpose',p_data->>'filename',v_id::text||'/1',v_size,left(coalesce(p_data->>'mime',''),120)) returning * into a;
  insert into media_private.events(asset_id,actor_id,state) values(a.id,auth.uid(),a.state);
 elsif p_command='list' then
  select coalesce(jsonb_agg(to_jsonb(t)-'object_key'),'[]') into v_rows from
   (select * from public.media_assets m where m.workspace_id=p_workspace_id
    and media_private.can_access(m.workspace_id,m.team_id,m.uploader_id,m.purpose)
    and (nullif(p_data->>'campaignId','') is null or m.campaign_id=(p_data->>'campaignId')::uuid)
    order by created_at desc limit 50) t;
  return jsonb_build_object('items',v_rows);
 else
  select * into a from public.media_assets where id=(p_data->>'id')::uuid and workspace_id=p_workspace_id for update;
  if a.id is null or not media_private.can_access(a.workspace_id,a.team_id,a.uploader_id,a.purpose) then raise exception 'PERMISSION_DENIED';end if;
  if p_command='finalize' then
   if a.uploader_id<>auth.uid() then raise exception 'PERMISSION_DENIED';end if;
   if a.state<>'uploading' then raise exception 'MEDIA_STATE_CONFLICT';end if;
   if (p_data->>'size')::bigint<>a.size_bytes or coalesce(p_data->>'sha256','')!~'^[a-f0-9]{64}$' then raise exception 'MEDIA_HASH_MISMATCH';end if;
   update public.media_assets set sha256=p_data->>'sha256',state='queued',updated_at=now() where id=a.id returning * into a;
   insert into public.media_scan_jobs(asset_id) values(a.id);
   insert into media_private.events(asset_id,actor_id,state) values(a.id,auth.uid(),'queued');
  elsif p_command='cancel' then
   if a.uploader_id<>auth.uid() or a.state not in ('uploading','queued') then raise exception 'PERMISSION_DENIED';end if;
   update public.media_assets set state='cancelled',updated_at=now() where id=a.id returning * into a;
   insert into media_private.events(asset_id,actor_id,state) values(a.id,auth.uid(),'cancelled');
  elsif p_command='authorize_use' then
   if a.state<>'allowed' or a.policy_revision is distinct from media_private.policy_revision(a.workspace_id) then raise exception 'MEDIA_NOT_ALLOWED';end if;
   if p_data ? 'purpose' and a.purpose<>p_data->>'purpose' then raise exception 'MEDIA_NOT_ALLOWED';end if;
   if p_data ? 'campaignId' and a.campaign_id is distinct from (p_data->>'campaignId')::uuid then raise exception 'MEDIA_NOT_ALLOWED';end if;
   return to_jsonb(a);
  elsif p_command<>'detail' then raise exception 'VALIDATION_ERROR';end if;
 end if;
 return (to_jsonb(a)-'object_key')||jsonb_build_object('findings',coalesce((select jsonb_agg(to_jsonb(f)-'asset_id') from public.media_scan_findings f where f.asset_id=a.id),'[]'));
end $$;
revoke all on function public.media_asset_command(uuid,text,jsonb) from public,anon;
grant execute on function public.media_asset_command(uuid,text,jsonb) to authenticated;

create function public.media_claim_job(p_worker_id text) returns jsonb language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare j public.media_scan_jobs; a public.media_assets;
begin
 if length(p_worker_id) not between 1 and 80 then raise exception 'VALIDATION_ERROR';end if;
 update public.media_assets a set state='error',result_code='ATTEMPTS_EXHAUSTED' from public.media_scan_jobs j
 where j.asset_id=a.id and a.state='scanning' and j.lease_until<now() and j.attempts>=3;
 select x.* into j from public.media_scan_jobs x join public.media_assets m on m.id=x.asset_id
 where x.finished_at is null and x.attempts<3 and x.next_attempt<=now()
 and (m.state='queued' or (m.state='scanning' and x.lease_until<now()))
 order by x.next_attempt for update of x skip locked limit 1;
 if j.id is null then return null;end if;
 update public.media_scan_jobs set lease_token=gen_random_uuid(),lease_until=now()+interval '180 seconds',worker_id=p_worker_id,attempts=attempts+1 where id=j.id returning * into j;
 update public.media_assets set state='scanning',policy_revision=media_private.policy_revision(workspace_id),updated_at=now()
 where id=j.asset_id and state in ('queued','scanning') returning * into a;
 if a.id is null then
  update public.media_scan_jobs set finished_at=now() where id=j.id;
  return null;
 end if;
 insert into media_private.events(asset_id,worker_id,state) values(a.id,p_worker_id,'scanning');
 return to_jsonb(a)||jsonb_build_object('jobId',j.id,'leaseToken',j.lease_token,'state','scanning');
end $$;

create function public.media_assess_text(p_job_id uuid,p_lease_token uuid,p_fields jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare v_ws uuid; v_rules jsonb;
begin
 select a.workspace_id into v_ws from public.media_scan_jobs j join public.media_assets a on a.id=j.asset_id
 where j.id=p_job_id and j.lease_token=p_lease_token and j.lease_until>now() and a.state='scanning';
 if v_ws is null then raise exception 'LEASE_LOST';end if;
 select brand_safety_rules into v_rules from public.business_profiles where workspace_id=v_ws;
 return content_policy_private.evaluate(p_fields,v_rules,'content');
end $$;

create function public.media_finish_job(p_job_id uuid,p_lease_token uuid,p_result jsonb) returns void language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare j public.media_scan_jobs; a public.media_assets; f jsonb; v_state text:=p_result->>'state';
begin
 select * into j from public.media_scan_jobs where id=p_job_id for update;
 select * into a from public.media_assets where id=j.asset_id for update;
 if j.id is null or j.lease_token is distinct from p_lease_token or j.lease_until<=now() or a.state<>'scanning' then raise exception 'LEASE_LOST';end if;
 if octet_length(p_result::text)>65536 or v_state not in ('allowed','blocked','review_required','error') then raise exception 'VALIDATION_ERROR';end if;
 if p_result->>'sha256' is distinct from a.sha256 then v_state:='error'; p_result:=jsonb_build_object('code','MEDIA_HASH_MISMATCH');end if;
 if a.policy_revision is distinct from media_private.policy_revision(a.workspace_id) then v_state:='error';p_result:=jsonb_build_object('code','POLICY_CHANGED');end if;
 if v_state='allowed' and (coalesce(p_result->'coverage'->>'complete','false')<>'true' or coalesce(p_result->'coverage'->>'malware','false')<>'true' or coalesce(p_result->'coverage'->>'text','false')<>'true' or coalesce(p_result->>'detected_mime','') not in ('text/csv','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')) then raise exception 'MEDIA_NOT_ALLOWED';end if;
 update public.media_assets set state=v_state,result_code=left(p_result->>'code',80),detected_mime=left(p_result->>'detected_mime',120),coverage=coalesce(p_result->'coverage','{}'),engines=coalesce(p_result->'engines','{}'),updated_at=now() where id=a.id;
 for f in select * from jsonb_array_elements(coalesce(p_result->'findings','[]')) limit 100 loop
  insert into public.media_scan_findings(asset_id,rule_id,severity,provider,confidence,page,frame,time_seconds)
  values(a.id,left(f->>'ruleId',80),f->>'severity',left(f->>'provider',80),(f->>'confidence')::numeric,(f->>'page')::int,(f->>'frame')::int,(f->>'timeSeconds')::numeric);
 end loop;
 update public.media_scan_jobs set finished_at=now() where id=j.id;
 insert into media_private.events(asset_id,worker_id,state) values(a.id,j.worker_id,v_state);
end $$;

create function public.media_fail_job(p_job_id uuid,p_lease_token uuid,p_code text) returns void language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare j public.media_scan_jobs;
begin
 select * into j from public.media_scan_jobs where id=p_job_id for update;
 if j.id is null or j.lease_token is distinct from p_lease_token or j.lease_until<=now() then raise exception 'LEASE_LOST';end if;
 if not exists(select from public.media_assets where id=j.asset_id and state='scanning') then raise exception 'LEASE_LOST';end if;
 update public.media_assets set state=case when j.attempts>=3 then 'error' else 'queued' end,result_code=left(p_code,80),updated_at=now() where id=j.asset_id;
 update public.media_scan_jobs set lease_until=null,next_attempt=now()+make_interval(secs=>case j.attempts when 1 then 30 when 2 then 120 else 300 end),finished_at=case when j.attempts>=3 then now() else null end,error_code=left(p_code,80) where id=j.id;
 insert into media_private.events(asset_id,worker_id,state) values(j.asset_id,j.worker_id,'scan_error');
end $$;
revoke all on function public.media_claim_job(text),public.media_assess_text(uuid,uuid,jsonb),public.media_finish_job(uuid,uuid,jsonb),public.media_fail_job(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.media_claim_job(text),public.media_assess_text(uuid,uuid,jsonb),public.media_finish_job(uuid,uuid,jsonb),public.media_fail_job(uuid,uuid,text) to media_worker;
create function public.media_heartbeat_job(p_job_id uuid,p_lease_token uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.media_scan_jobs set lease_until=now()+interval '180 seconds' where id=p_job_id and lease_token=p_lease_token and lease_until>now() and finished_at is null;
 if not found then raise exception 'LEASE_LOST';end if;
end $$;
revoke all on function public.media_heartbeat_job(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.media_heartbeat_job(uuid,uuid) to media_worker;
insert into storage.buckets(id,name,public,file_size_limit) values('media-quarantine','media-quarantine',false,20000000);
-- No authenticated Storage policy grants read/write for this bucket. Existing permissive policies
-- are additionally restricted so future broad tenant policies cannot expose quarantine.
create policy media_quarantine_deny_clients on storage.objects as restrictive for all to anon,authenticated
 using(bucket_id<>'media-quarantine') with check(bucket_id<>'media-quarantine');
commit;
