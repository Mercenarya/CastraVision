"""Run the existing rollback-only pgTAP Employee test in its isolated local DB."""
import argparse
import json
import subprocess
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
parser=argparse.ArgumentParser()
parser.add_argument('--suite',choices=['tasks','workflow','brand'],default='tasks')
args=parser.parse_args()
PROJECT='CastraVision-brand-clean-test' if args.suite=='brand' else 'CastraVision-employee-clean-test'
CONTAINER='supabase_db_'+PROJECT
filename={'tasks':'15_employee_tasks.test.sql','workflow':'09_leader_workflows.test.sql','brand':'16_brand_safety_rules.test.sql'}[args.suite]
label=subprocess.run(['docker','inspect','--format','{{index .Config.Labels "com.supabase.cli.project"}}',CONTAINER],capture_output=True,text=True,check=True).stdout.strip()
if label!=PROJECT:
    raise SystemExit('Refusing unexpected local test project')
path=ROOT/'supabase/tests'/filename
sql=path.read_text(encoding='utf-8').strip()
if not sql.lower().startswith('begin;') or not sql.lower().endswith('rollback;'):
    raise SystemExit('Refusing test without explicit transaction and rollback')
result=subprocess.run(['docker','exec','-i',CONTAINER,'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres'],input=sql,capture_output=True,text=True,encoding='utf-8')
tap=[line for line in result.stdout.splitlines() if line.startswith(('ok ','not ok ','1..','#'))]
passed=result.returncode==0 and any(line.startswith('1..') for line in tap) and not any(line.startswith('not ok ') for line in tap)
report={'container':CONTAINER,'file':str(path.relative_to(ROOT)),'rollbackOnly':True,'pass':passed,'passedAssertions':sum(line.startswith('ok ') for line in tap),'tap':tap}
(ROOT/('docs/UI/audits/2026-11-28/employee-local-'+args.suite+'.json')).write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print('\n'.join(tap))
if not passed:
    print('Local SQL check failed; no migrations or reset were performed.')
    if result.returncode: print(result.stderr[-1500:])
    raise SystemExit(1)
