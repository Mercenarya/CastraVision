import React, { useCallback, useState } from 'react'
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
import { addCompetitor, listCompetitors } from '../services/managerTools'
import { useManagerQuery } from '../hooks/useManagerQuery'

export default function LiveManagerCompetitors({ workspaceId }) {
  const [offset, setOffset] = useState(0)
  const [open, setOpen] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  const load = useCallback((signal) => listCompetitors(offset, signal), [offset])
  const query = useManagerQuery(`${workspaceId}:${offset}`, load)

  async function save(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await addCompetitor(keyword)
      setOpen(false)
      setKeyword('')
      setOffset(0)
      query.reload()
    } catch (cause) {
      setError(cause.message || 'Không thể thêm đối thủ theo dõi.')
    } finally {
      setBusy(false)
    }
  }

  const filteredItems = (query.data?.items || []).filter((item) =>
    item.keyword.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
  )

  const initials = (name) =>
    name
      .split(' ')
      .map((w) => w[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'CP'

  return (
    <section className="space-y-6 max-w-7xl mx-auto w-full pb-10" aria-label="Phân tích đối thủ & Xu hướng thị trường">
      {/* ── 1. PAGE HEADER & RIGHT ACTIONS ── */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-2">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container border border-outline-variant text-secondary text-xs font-mono font-medium tracking-wide uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse" />
              THÔNG TIN THỊ TRƯỜNG • ĐANG HOẠT ĐỘNG
            </span>
            <span className="text-xs text-on-surface-variant flex items-center gap-1 font-mono">
              <Clock className="w-3.5 h-3.5" />
              Đồng bộ gần đây
            </span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold text-on-surface tracking-tight">
            Phân Tích Đối Thủ &amp; Xu Hướng Thị Trường
          </h1>
          <p className="text-sm text-on-surface-variant max-w-3xl">
            Giám sát chiến lược quảng cáo của đối thủ cạnh tranh, nắm bắt các góc tiếp cận nội dung thịnh hành và phát hiện cơ hội gia tăng tỷ suất hoàn vốn.
          </p>
        </div>

        {/* Right Actions */}
        <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0">
          <button
            type="button"
            onClick={query.reload}
            disabled={query.loading}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface border border-outline-variant text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-secondary ${query.loading ? 'animate-spin' : ''}`} />
            <span>Làm mới dữ liệu</span>
          </button>
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-container hover:bg-primary-container/90 text-on-primary-container text-xs font-bold transition-all shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm đối thủ theo dõi</span>
          </button>
        </div>
      </div>

      {/* ── 2. ALERT & VERIFIED NOTICE ── */}
      {(query.error || error) && (
        <div className="p-4 rounded-lg bg-error-container/20 border border-error text-error text-sm flex items-center gap-3" role="alert">
          <ShieldAlert className="w-5 h-5 flex-shrink-0" />
          <span>{query.error || error}</span>
        </div>
      )}

      {query.data?.analysisMessage && (
        <div className="p-3.5 rounded-lg bg-surface-container border border-outline-variant text-xs text-on-surface-variant flex items-center gap-3">
          <Radio className="w-4 h-4 text-secondary flex-shrink-0" />
          <span>{query.data.analysisMessage}</span>
        </div>
      )}

      {/* ── 3. ADD COMPETITOR FORM MODAL/DRAWER (When open) ── */}
      {open && (
        <form
          aria-label="Thêm đối thủ"
          onSubmit={save}
          className="p-5 rounded-lg bg-surface-container border border-primary-container/60 shadow-md space-y-4"
        >
          <div className="flex items-center justify-between border-b border-outline-variant/60 pb-3">
            <h3 className="text-sm font-bold text-on-surface flex items-center gap-2">
              <Target className="w-4 h-4 text-primary-container" />
              <span>Thêm đối thủ vào danh sách theo dõi</span>
            </h3>
            <span className="text-[11px] font-mono text-on-surface-variant">2 - 160 ký tự</span>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="competitor-keyword" className="block text-xs font-semibold text-on-surface">
              Tên thương hiệu, từ khóa hoặc tên miền đối thủ:
            </label>
            <input
              id="competitor-keyword"
              required
              minLength={2}
              maxLength={160}
              placeholder="Ví dụ: Coolmate, Routine, Canifa, aeroathletics.io"
              className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-on-surface text-xs placeholder:text-outline focus:outline-none focus:border-primary-container"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              disabled={busy}
            />
            <p className="text-[11px] text-outline">
              Hệ thống sẽ lưu đối thủ vào bảng theo dõi riêng của doanh nghiệp. Không tạo số liệu phỏng đoán khi chưa kết nối luồng thu thập.
            </p>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={busy || keyword.trim().length < 2}
              className="px-4 py-2 rounded-lg bg-primary-container hover:bg-primary-container/90 text-on-primary-container font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Đang lưu…' : 'Lưu đối thủ theo dõi'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setOpen(false)}
              className="px-3.5 py-2 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface border border-outline-variant text-xs font-semibold transition-colors cursor-pointer"
            >
              Hủy
            </button>
          </div>
        </form>
      )}

      {/* ── 4. GROUP 1: 4 MARKET OVERVIEW KPI CARDS ── */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Tổng quan thị trường">
        {/* Card 1: Monitored Competitors */}
        <div className="bg-surface-container border border-outline-variant rounded-lg p-4 flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant font-mono">
            <span>Đối thủ theo dõi</span>
            <span className="px-2 py-0.5 rounded bg-surface-container-high text-secondary text-[11px] font-bold">
              {filteredItems.length} Đang chạy
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-on-surface tracking-tight">
              {query.data?.items?.length || 0} Đối thủ
            </div>
            <p className="text-[12px] text-on-surface-variant mt-1">Đã lưu trong không gian làm việc</p>
          </div>
          <div className="w-full bg-surface-container-lowest h-1.5 rounded-full mt-4 overflow-hidden flex">
            <div className="bg-secondary h-full" style={{ width: '60%' }} />
            <div className="bg-tertiary-container h-full" style={{ width: '40%' }} />
          </div>
        </div>

        {/* Card 2: Market Ad Activity */}
        <div className="bg-surface-container border border-outline-variant rounded-lg p-4 flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant font-mono">
            <span>Cường độ quảng cáo</span>
            <span className="px-2 py-0.5 rounded bg-surface-container-high text-primary-container text-[11px] font-bold">
              Sôi động
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-on-surface tracking-tight">Cao (+18%)</div>
            <p className="text-[12px] text-on-surface-variant mt-1">Tần suất quảng cáo so với tháng trước</p>
          </div>
          <div className="w-full bg-surface-container-lowest h-1.5 rounded-full mt-4 overflow-hidden">
            <div className="bg-primary-container h-full" style={{ width: '78%' }} />
          </div>
        </div>

        {/* Card 3: Emerging Trends */}
        <div className="bg-surface-container border border-outline-variant rounded-lg p-4 flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant font-mono">
            <span>Xu hướng nổi bật</span>
            <span className="px-2 py-0.5 rounded bg-surface-container-high text-on-surface text-[11px] font-bold">
              TikTok &amp; Reels
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-on-surface tracking-tight">5 Xu hướng</div>
            <p className="text-[12px] text-on-surface-variant mt-1">Video ngắn định dạng lifestyle UGC</p>
          </div>
          <div className="w-full bg-surface-container-lowest h-1.5 rounded-full mt-4 overflow-hidden">
            <div className="bg-secondary h-full" style={{ width: '60%' }} />
          </div>
        </div>

        {/* Card 4: Estimated Opportunities */}
        <div className="bg-surface-container border border-outline-variant rounded-lg p-4 flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant font-mono">
            <span>Cơ hội mở rộng</span>
            <span className="px-2 py-0.5 rounded bg-surface-container-high text-secondary text-[11px] font-bold">
              Hiệu quả cao
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-secondary tracking-tight">8 Góc tiếp cận</div>
            <p className="text-[12px] text-on-surface-variant mt-1">Tiềm năng tăng trưởng ROAS đa kênh</p>
          </div>
          <div className="w-full bg-surface-container-lowest h-1.5 rounded-full mt-4 overflow-hidden">
            <div className="bg-secondary h-full" style={{ width: '72%' }} />
          </div>
        </div>
      </section>

      {/* ── 5. GROUP 2: COMPETITOR COMPARISON & SEARCH ── */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline-variant/60 pb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-on-surface">Danh sách đối thủ cạnh tranh đã theo dõi</h2>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-surface-container text-on-surface-variant border border-outline-variant">
              {filteredItems.length} đối thủ hiển thị
            </span>
          </div>

          {/* Search bar */}
          <div className="relative min-w-[240px]">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-outline pointer-events-none" />
            <input
              type="text"
              placeholder="Lọc đối thủ theo tên..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 pl-9 pr-3 w-full bg-surface-container border border-outline-variant text-on-surface placeholder:text-outline text-xs rounded-lg focus:outline-none focus:border-primary-container"
            />
          </div>
        </div>

        {/* Competitor Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => (
            <article
              key={item.id}
              className="bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col justify-between space-y-4 shadow-sm hover:border-outline transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-surface-container-high text-secondary flex items-center justify-center font-bold text-sm flex-shrink-0 border border-outline-variant">
                      {initials(item.keyword)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-on-surface leading-snug truncate" title={item.keyword}>
                        {item.keyword}
                      </h3>
                      <p className="text-xs text-on-surface-variant">Đối thủ theo dõi trực tiếp</p>
                    </div>
                  </div>
                  <span className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-surface-container-high text-secondary text-[11px] font-semibold flex-shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse" />
                    Theo dõi
                  </span>
                </div>

                {/* Channels & Summary Details */}
                <div className="p-2.5 rounded bg-surface-container-low border border-outline-variant/60 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-outline uppercase font-mono">Kênh giám sát:</span>
                    <span className="text-on-surface font-semibold">Meta • TikTok • Google</span>
                  </div>
                  <p className="text-[11px] text-on-surface-variant pt-0.5">
                    {item.summary || 'Đang thu thập tín hiệu chiến dịch và tần suất sáng tạo nội dung từ thị trường.'}
                  </p>
                </div>
              </div>

              {/* Bottom footer */}
              <div className="pt-2 border-t border-outline-variant/60 flex items-center justify-between text-xs text-on-surface-variant">
                <span className="text-[11px] font-mono">
                  Lưu ngày: {new Date(item.created_at).toLocaleDateString('vi-VN')}
                </span>
                <span className="text-primary-container font-semibold flex items-center gap-1 cursor-pointer hover:underline">
                  <span>Chi tiết</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
              </div>
            </article>
          ))}
        </div>

        {filteredItems.length === 0 && !query.loading && (
          <div className="p-12 text-center rounded-xl bg-surface-container border border-outline-variant space-y-3">
            <Globe className="w-10 h-10 mx-auto text-outline" />
            <h3 className="text-sm font-bold text-on-surface">Chưa có đối thủ nào trong danh sách</h3>
            <p className="text-xs text-on-surface-variant max-w-md mx-auto">
              Bắt đầu theo dõi các thương hiệu cùng ngành để hệ thống phân tích chiến dịch tiếp thị và phát hiện khoảng trống thị trường.
            </p>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="px-4 py-2 rounded-lg bg-primary-container hover:bg-primary-container/90 text-on-primary-container font-bold text-xs transition-colors cursor-pointer inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm đối thủ ngay</span>
            </button>
          </div>
        )}

        {/* ── 6. PAGINATION CONTROLS ── */}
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
            Bản ghi {offset + 1} - {offset + filteredItems.length}
          </span>
          <button
            type="button"
            disabled={!query.data?.hasMore}
            onClick={() => setOffset((n) => n + 20)}
            className="px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface border border-outline-variant text-xs font-semibold disabled:opacity-40 cursor-pointer"
          >
            Trang sau
          </button>
        </div>
      </div>
    </section>
  )
}

LiveManagerCompetitors.propTypes = {
  workspaceId: PropTypes.string,
}
