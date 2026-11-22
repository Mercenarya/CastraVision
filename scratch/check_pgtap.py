import os, re

files = sorted(os.listdir('supabase/tests'))
print(f"Total files: {len(files)}")

coverage = {
    'RLS': [],
    'Cross-workspace isolation': [],
    'RPC permissions': [],
    'Admin protection': [],
    'Audit log immutability': [],
    'System Admin isolation': [],
    'Employee permissions': []
}

for f in files:
    if f.endswith('.sql'):
        path = os.path.join('supabase/tests', f)
        content = open(path, 'r', encoding='utf-8', errors='replace').read()
        plan_match = re.search(r'plan\s*\(\s*(\d+)\s*\)', content)
        plan_num = plan_match.group(1) if plan_match else '?'
        
        # categorize by content & filename
        lower = (f + ' ' + content).lower()
        print(f"[{f}] (plan: {plan_num})")
        
        # Check specific features
        if 'rls' in lower or 'policy' in lower or 'row level security' in lower:
            coverage['RLS'].append(f)
        if 'cross' in lower or 'isolate' in lower or 'privacy' in lower or 'workspace' in lower:
            coverage['Cross-workspace isolation'].append(f)
        if 'rpc' in lower or 'function' in lower or 'security definer' in lower:
            coverage['RPC permissions'].append(f)
        if 'protect' in lower or 'last_admin' in lower:
            coverage['Admin protection'].append(f)
        if 'audit' in lower or 'immutab' in lower:
            coverage['Audit log immutability'].append(f)
        if 'platform' in lower or 'system_admin' in lower:
            coverage['System Admin isolation'].append(f)
        if 'employee' in lower or 'task' in lower or 'brand_safety' in lower:
            coverage['Employee permissions'].append(f)

print("\n=== COVERAGE MAPPING ===")
for cat, flist in coverage.items():
    print(f"{cat:30}: {len(flist)} files -> {', '.join(flist)}")
