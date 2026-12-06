"""Real existing demo JWT checks after approved text-policy hosted cutover.

No .env, credential exports, new users, emails or accepted business writes.
"""
import base64
import json
import os
import re
from pathlib import Path

import httpx

ROOT=Path(__file__).resolve().parents[3]
OUT=ROOT/'docs/UI/audits/2026-12-04/content-policy-hosted'
WORKSPACE='484517cd-6487-4bc9-9808-390033672e49'
URL='https://oviqgptccjjdaaqxabwv.supabase.co'


def public_key(client):
    key=(os.environ.get('SUPABASE_PUBLISHABLE_KEY') or os.environ.get('VITE_SUPABASE_PUBLISHABLE_KEY') or '').strip()
    if key: return key
    # Read only the publicly served frontend configuration, never an environment file.
    module=client.get('http://127.0.0.1:5173/src/lib/supabase.js')
    module.raise_for_status()
    match=re.search(r'sb_publishable_[A-Za-z0-9_-]+',module.text)
    if match: return match.group()
    for token in re.findall(r'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+',module.text):
        part=token.split('.')[1]
        try: claims=json.loads(base64.urlsafe_b64decode(part+'='*(-len(part)%4)))
        except (ValueError,UnicodeDecodeError): continue
        if claims.get('role')=='anon': return token
    raise RuntimeError('No public client configuration found; do not print or request private keys')


def main():
    path=ROOT.parent/'CastraVision-demo-logins-20261108-d45251.txt'
    pairs=dict(re.findall(r'Email: ([^\r\n]+)\r?\nPassword: ([^\r\n]+)',path.read_text(encoding='utf-8')))
    platform=next((x for x in pairs if 'systemadmin.demo@' in x),None)
    targets=[('Marketing Manager','marketing.manager.demo@castravision.test',WORKSPACE),
             ('Leader','leader.demo@castravision.test',WORKSPACE),
             ('Employee','employee.demo@castravision.test',WORKSPACE)]
    if platform: targets.append(('System Admin',platform,None))
    checks=[]
    with httpx.Client(timeout=60) as client:
        key=public_key(client)
        for role,email,workspace in targets:
            login=client.post(URL+'/auth/v1/token?grant_type=password',headers={'apikey':key},
                              json={'email':email,'password':pairs[email]})
            if login.status_code!=200:
                raise RuntimeError(f'{role} login failed; credentials/response body suppressed')
            token=login.json()['access_token']
            headers={'apikey':key,'Authorization':'Bearer '+token}
            for label,text,expected in [('clean','Comfortable shoes for everyday use.',False),
                                        ('blocked','đồ ngu',True),('separator','F.U.C.K Y.O.U',True)]:
                response=client.post(URL+'/rest/v1/rpc/assess_content_policy',headers=headers,
                    json={'p_workspace_id':workspace,'p_fields':{'body':text},'p_context':'content'})
                assert response.status_code==200,(role,label,response.status_code)
                decision=response.json()['decision']
                assert (decision=='block')==expected,(role,label,decision)
                checks.append({'role':role,'case':label,'http':response.status_code,'decision':decision})
            if role=='Marketing Manager':
                app_headers={'Authorization':'Bearer '+token,'X-Workspace-ID':WORKSPACE}
                api='http://127.0.0.1:8000/api/'
                before=client.get(api+'workspace/teams/',headers=app_headers)
                assert before.status_code==200
                blocked=client.post(api+'workspace/teams/',headers=app_headers,json={'name':'QA đồ ngu hosted blocked'})
                assert blocked.status_code==422,('Blocked API HTTP',blocked.status_code)
                assert blocked.json().get('error',{}).get('code')=='CONTENT_POLICY_BLOCKED'
                after=client.get(api+'workspace/teams/',headers=app_headers)
                assert after.status_code==200 and before.json()==after.json()
                checks.append({'role':role,'case':'Real Django team create blocked and registry unchanged',
                               'http':422,'error':'CONTENT_POLICY_BLOCKED','permanentRows':0})
    evidence={'project':URL,'workspaceId':WORKSPACE,'roleCount':len(targets),'checks':checks,
              'verification':'Real existing Supabase Auth JWTs and hosted Data API; real Django HTTP for blocked Manager write',
              'notClaimed':'No browser E2E, universal moderation, malware, OCR or image/video scanning'}
    (OUT/'real-jwt-api-verification.json').write_text(json.dumps(evidence,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(f'PASS: {len(targets)} real JWT roles; clean/block/separator assertions; Django HTTP 422 and unchanged Team registry.')


if __name__=='__main__': main()
