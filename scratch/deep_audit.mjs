import fs from 'node:fs'

const auditTargets = [
  // ── 1. System Admin ──
  { role: 'System Admin', page: 'Platform Overview', file: 'CastraView/src/system-admin/screens/PlatformOverviewScreen.jsx' },
  { role: 'System Admin', page: 'Create Company Workspace', file: 'CastraView/src/system-admin/screens/CreateCompanyScreen.jsx' },

  // ── 2. Marketing Manager ──
  { role: 'Marketing Manager', page: 'Campaign Overview / Dashboard', file: 'CastraView/src/company-admin/screens/MarketingManagerDashboardScreen.jsx' },
  { role: 'Marketing Manager', page: 'Workspace Members & Access', file: 'CastraView/src/company-admin/screens/WorkspaceMembersScreen.jsx' },
  { role: 'Marketing Manager', page: 'Role Management & RBAC', file: 'CastraView/src/company-admin/screens/RoleManagementScreen.jsx' },
  { role: 'Marketing Manager', page: 'Proposal Approval Queue', file: 'CastraView/src/company-admin/screens/ApprovalQueueScreen.jsx' },
  { role: 'Marketing Manager', page: 'Audit Log', file: 'CastraView/src/company-admin/screens/AuditLogScreen.jsx' },
  { role: 'Marketing Manager', page: 'Audit Log Details', file: 'CastraView/src/company-admin/screens/AuditLogDetailsScreen.jsx' },
  { role: 'Marketing Manager', page: 'Invite Member Dialog', file: 'CastraView/src/company-admin/screens/InviteMemberModal.jsx' },
  { role: 'Marketing Manager', page: 'Layout Dynamic Header Titles', file: 'CastraView/src/company-admin/MarketingManagerLayout.jsx' },

  // ── 3. Shared Workspace Pages ──
  { role: 'Shared', page: 'Competitor Insights', file: 'CastraView/src/pages/CompetitorInsightsPage.jsx' },
  { role: 'Shared', page: 'Budget Optimization', file: 'CastraView/src/pages/BudgetOptimizationPage.jsx' },
  { role: 'Shared', page: 'Recommendation Review', file: 'CastraView/src/pages/RecommendationReviewPage.jsx' },
  { role: 'Shared', page: 'Performance Reports', file: 'CastraView/src/pages/ReportsPage.jsx' },
  { role: 'Shared', page: 'Campaign Data Import', file: 'CastraView/src/App.jsx', componentName: 'ImportScreen' },
  { role: 'Shared', page: 'Content Studio', file: 'CastraView/src/App.jsx', componentName: 'ContentScreen' },

  // ── 4. Leader ──
  { role: 'Leader', page: 'Leader Dashboard', file: 'CastraView/src/leader/ui/LeaderDashboardView.jsx' },
  { role: 'Leader', page: 'Leader Budget Review', file: 'CastraView/src/leader/screens/LeaderBudgetReview.jsx' },
  { role: 'Leader', page: 'Assigned Campaigns', file: 'CastraView/src/leader/screens/LeaderCampaigns.jsx' },
  { role: 'Leader', page: 'Team Performance', file: 'CastraView/src/leader/screens/LeaderPerformance.jsx' },
  { role: 'Leader', page: 'Strategy Studio', file: 'CastraView/src/leader/screens/LeaderStrategyStudio.jsx' },

  // ── 5. Member ──
  { role: 'Member', page: 'Member Dashboard', file: 'CastraView/src/member/ui/MemberDashboardView.jsx' },
  { role: 'Member', page: 'Strategy References', file: 'CastraView/src/member/screens/MemberStrategyReferences.jsx' },
  { role: 'Member', page: 'Inlined Tasks/Submissions/Campaigns/Notifications', file: 'CastraView/src/App.jsx', componentName: 'InlinedMemberViews' },
]

console.log('Auditing detailed strings...\n')

for (const target of auditTargets) {
  if (!fs.existsSync(target.file)) continue
  const code = fs.readFileSync(target.file, 'utf-8')
  
  // Find JSX text between tags >text< that is plain english
  const textMatches = []
  const matches = code.matchAll(/>\s*([A-Za-z0-9][A-Za-z0-9 ,.!?—–/&#'"()-]{3,})\s*</g)
  for (const m of matches) {
    const text = m[1].trim()
    if (text && !text.startsWith('{') && !text.includes('className') && !text.includes('svg')) {
      textMatches.push(text)
    }
  }

  // Find placeholder="text"
  const placeholders = []
  const pMatches = code.matchAll(/placeholder=["']([^"']+)["']/g)
  for (const p of pMatches) {
    if (!p[1].includes('{') && !p[1].includes('t(')) {
      placeholders.push(p[1])
    }
  }

  // Find button labels or titles
  const titles = []
  const tMatches = code.matchAll(/title=["']([^"']+)["']/g)
  for (const t of tMatches) {
    if (!t[1].includes('{') && !t[1].includes('t(')) {
      titles.push(t[1])
    }
  }

  console.log(`=== [${target.role}] ${target.page} (${target.file}) ===`)
  console.log(`- Unique JSX text strings: ${new Set(textMatches).size}`)
  console.log(`- Sample text strings:`, Array.from(new Set(textMatches)).slice(0, 8))
  if (placeholders.length > 0) {
    console.log(`- Placeholders:`, Array.from(new Set(placeholders)))
  }
  if (titles.length > 0) {
    console.log(`- Titles:`, Array.from(new Set(titles)).slice(0, 5))
  }
  console.log('')
}
