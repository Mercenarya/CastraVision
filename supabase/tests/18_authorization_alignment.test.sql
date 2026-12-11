begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users(id,instance_id,email,aud,role,email_confirmed_at,encrypted_password,raw_app_meta_data,raw_user_meta_data)
select ('1f000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'00000000-0000-0000-0000-000000000000','alignment-'||n||'@example.test','authenticated','authenticated',now(),'old-fixture',case when n=4 then '{"platform_role":"system_admin"}'::jsonb else '{}'::jsonb end,'{}' from generate_series(1,5) n;
update auth.users set encrypted_password='changed-fixture' where id::text like '1f000000-%';
insert into public.workspaces(id,name,owner_id) values
('2f000000-0000-4000-8000-000000000001','Alignment QA','1f000000-0000-4000-8000-000000000001'),
('2f000000-0000-4000-8000-000000000002','Foreign QA','1f000000-0000-4000-8000-000000000005');
insert into public.workspace_members(workspace_id,user_id,role) values
('2f000000-0000-4000-8000-000000000001','1f000000-0000-4000-8000-000000000001','admin'),
('2f000000-0000-4000-8000-000000000001','1f000000-0000-4000-8000-000000000002','manager'),
('2f000000-0000-4000-8000-000000000001','1f000000-0000-4000-8000-000000000003','member'),
('2f000000-0000-4000-8000-000000000002','1f000000-0000-4000-8000-000000000005','admin');
insert into public.competitor_insights(id,workspace_id,keyword,summary,created_by) values
('3f000000-0000-4000-8000-000000000001','2f000000-0000-4000-8000-000000000001','Alignment competitor','Public sourced research','1f000000-0000-4000-8000-000000000001');
insert into public.meta_ad_sets(id,workspace_id,name,meta_adset_id) select ('4f000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'2f000000-0000-4000-8000-000000000001','Clean Ad Set','alignment-adset-'||n from generate_series(1,2) n;
insert into public.meta_ad_creatives(id,workspace_id,name,meta_creative_id) select ('5f000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'2f000000-0000-4000-8000-000000000001','Clean Creative','alignment-creative-'||n from generate_series(1,2) n;
insert into public.meta_ads(id,workspace_id,name,meta_ad_id) select ('6f000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'2f000000-0000-4000-8000-000000000001','Clean Ad','alignment-ad-'||n from generate_series(1,2) n;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"1f000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
select is((select count(*) from public.competitor_insights where id='3f000000-0000-4000-8000-000000000001'),0::bigint,'Leader cannot read Manager competitor research directly');
select results_eq($$delete from public.meta_ad_sets where id='4f000000-0000-4000-8000-000000000001' returning id$$,$$select null::uuid where false$$,'Leader cannot delete ad set directly');
select results_eq($$delete from public.meta_ad_creatives where id='5f000000-0000-4000-8000-000000000001' returning id$$,$$select null::uuid where false$$,'Leader cannot delete creative directly');
select results_eq($$delete from public.meta_ads where id='6f000000-0000-4000-8000-000000000001' returning id$$,$$select null::uuid where false$$,'Leader cannot delete ad directly');
select throws_ok($$update public.meta_ad_sets set status='DELETED' where id='4f000000-0000-4000-8000-000000000002'$$,'42501',null,'Leader cannot bypass DELETE via status update');
select throws_ok($$update public.meta_ad_creatives set deleted_at=now() where id='5f000000-0000-4000-8000-000000000002'$$,'42501',null,'Leader cannot soft delete creative directly');
select throws_ok($$update public.meta_ads set sync_status='DELETED' where id='6f000000-0000-4000-8000-000000000002'$$,'42501',null,'Leader cannot soft delete ad directly');
select lives_ok($$insert into public.meta_ad_sets(workspace_id,name,meta_adset_id,targeting) values('2f000000-0000-4000-8000-000000000001','Clean set','alignment-leader-create','{"geo_locations":{"countries":["VN"]}}')$$,'Leader retains legitimate ad set create');
select lives_ok($$update public.meta_ads set name='Updated clean ad' where id='6f000000-0000-4000-8000-000000000002'$$,'Leader retains ordinary update');
select throws_ok($$insert into public.meta_ad_creatives(workspace_id,name,body) values('2f000000-0000-4000-8000-000000000001','Clean name','fuck you')$$,'P0001','CONTENT_POLICY_BLOCKED','Direct Meta creative writes cannot bypass content policy');

select set_config('request.jwt.claims','{"sub":"1f000000-0000-4000-8000-000000000003","role":"authenticated","user_metadata":{"role":"admin"}}',true);
select is((select count(*) from public.competitor_insights where id='3f000000-0000-4000-8000-000000000001'),0::bigint,'Employee metadata cannot grant competitor access');
select results_eq($$delete from public.meta_ads where id='6f000000-0000-4000-8000-000000000002' returning id$$,$$select null::uuid where false$$,'Employee cannot delete Meta records');
select throws_ok($$insert into public.meta_ads(workspace_id,name) values('2f000000-0000-4000-8000-000000000001','Clean ad')$$,'42501',null,'Employee cannot create Meta records');

select set_config('request.jwt.claims','{"sub":"1f000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select is((select count(*) from public.competitor_insights where id='3f000000-0000-4000-8000-000000000001'),1::bigint,'Manager retains competitor read');
select lives_ok($$update public.competitor_insights set summary='Updated public research' where id='3f000000-0000-4000-8000-000000000001'$$,'Manager retains competitor write');
select results_eq($$delete from public.meta_ad_sets where id='4f000000-0000-4000-8000-000000000002' returning id$$,$$select '4f000000-0000-4000-8000-000000000002'::uuid$$,'Manager retains ad set delete');
select results_eq($$delete from public.meta_ad_creatives where id='5f000000-0000-4000-8000-000000000002' returning id$$,$$select '5f000000-0000-4000-8000-000000000002'::uuid$$,'Manager retains creative delete');
select results_eq($$delete from public.meta_ads where id='6f000000-0000-4000-8000-000000000002' returning id$$,$$select '6f000000-0000-4000-8000-000000000002'::uuid$$,'Manager retains ad delete');
select throws_ok($$insert into public.meta_ads(workspace_id,name) values('2f000000-0000-4000-8000-000000000001','đồ ngu')$$,'P0001','CONTENT_POLICY_BLOCKED','Manager cannot bypass immutable content policy');

select set_config('request.jwt.claims','{"sub":"1f000000-0000-4000-8000-000000000005","role":"authenticated"}',true);
select is((select count(*) from public.competitor_insights where id='3f000000-0000-4000-8000-000000000001'),0::bigint,'Foreign Manager cannot read competitor data');
select set_config('request.jwt.claims','{"sub":"1f000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
select is((select count(*) from public.competitor_insights where id='3f000000-0000-4000-8000-000000000001'),0::bigint,'System Admin cannot read competitor business data');
select is((select count(*) from public.meta_ads where workspace_id='2f000000-0000-4000-8000-000000000001'),0::bigint,'System Admin cannot read Meta business data');
reset role;
select * from finish();
rollback;
