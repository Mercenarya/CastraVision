"""Run rollback-only pgTAP tests against the named disposable media database."""
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
CONTAINER = 'supabase_db_CastraVision-media-safety-test'
OUT = ROOT / 'docs/UI/audits/2026-12-11-content-safety'


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    results = []
    for name in ('17_content_policy.test.sql', '18_media_safety.test.sql', '19_content_safety_floor.test.sql'):
        sql = (ROOT / 'supabase/tests' / name).read_text(encoding='utf-8')
        if not sql.strip().startswith('begin;') or not sql.strip().endswith('rollback;'):
            raise RuntimeError('Expected rollback-only test')
        result = subprocess.run(
            ['rtk', 'proxy', 'docker', 'exec', '-i', CONTAINER, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-At'],
            input=sql, capture_output=True, encoding='utf-8', timeout=90, cwd=ROOT,
        )
        (OUT / (name + '.log')).write_text(result.stdout + result.stderr, encoding='utf-8')
        failed = bool(re.search(r'^not ok\b', result.stdout, re.M)) or result.returncode != 0
        results.append({'test': name, 'passed': len(re.findall(r'^ok\b', result.stdout, re.M)), 'failed': failed})
    (OUT / 'local-pgtap.json').write_text(json.dumps(results, indent=2), encoding='utf-8')
    print(json.dumps(results))
    if any(item['failed'] for item in results):
        raise SystemExit(1)


if __name__ == '__main__':
    main()
