"""Approved additive demo briefs for existing GreenStep Content campaigns only."""
import argparse
import json
from datetime import date
from uuid import UUID, uuid5

from seed_greenstep_leader_views import GreenStepSession, ROOT, WS, REF

ALLOW = {
    '2b1a23e8-1e20-46b1-862e-aacc1f5f0ee7': ('Tăng mức độ quan tâm và lượt tìm hiểu GreenStep Eco qua nội dung nhất quán.', 'Liên kết thông điệp chiến dịch với nhiệm vụ của Employee và quy trình phản hồi của Leader.'),
    'bd5faf16-7d3e-48bc-80b9-4a538cb9b137': ('Chuẩn bị nội dung giới thiệu GreenStep Eco rõ ràng cho người đi làm tại đô thị.', 'Kiểm tra nội dung, điều kiện áp dụng và vòng chỉnh sửa trước khi sử dụng chính thức.'),
    'be891232-7e7d-4446-801f-e1e73a39325a': ('So sánh hiệu suất thông điệp giữa các kênh và chuẩn bị giả thuyết thử nghiệm nội dung.', 'Đọc dữ liệu CPA và ROAS theo cùng khoảng thời gian trước khi đề xuất điều chỉnh nội dung hoặc phân bổ.'),
    '27d8154d-3271-4abb-b508-68e8b689fa41': ('Giới thiệu GreenStep Eco và hướng khách hàng tìm hiểu thông tin sản phẩm.', 'Ưu tiên thông điệp dễ hiểu, nội dung có căn cứ và CTA dẫn đến bước tìm hiểu tiếp theo.'),
}
STATE = ROOT / 'docs/UI/.tmp/greenstep-strategy-briefs-20261130.json'
REPORT = ROOT / 'docs/UI/audits/2026-11-30/strategy-briefs-hosted.json'


def request_id(label):
    return str(uuid5(UUID(WS), 'greenstep-strategy-briefs-20261130-v1:' + label))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--confirm-workspace', required=True, choices=[WS])
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    s = GreenStepSession()
    for actor, role in [('manager', 'admin'), ('employee', 'member')]:
        context = s.wf(actor, 'context')
        assert context['workspace']['id'] == WS and context['role'] == role and context['actor']['id'] == s.identities[actor]
    campaigns = s.wf('employee', 'campaigns', {'limit': 100})['items']
    campaigns = [c for c in campaigns if c['id'] in ALLOW]
    assert len(campaigns) == 4, 'Expected four previously verified Content campaigns; stop on scope drift'
    if not args.apply:
        print(json.dumps({'mode': 'read-only', 'campaigns': [{'id': c['id'], 'name': c['name']} for c in campaigns], 'plan': 'Four new manually authored demo briefs, submitted and approved through existing Marketing Manager JWT workflow. No old strategy edits, schema changes or paid generation.'}, ensure_ascii=False))
        return
    state = json.loads(STATE.read_text(encoding='utf-8')) if STATE.exists() else {'workspaceId': WS, 'items': {}}
    assert state['workspaceId'] == WS

    def save():
        STATE.parent.mkdir(parents=True, exist_ok=True)
        STATE.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding='utf-8')

    results = []
    for campaign in campaigns:
        cid = campaign['id']
        entry = state['items'].setdefault(cid, {})
        if 'payload' not in entry:
            objective, approach = ALLOW[cid]
            channels = campaign['channels']
            percentages = [100 // len(channels)] * len(channels)
            percentages[0] += 100 - sum(percentages)
            entry['payload'] = {
                'provider': 'deterministic-fallback',
                'warning': 'Brief demo được biên soạn thủ công theo yêu cầu người dùng; không phải kết quả nghiên cứu thị trường hoặc lần sinh AI trả phí.',
                'strategy': {
                    'message': 'GreenStep Eco — Bước cùng nhịp sống của bạn.',
                    'segment': 'Giả định minh họa: người đi làm tại đô thị, khoảng 22–35 tuổi, đang tìm hiểu giày để đi làm và hoạt động thường ngày. Chưa có khảo sát xác nhận độ tuổi, hành vi hay quy mô tệp.',
                    'rationale': approach + ' Nhân viên dùng cùng một thông điệp cốt lõi, nhưng điều chỉnh cách mở đầu và CTA theo kênh. Các giả thuyết cần được kiểm chứng bằng dữ liệu thực tế trước khi triển khai thương mại.',
                    'budget_allocation': [{'channel': c, 'percentage': p} for c, p in zip(channels, percentages)],
                    'brief': {
                        'sourceType': 'demo', 'authoredDate': date(2026, 11, 30).isoformat(), 'objective': objective,
                        'customerNeeds': [
                            'Giả định: cần thông tin dễ hiểu về kiểu dáng, kích cỡ và mục đích sử dụng trước khi lựa chọn.',
                            'Giả định: muốn biết giá, chính sách đổi trả và điều kiện áp dụng; các thông tin này chưa được doanh nghiệp cung cấp để xác nhận.',
                            'Vấn đề cần kiểm chứng: nội dung quảng cáo chung chung, thiếu thông tin cụ thể hoặc đưa ra lời hứa tuyệt đối có thể làm khách khó đánh giá sản phẩm.',
                        ],
                        'requirements': [
                            'Viết đúng thông điệp GreenStep Eco và phạm vi chiến dịch; mỗi bản có Hook, Headline, Body và CTA.',
                            'Giữ câu điều kiện áp dụng; không bịa giá, ưu đãi, chứng nhận môi trường, chất liệu, lợi ích sức khỏe hay mức độ thoải mái.',
                            'Dùng một CTA rõ ràng như “Tìm hiểu thêm”; bổ sung câu “Xem thông tin sản phẩm trước khi lựa chọn”.',
                            'Đọc phản hồi của Leader và lưu phiên bản trước khi gửi duyệt lại. Không tự đăng quảng cáo khi nội dung chưa được chấp thuận.',
                            'Các kênh được chọn cho chiến dịch này: ' + ', '.join(channels) + '. Kiểm tra độ dài và định dạng theo vị trí quảng cáo thực tế trước khi phát hành.',
                        ],
                        'solution': [
                            approach,
                            'Mở đầu bằng bối cảnh một ngày đi làm; giới thiệu tên GreenStep Eco và mời người xem tìm hiểu sản phẩm, không dùng đặc tính chưa xác nhận.',
                            'Meta: thử thông điệp ngắn, trực quan và CTA tìm hiểu. Google Ads: khớp thông điệp với ý định tìm kiếm. TikTok: mở đầu bằng tình huống đời thường nếu kênh đó nằm trong chiến dịch.',
                            'Đưa nội dung qua kiểm tra Brand Safety nội bộ, gửi Leader duyệt và lưu lịch sử. Phản hồi được dùng để sửa thông điệp ở vòng tiếp theo.',
                        ],
                        'deliverables': [
                            'Một đề xuất nội dung cho mỗi kênh được giao, ghi rõ chiến dịch và kênh; không tự tạo dữ liệu cho kênh ngoài phạm vi.',
                            'Bộ Hook, Headline, Body và CTA; liên kết đề xuất với nhiệm vụ cùng chiến dịch.',
                            'Ghi chú những thông tin cần doanh nghiệp xác nhận và lưu lại phiên bản sau khi chỉnh sửa.',
                        ],
                        'toneOfVoice': 'Gần gũi, rõ ràng và có trách nhiệm. Tránh giọng điệu gây áp lực mua hàng, so sánh không có căn cứ hoặc khẳng định tuyệt đối.',
                        'cta': 'Tìm hiểu thêm về GreenStep Eco hoặc xem thông tin sản phẩm trước khi lựa chọn. Chưa có URL đích được xác nhận; không tạo đường dẫn giả.',
                        'kpis': [
                            'Chất lượng nội dung: đủ trường, đúng thông điệp, không thiếu điều kiện áp dụng; hoàn tất phản hồi của Leader.',
                            'Hiệu quả truyền thông: theo dõi impressions, clicks và CTR khi có dữ liệu; CTR = clicks / impressions khi impressions > 0.',
                            'Nếu có chuyển đổi và doanh thu được đo đúng: CPA = tổng spend / tổng conversions; ROAS = tổng revenue / tổng spend. Khi mẫu số bằng 0, không tự suy ra tỷ lệ.',
                            'Chưa đặt mục tiêu tăng trưởng hoặc cam kết doanh thu vì chưa có baseline thực tế. Số liệu mô phỏng hiện có chỉ dùng minh họa phép tính và biểu đồ.',
                        ],
                        'constraints': [
                            'Chưa xác nhận giá bán, vật liệu, kích cỡ, chứng nhận, đường dẫn sản phẩm và chính sách bán hàng.',
                            'Chưa có phỏng vấn, khảo sát hoặc bằng chứng nhu cầu khách hàng thật. Toàn bộ chân dung/nhu cầu trong brief là giả định demo.',
                            'Phê duyệt nội dung nội bộ không tự phát hành lên nền tảng quảng cáo hoặc thay đổi chi tiêu bên ngoài.',
                        ],
                        'sources': [
                            'Nguồn đã lưu: tên chiến dịch, Team và kênh từ bản ghi chiến dịch của GreenStep trong Supabase.',
                            'Nguồn nội dung: brief minh họa do người dùng chấp thuận ngày 30/11/2026; không phải nghiên cứu thị trường hay thông tin sản phẩm đã được xác minh.',
                        ],
                    },
                },
            }
            entry['title'] = ('DEMO — Brief khách hàng và triển khai — ' + campaign['name'])[:120]
            save()
        if 'id' not in entry:
            p = s.wf('manager', 'submit', {'campaignId': cid, 'kind': 'strategy', 'title': entry['title'], 'payload': entry['payload'], 'submit': True, 'requestId': request_id(cid)})
            entry['id'] = p['id']
            save()
            print('Created approved-plan brief for campaign: ' + campaign['name'], flush=True)
        p = s.wf('manager', 'proposal', {'id': entry['id']})
        if p['status'] == 'pending':
            p = s.wf('manager', 'decide', {'id': p['id'], 'expectedVersion': p['version'], 'decision': 'approve', 'note': 'Duyệt brief demo do người dùng cho phép; giả định minh họa, cần xác nhận trước khi áp dụng thực tế.', 'requestId': request_id(cid + ':approve')})
        assert p['status'] == 'approved'
        actual = s.wf('employee', 'proposal', {'id': entry['id']})
        assert actual['campaign_id'] == cid and actual['status'] == 'approved'
        assert actual['payload']['strategy']['brief'] == entry['payload']['strategy']['brief']
        assert actual['payload']['strategy']['segment'] == entry['payload']['strategy']['segment']
        results.append({'campaignId': cid, 'campaignName': campaign['name'], 'approvalId': actual['id'], 'strategyId': actual['target_id'], 'status': actual['status'], 'version': actual['version'], 'brief': actual['payload']['strategy']['brief'], 'historyOperations': [r['operation'] for r in actual['history']], 'employeeReadBack': 'PASS'})
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps({'project': REF, 'workspaceId': WS, 'count': len(results), 'oldRecords': 'Preserved', 'items': results}, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps({'result': 'PASS', 'approvedBriefs': len(results), 'employeeReadBack': 'PASS', 'report': str(REPORT.relative_to(ROOT))}, ensure_ascii=False))


if __name__ == '__main__':
    import sys
    sys.stdout.reconfigure(encoding='utf-8')
    main()
