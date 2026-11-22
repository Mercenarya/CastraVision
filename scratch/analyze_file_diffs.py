import json

with open('scratch/audit_results.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

with open('scratch/file_diffs_summary.txt', 'w', encoding='utf-8') as out:
    for path, info in data.items():
        name = path.split('/')[-1]
        out.write(f"\n==================== {name} ====================\n")
        diff = info['diff_vs_head']
        lines = diff.splitlines()
        adds = [l for l in lines if l.startswith('+') and not l.startswith('+++')]
        dels = [l for l in lines if l.startswith('-') and not l.startswith('---')]
        out.write(f"Total diff lines: {len(lines)}, Adds: {len(adds)}, Dels: {len(dels)}\n")
        out.write("--- DELETED (from HEAD) ---\n")
        for l in dels:
            out.write(f"{l}\n")
        out.write("--- ADDED (from origin/Dat) ---\n")
        for l in adds:
            out.write(f"{l}\n")

print("SUCCESS: written to scratch/file_diffs_summary.txt")
