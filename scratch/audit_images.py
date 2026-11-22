import os, struct, hashlib

ui_refs = [
    'docs/UI/i18n_acceptance/marketing_manager_overview_vi.png',
    'docs/UI/Manager/stitch_castravision_core_workflows_ui/manager_performance_based_budget_allocation/manager_performance_based_budget_allocation.png',
    'docs/UI/Manager/stitch_castravision_core_workflows_ui/manager_competitor_analysis_market_trends/manager_competitor_analysis_market_trends.png',
    'docs/UI/Manager/stitch_castravision_core_workflows_ui/manager_export_periodic_reports/manager_export_periodic_reports.png',
    'docs/UI/i18n_acceptance/marketing_manager_members_vi.png',
    'docs/UI/i18n_acceptance/marketing_manager_approvals_vi.png',
    'docs/UI/i18n_acceptance/marketing_manager_audit_vi.png',
    'docs/UI/official_app_audit/07_official_leader_dashboard.png',
    'docs/UI/i18n_acceptance/leader_strategy_vi.png',
    'docs/UI/i18n_acceptance/employee_import_vi.png',
    'docs/UI/i18n_acceptance/leader_performance_vi.png',
    'docs/UI/official_app_audit/08_official_member_dashboard.png',
    'docs/UI/i18n_acceptance/employee_emp-tasks_vi.png',
    'docs/UI/i18n_acceptance/sa-dashboard_vi.png',
    'docs/UI/i18n_acceptance/sa-create-company_vi.png',
    'docs/UI/Setting Pages/Setting Page/employee_settings/employee_settings.png',
    'docs/UI/Setting Pages/Setting Page/leader_settings/leader_settings.png',
    'docs/UI/Setting Pages/Setting Page/system_admin_settings/system_admin_settings.png',
    'docs/UI/i18n_acceptance/settings_business_vi.png',
    'docs/UI/budgetoptimization.jpg',
    'docs/UI/reportexport.jpg'
]

for ref in ui_refs:
    if not os.path.exists(ref):
        print(f"MISSING: {ref}")
        continue
    size = os.path.getsize(ref)
    with open(ref, 'rb') as f:
        data = f.read()
    md5 = hashlib.md5(data).hexdigest()
    # Check dimensions
    dims = "Unknown"
    if data[:8] == b'\x89PNG\r\n\x1a\n':
        w, h = struct.unpack('>LL', data[16:24])
        dims = f"{w}x{h}"
    elif data[:2] == b'\xff\xd8':
        dims = "JPEG"
    print(f"{ref:110} | size={size:7} | dims={dims:9} | md5={md5}")
