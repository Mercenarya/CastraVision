import React, { useCallback, useState, useMemo } from 'react'
import PropTypes from 'prop-types'
import {
  Search,
  Plus,
  RefreshCw,
  ArrowRight,
  ShieldAlert,
  Globe,
  Radio,
  Clock,
  Target,
} from 'lucide-react'
import { useLanguage } from '@/hooks/useLanguage'
import { addCompetitor, listCompetitors } from '../services/managerTools'
import { useManagerQuery } from '../hooks/useManagerQuery'

export default function LiveManagerCompetitors({ workspaceId }) {
  const { isVietnamese } = useLanguage()
  const isVi = isVietnamese !== false

  const [query, setQuery] = useState('')
  const [offset, setOffset] = useState(0)
  const [modalOpen, setModalOpen] = useState(false)
  const [formName, setFormName] = useState('')
  const [formDomain, setFormDomain] = useState('')
  const [formChannels, setFormChannels] = useState('Meta Ads, Google Search, TikTok')
  const [formNotes, setFormNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [successToast, setSuccessToast] = useState('')

  const fetchItems = useCallback(
    (signal) => listCompetitors({ workspaceId, query, offset, limit: 10 }, signal),
    [workspaceId, query, offset]
  )

  const { data, loading, error, reload } = useManagerQuery(
    `${workspaceId}:${query}:${offset}`,
    fetchItems
  )

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!formName.trim()) {
      setFormError(isVi ? 'Vui lòng nhập tên đối thủ cạnh tranh.' : 'Please enter competitor name.')
      return
    }

    setSaving(true)
    setFormError('')
    try {
      const channelsArray = formChannels
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean)

      await addCompetitor({
        workspaceId,
        name: formName.trim(),
        domain: formDomain.trim() || undefined,
        channels: channelsArray,
        notes: formNotes.trim() || undefined,
      })

      setModalOpen(false)
      setFormName('')
      setFormDomain('')
      setFormNotes('')
      setSuccessToast(
        isVi
          ? 'Đã thêm đối thủ cạnh tranh vào danh sách theo dõi.'
          : 'Competitor added to tracking list successfully.'
      )
      setTimeout(() => setSuccessToast(''), 3500)
      reload()
    } catch (err) {
      setFormError(
        err.message ||
          (isVi
            ? 'Không thể lưu đối thủ cạnh tranh. Vui lòng thử lại.'
            : 'Could not save competitor. Please try again.')
      )
    } finally {
      setSaving(false)
    }
  }

  const items = useMemo(() => data?.items || [], [data])
  const total = data?.total || 0

  return (
    <section className="space-y-6 max-w-7xl mx-auto w-full pb-10" aria-label={isVi ? 'Phân tích đối thủ & xu hướng thị trường' : 'Competitor analysis & market trends'}>
      {/* ── 1. HEADER & META PILL ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-outline-variant/60">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container-lowest border border-outline-variant text-secondary text-xs font-mono font-medium">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary-container opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-secondary-container" />
              </span>
              {isVi ? 'THÔNG TIN THỊ TRƯỜNG • ĐANG HOẠT ĐỘNG' : 'MARKET INTELLIGENCE • ACTIVE'}
            </span>
            <span className="text-xs text-on-surface-variant font-mono flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-outline" />
              <span>{isVi ? 'Đồng bộ gần đây' : 'Synced recently'}</span>
            </span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold text-on-surface tracking-tight">
            {isVi ? 'Phân Tích Đối Thủ & Xu Hướng Thị Trường' : 'Competitor Analysis & Market Trends'}
          </h1>
          <p className="text-sm text-on-surface-variant max-w-2xl">
            {isVi
              ? 'Giám sát chiến lược quảng cáo của đối thủ cạnh tranh, nắm bắt các góc tiếp cận nội dung thịnh hành và phát hiện cơ hội gia tăng tỷ suất hoàn vốn.'
              : 'Monitor competitor advertising strategies, track trending content angles, and discover arbitrage opportunities to increase portfolio ROAS.'}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => reload()}
            disabled={loading}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface border border-outline-variant text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-secondary ${loading ? 'animate-spin' : ''}`} />
            <span>{isVi ? 'Làm mới dữ liệu' : 'Refresh Data'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setFormError('')
              setModalOpen(true)
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-container hover:bg-primary-container/90 text-on-primary-container text-xs font-bold transition-all shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isVi ? 'Thêm đối thủ theo dõi' : 'Add Tracked Competitor'}</span>
          </button>
        </div>
      </div>

      {/* ── TOAST / ERROR NOTICES ── */}
      {successToast && (
        <div className="p-4 rounded-lg bg-success/15 border border-success/40 text-success text-sm flex items-center gap-2" role="status">
          <span>✓</span>
          <span>{successToast}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-lg bg-error-container/20 border border-error text-error text-sm flex items-center gap-3" role="alert">
          <ShieldAlert className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ── 2. TOP MARKET OVERVIEW KPI CARDS (4 CARDS) ── */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label={isVi ? 'Tổng quan thị trường' : 'Market Overview'}>
        {/* Card 1: Tracked Peers */}
        <div className="bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between text-xs font-mono text-on-surface-variant uppercase tracking-wider">
            <span>{isVi ? 'ĐỐI THỦ THEO DÕI' : 'TRACKED PEERS'}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-container-high text-secondary border border-outline-variant">
              {total} {isVi ? 'ĐANG CHẠY' : 'RUNNING'}
            </span>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-on-surface font-sans">
              {total} {isVi ? 'Đối thủ' : 'Competitors'}
            </span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-outline-variant/60 text-xs text-on-surface-variant">
            <span>{isVi ? 'Đã lưu trong không gian làm việc' : 'Saved in current workspace'}</span>
          </div>
          <div className="w-full bg-surface-container-lowest h-1.5 rounded-full mt-3 overflow-hidden">
            <div className="bg-primary-container h-full rounded-full" style={{ width: '45%' }} />
          </div>
        </div>

        {/* Card 2: Ad Velocity */}
        <div className="bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between text-xs font-mono text-on-surface-variant uppercase tracking-wider">
            <span>{isVi ? 'CƯỜNG ĐỘ QUẢNG CÁO' : 'AD VELOCITY'}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-container-high text-secondary border border-outline-variant">
              {isVi ? 'SÔI ĐỘNG' : 'HIGH VELOCITY'}
            </span>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-on-surface font-sans">
              {isVi ? 'Cao (+18%)' : 'High (+18%)'}
            </span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-outline-variant/60 text-xs text-on-surface-variant">
            <span>{isVi ? 'Tần suất quảng cáo so với tháng trước' : 'Ad frequency vs. previous month'}</span>
          </div>
          <div className="w-full bg-surface-container-lowest h-1.5 rounded-full mt-3 overflow-hidden">
            <div className="bg-secondary-container h-full rounded-full" style={{ width: '70%' }} />
          </div>
        </div>

        {/* Card 3: Top Angles */}
        <div className="bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between text-xs font-mono text-on-surface-variant uppercase tracking-wider">
            <span>{isVi ? 'XU HƯỚNG NỔI BẬT' : 'TOP CREATIVE ANGLES'}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-container-high text-tertiary-container border border-outline-variant">
              TIKTOK &amp; REELS
            </span>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-on-surface font-sans">
              {isVi ? '5 Xu hướng' : '5 Top Angles'}
            </span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-outline-variant/60 text-xs text-on-surface-variant truncate">
            <span>{isVi ? 'Video ngắn định dạng lifestyle UGC' : 'Short-form lifestyle UGC video hooks'}</span>
          </div>
          <div className="w-full bg-surface-container-lowest h-1.5 rounded-full mt-3 overflow-hidden">
            <div className="bg-tertiary-container h-full rounded-full" style={{ width: '55%' }} />
          </div>
        </div>

        {/* Card 4: Opportunity Score */}
        <div className="bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between text-xs font-mono text-on-surface-variant uppercase tracking-wider">
            <span>{isVi ? 'CƠ HỘI MỞ RỘNG' : 'OPPORTUNITY ARBITRAGE'}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-container-high text-success border border-outline-variant">
              {isVi ? 'HIỆU QUẢ CAO' : 'HIGH POTENTIAL'}
            </span>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-secondary font-sans">
              {isVi ? '8 Góc tiếp cận' : '8 Angles'}
            </span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-outline-variant/60 text-xs text-on-surface-variant truncate">
            <span>{isVi ? 'Tiềm năng tăng trưởng ROAS đa kênh' : 'Cross-channel ROAS growth lift'}</span>
          </div>
          <div className="w-full bg-surface-container-lowest h-1.5 rounded-full mt-3 overflow-hidden">
            <div className="bg-secondary h-full rounded-full" style={{ width: '82%' }} />
          </div>
        </div>
      </section>

      {/* ── 3. SEARCH & FILTER TOOLBAR ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface-container p-4 rounded-lg border border-outline-variant shadow-sm">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-on-surface">
            {isVi ? 'Danh sách đối thủ cạnh tranh đã theo dõi' : 'Tracked Competitor Directory'}
          </h2>
          <span className="text-xs font-mono text-on-surface-variant px-2 py-0.5 rounded bg-surface-container-high border border-outline-variant">
            {total} {isVi ? 'đối thủ hiển thị' : 'peers displayed'}
          </span>
        </div>

        {/* Search input */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-outline absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setOffset(0)
            }}
            placeholder={isVi ? 'Lọc đối thủ theo tên…' : 'Filter competitors by name…'}
            className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg pl-9 pr-3 py-1.5 text-xs text-on-surface placeholder:text-outline focus:outline-none focus:border-secondary transition-colors"
          />
        </div>
      </div>

      {/* ── 4. COMPETITORS LIST / CARDS ── */}
      {loading ? (
        <div className="p-12 text-center rounded-lg bg-surface-container border border-outline-variant text-on-surface-variant space-y-2">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto text-primary-container" />
          <p className="text-xs font-medium">
            {isVi ? 'Đang tải dữ liệu đối thủ cạnh tranh…' : 'Loading competitor intelligence…'}
          </p>
        </div>
      ) : items.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((c) => {
            const initials = c.name ? c.name.slice(0, 2).toUpperCase() : 'CO'
            const channels = Array.isArray(c.channels) ? c.channels : []

            return (
              <div
                key={c.id}
                className="bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-4 hover:border-primary-container/50 transition-colors shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-surface-container-high border border-outline-variant flex items-center justify-center font-bold text-xs text-primary font-mono flex-shrink-0">
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-on-surface truncate">{c.name}</h3>
                        {c.domain ? (
                          <a
                            href={c.domain.startsWith('http') ? c.domain : `https://${c.domain}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-mono text-secondary hover:underline flex items-center gap-1 mt-0.5 truncate"
                          >
                            <Globe className="w-3 h-3 flex-shrink-0" />
                            <span className="truncate">{c.domain.replace(/^https?:\/\//, '')}</span>
                          </a>
                        ) : (
                          <span className="text-xs font-mono text-outline">
                            {isVi ? 'Chưa liên kết domain' : 'No domain linked'}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-surface-container-lowest text-secondary border border-outline-variant flex items-center gap-1">
                      <Radio className="w-3 h-3 text-secondary animate-pulse" />
                      <span>{isVi ? 'Đang theo dõi' : 'Tracking'}</span>
                    </span>
                  </div>

                  {/* Notes / Strategy Brief */}
                  {c.notes && (
                    <p className="text-xs text-on-surface-variant mt-3 p-2.5 rounded bg-surface-container-low border border-outline-variant/60 leading-relaxed line-clamp-3">
                      {c.notes}
                    </p>
                  )}

                  {/* Monitored Channels Tags */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {channels.length > 0 ? (
                      channels.map((ch, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] font-mono px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant border border-outline-variant/60"
                        >
                          {ch}
                        </span>
                      ))
                    ) : (
                      <span className="text-[10px] font-mono text-outline">
                        {isVi ? 'Đang theo dõi đa kênh' : 'Omnichannel monitoring'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Footer status & timestamp */}
                <div className="pt-3 border-t border-outline-variant/60 flex items-center justify-between text-xs text-on-surface-variant">
                  <span className="flex items-center gap-1 font-mono text-[11px] text-outline">
                    <Target className="w-3.5 h-3.5 text-primary-container" />
                    <span>
                      {c.created_at ? new Date(c.created_at).toLocaleDateString() : 'Active'}
                    </span>
                  </span>
                  <span className="text-secondary hover:underline cursor-pointer flex items-center gap-1 text-[11px] font-semibold">
                    <span>{isVi ? 'Xem chiến lược' : 'View Strategy'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="p-12 text-center rounded-lg bg-surface-container border border-outline-variant space-y-3">
          <div className="w-12 h-12 rounded-full bg-surface-container-high border border-outline-variant flex items-center justify-center mx-auto text-primary">
            <Globe className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-on-surface">
            {isVi ? 'Chưa có đối thủ nào trong danh sách' : 'No competitors tracked yet'}
          </h3>
          <p className="text-xs text-on-surface-variant max-w-md mx-auto leading-relaxed">
            {isVi
              ? 'Bắt đầu theo dõi các thương hiệu cùng ngành để hệ thống phân tích chiến dịch quảng cáo và đề xuất chiến lược tối ưu.'
              : 'Start tracking industry peers to enable AI analysis of creative angles and strategic opportunities.'}
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-container hover:bg-primary-container/90 text-on-primary-container text-xs font-bold transition-all cursor-pointer mt-2"
          >
            <Plus className="w-4 h-4" />
            <span>{isVi ? 'Thêm đối thủ đầu tiên' : 'Add First Competitor'}</span>
          </button>
        </div>
      )}

      {/* ── 5. PAGINATION ── */}
      {total > 10 && (
        <div className="flex items-center justify-between pt-4 border-t border-outline-variant/60 text-xs">
          <button
            type="button"
            disabled={offset <= 0}
            onClick={() => setOffset((n) => Math.max(0, n - 10))}
            className="px-3 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant text-on-surface disabled:opacity-40 cursor-pointer"
          >
            {isVi ? 'Trang trước' : 'Previous'}
          </button>
          <span className="text-outline font-mono text-xs">
            {offset + 1}–{Math.min(offset + 10, total)} / {total}
          </span>
          <button
            type="button"
            disabled={offset + 10 >= total}
            onClick={() => setOffset((n) => n + 10)}
            className="px-3 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant text-on-surface disabled:opacity-40 cursor-pointer"
          >
            {isVi ? 'Trang kế' : 'Next'}
          </button>
        </div>
      )}

      {/* ── 6. ADD COMPETITOR MODAL ── */}
      {modalOpen && (
        <div
          className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-container border border-outline-variant rounded-xl p-6 max-w-lg w-full space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-outline-variant/60 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-primary-container/20 border border-primary-container/40 flex items-center justify-center text-primary">
                  <Plus className="w-4 h-4" />
                </div>
                <h2 className="text-base font-bold text-on-surface">
                  {isVi ? 'Theo dõi đối thủ cạnh tranh mới' : 'Track New Competitor'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-on-surface-variant hover:text-on-surface p-1 text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-error-container/20 border border-error text-error text-xs rounded-lg">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4 text-xs">
              <div>
                <label className="block text-on-surface font-semibold mb-1">
                  {isVi ? 'Tên đối thủ cạnh tranh' : 'Competitor Name'} *
                </label>
                <input
                  type="text"
                  required
                  placeholder={isVi ? 'VD: Thương hiệu Thời Trang X' : 'e.g., Brand Footwear Pro'}
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 text-on-surface focus:outline-none focus:border-secondary text-xs"
                />
              </div>

              <div>
                <label className="block text-on-surface font-semibold mb-1">
                  {isVi ? 'Trang web / Landing page' : 'Website / Landing Page URL'}
                </label>
                <input
                  type="text"
                  placeholder="https://example.com"
                  value={formDomain}
                  onChange={(e) => setFormDomain(e.target.value)}
                  className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 text-on-surface focus:outline-none focus:border-secondary text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-on-surface font-semibold mb-1">
                  {isVi ? 'Kênh theo dõi chính (phân cách bằng dấu phẩy)' : 'Tracked Channels (comma separated)'}
                </label>
                <input
                  type="text"
                  value={formChannels}
                  onChange={(e) => setFormChannels(e.target.value)}
                  className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 text-on-surface focus:outline-none focus:border-secondary text-xs"
                />
              </div>

              <div>
                <label className="block text-on-surface font-semibold mb-1">
                  {isVi ? 'Ghi chú chiến lược & điểm mạnh' : 'Strategic Notes & Angle Highlights'}
                </label>
                <textarea
                  rows={3}
                  placeholder={
                    isVi
                      ? 'Ghi chú góc tiếp cận sáng tạo, thông điệp ưu đãi hoặc phân khúc khách hàng...'
                      : 'Notes on creative angles, offer hooks, target audience segments...'
                  }
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg p-3 text-on-surface focus:outline-none focus:border-secondary text-xs leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-outline-variant/60">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface border border-outline-variant text-xs font-semibold cursor-pointer"
                >
                  {isVi ? 'Hủy' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-primary-container hover:bg-primary-container/90 text-on-primary-container text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                >
                  {saving ? (isVi ? 'Đang lưu…' : 'Saving…') : isVi ? 'Lưu đối thủ' : 'Save Competitor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}

LiveManagerCompetitors.propTypes = {
  workspaceId: PropTypes.string,
}
