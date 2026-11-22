import json, re

with open('scratch/audit_results.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

with open('scratch/section1_ui_analysis.md', 'w', encoding='utf-8') as out:
    out.write("# Detailed UI Differences: Current vs HEAD vs origin/Dat\n\n")
    for path, info in data.items():
        name = path.split('/')[-1]
        out.write(f"## {name}\n")
        out.write(f"- Path: `{path}`\n")
        out.write(f"- Status: {'Identical to origin/Dat' if info['identical_to_dat'] else 'Custom'}\n")
        out.write(f"- Diff vs HEAD: {info['diff_lines_vs_head']} lines\n\n")
        out.write("```diff\n")
        diff_lines = info['diff_vs_head'].splitlines()
        # write up to 100 lines of diff
        for l in diff_lines[:120]:
            out.write(f"{l}\n")
        if len(diff_lines) > 120:
            out.write(f"... ({len(diff_lines) - 120} more lines truncated)\n")
        out.write("```\n\n")

print("SUCCESS: written to scratch/section1_ui_analysis.md")
