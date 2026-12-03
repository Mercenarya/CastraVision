import fs from 'node:fs'
import path from 'node:path'

function ensureUseLanguage(code) {
  if (!code.includes("import { useLanguage }")) {
    if (code.includes("import React, { useState } from 'react'")) {
      code = code.replace(
        "import React, { useState } from 'react'",
        "import React, { useState } from 'react'\nimport { useLanguage } from '@/hooks/useLanguage'"
      )
    } else if (code.includes("import { useState } from 'react'")) {
      code = code.replace(
        "import { useState } from 'react'",
        "import { useState } from 'react'\nimport { useLanguage } from '@/hooks/useLanguage'"
      )
    } else {
      code = "import { useLanguage } from '@/hooks/useLanguage'\n" + code
    }
  }
  if (!code.includes("const { t } = useLanguage()")) {
    code = code.replace(
      /export default function (\w+)\(([^)]*)\)\s*\{/,
      "export default function $1($2) {\n  const { t } = useLanguage()"
    )
  }
  return code
}

// 1. LeaderDashboardView.jsx
{
  const p = path.resolve('CastraView/src/leader/ui/LeaderDashboardView.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = ensureUseLanguage(code)

  code = code.replace('<span className="ldr-kpi-label">ASSIGNED CAMPAIGNS</span>', '<span className="ldr-kpi-label">{t(\'leaderPages.dashboard.assignedCampaigns\')}</span>')
  code = code.replace('<span className="ldr-kpi-unit">Active</span>', '<span className="ldr-kpi-unit">{t(\'leaderPages.dashboard.activeCampaignsBadge\')}</span>')
  code = code.replace('<div className="ldr-kpi-sub">Across 3 marketing channels</div>', '<div className="ldr-kpi-sub">{t(\'leaderPages.dashboard.acrossChannels\')}</div>')
  code = code.replace('<span className="ldr-kpi-label">TASKS COMPLETED</span>', '<span className="ldr-kpi-label">{t(\'leaderPages.dashboard.tasksCompleted\')}</span>')
  code = code.replace('<div className="ldr-kpi-sub">Sprint deadline in 2 days</div>', '<div className="ldr-kpi-sub">{t(\'leaderPages.dashboard.sprintDeadline\')}</div>')
  code = code.replace('<span className="ldr-kpi-label">PENDING CONTENT REVIEWS</span>', '<span className="ldr-kpi-label">{t(\'leaderPages.dashboard.pendingReviews\')}</span>')
  code = code.replace('<span className="ldr-kpi-badge ldr-kpi-badge-amber">Action Req</span>', '<span className="ldr-kpi-badge ldr-kpi-badge-amber">{t(\'leaderPages.dashboard.actionReq\')}</span>')
  code = code.replace('placeholder="Search deliverables or submitters..."', "placeholder={t('leaderPages.dashboard.searchPlaceholder')}")
  code = code.replace('placeholder="Search deliverables or submitters"', "placeholder={t('leaderPages.dashboard.searchPlaceholder')}")

  fs.writeFileSync(p, code, 'utf-8')
  console.log('LeaderDashboardView.jsx updated')
}

// 2. LeaderBudgetReview.jsx
{
  const p = path.resolve('CastraView/src/leader/screens/LeaderBudgetReview.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = ensureUseLanguage(code)

  code = code.replace('PENDING REVIEW', "{t('leaderPages.budgetReview.pendingReview')}")
  code = code.replace('BUDGET ALLOCATION PROPOSAL', "{t('leaderPages.budgetReview.proposalTitle')}")
  code = code.replace('Version 1.0 (Autonomous Pipeline)', "{t('leaderPages.budgetReview.versionTag')}")
  code = code.replace('Proposal Review — Dynamic Budget Reallocation', "{t('leaderPages.budgetReview.heading')}")
  code = code.replace('Reject with Reason', "{t('leaderPages.budgetReview.rejectReason')}")
  code = code.replace('<span>⇪</span> Escalate to Manager', "<span>⇪</span> {t('leaderPages.budgetReview.escalateManager')}")
  code = code.replace('FR04 Human-in-the-Loop Governance Notice', "{t('leaderPages.budgetReview.governanceNotice')}")

  fs.writeFileSync(p, code, 'utf-8')
  console.log('LeaderBudgetReview.jsx updated')
}

// 3. LeaderCampaigns.jsx
{
  const p = path.resolve('CastraView/src/leader/screens/LeaderCampaigns.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = ensureUseLanguage(code)

  code = code.replace('Campaign Management\n', "{t('leaderPages.campaigns.title')}\n")
  code = code.replace('LEADER WORKSPACE', "{t('leaderPages.campaigns.workspaceBadge')}")
  code = code.replace(
    'Monitor, coordinate, and allocate budget across Squad multi-channel growth campaigns.',
    "{t('leaderPages.campaigns.subtitle')}"
  )
  code = code.replace('Create Campaign', "{t('leaderPages.campaigns.createCampaign')}")
  code = code.replace('placeholder="Search campaigns, squad, channel..."', "placeholder={t('leaderPages.campaigns.searchPlaceholder')}")

  fs.writeFileSync(p, code, 'utf-8')
  console.log('LeaderCampaigns.jsx updated')
}

// 4. LeaderPerformance.jsx
{
  const p = path.resolve('CastraView/src/leader/screens/LeaderPerformance.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = ensureUseLanguage(code)

  code = code.replace('Performance Diagnostics\n', "{t('leaderPages.performance.title')}\n")
  code = code.replace('NODE-ALPHA-90', "{t('leaderPages.performance.nodeBadge')}")
  code = code.replace(
    'Cross-channel campaign analytics and deliverable throughput for Growth Squad Alpha.',
    "{t('leaderPages.performance.subtitle')}"
  )
  code = code.replace('Export Report', "{t('leaderPages.performance.exportReport')}")
  code = code.replace('Total Squad Spend', "{t('leaderPages.performance.totalSpend')}")
  code = code.replace('placeholder="Filter squad members..."', "placeholder={t('leaderPages.performance.filterPlaceholder')}")

  fs.writeFileSync(p, code, 'utf-8')
  console.log('LeaderPerformance.jsx updated')
}

// 5. LeaderStrategyStudio.jsx
{
  const p = path.resolve('CastraView/src/leader/screens/LeaderStrategyStudio.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = ensureUseLanguage(code)

  code = code.replace('Autonomous Architecture Control', "{t('leaderPages.strategyStudio.title')}")
  code = code.replace(
    'Review AI-generated macro marketing strategies, evaluate risk matrices, and enforce global inference guardrails across growth squads.',
    "{t('leaderPages.strategyStudio.subtitle')}"
  )
  code = code.replace('New Global Strategy', "{t('leaderPages.strategyStudio.newStrategy')}")
  code = code.replace('Governance Settings', "{t('leaderPages.strategyStudio.governanceSettings')}")
  code = code.replace('Aggregate Strategy Confidence', "{t('leaderPages.strategyStudio.aggregateConfidence')}")
  code = code.replace('Active Algorithmic Directives', "{t('leaderPages.strategyStudio.activeDirectives')}")

  fs.writeFileSync(p, code, 'utf-8')
  console.log('LeaderStrategyStudio.jsx updated')
}

// 6. MemberDashboardView.jsx
{
  const p = path.resolve('CastraView/src/member/ui/MemberDashboardView.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = ensureUseLanguage(code)

  code = code.replace('My Priority Tasks', "{t('memberPages.dashboard.myPriorityTasks')}")
  code = code.replace('No tasks match your current filter.', "{t('memberPages.dashboard.noTasksMatch')}")
  code = code.replace('AI Content Studio', "{t('memberPages.dashboard.contentStudio')}")
  code = code.replace('Member Fast-Path', "{t('memberPages.dashboard.memberFastPath')}")
  code = code.replace(
    'Create marketing content aligned with your assigned campaign strategy.',
    "{t('memberPages.dashboard.createContentAligned')}"
  )
  code = code.replace('AI Work Assistant', "{t('memberPages.dashboard.workAssistant')}")
  code = code.replace('Real-time contextual tips', "{t('memberPages.dashboard.realTimeTips')}")
  code = code.replace('Current Sprint Velocity', "{t('memberPages.dashboard.sprintVelocity')}")
  code = code.replace('placeholder="Search task by title, campaign, or due date..."', "placeholder={t('memberPages.dashboard.searchPlaceholder')}")

  fs.writeFileSync(p, code, 'utf-8')
  console.log('MemberDashboardView.jsx updated')
}

// 7. MemberStrategyReferences.jsx
{
  const p = path.resolve('CastraView/src/member/screens/MemberStrategyReferences.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = ensureUseLanguage(code)

  code = code.replace('Strategy References', "{t('memberPages.strategyReferences.title')}")
  code = code.replace('READ-ONLY // SQUAD BLUEPRINT', "{t('memberPages.strategyReferences.blueprintBadge')}")
  code = code.replace('FR03 Reference Library', "{t('memberPages.strategyReferences.libraryTitle')}")
  code = code.replace(
    'Approved brand positioning, audience personas, and platform messaging guidelines for creative deliverables.',
    "{t('memberPages.strategyReferences.subtitle')}"
  )
  code = code.replace('Primary Strategic Angle', "{t('memberPages.strategyReferences.primaryAngle')}")
  code = code.replace('Direct-to-Consumer Authenticity', "{t('memberPages.strategyReferences.authenticity')}")
  code = code.replace('Rapid Value Demonstration', "{t('memberPages.strategyReferences.rapidValue')}")
  code = code.replace('CREATIVE SPECIFICATION', "{t('memberPages.strategyReferences.creativeSpec')}")

  fs.writeFileSync(p, code, 'utf-8')
  console.log('MemberStrategyReferences.jsx updated')
}

// 8. ActorPages.jsx (legacy views)
{
  const p = path.resolve('CastraView/src/actor-ui/ActorPages.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = ensureUseLanguage(code)

  code = code.replace('Budget Optimization', "{t('memberPages.actorPages.budgetTitle')}")
  code = code.replace('Competitor Intelligence', "{t('memberPages.actorPages.competitorTitle')}")

  fs.writeFileSync(p, code, 'utf-8')
  console.log('ActorPages.jsx updated')
}
