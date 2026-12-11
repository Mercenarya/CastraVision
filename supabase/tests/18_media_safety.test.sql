begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
select has_table('public','media_assets','immutable media asset table exists');
select has_function('public','media_asset_command',array['uuid','text','jsonb'],'JWT media RPC exists');
select ok(not has_function_privilege('authenticated','public.media_claim_job(text)','EXECUTE'),'clients cannot claim scanner jobs');
select ok(not has_table_privilege('authenticated','public.media_assets','INSERT,UPDATE,DELETE'),'no direct asset writes');
select ok(not has_function_privilege('anon','public.media_asset_command(uuid,text,jsonb)','EXECUTE'),'anonymous blocked');
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,encrypted_password,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select ('1d000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','media-'||n||'@example.test',now(),'fixture','{}','{}',now(),now() from generate_series(1,5) n;
insert into public.workspaces(id,name,owner_id) values('2d000000-0000-4000-8000-000000000001','Media local demo','1d000000-0000-4000-8000-000000000001');
insert into public.workspace_members(workspace_id,user_id,role) values
('2d000000-0000-4000-8000-000000000001','1d000000-0000-4000-8000-000000000001','admin'),
('2d000000-0000-4000-8000-000000000001','1d000000-0000-4000-8000-000000000002','manager'),
('2d000000-0000-4000-8000-000000000001','1d000000-0000-4000-8000-000000000003','member'),
('2d000000-0000-4000-8000-000000000001','1d000000-0000-4000-8000-000000000004','member');
insert into public.workspace_teams(id,workspace_id,name) values('3d000000-0000-4000-8000-000000000001','2d000000-0000-4000-8000-000000000001','Media Team');
insert into public.workspace_team_members(workspace_id,user_id,team_id)
select '2d000000-0000-4000-8000-000000000001',('1d000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'3d000000-0000-4000-8000-000000000001' from generate_series(1,3) n;
create temp table media_state(k text primary key,v jsonb); grant all on media_state to authenticated,media_worker;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"1d000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
insert into media_state values('asset',public.media_asset_command('2d000000-0000-4000-8000-000000000001','begin','{"teamId":"3d000000-0000-4000-8000-000000000001","purpose":"creative","filename":"safe.png","size":100}'));
select is((select v->>'state' from media_state where k='asset'),'uploading','begins quarantined');
select throws_ok($$select public.media_asset_command('2d000000-0000-4000-8000-000000000001','authorize_use',jsonb_build_object('id',(select v->>'id' from media_state where k='asset')))$$,'P0001','MEDIA_NOT_ALLOWED','pending asset cannot be used');
select lives_ok($$select public.media_asset_command('2d000000-0000-4000-8000-000000000001','finalize',jsonb_build_object('id',(select v->>'id' from media_state where k='asset'),'sha256',repeat('a',64),'size',100))$$,'finalize queues immutable version');
select throws_ok($$select public.media_claim_job('attacker')$$,'42501',null,'client cannot become scanner');
select set_config('request.jwt.claims','{"sub":"1d000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
select throws_ok($$select public.media_asset_command('2d000000-0000-4000-8000-000000000001','detail',jsonb_build_object('id',(select v->>'id' from media_state where k='asset')))$$,'P0001','PERMISSION_DENIED','other Employee cannot read asset');
reset role;
grant usage on schema extensions to media_worker;
set local role media_worker;
insert into media_state values('job',public.media_claim_job('local-test'));
select is((select v->>'state' from media_state where k='job'),'scanning','worker claims atomically');
select ok(public.media_claim_job('second')->>'jobId' is distinct from (select v->>'jobId' from media_state where k='job'),'second worker cannot claim same live lease, even when other jobs exist');
select throws_ok($$select public.media_finish_job((select (v->>'jobId')::uuid from media_state where k='job'),gen_random_uuid(),'{"state":"allowed"}')$$,'P0001','LEASE_LOST','wrong lease rejected');
select lives_ok($$select public.media_finish_job((select (v->>'jobId')::uuid from media_state where k='job'),(select (v->>'leaseToken')::uuid from media_state where k='job'),'{"state":"review_required","code":"VISUAL_UNCALIBRATED","sha256":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","coverage":{"frames":1},"findings":[]}')$$,'uncalibrated image held for review');
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"1d000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select throws_ok($$select public.media_asset_command('2d000000-0000-4000-8000-000000000001','authorize_use',jsonb_build_object('id',(select v->>'id' from media_state where k='asset')))$$,'P0001','MEDIA_NOT_ALLOWED','even MM cannot use held image');
select set_config('request.jwt.claims','{"sub":"1d000000-0000-4000-8000-000000000005","role":"authenticated"}',true);
select throws_ok($$select public.media_asset_command('2d000000-0000-4000-8000-000000000001','list','{}')$$,'P0001','PERMISSION_DENIED','nonmember cannot list');
reset role;
select ok(not has_function_privilege('authenticated','public.media_commit_import(uuid,uuid,uuid,jsonb)','EXECUTE'),'client cannot impersonate trusted import bridge');
select ok(not has_table_privilege('media_worker','public.media_assets','SELECT'),'worker cannot browse tenant tables');
select ok(exists(select from pg_policy where polrelid='storage.objects'::regclass and polname='media_quarantine_deny_clients' and not polpermissive),'private Storage has restrictive client barrier');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"1d000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
select throws_ok($$select public.media_asset_command('2d000000-0000-4000-8000-000000000001','begin','{"teamId":"3d000000-0000-4000-8000-000000000001","purpose":"creative","filename":"x.png","size":100,"state":"allowed"}')$$,'P0001','VALIDATION_ERROR','cannot forge initial state');
select throws_ok($$select public.leader_workflow('2d000000-0000-4000-8000-000000000001','import','{}')$$,'P0001','MEDIA_USE_IMPORT_API','direct import cannot skip scanner');
select throws_ok($$select public.media_asset_command('2d000000-0000-4000-8000-000000000001','begin','{"teamId":"3d000000-0000-4000-8000-000000000099","purpose":"creative","filename":"x.png","size":100}')$$,'P0001','PERMISSION_DENIED','foreign Team denied');
select throws_ok($$select public.media_asset_command('2d000000-0000-4000-8000-000000000001','begin','{"teamId":"3d000000-0000-4000-8000-000000000001","purpose":"creative","filename":"x.csv","size":100}')$$,'P0001','VALIDATION_ERROR','CSV cannot masquerade as a scanned visual creative');
reset role;
update auth.users set email_confirmed_at=null where id='1d000000-0000-4000-8000-000000000003';
set local role authenticated;
select throws_ok($$select public.media_asset_command('2d000000-0000-4000-8000-000000000001','list','{}')$$,'P0001','PERMISSION_DENIED','unconfirmed identity cannot list media');
reset role;
select * from finish();
rollback;
