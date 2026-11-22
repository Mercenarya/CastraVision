import fs from 'node:fs'
import path from 'node:path'

function ensureUseLanguage(code) {
  if (!code.includes("import { useLanguage }")) {
    code = code.replace(
      /import\s*\{([^}]+)\}\s*from\s*['"]react['"]/,
      "import {$1} from 'react'\nimport { useLanguage } from '@/hooks/useLanguage'"
    )
  }
  if (!code.includes("const { t } = useLanguage()")) {
    code = code.replace(
      /export default function (\w+)\(([^)]*)\)\s*\{/,
      "export default function $1($2) {\n  const { t } = useLanguage()"
    )
  }
  return code
}

// 1. CompetitorInsightsPage.jsx
{
  const p = path.resolve('CastraView/src/pages/CompetitorInsightsPage.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = ensureUseLanguage(code)

  code = code.replace('Updated 15 mins ago', "{t('sharedPages.competitorInsights.updatedAgo')}")
  code = code.replace(
    'Competitor Analysis &amp; Market Trends\n          </h1>',
    "{t('sharedPages.competitorInsights.title')}\n          </h1>"
  )
  code = code.replace(
    'Competitor Analysis & Market Trends\n          </h1>',
    "{t('sharedPages.competitorInsights.title')}\n          </h1>"
  )
  code = code.replace(
    'Monitor competitor activity, track market movements, and evaluate actionable marketing opportunities.',
    "{t('sharedPages.competitorInsights.subtitle')}"
  )
  code = code.replace('<span>Refresh Data</span>', "<span>{t('sharedPages.competitorInsights.refreshData')}</span>")
  code = code.replace('<span>Add Competitor</span>', "<span>{t('sharedPages.competitorInsights.addCompetitor')}</span>")
  code = code.replace('Competitors Monitored\n            </span>', "{t('sharedPages.competitorInsights.competitorsMonitored')}\n            </span>")
  code = code.replace('placeholder="Search competitors by name, classification, or ad platform..."', "placeholder={t('sharedPages.competitorInsights.searchPlaceholder')}")
  code = code.replace('placeholder="Search competitors..."', "placeholder={t('sharedPages.competitorInsights.searchPlaceholder')}")

  fs.writeFileSync(p, code, 'utf-8')
  console.log('CompetitorInsightsPage.jsx updated')
}

// 2. BudgetOptimizationPage.jsx
{
  const p = path.resolve('CastraView/src/pages/BudgetOptimizationPage.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = ensureUseLanguage(code)

  code = code.replace('Automated Rebalance Ready', "{t('sharedPages.budgetOptimization.badgeReady')}")
  code = code.replace('Performance-Based Budget Allocation', "{t('sharedPages.budgetOptimization.title')}")
  code = code.replace(
    'Optimize marketing channel distribution based on verified conversion return elasticity and marginal ROAS.',
    "{t('sharedPages.budgetOptimization.subtitle')}"
  )
  code = code.replace('<span>Refresh Analysis</span>', "<span>{t('sharedPages.budgetOptimization.refreshAnalysis')}</span>")
  code = code.replace('<span>Review Recommendation</span>', "<span>{t('sharedPages.budgetOptimization.reviewRecommendation')}</span>")
  code = code.replace('Budget Optimization Recommendation', "{t('sharedPages.budgetOptimization.cardTitle')}")
  code = code.replace(
    'Reallocate underperforming TikTok budget to Meta Ads and Google Search to maximize portfolio ROAS.',
    "{t('sharedPages.budgetOptimization.cardDesc')}"
  )
  code = code.replace('View Detailed Model Rationale', "{t('sharedPages.budgetOptimization.viewRationale')}")

  fs.writeFileSync(p, code, 'utf-8')
  console.log('BudgetOptimizationPage.jsx updated')
}

// 3. RecommendationReviewPage.jsx
{
  const p = path.resolve('CastraView/src/pages/RecommendationReviewPage.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = ensureUseLanguage(code)

  code = code.replace('title="Review Budget Allocation Proposal"', "title={t('sharedPages.recommendationReview.title')}")
  code = code.replace('subtitle="Inspect model rationale and projected performance before advancing to the approval queue."', "subtitle={t('sharedPages.recommendationReview.subtitle')}")
  code = code.replace('title="▥  Comprehensive Budget Shift Summary"', "title={t('sharedPages.recommendationReview.summarySection')}")
  code = code.replace('title="◯  Channel-Level Reallocation Plan"', "title={t('sharedPages.recommendationReview.channelSection')}")
  code = code.replace('title="◉  Optimization Rationale & Guardrail Verification"', "title={t('sharedPages.recommendationReview.rationaleSection')}")
  code = code.replace('<span>PROPOSED ALLOCATION SHARE</span>', "<span>{t('sharedPages.recommendationReview.share')}</span>")
  code = code.replace('<small className="block text-muted-foreground">CURRENT</small>', "<small className=\"block text-muted-foreground\">{t('sharedPages.recommendationReview.current')}</small>")
  code = code.replace('<small className="block text-muted-foreground">PROPOSED</small>', "<small className=\"block text-muted-foreground\">{t('sharedPages.recommendationReview.proposed')}</small>")
  code = code.replace('<small className="block text-muted-foreground">DELTA</small>', "<small className=\"block text-muted-foreground\">{t('sharedPages.recommendationReview.delta')}</small>")
  code = code.replace(
    '<p>Submitting moves this proposal directly to the FR04 Approval Queue for Manager/Admin sign-off. The budget will NOT be applied until formal approval is granted.</p>',
    "<p>{t('sharedPages.recommendationReview.governanceNote')}</p>"
  )
  code = code.replace('PROPOSAL TITLE<input', "{t('sharedPages.recommendationReview.proposalTitle')}<input")
  code = code.replace('SUBMISSION NOTE FOR APPROVER<textarea', "{t('sharedPages.recommendationReview.submissionNote')}<textarea")
  code = code.replace(
    "{submitted ? 'Submitted to Approval Queue' : 'Submit to Approval Queue'}",
    "{submitted ? t('sharedPages.recommendationReview.submittingBtn') : t('sharedPages.recommendationReview.submitBtn')}"
  )
  code = code.replace('Back to Optimization', "{t('sharedPages.recommendationReview.backBtn')}")

  fs.writeFileSync(p, code, 'utf-8')
  console.log('RecommendationReviewPage.jsx updated')
}

// 4. ReportsPage.jsx
{
  const p = path.resolve('CastraView/src/pages/ReportsPage.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = ensureUseLanguage(code)

  code = code.replace('Reporting Engine Ready', "{t('sharedPages.reports.badgeReady')}")
  code = code.replace('Synced 5 mins ago', "{t('sharedPages.reports.syncedAgo')}")
  code = code.replace('Export Periodic Reports\n          </h1>', "{t('sharedPages.reports.title')}\n          </h1>")
  code = code.replace(
    'Generate and download comprehensive marketing performance reports across all active SME channels.',
    "{t('sharedPages.reports.subtitle')}"
  )
  code = code.replace('Last 30 Days (Aug 1 - Aug 30, 2025)', "{t('sharedPages.reports.last30Days')}")
  code = code.replace('<span>Refresh Data</span>', "<span>{t('sharedPages.reports.refreshData')}</span>")
  code = code.replace('Configure Your Report</h2>', "{t('sharedPages.reports.configureTitle')}</h2>")
  code = code.replace(
    'Select parameters, active campaigns, and target KPI metrics for compilation.',
    "{t('sharedPages.reports.configureDesc')}"
  )
  code = code.replace('placeholder="Search reports by title or ID..."', "placeholder={t('sharedPages.reports.searchPlaceholder')}")
  code = code.replace('placeholder="Search reports..."', "placeholder={t('sharedPages.reports.searchPlaceholder')}")
  code = code.replace('<span>Export CSV</span>', "<span>{t('sharedPages.reports.exportCsv')}</span>")
  code = code.replace('<span>Export PDF</span>', "<span>{t('sharedPages.reports.exportPdf')}</span>")

  fs.writeFileSync(p, code, 'utf-8')
  console.log('ReportsPage.jsx updated')
}
