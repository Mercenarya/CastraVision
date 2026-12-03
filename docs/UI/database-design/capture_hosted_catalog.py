"""Capture schema metadata only, using the existing CLI login (no .env access)."""
import json
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = HERE / '2026-12-03-hosted'
PROJECT = 'oviqgptccjjdaaqxabwv'


def main():
    result = subprocess.run([
        'rtk', 'proxy', 'npx', '--yes', 'supabase@2.121.0', 'db', 'query',
        '--linked', '--project-ref', PROJECT,
        '--file', str(HERE / 'capture_hosted_catalog.sql'), '--output', 'json',
    ], cwd=ROOT, capture_output=True, text=True, encoding='utf-8', timeout=150)
    if result.returncode:
        raise SystemExit('Catalog query failed; no report generated. Check CLI authentication/connectivity.')
    start = result.stdout.find('{')
    payload, _ = json.JSONDecoder().raw_decode(result.stdout[start:])
    catalog = payload['rows'][0]['catalog']
    if isinstance(catalog, str):
        catalog = json.loads(catalog)
    catalog['project_ref'] = PROJECT
    catalog['repository_revision'] = subprocess.check_output(
        ['rtk', 'proxy', 'git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
    OUT.mkdir(exist_ok=True)
    (OUT / 'hosted-schema-metadata.json').write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f"Captured metadata: {len(catalog['tables'])} tables; "
          f"{sum(len(t['columns']) for t in catalog['tables'])} columns; "
          f"{len(catalog['migrations'] or [])} migration history entries.")
    for table in catalog['tables']:
        if table['name'].startswith('meta_'):
            print(table['name'] + ': ' + ', '.join(c['name'] for c in table['columns']))
    local = {p.name.split('_', 1)[0] for p in (ROOT / 'supabase/migrations').glob('*.sql')}
    for item in catalog['migrations'] or []:
        if item['version'] not in local:
            print('Hosted-only migration: ' + item['version'] + ' ' + str(item['name']))


if __name__ == '__main__':
    main()
