"""Apply only the explicitly approved strict safety migration, with transactional rehearsal."""
import argparse
import hashlib
import json
import subprocess
import re
import sqlparse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
PROJECT = 'oviqgptccjjdaaqxabwv'
VERSION = '20261211104714'
OUT = ROOT / 'docs/UI/audits/2026-12-11-content-safety'
MIGRATION = ROOT / f'supabase/migrations/{VERSION}_content_safety_fail_closed.sql'


def query(name, sql):
    path = OUT / (name + '.sql')
    path.write_text(sql, encoding='utf-8')
    result = subprocess.run(['rtk', 'proxy', 'npx.cmd', '--yes', 'supabase@2.121.0', 'db', 'query',
        '--linked', '--project-ref', PROJECT, '--file', str(path), '--output', 'json'],
        cwd=ROOT, capture_output=True, encoding='utf-8', timeout=180)
    if result.returncode:
        raise RuntimeError('Hosted operation failed: ' + name + '; raw diagnostic withheld, no credentials printed.')
    payload, _ = json.JSONDecoder().raw_decode(result.stdout[result.stdout.find('{'):])
    rows = payload['rows']
    (OUT / (name + '.json')).write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding='utf-8')
    return rows


CHECKS = """
do $verify$
begin
 if content_policy_private.evaluate('{"body":"đmm ngu cc"}',null,'content')->>'decision'<>'block'
 or content_policy_private.evaluate('{"note":"đmm"}',null,'feedback')->>'decision'<>'block'
 or content_policy_private.evaluate('{"body":"Các nguồn dữ liệu công khai"}',null,'content')->>'decision'='block'
 or content_policy_private.evaluate('{"body":"Clean"}',null,'content')->>'policyVersion'<>'1.1.0'
 then raise exception 'STRICT_POLICY_CHECK_FAILED';end if;
 if (select count(*) from pg_trigger where tgname='zz_content_feedback' and not tgisinternal)<>2
 or has_function_privilege('authenticated','public.media_worker_readiness()','EXECUTE')
 or not has_function_privilege('media_worker','public.media_worker_readiness()','EXECUTE')
 or has_function_privilege('authenticated','content_policy_private.evaluate_v1(jsonb,jsonb,text)','EXECUTE')
 then raise exception 'STRICT_PRIVILEGE_CHECK_FAILED';end if;
 if not media_private.has_external_media('{"mediaAssets":[{"previewDataUrl":"data:image/png;base64,AA=="}]}')
 then raise exception 'INLINE_MEDIA_CHECK_FAILED';end if;
end $verify$;
"""


def pgtap_sql(source):
    statements = []
    for statement in sqlparse.split(source):
        if re.match(r'\s*select\s+\*\s+from\s+finish\(', statement, re.I):
            continue
        if re.match(r'\s*rollback\s*;', statement, re.I):
            continue
        if re.match(r'\s*select\s+(?:is|ok|has_\w+|throws_ok|lives_ok)\s*\(', statement, re.I):
            statement = 'insert into pg_temp.safety_tap_log(line) ' + statement
        statements.append(statement)
    sql = '\n'.join(statements)
    sql = sql.replace('begin;', 'begin;\ncreate temp table safety_tap_log(line text);\ngrant all on safety_tap_log to authenticated,media_worker;', 1)
    return sql + """
select jsonb_build_object('passed',(select count(*) from safety_tap_log where line ~ '^ok '),
 'failed',coalesce((select jsonb_agg(line) from safety_tap_log where line ~ '^not ok '),'[]'::jsonb)) as safety_test_summary;
rollback;
"""


def hosted_media_fixture(source):
    # Never let a hosted QA dispatcher claim a real queued upload. Seed only the
    # transaction's own asset lease. Global claim concurrency is exercised locally.
    source = source.replace("insert into media_state values('job',public.media_claim_job('local-test'));", """
reset role;
update public.media_scan_jobs set lease_token=gen_random_uuid(),lease_until=now()+interval '180 seconds',worker_id='hosted-qa-rollback',attempts=1
 where asset_id=(select (v->>'id')::uuid from media_state where k='asset');
update public.media_assets set state='scanning',policy_revision=media_private.policy_revision(workspace_id)
 where id=(select (v->>'id')::uuid from media_state where k='asset');
insert into media_state select 'job',jsonb_build_object('jobId',id,'leaseToken',lease_token,'state','scanning')
 from public.media_scan_jobs where asset_id=(select (v->>'id')::uuid from media_state where k='asset');
set local role media_worker;
""")
    source = '\n'.join(line for line in source.splitlines() if "'worker claims atomically'" not in line and "'second worker cannot claim" not in line)
    if "media_claim_job('local-test')" in source or "media_claim_job('second')" in source:
        raise RuntimeError('Hosted fixture still contains an unscoped worker claim')
    return source


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--confirm', required=True, choices=[PROJECT])
    parser.add_argument('--apply', action='store_true')
    parser.add_argument('--verify-only', action='store_true')
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    pre = query('hosted-verify-preflight' if args.verify_only else 'hosted-preflight', """begin read only;
select jsonb_build_object(
 'version',content_policy_private.evaluate('{"body":"Probe"}',null,'prose')->>'policyVersion',
 'historyCount',(select count(*) from supabase_migrations.schema_migrations where version='20261211104714'),
 'aliasExists',to_regprocedure('content_policy_private.evaluate_v1(jsonb,jsonb,text)') is not null,
 'functions',(select jsonb_agg(jsonb_build_object('signature',p.oid::regprocedure::text,'definition',pg_get_functiondef(p.oid))) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where (n.nspname='content_policy_private' and p.proname='evaluate') or (n.nspname='media_private' and p.proname in ('policy_revision','has_external_media','guard_proposal_assets')))
) as result;
rollback;""")[0]['result']
    if args.verify_only and (pre['historyCount'] != 1 or pre['version'] != '1.1.0'):
        raise RuntimeError('Expected strict policy deployment before verify-only')
    if not args.verify_only and (pre['historyCount'] or pre['aliasExists'] or pre['version'] != '1.0.0'):
        raise RuntimeError('Unexpected existing/partial rollout; inspect before applying.')
    source = MIGRATION.read_text(encoding='utf-8')
    body = source.strip().removeprefix('begin;').removesuffix('commit;')
    prefix = "begin; set local lock_timeout='5s'; set local statement_timeout='60s';\n"
    if not args.verify_only:
        query('hosted-rehearsal-rollback', prefix + body + CHECKS + '\nrollback; select true as rehearsal_rolled_back;')
        print('PASS hosted migration rehearsal and rollback')
    if not args.apply and not args.verify_only:
        return
    tag = '$strict_safety_source$'
    if tag in source:
        raise RuntimeError('Unexpected SQL delimiter')
    history = f"insert into supabase_migrations.schema_migrations(version,name,statements) values('{VERSION}','content_safety_fail_closed',array[{tag}{source}{tag}]);"
    if not args.verify_only:
        query('hosted-approved-apply', prefix + body + CHECKS + history + '\ncommit; select true as applied;')
    query('hosted-postflight', 'begin read only;\n' + CHECKS + "select '1.1.0' as verified_policy_version; rollback;")
    results = []
    for name in ('17_content_policy.test.sql', '18_media_safety.test.sql', '19_content_safety_floor.test.sql'):
        test_source = (ROOT / 'supabase/tests' / name).read_text(encoding='utf-8')
        if name == '18_media_safety.test.sql':
            test_source = hosted_media_fixture(test_source)
        rows = query('hosted-' + name.removesuffix('.sql'), pgtap_sql(test_source))
        summary = rows[0]['safety_test_summary']
        failures = summary['failed']
        count = summary['passed']
        results.append({'test': name, 'passed': count, 'failed': bool(failures), 'transaction': 'rolled_back'})
        if failures or count == 0:
            raise RuntimeError('Hosted pgTAP check failed; keep media quarantined and inspect evidence.')
    result = {'project': PROJECT, 'migration': VERSION, 'sha256': hashlib.sha256(source.encode()).hexdigest(),
        'applied': True, 'policyVersion': '1.1.0', 'tests': results, 'centralWorkerConfigured': False}
    (OUT / 'hosted-rollout-result.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
    print(json.dumps(result))


if __name__ == '__main__':
    main()
