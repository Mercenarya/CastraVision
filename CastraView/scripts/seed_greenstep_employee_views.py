"""Explicit, user-approved Employee demo run. No .env, schema or role writes."""
import argparse
import importlib.util
import json
from pathlib import Path
from uuid import UUID, uuid5

spec = importlib.util.spec_from_file_location('greenstep_base',Path(__file__).with_name('seed_greenstep_leader_views.py'))
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
RUN = 'DEMO-EMPLOYEE-GREENSTEP-20261128'
STORE = base.ROOT/'docs/UI/.tmp/greenstep-employee-20261128.bin'
REPORT = base.ROOT/'docs/UI/audits/2026-11-28/employee-hosted-seed.json'


def run():
    parser=argparse.ArgumentParser()
    parser.add_argument('--confirm-workspace',required=True,choices=[base.WS])
    parser.add_argument('--apply-approved-plan',action='store_true')
    args=parser.parse_args()
    s=base.GreenStepSession()
    pre=s.preflight()
    if not args.apply_approved_plan:
        print(json.dumps(pre,ensure_ascii=False,indent=2)); return
    state=json.loads(base.protect(STORE.read_bytes(),decrypt=True)) if STORE.exists() else {'project':base.REF,'workspaceId':base.WS,'run':RUN,'ids':{},'done':{}}
    if (state['project'],state['workspaceId'],state['run']) != (base.REF,base.WS,RUN):
        raise RuntimeError('Run manifest target mismatch')
    def save():
        STORE.parent.mkdir(parents=True,exist_ok=True)
        STORE.write_bytes(base.protect(json.dumps(state,ensure_ascii=False).encode('utf-8')))
    def rid(label): return str(uuid5(UUID(base.WS),RUN+':'+label))
    def once(label,fn):
        if label not in state['ids']:
            state['ids'][label]=fn()['id']; save()
            print('Created approved demo record: '+label,flush=True)
        return state['ids'][label]
    def proposal(label,actor,kind,payload,submit=True):
        pid=once(label,lambda:s.wf(actor,'submit',{'campaignId':cid,'kind':kind,'title':RUN+' — '+label,'payload':payload,'requestId':rid(label),'submit':submit}))
        return s.wf(actor,'proposal',{'id':pid})
    def decide(actor,p,verb,label):
        return s.wf(actor,'decide',{'id':p['id'],'expectedVersion':p['version'],'decision':verb,'note':'DEMO/SYNTHETIC: thao tác kiểm thử đồ án '+label,'requestId':rid(label)})
    content=[t['id'] for t in pre['teams'] if 'Nội dung' in t['name']]
    if len(content)!=1: raise RuntimeError('Content Team is ambiguous')
    for actor in ['employee_3','employee_4']:
        a=s.private['accounts'][actor]
        login=s.checked(s.http.post(base.URL+'/auth/v1/token?grant_type=password',headers={'apikey':s.public},json={'email':a['email'],'password':a['password']}),'Existing demo Employee login')
        if login['user']['id']!=a['id']: raise RuntimeError('Actor mismatch')
        s.tokens[actor]=login['access_token']; s.identities[actor]=a['id']
        context=s.wf(actor,'context')
        if context['role']!='member' or content[0] not in {t['id'] for t in context['teams']}: raise RuntimeError('Employee scope mismatch')
    cid=once('campaign',lambda:s.wf('leader','create_campaign',{'teamId':content[0],'name':'GreenStep Eco — Employee QA DEMO 20261128','budget':45000000,'currency':'VND','channels':['Meta','Google Ads','TikTok'],'requestId':rid('campaign')}))
    strategy=proposal('strategy','manager','strategy',{'provider':'deterministic-fallback','strategy':{'message':'DEMO: GreenStep Eco — năng động, rõ ràng, có trách nhiệm.','segment':'DEMO: người đi làm 22–35 tuổi, quan tâm sản phẩm sử dụng hằng ngày.','rationale':'DEMO/SYNTHETIC phục vụ đồ án. Trình bày điều kiện ưu đãi rõ ràng; tránh khẳng định tuyệt đối và không thu thập dữ liệu nhạy cảm.','budget_allocation':[{'channel':'Meta','percentage':34},{'channel':'Google Ads','percentage':33},{'channel':'TikTok','percentage':33}]}})
    if strategy['status']=='pending': strategy=decide('manager',strategy,'approve','strategy-approve')
    ids=[]
    for i in range(8):
        label='content-'+str(i)
        payload={'hook':'Khám phá GreenStep Eco cho nhịp sống thành thị của bạn.','headline':'GreenStep Eco — Bài thực hành '+str(i+1),'body':'DEMO/SYNTHETIC dùng trong đồ án. Điều kiện áp dụng: chưa phát hành quảng cáo và không đại diện số liệu kinh doanh thật.\nThông điệp: lựa chọn linh hoạt cho mỗi ngày.\nĐối tượng: người đi làm tại đô thị.','cta':'Khám phá bộ sưu tập','channel':['Meta','Google Ads','TikTok'][i%3],'source':'template','strategyId':strategy['id']}
        p=proposal(label,'employee','ad_content',payload,submit=i>1)
        if i==4 and p['status']=='pending': p=decide('leader',p,'revision',label+'-revision')
        if i==5 and p['status']=='pending': p=decide('leader',p,'approve',label+'-approve')
        if i==6 and p['status']=='pending': p=decide('leader',p,'reject',label+'-reject')
        if i==7:
            if not state['done'].get('resubmitted'):
                if p['status']=='pending' and p['version']==1: p=decide('leader',p,'revision',label+'-revision')
                if p['status']=='revision_requested':
                    if not state['done'].get('revised'):
                        p=s.wf('employee','revise',{'id':p['id'],'expectedVersion':p['version'],'payload':{**payload,'headline':'GreenStep Eco — Đã bổ sung điều kiện DEMO'},'note':'DEMO: chỉnh sửa theo phản hồi Leader.'})
                        state['done']['revised']=True; save()
                    p=decide('employee',p,'submit',label+'-resubmit')
                    state['done']['resubmitted']=True; save()
        ids.append(p['id'])
    people=['employee','employee','employee','employee_3','employee_3','employee_4']
    statuses=['todo','blocked','completed','in_progress','todo','in_progress']
    for i,(actor,status) in enumerate(zip(people,statuses)):
        task_id=once('task-'+str(i),lambda i=i,actor=actor:s.api('leader','employee/create/',{'campaignId':cid,'assigneeId':s.identities[actor],'title':RUN+' — Nhiệm vụ '+str(i+1),'description':'DEMO: đọc strategy, soạn nội dung, kiểm tra Brand Safety và gửi duyệt.\nGhi rõ tiến độ và vấn đề cần Leader hỗ trợ.','dueAt':None if i in [0,5] else ('2026-11-26' if i==1 else '2026-12-05')+'T10:00:00+07:00','requestId':rid('task-'+str(i))}))
        task=s.api(actor,'employee/task/',{'id':task_id})
        link=ids[i] if i<3 else None
        if task['status']!=status or task.get('proposal_id')!=link:
            task=s.api(actor,'employee/update/',{'id':task_id,'expectedVersion':task['version'],'status':status,'proposalId':link})
    notifications=s.wf('employee','notifications',{'limit':100})
    related=[n for n in notifications['items'] if n.get('entity_id') in set(ids+list(state['ids'].values()))]
    if not state['done'].get('readNotification'):
        unread=next((n for n in related if not n['is_read']),None)
        if unread:
            s.wf('employee','read_notification',{'id':unread['id']})
            state['done']['readNotification']=unread['id']; save()
    # Profile round-trip uses the existing settings endpoint; inspect and verify
    # separately in the real browser, rather than guessing its payload here.
    own=s.wf('employee','proposals',{'mine':True,'limit':100})
    own_tasks=s.api('employee','employee/list/',{'limit':100})
    after=s.preflight()
    result={'run':RUN,'workspaceId':base.WS,'createdIds':state['ids'],'newCampaign':s.wf('employee','campaign',{'id':cid}),'ownProposalTotal':own['total'],'ownTasksTotal':own_tasks['total'],'readNotificationId':state['done'].get('readNotification'),'resubmitted':state['done'].get('resubmitted',False),'after':after,'profileRoundTrip':'Pending browser verification','cleanup':'Manifest IDs only. No automatic deletion performed.'}
    REPORT.write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({'newRecords':len(state['ids']),'ownProposals':own['total'],'ownTasks':own_tasks['total'],'resubmitted':result['resubmitted'],'notificationMarkedRead':bool(result['readNotificationId'])}),flush=True)


if __name__=='__main__':
    import sys
    sys.stdout.reconfigure(encoding='utf-8')
    try: run()
    except Exception as exc:
        print(f'Employee demo stopped: {type(exc).__name__}: {exc}')
        raise SystemExit(1) from None
