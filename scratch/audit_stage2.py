import subprocess, os, json

files = [
    'CastraView/src/company-admin/MarketingManagerLayout.jsx',
    'CastraView/src/company-admin/MarketingManagerSidebar.jsx',
    'CastraView/src/company-admin/MarketingManagerHeader.jsx',
    'CastraView/src/leader/LeaderLayout.jsx',
    'CastraView/src/leader/LeaderSidebar.jsx',
    'CastraView/src/member/MemberLayout.jsx',
    'CastraView/src/member/EmployeeSidebar.jsx',
    'CastraView/src/system-admin/SystemAdminLayout.jsx',
    'CastraView/src/system-admin/SystemAdminSidebar.jsx',
    'CastraView/src/pages/SettingsPage.jsx',
    'CastraView/src/components/settings/AccountSecurityTab.jsx',
    'CastraView/src/components/settings/BusinessProfileTab.jsx',
    'CastraView/src/components/settings/NotificationPreferencesTab.jsx'
]

results = {}

for f in files:
    d_head = subprocess.run(['git', 'diff', 'HEAD', '--', f], capture_output=True, text=True, encoding='utf-8', errors='replace').stdout
    d_dat = subprocess.run(['git', 'diff', 'origin/Dat', '--', f], capture_output=True, text=True, encoding='utf-8', errors='replace').stdout
    head_dat = subprocess.run(['git', 'diff', 'HEAD', 'origin/Dat', '--', f], capture_output=True, text=True, encoding='utf-8', errors='replace').stdout
    
    results[f] = {
        'identical_to_head': len(d_head.strip()) == 0,
        'identical_to_dat': len(d_dat.strip()) == 0,
        'diff_lines_vs_head': len(d_head.splitlines()),
        'diff_lines_vs_dat': len(d_dat.splitlines()),
        'diff_vs_head': d_head,
        'diff_vs_dat': d_dat,
        'head_vs_dat': head_dat
    }

with open('scratch/audit_results.json', 'w', encoding='utf-8') as out:
    json.dump(results, out, indent=2, ensure_ascii=False)

print("SUCCESS: Written to scratch/audit_results.json")
