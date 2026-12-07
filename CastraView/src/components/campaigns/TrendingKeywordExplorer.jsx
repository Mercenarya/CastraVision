import { useState } from 'react'
import PropTypes from 'prop-types'
import { BarChart3, Bot, CheckCircle2, Search, Sparkles, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { usePersistedState } from '@/lib/browserCache'
import { searchTrendingKeywords } from '@/services/trendingService'

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, idx) => idx + 1)
const HEAD_OPTIONS = Array.from({ length: 10 }, (_, idx) => idx + 1)

function TrendBarChart({ title, subtitle, items, barClass, valueFormatter, emptyText, onSelectKeyword }) {
  const maxVal = Math.max(1, ...items.map((item) => Number(item.value) || 0))

  return (
    <div className="rounded-xl border border-border bg-background/60 p-4 space-y-3">
      <div className="flex items-start justify-between gap-2 border-b border-border/70 pb-2.5">
        <div>
          <h4 className="text-sm font-bold text-foreground flex items-center gap-1.5">
            {title}
          </h4>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-mono text-muted-foreground">
          {items.length} từ khóa
        </span>
      </div>

      {items.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted-foreground">{emptyText}</p>
      ) : (
        <div className="space-y-2.5" role="list" aria-label={title}>
          {items.map((item, idx) => {
            const val = Number(item.value) || 0
            const pct = Math.max(6, Math.round((val / maxVal) * 100))
            return (
              <div key={`${item.type}-${item.query}-${idx}`} className="space-y-1" role="listitem">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => onSelectKeyword?.(item.query)}
                    className="truncate text-left font-medium text-foreground hover:text-info hover:underline cursor-pointer"
                    title="Nhấn để chèn từ khóa vào chiến lược"
                  >
                    {idx + 1}. {item.query}
                  </button>
                  <span className="shrink-0 font-mono font-semibold text-foreground">
                    {valueFormatter(val)}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barClass}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

TrendBarChart.propTypes = {
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.string.isRequired,
  items: PropTypes.arrayOf(
    PropTypes.shape({
      query: PropTypes.string.isRequired,
      value: PropTypes.number.isRequired,
      type: PropTypes.string,
    })
  ).isRequired,
  barClass: PropTypes.string.isRequired,
  valueFormatter: PropTypes.func.isRequired,
  emptyText: PropTypes.string.isRequired,
  onSelectKeyword: PropTypes.func,
}

export function TrendingKeywordExplorer({ campaignName = '', onSelectKeyword, onApplyStrategy }) {
  const [keywordsInput, setKeywordsInput] = usePersistedState('trending:keywordsInput', '')
  const [months, setMonths] = usePersistedState('trending:months', 12)
  const [head, setHead] = usePersistedState('trending:head', 10)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [data, setData] = usePersistedState('trending:lastResult', null)

  async function handleSearch(e) {
    if (e) e.preventDefault()
    const raw = keywordsInput.trim() || campaignName.trim()
    if (!raw) {
      setError('Vui lòng nhập ít nhất 1 từ khóa để tìm kiếm xu hướng.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await searchTrendingKeywords({
        keywords: raw,
        months: Number(months),
        head: Number(head),
        geo: 'VN',
        campaignName: campaignName.trim(),
        autoAi: true,
      })
      setData(res)
    } catch (err) {
      setError(err.message || 'Không thể tìm kiếm từ khóa xu hướng.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-info" />
            Tìm kiếm từ khóa xu hướng cho Chiến dịch (Google Trends)
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Phân tích từ khóa Top &amp; Rising theo khoảng thời gian (1–12 tháng) và số lượng Head (1–10).
          </p>
        </div>
        {campaignName && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 text-xs gap-1"
            onClick={() => setKeywordsInput(campaignName)}
          >
            <Sparkles className="h-3 w-3" />
            Dùng tên chiến dịch
          </Button>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-[1fr_140px_140px_auto] items-end">
        <label className="block space-y-1 text-xs font-medium text-muted-foreground">
          <span>Từ khóa tìm kiếm (phân tách bằng dấu phẩy)</span>
          <input
            type="text"
            value={keywordsInput}
            onChange={(e) => setKeywordsInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void handleSearch()
              }
            }}
            placeholder="Ví dụ: giày chạy bộ, sneaker"
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
          />
        </label>

        <label className="block space-y-1 text-xs font-medium text-muted-foreground">
          <span>Số tháng (1–12)</span>
          <select
            aria-label="Số tháng lọc xu hướng"
            value={months}
            onChange={(e) => setMonths(Number(e.target.value))}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
          >
            {MONTH_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m} tháng
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1 text-xs font-medium text-muted-foreground">
          <span>Số lượng Head (1–10)</span>
          <select
            aria-label="Số lượng Head"
            value={head}
            onChange={(e) => setHead(Number(e.target.value))}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
          >
            {HEAD_OPTIONS.map((h) => (
              <option key={h} value={h}>
                Top {h}
              </option>
            ))}
          </select>
        </label>

        <Button
          type="button"
          onClick={handleSearch}
          disabled={loading}
          className="gap-1.5"
        >
          <Search className="h-4 w-4" />
          {loading ? 'Đang tìm...' : 'Tìm xu hướng'}
        </Button>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      )}

      {data && (
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <BarChart3 className="h-3.5 w-3.5 text-info" />
            <span>
              Kết quả cho <strong className="text-foreground">{data.keywords?.join(', ')}</strong> ·{' '}
              {data.months} tháng · Head {data.head} ({data.geo})
            </span>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <TrendBarChart
              title="Top — Tìm kiếm nhiều nhất"
              subtitle="Điểm mức độ phổ biến (0–100), phù hợp nội dung Retargeting"
              items={data.top || []}
              barClass="bg-info"
              valueFormatter={(v) => `${v}/100`}
              emptyText="Không có dữ liệu từ khóa Top cho truy vấn này."
              onSelectKeyword={onSelectKeyword}
            />
            <TrendBarChart
              title="Rising — Tăng trưởng đột biến"
              subtitle="Tốc độ tăng trưởng tìm kiếm (%), phù hợp Hook 3s đầu"
              items={data.rising || []}
              barClass="bg-violet"
              valueFormatter={(v) => (v >= 5000 ? 'Breakout' : `+${v}%`)}
              emptyText="Không có dữ liệu từ khóa Rising cho truy vấn này."
              onSelectKeyword={onSelectKeyword}
            />
          </div>

          {data.ai_recommendation && (
            <div className="rounded-xl border border-info/30 bg-info/5 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-2.5">
                <div className="flex items-center gap-2">
                  <Bot className="h-4 w-4 text-info" />
                  <h4 className="text-sm font-bold text-foreground">
                    AI Đánh giá &amp; Đề xuất Strategy
                    {data.campaign_name ? ` — ${data.campaign_name}` : ''}
                  </h4>
                  <span className="rounded-full bg-info/15 px-2 py-0.5 text-[10px] font-mono text-info">
                    {data.ai_recommendation.provider === 'ai' ? 'AI Engine' : 'Auto Synthesis'}
                  </span>
                </div>
                {onApplyStrategy && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      onApplyStrategy({
                        objective: data.ai_recommendation.recommended_objective || '',
                        audience: data.ai_recommendation.recommended_audience || '',
                      })
                    }
                    className="h-8 gap-1.5 text-xs"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Áp dụng đề xuất Strategy vào form
                  </Button>
                )}
              </div>

              <p className="text-xs leading-relaxed text-foreground">
                {data.ai_recommendation.evaluation}
              </p>

              <div className="grid gap-3 md:grid-cols-2 text-xs">
                <div className="rounded-lg border border-border bg-background/70 p-3 space-y-1">
                  <div className="font-semibold text-muted-foreground">Mục tiêu chiến lược đề xuất</div>
                  <div className="font-medium text-foreground">{data.ai_recommendation.recommended_objective}</div>
                </div>
                <div className="rounded-lg border border-border bg-background/70 p-3 space-y-1">
                  <div className="font-semibold text-muted-foreground">Đối tượng &amp; hướng tiếp cận đề xuất</div>
                  <div className="text-foreground">{data.ai_recommendation.recommended_audience}</div>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2 text-xs">
                <div className="rounded-lg border border-border bg-background/70 p-3 space-y-1.5">
                  <div className="font-semibold text-violet">Gợi ý Hook (từ Rising)</div>
                  <ul className="list-disc pl-4 space-y-1 text-muted-foreground">
                    {(data.ai_recommendation.hook_angles || []).map((angle, i) => (
                      <li key={i}>{angle}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg border border-border bg-background/70 p-3 space-y-1.5">
                  <div className="font-semibold text-info">Gợi ý Retargeting (từ Top)</div>
                  <ul className="list-disc pl-4 space-y-1 text-muted-foreground">
                    {(data.ai_recommendation.retargeting_angles || []).map((angle, i) => (
                      <li key={i}>{angle}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

TrendingKeywordExplorer.propTypes = {
  campaignName: PropTypes.string,
  onSelectKeyword: PropTypes.func,
  onApplyStrategy: PropTypes.func,
}

