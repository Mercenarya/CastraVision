import json

with open('scratch/audit_results.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

for path, info in data.items():
    name = path.split('/')[-1]
    diff = info['diff_vs_head']
    lines = diff.splitlines()
    print(f"=== {name} ===")
    # Print the hunk headers and content
    for l in lines[:40]:
        print(l)
    print("\n")
