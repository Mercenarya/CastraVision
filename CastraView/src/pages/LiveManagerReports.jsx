import React, { useCallback, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import {
  FileText,
  Table,
  RefreshCw,
  Download,
  Calendar,
  Check,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Sliders,
  Sparkles,
} from 'lucide-react'
import { useWorkflowQuery } from '../hooks/useLeaderWorkflow'
import { useManagerQuery } from '../hooks/useManagerQuery'
import { createReport, downloadReport, getReportFile, reportHistory } from '../services/managerTools'

const METRIC_LABELS = {
  spend: 'Chi tiêu (Spend)',
  impressions: 'Lượt hiển thị (Impressions)',
  clicks: 'Lượt nhấp (Clicks)',
  conversions: 'Lượt chuyển đổi (Conversions)',
  ctr: 'Tỷ lệ nhấp (CTR %)',
  cpa: 'Chi phí/Chuyển đổi (CPA)',
  roas: 'Lợi nhuận quảng cáo (ROAS)',
  revenue: 'Doanh thu (Revenue)',
}

export default function LiveManagerReports({ workspaceId }) {
  const campaigns = useWorkflowQuery('campaigns', { limit: 100 })
  const [selected, setSelected] = useState([])
  const [chosen, setChosen] = useState(Object.keys(METRIC_LABELS))
  const [timeframeMode, setTimeframeMode] = useState('30d')
  const [from, setFrom] = useState(() => new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10))
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10))
  const [offset, setOffset] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState('')
  const running = useRef(false)
  const request = useRef({ fingerprint: '', id: '' })

  const loadHistory = useCallback((signal) => reportHistory(offset, signal), [offset])
  const history = useManagerQuery(`${workspaceId}:${offset}`, loadHistory)

  // Segmented timeframe presets
  function applyTimeframe(mode) {
    setTimeframeMode(mode)
    const today = new Date()
    const todayStr = today.toISOString().slice(0, 10)
    setTo(todayStr)

    if (mode === '7d') {
      const past = new Date(today.getTime() - 6 * 86400000).toISOString().slice(0, 10)
      setFrom(past)
    } else if (mode === '30d') {
      const past = new Date(today.getTime() - 29 * 86400000).toISOString().slice(0, 10)
      setFrom(past)
    } else if (mode === 'mtd') {
      const mtd = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().slice(0, 10)
      setFrom(mtd)
    } else if (mode === 'prev_month') {
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1).toISOString().slice(0, 10)
      const end = new Date(today.getFullYear(), today.getMonth(), 0).toISOString().slice(0, 10)
      setFrom(start)
      setTo(end)
    }
  }

  async function exportReport(format) {
    if (running.current) return
    running.current = true
    setBusy(true)
    setError('')
    setCreated('')

    const data = { from, to, campaignIds: [...selected].sort(), metrics: chosen, format }
    const fingerprint = JSON.stringify(data)
    if (request.current.fingerprint !== fingerprint) {
      request.current = { fingerprint, id: crypto.randomUUID() }
    }

    try {
      const result = await createReport({ ...data, requestId: request.current.id })
      downloadReport(result)
      setCreated(`Đã xuất và lưu báo cáo ${result.id.slice(0, 8)} (${format.toUpperCase()}).`)
      history.reload()
    } catch (cause) {
      setError(cause.message || 'Không thể tạo báo cáo.')
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  async function download(id) {
    if (running.current) return
    running.current = true
    setBusy(true)
    setError('')
    try {
      const file = await getReportFile(id)
      downloadReport(file)
    } catch (cause) {
      setError(cause.message || 'Không thể tải file báo cáo.')
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  const toggle = (list, item) => (list.includes(item) ? list.filter((i) => i !== item) : [...list, item])

  const selectAllCampaigns = (selectAll) => {
    if (selectAll) {
      const allIds = (campaigns.data?.items || []).slice(0, 30).map((c) => c.id)
      setSelected(allIds)
    } else {
      setSelected([])
    }
  }

  return (
    <section className="space-y-6 max-w-7xl mx-auto w-full pb-10" aria-label="Xuất báo cáo định kỳ">
      {/* ── 1. PAGE HEADER ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container-lowest border border-outline-variant text-secondary text-xs font-mono font-medium">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary-container opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-secondary-container" />
              </span>
              HỆ THỐNG BÁO CÁO • SẴN SÀNG
            </span>
            <span className="text-xs text-on-surface-variant font-mono">
              Workspace ID: {workspaceId ? `${workspaceId.slice(0, 8)}…` : 'Tất cả'}
            </span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold text-on-surface tracking-tight">
            Xuất Báo Cáo Định Kỳ
          </h1>
          <p className="text-sm text-on-surface-variant max-w-2xl">
            Tạo và xuất báo cáo hiệu suất tiếp thị đa kênh đã được chứng thực dữ liệu phục vụ điều hành và chia sẻ nội bộ.
          </p>
        </div>

        {/* Quick Refresh */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              campaigns.reload?.()
              history.reload?.()
            }}
            disabled={busy || campaigns.loading}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface border border-outline-variant text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-secondary ${campaigns.loading ? 'animate-spin' : ''}`} />
            <span>Làm mới dữ liệu</span>
          </button>
        </div>
      </div>

      {/* ── 2. ALERT & STATUS NOTICES ── */}
      {error && (
        <div className="p-4 rounded-lg bg-error-container/20 border border-error text-error text-sm flex items-center gap-3" role="alert">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {created && (
        <div className="p-4 rounded-lg bg-success/15 border border-success/40 text-success text-sm flex items-center gap-3" role="status">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          <span>{created}</span>
        </div>
      )}

      {/* ── 3. MAIN 2-COLUMN SPLIT (7 COLS / 5 COLS) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* ── LEFT COLUMN: REPORT CONFIGURATION (7 COLS) ── */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          <div className="bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col gap-6 shadow-sm">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-outline-variant/60 pb-4">
              <div>
                <h2 className="text-base font-bold text-on-surface flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-primary-container" />
                  <span>Cấu hình thông số báo cáo</span>
                </h2>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Chọn khoảng thời gian, chiến dịch hoạt động và các chỉ số đo lường.
                </p>
              </div>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant border border-outline-variant">
                Định dạng: PDF &amp; CSV
              </span>
            </div>

            {/* Section A: Timeframe Picker */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-on-surface">1. Kỳ báo cáo (Reporting Period)</span>
                <span className="text-xs font-mono text-secondary">
                  Từ {from} đến {to}
                </span>
              </div>
              {/* Segmented Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 bg-surface-container-lowest p-1 rounded-lg border border-outline-variant">
                {[
                  ['7d', '7 ngày qua'],
                  ['30d', '30 ngày qua'],
                  ['mtd', 'Tháng này'],
                  ['prev_month', 'Tháng trước'],
                  ['custom', 'Tùy chỉnh'],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => applyTimeframe(key)}
                    className={`py-1.5 px-2 rounded text-xs font-medium transition-colors text-center cursor-pointer ${
                      timeframeMode === key
                        ? 'bg-primary-container text-on-primary-container font-bold shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Date Inputs */}
              <div className="grid grid-cols-2 gap-3 mt-1">
                <div className="flex flex-col bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2">
                  <span className="text-[10px] text-outline font-mono uppercase">Từ ngày (Start)</span>
                  <div className="flex items-center justify-between mt-1">
                    <input
                      type="date"
                      value={from}
                      onChange={(e) => {
                        setFrom(e.target.value)
                        setTimeframeMode('custom')
                      }}
                      className="bg-transparent text-xs text-on-surface font-mono font-medium focus:outline-none w-full"
                    />
                    <Calendar className="w-3.5 h-3.5 text-outline pointer-events-none" />
                  </div>
                </div>

                <div className="flex flex-col bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2">
                  <span className="text-[10px] text-outline font-mono uppercase">Đến ngày (End)</span>
                  <div className="flex items-center justify-between mt-1">
                    <input
                      type="date"
                      value={to}
                      min={from}
                      onChange={(e) => {
                        setTo(e.target.value)
                        setTimeframeMode('custom')
                      }}
                      className="bg-transparent text-xs text-on-surface font-mono font-medium focus:outline-none w-full"
                    />
                    <Calendar className="w-3.5 h-3.5 text-outline pointer-events-none" />
                  </div>
                </div>
              </div>
            </div>

            {/* Section B: Campaign Selection */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-on-surface">2. Chiến dịch áp dụng</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => selectAllCampaigns(true)}
                    className="text-xs text-primary hover:underline font-mono cursor-pointer"
                  >
                    [Chọn tất cả]
                  </button>
                  <button
                    type="button"
                    onClick={() => selectAllCampaigns(false)}
                    className="text-xs text-on-surface-variant hover:underline font-mono cursor-pointer"
                  >
                    [Bỏ chọn]
                  </button>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-surface-container-high text-secondary border border-outline-variant">
                    {selected.length} / {campaigns.data?.items?.length || 0} đã chọn
                  </span>
                </div>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto custom-scrollbar pr-1">
                {campaigns.loading && (
                  <p className="text-xs text-on-surface-variant p-3 text-center">Đang tải danh sách chiến dịch…</p>
                )}
                {campaigns.data?.items?.map((c) => {
                  const isChecked = selected.includes(c.id)
                  return (
                    <label
                      key={c.id}
                      className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${
                        isChecked
                          ? 'bg-surface-container-lowest border-primary-container/80'
                          : 'bg-surface-container-lowest/60 border-outline-variant/60 hover:border-outline'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => setSelected((prev) => toggle(prev, c.id))}
                          className="h-4 w-4 rounded bg-surface-container border-outline-variant text-primary-container focus:ring-0 cursor-pointer"
                        />
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs text-on-surface font-semibold truncate">{c.name}</span>
                          <span className="text-[11px] text-on-surface-variant flex items-center gap-2">
                            <span className="text-secondary font-mono">{c.currency}</span>
                            <span>•</span>
                            <span className="font-mono text-outline">ID: {c.id.slice(0, 8)}…</span>
                          </span>
                        </div>
                      </div>
                      <span className="flex-shrink-0 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-secondary-container/15 text-secondary border border-secondary-container/30 uppercase">
                        Hoạt động
                      </span>
                    </label>
                  )
                })}
                {campaigns.data && !campaigns.data.items?.length && (
                  <p className="text-xs text-on-surface-variant p-3 text-center">Chưa có chiến dịch trong hệ thống.</p>
                )}
              </div>
            </div>

            {/* Section C: Performance Metrics Selection */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-on-surface">3. Chỉ số đo lường</span>
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-surface-container-high text-secondary border border-outline-variant">
                  {chosen.length} / {Object.keys(METRIC_LABELS).length} chỉ số đã bật
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {Object.entries(METRIC_LABELS).map(([key, label]) => {
                  const isChecked = chosen.includes(key)
                  return (
                    <label
                      key={key}
                      className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition-colors text-xs ${
                        isChecked
                          ? 'bg-surface-container-lowest border-primary-container/80 text-on-surface font-medium'
                          : 'bg-surface-container-lowest/60 border-outline-variant/60 text-on-surface-variant hover:border-outline'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => setChosen((prev) => toggle(prev, key))}
                        className="h-3.5 w-3.5 rounded bg-surface-container border-outline-variant text-primary-container focus:ring-0 cursor-pointer"
                      />
                      <span className="truncate">{label}</span>
                    </label>
                  )
                })}
              </div>
            </div>

            {/* Section D: Export Format & Action Cards */}
            <div className="border-t border-outline-variant/60 pt-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-on-surface">4. Định dạng &amp; Hành động xuất file</span>
                <span className="text-xs text-outline font-mono">Tải trực tiếp qua API an toàn</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* PDF Card */}
                <button
                  type="button"
                  disabled={busy || !selected.length || selected.length > 30 || !chosen.length || !from || !to || to < from}
                  onClick={() => exportReport('pdf')}
                  className="flex flex-col items-start p-4 rounded-lg bg-primary-container hover:bg-primary-container/90 text-on-primary-container transition-all text-left group shadow-sm disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                >
                  <div className="flex items-center justify-between w-full mb-1.5">
                    <span className="flex items-center gap-2 text-sm font-bold">
                      <FileText className="w-5 h-5" />
                      <span>Xuất báo cáo PDF</span>
                    </span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                  <span className="text-xs opacity-90 leading-tight">
                    Bản tổng hợp điều hành với biểu đồ trực quan, KPI và chỉ số hiệu suất.
                  </span>
                </button>

                {/* CSV Card */}
                <button
                  type="button"
                  disabled={busy || !selected.length || selected.length > 30 || !chosen.length || !from || !to || to < from}
                  onClick={() => exportReport('csv')}
                  className="flex flex-col items-start p-4 rounded-lg bg-surface-container-lowest border border-outline-variant hover:border-secondary hover:bg-surface-container-high text-on-surface transition-all text-left group disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                >
                  <div className="flex items-center justify-between w-full mb-1.5">
                    <span className="flex items-center gap-2 text-sm font-bold">
                      <Table className="w-5 h-5 text-secondary" />
                      <span>Xuất bảng tính CSV</span>
                    </span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                  <span className="text-xs text-on-surface-variant leading-tight">
                    Bảng số liệu thô đã chuẩn hóa sẵn sàng nhập vào Excel hoặc Google Sheets.
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-2 pt-2 text-outline text-[11px]">
                <Check className="w-3.5 h-3.5 text-success" />
                <span>Báo cáo được tổng hợp trực tiếp từ cơ sở dữ liệu đã đồng bộ theo chuẩn ISO/UTC.</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── RIGHT COLUMN: SUMMARY PREVIEW & SAVED HISTORY (5 COLS) ── */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* Summary Preview Card */}
          <div className="bg-surface-container border border-outline-variant rounded-lg p-5 space-y-4 shadow-sm">
            <h3 className="text-sm font-bold text-on-surface flex items-center gap-2 border-b border-outline-variant/60 pb-3">
              <Sparkles className="w-4 h-4 text-secondary" />
              <span>Tóm tắt cấu hình hiện tại</span>
            </h3>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1 border-b border-outline-variant/40">
                <span className="text-on-surface-variant">Khoảng thời gian:</span>
                <span className="font-mono font-semibold text-on-surface">{from} → {to}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-outline-variant/40">
                <span className="text-on-surface-variant">Chiến dịch đã chọn:</span>
                <span className="font-mono font-semibold text-secondary">{selected.length} chiến dịch</span>
              </div>
              <div className="flex justify-between py-1 border-b border-outline-variant/40">
                <span className="text-on-surface-variant">Chỉ số đo lường:</span>
                <span className="font-mono font-semibold text-primary-container">{chosen.length} chỉ số</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-on-surface-variant">Quyền hạn xuất:</span>
                <span className="font-mono font-semibold text-success">Đã xác thực Manager</span>
              </div>
            </div>
          </div>

          {/* Saved Reports History Card */}
          <div className="bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col justify-between space-y-4 shadow-sm flex-1">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-outline-variant/60 pb-3">
                <h3 className="text-sm font-bold text-on-surface flex items-center gap-2">
                  <FileText className="w-4 h-4 text-primary-container" />
                  <span>Lịch sử báo cáo đã lưu</span>
                </h3>
                <button
                  type="button"
                  onClick={history.reload}
                  disabled={history.loading}
                  className="p-1 text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
                  title="Làm mới lịch sử"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${history.loading ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {history.loading && (
                <p className="text-xs text-on-surface-variant p-4 text-center">Đang tải lịch sử báo cáo…</p>
              )}

              <div className="space-y-2.5">
                {history.data?.items?.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-lg bg-surface-container-lowest border border-outline-variant flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className={`px-1.5 py-0.5 rounded font-mono font-bold text-[10px] uppercase ${
                          item.format === 'pdf'
                            ? 'bg-primary-container/20 text-primary-container border border-primary-container/40'
                            : 'bg-secondary-container/20 text-secondary border border-secondary-container/40'
                        }`}>
                          {item.format}
                        </span>
                        <span className="font-mono font-semibold text-on-surface truncate">
                          {item.from} → {item.to}
                        </span>
                      </div>
                      <p className="text-[11px] text-on-surface-variant font-mono">
                        {new Date(item.created_at).toLocaleString('vi-VN')}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={busy || item.status !== 'ready'}
                      onClick={() => download(item.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface border border-outline-variant font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50 flex-shrink-0"
                    >
                      <Download className="w-3.5 h-3.5 text-primary-container" />
                      <span>Tải về</span>
                    </button>
                  </div>
                ))}

                {history.data && !history.data.items?.length && (
                  <div className="p-6 text-center text-xs text-on-surface-variant bg-surface-container-lowest rounded-lg border border-outline-variant">
                    Chưa có báo cáo nào được tạo trong không gian làm việc này.
                  </div>
                )}
              </div>
            </div>

            {/* Pagination */}
            <div className="pt-3 border-t border-outline-variant/60 flex items-center justify-between">
              <button
                type="button"
                disabled={!offset}
                onClick={() => setOffset((n) => Math.max(0, n - 20))}
                className="px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface border border-outline-variant text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                Trang trước
              </button>
              <span className="text-[11px] font-mono text-on-surface-variant">
                Bản ghi {offset + 1} - {offset + (history.data?.items?.length || 0)}
              </span>
              <button
                type="button"
                disabled={!history.data?.hasMore}
                onClick={() => setOffset((n) => n + 20)}
                className="px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface border border-outline-variant text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                Trang sau
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

LiveManagerReports.propTypes = {
  workspaceId: PropTypes.string,
}
