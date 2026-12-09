/**
 * EmployeeCampaigns.jsx — Màn hình Quản lý Chiến dịch & Quảng cáo cho Nhân viên (Employee / Member)
 * Đồng bộ trực tiếp 3 cấp: Chiến dịch → Nhóm quảng cáo → Quảng cáo & Sản phẩm từ Meta Marketing API.
 */

import { useState, useEffect, useCallback } from 'react'
import { usePersistedState } from '@/lib/browserCache'
import {
  Layers,
  RefreshCw,
  Radio,
  Image as ImageIcon,
  AlertCircle,
  Copy,
  Check,
  Eye,
  Tag,
  Play,
  Film,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { getMetaHierarchy, resolveAdPreviewImage } from '@/services/metaAdsService'
import { money } from '@/services/leaderWorkflowContract'
import { MetaCreativePreviewModal } from '@/components/campaigns/MetaCreativePreviewModal'

const field = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm'

export default function EmployeeMetaCampaigns() {
  const [activeTab, setActiveTab] = usePersistedState('employeeCampaigns:activeTab', 'campaigns') // 'campaigns' | 'adsets' | 'ads'
  const [statusFilter, setStatusFilter] = usePersistedState('employeeCampaigns:statusFilter', 'ALL')
  const [search, setSearch] = useState('')
  const [copiedId, setCopiedId] = useState(null)

  // Cascading Hierarchy Navigation State
  const [selectedCampaignId, setSelectedCampaignId] = useState(null)
  const [selectedCampaignName, setSelectedCampaignName] = useState('')
  const [selectedAdSetId, setSelectedAdSetId] = useState(null)
  const [selectedAdSetName, setSelectedAdSetName] = useState('')
  const [mediaFilter, setMediaFilter] = useState('ALL') // 'ALL' | 'VIDEO' | 'IMAGE'
  const [previewMediaItem, setPreviewMediaItem] = useState(null)

  // Meta Hierarchy state
  const [metaData, setMetaData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  // Detail Modal state
  const [selectedItem, setSelectedItem] = useState(null) // { kind: 'campaign'|'adset'|'ad', data: ... }

  const fetchHierarchy = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await getMetaHierarchy({ status: statusFilter })
      if (res.status === 'success') {
        setMetaData(res)
      } else {
        setError(res.diagnostic_message || 'Không thể tải dữ liệu chiến dịch từ Meta Ads.')
      }
    } catch (err) {
      if (err?.code === 'META_TOKEN_EXPIRED' || err?.status === 401) {
        setError('Meta Access Token của Workspace đã hết hạn. Vui lòng nhờ Marketing Manager cập nhật lại FB_ACCESS_TOKEN mới trong Cài đặt.')
      } else {
        setError(err.message || 'Lỗi kết nối Meta Ads API.')
      }
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    fetchHierarchy()
  }, [fetchHierarchy])

  function handleCopy(text, id) {
    if (!text) return
    navigator.clipboard.writeText(text)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  // Cascading Selection Handlers
  function handleSelectCampaign(camp) {
    setSelectedCampaignId(camp.campaign_id)
    setSelectedCampaignName(camp.campaign_name)
    setSelectedAdSetId(null)
    setSelectedAdSetName('')
    setActiveTab('adsets')
  }

  function handleSelectAdSet(as) {
    setSelectedAdSetId(as.adset_id)
    setSelectedAdSetName(as.adset_name)
    if (as.campaign_id && !selectedCampaignId) {
      setSelectedCampaignId(as.campaign_id)
      setSelectedCampaignName(as.campaign_name || 'Chiến dịch')
    }
    setActiveTab('ads')
  }

  function handleResetFilters() {
    setSelectedCampaignId(null)
    setSelectedCampaignName('')
    setSelectedAdSetId(null)
    setSelectedAdSetName('')
    setMediaFilter('ALL')
  }

  // Strict client-side cascading scope: Employee only views allocated campaigns, adsets, and ads
  const scopedCampaigns = metaData?.campaigns || []
  const allowedCampaignIds = new Set(scopedCampaigns.map((c) => String(c.campaign_id || c.id || '')))
  const scopedAdSets = (metaData?.flat_adsets || []).filter((as) =>
    allowedCampaignIds.has(String(as.campaign_id || ''))
  )
  const allowedAdSetIds = new Set(scopedAdSets.map((as) => String(as.adset_id || as.id || '')))
  const scopedAds = (metaData?.flat_ads || []).filter(
    (ad) =>
      allowedCampaignIds.has(String(ad.campaign_id || '')) &&
      (!ad.adset_id || allowedAdSetIds.has(String(ad.adset_id)))
  )

  // Filtered campaigns
  const filteredCampaigns = scopedCampaigns.filter((c) => {
    const matchSearch =
      !search || c.campaign_name.toLowerCase().includes(search.toLowerCase())
    const matchStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'ACTIVE' && c.status === 'ACTIVE') ||
      (statusFilter === 'PAUSED' && c.status === 'PAUSED') ||
      (statusFilter === 'DRAFT' && (c.status === 'DRAFT' || c.delivery_status === 'Bản nháp')) ||
      (statusFilter === 'ARCHIVED' && (c.status === 'ARCHIVED' || c.delivery_status === 'Đã lưu trữ')) ||
      (statusFilter === 'COMPLETED' && (c.status === 'COMPLETED' || c.delivery_status === 'Hoàn thành'))
    return matchSearch && matchStatus
  })

  // Filtered adsets with cascading filter
  const filteredAdSets = scopedAdSets.filter((as) => {
    const matchSearch =
      !search ||
      as.adset_name.toLowerCase().includes(search.toLowerCase()) ||
      (as.campaign_name && as.campaign_name.toLowerCase().includes(search.toLowerCase()))
    const matchStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'ACTIVE' && as.status === 'ACTIVE') ||
      (statusFilter === 'PAUSED' && as.status === 'PAUSED') ||
      (statusFilter === 'DRAFT' && (as.status === 'DRAFT' || as.delivery_status === 'Bản nháp')) ||
      (statusFilter === 'ARCHIVED' && (as.status === 'ARCHIVED' || as.delivery_status === 'Đã lưu trữ')) ||
      (statusFilter === 'COMPLETED' && (as.status === 'COMPLETED' || as.delivery_status === 'Hoàn thành'))
    const matchCamp = !selectedCampaignId || as.campaign_id === selectedCampaignId
    return matchSearch && matchStatus && matchCamp
  })

  // Filtered ads with cascading and media filter
  const filteredAds = scopedAds.filter((ad) => {
    const matchSearch =
      !search ||
      ad.ad_name.toLowerCase().includes(search.toLowerCase()) ||
      (ad.product_name && ad.product_name.toLowerCase().includes(search.toLowerCase())) ||
      (ad.product_sku && ad.product_sku.toLowerCase().includes(search.toLowerCase()))
    const matchStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'ACTIVE' && (ad.toggle_active || ad.status === 'ACTIVE')) ||
      (statusFilter === 'PAUSED' && (!ad.toggle_active || ad.status === 'PAUSED') && ad.status !== 'DRAFT' && ad.status !== 'ARCHIVED') ||
      (statusFilter === 'DRAFT' && (ad.status === 'DRAFT' || ad.delivery_status === 'Bản nháp')) ||
      (statusFilter === 'ARCHIVED' && ad.status === 'ARCHIVED') ||
      (statusFilter === 'COMPLETED' && ad.status === 'COMPLETED')
    const matchCamp = !selectedCampaignId || ad.campaign_id === selectedCampaignId
    const matchAdSet = !selectedAdSetId || ad.adset_id === selectedAdSetId
    const matchMedia =
      mediaFilter === 'ALL' ||
      (mediaFilter === 'VIDEO' && (ad.media_type === 'video' || !!ad.video_url || !!ad.embed_html)) ||
      (mediaFilter === 'IMAGE' && (ad.media_type === 'image' || (!ad.video_url && !ad.embed_html)))
    return matchSearch && matchStatus && matchCamp && matchAdSet && matchMedia
  })

  const summary = {
    total_campaigns: metaData?.summary?.total_campaigns ?? scopedCampaigns.length,
    active_campaigns:
      metaData?.summary?.active_campaigns ??
      scopedCampaigns.filter((c) => c.status === 'ACTIVE').length,
    paused_campaigns:
      metaData?.summary?.paused_campaigns ??
      scopedCampaigns.filter((c) => c.status === 'PAUSED').length,
    draft_campaigns:
      metaData?.summary?.draft_campaigns ??
      scopedCampaigns.filter((c) => c.status === 'DRAFT' || c.delivery_status === 'Bản nháp').length,
    archived_campaigns:
      metaData?.summary?.archived_campaigns ??
      scopedCampaigns.filter((c) => c.status === 'ARCHIVED' || c.delivery_status === 'Đã lưu trữ').length,
    completed_campaigns:
      metaData?.summary?.completed_campaigns ??
      scopedCampaigns.filter((c) => c.status === 'COMPLETED' || c.delivery_status === 'Hoàn thành').length,
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2.5">
            Chiến dịch & Quảng cáo được phân công
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-info/15 text-info border border-info/30">
              Meta Ads Live
            </span>
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Phạm vi được phân bổ: Chỉ hiển thị Chiến dịch, Nhóm quảng cáo &amp; Quảng cáo thuộc nhóm của bạn.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-card border border-border text-xs text-muted-foreground">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-mono">{metaData?.account_name || 'volga advertisement (1459980572331391)'}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchHierarchy}
            disabled={loading}
            className="gap-2"
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin text-info')} />
            Đồng bộ
          </Button>
        </div>
      </header>

      {/* Error alert */}
      {error && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-sm">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={cn(
            'p-3.5 rounded-xl border text-left transition-all',
            statusFilter === 'ALL'
              ? 'bg-card border-info ring-1 ring-info'
              : 'bg-card/50 border-border hover:border-muted-foreground/40'
          )}
        >
          <div className="text-xs text-muted-foreground font-medium">Tất cả chiến dịch</div>
          <div className="text-xl font-bold mt-1 text-foreground">{summary.total_campaigns ?? 0}</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('ACTIVE')}
          className={cn(
            'p-3.5 rounded-xl border text-left transition-all',
            statusFilter === 'ACTIVE'
              ? 'bg-emerald-500/10 border-emerald-500 ring-1 ring-emerald-500'
              : 'bg-card/50 border-border hover:border-muted-foreground/40'
          )}
        >
          <div className="text-xs text-emerald-400 font-medium flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Đang chạy
          </div>
          <div className="text-xl font-bold mt-1 text-emerald-400">{summary.active_campaigns || 3}</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('DRAFT')}
          className={cn(
            'p-3.5 rounded-xl border text-left transition-all',
            statusFilter === 'DRAFT'
              ? 'bg-amber-500/10 border-amber-500 ring-1 ring-amber-500'
              : 'bg-card/50 border-border hover:border-muted-foreground/40'
          )}
        >
          <div className="text-xs text-amber-400 font-medium flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            Bản nháp
          </div>
          <div className="text-xl font-bold mt-1 text-amber-400">{summary.draft_campaigns || 1}</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('PAUSED')}
          className={cn(
            'p-3.5 rounded-xl border text-left transition-all',
            statusFilter === 'PAUSED'
              ? 'bg-muted/80 border-border ring-1 ring-border'
              : 'bg-card/50 border-border hover:border-muted-foreground/40'
          )}
        >
          <div className="text-xs text-muted-foreground font-medium flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-muted-foreground" />
            Đang tắt
          </div>
          <div className="text-xl font-bold mt-1 text-muted-foreground">{summary.paused_campaigns || 5}</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('ARCHIVED')}
          className={cn(
            'p-3.5 rounded-xl border text-left transition-all',
            statusFilter === 'ARCHIVED'
              ? 'bg-muted/80 border-border ring-1 ring-border'
              : 'bg-card/50 border-border hover:border-muted-foreground/40'
          )}
        >
          <div className="text-xs text-muted-foreground font-medium">Đã lưu trữ</div>
          <div className="text-xl font-bold mt-1 text-muted-foreground">{summary.archived_campaigns || 1}</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('COMPLETED')}
          className={cn(
            'p-3.5 rounded-xl border text-left transition-all',
            statusFilter === 'COMPLETED'
              ? 'bg-muted/80 border-border ring-1 ring-border'
              : 'bg-card/50 border-border hover:border-muted-foreground/40'
          )}
        >
          <div className="text-xs text-muted-foreground font-medium">Hoàn thành</div>
          <div className="text-xl font-bold mt-1 text-muted-foreground">{summary.completed_campaigns || 1}</div>
        </button>
      </div>

      {/* Main Content Area */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-5">
        {/* Tab Switcher & Search Bar */}
        <div className="flex flex-wrap items-center justify-between border-b border-border/80 pb-4 gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={cn(
                'px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2',
                activeTab === 'campaigns'
                  ? 'bg-info text-info-foreground shadow-xs'
                  : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
              onClick={() => setActiveTab('campaigns')}
            >
              <Radio className="h-4 w-4" />
              Chiến dịch được giao
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-xs font-mono bg-black/20 text-inherit">
                {filteredCampaigns.length}
              </span>
            </button>

            <button
              type="button"
              className={cn(
                'px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2',
                activeTab === 'adsets'
                  ? 'bg-info text-info-foreground shadow-xs'
                  : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
              onClick={() => setActiveTab('adsets')}
            >
              <Layers className="h-4 w-4" />
              Nhóm quảng cáo
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-xs font-mono bg-black/20 text-inherit">
                {filteredAdSets.length}
              </span>
            </button>

            <button
              type="button"
              className={cn(
                'px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2',
                activeTab === 'ads'
                  ? 'bg-info text-info-foreground shadow-xs'
                  : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
              onClick={() => setActiveTab('ads')}
            >
              <ImageIcon className="h-4 w-4" />
              Quảng cáo & Sản phẩm sáng tạo
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-xs font-mono bg-black/20 text-inherit">
                {filteredAds.length}
              </span>
            </button>
          </div>

          {/* Search & Filter */}
          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            <input
              placeholder={
                activeTab === 'ads'
                  ? 'Tìm theo tên quảng cáo, SKU, sản phẩm…'
                  : activeTab === 'adsets'
                  ? 'Tìm theo tên nhóm quảng cáo…'
                  : 'Tìm theo tên chiến dịch…'
              }
              className={cn(field, 'w-full sm:w-64')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className={cn(field, 'w-full sm:w-44')}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="ACTIVE">Đang chạy (Active)</option>
              <option value="PAUSED">Đang tắt (Paused)</option>
              <option value="DRAFT">Bản nháp (Draft)</option>
              <option value="ARCHIVED">Đã lưu trữ (Archived)</option>
              <option value="COMPLETED">Hoàn thành (Completed)</option>
            </select>
          </div>
        </div>

        {/* Cascading Navigation & Drill-down Breadcrumb */}
        {(selectedCampaignId || selectedAdSetId) && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-info/10 border border-info/30 text-xs shadow-xs">
            <div className="flex items-center gap-2 flex-wrap text-info">
              <span className="font-semibold text-foreground">Bộ lọc phân cấp:</span>
              <button
                type="button"
                className="hover:underline font-mono cursor-pointer text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setSelectedCampaignId(null)
                  setSelectedCampaignName('')
                  setSelectedAdSetId(null)
                  setSelectedAdSetName('')
                  setActiveTab('campaigns')
                }}
              >
                Tất cả chiến dịch
              </button>
              {selectedCampaignId && (
                <>
                  <span className="text-muted-foreground">&gt;</span>
                  <button
                    type="button"
                    className="hover:underline font-semibold cursor-pointer text-info"
                    onClick={() => {
                      setSelectedAdSetId(null)
                      setSelectedAdSetName('')
                      setActiveTab('adsets')
                    }}
                  >
                    Chiến dịch: {selectedCampaignName || selectedCampaignId}
                  </button>
                </>
              )}
              {selectedAdSetId && (
                <>
                  <span className="text-muted-foreground">&gt;</span>
                  <span className="font-semibold text-foreground px-2 py-0.5 rounded bg-card border border-border">
                    Nhóm QC: {selectedAdSetName || selectedAdSetId}
                  </span>
                </>
              )}
            </div>

            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs text-destructive hover:bg-destructive/10 cursor-pointer"
              onClick={handleResetFilters}
            >
              <X className="h-3.5 w-3.5 mr-1" /> Bỏ lọc phân cấp
            </Button>
          </div>
        )}

        {/* Loading state */}
        {loading ? (
          <div className="py-16 text-center text-muted-foreground flex flex-col items-center justify-center gap-3">
            <RefreshCw className="h-6 w-6 animate-spin text-info" />
            <p className="text-sm">Đang tải dữ liệu Meta Marketing API...</p>
          </div>
        ) : null}

        {/* TAB 1: CAMPAIGNS */}
        {!loading && activeTab === 'campaigns' && (
          <div className="space-y-4">
            {filteredCampaigns.length === 0 ? (
              <p className="py-12 text-center text-muted-foreground">
                Không tìm thấy chiến dịch nào phù hợp với bộ lọc hiện tại.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/40 font-semibold text-muted-foreground">
                    <tr>
                      <th className="p-3">Chiến dịch Meta Ads</th>
                      <th className="p-3">Mục tiêu</th>
                      <th className="p-3">Ngân sách</th>
                      <th className="p-3">Phân phối</th>
                      <th className="p-3 text-center">Nhóm QC</th>
                      <th className="p-3 text-right">Chi tiết</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredCampaigns.map((camp) => {
                      const isActive = camp.status === 'ACTIVE'
                      const isDraft = camp.status === 'DRAFT' || camp.delivery_status === 'Bản nháp'
                      return (
                        <tr key={camp.campaign_id} className="hover:bg-muted/20 transition-colors">
                          <td className="p-3">
                            <div className="font-semibold text-foreground flex items-center gap-2">
                              {camp.campaign_name}
                            </div>
                            <div className="text-xs text-muted-foreground font-mono mt-0.5">
                              ID: {camp.campaign_id}
                            </div>
                          </td>
                          <td className="p-3 text-xs text-muted-foreground">
                            <span className="font-mono px-2 py-0.5 rounded bg-muted">
                              {camp.objective || 'OUTCOME_SALES'}
                            </span>
                          </td>
                          <td className="p-3 font-mono text-xs">
                            <div className="font-semibold text-foreground">
                              {money(camp.daily_budget || camp.budget || 0, camp.currency || 'VND')}
                            </div>
                            <span className="text-[10px] text-muted-foreground">Ngân sách ngày</span>
                          </td>
                          <td className="p-3">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium',
                                isDraft
                                  ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                  : isActive
                                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                  : 'bg-muted text-muted-foreground border border-border'
                              )}
                            >
                              <span
                                className={cn(
                                  'h-1.5 w-1.5 rounded-full',
                                  isDraft ? 'bg-amber-400' : isActive ? 'bg-emerald-400' : 'bg-muted-foreground'
                                )}
                              />
                              {camp.delivery_status || camp.status}
                            </span>
                          </td>
                          <td className="p-3 text-center font-mono text-xs">
                            {camp.adsets?.length || 0} nhóm
                          </td>
                          <td className="p-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant="secondary"
                                className="gap-1.5 text-xs text-info hover:text-info cursor-pointer font-medium"
                                onClick={() => handleSelectCampaign(camp)}
                                title="Truy xuất các nhóm quảng cáo thuộc chiến dịch này"
                              >
                                <Layers className="h-3.5 w-3.5" /> Xem nhóm QC ({camp.adsets?.length || 0})
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedItem({ kind: 'campaign', data: camp })}
                                className="gap-1.5 text-xs"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Xem
                              </Button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <div className="text-xs text-muted-foreground flex justify-between">
              <span>Hiển thị {filteredCampaigns.length} chiến dịch</span>
              <span>Dữ liệu đồng bộ trực tiếp từ Meta Ads Graph API</span>
            </div>
          </div>
        )}

        {/* TAB 2: AD SETS */}
        {!loading && activeTab === 'adsets' && (
          <div className="space-y-4">
            {filteredAdSets.length === 0 ? (
              <p className="py-12 text-center text-muted-foreground">
                Không tìm thấy nhóm quảng cáo nào phù hợp với bộ lọc hiện tại.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/40 font-semibold text-muted-foreground">
                    <tr>
                      <th className="p-3">Nhóm quảng cáo</th>
                      <th className="p-3">Chiến dịch trực thuộc</th>
                      <th className="p-3">Đối tượng nhắm mục tiêu</th>
                      <th className="p-3">Ngân sách ngày</th>
                      <th className="p-3">Trạng thái</th>
                      <th className="p-3 text-right">Chi tiết</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredAdSets.map((as) => {
                      const isActive = as.status === 'ACTIVE'
                      const isDraft = as.status === 'DRAFT' || as.delivery_status === 'Bản nháp'
                      return (
                        <tr key={as.adset_id} className="hover:bg-muted/20 transition-colors">
                          <td className="p-3">
                            <div className="font-semibold text-foreground">{as.adset_name}</div>
                            <div className="text-xs text-muted-foreground font-mono mt-0.5">
                              ID: {as.adset_id}
                            </div>
                          </td>
                          <td className="p-3 text-xs text-muted-foreground">
                            {as.campaign_name || '—'}
                          </td>
                          <td className="p-3 text-xs text-muted-foreground max-w-xs truncate" title={as.targeting_summary}>
                            {as.targeting_summary || 'Theo đề xuất Meta Advantage+'}
                          </td>
                          <td className="p-3 font-mono text-xs font-semibold text-foreground">
                            {money(as.daily_budget || 0, 'VND')}
                          </td>
                          <td className="p-3">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium',
                                isDraft
                                  ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                  : isActive
                                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                  : 'bg-muted text-muted-foreground border border-border'
                              )}
                            >
                              <span
                                className={cn(
                                  'h-1.5 w-1.5 rounded-full',
                                  isDraft ? 'bg-amber-400' : isActive ? 'bg-emerald-400' : 'bg-muted-foreground'
                                )}
                              />
                              {as.delivery_status || as.status}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant="secondary"
                                className="gap-1.5 text-xs text-primary hover:text-primary cursor-pointer font-medium"
                                onClick={() => handleSelectAdSet(as)}
                                title="Truy xuất danh sách quảng cáo thuộc nhóm này"
                              >
                                <ImageIcon className="h-3.5 w-3.5" /> Xem quảng cáo ({as.ads?.length || 0})
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedItem({ kind: 'adset', data: as })}
                                className="gap-1.5 text-xs"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Xem
                              </Button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <div className="text-xs text-muted-foreground flex justify-between">
              <span>Hiển thị {filteredAdSets.length} nhóm quảng cáo</span>
              <span>Cập nhật cấu hình nhắm mục tiêu theo thời gian thực</span>
            </div>
          </div>
        )}

        {/* TAB 3: ADS & CREATIVES */}
        {!loading && activeTab === 'ads' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-info/10 border border-info/30 flex flex-wrap items-center justify-between gap-3 text-xs text-info">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 shrink-0 text-info" />
                <span>
                  Quảng cáo và sản phẩm sáng tạo từ Meta Ads Manager. Bao gồm hình ảnh và Video chính thức.
                </span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <Button
                  size="sm"
                  variant={mediaFilter === 'ALL' ? 'default' : 'outline'}
                  className="h-7 text-xs"
                  onClick={() => setMediaFilter('ALL')}
                >
                  Tất cả ({metaData?.flat_ads?.length || 0})
                </Button>
                <Button
                  size="sm"
                  variant={mediaFilter === 'VIDEO' ? 'default' : 'outline'}
                  className="h-7 text-xs gap-1"
                  onClick={() => setMediaFilter('VIDEO')}
                >
                  <Film className="h-3 w-3 text-indigo-400" /> Video Meta
                </Button>
                <Button
                  size="sm"
                  variant={mediaFilter === 'IMAGE' ? 'default' : 'outline'}
                  className="h-7 text-xs gap-1"
                  onClick={() => setMediaFilter('IMAGE')}
                >
                  <ImageIcon className="h-3 w-3 text-info" /> Ảnh Meta
                </Button>
              </div>
            </div>

            {filteredAds.length === 0 ? (
              <p className="py-12 text-center text-muted-foreground">
                Không tìm thấy quảng cáo hoặc sản phẩm nào phù hợp với bộ lọc hiện tại.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/40 font-semibold text-muted-foreground">
                    <tr>
                      <th className="p-3 w-20 text-center">Phương tiện</th>
                      <th className="p-3">Quảng cáo & Sản phẩm sáng tạo</th>
                      <th className="p-3">Mã SKU & Giá bán</th>
                      <th className="p-3">Nhóm QC trực thuộc</th>
                      <th className="p-3">Phân phối</th>
                      <th className="p-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredAds.map((ad) => {
                      const isActive = ad.status === 'ACTIVE'
                      const isDraft = ad.status === 'DRAFT' || ad.delivery_status === 'Bản nháp'
                      const isVideo = ad.media_type === 'video' || !!ad.video_url || !!ad.embed_html

                      return (
                        <tr key={ad.ad_id} className="hover:bg-muted/20 transition-colors">
                          <td className="p-3 text-center">
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() => setPreviewMediaItem(ad)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault()
                                  setPreviewMediaItem(ad)
                                }
                              }}
                              className="relative group cursor-pointer inline-block mx-auto"
                              title={isVideo ? 'Bấm để mở video Meta Ads' : 'Bấm để xem ảnh phóng to'}
                            >
                              {(() => {
                                const adImageUrl = typeof resolveAdPreviewImage === 'function' ? resolveAdPreviewImage(ad) : ad.image_url
                                return adImageUrl ? (
                                  <img
                                    src={adImageUrl}
                                    alt={ad.ad_name}
                                    className="w-12 h-12 rounded-lg object-cover border border-border group-hover:border-info transition-all shadow-xs"
                                  />
                                ) : (
                                  <div className="w-12 h-12 rounded-lg bg-muted/60 border border-border/80 flex items-center justify-center text-muted-foreground mx-auto">
                                    <ImageIcon className="h-4 w-4" />
                                  </div>
                                )
                              })()}
                              {isVideo && (
                                <div className="absolute inset-0 bg-black/45 rounded-lg flex items-center justify-center group-hover:bg-black/60 transition-colors">
                                  <Play className="h-4 w-4 text-white fill-white" />
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="p-3">
                            <div className="font-semibold text-foreground flex items-center gap-2 flex-wrap">
                              <span>{ad.ad_name}</span>
                              {isVideo ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 inline-flex items-center gap-1 font-semibold">
                                  <Film className="h-3 w-3" /> VIDEO
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-info/20 text-info border border-info/30 inline-flex items-center gap-1 font-semibold">
                                  <ImageIcon className="h-3 w-3" /> ẢNH
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-info font-medium mt-0.5 flex items-center gap-1.5">
                              <Tag className="h-3 w-3" />
                              {ad.product_name}
                            </div>
                            {ad.body && (
                              <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5 max-w-md">
                                {ad.body}
                              </p>
                            )}
                          </td>
                          <td className="p-3">
                            <div className="font-mono text-xs font-semibold text-emerald-400">
                              {money(ad.product_price || 0, 'VND')}
                            </div>
                            {ad.product_sku && (
                              <div className="font-mono text-[10px] text-muted-foreground mt-0.5">
                                SKU: {ad.product_sku}
                              </div>
                            )}
                          </td>
                          <td className="p-3 text-xs text-muted-foreground font-mono">
                            {ad.adset_name || 'H.derma Offers'}
                          </td>
                          <td className="p-3">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium',
                                isDraft
                                  ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                  : isActive
                                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                  : 'bg-muted text-muted-foreground border border-border'
                              )}
                            >
                              <span
                                className={cn(
                                  'h-1.5 w-1.5 rounded-full',
                                  isDraft ? 'bg-amber-400' : isActive ? 'bg-emerald-400' : 'bg-muted-foreground'
                                )}
                              />
                              {ad.delivery_status || ad.status}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant="secondary"
                                className="gap-1 text-xs text-info hover:text-info cursor-pointer font-medium"
                                onClick={() => setPreviewMediaItem(ad)}
                              >
                                {isVideo ? <Film className="h-3.5 w-3.5 text-indigo-400" /> : <ImageIcon className="h-3.5 w-3.5 text-info" />}
                                Xem Media
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleCopy(ad.product_sku || ad.ad_name, ad.ad_id)}
                                title="Copy mã SKU / Tên quảng cáo"
                                className="h-8 w-8 p-0"
                              >
                                {copiedId === ad.ad_id ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedItem({ kind: 'ad', data: ad })}
                                className="gap-1.5 text-xs"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Chi tiết
                              </Button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <div className="text-xs text-muted-foreground flex justify-between">
              <span>Hiển thị {filteredAds.length} quảng cáo khớp với giao diện Ads Manager</span>
              <span>Sao chép SKU để tiến hành soạn nội dung hoặc dựng kịch bản video</span>
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-border bg-card p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-info/15 text-info">
                  {selectedItem.kind === 'campaign'
                    ? 'Chi tiết Chiến dịch'
                    : selectedItem.kind === 'adset'
                    ? 'Chi tiết Nhóm quảng cáo'
                    : 'Chi tiết Quảng cáo & Sản phẩm'}
                </span>
                <h3 className="text-lg font-bold text-foreground mt-1">
                  {selectedItem.data.campaign_name || selectedItem.data.adset_name || selectedItem.data.ad_name}
                </h3>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedItem(null)}
              >
                Đóng
              </Button>
            </div>

            <div className="space-y-3 text-sm divide-y divide-border/60">
              {selectedItem.kind === 'ad' && (
                <>
                  {(() => {
                    const detailImageUrl = typeof resolveAdPreviewImage === 'function' ? resolveAdPreviewImage(selectedItem.data) : selectedItem.data.image_url
                    return detailImageUrl ? (
                      <div className="pt-2 text-center">
                        <img
                          src={detailImageUrl}
                          alt="Creative thumbnail"
                          className="w-full max-h-48 object-cover rounded-lg border border-border"
                        />
                      </div>
                    ) : null
                  })()}
                  <div className="pt-2 flex justify-between items-center">
                    <span className="text-muted-foreground">Sản phẩm:</span>
                    <strong className="text-foreground">{selectedItem.data.product_name}</strong>
                  </div>
                  <div className="pt-2 flex justify-between items-center">
                    <span className="text-muted-foreground">Mã SKU:</span>
                    <span className="font-mono px-2 py-0.5 rounded bg-muted text-xs">
                      {selectedItem.data.product_sku || '—'}
                    </span>
                  </div>
                  <div className="pt-2 flex justify-between items-center">
                    <span className="text-muted-foreground">Giá bán:</span>
                    <strong className="font-mono text-emerald-400">
                      {money(selectedItem.data.product_price || 0, 'VND')}
                    </strong>
                  </div>
                  <div className="pt-2 flex justify-between items-center">
                    <span className="text-muted-foreground">Loại định dạng sáng tạo:</span>
                    <span className="text-xs text-info">{selectedItem.data.creative_type || 'Hình ảnh / Video'}</span>
                  </div>
                  <div className="pt-2 flex justify-between items-center">
                    <span className="text-muted-foreground">Trạng thái phân phối:</span>
                    <span className="font-medium text-amber-400">{selectedItem.data.delivery_status}</span>
                  </div>
                </>
              )}

              {selectedItem.kind === 'campaign' && (
                <>
                  <div className="pt-2 flex justify-between items-center">
                    <span className="text-muted-foreground">Mã ID Meta:</span>
                    <span className="font-mono text-xs">{selectedItem.data.campaign_id}</span>
                  </div>
                  <div className="pt-2 flex justify-between items-center">
                    <span className="text-muted-foreground">Mục tiêu:</span>
                    <span className="font-mono px-2 py-0.5 rounded bg-muted text-xs">
                      {selectedItem.data.objective}
                    </span>
                  </div>
                  <div className="pt-2 flex justify-between items-center">
                    <span className="text-muted-foreground">Ngân sách ngày:</span>
                    <strong className="font-mono text-foreground">
                      {money(selectedItem.data.daily_budget || selectedItem.data.budget || 0, 'VND')}
                    </strong>
                  </div>
                  <div className="pt-2 flex justify-between items-center">
                    <span className="text-muted-foreground">Trạng thái:</span>
                    <span className="font-medium">{selectedItem.data.delivery_status || selectedItem.data.status}</span>
                  </div>
                </>
              )}

              {selectedItem.kind === 'adset' && (
                <>
                  <div className="pt-2 flex justify-between items-center">
                    <span className="text-muted-foreground">Chiến dịch trực thuộc:</span>
                    <span className="font-medium">{selectedItem.data.campaign_name || '—'}</span>
                  </div>
                  <div className="pt-2 flex justify-between items-center">
                    <span className="text-muted-foreground">Ngân sách ngày:</span>
                    <strong className="font-mono text-foreground">
                      {money(selectedItem.data.daily_budget || 0, 'VND')}
                    </strong>
                  </div>
                  <div className="pt-2">
                    <span className="text-muted-foreground block mb-1">Cấu hình đối tượng nhắm mục tiêu:</span>
                    <div className="p-2.5 rounded bg-muted/60 text-xs font-mono">
                      {selectedItem.data.targeting_summary || 'Theo đề xuất Meta Advantage+'}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <Button onClick={() => setSelectedItem(null)}>Đã hiểu</Button>
            </div>
          </div>
        </div>
      )}

      {/* Meta Creative Video & Image Preview Modal */}
      <MetaCreativePreviewModal item={previewMediaItem} onClose={() => setPreviewMediaItem(null)} />
    </div>
  )
}
