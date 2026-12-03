import os, re

migrations_dir = 'supabase/migrations'
files = sorted([f for f in os.listdir(migrations_dir) if f.endswith('.sql')])

destructive = []

for f in files:
    path = os.path.join(migrations_dir, f)
    content = open(path, 'r', encoding='utf-8').read()
    
    # search for drops, truncates, deletes
    drops = re.findall(r'\b(DROP\s+TABLE[^\n;]+|DROP\s+COLUMN[^\n;]+|TRUNCATE[^\n;]+|DELETE\s+FROM[^\n;]+)', content, re.IGNORECASE)
    
    # search for alter table drop
    alter_drops = re.findall(r'ALTER\s+TABLE\s+[^\n;]+DROP\s+[^\n;]+', content, re.IGNORECASE)
    
    # search for drop function / drop trigger (usually idempotent replacements)
    idempotent_drops = re.findall(r'\bDROP\s+(?:FUNCTION|TRIGGER|POLICY|VIEW)\s+(?:IF\s+EXISTS\s+)?[^\n;]+', content, re.IGNORECASE)
    
    all_drops = drops + alter_drops
    if all_drops:
        destructive.append({'file': f, 'ops': all_drops, 'idempotent_drops': len(idempotent_drops)})

for d in destructive:
    print(f"[{d['file']}]")
    for op in d['ops']:
        print(f"  {op}")
