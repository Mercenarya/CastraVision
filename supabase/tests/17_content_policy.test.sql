begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
select has_function('public','assess_content_policy',array['uuid','jsonb','text'],'JWT-scoped policy assessment exists');
select is(content_policy_private.evaluate('{"body":"đồ ngu"}',null,'content')->>'decision','block','defined Vietnamese abuse blocked');
select is(content_policy_private.evaluate('{"body":"ĐỒ NGU"}',null,'content')->>'decision','block','Vietnamese casing normalized');
select is(content_policy_private.evaluate(jsonb_build_object('body',normalize('đồ ngu',NFD)),null,'content')->>'decision','block','decomposed Unicode normalized');
select is(content_policy_private.evaluate('{"body":"F.U.C.K Y.O.U"}',null,'content')->>'decision','block','defined separator evasion blocked');
select is(content_policy_private.evaluate(jsonb_build_object('body','đồ '||chr(8203)||'ngu'),null,'content')->>'decision','block','zero width cannot bypass');
select is(content_policy_private.evaluate('{"body":"fuuuck you"}',null,'content')->>'decision','block','bounded repeated-letter evasion blocked');
select is(content_policy_private.evaluate('{"body":"firetruck younger"}',null,'content')->>'decision','allow','word boundary prevents false match');
select is(content_policy_private.evaluate('{"body":"Giày nhẹ cho ngày mới"}',null,'content')->>'decision','allow','normal Vietnamese accepted');
select is(content_policy_private.evaluate('{"note":"Bỏ cụm đồ ngu khỏi quảng cáo"}',null,'feedback')->>'decision','block','feedback cannot quote abuse under strict platform policy');
select is(content_policy_private.evaluate('{"body":"CẤM"}','{"schemaVersion":1,"bannedTerms":["cấm"],"requiredTerms":[],"warnPersonalData":false,"warnAbsoluteClaims":false}','content')->>'decision','block','tenant literal banned term enforced');
select is(content_policy_private.evaluate('{"body":"cấmtest"}','{"schemaVersion":1,"bannedTerms":["cấm"],"requiredTerms":[],"warnPersonalData":false,"warnAbsoluteClaims":false}','content')->>'decision','allow','tenant boundary respected');
select is(content_policy_private.evaluate('{"body":"C++"}','{"schemaVersion":1,"bannedTerms":["C++"],"requiredTerms":[],"warnPersonalData":false,"warnAbsoluteClaims":false}','content')->>'decision','block','custom regex metacharacters treated literally');
select is(content_policy_private.evaluate('{"body":"100% guaranteed contact a@example.test"}',null,'content')->>'decision','warn','claim/contact patterns are warnings');
select is(content_policy_private.evaluate('{"body":"Clean"}','{"schemaVersion":1,"bannedTerms":[],"requiredTerms":["Terms apply"],"warnPersonalData":false,"warnAbsoluteClaims":false}','content')->>'decision','warn','missing required marketing phrase is warning');
select is(content_policy_private.evaluate('{"title":"Clean"}','{"schemaVersion":1,"bannedTerms":[],"requiredTerms":["Terms apply"],"warnPersonalData":false,"warnAbsoluteClaims":false}','prose')->>'decision','allow','marketing required phrases do not apply to task/name prose');
select throws_ok($$select content_policy_private.evaluate('[]',null,'content')$$,'P0001','VALIDATION_ERROR','invalid fields rejected');
select throws_ok($$select content_policy_private.evaluate('{"body":false}',null,'content')$$,'P0001','VALIDATION_ERROR','wrong field type rejected');
select throws_ok($$select content_policy_private.evaluate('{"body":null}',null,'content')$$,'P0001','VALIDATION_ERROR','null field rejected');
select is(content_policy_private.evaluate('{"body":""}',null,'prose')->>'decision','allow','optional empty field is allowed');
select throws_ok($$select content_policy_private.evaluate(jsonb_build_object('body',repeat('x',8001)),null,'content')$$,'P0001','VALIDATION_ERROR','bounded input');
select throws_ok($$select content_policy_private.evaluate('{"body":"x"}','{}','content')$$,'P0001','VALIDATION_ERROR','malformed tenant rules fail closed');
select ok(not has_function_privilege('anon','public.assess_content_policy(uuid,jsonb,text)','EXECUTE'),'anonymous cannot assess');
-- Real authenticated RPC/table paths, no service_role and no fixture persisted after rollback.
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,encrypted_password,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select ('1c000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','policy-'||n||'@example.test',now(),'fixture','{}','{}',now(),now() from generate_series(1,5) n;
update auth.users set encrypted_password='fixture-changed' where id::text like '1c000000-%';
update auth.users set raw_app_meta_data='{"platform_role":"system_admin"}' where id='1c000000-0000-4000-8000-000000000004';
insert into public.workspaces(id,name,owner_id) values('2c000000-0000-4000-8000-000000000001','Policy local demo','1c000000-0000-4000-8000-000000000001'),('2c000000-0000-4000-8000-000000000002','Foreign local demo','1c000000-0000-4000-8000-000000000005');
insert into public.business_profiles(workspace_id,industry) values('2c000000-0000-4000-8000-000000000001','Retail');
insert into public.workspace_members(workspace_id,user_id,role) values
('2c000000-0000-4000-8000-000000000001','1c000000-0000-4000-8000-000000000001','admin'),
('2c000000-0000-4000-8000-000000000001','1c000000-0000-4000-8000-000000000002','manager'),
('2c000000-0000-4000-8000-000000000001','1c000000-0000-4000-8000-000000000003','member'),
('2c000000-0000-4000-8000-000000000002','1c000000-0000-4000-8000-000000000005','admin');
insert into public.workspace_teams(id,workspace_id,name) values('3c000000-0000-4000-8000-000000000001','2c000000-0000-4000-8000-000000000001','Content');
insert into public.workspace_team_members(workspace_id,user_id,team_id)
select '2c000000-0000-4000-8000-000000000001',('1c000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'3c000000-0000-4000-8000-000000000001' from generate_series(1,3) n;
create temp table policy_state(key text primary key,value jsonb);
grant all on policy_state to authenticated;
create function pg_temp.make_content(p_body text) returns jsonb language sql as $$
 select public.leader_workflow('2c000000-0000-4000-8000-000000000001','submit',jsonb_build_object('campaignId',(select value->>'id' from policy_state where key='campaign'),'kind','ad_content','title','Policy demo','requestId',gen_random_uuid(),'submit',false,'payload',jsonb_build_object('hook','A comfortable daily shoe','headline','GreenStep Eco','body',p_body,'cta','Learn more','channel','Meta','source','manual')));
$$;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"1c000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
insert into policy_state values('campaign',public.leader_workflow('2c000000-0000-4000-8000-000000000001','create_campaign','{"teamId":"3c000000-0000-4000-8000-000000000001","name":"GreenStep test","budget":1000,"currency":"VND","channels":["Meta"],"requestId":"4c000000-0000-4000-8000-000000000001"}'));
select is(public.assess_content_policy('2c000000-0000-4000-8000-000000000001','{"body":"đồ ngu"}')->>'decision','block','Leader assessment uses immutable platform policy');
select throws_ok($$select pg_temp.make_content('đồ ngu')$$,'P0001','CONTENT_POLICY_BLOCKED','Leader cannot save abusive content via raw RPC');
select set_config('request.jwt.claims','{"sub":"1c000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select throws_ok($$select pg_temp.make_content('đồ ngu')$$,'P0001','CONTENT_POLICY_BLOCKED','MM cannot bypass fixed policy');
select throws_ok($$select public.employee_tasks('2c000000-0000-4000-8000-000000000001','create',jsonb_build_object('campaignId',(select value->>'id' from policy_state where key='campaign'),'assigneeId','1c000000-0000-4000-8000-000000000003','title','Safe task','description','đồ ngu','requestId',gen_random_uuid()))$$,'P0001','CONTENT_POLICY_BLOCKED','task assignment rejects abusive description before persistence');
select throws_ok($$select public.membership_create_team('2c000000-0000-4000-8000-000000000001','đồ ngu')$$,'P0001','CONTENT_POLICY_BLOCKED','team name checked through real membership RPC');
select throws_ok($$select public.save_business_profile('2c000000-0000-4000-8000-000000000001','Changed company name','{"industry":"Retail","company_size":"sme","target_customer":"đồ ngu","product_service":"Shoes","primary_goal":"Growth","preferred_channels":["Meta"],"monthly_budget":100,"currency":"VND"}')$$,'P0001','CONTENT_POLICY_BLOCKED','blocked profile write is atomic across tables');
select is((select name from public.workspaces where id='2c000000-0000-4000-8000-000000000001'),'Policy local demo','workspace name rolled back after profile rejection');
select is(public.save_business_profile('2c000000-0000-4000-8000-000000000001','Policy local demo','{"industry":"Retail","company_size":"sme","target_customer":"Office workers","product_service":"Shoes","primary_goal":"Growth","preferred_channels":["Meta"],"monthly_budget":100,"currency":"VND"}')->>'ok','true','corrected profile succeeds');
select throws_ok($$insert into public.ad_contents(workspace_id,headline,description,channel,created_by) values('2c000000-0000-4000-8000-000000000001','Safe headline','fuck you','facebook','1c000000-0000-4000-8000-000000000001')$$,'P0001','CONTENT_POLICY_BLOCKED','direct table write cannot bypass guard');
select set_config('request.jwt.claims','{"sub":"1c000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
select throws_ok($$select pg_temp.make_content('đồ ngu')$$,'P0001','CONTENT_POLICY_BLOCKED','Employee raw RPC blocked');
create function pg_temp.submit_as(p_actor uuid,p_word text) returns jsonb language plpgsql as $$
begin
 perform set_config('request.jwt.claims',jsonb_build_object('sub',p_actor,'role','authenticated')::text,true);
 return pg_temp.make_content(p_word);
end $$;
select throws_ok(format('select pg_temp.submit_as(%L::uuid,%L)',actor,word),'P0001','CONTENT_POLICY_BLOCKED',
 'strict vocabulary blocked through real submit RPC: role '||actor||' case '||ordinality)
from unnest(array['đmm','ĐMM','dmm','đ.m.m','đ​mm','ngu','cc','c.c','vcl','vl','địt mẹ','dit me','đụ má','du ma','con cặc','cái lồn','cặc','lồn','địt','đụ','fuck','shit','bitch','asshole']) with ordinality words(word,ordinality)
cross join unnest(array['1c000000-0000-4000-8000-000000000001','1c000000-0000-4000-8000-000000000002','1c000000-0000-4000-8000-000000000003']) actors(actor);
select set_config('request.jwt.claims','{"sub":"1c000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
select is((select count(*)::int from public.approvals where workspace_id='2c000000-0000-4000-8000-000000000001'),0,'all failed creates rolled back approvals');
select is((select count(*)::int from public.ad_contents where workspace_id='2c000000-0000-4000-8000-000000000001'),0,'all failed creates rolled back target rows');
select is((select count(*)::int from public.proposal_revisions where workspace_id='2c000000-0000-4000-8000-000000000001'),0,'all failed creates rolled back revisions');
select is((select count(*)::int from public.notifications where workspace_id='2c000000-0000-4000-8000-000000000001'),0,'blocked creates emitted no notification');
select is((select count(*)::int from public.workspace_tasks where workspace_id='2c000000-0000-4000-8000-000000000001'),0,'blocked task not saved');
insert into policy_state values('content',pg_temp.make_content('Comfortable shoes for work.'));
create function pg_temp.revise_media_as(p_actor uuid,p_extra jsonb) returns jsonb language plpgsql as $$
begin
 perform set_config('request.jwt.claims',jsonb_build_object('sub',p_actor,'role','authenticated')::text,true);
 return public.leader_workflow('2c000000-0000-4000-8000-000000000001','submit',jsonb_build_object(
 'campaignId',(select value->>'id' from policy_state where key='campaign'),'kind','ad_content',
 'title','Media policy test','requestId',gen_random_uuid(),'submit',false,
 'payload',(select value->'payload' from policy_state where key='content')||p_extra));
end $$;
select throws_ok(format('select pg_temp.revise_media_as(%L::uuid,%L::jsonb)',actor,extra),
 'P0001','MEDIA_NOT_ALLOWED','unscanned inline/metadata media blocked: '||actor||' case '||ordinality)
from unnest(array[
 '{"mediaAssets":[{"id":"00000000-0000-0000-0000-000000000003","previewDataUrl":"data:image/png;base64,AA=="}]}',
 '{"mediaAssets":[{"id":"00000000-0000-0000-0000-000000000003","state":"allowed"}]}',
 '{"previewDataUrl":"data:image/png;base64,AA=="}',
 '{"image_url":"https://example.test/unscanned.jpg"}'
]) with ordinality extras(extra,ordinality)
cross join unnest(array['1c000000-0000-4000-8000-000000000001','1c000000-0000-4000-8000-000000000002','1c000000-0000-4000-8000-000000000003']) actors(actor);
select set_config('request.jwt.claims','{"sub":"1c000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
select is((select value->>'status' from policy_state where key='content'),'draft','corrected content saves normally');
select throws_ok($$select public.leader_workflow('2c000000-0000-4000-8000-000000000001','revise',jsonb_build_object('id',(select value->>'id' from policy_state where key='content'),'expectedVersion',1,'payload',jsonb_set((select value->'payload' from policy_state where key='content'),'{body}','"F.U.C.K Y.O.U"')))$$,'P0001','CONTENT_POLICY_BLOCKED','edit validates final document');
select is((select version from public.approvals where id=(select (value->>'id')::uuid from policy_state where key='content')),1,'blocked edit preserves version');
select is((select payload->>'body' from public.approvals where id=(select (value->>'id')::uuid from policy_state where key='content')),'Comfortable shoes for work.','blocked edit preserves original text');
-- Simulate historical data written before policy rollout, then prove promotions revalidate.
reset role;
alter table public.approvals disable trigger zz_content_policy;
update public.approvals set payload=jsonb_set(payload,'{body}','"đồ ngu"') where id=(select (value->>'id')::uuid from policy_state where key='content');
alter table public.approvals enable trigger zz_content_policy;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"1c000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
select throws_ok($$select public.leader_workflow('2c000000-0000-4000-8000-000000000001','decide',jsonb_build_object('id',(select value->>'id' from policy_state where key='content'),'decision','submit','expectedVersion',1,'requestId',gen_random_uuid()))$$,'P0001','CONTENT_POLICY_BLOCKED','submit checks persisted content');
reset role;
alter table public.approvals disable trigger zz_content_policy;
update public.approvals set status='pending' where id=(select (value->>'id')::uuid from policy_state where key='content');
alter table public.approvals enable trigger zz_content_policy;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"1c000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
select throws_ok($$select public.leader_workflow('2c000000-0000-4000-8000-000000000001','decide',jsonb_build_object('id',(select value->>'id' from policy_state where key='content'),'decision','approve','expectedVersion',1,'requestId',gen_random_uuid()))$$,'P0001','CONTENT_POLICY_BLOCKED','Leader approval rechecks persisted full content');
select set_config('request.jwt.claims','{"sub":"1c000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select throws_ok($$select public.leader_workflow('2c000000-0000-4000-8000-000000000001','decide',jsonb_build_object('id',(select value->>'id' from policy_state where key='content'),'decision','approve','expectedVersion',1,'requestId',gen_random_uuid()))$$,'P0001','CONTENT_POLICY_BLOCKED','Marketing Manager cannot approve persisted violating content');
select set_config('request.jwt.claims','{"sub":"1c000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
select throws_ok($$select public.leader_workflow('2c000000-0000-4000-8000-000000000001','decide',jsonb_build_object('id',(select value->>'id' from policy_state where key='content'),'decision','revision','note','đmm','expectedVersion',1,'requestId',gen_random_uuid()))$$,'P0001','CONTENT_POLICY_BLOCKED','reviewer cannot submit abusive feedback');
select is(public.leader_workflow('2c000000-0000-4000-8000-000000000001','decide',jsonb_build_object('id',(select value->>'id' from policy_state where key='content'),'decision','revision','note','Remove prohibited language before submitting again','expectedVersion',1,'requestId',gen_random_uuid()))->>'status','revision_requested','reviewer can request correction with clean feedback');
select throws_ok($$select public.assess_content_policy('2c000000-0000-4000-8000-000000000002','{"body":"x"}')$$,'P0001','PERMISSION_DENIED','assessment does not disclose foreign policy');
select set_config('request.jwt.claims','{"sub":"1c000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
select throws_ok($$select public.platform_create(jsonb_build_object('requestId',gen_random_uuid(),'name','đồ ngu','slug','blocked-policy-company','accountEmail','fixture@example.test','legalEntity','Safe company'))$$,'P0001','CONTENT_POLICY_BLOCKED','System Admin company name blocked in real platform RPC');
select throws_ok(format('select public.platform_create(jsonb_build_object(''requestId'',gen_random_uuid(),''name'',%L,''slug'',''blocked-policy-company'',''accountEmail'',''fixture@example.test'',''legalEntity'',''Safe company''))',word),
 'P0001','CONTENT_POLICY_BLOCKED','System Admin vocabulary case '||ordinality)
from unnest(array['đmm','ngu','cc','dmm','địt mẹ','fuck']) with ordinality words(word,ordinality);
select throws_ok($$select public.assess_content_policy('2c000000-0000-4000-8000-000000000001','{"body":"x"}')$$,'P0001','PERMISSION_DENIED','System Admin does not gain tenant access');
reset role;
select is((select count(*)::int from platform_private.companies where slug='blocked-policy-company'),0,'platform rejection leaves no company');
select ok(not has_schema_privilege('authenticated','content_policy_private','USAGE'),'private evaluator cannot be called directly');
select * from finish();
rollback;
