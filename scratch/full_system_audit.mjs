import fs from 'node:fs'
import path from 'node:path'

const pagesToAudit = [
  // ─── System Admin ───
  { role: 'System Admin', page: 'sa-dashboard', file: 'CastraView/src/system-admin/screens/PlatformOverviewScreen.jsx' },
  { role: 'System Admin', page: 'sa-company-mgmt', file: 'CastraView/src/system-admin/screens/CompanyManagementScreen.jsx' },
  { role: 'System Admin', page: 'sa-company-overview', file: 'CastraView/src/system-admin/screens/CompanyOverviewScreen.jsx' },
  { role: 'System Admin', page: 'sa-create-company', file: 'CastraView/src/system-admin/screens/CreateCompanyScreen.jsx' },
  
  // ─── Marketing Manager ───
  { role: 'Marketing Manager', page: 'overview/admin', file: 'CastraView/src/company-admin/screens/MarketingManagerDashboardScreen.jsx' },
  { role: 'Marketing Manager', page: 'members', file: 'CastraView/src/company-admin/screens/WorkspaceMembersScreen.jsx' },
  { role: 'Marketing Manager', page: 'roles', file: 'CastraView/src/company-admin/screens/RoleManagementScreen.jsx' },
  { role: 'Marketing Manager', page: 'approvals', file: 'CastraView/src/company-admin/screens/ApprovalQueueScreen.jsx' },
  { role: 'Marketing Manager', page: 'audit', file: 'CastraView/src/company-admin/screens/AuditLogScreen.jsx' },
  { role: 'Marketing Manager', page: 'audit-details', file: 'CastraView/src/company-admin/screens/AuditLogDetailsScreen.jsx' },
  { role: 'Marketing Manager', page: 'invite-modal', file: 'CastraView/src/company-admin/screens/InviteMemberModal.jsx' },
  { role: 'Marketing Manager', page: 'layout-header-titles', file: 'CastraView/src/company-admin/MarketingManagerLayout.jsx' },

  // ─── Shared Pages (Manager / Leader / Member) ───
  { role: 'Shared', page: 'import', file: 'CastraView/src/App.jsx', component: 'ImportScreen' },
  { role: 'Shared', page: 'strategy', file: 'CastraView/src/App.jsx', component: 'StrategyScreen' },
  { role: 'Shared', page: 'content', file: 'CastraView/src/App.jsx', component: 'ContentScreen' },
  { role: 'Shared', page: 'insights', file: 'CastraView/src/pages/CompetitorInsightsPage.jsx' },
  { role: 'Shared', page: 'budget', file: 'CastraView/src/pages/BudgetOptimizationPage.jsx' },
  { role: 'Shared', page: 'budget-review', file: 'CastraView/src/pages/RecommendationReviewPage.jsx' },
  { role: 'Shared', page: 'reports', file: 'CastraView/src/pages/ReportsPage.jsx' },
  { role: 'Shared', page: 'profile', file: 'CastraView/src/pages/SettingsPage.jsx' },

  // ─── Leader ───
  { role: 'Leader', page: 'overview', file: 'CastraView/src/leader/ui/LeaderDashboardView.jsx' },
  { role: 'Leader', page: 'approvals', file: 'CastraView/src/leader/screens/LeaderApprovalQueue.jsx' },
  { role: 'Leader', page: 'content-review-detail', file: 'CastraView/src/leader/screens/LeaderContentReview.jsx' },
  { role: 'Leader', page: 'budget-review-detail', file: 'CastraView/src/leader/screens/LeaderBudgetReview.jsx' },
  { role: 'Leader', page: 'assigned-campaigns', file: 'CastraView/src/leader/screens/LeaderCampaigns.jsx' },
  { role: 'Leader', page: 'performance', file: 'CastraView/src/leader/screens/LeaderPerformance.jsx' },
  { role: 'Leader', page: 'strategy', file: 'CastraView/src/leader/screens/LeaderStrategyStudio.jsx' },
  { role: 'Leader', page: 'notifications-inlined', file: 'CastraView/src/App.jsx', component: 'LeaderNotifications' },

  // ─── Member ───
  { role: 'Member', page: 'overview', file: 'CastraView/src/member/ui/MemberDashboardView.jsx' },
  { role: 'Member', page: 'strategy', file: 'CastraView/src/member/screens/MemberStrategyReferences.jsx' },
  { role: 'Member', page: 'legacy-budget', file: 'CastraView/src/actor-ui/ActorPages.jsx', component: 'BudgetOptimizationPage' },
  { role: 'Member', page: 'legacy-insights', file: 'CastraView/src/actor-ui/ActorPages.jsx', component: 'CompetitorInsightsPage' },
  { role: 'Member', page: 'member-inlined-views', file: 'CastraView/src/App.jsx', component: 'MemberInlinedViews' },
]

console.log('Auditing', pagesToAudit.length, 'page targets...\n')

const results = []

for (const target of pagesToAudit) {
  if (!fs.existsSync(target.file)) {
    results.push({ ...target, status: 'FILE_NOT_FOUND', tCalls: 0, hasUseLanguage: false })
    continue
  }
  const content = fs.readFileSync(target.file, 'utf-8')
  const hasUseLanguage = content.includes('useLanguage')
  const tCalls = (content.match(/t\(/g) || []).length
  
  // Basic heuristic: check if content has hardcoded English UI elements
  // e.g. <h1, <h2, <button, <th>, placeholder="
  results.push({
    ...target,
    hasUseLanguage,
    tCalls,
    size: content.length,
  })
}

console.log('| Role | Page | File | useLanguage | t() calls |')
console.log('|---|---|---|---|---|')
for (const r of results) {
  console.log(`| ${r.role} | ${r.page} | ${path.basename(r.file)} | ${r.hasUseLanguage ? '✅' : '❌'} | ${r.tCalls} |`)
}
