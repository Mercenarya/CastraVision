"""Fresh additive teacher-demo fixtures; user JWT only, no .env/schema/auth writes."""
import argparse
import json
from datetime import date, timedelta
from pathlib import Path
from uuid import UUID, uuid5

from seed_greenstep_leader_views import GreenStepSession, ROOT, WS, REF, protect

RUN = 'DEMO'
KEY = 'teacher-greenstep-20261130-v1'
END = date(2026, 11, 30)
STORE = ROOT / 'docs/UI/.tmp/greenstep-teacher-20261130.bin'
REPORT = ROOT / 'docs/UI/audits/2026-11-30/teacher-demo-created.json'


def rid(label):
    return str(uuid5(UUID(WS), KEY + ':' + label))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--confirm-workspace', required=True, choices=[WS])
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    s = GreenStepSession()
    contexts = {actor: s.wf(actor, 'context') for actor in ('manager', 'leader', 'employee')}
    team = '6bfd2764-f0e9-4195-8fcd-6f8b63959308'
    for actor, role in [('manager', 'admin'), ('leader', 'manager'), ('employee', 'member')]:
        context = contexts[actor]
        if context['workspace']['id'] != WS or context['role'] != role or context['actor']['id'] != s.identities[actor]:
            raise RuntimeError('Verified identity/workspace/role mismatch')
        if team not in {t['id'] for t in context['teams']}:
            raise RuntimeError('Required Content Team membership missing')
    if not args.apply:
        print(json.dumps({'mode': 'read-only', 'project': REF, 'workspace': contexts['employee']['workspace']['name'], 'run': RUN, 'planned': {'campaigns': 1, 'strategies': 2, 'employeeContents': 8, 'leaderContents': 1, 'budgetProposals': 1, 'tasks': 6, 'performanceRows': 90}}, ensure_ascii=False))
        return
    state = json.loads(protect(STORE.read_bytes(), decrypt=True)) if STORE.exists() else {'project': REF, 'workspaceId': WS, 'key': KEY, 'ids': {}}
    if (state['project'], state['workspaceId'], state['key']) != (REF, WS, KEY):
        raise RuntimeError('Manifest target mismatch')

    def save():
        STORE.parent.mkdir(parents=True, exist_ok=True)
        STORE.write_bytes(protect(json.dumps(state, ensure_ascii=False).encode('utf-8')))

    def once(label, create):
        if label not in state['ids']:
            state['ids'][label] = create()['id']
            save()
            print('Created: ' + label, flush=True)
        return state['ids'][label]

    def proposal(label, actor, kind, title, payload, submit):
        pid = once(label, lambda: s.wf(actor, 'submit', {'campaignId': cid, 'kind': kind, 'title': RUN + ' — ' + title, 'payload': payload, 'submit': submit, 'requestId': rid(label)}))
        return s.wf(actor, 'proposal', {'id': pid})

    def decision(actor, p, verb, note, label):
        return s.wf(actor, 'decide', {'id': p['id'], 'expectedVersion': p['version'], 'decision': verb, 'note': note, 'requestId': rid(label)})

    cid = once('campaign', lambda: s.wf('leader', 'create_campaign', {'teamId': team, 'name': RUN + ' — GreenStep Eco', 'budget': 60000000, 'currency': 'VND', 'channels': ['Meta', 'Google Ads', 'TikTok'], 'requestId': rid('campaign')}))
    strategy_payload = {'provider': 'deterministic-fallback', 'strategy': {
        'message': 'GreenStep Eco — Bước cùng nhịp sống của bạn.',
        'segment': 'DEMO: người đi làm tại đô thị, 22–35 tuổi, đang tìm hiểu giày sử dụng hằng ngày.',
        'rationale': 'DEMO/SYNTHETIC cho đồ án. Mục tiêu minh họa: tăng mức độ quan tâm và lượt tìm hiểu sản phẩm. Nội dung nhất quán, CTA rõ ràng; không khẳng định lợi ích môi trường hoặc chất liệu khi chưa có chứng cứ. Điều kiện áp dụng: chưa phát hành quảng cáo.',
        'budget_allocation': [{'channel': 'Meta', 'percentage': 40}, {'channel': 'Google Ads', 'percentage': 35}, {'channel': 'TikTok', 'percentage': 25}],
    }}
    strategy = proposal('strategy-approved', 'manager', 'strategy', 'S01 Chiến lược đã duyệt để Employee tham khảo', strategy_payload, True)
    if strategy['status'] == 'pending':
        strategy = decision('manager', strategy, 'approve', '', 'approve-strategy')
    assert strategy['status'] == 'approved'
    proposal('strategy-pending', 'leader', 'strategy', 'S02 Chiến lược Leader gửi Marketing Manager', strategy_payload, True)
    content_specs = [
        ('E01 Bản nháp để Employee sửa và gửi duyệt', 'draft'),
        ('E02 Chờ Leader yêu cầu sửa', 'pending'),
        ('E03 Chờ Leader phê duyệt', 'pending'),
        ('E04 Có phản hồi để Employee chỉnh sửa', 'revision_requested'),
        ('E05 Nội dung đã được duyệt', 'approved'),
        ('E06 Nội dung bị từ chối có lý do', 'rejected'),
        ('E07 Bản nháp dự phòng cho lần diễn tập', 'draft'),
        ('E08 Chờ duyệt dự phòng', 'pending'),
    ]
    contents = []
    for i, (title, wanted) in enumerate(content_specs):
        payload = {'hook': 'Một ngày mới, một hành trình mới cùng GreenStep Eco.', 'headline': 'GreenStep Eco — Bước cùng nhịp sống của bạn',
                   'body': 'DEMO/SYNTHETIC: nội dung phục vụ trình bày đồ án.\nTừ hành trình đến nơi làm việc đến những buổi gặp gỡ cuối tuần, mỗi bước chân đều mở ra một trải nghiệm mới. Cùng khám phá thông tin GreenStep Eco và lựa chọn phù hợp với nhu cầu của bạn.\nĐiều kiện áp dụng: chưa phát hành quảng cáo; thông tin sản phẩm và chính sách bán hàng cần được doanh nghiệp xác nhận trước khi sử dụng chính thức.',
                   'cta': 'Khám phá sản phẩm', 'channel': ['Meta', 'Google Ads', 'TikTok'][i % 3], 'source': 'template', 'strategyId': strategy['id']}
        label = f'content-{i+1:02}'
        p = proposal(label, 'employee', 'ad_content', title, payload, wanted != 'draft')
        if wanted in ('revision_requested', 'approved', 'rejected') and p['status'] == 'pending':
            verb = {'revision_requested': 'revision', 'approved': 'approve', 'rejected': 'reject'}[wanted]
            note = {'revision': 'Bổ sung đối tượng người đi làm tại đô thị và câu “Xem thông tin sản phẩm trước khi lựa chọn”. Giữ điều kiện áp dụng; không thêm cam kết tuyệt đối.', 'approve': '', 'reject': 'DEMO: hướng triển khai chưa phù hợp với mục tiêu tìm hiểu sản phẩm của chiến dịch. Cần chuẩn bị đề xuất khác có thông điệp cụ thể hơn.'}[verb]
            p = decision('leader', p, verb, note, label + '-' + verb)
        contents.append(p)
    proposal('leader-content', 'leader', 'ad_content', 'L01 Nội dung Leader gửi cấp quản lý', {
        'hook': 'Khám phá hành trình mỗi ngày cùng GreenStep Eco.', 'headline': 'GreenStep Eco — Hành trình mới mỗi ngày',
        'body': 'DEMO/SYNTHETIC: đề xuất của Leader để minh họa My Proposals. Điều kiện áp dụng: nội dung đồ án, chưa phát hành quảng cáo. Xem thông tin sản phẩm trước khi lựa chọn.', 'cta': 'Tìm hiểu thêm', 'channel': 'Meta', 'source': 'manual'}, True)
    proposal('budget', 'leader', 'budget_proposal', 'B01 Phân bổ ngân sách chờ Marketing Manager', {
        'totalBudget': 60000000, 'allocations': [
            {'channel': 'Meta', 'current': 20000000, 'proposed': 26000000},
            {'channel': 'Google Ads', 'current': 20000000, 'proposed': 22000000},
            {'channel': 'TikTok', 'current': 20000000, 'proposed': 12000000}],
    }, True)
    tasks = []
    for i, (status, content_index, title) in enumerate([
        ('todo', 0, 'T01 Soạn nội dung và gửi duyệt'),
        ('in_progress', 3, 'T02 Sửa nội dung theo phản hồi Leader'),
        ('todo', 1, 'T03 Theo dõi nội dung đang chờ xét duyệt'),
        ('blocked', 6, 'T04 Bổ sung thông tin sản phẩm còn thiếu'),
        ('completed', 4, 'T05 Bàn giao nội dung đã được duyệt'),
        ('in_progress', 7, 'T06 Chuẩn bị thông điệp kênh tìm kiếm'),
    ]):
        label = f'task-{i+1:02}'
        tid = once(label, lambda i=i, title=title: s.api('leader', 'employee/create/', {'campaignId': cid, 'assigneeId': s.identities['employee'], 'title': RUN + ' — ' + title, 'description': 'DEMO: đọc chiến lược S01, soạn nội dung theo mục tiêu tìm hiểu sản phẩm; rà soát Brand Safety và gửi Leader duyệt. Task và đề xuất phải cùng chiến dịch. Không phát hành quảng cáo trong buổi demo.', 'dueAt': (END + timedelta(days=-1 if i == 3 else i+2)).isoformat() + 'T17:00:00+07:00', 'requestId': rid(label)}))
        task = s.api('employee', 'employee/task/', {'id': tid})
        if label not in state.get('preparedTasks', []):
            task = s.api('employee', 'employee/update/', {'id': tid, 'expectedVersion': task['version'], 'status': status, 'proposalId': contents[content_index]['id']})
            state.setdefault('preparedTasks', []).append(label)
            save()
        tasks.append(task)
    rows = []
    for day_index in range(30):
        for ch_index, channel in enumerate(['facebook', 'google', 'tiktok']):
            spend = 90000 + ch_index * 15000 + (day_index % 7) * 4000
            conversions = 5 + (day_index + ch_index) % 5
            rows.append({'record_date': (END - timedelta(days=29-day_index)).isoformat(), 'channel': channel, 'spend': spend, 'impressions': 8000 + day_index * 110 + ch_index * 500, 'clicks': 180 + day_index * 3 + ch_index * 10, 'conversions': conversions, 'revenue': conversions * (65000 + ch_index * 5000)})
    imported = s.wf('leader', 'import', {'campaignId': cid, 'batchId': rid('performance'), 'filename': 'DEMO_SYNTHETIC_TEACHER_GREENSTEP_20261130.csv', 'rows': rows})
    # Fresh user-scoped reads verify visibility and persistence after all writes.
    employee = s.wf('employee', 'proposals', {'mine': True, 'search': RUN, 'limit': 100})
    leader = s.wf('leader', 'proposals', {'search': RUN, 'limit': 100})
    analytics = s.wf('leader', 'analytics', {'campaignId': cid, 'from': (END-timedelta(days=29)).isoformat(), 'to': END.isoformat()})
    readbacks = [s.wf('employee', 'proposal', {'id': p['id']}) for p in contents]
    assert len(employee['items']) == 8
    assert all(p['status'] == expected[1] for p, expected in zip(readbacks, content_specs)), 'Fresh demo states changed; do not overwrite'
    assert contents[0]['id'] not in {p['id'] for p in leader['items']}, 'Private draft exposed'
    assert contents[1]['id'] in {p['id'] for p in leader['items']}, 'Submitted content missing'
    raw = s.rest('leader', 'campaign_performance', {'select': 'id', 'workspace_id': 'eq.'+WS, 'campaign_id': 'eq.'+cid, 'limit': '1000'})
    assert len(raw) == 90, 'Performance read-back mismatch'
    result = {'run': RUN, 'project': REF, 'workspaceId': WS, 'campaignId': cid, 'campaignName': RUN+' — GreenStep Eco', 'ids': state['ids'],
              'employeeProposals': [{k: p.get(k) for k in ('id', 'title', 'status', 'version', 'reject_reason')} for p in readbacks],
              'tasks': [{k: p.get(k) for k in ('id', 'title', 'status', 'proposal_id', 'due_at')} for p in tasks],
              'leaderVisibleProposalCount': leader['total'], 'employeeOwnProposalCount': employee['total'], 'performanceRows': len(raw),
              'analytics': {k: analytics.get(k) for k in ('from', 'to', 'rowCount', 'spend', 'revenue', 'conversions', 'cpa', 'roas')},
              'import': imported, 'verification': 'Real user JWT API/RLS read-back; no account, permission, schema or old-record changes. Synthetic demonstration content.'}
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps({'result': 'PASS', 'campaign': result['campaignName'], 'employeeProposals': len(readbacks), 'tasks': len(tasks), 'performanceRows': len(raw), 'leaderVisibleProposals': leader['total'], 'report': str(REPORT.relative_to(ROOT))}, ensure_ascii=False), flush=True)


if __name__ == '__main__':
    import sys
    sys.stdout.reconfigure(encoding='utf-8')
    try:
        main()
    except Exception as exc:
        print('Demo stopped: ' + type(exc).__name__ + ': ' + str(exc))
        raise SystemExit(1) from None
