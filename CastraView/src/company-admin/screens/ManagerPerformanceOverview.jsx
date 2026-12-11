import { useCallback, useEffect, useMemo, useState } from 'react'
import { BarChart3, Download, Layers, RefreshCw, Wallet, TrendingUp, MousePointerClick, Eye, Target } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useWorkflowQuery } from '@/hooks/useLeaderWorkflow'
import { useLanguage } from '@/hooks/useLanguage'
import WorkflowCampaignSelect from '@/leader/components/WorkflowCampaignSelect'
import { money } from '@/services/leaderWorkflowContract'
import { getMetaHierarchy } from '@/services/metaAdsService'
import { summarizeMetaHierarchy } from '@/utils/metaOverviewSummary'

export default function ManagerPerformanceOverview({ workspaceName, onNavigate }) {
  const { tx, language } = useLanguage()
  const [campaignId, setCampaignId] = useState('')
  const [from, setFrom] = useState(() => new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10))
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10))
  const [metaRaw, setMetaRaw] = useState(null)
  const [metaLoading, setMetaLoading] = useState(false)
  const [metaRefreshTick, setMetaRefreshTick] = useState(0)

  const query = useWorkflowQuery('analytics', { campaignId: campaignId || undefined, from, to })
  const data = query.data
  const locale = language === 'en' ? 'en-US' : 'vi-VN'
  const count = (value) => (value == null ? '—' : Number(value).toLocaleString(locale))

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    Promise.resolve(getMetaHierarchy({ status: 'ALL', signal: controller.signal, refresh: metaRefreshTick > 0 }))
      .then((res) => {
        if (!active) return
        setMetaRaw(res?.status === 'success' ? res : null)
      })
      .catch(() => {
        if (active) setMetaRaw(null)
      })
      .finally(() => {
        if (active) setMetaLoading(false)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [metaRefreshTick])

  const metaCampaigns = useMemo(() => metaRaw?.campaigns || [], [metaRaw])
  const metaSummary = useMemo(
    () => summarizeMetaHierarchy(metaRaw, campaignId),
    [metaRaw, campaignId]
  )

  const handleReloadAll = useCallback(() => {
    setMetaLoading(true)
    setMetaRefreshTick((n) => n + 1)
    query.reload?.()
  }, [query])

  const hasMetaLive = !!metaSummary?.isLive
  const hasImportedRows = !hasMetaLive && !!data?.rowCount
  const effectiveCurrency = hasMetaLive ? metaSummary?.currency || 'USD' : data?.currency || 'USD'
  const effectiveSpend = hasMetaLive ? metaSummary.spend : hasImportedRows ? data.spend : null
  const effectiveImpressions = hasMetaLive ? metaSummary.impressions : hasImportedRows ? data.impressions : null
  const effectiveConversions = hasMetaLive ? metaSummary.conversions : hasImportedRows ? data.conversions : null
  const effectiveCpa = hasMetaLive ? metaSummary.cpa : hasImportedRows ? data.cpa : null
  const effectiveRoas = hasMetaLive ? null : hasImportedRows ? data.roas : null
  const hasAnyData = hasMetaLive || hasImportedRows

  const cards = [
    [
      hasMetaLive
        ? tx('Chi tiêu Meta Ads', 'Meta Ads Spend')
        : tx('Chi tiêu đã nhập', 'Recorded Spend'),
      hasAnyData && effectiveSpend != null ? money(effectiveSpend, effectiveCurrency) : '—',
      Wallet,
    ],
    [
      'ROAS',
      !hasMetaLive && hasImportedRows && effectiveRoas != null ? `${Number(effectiveRoas).toFixed(2)}×` : '—',
      TrendingUp,
    ],
    [
      'CPA',
      hasAnyData && effectiveCpa != null ? money(effectiveCpa, effectiveCurrency) : '—',
      Target,
    ],
    [
      tx('Lượt hiển thị', 'Impressions'),
      hasAnyData && effectiveImpressions != null ? count(effectiveImpressions) : '—',
      Eye,
    ],
    [
      tx('Chuyển đổi', 'Conversions'),
      hasAnyData && effectiveConversions != null ? count(effectiveConversions) : '—',
      MousePointerClick,
    ],
  ]

  const mergedChannels = hasMetaLive
    ? [
        {
          channel: 'Meta Ads (Live)',
          spend: metaSummary.spend,
          revenue: 0,
          conversions: metaSummary.conversions,
          roas: null,
          cpa: metaSummary.cpa,
        },
      ]
    : hasImportedRows
      ? data.channels || []
      : []

  return (
    <section className="min-w-0 space-y-6" aria-label={tx('Tổng quan hiệu suất đa kênh', 'Cross-channel performance overview')}>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-info/20 bg-card p-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            {tx('Doanh nghiệp đang quản lý', 'Active Workspace')}
          </p>
          <p className="break-words font-semibold">{workspaceName}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasMetaLive && (
            <span className="rounded-md bg-success/15 px-3 py-1 text-xs font-medium text-success">
              {tx(
                `Meta Ads Live: ${metaSummary.totalCampaigns} chiến dịch · ${metaSummary.totalAdsets} nhóm QC · ${metaSummary.totalAds} QC`,
                `Meta Ads Live: ${metaSummary.totalCampaigns} campaigns · ${metaSummary.totalAdsets} ad sets · ${metaSummary.totalAds} ads`
              )}
            </span>
          )}
          <span className="rounded-md bg-info/10 px-3 py-1 text-xs text-info">
            {hasMetaLive
              ? tx('Đồng bộ Meta Ads Live · kỳ UTC', 'Meta Ads Live Sync · UTC window')
              : tx('Dữ liệu hệ thống · kỳ UTC', 'Workspace Analytics · UTC window')}
          </span>
        </div>
      </div>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-info">
            {tx('Tổng quan đa kênh', 'Omnichannel Overview')}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">
            {tx('Hiệu suất chiến dịch', 'Campaign Performance')}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            {tx(
              'Đồng bộ trực tiếp chi tiêu, lượt hiển thị, lượt nhấp và hiệu quả chiến dịch từ Meta Ads.',
              'Synced directly with Meta Ads for live spend, impressions, clicks, and campaign performance.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleReloadAll} disabled={metaLoading}>
            <RefreshCw className={`size-4 ${metaLoading ? 'animate-spin' : ''}`} />
            {tx('Làm mới', 'Refresh')}
          </Button>
          <Button onClick={() => onNavigate('reports')}>
            <Download className="size-4" />
            {tx('Xuất báo cáo', 'Export Report')}
          </Button>
        </div>
      </header>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4">
        {hasMetaLive ? (
          <label className="min-w-[240px] flex-1 text-xs text-muted-foreground">
            {tx('Chiến dịch Meta Ads', 'Meta Ads Campaign')}
            <select
              aria-label={tx('Chiến dịch Meta Ads', 'Meta Ads Campaign')}
              value={campaignId}
              onChange={(e) => setCampaignId(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground"
            >
              <option value="">
                {tx(`Tất cả chiến dịch Meta Ads (${metaCampaigns.length})`, `All Meta Ads Campaigns (${metaCampaigns.length})`)}
              </option>
              {metaCampaigns.map((mc) => (
                <option key={mc.campaign_id} value={mc.campaign_id}>
                  {mc.campaign_name} ({mc.status || 'UNKNOWN'})
                </option>
              ))}
            </select>
          </label>
        ) : (
          <WorkflowCampaignSelect value={campaignId} onChange={setCampaignId} />
        )}
        {[
          [tx('Từ ngày UTC', 'From UTC'), from, setFrom, false],
          [tx('Đến ngày UTC', 'To UTC'), to, setTo, true],
        ].map(([label, value, change, isTo]) => (
          <label key={label} className="min-w-0 text-xs text-muted-foreground">
            {label}
            <input
              className="mt-1 block max-w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground"
              type="date"
              value={value}
              min={isTo ? from : undefined}
              onChange={(e) => change(e.target.value)}
            />
          </label>
        ))}
      </div>

      {query.loading && !hasMetaLive && <p role="status">{tx('Đang tải hiệu suất…', 'Loading performance…')}</p>}
      {query.error && !hasMetaLive && (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-destructive">
          {query.error}
        </p>
      )}

      {(hasMetaLive || (!query.loading && !query.error && data)) && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {cards.map(([label, value, Icon]) => (
              <article key={label} className="min-w-0 rounded-xl border border-border bg-card p-4">
                <div className="flex items-center justify-between gap-2 text-muted-foreground">
                  <p className="text-xs font-semibold uppercase tracking-wide">{label}</p>
                  <Icon className="size-4 shrink-0 text-info" />
                </div>
                <p className="mt-5 break-words text-2xl font-semibold tabular-nums">{value}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {from} → {to}
                </p>
              </article>
            ))}
          </div>

          {hasMetaLive && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <article className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{tx('Chiến dịch Meta Ads', 'Meta Campaigns')}</span>
                  <Layers className="size-4 text-info" />
                </div>
                <p className="mt-2 text-xl font-semibold">
                  {metaSummary.totalCampaigns}{' '}
                  <span className="text-xs font-normal text-success">
                    ({metaSummary.activeCampaigns} {tx('đang chạy', 'active')})
                  </span>
                </p>
              </article>
              <article className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{tx('Nhóm QC / Quảng cáo', 'Ad Sets / Ads')}</span>
                  <Layers className="size-4 text-info" />
                </div>
                <p className="mt-2 text-xl font-semibold">
                  {metaSummary.totalAdsets} / {metaSummary.totalAds}
                </p>
              </article>
              <article className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{tx('Lượt nhấp (Clicks)', 'Link Clicks')}</span>
                  <MousePointerClick className="size-4 text-info" />
                </div>
                <p className="mt-2 text-xl font-semibold">{count(metaSummary.clicks)}</p>
              </article>
              <article className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>CTR</span>
                  <TrendingUp className="size-4 text-info" />
                </div>
                <p className="mt-2 text-xl font-semibold">
                  {metaSummary.ctr != null ? `${metaSummary.ctr.toFixed(2)}%` : '—'}
                </p>
              </article>
            </div>
          )}

          {!hasAnyData ? (
            <div className="rounded-xl border border-border bg-card p-6">
              <BarChart3 className="mb-3 size-6 text-muted-foreground" />
              <h2 className="font-semibold">{tx('Chưa có dữ liệu trong kỳ', 'No data in selected period')}</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {tx(
                  'Kết nối Meta Ads trong Cài đặt để đồng bộ dữ liệu chiến dịch trực tiếp.',
                  'Connect Meta Ads in Settings to sync live campaign data.'
                )}
              </p>
              <Button className="mt-4" variant="outline" onClick={() => onNavigate('profile')}>
                {tx('Cài đặt Meta Ads', 'Meta Ads Settings')}
              </Button>
            </div>
          ) : (
            <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <article className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
                <div className="border-b border-border p-5">
                  <h2 className="font-semibold">{tx('Hiệu suất các kênh', 'Channel Performance')}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {hasMetaLive
                      ? tx(`Dữ liệu Meta Ads trực tiếp · ${effectiveCurrency}`, `Live Meta Ads data · ${effectiveCurrency}`)
                      : `${data.rowCount} ${tx('bản ghi', 'records')} · ${effectiveCurrency}`}
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[580px] text-left text-sm">
                    <thead className="bg-muted/40 text-xs text-muted-foreground">
                      <tr>
                        {[
                          tx('Kênh', 'Channel'),
                          tx('Chi tiêu', 'Spend'),
                          tx('Doanh thu', 'Revenue'),
                          tx('Chuyển đổi', 'Conversions'),
                          'ROAS',
                          'CPA',
                        ].map((x) => (
                          <th className="px-4 py-3" key={x}>
                            {x}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {mergedChannels.map((c) => (
                        <tr className="border-t border-border" key={c.channel}>
                          <td className="px-4 py-4 font-medium">{c.channel}</td>
                          <td className="px-4">{money(c.spend, effectiveCurrency)}</td>
                          <td className="px-4">{money(c.revenue, effectiveCurrency)}</td>
                          <td className="px-4">{count(c.conversions)}</td>
                          <td className="px-4 text-info">
                            {c.roas == null ? '—' : `${Number(c.roas).toFixed(2)}×`}
                          </td>
                          <td className="px-4">{money(c.cpa, effectiveCurrency)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
              <article className="min-w-0 space-y-5 rounded-xl border border-border bg-card p-5">
                <h2 className="font-semibold">{tx('Tỷ trọng chi tiêu theo kênh', 'Spend Share by Channel')}</h2>
                {mergedChannels.map((c) => {
                  const totalSpend = hasMetaLive ? metaSummary?.spend || 0 : data?.spend || 0
                  return (
                    <div key={c.channel}>
                      <div className="mb-2 flex flex-wrap justify-between gap-2 text-sm">
                        <span>{c.channel}</span>
                        <span className="text-info">
                          {totalSpend > 0 ? `${((c.spend / totalSpend) * 100).toFixed(1)}%` : '—'}
                        </span>
                      </div>
                      <progress
                        className="h-2 w-full accent-primary"
                        max={Math.max(Number(totalSpend), 1)}
                        value={Number(c.spend)}
                        aria-label={`${tx('Chi tiêu', 'Spend')} ${c.channel}`}
                      />
                    </div>
                  )
                })}
                <p className="text-xs text-muted-foreground">
                  {tx(
                    'Tỷ trọng tính từ dữ liệu Meta Ads trực tiếp.',
                    'Share calculated from live Meta Ads data.'
                  )}
                </p>
              </article>
            </div>
          )}
        </>
      )}
    </section>
  )
}
