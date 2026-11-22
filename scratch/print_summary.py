import json

with open('scratch/audit_results.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

for path, info in data.items():
    name = path.split('/')[-1]
    id_head = info['identical_to_head']
    id_dat = info['identical_to_dat']
    status = 'Identical to HEAD' if id_head else ('Identical to origin/Dat' if id_dat else 'Custom Combination')
    print(f"{name:32} | {status:24} | lines_vs_HEAD: {info['diff_lines_vs_head']:4} | lines_vs_Dat: {info['diff_lines_vs_dat']:4}")
