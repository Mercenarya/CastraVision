import fs from 'node:fs'
import path from 'node:path'

// 1. LeaderStrategyStudio.jsx
{
  const p = path.resolve('CastraView/src/leader/screens/LeaderStrategyStudio.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = code.replace(
    "onClick={() => notify?.('{t('leaderPages.strategyStudio.newStrategy')} optimization cycle initialized.')}",
    "onClick={() => notify?.(`${t('leaderPages.strategyStudio.newStrategy')} optimization cycle initialized.`)}"
  )
  code = code.replace(
    "<span>New Global Strategy</span>",
    "<span>{t('leaderPages.strategyStudio.newStrategy')}</span>"
  )
  fs.writeFileSync(p, code, 'utf-8')
  console.log('LeaderStrategyStudio.jsx fixed!')
}

// 2. LeaderDashboardView.jsx
{
  const p = path.resolve('CastraView/src/leader/ui/LeaderDashboardView.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = code.replace(
    'function KpiCards() {',
    'function KpiCards() {\n  const { t } = useLanguage()'
  )
  code = code.replace(
    'export function LeaderDashboardView({ _importCount, _onOpenBudget, onRefresh, onOpenPage, notify }) {',
    'export function LeaderDashboardView({ _importCount, _onOpenBudget, onRefresh, onOpenPage, notify }) {\n  const { t } = useLanguage()'
  )
  fs.writeFileSync(p, code, 'utf-8')
  console.log('LeaderDashboardView.jsx fixed!')
}
