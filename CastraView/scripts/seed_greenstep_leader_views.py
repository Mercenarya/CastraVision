"""Explicit GreenStep-only demo data. Default is read-only preflight.

Reuse private demo identities; never print keys/passwords/tokens or read .env.
Business writes, when requested, must use the existing user-scoped runtime API.
"""
import argparse
import os
import collections
import json
import re
import ctypes
import math
import secrets
import subprocess
import sys
import time
from datetime import date, timedelta
from uuid import UUID, uuid5
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parents[2]
REF = 'oviqgptccjjdaaqxabwv'
WS = '42f901f0-39d5-443b-a951-a10f55e9cddc'
URL = f'https://{REF}.supabase.co'
API = 'http://127.0.0.1:8000/api/'
RUN = 'DEMO-LEADER-GREENSTEP-20261127'
END = date(2026,11,27)
PRIVATE = ROOT/'docs/UI/.tmp/greenstep-leader-20261127.bin'


def protect(value, decrypt=False):
    class Blob(ctypes.Structure):
        _fields_ = [('size',ctypes.c_ulong),('data',ctypes.POINTER(ctypes.c_ubyte))]
    buffer = ctypes.create_string_buffer(value)
    incoming = Blob(len(value),ctypes.cast(buffer,ctypes.POINTER(ctypes.c_ubyte)))
    outgoing = Blob()
    if decrypt:
        ok = ctypes.windll.crypt32.CryptUnprotectData(ctypes.byref(incoming),None,None,None,None,1,ctypes.byref(outgoing))
    else:
        ok = ctypes.windll.crypt32.CryptProtectData(ctypes.byref(incoming),'CastraVision GreenStep demo',None,None,None,1,ctypes.byref(outgoing))
    if not ok:
        raise RuntimeError('Windows credential protection failed')
    try:
        return ctypes.string_at(outgoing.data,outgoing.size)
    finally:
        ctypes.windll.kernel32.LocalFree(outgoing.data)


def request_id(label):
    return str(uuid5(UUID(WS),RUN+':'+label))


class GreenStepSession:
    def __init__(self):
        state = json.loads((Path.home()/'Documents/CastraVision-demo-GreenStep-20261121.json').read_text(encoding='utf-8'))
        if state.get('project') != REF or state.get('workspaceId') != WS:
            raise RuntimeError('Private manifest project/workspace mismatch')
        # Operator-provided process configuration only; never read an environment
        # file or depend on credentials embedded in committed frontend code.
        self.public = (os.environ.get('SUPABASE_PUBLISHABLE_KEY') or os.environ.get('VITE_SUPABASE_PUBLISHABLE_KEY') or os.environ.get('SUPABASE_ANON_KEY') or '').strip()
        if not self.public:
            raise RuntimeError('Set SUPABASE_PUBLISHABLE_KEY in the process environment before running demo scripts')
        self.http = httpx.Client(timeout=45)
        self.tokens = {}
        self.identities = {}
        for label in ['manager','leader','employee']:
            account = state['accounts'][label]
            response = self.http.post(URL+'/auth/v1/token?grant_type=password',headers={'apikey':self.public},json={'email':account['email'],'password':account['password']})
            result = self.checked(response,f'{label} login')
            if result['user']['id'] != account['id']:
                raise RuntimeError(f'{label} identity mismatch')
            self.identities[label] = account['id']
            self.tokens[label] = result['access_token']
        self.state = state
        self.private = json.loads(protect(PRIVATE.read_bytes(),decrypt=True)) if PRIVATE.exists() else {'workspaceId':WS,'accounts':{},'ids':{},'imports':{}}
        if self.private['workspaceId'] != WS:
            raise RuntimeError('Encrypted manifest workspace mismatch')

    def save(self):
        PRIVATE.parent.mkdir(parents=True,exist_ok=True)
        PRIVATE.write_bytes(protect(json.dumps(self.private,ensure_ascii=False).encode('utf-8')))

    def rest(self,actor,table,params):
        return self.checked(self.http.get(URL+'/rest/v1/'+table,headers={'apikey':self.public,'Authorization':'Bearer '+self.tokens[actor]},params=params),f'{actor} scoped {table} read')

    @staticmethod
    def checked(response,label):
        if response.status_code not in (200,201):
            payload = response.json() if response.headers.get('content-type','').startswith('application/json') else {}
            error = payload.get('error',{})
            code = error.get('code','unknown') if isinstance(error,dict) else payload.get('error_code','unknown')
            raise RuntimeError(f'{label}: HTTP {response.status_code}, code {code}')
        return response.json()

    def api(self,actor,path,data=None,method=None):
        for attempt in range(3):
            response = self.http.request(method or ('GET' if data is None else 'POST'),API+path,headers={'Authorization':'Bearer '+self.tokens[actor],'X-Workspace-ID':WS},json=data)
            # This specific failure occurs before any business operation. Never
            # retry arbitrary mutation failures with uncertain outcomes.
            if response.status_code == 503 and response.json().get('error',{}).get('code') == 'AUTH_UNAVAILABLE' and attempt < 2:
                time.sleep(1)
                continue
            return self.checked(response,f'{actor} {path}')
        raise RuntimeError('Authentication service unavailable')

    def wf(self,actor,command,data=None):
        if command == 'import':
            return self.checked(self.http.post(URL+'/rest/v1/rpc/leader_workflow',headers={'apikey':self.public,'Authorization':'Bearer '+self.tokens[actor]},json={'p_workspace_id':WS,'p_command':command,'p_data':data or {}}),'User-scoped import RPC')
        return self.api(actor,'leader/'+command+'/',data or {})

    def preflight(self):
        contexts = {who:self.wf(who,'context') for who in ['manager','leader','employee']}
        for who,role in [('manager','admin'),('leader','manager'),('employee','member')]:
            value = contexts[who]
            if value['workspace']['id'] != WS or value['role'] != role or value['actor']['id'] != self.identities[who]:
                raise RuntimeError(f'{who} verified context mismatch')
        if 'GreenStep' not in contexts['manager']['workspace']['name']:
            raise RuntimeError('Workspace is not the expected GreenStep business')
        campaigns = self.wf('leader','campaigns',{'limit':100})
        proposals = self.wf('leader','proposals',{'limit':100})
        summary = self.api('leader','employee/summary/',{})
        people = self.api('manager','workspace/personnel/?tab=members&limit=50')
        members = people.get('items',[])
        analytics = self.wf('leader','analytics')
        return {
            'project':REF,'workspaceId':WS,'workspaceName':contexts['manager']['workspace']['name'],
            'verifiedRoles':{who:context['role'] for who,context in contexts.items()},
            'teams':contexts['leader']['teams'],
            'memberCount':people.get('total',len(members)),
            'roleCounts':dict(collections.Counter(m.get('role','unknown') for m in members)),
            'campaignCount':campaigns['total'],'campaigns':[{'id':c['id'],'name':c['name'],'teamId':c['team_id'],'currency':c['currency'],'channels':c['channels']} for c in campaigns['items']],
            'taskSummary':summary,'proposalCount':proposals['total'],
            'proposalStatesInLoadedPage':dict(collections.Counter(p['status'] for p in proposals['items'])),
            'currentAnalytics':{k:analytics.get(k) for k in ['from','to','currency','rowCount','spend','revenue','conversions','roas','cpa']},
            'note':'Read-only hosted preflight. No roles, accounts, memberships or business rows changed.',
        }

    def create_demo_accounts(self,teams):
        saved = self.private['accounts']
        needed = ['leader_b','employee_3','employee_4','employee_5','employee_6']
        specs = {
            'leader_b':('manager','Leader B — GreenStep DEMO',[teams['research']]),
            'employee_3':('member','Employee 3 — GreenStep DEMO',[teams['content']]),
            'employee_4':('member','Employee 4 — GreenStep DEMO',[teams['content']]),
            'employee_5':('member','Employee 5 — GreenStep DEMO',[teams['ads']]),
            'employee_6':('member','Employee 6 — GreenStep DEMO',[teams['research']]),
        }
        service = None
        if any(not saved.get(label,{}).get('passwordSetup') for label in needed):
            command = subprocess.run(['npx.cmd','--yes','supabase@2.121.0','projects','api-keys','--project-ref',REF,'-o','json'],capture_output=True,text=True,encoding='utf-8',timeout=90)
            if command.returncode:
                raise RuntimeError('Management connection unavailable for the five approved new demo identities')
            service = next(k['api_key'] for k in json.loads(command.stdout) if k.get('name') == 'service_role')
        for label in needed:
            role,name,team_ids = specs[label]
            account = saved.setdefault(label,{'email':f'greenstep.{label}.20261127@castravision.test','password':secrets.token_urlsafe(24)+'aA1!','role':role,'name':name})
            self.save()
            if not account.get('id'):
                # Only newly requested demo identities use Auth admin provisioning.
                created = self.checked(self.http.post(URL+'/auth/v1/admin/users',headers={'apikey':service,'Authorization':'Bearer '+service},json={'email':account['email'],'password':secrets.token_urlsafe(32)+'aA1!','email_confirm':True,'user_metadata':{'full_name':name,'demo_run':RUN}}),'Create new demo identity')
                account['id'] = created['id']
                self.save()
            if not account.get('passwordSetup'):
                self.checked(self.http.put(URL+'/auth/v1/admin/users/'+account['id'],headers={'apikey':service,'Authorization':'Bearer '+service},json={'password':account['password']}),'Complete new demo password setup')
                account['passwordSetup'] = True
                self.save()
            login = self.checked(self.http.post(URL+'/auth/v1/token?grant_type=password',headers={'apikey':self.public},json={'email':account['email'],'password':account['password']}),'New demo login')
            if login['user']['id'] != account['id']:
                raise RuntimeError('New demo identity mismatch')
            self.tokens[label] = login['access_token']
            self.identities[label] = account['id']
            # A resumed run verifies existing demo access without reassigning
            # memberships or emitting unnecessary role-change audit events.
            try:
                context = self.wf(label,'context')
            except RuntimeError:
                context = None
            if context and context['role'] == role and {t['id'] for t in context['teams']} == set(team_ids):
                print(f'Existing requested demo {label}; login, role and Team verified',flush=True)
                continue
            self.checked(self.http.post(URL+'/rest/v1/profiles',headers={'apikey':self.public,'Authorization':'Bearer '+self.tokens[label],'Prefer':'resolution=merge-duplicates,return=representation'},json={'id':account['id'],'full_name':name}),'Own demo display profile')
            session = self.api(label,'auth/session/')
            if not any(m['workspace_id'] == WS for m in session['memberships']):
                invitation = self.api('manager','workspace/invitations/',{'email':account['email'],'role':role})
                self.api(label,f'onboarding/invitations/{invitation["id"]}/accept/',{})
            self.api('manager',f'workspace/members/{account["id"]}/',{'role':role,'teamIds':team_ids},method='PATCH')
            context = self.wf(label,'context')
            if context['role'] != role or {t['id'] for t in context['teams']} != set(team_ids):
                raise RuntimeError('New demo Team/role verification failed')
            print(f'Provisioned requested demo {label}; role and Team verified',flush=True)

    def apply(self,accounts=False):
        print('Verifying GreenStep scope and current data before resuming demo writes',flush=True)
        report = self.preflight()
        team_list = report['teams']
        def team(fragment):
            matches = [t['id'] for t in team_list if fragment in t['name']]
            if len(matches) != 1:
                raise RuntimeError('GreenStep Team identity is ambiguous')
            return matches[0]
        teams = {'content':team('Nội dung'),'ads':team('Quảng cáo'),'research':team('Nghiên cứu')}
        if accounts:
            self.create_demo_accounts(teams)
        campaign = self.wf('leader','create_campaign',{'teamId':teams['content'],'name':RUN+' — Eco đa kênh','budget':90000000,'currency':'VND','channels':['Meta','Google Ads','TikTok'],'requestId':request_id('campaign')})
        self.private['ids']['campaign'] = campaign['id']; self.save()
        target = [c for c in report['campaigns'] if 'demo' in c['name'].lower() and c['currency'] == 'VND']
        if campaign['id'] not in {c['id'] for c in target}:
            target.append({'id':campaign['id'],'name':campaign['name'],'currency':'VND','channels':campaign['channels']})
        imported = []
        raw_columns = 'id,record_date,channel,spend,revenue,conversions,source_filename,campaigns!inner(currency)'
        # Preflight the exact RLS-protected REST read used by the frontend.
        self.rest('leader','campaign_performance',{'select':raw_columns,'workspace_id':'eq.'+WS,'campaigns.currency':'eq.VND','limit':'1'})
        mapping = {'Meta':'facebook','Google Ads':'google','TikTok':'tiktok'}
        for ci,c in enumerate(target):
            filename = f'DEMO_SYNTHETIC_GreenStep_Leader_20261127_{c["id"][:8]}.csv'
            saved_rows = self.private['imports'].get(c['id'])
            if saved_rows:
                rows = saved_rows['rows']
            else:
                existing = self.rest('leader','campaign_performance',{'select':'record_date,channel','workspace_id':'eq.'+WS,'campaign_id':'eq.'+c['id'],'metric_provenance':'eq.observed','record_date':'gte.'+(END-timedelta(days=29)).isoformat(),'limit':'1000'})
                cells = {(r['record_date'],r['channel']) for r in existing}
                rows = []
                for n in range(30):
                    day = (END-timedelta(days=29-n)).isoformat()
                    for channel in c['channels']:
                        raw_channel = mapping[channel]
                        if (day,raw_channel) in cells:
                            continue
                        channel_index = list(mapping).index(channel)
                        impressions = 14000+channel_index*2300+n*340+ci*500
                        clicks = int(impressions*(.024+.003*channel_index))+n%13
                        conversions = 0 if n == 0 else 10+channel_index*3+n%5
                        spend = 180000+channel_index*30000+int(25000*math.sin(n*.6+channel_index))+n*1500
                        rows.append({'record_date':day,'channel':raw_channel,'spend':spend,'impressions':impressions,'clicks':clicks,'conversions':conversions,'revenue':conversions*(65000+(2-channel_index)*10000)})
                self.private['imports'][c['id']] = {'filename':filename,'rows':rows}; self.save()
            if rows:
                result = self.wf('leader','import',{'campaignId':c['id'],'batchId':request_id('import:'+c['id']),'filename':filename,'rows':rows})
                imported.append({'campaignId':c['id'],'rows':len(rows),'batchId':result['batchId'],'reused':result.get('reused',False)})
                print(f'Imported/read-back demo batch: {len(rows)} rows; reused={result.get("reused",False)}',flush=True)

        # New proposals/tasks use deterministic request IDs; old records are untouched.
        def once(label,actor,kind,title,payload,submit=True,campaign_id=None):
            if label in self.private['ids']:
                return self.wf(actor,'proposal',{'id':self.private['ids'][label]})
            value = self.wf(actor,'submit',{'campaignId':campaign_id or campaign['id'],'kind':kind,'title':title,'payload':payload,'requestId':request_id(label),'submit':submit})
            self.private['ids'][label] = value['id']; self.save()
            return value
        def decision(actor,p,verb,label,note):
            return self.wf(actor,'decide',{'id':p['id'],'decision':verb,'expectedVersion':p['version'],'note':note,'requestId':request_id(label)})
        strategy = once('strategy','manager','strategy',RUN+' — Chiến lược Eco',{'provider':'deterministic-fallback','strategy':{'budget_allocation':[{'channel':'Meta','percentage':34},{'channel':'Google Ads','percentage':33},{'channel':'TikTok','percentage':33}],'message':'DEMO: GreenStep Eco cho nhịp sống đô thị','segment':'Khách hàng giả định 22–35 tuổi','rationale':'Dữ liệu minh họa đồ án, không phải dự báo AI.'}})
        if strategy['status'] == 'pending':
            strategy = decision('manager',strategy,'approve','strategy-approve','DEMO: Marketing Manager tự duyệt chiến lược theo quy tắc đã chốt.')
        for i in range(4):
            label = f'content-{i}'
            payload = {'hook':'Khám phá GreenStep Eco cho mỗi bước chân thành thị.','headline':f'GreenStep Eco — Nội dung DEMO {i+1}','body':'DEMO/SYNTHETIC dùng cho đồ án. Điều kiện áp dụng: nội dung minh họa, chưa phát hành quảng cáo.','cta':'Khám phá bộ sưu tập','channel':['Meta','Google Ads','TikTok','Meta'][i],'source':'template','strategyId':strategy['id']}
            proposal = once(label,'employee','ad_content',RUN+f' — Nội dung {i+1}',payload,submit=i!=0)
            if i == 2:
                revised_headline = 'GreenStep Eco — Đã sửa theo phản hồi DEMO'
                if proposal['status'] == 'pending' and proposal['payload']['headline'] != revised_headline:
                    proposal = decision('leader',proposal,'revision',label+'-revision','DEMO: bổ sung phạm vi điều kiện áp dụng và sửa tiêu đề.')
                if proposal['status'] == 'revision_requested' and proposal['payload']['headline'] != revised_headline:
                    proposal = self.wf('employee','revise',{'id':proposal['id'],'expectedVersion':proposal['version'],'payload':{**payload,'headline':revised_headline},'note':'DEMO: nhân viên đã chỉnh sửa theo phản hồi Leader.'})
                if proposal['status'] in ('draft','revision_requested') and proposal['payload']['headline'] == revised_headline:
                    proposal = decision('employee',proposal,'submit',label+'-resubmit','DEMO: gửi lại sau chỉnh sửa.')
                if proposal['status'] == 'pending' and proposal['payload']['headline'] == revised_headline:
                    proposal = decision('leader',proposal,'approve',label+'-approve','DEMO: nội dung chỉnh sửa đáp ứng guideline.')
            if i == 3 and proposal['status'] == 'pending':
                proposal = decision('leader',proposal,'reject',label+'-reject','DEMO: thông điệp chưa phù hợp định hướng chiến dịch.')
            task = self.api('leader','employee/create/',{'campaignId':campaign['id'],'assigneeId':self.identities['employee'],'title':RUN+f' — Nhiệm vụ {i+1}','description':'DEMO đồ án: soạn nội dung, kiểm tra Brand Safety, gửi duyệt và cập nhật tiến độ.','dueAt':('2026-11-25' if i==3 else '2026-12-03')+'T10:00:00+07:00','requestId':request_id('task:'+label)})
            wanted = ['todo','in_progress','completed','blocked'][i]
            if task['status'] != wanted or task.get('proposal_id') != proposal['id']:
                self.api('employee','employee/update/',{'id':task['id'],'expectedVersion':task['version'],'status':wanted,'proposalId':proposal['id']})
            self.private['ids']['task:'+label] = task['id']; self.save()
        once('budget','leader','budget_proposal',RUN+' — Phân bổ ngân sách',{'totalBudget':90000000,'allocations':[{'channel':'Meta','current':30000000,'proposed':27000000},{'channel':'Google Ads','current':30000000,'proposed':33000000},{'channel':'TikTok','current':30000000,'proposed':30000000}]})
        if accounts:
            for label in ['employee_3','employee_4','employee_5','employee_6']:
                if label in ('employee_3','employee_4'):
                    cid = campaign['id']
                else:
                    team_id = teams['ads' if label == 'employee_5' else 'research']
                    matches = [c for c in report['campaigns'] if c['teamId'] == team_id and 'demo' in c['name'].lower()]
                    if len(matches) != 1:
                        raise RuntimeError('Demo assignment campaign is ambiguous')
                    cid = matches[0]['id']
                p = once(label+'-proposal',label,'ad_content',RUN+' — '+label,{'hook':'GreenStep Eco đồng hành cùng nhịp sống của bạn.','headline':'Khám phá GreenStep Eco — DEMO','body':'DEMO đồ án. Điều kiện áp dụng: chưa xuất bản và không phải quảng cáo thật.','cta':'Tìm hiểu thêm','channel':'Meta','source':'manual'},campaign_id=cid)
                task = self.api('leader','employee/create/',{'campaignId':cid,'assigneeId':self.identities[label],'title':RUN+' — '+label,'description':'DEMO: nhân sự mới nhận nhiệm vụ và gửi đề xuất để Leader kiểm tra.','dueAt':'2026-12-05T10:00:00+07:00','requestId':request_id('task:'+label)})
                if task.get('proposal_id') != p['id']:
                    self.api(label,'employee/update/',{'id':task['id'],'expectedVersion':task['version'],'status':'in_progress','proposalId':p['id']})
                self.private['ids']['task:'+label] = task['id']; self.save()
        after = self.preflight()
        raw = self.rest('leader','campaign_performance',{'select':raw_columns,'workspace_id':'eq.'+WS,'campaigns.currency':'eq.VND','record_date':'gte.'+(END-timedelta(days=29)).isoformat(),'limit':'1000'})
        checks = {'rawRowsReadableWithLeaderJWT':len(raw),'dailyDates':len({r['record_date'] for r in raw}),'demoRows':sum('DEMO' in (r['source_filename'] or '').upper() for r in raw),'zeroConversionRows':sum(r['conversions']==0 for r in raw),'imported':imported,'newRecordIds':self.private['ids'],'after':after}
        if accounts:
            denied = self.http.post(API+'leader/campaign/',headers={'Authorization':'Bearer '+self.tokens['leader_b'],'X-Workspace-ID':WS},json={'id':campaign['id']})
            checks['secondLeaderCannotReadOtherTeamCampaign'] = denied.status_code in (403,404)
            outside = self.rest('leader_b','campaign_performance',{'select':'id','workspace_id':'eq.'+WS,'campaign_id':'eq.'+campaign['id'],'limit':'1'})
            checks['secondLeaderRLSCannotReadOtherTeamPerformance'] = outside == []
            if not checks['secondLeaderCannotReadOtherTeamCampaign']:
                raise RuntimeError('Second Leader scope verification failed')
            if not checks['secondLeaderRLSCannotReadOtherTeamPerformance']:
                raise RuntimeError('Second Leader direct RLS scope verification failed')
        path = ROOT/'docs/UI/audits/2026-11-27/greenstep-leader-hosted-seed.json'
        path.write_text(json.dumps(checks,ensure_ascii=False,indent=2),encoding='utf-8')
        return checks


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--confirm-workspace',required=True,choices=[WS])
    parser.add_argument('--apply',action='store_true')
    parser.add_argument('--create-approved-accounts',action='store_true')
    parser.add_argument('--show-demo-logins',action='store_true')
    args = parser.parse_args()
    if args.show_demo_logins:
        saved = json.loads(protect(PRIVATE.read_bytes(),decrypt=True))
        for account in saved['accounts'].values():
            print(f'Role: {account["role"]}\nEmail: {account["email"]}\nPassword: {account["password"]}\n')
        return
    session = GreenStepSession()
    report = session.apply(accounts=args.create_approved_accounts) if args.apply else session.preflight()
    path = ROOT/('docs/UI/audits/2026-11-27/greenstep-leader-apply-result.json' if args.apply else 'docs/UI/audits/2026-11-27/greenstep-leader-live-preflight.json')
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(report,ensure_ascii=False,indent=2))


if __name__ == '__main__':
    if hasattr(sys.stdout,'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    try:
        main()
    except Exception as error:
        print(f'GreenStep operation stopped: {type(error).__name__}: {error}')
        raise SystemExit(1) from None
