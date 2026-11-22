import json

with open('scratch/migrations_analysis.json', 'r', encoding='utf-8') as f:
    migrations = json.load(f)

print("=== MIGRATION ORDERING & TABLES/FUNCTIONS ===")
all_functions = []
for m in migrations:
    print(f"\n[{m['filename']}]")
    if m['tables']:
        print(f"  Tables: {', '.join(m['tables'])}")
    if m['functions']:
        for fn in m['functions']:
            all_functions.append((fn['name'], fn['params'], m['filename']))
            print(f"  RPC: {fn['name']}({fn['params'][:60]}...)")
    if m['policies']:
        print(f"  Policies count: {len(m['policies'])}")
    if m['auth_refs']:
        print(f"  Auth refs: {', '.join(m['auth_refs'])}")

with open('scratch/rpc_list.json', 'w', encoding='utf-8') as out:
    json.dump(all_functions, out, indent=2)
