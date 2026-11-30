"""GreenStep-only read checks and a reversible, own-profile avatar round trip."""
import json
from pathlib import Path
from seed_greenstep_leader_views import GreenStepSession, ROOT, WS

s = GreenStepSession()
cid = '2b1a23e8-1e20-46b1-862e-aacc1f5f0ee7'
before = s.wf('leader', 'context')
assert before['workspace']['id'] == WS and before['role'] == 'manager'
original = {'fullName': before['actor']['fullName'], 'avatarUrl': before['actor'].get('avatarUrl') or ''}
url = 'https://api.dicebear.com/9.x/initials/svg?seed=GreenStep'
image = s.http.get(url, timeout=20)
assert image.status_code == 200 and image.headers.get('content-type', '').startswith('image/'), 'Test image is not publicly accessible'
restored = False
try:
    s.wf('leader', 'save_profile', {**original, 'avatarUrl': url})
    saved = s.wf('leader', 'context')
    assert saved['actor']['avatarUrl'] == url
    assert saved['actor']['id'] == before['actor']['id'] and saved['role'] == before['role']
finally:
    s.wf('leader', 'save_profile', original)
    actual = s.wf('leader', 'context')
    assert (actual['actor'].get('avatarUrl') or '') == original['avatarUrl']
    assert actual['actor']['fullName'] == original['fullName']
    restored = True

analytics = s.wf('leader', 'analytics', {'campaignId': cid, 'from': '2026-11-01', 'to': '2026-11-30'})
raw = s.rest('leader', 'campaign_performance', {'select': 'id,spend,revenue,conversions', 'workspace_id': 'eq.' + WS, 'campaign_id': 'eq.' + cid, 'metric_provenance': 'eq.observed', 'record_date': 'gte.2026-11-01', 'and': '(record_date.lte.2026-11-30)', 'limit': '1000'})
assert len(raw) == analytics['rowCount'] == 90
assert sum(float(r['spend']) for r in raw) == float(analytics['spend'])
assert sum(float(r['revenue']) for r in raw) == float(analytics['revenue'])
assert sum(int(r['conversions']) for r in raw) == int(analytics['conversions'])
result = {'workspaceId': WS, 'campaignId': cid, 'avatarSaveAndContextReadBack': 'PASS', 'originalProfileRestored': restored, 'imageHTTP': image.status_code, 'imageContentType': image.headers['content-type'], 'passwordChanged': False, 'performanceRowsReadableWithLeaderJWT': len(raw), 'totalsMatchRawRows': True, 'analytics': {k: analytics.get(k) for k in ('from', 'to', 'rowCount', 'currency', 'spend', 'revenue', 'conversions', 'cpa', 'roas')}, 'limits': 'Avatar persistence verified through real scoped API; header binding tested by component tests. Password integration tested with mocked transport; real account password was preserved.'}
p = ROOT / 'docs/UI/audits/2026-11-30/leader-settings-performance-check.json'
p.parent.mkdir(parents=True, exist_ok=True)
p.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps(result, ensure_ascii=False))
