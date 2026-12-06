"""Deploy only the reviewed text-policy migration to the approved hosted project.

Preflight, schema metadata backup, transactional rehearsal and smoke assertions.
No environment-file reads, user creation, email or permanent test business rows.
"""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT/'docs/UI/audits/2026-12-04/content-policy-hosted'
PROJECT = 'oviqgptccjjdaaqxabwv'
VERSION = '20261202060000'
MIGRATION = ROOT/f'supabase/migrations/{VERSION}_content_policy_enforcement.sql'
WORKSPACE = '484517cd-6487-4bc9-9808-390033672e49'
ACTOR = '42c3889b-9bc9-45f4-a00b-77db84296b45'
TEAM = 'QA policy cutover rollback only 20261204'


def query(name, sql):
    path=OUT/name
    path.write_text(sql,encoding='utf-8')
    result=subprocess.run(['rtk','proxy','npx','--yes','supabase@2.121.0','db','query',
        '--linked','--project-ref',PROJECT,'--file',str(path),'--output','json'],
        cwd=ROOT,capture_output=True,text=True,encoding='utf-8',timeout=180)
    if result.returncode:
        # Retain redacted/non-user SQL diagnostics privately for investigation.
        log=ROOT/'.tmp/content-policy-hosted-query-error.txt'
        log.parent.mkdir(exist_ok=True)
        log.write_text(result.stderr,encoding='utf-8')
        raise RuntimeError(f'Hosted query failed: {name}; inspect private CLI diagnostic, no data exported')
    payload,_=json.JSONDecoder().raw_decode(result.stdout[result.stdout.find('{'):])
    return payload['rows']


def checks():
    return f"""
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
  PERFORM set_config('request.jwt.claims','{{"sub":"{ACTOR}","role":"authenticated"}}',true);
  result:=public.assess_content_policy('{WORKSPACE}','{{"body":"Comfortable shoes for everyday use."}}');
  IF result->>'decision'='block' THEN RAISE EXCEPTION 'Clean text unexpectedly blocked'; END IF;
  result:=public.assess_content_policy('{WORKSPACE}','{{"body":"F.U.C.K Y.O.U"}}');
  IF result->>'decision'<>'block' THEN RAISE EXCEPTION 'Bounded evasion was not blocked'; END IF;
  result:=public.assess_content_policy('{WORKSPACE}','{{"body":"đồ ngu"}}');
  IF result->>'decision'<>'block' THEN RAISE EXCEPTION 'Vietnamese rule was not blocked'; END IF;
  result:=public.assess_content_policy('{WORKSPACE}','{{"note":"Remove phrase đồ ngu before resubmitting"}}','feedback');
  IF result->>'decision'='block' THEN RAISE EXCEPTION 'Correction feedback unexpectedly blocked'; END IF;
  BEGIN
    PERFORM public.membership_create_team('{WORKSPACE}','QA đồ ngu policy cutover');
  EXCEPTION WHEN SQLSTATE 'P0001' THEN
    IF SQLERRM<>'CONTENT_POLICY_BLOCKED' THEN RAISE; END IF;
    blocked:=true;
  END;
  IF NOT blocked THEN RAISE EXCEPTION 'SECURITY DEFINER team RPC bypassed policy'; END IF;
  -- A successful clean create is deliberately rolled back in its subtransaction.
  BEGIN
    PERFORM public.membership_create_team('{WORKSPACE}','{TEAM}');
    RAISE EXCEPTION USING ERRCODE='ZX001',MESSAGE='Deliberate clean smoke rollback';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
  END;
  IF EXISTS(SELECT 1 FROM public.workspace_teams WHERE workspace_id='{WORKSPACE}'
    AND name IN ('{TEAM}','QA đồ ngu policy cutover')) THEN
    RAISE EXCEPTION 'Temporary team survived smoke checks';
  END IF;
END;
$functional_verify$;
RESET ROLE;
"""


def main():
    p=argparse.ArgumentParser()
    p.add_argument('--apply',action='store_true')
    args=p.parse_args()
    OUT.mkdir(parents=True,exist_ok=True)
    source=MIGRATION.read_text(encoding='utf-8')
    digest=hashlib.sha256(source.encode('utf-8')).hexdigest()
    preflight=query('preflight.sql',f"""SELECT jsonb_build_object(
      'project','{PROJECT}',
      'schemaExists',to_regnamespace('content_policy_private') IS NOT NULL,
      'assessmentExists',to_regprocedure('public.assess_content_policy(uuid,jsonb,text)') IS NOT NULL,
      'profileExists',to_regprocedure('public.save_business_profile(uuid,text,jsonb)') IS NOT NULL,
      'historyCount',(SELECT count(*) FROM supabase_migrations.schema_migrations WHERE version='{VERSION}'),
      'managerMembership',(SELECT count(*) FROM public.workspace_members WHERE workspace_id='{WORKSPACE}' AND user_id='{ACTOR}' AND role='admin'),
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
        to_regprocedure('platform_private.actor()') IS NOT NULL)) AS result;""")[0]['result']
    if isinstance(preflight,str): preflight=json.loads(preflight)
    assert all(preflight['prerequisites']) and preflight['managerMembership']==1
    if preflight['schemaExists'] or preflight['assessmentExists'] or preflight['profileExists'] or preflight['historyCount']:
        raise RuntimeError('Existing or partial rollout found; inspect before any deployment')
    backup=OUT/'preflight-metadata-backup.json'
    if not backup.exists():
        backup.write_text(json.dumps(preflight,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    body=re.sub(r'(?im)^begin;\s*$',"begin;\nset local lock_timeout='5s';\nset local statement_timeout='45s';",source,count=1)
    body=re.sub(r'(?im)^commit;\s*$','',body,count=1)
    result=query('rehearsal-rollback.sql',body+checks()+"\nROLLBACK;\nSELECT to_regnamespace('content_policy_private') IS NULL AS rehearsal_rolled_back;")
    assert result and result[0]['rehearsal_rolled_back'] is True
    print('PASS: hosted transactional rehearsal; 13 guards, privileges, lexical checks and RPC rollback; schema reverted.')
    if not args.apply:
        return
    # Persist reviewed migration history in the same transaction as schema and checks.
    history=f"""INSERT INTO supabase_migrations.schema_migrations(version,name,statements)
      VALUES('{VERSION}','content_policy_enforcement',ARRAY[$migration${source}$migration$]::text[]);
COMMIT;
SELECT to_regnamespace('content_policy_private') IS NOT NULL AS policy_schema_exists,
  (SELECT count(*) FROM pg_trigger WHERE tgname='zz_content_policy' AND NOT tgisinternal) AS policy_triggers,
  (SELECT count(*) FROM supabase_migrations.schema_migrations WHERE version='{VERSION}') AS history_count;
"""
    assert '$migration$' not in source
    actual=query('approved-deploy.sql',body+checks()+history)
    assert actual and actual[0]['policy_schema_exists'] is True
    assert actual[0]['policy_triggers']==13 and actual[0]['history_count']==1
    evidence={'project':PROJECT,'migration':MIGRATION.name,'sha256':digest,
              'authorization':'User requested shared hosted Supabase and deployment of the existing local policy',
              'deployed':True,'rehearsalRolledBack':True,'permanentTestRows':0,
              'checks':['13 triggers','private schema privileges','authorized assessment',
                        'clean text','Vietnamese phrase','bounded separator evasion','feedback context',
                        'SECURITY DEFINER blocked create','clean create subtransaction rollback'],
              'postflight':actual[0],
              'notCovered':['media malware scanning','OCR','image/video moderation','new full local pgTAP run']}
    (OUT/'deployment-result.json').write_text(json.dumps(evidence,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('PASS: reviewed text-policy migration committed on hosted; no permanent smoke business rows.')


if __name__=='__main__': main()
