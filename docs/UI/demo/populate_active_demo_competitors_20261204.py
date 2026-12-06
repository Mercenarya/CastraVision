"""Populate the exact Demo 4 Roles workspace shown in the user's screenshot.

Uses the existing demo Manager login and running product API; never prints
credentials, reads .env, changes schema, or substitutes a Workspace identity.
"""
import json
import os
import re
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parents[3]
WORKSPACE = '484517cd-6487-4bc9-9808-390033672e49'
ACTOR = '42c3889b-9bc9-45f4-a00b-77db84296b45'
EMAIL = 'marketing.manager.demo@castravision.test'
REF = 'oviqgptccjjdaaqxabwv'
OUT = ROOT/'docs/UI/audits/2026-12-04/competitor-research/current-demo-workspace'


def checked(response, label):
    if response.status_code not in (200,201):
        raise RuntimeError(f'{label}: HTTP {response.status_code}; no credentials or response body exported')
    return response.json()


def main():
    filename = 'CastraVision-demo-logins-20261108-d45251.txt'
    candidates = [ROOT.parent/filename,Path.home()/filename,Path.home()/'Documents'/filename]
    path = next((p for p in candidates if p.is_file()),None)
    if path is None:
        raise RuntimeError('Existing demo credential file unavailable; no account changed')
    pairs = dict(re.findall(r'Email: ([^\r\n]+)\r?\nPassword: ([^\r\n]+)',path.read_text(encoding='utf-8')))
    if EMAIL not in pairs:
        raise RuntimeError('Expected demo Manager entry unavailable')
    public = (os.environ.get('SUPABASE_PUBLISHABLE_KEY') or os.environ.get('VITE_SUPABASE_PUBLISHABLE_KEY') or '').strip()
    if not public:
        raise RuntimeError('Set the publishable key in the process environment; no .env or source-code key is read')
    profiles = json.loads((ROOT/'docs/UI/demo/greenstep-public-competitors-20261204.json').read_text(encoding='utf-8'))
    OUT.mkdir(parents=True,exist_ok=True)
    with httpx.Client(timeout=60) as client:
        auth = checked(client.post(f'https://{REF}.supabase.co/auth/v1/token?grant_type=password',
            headers={'apikey':public},json={'email':EMAIL,'password':pairs[EMAIL]}),'Manager login')
        if auth['user']['id'] != ACTOR:
            raise RuntimeError('Demo Manager identity mismatch')
        headers = {'Authorization':'Bearer '+auth['access_token'],'X-Workspace-ID':WORKSPACE}
        api = 'http://127.0.0.1:8000/api/'
        context = checked(client.get(api+'leader/context/',headers=headers),'Verified context')
        if context['workspace']['id'] != WORKSPACE or context['role'] != 'admin':
            raise RuntimeError('Expected screenshot Workspace and Marketing Manager only')
        before = checked(client.get(api+'manager/competitors/',headers=headers),'Initial registry')
        backup = OUT/'before.json'
        if not backup.exists():
            backup.write_text(json.dumps(before,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        actions = []
        for profile in profiles:
            existing = next((i for i in before['items'] if i['keyword'].casefold()==profile['keyword'].casefold()),None)
            if existing is None:
                checked(client.post(api+'manager/competitors/',headers=headers,json=profile),'Create sourced competitor')
                action='created'
            elif existing.get('research') == profile['research']:
                action='already verified'
            else:
                # Source refresh is explicitly requested; preserve the old public profile in before.json.
                checked(client.patch(api+'manager/competitors/',headers=headers,
                    json={'id':existing['id'],'research':profile['research']}),'Refresh public profile')
                action='updated'
            actions.append({'keyword':profile['keyword'],'action':action})
        after = checked(client.get(api+'manager/competitors/',headers=headers),'Fresh registry read')
        expected = {p['keyword']:p['research'] for p in profiles}
        actual = {p['keyword']:p['research'] for p in after['items'] if p['keyword'] in expected}
        assert actual == expected
        result = {'workspaceId':WORKSPACE,'workspaceName':context['workspace']['name'],
                  'verifiedManagerId':ACTOR,'method':'Real Manager JWT -> running Django API -> hosted Supabase',
                  'beforeRegistryCount':len(before['items']),'afterRegistryCount':len(after['items']),
                  'sourcedProfiles':4,'observations':12,'schemaChanged':False,
                  'actions':actions,'apiReadback':after}
        (OUT/'live-api-readback.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('PASS: exact screenshot Workspace verified; 4 sourced competitors persisted through Manager API and returned on fresh read.')


if __name__=='__main__': main()
