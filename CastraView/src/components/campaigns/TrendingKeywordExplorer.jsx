import { useState } from 'react'
import PropTypes from 'prop-types'
import { BarChart3, Bot, CheckCircle2, Search, Sparkles, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/useLanguage'
import { usePersistedState } from '@/lib/browserCache'
import { searchTrendingKeywords } from '@/services/trendingService'

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, idx) => idx + 1)
const HEAD_OPTIONS = Array.from({ length: 10 }, (_, idx) => idx + 1)

function TrendBarChart({ title, subtitle, items, barClass, valueFormatter, emptyText, onSelectKeyword }) {
  const { tx } = useLanguage()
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
          {tx(`${items.length} từ khóa`, `${items.length} keywords`)}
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
                    title={tx('Nhấn để chèn từ khóa vào chiến lược', 'Click to insert keyword into strategy')}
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
  const { tx } = useLanguage()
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
      setError(tx('Vui lòng nhập ít nhất 1 từ khóa để tìm kiếm xu hướng.', 'Please enter at least 1 keyword to search trends.'))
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
      setError(err.message || tx('Không thể tìm kiếm từ khóa xu hướng.', 'Unable to search trending keywords.'))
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
            {tx('Tìm kiếm từ khóa xu hướng cho Chiến dịch (Google Trends)', 'Campaign Trending Keyword Explorer (Google Trends)')}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {tx('Phân tích từ khóa Top & Rising theo khoảng thời gian (1–12 tháng) và số lượng Head (1–10).', 'Analyze Top & Rising keywords by time window (1–12 months) and Head count (1–10).')}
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
            {tx('Dùng tên chiến dịch', 'Use campaign name')}
          </Button>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-[1fr_140px_140px_auto] items-end">
        <label className="block space-y-1 text-xs font-medium text-muted-foreground">
          <span>{tx('Từ khóa tìm kiếm (phân tách bằng dấu phẩy)', 'Search keywords (comma-separated)')}</span>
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
            placeholder={tx('Ví dụ: giày chạy bộ, sneaker', 'e.g., running shoes, sneaker')}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
          />
        </label>

        <label className="block space-y-1 text-xs font-medium text-muted-foreground">
          <span>{tx('Số tháng (1–12)', 'Months (1–12)')}</span>
          <select
            aria-label={tx('Số tháng lọc xu hướng', 'Months to filter trends')}
            value={months}
            onChange={(e) => setMonths(Number(e.target.value))}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
          >
            {MONTH_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {tx(`${m} tháng`, `${m} ${m === 1 ? 'month' : 'months'}`)}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1 text-xs font-medium text-muted-foreground">
          <span>{tx('Số lượng Head (1–10)', 'Head count (1–10)')}</span>
          <select
            aria-label={tx('Số lượng Head', 'Head count')}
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
          {loading ? tx('Đang tìm...', 'Searching...') : tx('Tìm xu hướng', 'Search trends')}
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
              {tx('Kết quả cho', 'Results for')} <strong className="text-foreground">{data.keywords?.join(', ')}</strong> ·{' '}
              {tx(`${data.months} tháng`, `${data.months} months`)} · Head {data.head} ({data.geo})
            </span>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <TrendBarChart
              title={tx('Top — Tìm kiếm nhiều nhất', 'Top — Most Searched')}
              subtitle={tx('Điểm mức độ phổ biến (0–100), phù hợp nội dung Retargeting', 'Popularity score (0–100), suitable for Retargeting content')}
              items={data.top || []}
              barClass="bg-info"
              valueFormatter={(v) => `${v}/100`}
              emptyText={tx('Không có dữ liệu từ khóa Top cho truy vấn này.', 'No Top keyword data for this query.')}
              onSelectKeyword={onSelectKeyword}
            />
            <TrendBarChart
              title={tx('Rising — Tăng trưởng đột biến', 'Rising — Breakout Growth')}
              subtitle={tx('Tốc độ tăng trưởng tìm kiếm (%), phù hợp Hook 3s đầu', 'Search growth rate (%), suitable for 3s opening Hooks')}
              items={data.rising || []}
              barClass="bg-violet"
              valueFormatter={(v) => (v >= 5000 ? 'Breakout' : `+${v}%`)}
              emptyText={tx('Không có dữ liệu từ khóa Rising cho truy vấn này.', 'No Rising keyword data for this query.')}
              onSelectKeyword={onSelectKeyword}
            />
          </div>

          {data.ai_recommendation && (
            <div className="rounded-xl border border-info/30 bg-info/5 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-2.5">
                <div className="flex items-center gap-2">
                  <Bot className="h-4 w-4 text-info" />
                  <h4 className="text-sm font-bold text-foreground">
                    {tx('AI Đánh giá & Đề xuất Strategy', 'AI Evaluation & Strategy Recommendation')}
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
                    {tx('Áp dụng đề xuất Strategy vào form', 'Apply Strategy recommendation to form')}
                  </Button>
                )}
              </div>

              <p className="text-xs leading-relaxed text-foreground">
                {data.ai_recommendation.evaluation}
              </p>

              <div className="grid gap-3 md:grid-cols-2 text-xs">
                <div className="rounded-lg border border-border bg-background/70 p-3 space-y-1">
                  <div className="font-semibold text-muted-foreground">{tx('Mục tiêu chiến lược đề xuất', 'Recommended Strategic Objective')}</div>
                  <div className="font-medium text-foreground">{data.ai_recommendation.recommended_objective}</div>
                </div>
                <div className="rounded-lg border border-border bg-background/70 p-3 space-y-1">
                  <div className="font-semibold text-muted-foreground">{tx('Đối tượng & hướng tiếp cận đề xuất', 'Recommended Audience & Approach')}</div>
                  <div className="text-foreground">{data.ai_recommendation.recommended_audience}</div>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2 text-xs">
                <div className="rounded-lg border border-border bg-background/70 p-3 space-y-1.5">
                  <div className="font-semibold text-violet">{tx('Gợi ý Hook (từ Rising)', 'Hook Suggestions (from Rising)')}</div>
                  <ul className="list-disc pl-4 space-y-1 text-muted-foreground">
                    {(data.ai_recommendation.hook_angles || []).map((angle, i) => (
                      <li key={i}>{angle}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg border border-border bg-background/70 p-3 space-y-1.5">
                  <div className="font-semibold text-info">{tx('Gợi ý Retargeting (từ Top)', 'Retargeting Suggestions (from Top)')}</div>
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

