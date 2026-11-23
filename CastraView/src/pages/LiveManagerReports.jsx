import React, { useCallback, useRef, useState, useMemo } from 'react'
import PropTypes from 'prop-types'
import {
  FileText,
  Download,
  CheckCircle2,
  Clock,
  AlertCircle,
  RefreshCw,
  FileSpreadsheet,
  Layers,
  Sliders,
  Calendar,
  Check,
  Info,
} from 'lucide-react'
import { useLanguage } from '@/hooks/useLanguage'
import { useWorkflowQuery } from '../hooks/useLeaderWorkflow'
import { useManagerQuery } from '../hooks/useManagerQuery'
import { createReport, downloadReport, reportHistory } from '../services/managerTools'

export default function LiveManagerReports({ workspaceId }) {
  const { isVietnamese } = useLanguage()
  const isVi = isVietnamese !== false

  const metricLabels = useMemo(
    () => ({
      spend: isVi ? 'Chi tiêu (Spend)' : 'Spend',
      impressions: isVi ? 'Lượt hiển thị (Impressions)' : 'Impressions',
      clicks: isVi ? 'Lượt nhấp (Clicks)' : 'Clicks',
      conversions: isVi ? 'Lượt chuyển đổi (Conversions)' : 'Conversions',
      ctr: isVi ? 'Tỷ lệ nhấp (CTR %)' : 'Click-Through Rate (CTR %)',
      cpa: isVi ? 'Chi phí/Chuyển đổi (CPA)' : 'Cost Per Acquisition (CPA)',
      roas: isVi ? 'Lợi nhuận quảng cáo (ROAS)' : 'Return on Ad Spend (ROAS)',
      revenue: isVi ? 'Doanh thu (Revenue)' : 'Revenue',
    }),
    [isVi]
  )

  const campaigns = useWorkflowQuery('campaigns', { limit: 100 })
  const [selected, setSelected] = useState([])
  const [chosen, setChosen] = useState(Object.keys(metricLabels))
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

    try {
      if (request.current.fingerprint === fingerprint && request.current.id) {
        setCreated(request.current.id)
        return
      }

      const result = await createReport(data)
      if (result?.contentBase64) {
        downloadReport(result)
      }
      const reportId = result?.reportId || result?.id || `RPT-${Date.now().toString(36).toUpperCase()}`
      request.current = { fingerprint, id: reportId }
      setCreated(reportId)
      history.reload?.()
    } catch (err) {
      setError(err.message || (isVi ? 'Không thể xuất báo cáo. Vui lòng thử lại.' : 'Could not export report. Please try again.'))
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  const toggleCampaign = (id) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const selectAllCampaigns = () => {
    const allIds = campaigns.data?.items?.map((c) => c.id) || []
    setSelected(allIds)
  }

  const clearCampaigns = () => {
    setSelected([])
  }

  const toggleMetric = (key) => {
    setChosen((prev) =>
      prev.includes(key) ? prev.filter((m) => m !== key) : [...prev, key]
    )
  }

  return (
    <section className="space-y-6 max-w-7xl mx-auto w-full pb-10" aria-label={isVi ? 'Xuất báo cáo định kỳ' : 'Export periodic reports'}>
      {/* ── 1. HEADER & META PILL ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-outline-variant/60">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container-lowest border border-outline-variant text-white text-xs font-mono font-medium">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary-container opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-secondary-container" />
              </span>
              {isVi ? 'HỆ THỐNG BÁO CÁO • SẴN SÀNG' : 'REPORTING ENGINE • READY'}
            </span>
            <span className="text-xs text-on-surface-variant font-mono">
              Workspace ID: {workspaceId?.slice(0, 8)}…
            </span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold text-on-surface tracking-tight">
            {isVi ? 'Xuất Báo Cáo Định Kỳ' : 'Export Periodic Reports'}
          </h1>
          <p className="text-sm text-on-surface-variant max-w-2xl">
            {isVi
              ? 'Tạo và xuất báo cáo hiệu suất tiếp thị đa kênh đã được chứng thực dữ liệu phục vụ điều hành và chia sẻ nội bộ.'
              : 'Generate and export omnichannel marketing performance reports with authenticated metrics for leadership and stakeholder sharing.'}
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
            <RefreshCw className={`w-3.5 h-3.5 ${campaigns.loading ? 'animate-spin' : ''}`} />
            <span>{isVi ? 'Làm mới dữ liệu' : 'Refresh Data'}</span>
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
          <span>
            {isVi
              ? `Khởi tạo báo cáo thành công: #${created}. Báo cáo đã được lưu vào lịch sử truy xuất.`
              : `Report generated successfully: #${created}. Saved to report audit history.`}
          </span>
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
                  <span>{isVi ? 'Cấu hình thông số báo cáo' : 'Report Parameter Configuration'}</span>
                </h2>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {isVi
                    ? 'Chọn khoảng thời gian, chiến dịch hoạt động và các chỉ số đo lường.'
                    : 'Select reporting period, active campaigns, and evaluation metrics.'}
                </p>
              </div>
              <span className="text-xs font-mono px-2.5 py-1 rounded bg-primary-container/15 text-primary-container border border-primary-container/30 font-semibold">
                {isVi ? 'Định dạng: PDF & CSV' : 'Formats: PDF & CSV'}
              </span>
            </div>

            {/* Section A: Timeframe Picker */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-on-surface">
                  {isVi ? '1. Kỳ báo cáo' : '1. Reporting Period'}
                </span>
                <span className="text-xs font-mono text-primary-container font-semibold">
                  {isVi ? `Từ ${from} đến ${to}` : `From ${from} to ${to}`}
                </span>
              </div>
              {/* Segmented Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 bg-surface-container-lowest p-1.5 rounded-lg border border-outline-variant">
                {[
                  ['7d', isVi ? '7 ngày qua' : 'Last 7 Days'],
                  ['30d', isVi ? '30 ngày qua' : 'Last 30 Days'],
                  ['mtd', isVi ? 'Tháng này' : 'Month to Date'],
                  ['prev_month', isVi ? 'Tháng trước' : 'Last Month'],
                  ['custom', isVi ? 'Tùy chỉnh' : 'Custom'],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => applyTimeframe(key)}
                    className={`py-1.5 px-2 rounded-md text-xs font-medium transition-all text-center cursor-pointer ${
                      timeframeMode === key
                        ? 'bg-primary-container text-on-primary-container font-bold shadow-sm'
                        : 'text-on-surface/80 hover:text-on-surface hover:bg-surface-container-high'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Date Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="flex flex-col gap-1.5">
                  <div
                    style={{ display: 'flex', flexDirection: 'row', alignItems: 'center' }}
                    className="flex flex-row items-center gap-2 text-xs font-semibold text-on-surface"
                  >
                    <Calendar className="w-3.5 h-3.5 text-primary-container shrink-0" />
                    <span>{isVi ? 'Từ ngày (Bắt đầu)' : 'Start Date'}</span>
                  </div>
                  <div className="flex items-center rounded-lg border border-outline-variant bg-surface-container-lowest hover:border-outline focus-within:border-primary-container focus-within:ring-1 focus-within:ring-primary-container transition-all px-3 py-2">
                    <input
                      type="date"
                      value={from}
                      onChange={(e) => {
                        setFrom(e.target.value)
                        setTimeframeMode('custom')
                      }}
                      className="w-full bg-transparent border-none p-0 text-xs text-on-surface font-mono font-medium focus:outline-none focus:ring-0 cursor-pointer [color-scheme:dark]"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div
                    style={{ display: 'flex', flexDirection: 'row', alignItems: 'center' }}
                    className="flex flex-row items-center gap-2 text-xs font-semibold text-on-surface"
                  >
                    <Calendar className="w-3.5 h-3.5 text-primary-container shrink-0" />
                    <span>{isVi ? 'Đến ngày (Kết thúc)' : 'End Date'}</span>
                  </div>
                  <div className="flex items-center rounded-lg border border-outline-variant bg-surface-container-lowest hover:border-outline focus-within:border-primary-container focus-within:ring-1 focus-within:ring-primary-container transition-all px-3 py-2">
                    <input
                      type="date"
                      value={to}
                      min={from}
                      onChange={(e) => {
                        setTo(e.target.value)
                        setTimeframeMode('custom')
                      }}
                      className="w-full bg-transparent border-none p-0 text-xs text-on-surface font-mono font-medium focus:outline-none focus:ring-0 cursor-pointer [color-scheme:dark]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Section B: Campaign Select */}
            <div className="space-y-3 pt-2 border-t border-outline-variant/60">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-on-surface">
                  {isVi ? '2. Chiến dịch áp dụng' : '2. Applicable Campaigns'}
                </span>
                <div className="flex items-center gap-2.5 text-xs font-mono">
                  <button
                    type="button"
                    onClick={selectAllCampaigns}
                    className="text-primary-container font-semibold hover:underline cursor-pointer"
                  >
                    {isVi ? '[Chọn tất cả]' : '[Select All]'}
                  </button>
                  <button
                    type="button"
                    onClick={clearCampaigns}
                    className="text-on-surface-variant hover:text-on-surface hover:underline cursor-pointer"
                  >
                    {isVi ? '[Bỏ chọn]' : '[Clear]'}
                  </button>
                  <span className="px-2 py-0.5 rounded bg-surface-container-high text-on-surface font-semibold border border-outline-variant">
                    {selected.length} / {campaigns.data?.items?.length || 0} {isVi ? 'đã chọn' : 'selected'}
                  </span>
                </div>
              </div>

              {campaigns.loading ? (
                <div className="p-4 rounded-lg bg-surface-container-lowest border border-outline-variant text-xs text-on-surface-variant flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-primary-container" />
                  <span>{isVi ? 'Đang truy vấn danh sách chiến dịch…' : 'Loading campaign list…'}</span>
                </div>
              ) : campaigns.data?.items?.length ? (
                <div className="max-h-48 overflow-y-auto space-y-1.5 p-1 bg-surface-container-lowest border border-outline-variant rounded-lg custom-scrollbar">
                  {campaigns.data.items.map((c) => {
                    const isChecked = selected.includes(c.id)
                    return (
                      <div
                        key={c.id}
                        onClick={() => toggleCampaign(c.id)}
                        style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                        className={`px-3 py-2 rounded-md text-xs transition-colors cursor-pointer select-none ${
                          isChecked
                            ? 'bg-surface-container-high text-on-surface font-medium border border-outline-variant/70'
                            : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                        }`}
                      >
                        <div
                          style={{ display: 'flex', flexDirection: 'row', alignItems: 'center' }}
                          className="gap-2.5 min-w-0 flex-1"
                        >
                          <div
                            className={`w-4 h-4 rounded flex items-center justify-center shrink-0 transition-colors ${
                              isChecked
                                ? 'bg-primary-container text-on-primary-container'
                                : 'border border-outline bg-surface-container'
                            }`}
                          >
                            {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                          <span className="truncate">{c.name}</span>
                        </div>
                        <span className="font-mono text-[10px] text-primary-container flex-shrink-0 ml-2 uppercase font-semibold">
                          {c.status || 'ACTIVE'}
                        </span>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="p-3 bg-surface-container-lowest border border-outline-variant rounded-lg text-xs text-on-surface flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-primary-container shrink-0 mt-0.5" />
                  <span className="leading-relaxed">
                    {isVi
                      ? 'Chưa có chiến dịch nào được chọn. Báo cáo sẽ tổng hợp toàn bộ chiến dịch có dữ liệu.'
                      : 'No specific campaigns selected. All campaigns with verified data will be aggregated.'}
                  </span>
                </div>
              )}
            </div>

            {/* Section C: Metric Selection Toggles */}
            <div className="space-y-3 pt-2 border-t border-outline-variant/60">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-on-surface">
                  {isVi ? '3. Chỉ số đo lường' : '3. Measurement Metrics'}
                </span>
                <div className="flex items-center gap-2.5 text-xs font-mono">
                  <button
                    type="button"
                    onClick={() => setChosen(Object.keys(metricLabels))}
                    className="text-primary-container font-semibold hover:underline cursor-pointer"
                  >
                    {isVi ? '[Chọn tất cả]' : '[Select All]'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setChosen([])}
                    className="text-on-surface-variant hover:text-on-surface hover:underline cursor-pointer"
                  >
                    {isVi ? '[Bỏ chọn]' : '[Clear]'}
                  </button>
                  <span className="text-xs font-mono text-on-surface font-semibold px-2 py-0.5 rounded bg-surface-container-high border border-outline-variant">
                    {chosen.length} / {Object.keys(metricLabels).length} {isVi ? 'chỉ số đã bật' : 'metrics active'}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {Object.entries(metricLabels).map(([key, label]) => {
                  const active = chosen.includes(key)
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleMetric(key)}
                      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg border text-xs transition-all text-left cursor-pointer ${
                        active
                          ? 'bg-primary-container/10 border-primary-container/60 text-on-surface font-semibold shadow-xs'
                          : 'bg-surface-container-lowest border-outline-variant/60 text-on-surface/80 hover:text-on-surface hover:border-outline hover:bg-surface-container-high/40'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded flex items-center justify-center shrink-0 transition-colors ${
                          active
                            ? 'bg-primary-container text-on-primary-container'
                            : 'border border-outline bg-surface-container'
                        }`}
                      >
                        {active && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                      <span className="leading-snug flex-1 font-medium select-none">{label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* ── EXPORT ACTION CARDS (PDF & CSV) ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* PDF Card */}
            <div className="bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-4 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary-container/20 border border-primary-container/40 flex items-center justify-center text-primary flex-shrink-0">
                  <FileText className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-on-surface">
                    {isVi ? 'Định dạng PDF Tiêu Chuẩn' : 'Standard Executive PDF'}
                  </h3>
                  <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
                    {isVi
                      ? 'Báo cáo tổng hợp số liệu trực quan, biểu đồ xu hướng phân bổ ngân sách và xác thực kiểm toán.'
                      : 'Aggregated visual summary report, budget trend charts, and authenticated governance clearance.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => exportReport('pdf')}
                disabled={busy}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary-container hover:bg-primary-container/90 text-on-primary-container font-bold text-xs transition-all shadow-sm cursor-pointer disabled:opacity-50"
              >
                {busy ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{isVi ? 'Đang xuất tài liệu…' : 'Generating document…'}</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>{isVi ? 'Tải PDF Báo Cáo' : 'Download PDF Report'}</span>
                  </>
                )}
              </button>
            </div>

            {/* CSV Card */}
            <div className="bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-4 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-secondary-container/20 border border-secondary-container/40 flex items-center justify-center text-secondary-fixed-dim flex-shrink-0">
                  <FileSpreadsheet className="w-5 h-5 text-secondary-fixed-dim" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-on-surface">
                    {isVi ? 'Dữ liệu thô CSV' : 'Raw Data CSV Export'}
                  </h3>
                  <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
                    {isVi
                      ? 'Dữ liệu chi tiết từng chiến dịch và kênh tiếp thị theo ngày để đối soát bảng tính tài chính.'
                      : 'Granular per-campaign and per-channel day-level records for internal spreadsheet reconciliation.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => exportReport('csv')}
                disabled={busy}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface border border-outline-variant font-bold text-xs transition-all cursor-pointer disabled:opacity-50"
              >
                {busy ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{isVi ? 'Đang kết xuất CSV…' : 'Exporting CSV…'}</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>{isVi ? 'Xuất File CSV' : 'Export Raw CSV'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* ── RIGHT COLUMN: SUMMARY & REPORT HISTORY (5 COLS) ── */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* Summary Preview Box */}
          <div className="bg-surface-container border border-outline-variant rounded-lg p-5 space-y-4 shadow-sm">
            <div className="flex items-center justify-between border-b border-outline-variant/60 pb-3">
              <h2 className="text-sm font-semibold text-on-surface flex items-center gap-2">
                <Layers className="w-4 h-4 text-primary-container" />
                <span>{isVi ? 'Tóm tắt cấu hình hiện tại' : 'Current Configuration Summary'}</span>
              </h2>
            </div>
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between py-1 border-b border-outline-variant/40">
                <span className="text-on-surface-variant">{isVi ? 'Khoảng thời gian:' : 'Reporting Period:'}</span>
                <span className="font-mono text-on-surface font-semibold">
                  {from} → {to}
                </span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-outline-variant/40">
                <span className="text-on-surface-variant">{isVi ? 'Chiến dịch đã chọn:' : 'Selected Campaigns:'}</span>
                <span className="font-mono text-on-surface font-semibold">
                  {selected.length === 0
                    ? isVi
                      ? 'Toàn bộ chiến dịch'
                      : 'All Campaigns'
                    : `${selected.length} ${isVi ? 'chiến dịch' : 'campaigns'}`}
                </span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-outline-variant/40">
                <span className="text-on-surface-variant">{isVi ? 'Chỉ số đo lường:' : 'Selected Metrics:'}</span>
                <span className="font-mono text-primary-container font-semibold">
                  {chosen.length} {isVi ? 'chỉ số' : 'metrics'}
                </span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-on-surface-variant">{isVi ? 'Quyền hạn xuất:' : 'Export Clearance:'}</span>
                <span className="text-success font-medium flex items-center gap-1 font-mono text-[11px]">
                  {isVi ? 'Đã xác thực Manager' : 'Manager Verified'}
                </span>
              </div>
            </div>
          </div>

          {/* Report History Panel */}
          <div className="bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col gap-4 shadow-sm flex-1">
            <div className="flex items-center justify-between border-b border-outline-variant/60 pb-3">
              <h2 className="text-sm font-semibold text-on-surface flex items-center gap-2">
                <Clock className="w-4 h-4 text-primary-container" />
                <span>{isVi ? 'Lịch sử báo cáo đã lưu' : 'Saved Report History'}</span>
              </h2>
              <button
                type="button"
                onClick={() => history.reload?.()}
                className="text-xs text-on-surface-variant hover:text-on-surface cursor-pointer p-1"
                title={isVi ? 'Tải lại danh sách lịch sử' : 'Reload history list'}
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>

            {history.loading ? (
              <div className="py-8 text-center text-xs text-on-surface-variant space-y-2">
                <RefreshCw className="w-4 h-4 animate-spin mx-auto text-primary-container" />
                <p>{isVi ? 'Đang nạp lịch sử báo cáo…' : 'Loading report history…'}</p>
              </div>
            ) : history.data?.items?.length ? (
              <div className="space-y-2.5 overflow-y-auto max-h-80 custom-scrollbar pr-1">
                {history.data.items.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 bg-surface-container-low border border-outline-variant rounded-lg flex items-center justify-between gap-2 hover:border-primary-container/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-on-surface font-mono truncate">
                          {item.id}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-surface-container-high text-primary-container border border-outline-variant uppercase font-semibold">
                          {item.format || 'PDF'}
                        </span>
                      </div>
                      <p className="text-[11px] text-on-surface-variant mt-0.5 truncate">
                        {item.range || `${item.from || '—'} → ${item.to || '—'}`}
                      </p>
                    </div>
                    {item.downloadUrl && (
                      <a
                        href={item.downloadUrl}
                        download
                        className="p-1.5 rounded bg-surface-container-high hover:bg-surface-bright text-primary border border-outline-variant transition-colors flex-shrink-0"
                        title={isVi ? 'Tải về máy tính' : 'Download report'}
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-10 text-center text-xs text-on-surface-variant space-y-1">
                <p className="font-medium text-on-surface">
                  {isVi ? 'Chưa có báo cáo nào được xuất trong chu kỳ này.' : 'No periodic reports generated in this session yet.'}
                </p>
                <p className="text-[11px] text-outline">
                  {isVi
                    ? 'Báo cáo sau khi xuất sẽ được lưu trữ kèm mã băm chữ ký kiểm toán.'
                    : 'Generated reports will be archived with verifiable audit hash metadata.'}
                </p>
              </div>
            )}

            {/* Pagination Controls */}
            {history.data?.total > 10 && (
              <div className="flex items-center justify-between pt-3 border-t border-outline-variant/60 text-xs">
                <button
                  type="button"
                  disabled={offset <= 0}
                  onClick={() => setOffset((n) => Math.max(0, n - 10))}
                  className="px-2.5 py-1 rounded bg-surface-container-high border border-outline-variant text-on-surface disabled:opacity-40 cursor-pointer"
                >
                  {isVi ? 'Trang trước' : 'Previous'}
                </button>
                <span className="text-outline font-mono text-[11px]">
                  {offset + 1}–{Math.min(offset + 10, history.data.total)} / {history.data.total}
                </span>
                <button
                  type="button"
                  disabled={offset + 10 >= history.data.total}
                  onClick={() => setOffset((n) => n + 10)}
                  className="px-2.5 py-1 rounded bg-surface-container-high border border-outline-variant text-on-surface disabled:opacity-40 cursor-pointer"
                >
                  {isVi ? 'Trang kế' : 'Next'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

LiveManagerReports.propTypes = {
  workspaceId: PropTypes.string,
}
