import os, re, json

migrations_dir = 'supabase/migrations'
files = sorted(os.listdir(migrations_dir))

report = []

for f in files:
    if f.endswith('.sql'):
        path = os.path.join(migrations_dir, f)
        with open(path, 'r', encoding='utf-8') as file:
            content = file.read()
            
            # Find CREATE TABLE
            tables = re.findall(r'CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?([a-zA-Z0-9_]+)', content, re.IGNORECASE)
            
            # Find CREATE FUNCTION / OR REPLACE FUNCTION
            functions = re.findall(r'CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+(?:public\.)?([a-zA-Z0-9_]+)\s*\(([^)]*)\)', content, re.IGNORECASE)
            
            # Find CREATE POLICY
            policies = re.findall(r'CREATE\s+POLICY\s+["\']?([a-zA-Z0-9_]+)["\']?\s+ON\s+(?:public\.)?([a-zA-Z0-9_]+)', content, re.IGNORECASE)
            
            # Find ENABLE ROW LEVEL SECURITY
            rls_tables = re.findall(r'ALTER\s+TABLE\s+(?:public\.)?([a-zA-Z0-9_]+)\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY', content, re.IGNORECASE)

            # Check auth references
            auth_refs = re.findall(r'auth\.([a-zA-Z0-9_]+(?:\(\))?)', content, re.IGNORECASE)
            
            report.append({
                'filename': f,
                'tables': tables,
                'functions': [{'name': fn[0], 'params': fn[1].strip().replace('\n', ' ')} for fn in functions],
                'policies': [{'name': p[0], 'table': p[1]} for p in policies],
                'rls_enabled_tables': rls_tables,
                'auth_refs': list(set(auth_refs))
            })

with open('scratch/migrations_analysis.json', 'w', encoding='utf-8') as out:
    json.dump(report, out, indent=2, ensure_ascii=False)

print(f"SUCCESS: Analyzed {len(report)} migrations.")
