"""Read-back, rule-provider and denied-access checks using demo user JWTs."""
import importlib.util
import json
from pathlib import Path

spec=importlib.util.spec_from_file_location('base',Path(__file__).with_name('seed_greenstep_leader_views.py'))
base=importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)

def verify():
    s=base.GreenStepSession()
    run=json.loads(base.protect((base.ROOT/'docs/UI/.tmp/greenstep-employee-20261128.bin').read_bytes(),decrypt=True))
    if run.get('workspaceId')!=base.WS: raise RuntimeError('Wrong workspace')
    ids=run['ids']
    for who in ['employee_3','employee_6']:
        account=s.private['accounts'][who]
        login=s.checked(s.http.post(base.URL+'/auth/v1/token?grant_type=password',headers={'apikey':s.public},json={'email':account['email'],'password':account['password']}),'Verify demo login')
        if login['user']['id']!=account['id']: raise RuntimeError('Actor mismatch')
        s.tokens[who]=login['access_token']
    checks={}
    def denied(label,actor,path,data):
        response=s.http.post(base.API+path,headers={'Authorization':'Bearer '+s.tokens[actor],'X-Workspace-ID':base.WS},json=data)
        checks[label]={'status':response.status_code,'pass':response.status_code in [403,404]}
        if not checks[label]['pass']: raise RuntimeError('Denied-access check failed: '+label)
    denied('otherEmployeeCannotReadPrivateDraft','employee_3','leader/proposal/',{'id':ids['content-0']})
    denied('otherEmployeeCannotReadAssignedTask','employee_3','employee/task/',{'id':ids['task-0']})
    denied('researchEmployeeCannotReadContentCampaign','employee_6','leader/campaign/',{'id':ids['campaign']})
    private_rows=s.rest('employee_3','approvals',{'select':'id','id':'eq.'+ids['content-0']})
    campaign_rows=s.rest('employee_6','campaigns',{'select':'id','id':'eq.'+ids['campaign']})
    checks['directRlsPrivateDraftHidden']=private_rows==[]
    checks['directRlsOtherTeamCampaignHidden']=campaign_rows==[]
    p=s.wf('employee','proposal',{'id':ids['content-2']})
    denied('employeeCannotApproveOwnSubmission','employee','leader/decide/',{'id':p['id'],'decision':'approve','expectedVersion':p['version'],'note':'DEMO negative authorization test','requestId':'56b66c4c-b91f-4a8f-8ad7-a626308c6672'})
    checks['deniedDecisionPreservedStatus']=s.wf('employee','proposal',{'id':p['id']})['status']==p['status']
    rule_data=s.api('employee','employee/brand-safety-rules/')
    rules=rule_data['rules']
    clean={'hook':'Khám phá nhịp sống mới cùng GreenStep Eco.','headline':'GreenStep Eco — DEMO','body':'DEMO minh họa đồ án. '+ ' '.join(rules['requiredTerms']),'cta':'Tìm hiểu thêm'}
    normal=s.api('employee','employee/brand-safety/',{'fields':clean,'expectedVersion':rule_data['version']})
    checks['brandSafetyClean']={'status':normal['status'],'findings':len(normal['findings']),'provider':normal['provider']}
    if rules['bannedTerms']:
        flagged=s.api('employee','employee/brand-safety/',{'fields':{**clean,'body':clean['body']+' '+rules['bannedTerms'][0]},'expectedVersion':rule_data['version']})
        checks['brandSafetyBannedTerm']={'status':flagged['status'],'codes':[f['code'] for f in flagged['findings']]}
    if not all([checks['directRlsPrivateDraftHidden'],checks['directRlsOtherTeamCampaignHidden'],checks['deniedDecisionPreservedStatus']]): raise RuntimeError('RLS or state check failed')
    path=base.ROOT/'docs/UI/audits/2026-11-28/employee-live-verification.json'
    path.write_text(json.dumps(checks,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(checks,ensure_ascii=False,indent=2))

if __name__=='__main__':
    import sys
    sys.stdout.reconfigure(encoding='utf-8')
    try: verify()
    except Exception as exc:
        print(f'Verification stopped: {type(exc).__name__}: {exc}')
        raise SystemExit(1) from None
