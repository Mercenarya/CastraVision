import os, re, json

migrations_dir = 'supabase/migrations'
files = sorted([f for f in os.listdir(migrations_dir) if f.endswith('.sql')])

audit = []

for idx, f in enumerate(files, 1):
    path = os.path.join(migrations_dir, f)
    content = open(path, 'r', encoding='utf-8').read()
    
    tables_created = re.findall(r'CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z0-9_\.]+)', content, re.IGNORECASE)
    tables_altered = re.findall(r'ALTER\s+TABLE\s+(?:ONLY\s+)?([a-zA-Z0-9_\.]+)', content, re.IGNORECASE)
    
    enums_created = re.findall(r'CREATE\s+TYPE\s+([a-zA-Z0-9_\.]+)\s+AS\s+ENUM', content, re.IGNORECASE)
    enums_altered = re.findall(r'ALTER\s+TYPE\s+([a-zA-Z0-9_\.]+)\s+ADD\s+VALUE', content, re.IGNORECASE)
    
    functions = re.findall(r'CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+([a-zA-Z0-9_\.]+)', content, re.IGNORECASE)
    triggers = re.findall(r'CREATE\s+TRIGGER\s+([a-zA-Z0-9_]+)\s+[^\n;]+ON\s+([a-zA-Z0-9_\.]+)', content, re.IGNORECASE)
    policies = re.findall(r'CREATE\s+POLICY\s+["\']?([a-zA-Z0-9_]+)["\']?\s+ON\s+([a-zA-Z0-9_\.]+)', content, re.IGNORECASE)
    extensions = re.findall(r'CREATE\s+EXTENSION\s+(?:IF\s+NOT\s+EXISTS\s+)?["\']?([a-zA-Z0-9_\-]+)["\']?', content, re.IGNORECASE)
    
    backfills = re.findall(r'(?:UPDATE|INSERT\s+INTO)\s+([a-zA-Z0-9_\.]+)\s+[^\n;]*(?:SELECT|SET)', content, re.IGNORECASE)
    
    has_if_not_exists = 'if not exists' in content.lower()
    has_exception_handler = 'exception when' in content.lower()
    
    audit.append({
        'step': idx,
        'file': f,
        'tables_created': list(set(tables_created)),
        'tables_altered': list(set(tables_altered)),
        'enums_created': list(set(enums_created)),
        'enums_altered': list(set(enums_altered)),
        'functions': list(set(functions)),
        'triggers': [f"{t[0]} ON {t[1]}" for t in triggers],
        'policies': [f"{p[0]} ON {p[1]}" for p in policies],
        'extensions': list(set(extensions)),
        'backfills': list(set(backfills)),
        'idempotency_guards': has_if_not_exists or has_exception_handler
    })

with open('scratch/migrations_full_audit.json', 'w', encoding='utf-8') as out:
    json.dump(audit, out, indent=2)

print("AUDIT FINISHED. Total migrations analyzed:", len(audit))
