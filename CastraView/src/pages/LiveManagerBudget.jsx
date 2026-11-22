import { useState } from 'react'
import {
  Wallet,
  TrendingUp,
  Sparkles,
  RefreshCw,
  ArrowRight,
  Download,
  RotateCcw,
  Bot,
  CheckCircle2,
} from 'lucide-react'
import WorkflowPerformance from '../leader/screens/WorkflowPerformance'
import WorkflowInbox from '../leader/WorkflowInbox'
import { workflow } from '../services/leaderWorkflow'
import { Button } from '@/components/ui/button'

const TIMEFRAMES = [
  { id: '7d', label: '7 Ngày' },
  { id: '14d', label: '14 Ngày' },
  { id: '30d', label: '30 Ngày' },
  { id: 'quarter', label: 'Quý này' },
]

const DEFAULT_CHANNELS = [
  {
    id: 'meta',
    initial: 'M',
    name: 'Meta Ads',
    subtext: 'Advantage+ & Retargeting',
    currentSpend: 45000,
    currentPercent: 36.0,
    recommendedSpend: 52500,
    recommendedPercent: 42.0,
    changeAmount: 7500,
    changePercent: 16.7,
    currentRoas: 3.85,
    projectedRoas: 4.80,
    status: 'Scaling Budget',
    statusType: 'success',
    color: 'text-secondary',
    barColor: 'bg-secondary',
    directive: 'Hiệu quả chuyển đổi cao. +$7,500 (+16.7%) để đón đầu nhu cầu khách hàng đang gia tăng.',
  },
  {
    id: 'google',
    initial: 'G',
    name: 'Google Search Ads',
    subtext: 'PMax & Exact Match',
    currentSpend: 50000,
    currentPercent: 40.0,
    recommendedSpend: 47500,
    recommendedPercent: 38.0,
    changeAmount: -2500,
    changePercent: -5.0,
    currentRoas: 4.12,
    projectedRoas: 4.50,
    status: 'Optimized',
    statusType: 'neutral',
    color: 'text-primary',
    barColor: 'bg-primary-container',
    directive: 'Lượng tìm kiếm ổn định. -$2,500 (-5.0%) điều chuyển sang các kênh tăng trưởng mà không ảnh hưởng từ khóa cốt lõi.',
  },
  {
    id: 'tiktok',
    initial: 'T',
    name: 'TikTok Video Ads',
    subtext: 'Spark Ads & TopView',
    currentSpend: 20000,
    currentPercent: 16.0,
    recommendedSpend: 16000,
    recommendedPercent: 12.8,
    changeAmount: -4000,
    changePercent: -20.0,
    currentRoas: 2.10,
    projectedRoas: 3.20,
    status: 'Spend Reduced',
    statusType: 'danger',
    color: 'text-error',
    barColor: 'bg-error',
    directive: 'CPA tăng vượt ngưỡng trần. -$4,000 (-20.0%) cắt giảm chi tiêu để bảo toàn ROI đến khi có bộ creative mới.',
  },
  {
    id: 'email',
    initial: 'E',
    name: 'Email Marketing',
    subtext: 'Retention & SMS Triggers',
    currentSpend: 10000,
    currentPercent: 8.0,
    recommendedSpend: 9000,
    recommendedPercent: 7.2,
    changeAmount: -1000,
    changePercent: -10.0,
    currentRoas: 5.90,
    projectedRoas: 6.10,
    status: 'Stable Return',
    statusType: 'neutral',
    color: 'text-tertiary-container',
    barColor: 'bg-tertiary-container',
    directive: 'Kênh giữ chân khách hàng trung thành bền vững. -$1,000 (-10.0%) để tối ưu biên lợi nhuận cận biên.',
  },
]

export default function LiveManagerBudget() {
  const [proposal, setProposal] = useState(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [timeframe, setTimeframe] = useState('quarter')
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [showLiveWorkflow, setShowLiveWorkflow] = useState(false)
  const [draftSaved, setDraftSaved] = useState(false)

  async function created(id) {
    try {
      const saved = await workflow('proposal', { id })
      if (!saved || saved.id !== id) {
        throw new Error('Chưa xác nhận được đề xuất đã lưu. Hãy kiểm tra hàng đợi trước khi thử lại.')
      }
      setProposal(id)
      setError('')
      setRevision((n) => n + 1)
      window.dispatchEvent(new Event('castra:workflow-changed'))
    } catch (cause) {
      setError(cause.message)
    }
  }

  const handleRefresh = () => {
    setIsRefreshing(true)
    setTimeout(() => {
      setIsRefreshing(false)
    }, 650)
  }

  const handleSaveDraft = () => {
    setDraftSaved(true)
    setTimeout(() => {
      setDraftSaved(false)
    }, 3000)
  }

  const exportCsv = () => {
    const headers = [
      'Kênh tiếp thị',
      'Ngân sách hiện tại',
      'Ngân sách khuyến nghị',
      'Chênh lệch',
      'ROAS Hiện tại',
      'ROAS Dự kiến',
      'Trạng thái',
    ]
    const rows = DEFAULT_CHANNELS.map((c) => [
      c.name,
      `$${c.currentSpend.toLocaleString()}`,
      `$${c.recommendedSpend.toLocaleString()}`,
      `${c.changeAmount >= 0 ? '+' : ''}$${c.changeAmount.toLocaleString()} (${c.changePercent}%)`,
      `${c.currentRoas.toFixed(2)}x`,
      `${c.projectedRoas.toFixed(2)}x`,
      c.status,
    ])
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n')
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `Budget_Allocation_${timeframe}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // If viewing a created proposal, show the standard proposal queue screen with a return button
  if (proposal) {
    return (
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg bg-surface-container border border-primary-container/40">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-primary">
              <CheckCircle2 className="w-4 h-4 text-secondary" />
              <span>Đã khởi tạo đề xuất thành công: #{proposal}</span>
            </div>
            <p className="text-xs text-on-surface-variant mt-1" role="status">
              Ngân sách chưa tự động áp dụng và đang chờ duyệt theo chính sách RBAC.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => setProposal(null)}
            className="border-outline-variant bg-surface-container-high hover:bg-surface-bright text-on-surface text-xs font-semibold"
          >
            Quay lại ngân sách
          </Button>
        </div>
        <WorkflowInbox key={proposal} initialId={proposal} />
      </section>
    )
  }

  // If user chooses to switch to the campaign performance & workflow form
  if (showLiveWorkflow) {
    return (
      <section className="space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-outline-variant">
          <div>
            <h1 className="text-2xl font-bold text-on-surface tracking-tight">Chiến dịch & Quản lý ngân sách thực tế</h1>
            <p className="text-xs text-on-surface-variant mt-1">
              Thực hiện phân tích theo dữ liệu nhập và gửi đề xuất vào hàng đợi phê duyệt.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => setShowLiveWorkflow(false)}
            className="border-outline-variant bg-surface-container-high hover:bg-surface-bright text-on-surface text-xs font-semibold"
          >
            Xem tổng quan đề xuất AI
          </Button>
        </div>
        {error && (
          <div className="p-3 bg-error/15 border border-error/40 text-error rounded-lg text-xs" role="alert">
            {error}
          </div>
        )}
        <WorkflowPerformance revision={revision} onCreated={created} />
      </section>
    )
  }

  return (
    <section className="space-y-6" aria-label="Budget Allocation Dashboard">
      {/* ── TOP HEADER ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-on-surface tracking-tight">
            Performance-Based Budget Allocation
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Tối ưu hóa ngân sách tiếp thị dựa trên hiệu suất từng kênh và phân tích định hướng từ AI.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface border border-outline-variant text-xs font-semibold transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-secondary ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Làm mới phân tích</span>
          </Button>
          <Button
            type="button"
            onClick={() => setShowLiveWorkflow(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-container hover:bg-primary-container/90 text-on-primary-container font-bold text-xs transition-colors shadow-sm cursor-pointer"
          >
            <span>Tạo đề xuất ngân sách</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-error/15 border border-error/40 text-error rounded-lg text-xs" role="alert">
          {error}
        </div>
      )}

      {draftSaved && (
        <div className="p-3 bg-secondary-container/15 border border-secondary/40 text-secondary rounded-lg text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-secondary" />
          <span>Đã lưu bản nháp phân bổ ngân sách thành công!</span>
        </div>
      )}

      {/* ── AI DIRECTIVE SUMMARY BANNER ── */}
      <div className="bg-surface-container border border-primary-container/40 rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="w-9 h-9 rounded-lg bg-primary-container/20 border border-primary-container/40 flex items-center justify-center text-primary-container flex-shrink-0">
            <Sparkles className="w-5 h-5 text-primary" />
          </div>
          <div>
            <span className="text-xs font-bold text-on-surface block">
              Budget Optimization Recommendation
            </span>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Tái phân bổ ngân sách TikTok đang kém hiệu quả sang Meta Ads để tối ưu tỷ suất lợi nhuận gộp danh mục.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="px-2.5 py-1 rounded bg-surface-container-lowest border border-outline-variant text-secondary text-xs font-mono font-medium flex items-center gap-1.5">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-secondary"></span>
            </span>
            Active Recommendation Ready
          </span>
        </div>
      </div>

      {/* ── TOP KPI METRIC CARDS (3 CLEAN CORE METRICS) ── */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Total Marketing Budget */}
        <div className="bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-mono text-on-surface-variant uppercase tracking-wider">
            <span>Tổng ngân sách tiếp thị</span>
            <Wallet className="w-5 h-5 text-primary" />
          </div>
          <div className="mt-4 flex items-baseline gap-2.5">
            <span className="text-3xl font-bold text-on-surface font-sans">$125,000</span>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-surface-container-lowest text-secondary border border-outline-variant">
              +8.5%
            </span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-outline-variant/60 text-xs text-on-surface-variant">
            <span>So với chu kỳ trước ($115,200)</span>
          </div>
        </div>

        {/* Card 2: Current ROAS */}
        <div className="bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-mono text-on-surface-variant uppercase tracking-wider">
            <span>Current ROAS</span>
            <TrendingUp className="w-5 h-5 text-secondary" />
          </div>
          <div className="mt-4 flex items-baseline gap-2.5">
            <span className="text-3xl font-bold text-on-surface font-sans">3.42x</span>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-surface-container-lowest text-secondary border border-outline-variant">
              +0.28x
            </span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-outline-variant/60 text-xs text-on-surface-variant">
            <span>Tỷ suất lợi nhuận gộp trung bình mọi chiến dịch</span>
          </div>
        </div>

        {/* Card 3: Projected ROAS */}
        <div className="bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-mono text-on-surface-variant uppercase tracking-wider">
            <span>Projected ROAS (Dự kiến)</span>
            <Sparkles className="w-5 h-5 text-tertiary-container" />
          </div>
          <div className="mt-4 flex items-baseline gap-2.5">
            <span className="text-3xl font-bold text-primary font-sans">4.65x</span>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-surface-container-lowest text-primary border border-outline-variant">
              +1.23x Dự kiến
            </span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-outline-variant/60 text-xs text-on-surface-variant">
            <span>Ước tính sau khi áp dụng tái phân bổ từ AI</span>
          </div>
        </div>
      </section>

      {/* ── MAIN SPLIT CONTENT GRID (8 COLS LEFT, 4 COLS RIGHT) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT: CHANNEL BUDGET DISTRIBUTION WITH COMPARATIVE BARS (8 COLS) */}
        <div className="lg:col-span-8 bg-surface-container border border-outline-variant rounded-lg p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-outline-variant gap-3">
            <div>
              <h2 className="text-base font-bold text-on-surface">Channel Budget Distribution & Recommendation</h2>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Biến động phân bổ ngân sách các kênh theo hiệu suất sinh lời thực tế.
              </p>
            </div>
            {/* Timeframe Filter Tabs */}
            <div className="flex items-center bg-surface-container-lowest border border-outline-variant rounded-lg p-1 text-xs">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setTimeframe(tf.id)}
                  className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
                    timeframe === tf.id
                      ? 'bg-surface-container-high text-on-surface font-semibold border border-outline-variant/60 shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {tf.label}
                </button>
              ))}
            </div>
          </div>

          {/* Channel Visual Progress Stack */}
          <div className="space-y-4">
            {DEFAULT_CHANNELS.map((ch) => (
              <div key={ch.id} className="p-4 bg-surface-container-low border border-outline-variant rounded-lg space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded bg-surface-container-high border border-outline-variant font-mono text-xs font-bold flex items-center justify-center text-primary">
                      {ch.initial}
                    </span>
                    <span className="text-sm font-semibold text-on-surface">{ch.name}</span>
                    <span className="text-[11px] text-on-surface-variant font-mono">{ch.subtext}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-on-surface-variant">
                      Expected ROAS: <strong className="text-on-surface">{ch.projectedRoas.toFixed(2)}x</strong>
                    </span>
                    <span
                      className={`text-xs font-mono font-semibold px-2 py-0.5 rounded bg-surface-container-lowest border border-outline-variant ${
                        ch.changeAmount >= 0 ? 'text-secondary' : 'text-error'
                      }`}
                    >
                      {ch.changeAmount >= 0 ? '+' : ''}${Math.abs(ch.changeAmount).toLocaleString()} ({ch.changePercent > 0 ? '+' : ''}{ch.changePercent}%)
                    </span>
                  </div>
                </div>

                {/* Visual Bars (Current vs Recommended) */}
                <div className="space-y-1.5 text-xs text-on-surface-variant">
                  <div className="flex justify-between items-center text-[11px]">
                    <span>Hiện tại: ${ch.currentSpend.toLocaleString()} ({ch.currentPercent}%)</span>
                    <span className={`font-medium ${ch.color}`}>
                      Khuyến nghị: ${ch.recommendedSpend.toLocaleString()} ({ch.recommendedPercent}%)
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="w-full bg-surface-container-lowest h-2 rounded-full overflow-hidden border border-outline-variant/50">
                      <div className="bg-outline-variant h-full rounded-full" style={{ width: `${ch.currentPercent}%` }} />
                    </div>
                    <div className="w-full bg-surface-container-lowest h-2 rounded-full overflow-hidden border border-outline-variant/50">
                      <div className={`${ch.barColor} h-full rounded-full`} style={{ width: `${ch.recommendedPercent}%` }} />
                    </div>
                  </div>
                  <p className="text-[11px] text-on-surface-variant pt-1">{ch.directive}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Bottom Legend */}
          <div className="flex items-center justify-between pt-3 border-t border-outline-variant/60 text-xs text-on-surface-variant">
            <div className="flex items-center gap-5">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-2 rounded-sm bg-outline-variant"></span>
                Ngân sách hiện tại
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-2 rounded-sm bg-secondary"></span>
                Ngân sách khuyến nghị
              </span>
            </div>
            <span className="font-mono text-secondary">Tổng tái phân bổ: $125,000 Zero-Sum</span>
          </div>
        </div>

        {/* RIGHT: AI REALLOCATION DIRECTIVES (4 COLS) */}
        <div className="lg:col-span-4 bg-surface-container border border-outline-variant rounded-lg p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant">
              <div className="flex items-center gap-2">
                <Bot className="w-5 h-5 text-primary" />
                <h3 className="text-base font-bold text-on-surface">Chỉ thị tái phân bổ từ AI</h3>
              </div>
              <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-surface-container-lowest text-primary border border-outline-variant">
                MARKETING AI
              </span>
            </div>

            {/* Directives List */}
            <div className="space-y-3">
              {DEFAULT_CHANNELS.map((ch) => (
                <div
                  key={ch.id}
                  className={`p-3 bg-surface-container-low border rounded-lg ${
                    ch.statusType === 'danger'
                      ? 'border-error/30 bg-surface-container-lowest/60'
                      : 'border-outline-variant'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className={`text-xs font-bold flex items-center gap-1.5 ${ch.color}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${ch.barColor}`}></span>
                      {ch.name}
                    </span>
                    <span
                      className={`text-[11px] font-mono font-semibold ${
                        ch.changeAmount >= 0 ? 'text-secondary' : 'text-error'
                      }`}
                    >
                      {ch.changeAmount >= 0 ? '+' : ''}${Math.abs(ch.changeAmount).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant leading-relaxed">{ch.directive}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Action button */}
          <div className="pt-3 border-t border-outline-variant">
            <Button
              type="button"
              onClick={() => setShowLiveWorkflow(true)}
              className="w-full py-2.5 px-3 rounded-lg bg-primary-container hover:bg-primary-container/90 text-on-primary-container text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer"
            >
              <span>Xem & Áp dụng đề xuất</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* ── BOTTOM SECTION: CHANNEL REALLOCATION TABLE & VARIANCE MATRIX ── */}
      <section className="bg-surface-container border border-outline-variant rounded-lg p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-outline-variant gap-3">
          <div>
            <h2 className="text-base font-bold text-on-surface">Channel Reallocation Details & Variance Matrix</h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              So sánh chi tiết từng kênh giữa phân bổ hiện thời và khuyến nghị từ thuật toán AI.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={exportCsv}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface border border-outline-variant text-xs font-medium transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-secondary" />
              <span>Xuất CSV</span>
            </Button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-variant text-[11px] font-mono text-on-surface-variant uppercase tracking-wider bg-surface-container-lowest">
                <th className="py-3 px-4">Kênh tiếp thị</th>
                <th className="py-3 px-4">Ngân sách hiện tại</th>
                <th className="py-3 px-4">Ngân sách khuyến nghị</th>
                <th className="py-3 px-4">Thay đổi ngân sách</th>
                <th className="py-3 px-4">ROAS Hiện tại</th>
                <th className="py-3 px-4">ROAS Dự kiến</th>
                <th className="py-3 px-4">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/50 text-sm text-on-surface">
              {DEFAULT_CHANNELS.map((ch) => (
                <tr key={ch.id} className="hover:bg-surface-container-high/40 transition-colors">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded bg-surface-container-high border border-outline-variant font-mono text-xs font-bold flex items-center justify-center text-primary">
                        {ch.initial}
                      </span>
                      <div>
                        <span className="font-semibold block leading-tight">{ch.name}</span>
                        <span className="text-[11px] text-on-surface-variant font-mono">{ch.subtext}</span>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-mono">${ch.currentSpend.toLocaleString()}</td>
                  <td className="py-3.5 px-4 font-mono font-semibold text-on-surface">
                    ${ch.recommendedSpend.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`font-mono text-xs px-2 py-0.5 rounded bg-surface-container-lowest border border-outline-variant font-semibold ${
                        ch.changeAmount >= 0 ? 'text-secondary' : 'text-error'
                      }`}
                    >
                      {ch.changeAmount >= 0 ? '+' : ''}${Math.abs(ch.changeAmount).toLocaleString()} ({ch.changePercent > 0 ? '+' : ''}{ch.changePercent}%)
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-on-surface-variant">{ch.currentRoas.toFixed(2)}x</td>
                  <td className={`py-3.5 px-4 font-mono font-semibold ${ch.color}`}>{ch.projectedRoas.toFixed(2)}x</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`text-xs px-2 py-0.5 rounded bg-surface-container-lowest border border-outline-variant font-medium ${
                        ch.statusType === 'success'
                          ? 'text-secondary'
                          : ch.statusType === 'danger'
                            ? 'text-error'
                            : 'text-on-surface-variant'
                      }`}
                    >
                      {ch.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-outline-variant bg-surface-container-lowest font-mono text-xs">
              <tr className="text-on-surface font-semibold">
                <td className="py-3 px-4 uppercase text-on-surface-variant">Tổng danh mục</td>
                <td className="py-3 px-4">$125,000</td>
                <td className="py-3 px-4 text-primary">$125,000</td>
                <td className="py-3 px-4 text-secondary">$0 (Zero-Sum Shift)</td>
                <td className="py-3 px-4 text-on-surface-variant">3.42x</td>
                <td className="py-3 px-4 text-primary">4.65x</td>
                <td className="py-3 px-4 text-secondary font-medium">+1.23x Dự kiến</td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Primary & Secondary Action Buttons Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between pt-4 border-t border-outline-variant gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => setTimeframe('quarter')}
            className="px-4 py-2 rounded-lg bg-surface-container-lowest hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface border border-outline-variant text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-on-surface-variant" />
            <span>Đặt lại phân bổ</span>
          </Button>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={handleSaveDraft}
              className="px-4 py-2 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface border border-outline-variant text-xs font-semibold transition-colors cursor-pointer"
            >
              Lưu bản nháp phân bổ
            </Button>
            <Button
              type="button"
              onClick={() => setShowLiveWorkflow(true)}
              className="px-4 py-2 rounded-lg bg-primary-container hover:bg-primary-container/90 text-on-primary-container font-bold text-xs flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
            >
              <span>Tạo & Gửi đề xuất phê duyệt</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </section>
    </section>
  )
}
