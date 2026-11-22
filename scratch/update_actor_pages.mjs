import fs from 'node:fs'
import path from 'node:path'

const p = path.resolve('CastraView/src/actor-ui/ActorPages.jsx')
let c = fs.readFileSync(p, 'utf-8')
if (!c.includes("import { useLanguage }")) {
  c = "import { useLanguage } from '@/hooks/useLanguage'\n" + c
}
c = c.replace(
  'export function BudgetOptimizationPage({ notify }) {',
  'export function BudgetOptimizationPage({ notify }) {\n  const { t } = useLanguage()'
)
c = c.replace(
  'title="Phân bổ ngân sách theo hiệu suất"',
  "title={t('sharedPages.budgetOptimization.title')}"
)
c = c.replace(
  'subtitle="Phân tích hiệu quả kênh và tối ưu phân bổ dựa trên dữ liệu đã xác minh."',
  "subtitle={t('sharedPages.budgetOptimization.subtitle')}"
)

c = c.replace(
  'export function CompetitorInsightsPage({ notify }) {',
  'export function CompetitorInsightsPage({ notify }) {\n  const { t } = useLanguage()'
)
c = c.replace(
  'title="Đối thủ & xu hướng thị trường"',
  "title={t('sharedPages.competitorInsights.title')}"
)
c = c.replace(
  'subtitle="Phân tích đối thủ và tín hiệu ngành để bổ sung ngữ cảnh cho chiến lược và nội dung."',
  "subtitle={t('sharedPages.competitorInsights.subtitle')}"
)

fs.writeFileSync(p, c, 'utf-8')
console.log('ActorPages.jsx updated with useLanguage!')
