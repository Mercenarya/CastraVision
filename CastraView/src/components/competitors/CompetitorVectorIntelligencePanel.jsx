import { useEffect, useState } from 'react'
import { Database, Loader2, Search, Sparkles, UploadCloud } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/useLanguage'
import {
  analyzeCompetitorIntelligence,
  getCompetitorVectorStats,
  ingestCompetitorVectorData,
} from '@/services/competitorAiService'

export default function CompetitorVectorIntelligencePanel() {
  const { tx } = useLanguage()
  const [stats, setStats] = useState(null)
  const [showIngest, setShowIngest] = useState(false)
  const [brand, setBrand] = useState('')
  const [collection, setCollection] = useState('competitor_ads')
  const [source, setSource] = useState('meta_ads')
  const [adDurationDays, setAdDurationDays] = useState('0')
  const [content, setContent] = useState('')
  const [queryText, setQueryText] = useState('')
  const [filterCollection, setFilterCollection] = useState('')
  const [filterBrand, setFilterBrand] = useState('')
  const [busy, setBusy] = useState(false)
  const [ingesting, setIngesting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [analysis, setAnalysis] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    Promise.resolve(getCompetitorVectorStats(controller.signal))
      .then((res) => {
        if (active && res?.status === 'success') setStats(res)
      })
      .catch(() => {})
    return () => {
      active = false
      controller.abort()
    }
  }, [])

  async function handleIngest(e) {
    e.preventDefault()
    if (ingesting) return
    setIngesting(true)
    setError('')
    setNotice('')
    try {
      const res = await ingestCompetitorVectorData({
        brand: brand.trim(),
        collection,
        source,
        ad_duration_days: Number(adDurationDays) || 0,
        content: content.trim(),
        auto_tag: true,
      })
      setStats(res)
      setContent('')
      setShowIngest(false)
      setNotice(
        tx(
          `Agent 1 đã gắn nhãn & nạp ${res.inserted_count || 1} vector vào ${collection}.`,
          `Agent 1 tagged and indexed ${res.inserted_count || 1} vector(s) into ${collection}.`
        )
      )
    } catch (err) {
      setError(err?.message || tx('Không thể nạp dữ liệu vào VectorDB.', 'Failed to ingest data into VectorDB.'))
    } finally {
      setIngesting(false)
    }
  }

  async function handleSyncWorkspace() {
    if (ingesting) return
    setIngesting(true)
    setError('')
    setNotice('')
    try {
      const res = await ingestCompetitorVectorData({ sync_from_workspace: true })
      setStats(res)
      setNotice(
        tx(
          `Đã đồng bộ ${res.synced_chunks || 0} chunk từ hồ sơ đối thủ của Workspace vào VectorDB.`,
          `Synced ${res.synced_chunks || 0} chunk(s) from Workspace competitor profiles into VectorDB.`
        )
      )
    } catch (err) {
      setError(err?.message || tx('Đồng bộ VectorDB thất bại.', 'VectorDB sync failed.'))
    } finally {
      setIngesting(false)
    }
  }

  async function handleAnalyze(e) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const res = await analyzeCompetitorIntelligence({
        query: queryText.trim(),
        collection: filterCollection,
        brand: filterBrand.trim(),
        top_k: 20,
      })
      setAnalysis(res)
      setStats(res)
    } catch (err) {
      setError(err?.message || tx('Phân tích Nemotron + VectorDB thất bại.', 'Nemotron + VectorDB analysis failed.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-info/30 bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-info" />
            <h2 className="text-lg font-semibold">
              {tx('Competitor Intelligence (VectorDB + Nemotron Multi-Agent)', 'Competitor Intelligence (VectorDB + Nemotron Multi-Agent)')}
            </h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {tx(
              'Agent 1 gắn nhãn tự động · Agent 2 truy xuất Hybrid + Time-Decay · Agent 3 đối chiếu Quảng cáo đối thủ vs Nỗi đau khách hàng.',
              'Agent 1 auto-tagging · Agent 2 Hybrid + Time-Decay search · Agent 3 cross-analyzes Competitor Ads vs Voice of Customer.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" disabled={ingesting} onClick={handleSyncWorkspace} className="gap-1.5">
            <Database className="size-3.5" />
            {tx('Đồng bộ từ hồ sơ đối thủ', 'Sync Competitor Profiles')}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setShowIngest((v) => !v)} className="gap-1.5">
            <UploadCloud className="size-3.5" />
            {tx('Nạp mẫu vào VectorDB', 'Ingest to VectorDB')}
          </Button>
        </div>
      </div>

      {stats && (
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-border bg-background px-3 py-1">
            {tx('Tổng Vector:', 'Total Vectors:')} <strong>{stats.total_vectors ?? 0}</strong>
          </span>
          <span className="rounded-full border border-info/30 bg-info/10 px-3 py-1 text-info">
            competitor_ads: <strong>{stats.collections?.competitor_ads ?? 0}</strong>
          </span>
          <span className="rounded-full border border-warning/30 bg-warning/10 px-3 py-1 text-warning">
            voice_of_customer: <strong>{stats.collections?.voice_of_customer ?? 0}</strong>
          </span>
          <span className="rounded-full border border-success/30 bg-success/10 px-3 py-1 text-success">
            market_trends: <strong>{stats.collections?.market_trends ?? 0}</strong>
          </span>
        </div>
      )}

      {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-xs text-destructive">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-success/10 p-3 text-xs text-success">{notice}</p>}

      {showIngest && (
        <form onSubmit={handleIngest} className="space-y-3 rounded-lg border border-border bg-background/60 p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs text-muted-foreground">
              {tx('Thương hiệu đối thủ', 'Competitor Brand')}
              <input
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="VD: La Roche-Posay"
                className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground"
              />
            </label>
            <label className="text-xs text-muted-foreground">
              Collection
              <select
                value={collection}
                onChange={(e) => setCollection(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground"
              >
                <option value="competitor_ads">competitor_ads (Quảng cáo đối thủ)</option>
                <option value="voice_of_customer">voice_of_customer (Đánh giá & Nỗi đau KH)</option>
                <option value="market_trends">market_trends (Xu hướng & Báo giá)</option>
              </select>
            </label>
            <label className="text-xs text-muted-foreground">
              {tx('Nguồn dữ liệu', 'Source')}
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground"
              >
                <option value="meta_ads">meta_ads</option>
                <option value="tiktok_ads">tiktok_ads</option>
                <option value="shopee_review">shopee_review</option>
                <option value="google_trends">google_trends</option>
                <option value="market_report">market_report</option>
              </select>
            </label>
            <label className="text-xs text-muted-foreground">
              {tx('Số ngày chạy QC (ad_duration_days)', 'Ad Duration (days)')}
              <input
                type="number"
                min="0"
                value={adDurationDays}
                onChange={(e) => setAdDurationDays(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground"
              />
            </label>
          </div>
          <label className="block text-xs text-muted-foreground">
            {tx('Nội dung thô (Agent 1 sẽ tự động làm sạch & gắn nhãn sentiment / hook_type / tags)', 'Raw Content (Agent 1 auto-cleans and tags metadata)')}
            <textarea
              required
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={tx('Dán nội dung ad copy, bình luận/review khách hàng hoặc ghi chú xu hướng...', 'Paste ad copy, customer review, or trend insight...')}
              className="mt-1 block w-full rounded-lg border border-border bg-background p-2.5 text-sm text-foreground"
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setShowIngest(false)}>
              {tx('Hủy', 'Cancel')}
            </Button>
            <Button type="submit" size="sm" disabled={ingesting}>
              {ingesting ? tx('Đang gắn nhãn & nạp...', 'Tagging & indexing...') : tx('Nạp & Gắn nhãn tự động', 'Ingest & Auto-Tag')}
            </Button>
          </div>
        </form>
      )}

      <form onSubmit={handleAnalyze} className="flex flex-wrap items-end gap-2">
        <label className="min-w-[220px] flex-1 text-xs text-muted-foreground">
          {tx('Câu hỏi / Chủ đề phân tích (Agent 2 + Agent 3)', 'Analysis Query (Agent 2 + Agent 3)')}
          <input
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder={tx('VD: Điểm yếu serum trị mụn đối thủ & góc hook hiệu quả?', 'e.g. Competitor acne serum pain points & winning hook angles?')}
            className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground"
          />
        </label>
        <label className="w-44 text-xs text-muted-foreground">
          Collection
          <select
            value={filterCollection}
            onChange={(e) => setFilterCollection(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground"
          >
            <option value="">{tx('Tất cả (Đối chiếu chéo)', 'All (Cross-Analysis)')}</option>
            <option value="competitor_ads">competitor_ads</option>
            <option value="voice_of_customer">voice_of_customer</option>
            <option value="market_trends">market_trends</option>
          </select>
        </label>
        <label className="w-40 text-xs text-muted-foreground">
          {tx('Lọc Brand', 'Filter Brand')}
          <input
            value={filterBrand}
            onChange={(e) => setFilterBrand(e.target.value)}
            placeholder={tx('Tất cả', 'All')}
            className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground"
          />
        </label>
        <Button type="submit" disabled={busy} className="gap-1.5">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
          {busy ? tx('Đang phân tích...', 'Analyzing...') : tx('Phân tích Nemotron', 'Run Nemotron Analysis')}
        </Button>
      </form>

      {analysis?.synthesis && (
        <div className="space-y-4 rounded-lg border border-border bg-background/60 p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-info">
              {tx('Tổng hợp Agent 3', 'Agent 3 Synthesis')} ({analysis.synthesis.provider})
            </p>
            <p className="mt-1 text-sm">{analysis.synthesis.summary}</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold text-warning">{tx('Nỗi đau khách hàng (VoC)', 'Customer Pain Points (VoC)')}</h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                {(analysis.synthesis.customer_pain_points || []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-success">{tx('Lỗ hổng & Góc tiếp cận đề xuất', 'Market Gaps & Recommended Angles')}</h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                {[...(analysis.synthesis.market_gaps || []), ...(analysis.synthesis.recommended_angles || [])].map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          {Array.isArray(analysis.hits) && analysis.hits.length > 0 && (
            <details className="border-t border-border pt-3">
              <summary className="cursor-pointer text-xs font-medium text-info">
                {tx(`Xem ${analysis.hits.length} kết quả VectorDB (Hybrid + Time-Decay)`, `View ${analysis.hits.length} VectorDB Hits (Hybrid + Time-Decay)`)}
              </summary>
              <div className="mt-2 space-y-2">
                {analysis.hits.slice(0, 8).map((hit) => (
                  <div key={hit.id} className="rounded border border-border bg-card p-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                      <span>
                        <strong className="text-foreground">{hit.brand}</strong> · {hit.collection} · {hit.hook_type} · {hit.sentiment}
                      </span>
                      <span>
                        {hit.date} · score={hit.score} (decay={hit.time_decay})
                      </span>
                    </div>
                    <p className="mt-1">{hit.content}</p>
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>
      )}
    </section>
  )
}
