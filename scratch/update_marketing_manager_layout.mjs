import fs from 'node:fs'
import path from 'node:path'

const filePath = path.resolve('CastraView/src/company-admin/MarketingManagerLayout.jsx')
let code = fs.readFileSync(filePath, 'utf-8')

// Add useLanguage import
if (!code.includes("import { useLanguage }")) {
  code = code.replace(
    "import { useState, useEffect } from 'react'",
    "import { useState, useEffect } from 'react'\nimport { useLanguage } from '@/hooks/useLanguage'"
  )
}

// Add const { t } = useLanguage()
code = code.replace(
  "  children,\n}) {",
  "  children,\n}) {\n  const { t } = useLanguage()"
)

// Update handleInviteMember notification
code = code.replace(
  "notify?.('Invitations are not available yet. Email delivery has not been configured.', 'warning')",
  "notify?.(t('marketingManager.inviteNotAvailable'), 'warning')"
)

// Update pageTitleMap
const oldMap = `  const pageTitleMap = {
    overview: 'Cross-Channel Campaign Overview',
    admin: 'Marketing Manager Console',
    members: 'Workspace Members & Access Control',
    roles: 'Role Management & RBAC Permissions',
    audit: 'System Audit Log',
    'audit-details': 'Audit Log Record Details',
    approvals: 'Proposal Approval Queue',
    budget: 'Budget Optimization & ROAS',
    'budget-review': 'Budget Recommendation Review',
    reports: 'Omnichannel Performance Reports',
    insights: 'Competitor Intelligence & Insights',
    import: 'Campaign Data Import',
    content: 'Content Studio',
    profile: 'Business Profile & Settings',
  }`

const newMap = `  const pageTitleMap = {
    overview: t('marketingManager.pageTitles.overview'),
    admin: t('marketingManager.pageTitles.admin'),
    members: t('marketingManager.pageTitles.members'),
    roles: t('marketingManager.pageTitles.roles'),
    audit: t('marketingManager.pageTitles.audit'),
    'audit-details': t('marketingManager.pageTitles.auditDetails'),
    approvals: t('marketingManager.pageTitles.approvals'),
    budget: t('marketingManager.pageTitles.budget'),
    'budget-review': t('marketingManager.pageTitles.budgetReview'),
    reports: t('marketingManager.pageTitles.reports'),
    insights: t('marketingManager.pageTitles.insights'),
    import: t('marketingManager.pageTitles.import'),
    content: t('marketingManager.pageTitles.content'),
    profile: t('marketingManager.pageTitles.profile'),
  }`

code = code.replace(oldMap, newMap)

code = code.replace(
  `  const currentTitle =
    page === 'audit' && selectedAuditRecord
      ? 'Audit Log Record Details'
      : pageTitleMap[page] || 'Marketing Manager Console'`,
  `  const currentTitle =
    page === 'audit' && selectedAuditRecord
      ? t('marketingManager.pageTitles.auditDetails')
      : pageTitleMap[page] || t('marketingManager.pageTitles.admin')`
)

fs.writeFileSync(filePath, code, 'utf-8')
console.log('MarketingManagerLayout updated!')
