import os, re

migrations_dir = 'supabase/migrations'
for f in sorted(os.listdir(migrations_dir)):
    if f.endswith('.sql'):
        path = os.path.join(migrations_dir, f)
        content = open(path, 'r', encoding='utf-8').read()
        exts = re.findall(r'CREATE\s+EXTENSION\s+(?:IF\s+NOT\s+EXISTS\s+)?["\']?([a-zA-Z0-9_\-]+)["\']?', content, re.IGNORECASE)
        vector_refs = re.findall(r'vector\s*\(\s*\d+\s*\)', content, re.IGNORECASE)
        if exts or vector_refs:
            print(f"{f}: exts={exts}, vector_refs={len(vector_refs)}")
