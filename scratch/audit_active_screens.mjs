import fs from 'node:fs'

const activeScreenFiles = [
  'CastraView/src/system-admin/SystemAdminLayout.jsx',
  'CastraView/src/system-admin/SystemAdminHeader.jsx',
  'CastraView/src/system-admin/SystemAdminSidebar.jsx',
  'CastraView/src/system-admin/screens/PlatformOverviewScreen.jsx',
  'CastraView/src/system-admin/screens/CompanyManagementScreen.jsx',
  'CastraView/src/system-admin/screens/CompanyOverviewScreen.jsx',
  'CastraView/src/system-admin/screens/CreateCompanyScreen.jsx',
  'CastraView/src/company-admin/MarketingManagerLayout.jsx',
  'CastraView/src/company-admin/MarketingManagerHeader.jsx',
  'CastraView/src/company-admin/MarketingManagerSidebar.jsx',
  'CastraView/src/leader/LeaderLayout.jsx',
  'CastraView/src/leader/screens/LeaderDashboard.jsx',
  'CastraView/src/leader/screens/LeaderApprovalQueue.jsx',
  'CastraView/src/leader/screens/LeaderContentReview.jsx',
  'CastraView/src/leader/screens/LeaderBudgetReview.jsx',
  'CastraView/src/leader/screens/LeaderCampaigns.jsx',
  'CastraView/src/leader/screens/LeaderPerformance.jsx',
  'CastraView/src/leader/screens/LeaderStrategyStudio.jsx',
  'CastraView/src/member/MemberLayout.jsx',
  'CastraView/src/member/screens/MemberDashboard.jsx',
  'CastraView/src/member/screens/MemberStrategyReferences.jsx',
  'CastraView/src/dashboards/RoleSidebar.jsx',
  'CastraView/src/dashboards/RoleDashboards.jsx',
  'CastraView/src/pages/SettingsPage.jsx',
  'CastraView/src/components/settings/SettingsHeader.jsx',
  'CastraView/src/components/settings/BusinessProfileTab.jsx',
  'CastraView/src/components/settings/AccountSecurityTab.jsx',
  'CastraView/src/components/settings/NotificationPreferencesTab.jsx',
  'CastraView/src/components/LanguageDropdownSubmenu.jsx',
  'CastraView/src/pages/CompetitorInsightsPage.jsx',
  'CastraView/src/pages/BudgetOptimizationPage.jsx',
  'CastraView/src/pages/RecommendationReviewPage.jsx',
  'CastraView/src/pages/ReportsPage.jsx',
]

console.log('=== AUDITING ACTIVE SCREENS FOR USELANGUAGE AND HARDCODED STRINGS ===')

activeScreenFiles.forEach(f => {
  if (!fs.existsSync(f)) {
    console.log(`[MISSING FILE] ${f}`)
    return
  }
  const content = fs.readFileSync(f, 'utf-8')
  const usesLang = content.includes('useLanguage')
  const usesT = content.includes('t(')
  
  // count English headings / text or Vietnamese text
  const viMatches = content.match(/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]/g) || []

  console.log(`- ${f}:`)
  console.log(`    uses useLanguage: ${usesLang}, uses t(): ${usesT}, Vietnamese chars: ${viMatches.length}`)
})
