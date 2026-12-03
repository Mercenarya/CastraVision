"""Approved public-research refresh for exactly two GreenStep workspaces.

No schema, identity, password, role or environment-file changes. New operator-
seeded rows have created_by=NULL rather than impersonating a Marketing Manager.
"""
import argparse
import json
import subprocess
from pathlib import Path

from CastraServices.competitor_research import validate_research

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'docs/UI/audits/2026-12-04/competitor-research'
FIXTURE = ROOT / 'docs/UI/demo/greenstep-public-competitors-20261204.json'
PROJECT = 'oviqgptccjjdaaqxabwv'
WORKSPACES = {
    '947b469d-5355-42ed-9867-b1c4b4a4851a': 'GreenStep Việt Nam',
    '42f901f0-39d5-443b-a951-a10f55e9cddc': 'GreenStep Việt Nam — Demo',
}


def query(filename, sql):
    path = OUT / filename
    path.write_text(sql, encoding='utf-8')
    r = subprocess.run(['rtk','proxy','npx','--yes','supabase@2.121.0','db','query',
                        '--linked','--project-ref',PROJECT,'--file',str(path),'--output','json'],
                       cwd=ROOT,capture_output=True,text=True,encoding='utf-8',timeout=150)
    if r.returncode:
        # Do not print arbitrary upstream errors or request headers.
        raise RuntimeError('Supabase query failed; inspect scoped SQL and CLI connectivity.')
    start = r.stdout.find('{')
    result, _ = json.JSONDecoder().raw_decode(r.stdout[start:])
    return result['rows']


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--apply',action='store_true')
    args = parser.parse_args()
    entries = json.loads(FIXTURE.read_text(encoding='utf-8'))
    assert len(entries) == 4
    for item in entries:
        assert item['research'] == validate_research(item['research'])
    OUT.mkdir(parents=True,exist_ok=True)
    ws_sql = ','.join("'"+w+"'::uuid" for w in WORKSPACES)
    before = query('preflight.sql',f"""SELECT jsonb_build_object(
      'workspaces',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',name))
        FROM public.workspaces WHERE id IN ({ws_sql})),
      'items',(SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.workspace_id,c.keyword),'[]'::jsonb)
        FROM public.competitor_insights c WHERE workspace_id IN ({ws_sql}))
    ) AS result;""")[0]['result']
    if isinstance(before,str): before=json.loads(before)
    assert {w['id']:w['name'] for w in before['workspaces']} == WORKSPACES
    backup = OUT/'before-approved-refresh.json'
    if not backup.exists():
        backup.write_text(json.dumps(before,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    if not args.apply:
        print('Preflight passed: 4 validated public profiles; 2 exact approved workspaces; no writes.')
        return
    payload = json.dumps(entries,ensure_ascii=False)
    assert '$research$' not in payload
    values = ','.join("('"+w+"'::uuid, '"+name.replace("'","''")+"')" for w,name in WORKSPACES.items())
    sql=f"""-- User approved data writes to BOTH GreenStep workspaces on 04 December 2026.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
DO $scope$
BEGIN
  IF (SELECT count(*) FROM (VALUES {values}) wanted(id,name)
      JOIN public.workspaces actual USING(id,name)) <> 2 THEN
    RAISE EXCEPTION 'Approved workspace identity mismatch';
  END IF;
END;
$scope$;
WITH payload AS (SELECT value AS item FROM jsonb_array_elements($research${payload}$research$::jsonb)),
scope AS (SELECT id FROM public.workspaces WHERE id IN ({ws_sql}))
INSERT INTO public.competitor_insights(id,workspace_id,keyword,summary,created_by,created_at)
SELECT gen_random_uuid(),scope.id,payload.item->>'keyword',(payload.item->'research')::text,NULL,now()
FROM payload CROSS JOIN scope
ON CONFLICT (workspace_id,lower(btrim(keyword)))
DO UPDATE SET summary=EXCLUDED.summary
WHERE public.competitor_insights.summary IS DISTINCT FROM EXCLUDED.summary;
DO $verify$
BEGIN
  IF (SELECT count(*) FROM public.competitor_insights c
    JOIN jsonb_array_elements($research${payload}$research$::jsonb) p(item)
      ON lower(btrim(c.keyword))=lower(btrim(p.item->>'keyword'))
    WHERE c.workspace_id IN ({ws_sql}) AND c.summary::jsonb=p.item->'research') <> 8 THEN
    RAISE EXCEPTION 'Public research readback mismatch; transaction must roll back';
  END IF;
END;
$verify$;
COMMIT;
SELECT workspace_id,keyword,id,summary FROM public.competitor_insights
WHERE workspace_id IN ({ws_sql}) ORDER BY workspace_id,keyword;
"""
    after = query('approved-refresh.sql',sql)
    wanted={x['keyword']:x['research'] for x in entries}
    for ws in WORKSPACES:
        found={x['keyword']:json.loads(x['summary']) for x in after
               if x['workspace_id']==ws and x['keyword'] in wanted}
        assert found==wanted
    untouched_before={x['id']:x for x in before['items'] if x['keyword'] not in wanted}
    untouched_after={x['id']:x for x in after if x['keyword'] not in wanted}
    assert set(untouched_before)==set(untouched_after)
    for key,item in untouched_before.items():
        assert item['keyword']==untouched_after[key]['keyword']
        assert item['summary']==untouched_after[key]['summary']
    evidence={'project':PROJECT,'date':'2026-12-04','storage':'public.competitor_insights.summary',
              'authorization':'User explicitly selected both GreenStep workspaces',
              'verified':True,'schema_changed':False,'unrelated_rows_preserved':True,
              'new_rows_author':'NULL: operator-seeded public research, no user impersonation',
              'workspaces':[{'id':ws,'name':name,'sourced_profiles':4,
                             'total_registry_rows':sum(x['workspace_id']==ws for x in after)}
                            for ws,name in WORKSPACES.items()],
              'items':[{'id':x['id'],'workspace_id':x['workspace_id'],'keyword':x['keyword'],
                        'research':json.loads(x['summary'])}
                       for x in after if x['keyword'] in wanted]}
    (OUT/'hosted-readback.json').write_text(json.dumps(evidence,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('PASS: 8 sourced profiles verified in hosted DB (4 per workspace); unrelated rows preserved.')


if __name__=='__main__': main()
