import React, { useState, useEffect, useCallback } from 'react'
import {
  X,
  RefreshCw,
  FolderKanban,
  Target,
  Megaphone,
  ShoppingBag,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  Layers,
  Sparkles,
  Plus,
  Pencil,
  Trash2,
  Power,
  Play,
  Film,
  Image as ImageIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/useLanguage'
import { cn } from '@/lib/utils'
import { MetaCreativePreviewModal } from './MetaCreativePreviewModal'
import {
  getMetaHierarchy,
  resolveAdPreviewImage,
  createMetaCampaign,
  updateMetaCampaign,
  deleteMetaCampaign,
  createMetaAdSet,
  updateMetaAdSet,
  deleteMetaAdSet,
  createMetaAd,
  updateMetaAd,
  deleteMetaAd,
} from '@/services/metaAdsService'

function formatMoney(amount, locale = 'vi-VN') {
  if (amount == null) return '0 ₫'
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatNumber(num, locale = 'vi-VN') {
  if (num == null) return '0'
  return new Intl.NumberFormat(locale).format(num)
}

export function MetaAdsHierarchyModal({ isOpen, onClose, canManageCampaignsAndBudget = true }) {
  const { tx } = useLanguage()
  const statusFilters = [
    { key: 'ALL', label: tx('Tất cả', 'All') },
    { key: 'ACTIVE', label: tx('Đang chạy (Active)', 'Running (Active)') },
    { key: 'PAUSED', label: tx('Tạm dừng (Paused)', 'Paused') },
    { key: 'DRAFT', label: tx('Bản nháp / Lưu trữ', 'Draft / Archived') },
  ]
  const [loading, setLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [error, setError] = useState(null)
  const [notification, setNotification] = useState(null)
  const [data, setData] = useState(null)
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [expandedCampaigns, setExpandedCampaigns] = useState({})
  const [expandedAdsets, setExpandedAdsets] = useState({})

  // Form states
  const [campaignModal, setCampaignModal] = useState({ open: false, mode: 'create', data: null })
  const [adsetModal, setAdsetModal] = useState({ open: false, mode: 'create', parentCampId: null, data: null })
  const [adModal, setAdModal] = useState({ open: false, mode: 'create', parentAdsetId: null, data: null })
  const [deleteConfirm, setDeleteConfirm] = useState({ open: false, type: '', id: '', name: '' })
  const [previewMediaItem, setPreviewMediaItem] = useState(null)

  const showToast = (message, isError = false) => {
    setNotification({ message, isError })
    setTimeout(() => setNotification(null), 4500)
  }

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await getMetaHierarchy({ status: statusFilter })
      setData(res)
      // Tự động mở rộng chiến dịch đầu tiên nếu chưa mở
      if (res?.campaigns?.length) {
        setExpandedCampaigns((prev) => ({
          ...prev,
          [res.campaigns[0].campaign_id]: true,
        }))
        if (res.campaigns[0].adsets?.length) {
          setExpandedAdsets((prev) => ({
            ...prev,
            [res.campaigns[0].adsets[0].adset_id]: true,
          }))
        }
      }
    } catch (err) {
      setData(null)
      setError(err.message || 'Không thể tải dữ liệu Meta Ads.')
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    if (isOpen) {
      fetchData()
    }
  }, [isOpen, fetchData])

  if (!isOpen) return null

  const toggleCampaign = (id) => {
    setExpandedCampaigns((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const toggleAdset = (id) => {
    setExpandedAdsets((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const toggleAll = (expand) => {
    if (!data?.campaigns) return
    const campMap = {}
    const adsetMap = {}
    data.campaigns.forEach((c) => {
      campMap[c.campaign_id] = expand
      c.adsets?.forEach((a) => {
        adsetMap[a.adset_id] = expand
      })
    })
    setExpandedCampaigns(campMap)
    setExpandedAdsets(adsetMap)
  }

  // ─── Actions: Toggle Status (Active <-> Paused) ────────────────────
  const handleToggleCampaignStatus = async (e, camp) => {
    e.stopPropagation()
    const nextStatus = camp.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE'
    setActionLoading(true)
    try {
      const res = await updateMetaCampaign(camp.campaign_id, { status: nextStatus })
      showToast(`Chiến dịch đã chuyển sang: ${nextStatus}. ${res.message || ''}`)
      fetchData()
    } catch (err) {
      showToast(err.message || 'Lỗi cập nhật trạng thái chiến dịch.', true)
    } finally {
      setActionLoading(false)
    }
  }

  const handleToggleAdsetStatus = async (e, adset) => {
    e.stopPropagation()
    const nextStatus = adset.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE'
    setActionLoading(true)
    try {
      const res = await updateMetaAdSet(adset.adset_id, { status: nextStatus })
      showToast(`Nhóm quảng cáo đã chuyển sang: ${nextStatus}. ${res.message || ''}`)
      fetchData()
    } catch (err) {
      showToast(err.message || 'Lỗi cập nhật trạng thái nhóm QC.', true)
    } finally {
      setActionLoading(false)
    }
  }

  const handleToggleAdStatus = async (e, ad) => {
    e.stopPropagation()
    const nextStatus = ad.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE'
    setActionLoading(true)
    try {
      const res = await updateMetaAd(ad.ad_id, { status: nextStatus })
      showToast(`Quảng cáo đã chuyển sang: ${nextStatus}. ${res.message || ''}`)
      fetchData()
    } catch (err) {
      showToast(err.message || 'Lỗi cập nhật trạng thái quảng cáo.', true)
    } finally {
      setActionLoading(false)
    }
  }

  // ─── Actions: Confirm Delete ──────────────────────────────────────
  const handleExecuteDelete = async () => {
    const { type, id } = deleteConfirm
    setActionLoading(true)
    try {
      if (type === 'campaign') {
        const res = await deleteMetaCampaign(id)
        showToast(res.message || 'Đã xóa chiến dịch thành công.')
      } else if (type === 'adset') {
        const res = await deleteMetaAdSet(id)
        showToast(res.message || 'Đã xóa nhóm quảng cáo thành công.')
      } else if (type === 'ad') {
        const res = await deleteMetaAd(id)
        showToast(res.message || 'Đã xóa quảng cáo thành công.')
      }
      setDeleteConfirm({ open: false, type: '', id: '', name: '' })
      fetchData()
    } catch (err) {
      showToast(err.message || 'Lỗi khi xóa mục đã chọn.', true)
    } finally {
      setActionLoading(false)
    }
  }

  // ─── Actions: Save Campaign Form ──────────────────────────────────
  const handleSaveCampaign = async (e) => {
    e.preventDefault()
    const form = e.target
    const name = form.name.value.trim()
    const objective = form.objective.value
    const status = form.status.value

    setActionLoading(true)
    try {
      if (campaignModal.mode === 'create') {
        const res = await createMetaCampaign({ name, objective, status })
        showToast(res.message || 'Đã tạo chiến dịch mới thành công.')
      } else {
        const res = await updateMetaCampaign(campaignModal.data.campaign_id, { name, objective, status })
        showToast(res.message || 'Đã cập nhật chiến dịch thành công.')
      }
      setCampaignModal({ open: false, mode: 'create', data: null })
      fetchData()
    } catch (err) {
      showToast(err.message || 'Lỗi lưu chiến dịch.', true)
    } finally {
      setActionLoading(false)
    }
  }

  // ─── Actions: Save AdSet Form ─────────────────────────────────────
  const handleSaveAdset = async (e) => {
    e.preventDefault()
    const form = e.target
    const name = form.name.value.trim()
    const targeting = form.targeting.value.trim()
    const status = form.status.value
    const endTimeRaw = form.end_time?.value?.trim() || ''
    const endTime = endTimeRaw ? new Date(endTimeRaw).toISOString() : undefined

    setActionLoading(true)
    try {
      if (adsetModal.mode === 'create') {
        const res = await createMetaAdSet({
          campaign_id: adsetModal.parentCampId,
          name,
          targeting,
          status,
          ...(endTime ? { end_time: endTime } : {}),
        })
        showToast(res.message || 'Đã tạo nhóm quảng cáo thành công.')
      } else {
        const res = await updateMetaAdSet(adsetModal.data.adset_id, {
          name,
          targeting,
          status,
          ...(endTime ? { end_time: endTime } : {}),
        })
        showToast(res.message || 'Đã cập nhật nhóm quảng cáo thành công.')
      }
      setAdsetModal({ open: false, mode: 'create', parentCampId: null, data: null })
      fetchData()
    } catch (err) {
      showToast(err.message || 'Lỗi lưu nhóm quảng cáo.', true)
    } finally {
      setActionLoading(false)
    }
  }

  // ─── Actions: Save Ad Form ────────────────────────────────────────
  const handleSaveAd = async (e) => {
    e.preventDefault()
    const form = e.target
    const name = form.name.value.trim()
    const product_name = form.product_name.value.trim()
    const sku = form.sku.value.trim()
    const price = Number(form.price.value)
    const creative_type = form.creative_type.value.trim()
    const status = form.status.value

    setActionLoading(true)
    try {
      if (adModal.mode === 'create') {
        const res = await createMetaAd({
          adset_id: adModal.parentAdsetId,
          name,
          product_name,
          sku,
          price,
          creative_type,
          status,
        })
        showToast(res.message || 'Đã tạo quảng cáo & sản phẩm thành công.')
      } else {
        const res = await updateMetaAd(adModal.data.ad_id, {
          name,
          product_name,
          sku,
          price,
          creative_type,
          status,
        })
        showToast(res.message || 'Đã cập nhật quảng cáo thành công.')
      }
      setAdModal({ open: false, mode: 'create', parentAdsetId: null, data: null })
      fetchData()
    } catch (err) {
      showToast(err.message || 'Lỗi lưu quảng cáo.', true)
    } finally {
      setActionLoading(false)
    }
  }

  const summary = data?.summary || {}

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6 animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-6xl max-h-[92vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 border-b border-border bg-card/90">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-info/15 text-info border border-info/30">
              <Layers className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-bold tracking-tight text-foreground">
                  Quản lý Chiến dịch Meta Ads (Đồng bộ 2 chiều)
                </h2>
                {data?.is_live ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-success/15 text-success border border-success/30">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Live Meta API
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-warning/15 text-warning border border-warning/30">
                    <AlertTriangle className="h-3.5 w-3.5" /> Chưa xác minh kết nối
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                CRUD phân cấp: Chiến dịch → Nhóm quảng cáo → Quảng cáo & Sản phẩm · Tài khoản:{' '}
                <span className="font-mono text-foreground font-medium">
                  {data?.account_id || 'Chưa kết nối doanh nghiệp'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {canManageCampaignsAndBudget && (
              <Button
                size="sm"
                className="gap-1.5 text-xs bg-primary text-primary-foreground font-semibold"
                onClick={() => setCampaignModal({ open: true, mode: 'create', data: null })}
                disabled={!data?.is_live || data?.writes_enabled === false || loading || actionLoading}
              >
                <Plus className="h-4 w-4" /> Tạo Chiến dịch mới
              </Button>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={fetchData}
              disabled={loading || actionLoading}
              className="text-xs"
              title="Đồng bộ lại từ Meta API"
            >
              <RefreshCw className={cn('h-3.5 w-3.5 mr-1.5', (loading || actionLoading) && 'animate-spin')} />
              Làm mới
            </Button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors ml-1"
              aria-label="Đóng cửa sổ"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Status Filters Bar & Diagnostic Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-border/80 bg-muted/30 text-xs">
          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-muted-foreground font-medium mr-1">Bộ lọc trạng thái:</span>
            {statusFilters.map((tab) => {
              const active = statusFilter === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={cn(
                    'px-3 py-1 rounded-lg font-medium transition-colors',
                    active
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'bg-background/80 hover:bg-muted text-muted-foreground hover:text-foreground border border-border/60'
                  )}
                >
                  {tab.label}
                  {data?.is_live && tab.key === 'ALL' && ` (${summary.total_campaigns || 0})`}
                  {data?.is_live && tab.key === 'ACTIVE' && ` (${summary.active_campaigns || 0})`}
                  {data?.is_live && tab.key === 'PAUSED' && ` (${summary.paused_campaigns || 0})`}
                  {data?.is_live && tab.key === 'DRAFT' && ` (${summary.draft_campaigns || 0})`}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => toggleAll(true)}
              className="hidden sm:inline-flex text-xs h-7 px-2.5"
            >
              Mở rộng hết
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => toggleAll(false)}
              className="hidden sm:inline-flex text-xs h-7 px-2.5"
            >
              Thu gọn
            </Button>
          </div>
        </div>

        {/* Toast / Notification Banner */}
        {notification && (
          <div
            className={cn(
              'px-5 py-2.5 border-b text-xs flex items-center justify-between transition-all animate-in slide-in-from-top-1',
              notification.isError
                ? 'bg-destructive/15 text-destructive border-destructive/30'
                : 'bg-success/15 text-success border-success/30'
            )}
          >
            <div className="flex items-center gap-2">
              {notification.isError ? (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              <span className="font-medium">{notification.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotification(null)}
              className="hover:opacity-80"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Diagnostic info */}
        {data?.diagnostic_message && (
          <div className="px-5 py-2 bg-background border-b border-border/60 flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-info shrink-0" />
              <span>{data.diagnostic_message}</span>
            </div>
            <span className="text-[11px] font-mono text-muted-foreground/75 hidden md:inline">
              Mọi thay đổi CRUD đều được cập nhật vào kho lưu trữ và đồng bộ sang Meta Marketing API
            </span>
          </div>
        )}

        {/* KPI Summary Cards */}
        {data?.is_live && <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 p-5 border-b border-border/60 bg-muted/10">
          <div className="rounded-xl border border-border/60 bg-card p-3 shadow-sm">
            <span className="text-[11px] font-medium text-muted-foreground">Tổng chi tiêu</span>
            <p className="text-base font-bold text-foreground mt-0.5">
              {formatMoney(summary.total_spend)}
            </p>
          </div>
          <div className="rounded-xl border border-border/60 bg-card p-3 shadow-sm">
            <span className="text-[11px] font-medium text-muted-foreground">Doanh thu quy đổi</span>
            <p className="text-base font-bold text-success mt-0.5">
              {formatMoney(summary.total_revenue)}
            </p>
          </div>
          <div className="rounded-xl border border-border/60 bg-card p-3 shadow-sm">
            <span className="text-[11px] font-medium text-muted-foreground">ROAS trung bình</span>
            <p className="text-base font-bold text-info mt-0.5">
              {summary.avg_roas ? `${summary.avg_roas}x` : '—'}
            </p>
          </div>
          <div className="rounded-xl border border-border/60 bg-card p-3 shadow-sm">
            <span className="text-[11px] font-medium text-muted-foreground">Chuyển đổi (Purchases)</span>
            <p className="text-base font-bold text-foreground mt-0.5">
              {formatNumber(summary.total_conversions)} đơn
            </p>
          </div>
          <div className="rounded-xl border border-border/60 bg-card p-3 shadow-sm">
            <span className="text-[11px] font-medium text-muted-foreground">Lượt hiển thị</span>
            <p className="text-base font-bold text-foreground mt-0.5">
              {formatNumber(summary.total_impressions)}
            </p>
          </div>
          <div className="rounded-xl border border-border/60 bg-card p-3 shadow-sm">
            <span className="text-[11px] font-medium text-muted-foreground">Lượt nhấp (Clicks)</span>
            <p className="text-base font-bold text-foreground mt-0.5">
              {formatNumber(summary.total_clicks)}
            </p>
          </div>
        </div>}

        {/* Hierarchy Tree Area */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div role="alert" className="rounded-xl border border-destructive/50 bg-destructive/10 p-4 text-destructive flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <p className="text-sm font-medium">{error}</p>
            </div>
          )}

          {loading && !data && (
            <div className="py-20 text-center text-muted-foreground space-y-3">
              <RefreshCw className="h-8 w-8 animate-spin mx-auto text-primary" />
              <p className="text-sm">Đang tải và đồng bộ dữ liệu chiến dịch Meta...</p>
            </div>
          )}

          {!loading && !error && data?.is_live && (!data?.campaigns || data.campaigns.length === 0) && (
            <div className="py-16 text-center text-muted-foreground space-y-3 rounded-xl border border-dashed border-border p-8">
              <FolderKanban className="h-10 w-10 mx-auto text-muted-foreground/60" />
              <h3 className="text-base font-semibold text-foreground">Không có chiến dịch nào theo bộ lọc</h3>
              <p className="text-xs">Bạn có thể tạo chiến dịch mới hoặc chuyển bộ lọc sang Tất cả.</p>
              <Button
                size="sm"
                className="gap-1.5 text-xs bg-primary text-primary-foreground font-semibold"
                onClick={() => setCampaignModal({ open: true, mode: 'create', data: null })}
              >
                <Plus className="h-4 w-4" /> Tạo Chiến dịch mới
              </Button>
            </div>
          )}

          {data?.campaigns?.map((campaign) => {
            const isCampOpen = !!expandedCampaigns[campaign.campaign_id]
            const isCampActive = campaign.status === 'ACTIVE'
            const isCampPaused = campaign.status === 'PAUSED'

            return (
              <div
                key={campaign.campaign_id}
                className="rounded-xl border border-border bg-card shadow-sm transition-all overflow-hidden"
              >
                {/* Level 1: Campaign Header */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleCampaign(campaign.campaign_id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      toggleCampaign(campaign.campaign_id)
                    }
                  }}
                  className="flex flex-wrap items-center justify-between gap-3 p-4 bg-muted/40 hover:bg-muted/70 cursor-pointer border-b border-border/50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-muted-foreground">
                      {isCampOpen ? (
                        <ChevronDown className="h-5 w-5" />
                      ) : (
                        <ChevronRight className="h-5 w-5" />
                      )}
                    </span>
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary border border-primary/20 shrink-0">
                      <FolderKanban className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono font-bold text-muted-foreground">
                          {campaign.campaign_id}
                        </span>
                        <h3 className="text-base font-semibold text-foreground truncate">
                          {campaign.campaign_name}
                        </h3>

                        {/* Status Badge */}
                        <span
                          className={cn(
                            'text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold border',
                            isCampActive
                              ? 'bg-success/15 text-success border-success/30'
                              : isCampPaused
                              ? 'bg-warning/15 text-warning border-warning/30'
                              : 'bg-muted text-muted-foreground border-border'
                          )}
                        >
                          {campaign.status}
                        </span>

                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border">
                          {campaign.objective}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Kỳ: {campaign.period} · Gồm {campaign.adsets?.length || 0} nhóm QC
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-right shrink-0">
                    <div>
                      <span className="text-[11px] text-muted-foreground block">Chi tiêu</span>
                      <span className="text-sm font-bold text-foreground">
                        {formatMoney(campaign.total_spend)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-muted-foreground block">Doanh thu</span>
                      <span className="text-sm font-bold text-success">
                        {formatMoney(campaign.total_revenue)}
                      </span>
                    </div>
                    <div className="hidden sm:block">
                      <span className="text-[11px] text-muted-foreground block">ROAS</span>
                      <span className="text-sm font-bold text-info">
                        {campaign.avg_roas ? `${campaign.avg_roas}x` : '—'}
                      </span>
                    </div>

                    {/* Action buttons on Campaign (Manager only) */}
                    {canManageCampaignsAndBudget && (
                      <div className="flex items-center gap-1.5 ml-2" onClick={(e) => e.stopPropagation()}>
                        {/* Toggle status switch */}
                        <button
                          type="button"
                          onClick={(e) => handleToggleCampaignStatus(e, campaign)}
                          disabled={actionLoading}
                          title={isCampActive ? 'Tạm dừng chiến dịch trên Meta' : 'Bật chiến dịch trên Meta'}
                          className={cn(
                            'p-1.5 rounded-lg border transition-colors',
                            isCampActive
                              ? 'bg-success/10 text-success border-success/30 hover:bg-success/20'
                              : 'bg-muted text-muted-foreground border-border hover:bg-muted/80'
                          )}
                        >
                          <Power className="h-4 w-4" />
                        </button>

                        {/* Edit campaign */}
                        <button
                          type="button"
                          onClick={() => setCampaignModal({ open: true, mode: 'edit', data: campaign })}
                          title="Chỉnh sửa chiến dịch"
                          className="p-1.5 rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>

                        {/* Delete campaign */}
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteConfirm({
                              open: true,
                              type: 'campaign',
                              id: campaign.campaign_id,
                              name: campaign.campaign_name,
                            })
                          }
                          title="Xóa / Lưu trữ chiến dịch"
                          className="p-1.5 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Level 2: Ad Sets */}
                {isCampOpen && (
                  <div className="p-3 sm:p-5 space-y-3 bg-background/50">
                    <div className="flex items-center justify-between pb-1">
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Danh sách nhóm quảng cáo ({campaign.adsets?.length || 0})
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1 text-xs h-7 px-2.5 text-info border-info/30 hover:bg-info/10"
                        onClick={() =>
                          setAdsetModal({
                            open: true,
                            mode: 'create',
                            parentCampId: campaign.campaign_id,
                            data: null,
                          })
                        }
                      >
                        <Plus className="h-3.5 w-3.5" /> Thêm Nhóm QC
                      </Button>
                    </div>

                    {campaign.adsets?.map((adset) => {
                      const isAdsetOpen = !!expandedAdsets[adset.adset_id]
                      const isAdsetActive = adset.status === 'ACTIVE'

                      return (
                        <div
                          key={adset.adset_id}
                          className="rounded-lg border border-border/80 bg-card/60 overflow-hidden"
                        >
                          {/* Ad Set Bar */}
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => toggleAdset(adset.adset_id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                toggleAdset(adset.adset_id)
                              }
                            }}
                            className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-muted/20 hover:bg-muted/40 cursor-pointer border-b border-border/40 transition-colors"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="text-muted-foreground">
                                {isAdsetOpen ? (
                                  <ChevronDown className="h-4 w-4" />
                                ) : (
                                  <ChevronRight className="h-4 w-4" />
                                )}
                              </span>
                              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-info/10 text-info border border-info/20 shrink-0">
                                <Target className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-[11px] font-mono text-muted-foreground">
                                    {adset.adset_id}
                                  </span>
                                  <h4 className="text-sm font-semibold text-foreground truncate">
                                    {adset.adset_name}
                                  </h4>
                                  <span
                                    className={cn(
                                      'text-[9px] font-mono px-1.5 py-0.2 rounded font-semibold border',
                                      isAdsetActive
                                        ? 'bg-success/15 text-success border-success/30'
                                        : 'bg-warning/15 text-warning border-warning/30'
                                    )}
                                  >
                                    {adset.status}
                                  </span>
                                </div>
                                <p className="text-[11px] text-muted-foreground truncate">
                                  {adset.targeting_summary}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 text-right text-xs shrink-0">
                              <div>
                                <span className="text-muted-foreground">Chi tiêu: </span>
                                <span className="font-semibold text-foreground">
                                  {formatMoney(adset.spend)}
                                </span>
                              </div>
                              <div>
                                <span className="text-muted-foreground">ROAS: </span>
                                <span className="font-semibold text-info">
                                  {adset.roas ? `${adset.roas}x` : '—'}
                                </span>
                              </div>

                              {/* Action buttons on AdSet (Manager only for budget/edit/delete) */}
                              {canManageCampaignsAndBudget && (
                                <div className="flex items-center gap-1 ml-2" onClick={(e) => e.stopPropagation()}>
                                  <button
                                    type="button"
                                    onClick={(e) => handleToggleAdsetStatus(e, adset)}
                                    disabled={actionLoading}
                                    title={isAdsetActive ? 'Tạm dừng nhóm QC' : 'Bật nhóm QC'}
                                    className={cn(
                                      'p-1 rounded border transition-colors',
                                      isAdsetActive
                                        ? 'bg-success/10 text-success border-success/30'
                                        : 'bg-muted text-muted-foreground border-border'
                                    )}
                                  >
                                    <Power className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setAdsetModal({ open: true, mode: 'edit', parentCampId: campaign.campaign_id, data: adset })}
                                    title="Chỉnh sửa nhóm QC"
                                    className="p-1 rounded border border-border bg-background text-muted-foreground hover:text-foreground"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDeleteConfirm({
                                        open: true,
                                        type: 'adset',
                                        id: adset.adset_id,
                                        name: adset.adset_name,
                                      })
                                    }
                                    title="Xóa nhóm QC"
                                    className="p-1 rounded border border-destructive/30 bg-destructive/10 text-destructive"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Level 3: Ads & Products */}
                          {isAdsetOpen && (
                            <div className="p-3 sm:p-4 space-y-3">
                              <div className="flex items-center justify-between pb-1">
                                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                  Quảng cáo & Sản phẩm ({adset.ads?.length || 0})
                                </span>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="gap-1 text-xs h-6 px-2 text-primary border-primary/30 hover:bg-primary/10"
                                  onClick={() =>
                                    setAdModal({
                                      open: true,
                                      mode: 'create',
                                      parentAdsetId: adset.adset_id,
                                      data: null,
                                    })
                                  }
                                >
                                  <Plus className="h-3 w-3" /> Thêm QC & Sản phẩm
                                </Button>
                              </div>

                              <div className="grid gap-3 sm:grid-cols-2">
                                {adset.ads?.map((ad) => {
                                  const isAdActive = ad.status === 'ACTIVE'

                                  return (
                                    <div
                                      key={ad.ad_id}
                                      className="rounded-lg border border-border bg-card p-3.5 shadow-sm space-y-3 hover:border-primary/40 transition-colors"
                                    >
                                      {/* Creative & Product Header */}
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="space-y-1 min-w-0">
                                          <div className="flex items-center gap-1.5 flex-wrap">
                                            <Megaphone className="h-3.5 w-3.5 text-primary shrink-0" />
                                            <span className="text-xs font-bold text-foreground truncate">
                                              {ad.ad_name}
                                            </span>
                                            <span
                                              className={cn(
                                                'text-[9px] font-mono px-1.5 py-0.2 rounded font-semibold border',
                                                isAdActive
                                                  ? 'bg-success/15 text-success border-success/30'
                                                  : 'bg-warning/15 text-warning border-warning/30'
                                              )}
                                            >
                                              {ad.status}
                                            </span>
                                          </div>
                                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                            <ShoppingBag className="h-3.5 w-3.5 text-success shrink-0" />
                                            <span className="text-foreground font-medium truncate">
                                              {ad.product_name}
                                            </span>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                          <button
                                            type="button"
                                            onClick={(e) => handleToggleAdStatus(e, ad)}
                                            disabled={actionLoading}
                                            title={isAdActive ? 'Tạm dừng QC' : 'Bật QC'}
                                            className={cn(
                                              'p-1 rounded border transition-colors',
                                              isAdActive
                                                ? 'bg-success/10 text-success border-success/30'
                                                : 'bg-muted text-muted-foreground border-border'
                                            )}
                                          >
                                            <Power className="h-3 w-3" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setAdModal({ open: true, mode: 'edit', parentAdsetId: adset.adset_id, data: ad })}
                                            title="Sửa QC"
                                            className="p-1 rounded border border-border bg-background text-muted-foreground hover:text-foreground"
                                          >
                                            <Pencil className="h-3 w-3" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setDeleteConfirm({
                                                open: true,
                                                type: 'ad',
                                                id: ad.ad_id,
                                                name: ad.ad_name,
                                              })
                                            }
                                            title="Xóa QC"
                                            className="p-1 rounded border border-destructive/30 bg-destructive/10 text-destructive"
                                          >
                                            <Trash2 className="h-3 w-3" />
                                          </button>
                                        </div>
                                      </div>

                                      {/* Creative Media Preview Thumbnail */}
                                      {(() => {
                                        const adImageUrl = typeof resolveAdPreviewImage === 'function' ? resolveAdPreviewImage(ad) : ad.image_url
                                        return adImageUrl ? (
                                          <div className="flex items-center gap-2.5 p-2 rounded-lg bg-muted/30 border border-border/50">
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
                                              className="relative group cursor-pointer shrink-0"
                                              title={ad.media_type === 'video' ? 'Xem Video Meta' : 'Xem Ảnh Meta'}
                                            >
                                              <img
                                                src={adImageUrl}
                                                alt={ad.ad_name}
                                                className="w-10 h-10 rounded object-cover border border-border group-hover:border-info transition-all shadow-xs"
                                              />
                                            {ad.media_type === 'video' && (
                                              <div className="absolute inset-0 bg-black/45 rounded flex items-center justify-center">
                                                <Play className="h-3.5 w-3.5 text-white fill-white" />
                                              </div>
                                            )}
                                          </div>
                                          <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-1.5">
                                              {ad.media_type === 'video' ? (
                                                <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-400 font-semibold border border-indigo-500/30 flex items-center gap-0.5">
                                                  <Film className="h-2.5 w-2.5" /> VIDEO
                                                </span>
                                              ) : (
                                                <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-info/20 text-info font-semibold border border-info/30 flex items-center gap-0.5">
                                                  <ImageIcon className="h-2.5 w-2.5" /> ẢNH
                                                </span>
                                              )}
                                              <button
                                                type="button"
                                                onClick={() => setPreviewMediaItem(ad)}
                                                className="text-[11px] text-info hover:underline font-medium cursor-pointer"
                                              >
                                                Xem Media
                                              </button>
                                            </div>
                                            {ad.body && (
                                              <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                                                {ad.body}
                                              </p>
                                            )}
                                          </div>
                                        </div>
                                        ) : null
                                      })()}
                                      {/* Product Details Tag */}
                                      <div className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded bg-muted/40 border border-border/50">
                                        <span className="font-mono text-muted-foreground">
                                          SKU: {ad.product_sku}
                                        </span>
                                        <span className="font-semibold text-foreground">
                                          Giá: {formatMoney(ad.product_price)}
                                        </span>
                                        <span className="text-[10px] font-mono text-muted-foreground">
                                          {ad.creative_type}
                                        </span>
                                      </div>

                                      {/* Metrics Grid */}
                                      <div className="grid grid-cols-3 gap-2 text-center text-xs">
                                        <div className="rounded bg-background p-2 border border-border/50">
                                          <span className="text-[10px] text-muted-foreground block">
                                            Chi tiêu
                                          </span>
                                          <span className="font-bold text-foreground">
                                            {formatMoney(ad.spend)}
                                          </span>
                                        </div>
                                        <div className="rounded bg-background p-2 border border-border/50">
                                          <span className="text-[10px] text-muted-foreground block">
                                            Doanh thu
                                          </span>
                                          <span className="font-bold text-success">
                                            {formatMoney(ad.revenue)}
                                          </span>
                                        </div>
                                        <div className="rounded bg-background p-2 border border-border/50">
                                          <span className="text-[10px] text-muted-foreground block">
                                            ROAS
                                          </span>
                                          <span className="font-bold text-info">{ad.roas}x</span>
                                        </div>

                                        <div className="rounded bg-background p-2 border border-border/50">
                                          <span className="text-[10px] text-muted-foreground block">
                                            Lượt nhấp (CTR)
                                          </span>
                                          <span className="font-medium text-foreground">
                                            {formatNumber(ad.clicks)} ({ad.ctr}%)
                                          </span>
                                        </div>
                                        <div className="rounded bg-background p-2 border border-border/50">
                                          <span className="text-[10px] text-muted-foreground block">
                                            CPA
                                          </span>
                                          <span className="font-medium text-foreground">
                                            {formatMoney(ad.cpa)}
                                          </span>
                                        </div>
                                        <div className="rounded bg-background p-2 border border-border/50">
                                          <span className="text-[10px] text-muted-foreground block">
                                            Chuyển đổi
                                          </span>
                                          <span className="font-bold text-success">
                                            {ad.conversions} đơn
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                  )
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-4 border-t border-border bg-card/90 text-xs text-muted-foreground">
          <span>
            Hệ thống CastraVision · Hỗ trợ đồng bộ 2 chiều (Bidirectional Meta Marketing API)
          </span>
          <Button variant="outline" size="sm" onClick={onClose}>
            Đóng
          </Button>
        </div>
      </div>

      {/* ─── MODAL: TẠO / SỬA CHIẾN DỊCH ─── */}
      {campaignModal.open && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSaveCampaign}
            className="w-full max-w-md rounded-xl border border-border bg-card p-5 space-y-4 shadow-2xl"
          >
            <h3 className="text-lg font-bold text-foreground">
              {campaignModal.mode === 'create' ? 'Tạo Chiến dịch Meta mới' : 'Chỉnh sửa Chiến dịch'}
            </h3>
            <label className="block text-xs font-medium text-foreground space-y-1">
              <span>Tên chiến dịch</span>
              <input
                required
                name="name"
                maxLength={120}
                defaultValue={campaignModal.data?.campaign_name || ''}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="VD: Combo Thu Đông - Ra mắt GreenStep Eco"
              />
            </label>
            <label className="block text-xs font-medium text-foreground space-y-1">
              <span>Mục tiêu chiến dịch (Objective)</span>
              <select
                name="objective"
                defaultValue={campaignModal.data?.objective || 'OUTCOME_SALES'}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="OUTCOME_SALES">OUTCOME_SALES (Doanh số / Chuyển đổi)</option>
                <option value="OUTCOME_AWARENESS">OUTCOME_AWARENESS (Nhận diện thương hiệu)</option>
                <option value="OUTCOME_TRAFFIC">OUTCOME_TRAFFIC (Lưu lượng truy cập)</option>
                <option value="OUTCOME_LEADS">OUTCOME_LEADS (Khách hàng tiềm năng)</option>
              </select>
            </label>
            <label className="block text-xs font-medium text-foreground space-y-1">
              <span>Trạng thái</span>
              <select
                name="status"
                defaultValue={campaignModal.data?.status || 'ACTIVE'}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="ACTIVE">ACTIVE (Đang chạy)</option>
                <option value="PAUSED">PAUSED (Tạm dừng)</option>
                <option value="DRAFT">DRAFT (Bản nháp)</option>
                <option value="ARCHIVED">ARCHIVED (Lưu trữ)</option>
              </select>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCampaignModal({ open: false, mode: 'create', data: null })}
              >
                Hủy
              </Button>
              <Button type="submit" size="sm" disabled={actionLoading} className="bg-primary text-primary-foreground">
                {campaignModal.mode === 'create' ? 'Tạo chiến dịch' : 'Lưu thay đổi'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* ─── MODAL: TẠO / SỬA NHÓM QUẢNG CÁO ─── */}
      {adsetModal.open && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSaveAdset}
            className="w-full max-w-md rounded-xl border border-border bg-card p-5 space-y-4 shadow-2xl"
          >
            <h3 className="text-lg font-bold text-foreground">
              {adsetModal.mode === 'create' ? 'Tạo Nhóm quảng cáo mới' : 'Chỉnh sửa Nhóm quảng cáo'}
            </h3>
            <label className="block text-xs font-medium text-foreground space-y-1">
              <span>Tên nhóm quảng cáo</span>
              <input
                required
                name="name"
                maxLength={120}
                defaultValue={adsetModal.data?.adset_name || ''}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="VD: Nhóm 18-35 Lifestyle Sneaker"
              />
            </label>
            <label className="block text-xs font-medium text-foreground space-y-1">
              <span>Mô tả Target đối tượng (Targeting)</span>
              <input
                required
                name="targeting"
                maxLength={200}
                defaultValue={adsetModal.data?.targeting_summary || ''}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="VD: TP.HCM, Hà Nội | Tuổi 18 - 35 | Sở thích: Eco Fashion"
              />
            </label>
            <label className="block text-xs font-medium text-foreground space-y-1">
              <span>Trạng thái</span>
              <select
                name="status"
                defaultValue={adsetModal.data?.status || 'ACTIVE'}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="ACTIVE">ACTIVE (Đang chạy)</option>
                <option value="PAUSED">PAUSED (Tạm dừng)</option>
                <option value="DRAFT">DRAFT (Bản nháp)</option>
              </select>
            </label>
            <label className="block text-xs font-medium text-foreground space-y-1">
              <span>Ngày kết thúc (tùy chọn — gia hạn nếu nhóm đã hết hạn)</span>
              <input
                type="datetime-local"
                name="end_time"
                defaultValue={adsetModal.data?.end_time ? String(adsetModal.data.end_time).slice(0, 16) : ''}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAdsetModal({ open: false, mode: 'create', parentCampId: null, data: null })}
              >
                Hủy
              </Button>
              <Button type="submit" size="sm" disabled={actionLoading} className="bg-primary text-primary-foreground">
                {adsetModal.mode === 'create' ? 'Tạo nhóm QC' : 'Lưu thay đổi'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* ─── MODAL: TẠO / SỬA QUẢNG CÁO & SẢN PHẨM ─── */}
      {adModal.open && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSaveAd}
            className="w-full max-w-lg rounded-xl border border-border bg-card p-5 space-y-4 shadow-2xl"
          >
            <h3 className="text-lg font-bold text-foreground">
              {adModal.mode === 'create' ? 'Tạo Quảng cáo & Sản phẩm mới' : 'Chỉnh sửa Quảng cáo & Sản phẩm'}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-foreground space-y-1 col-span-2">
                <span>Tên bài quảng cáo</span>
                <input
                  required
                  name="name"
                  maxLength={120}
                  defaultValue={adModal.data?.ad_name || ''}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  placeholder="VD: Video Short Sneaker 15s - On feet"
                />
              </label>

              <label className="block text-xs font-medium text-foreground space-y-1">
                <span>Tên sản phẩm gắn kèm</span>
                <input
                  required
                  name="product_name"
                  maxLength={120}
                  defaultValue={adModal.data?.product_name || ''}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  placeholder="VD: Giày Thể Thao GreenStep Eco V1"
                />
              </label>

              <label className="block text-xs font-medium text-foreground space-y-1">
                <span>Mã SKU sản phẩm</span>
                <input
                  required
                  name="sku"
                  maxLength={60}
                  defaultValue={adModal.data?.product_sku || 'GS-ECO-01'}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="block text-xs font-medium text-foreground space-y-1">
                <span>Giá bán sản phẩm (VND)</span>
                <input
                  required
                  type="number"
                  name="price"
                  min="0"
                  step="1000"
                  defaultValue={adModal.data?.product_price || 1200000}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="block text-xs font-medium text-foreground space-y-1">
                <span>Định dạng sáng tạo (Creative)</span>
                <select
                  name="creative_type"
                  defaultValue={adModal.data?.creative_type || 'Video Short (15s)'}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="Video Short (15s)">Video Short (15s)</option>
                  <option value="Carousel Đa Ảnh (4 Cards)">Carousel Đa Ảnh (4 Cards)</option>
                  <option value="Dynamic Image Ad">Dynamic Image Ad</option>
                  <option value="Video Reel / Watch (60s)">Video Reel / Watch (60s)</option>
                  <option value="Hình ảnh đơn sắc (Catalog)">Hình ảnh đơn sắc (Catalog)</option>
                </select>
              </label>

              <label className="block text-xs font-medium text-foreground space-y-1 col-span-2">
                <span>Trạng thái quảng cáo</span>
                <select
                  name="status"
                  defaultValue={adModal.data?.status || 'ACTIVE'}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="ACTIVE">ACTIVE (Đang chạy)</option>
                  <option value="PAUSED">PAUSED (Tạm dừng)</option>
                  <option value="DRAFT">DRAFT (Bản nháp)</option>
                </select>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAdModal({ open: false, mode: 'create', parentAdsetId: null, data: null })}
              >
                Hủy
              </Button>
              <Button type="submit" size="sm" disabled={actionLoading} className="bg-primary text-primary-foreground">
                {adModal.mode === 'create' ? 'Tạo quảng cáo & SP' : 'Lưu thay đổi'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* ─── MODAL: XÁC NHẬN XÓA ─── */}
      {deleteConfirm.open && (
        <div className="fixed inset-0 z-70 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-xl border border-destructive/40 bg-card p-5 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-destructive">
              <AlertTriangle className="h-6 w-6 shrink-0" />
              <h3 className="text-base font-bold text-foreground">Xác nhận xóa</h3>
            </div>
            <p className="text-xs text-muted-foreground">
              Bạn có chắc chắn muốn xóa{' '}
              <strong className="text-foreground">
                {deleteConfirm.type === 'campaign'
                  ? 'Chiến dịch'
                  : deleteConfirm.type === 'adset'
                  ? 'Nhóm quảng cáo'
                  : 'Quảng cáo'}
                : &ldquo;{deleteConfirm.name}&rdquo;
              </strong>
              ? Hành động này sẽ được đồng bộ lên Meta Ads.
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDeleteConfirm({ open: false, type: '', id: '', name: '' })}
              >
                Hủy bỏ
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={actionLoading}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={handleExecuteDelete}
              >
                Xác nhận xóa
              </Button>
            </div>
          </div>
        </div>
      )}
      {/* Meta Creative Video & Image Preview Modal */}
      <MetaCreativePreviewModal item={previewMediaItem} onClose={() => setPreviewMediaItem(null)} />
    </div>
  )
}
export default MetaAdsHierarchyModal
