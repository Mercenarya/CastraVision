import { useState, useEffect, useCallback } from 'react'
import { usePersistedState } from '@/lib/browserCache'
import { useSubmittedSearch } from '@/hooks/useSubmittedSearch'
import {
  Layers,
  RefreshCw,
  Plus,
  Radio,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Trash2,
  FolderTree,
  Play,
  Film,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import WorkflowPanel from '../components/WorkflowPanel'
import { useWorkflowAction, useWorkflowQuery } from '../../hooks/useLeaderWorkflow'
import { workflow, downloadCsv } from '../../services/leaderWorkflow'
import { money } from '../../services/leaderWorkflowContract'
import TaskBoard from '../../member/TaskBoard'
import { MetaAdsHierarchyModal } from '@/components/campaigns/MetaAdsHierarchyModal'
import { MetaCreativePreviewModal } from '@/components/campaigns/MetaCreativePreviewModal'
import {
  getMetaHierarchy,
  resolveAdPreviewImage,
  updateMetaCampaignStatus,
  updateMetaAdSetStatus,
  updateMetaAdStatus,
  createMetaCampaign,
  deleteMetaCampaign,
} from '@/services/metaAdsService'

const field = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm'

export default function LeaderCampaigns({ context, revision = 0, onChanged, setPage }) {
  const canManageCampaignsAndBudget = context?.role === 'admin'
  // Tabs: 'meta-campaigns' | 'meta-adsets' | 'meta-ads' | 'squad-internal'
  const [activeTab, setActiveTab] = usePersistedState('leaderCampaigns:activeTab', 'meta-campaigns')

  // Search and status filter
  const [statusFilter, setStatusFilter] = usePersistedState('leaderCampaigns:statusFilter', 'ALL')
  const [page, setPageNumber] = useState(0)
  const { search, searchInput, setSearchInput, onSearchKeyDown } = useSubmittedSearch('', () => setPageNumber(0))

  // Cascading Hierarchy Navigation State
  const [selectedCampaignId, setSelectedCampaignId] = useState(null)
  const [selectedCampaignName, setSelectedCampaignName] = useState('')
  const [selectedAdSetId, setSelectedAdSetId] = useState(null)
  const [selectedAdSetName, setSelectedAdSetName] = useState('')
  const [mediaFilter, setMediaFilter] = useState('ALL') // 'ALL' | 'VIDEO' | 'IMAGE'
  const [previewMediaItem, setPreviewMediaItem] = useState(null)

  // Meta Ads Live Data state
  const [metaData, setMetaData] = useState(null)
  const [metaLoading, setMetaLoading] = useState(false)
  const [metaError, setMetaError] = useState(null)
  const [metaSuccessMsg, setMetaSuccessMsg] = useState(null)

  // Modals & Panels
  const [creating, setCreating] = useState(false)
  const [selected, setSelected] = useState(null)
  const [selectedMetaItem, setSelectedMetaItem] = useState(null)
  const [showTasks, setShowTasks] = useState(false)
  const [taskCampaign, setTaskCampaign] = useState('')
  const [showMetaHierarchy, setShowMetaHierarchy] = useState(false)

  // Internal squad draft
  const [draft, setDraft] = useState({
    name: '',
    budget: '',
    currency: 'VND',
    channels: ['Meta'],
    teamId: context?.teams?.[0]?.id || '',
    objective: 'OUTCOME_SALES',
  })
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())

  // Internal workflow fallback
  const query = useWorkflowQuery('campaigns', { search, status: statusFilter === 'ALL' ? '' : statusFilter.toLowerCase(), limit: 10, offset: page * 10 }, revision)
  const action = useWorkflowAction(async () => {
    query.reload()
    await onChanged?.()
  })
  const exporter = useWorkflowAction()

  // Load live Meta Ads hierarchy
  const fetchMetaHierarchy = useCallback(async () => {
    setMetaLoading(true)
    setMetaError(null)
    try {
      const res = await getMetaHierarchy({ status: statusFilter })
      if (res.status === 'success') {
        setMetaData(res)
      } else {
        setMetaError(res.diagnostic_message || 'Không thể nạp dữ liệu từ Meta Ads.')
      }
    } catch (err) {
      setMetaError(err.message || 'Lỗi kết nối Meta Ads API.')
    } finally {
      setMetaLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    fetchMetaHierarchy()
  }, [fetchMetaHierarchy])

  // Toggle Campaign Status
  async function handleToggleCampaign(camp) {
    const newStatus = camp.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE'
    try {
      await updateMetaCampaignStatus(camp.campaign_id, newStatus)
      setMetaSuccessMsg(`Đã ${newStatus === 'ACTIVE' ? 'Bật' : 'Tắt'} chiến dịch "${camp.campaign_name}" trên Meta Ads.`)
      setTimeout(() => setMetaSuccessMsg(null), 4000)
      fetchMetaHierarchy()
    } catch (err) {
      setMetaError('Lỗi cập nhật trạng thái chiến dịch: ' + err.message)
    }
  }

  // Toggle AdSet Status
  async function handleToggleAdSet(adset) {
    const newStatus = adset.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE'
    try {
      await updateMetaAdSetStatus(adset.adset_id, newStatus)
      setMetaSuccessMsg(`Đã ${newStatus === 'ACTIVE' ? 'Bật' : 'Tắt'} nhóm quảng cáo "${adset.adset_name}".`)
      setTimeout(() => setMetaSuccessMsg(null), 4000)
      fetchMetaHierarchy()
    } catch (err) {
      setMetaError('Lỗi cập nhật trạng thái nhóm QC: ' + err.message)
    }
  }

  // Toggle Ad Status
  async function handleToggleAd(ad) {
    const newStatus = ad.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE'
    try {
      await updateMetaAdStatus(ad.ad_id, newStatus)
      setMetaSuccessMsg(`Đã ${newStatus === 'ACTIVE' ? 'Bật' : 'Tắt'} quảng cáo "${ad.ad_name}".`)
      setTimeout(() => setMetaSuccessMsg(null), 4000)
      fetchMetaHierarchy()
    } catch (err) {
      setMetaError('Lỗi cập nhật trạng thái quảng cáo: ' + err.message)
    }
  }

  // Delete Campaign
  async function handleDeleteCampaign(camp) {
    if (!window.confirm(`Bạn có chắc muốn xóa chiến dịch "${camp.campaign_name}" trên Meta Ads?`)) return
    try {
      await deleteMetaCampaign(camp.campaign_id)
      setMetaSuccessMsg(`Đã xóa chiến dịch "${camp.campaign_name}".`)
      setTimeout(() => setMetaSuccessMsg(null), 4000)
      fetchMetaHierarchy()
    } catch (err) {
      setMetaError('Lỗi xóa chiến dịch: ' + err.message)
    }
  }

  function change(key, value) {
    setDraft((d) => ({ ...d, [key]: value }))
    setRequestId(crypto.randomUUID())
  }

  // Create Campaign handler (both Internal & Meta Ads)
  async function create(event) {
    event.preventDefault()
    try {
      // Create on Meta Ads directly
      await createMetaCampaign({
        name: draft.name,
        objective: draft.objective,
        budget: Number(draft.budget),
        status: 'ACTIVE',
      })

      // Also create internally if team is present
      if (context?.teams?.length) {
        await action.run(() =>
          workflow('create_campaign', {
            ...draft,
            budget: Number(draft.budget),
            requestId,
          })
        )
      }

      setCreating(false)
      setDraft((d) => ({ ...d, name: '', budget: '' }))
      setRequestId(crypto.randomUUID())
      setMetaSuccessMsg(`Đã tạo thành công chiến dịch "${draft.name}" và đồng bộ lên Meta Ads!`)
      setTimeout(() => setMetaSuccessMsg(null), 4000)
      fetchMetaHierarchy()
    } catch (err) {
      setMetaError('Lỗi tạo chiến dịch: ' + err.message)
    }
  }

  async function exportRows() {
    await exporter.run(async () => {
      if (activeTab === 'meta-campaigns' && metaData?.campaigns) {
        downloadCsv(
          'meta_campaigns.csv',
          ['Campaign ID', 'Campaign Name', 'Status', 'Delivery', 'Budget (VND)', 'AdSets Count'],
          metaData.campaigns.map((c) => [
            c.campaign_id,
            c.campaign_name,
            c.status,
            c.delivery_status,
            c.budget,
            c.adsets?.length || 0,
          ])
        )
        return
      }

      if (activeTab === 'meta-adsets' && metaData?.flat_adsets) {
        downloadCsv(
          'meta_adsets.csv',
          ['AdSet ID', 'AdSet Name', 'Campaign Name', 'Status', 'Daily Budget', 'Targeting'],
          metaData.flat_adsets.map((as) => [
            as.adset_id,
            as.adset_name,
            as.campaign_name || '—',
            as.status,
            as.daily_budget,
            as.targeting_summary || '—',
          ])
        )
        return
      }
      if (activeTab === 'meta-ads' && metaData?.flat_ads) {
        downloadCsv(
          'meta_ads.csv',
          ['Ad ID', 'Ad Name', 'Product SKU', 'Delivery Status', 'Status', 'Campaign'],
          metaData.flat_ads.map((a) => [
            a.ad_id,
            a.ad_name,
            a.product_sku || '—',
            a.delivery_status,
            a.status,
            a.campaign_name || '—',
          ])
        )
        return
      }

      const rows = []
      for (let offset = 0; ; offset += 100) {
        const batch = await workflow('campaigns', { search, status: statusFilter === 'ALL' ? '' : statusFilter.toLowerCase(), limit: 100, offset })
        rows.push(...batch.items)
        if (rows.length >= batch.total || !batch.items.length) break
      }
      downloadCsv(
        'campaigns.csv',
        ['ID', 'Campaign', 'Team', 'Budget', 'Currency', 'Status'],
        rows.map((c) => [c.id, c.name, c.team_name, c.budget, c.currency, c.status])
      )
    })
  }

  // Cascading Selection Handlers
  function handleSelectCampaign(camp) {
    setSelectedCampaignId(camp.campaign_id)
    setSelectedCampaignName(camp.campaign_name)
    setSelectedAdSetId(null)
    setSelectedAdSetName('')
    setActiveTab('meta-adsets')
  }

  function handleSelectAdSet(as) {
    setSelectedAdSetId(as.adset_id)
    setSelectedAdSetName(as.adset_name)
    if (as.campaign_id && !selectedCampaignId) {
      setSelectedCampaignId(as.campaign_id)
      setSelectedCampaignName(as.campaign_name || 'Chiến dịch')
    }
    setActiveTab('meta-ads')
  }

  function handleResetFilters() {
    setSelectedCampaignId(null)
    setSelectedCampaignName('')
    setSelectedAdSetId(null)
    setSelectedAdSetName('')
    setMediaFilter('ALL')
  }

  // Scope enforcement on client (Leader only views campaigns, adsets, ads allocated to their team)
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

  // Filter campaigns
  const filteredCampaigns = scopedCampaigns.filter((c) => {
    const matchSearch = !search || c.campaign_name.toLowerCase().includes(search.toLowerCase())
    const matchStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'ACTIVE' && c.status === 'ACTIVE') ||
      (statusFilter === 'PAUSED' && c.status === 'PAUSED') ||
      (statusFilter === 'DRAFT' && (c.status === 'DRAFT' || c.delivery_status === 'Bản nháp')) ||
      (statusFilter === 'ARCHIVED' && (c.status === 'ARCHIVED' || c.delivery_status === 'Đã lưu trữ')) ||
      (statusFilter === 'COMPLETED' && (c.status === 'COMPLETED' || c.delivery_status === 'Hoàn thành'))
    return matchSearch && matchStatus
  })

  // Filter adsets with cascading filter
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
      (statusFilter === 'ARCHIVED' && (as.status === 'ARCHIVED' || as.delivery_status === 'Đã lưu trữ'))
    const matchCamp = !selectedCampaignId || as.campaign_id === selectedCampaignId
    return matchSearch && matchStatus && matchCamp
  })

  // Filter ads with cascading filter and media filter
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
      (statusFilter === 'ARCHIVED' && ad.status === 'ARCHIVED')
    const matchCamp = !selectedCampaignId || ad.campaign_id === selectedCampaignId
    const matchAdSet = !selectedAdSetId || ad.adset_id === selectedAdSetId
    const matchMedia =
      mediaFilter === 'ALL' ||
      (mediaFilter === 'VIDEO' && (ad.media_type === 'video' || !!ad.video_url || !!ad.embed_html)) ||
      (mediaFilter === 'IMAGE' && (ad.media_type === 'image' || (!ad.video_url && !ad.embed_html)))
    return matchSearch && matchStatus && matchCamp && matchAdSet && matchMedia
  })

  return (
    <div className="space-y-6 p-6">
      {/* Task assignment toggle button */}
      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={() => setShowTasks((value) => !value)}>
          {showTasks ? 'Đóng giao việc' : 'Giao nhiệm vụ trong Team'}
        </Button>
        <div className="flex items-center gap-2">
          <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs text-muted-foreground font-mono">
            {metaData?.account_name || (metaError ? 'Chưa kết nối Meta Ads' : 'Chưa cấu hình tài khoản Meta Ads')}
          </span>
        </div>
      </div>

      {showTasks && <TaskBoard key={taskCampaign || 'all-team-tasks'} operator campaignId={taskCampaign} />}

      {/* Header with Title & Action Buttons */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2.5">
            Quản trị Chiến dịch & Meta Ads
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-info/15 text-info border border-info/30">
              Live Sync
            </span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {canManageCampaignsAndBudget
              ? 'Toàn quyền Workspace: Xem và quản lý toàn bộ Chiến dịch → Nhóm quảng cáo → Quảng cáo từ Meta Marketing API.'
              : 'Phạm vi phân bổ nhóm: Chỉ hiển thị Chiến dịch, Nhóm quảng cáo & Quảng cáo được ủy thác cho nhóm của bạn.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="gap-2 text-info border-info/40 hover:bg-info/10"
            onClick={() => setShowMetaHierarchy(true)}
          >
            <FolderTree className="h-4 w-4" />
            Cây phân cấp Meta Ads
          </Button>
          <Button
            variant="outline"
            className="gap-2"
            onClick={fetchMetaHierarchy}
            disabled={metaLoading}
            title="Tải lại từ Meta Ads"
          >
            <RefreshCw className={cn('h-4 w-4', metaLoading && 'animate-spin text-info')} />
            Đồng bộ Meta
          </Button>
          {canManageCampaignsAndBudget && (
            <Button onClick={() => setCreating(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Tạo chiến dịch mới
            </Button>
          )}
        </div>
      </header>

      {/* Success Notification Alert */}
      {metaSuccessMsg && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{metaSuccessMsg}</span>
        </div>
      )}

      {/* Error Alert */}
      {metaError && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-sm">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{metaError}</span>
        </div>
      )}

      {/* MAIN CONTAINER: Tab Switcher & Table */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-5">
        {/* Level & Source Tab Switcher */}
        <div className="flex flex-wrap items-center justify-between border-b border-border/80 pb-3 gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={cn(
                'px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2',
                activeTab === 'meta-campaigns'
                  ? 'bg-info text-info-foreground shadow-sm'
                  : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
              onClick={() => {
                setActiveTab('meta-campaigns')
                setPageNumber(0)
              }}
            >
              <Radio className="h-3.5 w-3.5" />
              Chiến dịch Meta Ads
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-xs font-mono bg-black/20 text-inherit">
                {metaData?.campaigns?.length ?? 0}
              </span>
            </button>

            <button
              type="button"
              className={cn(
                'px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2',
                activeTab === 'meta-adsets'
                  ? 'bg-info text-info-foreground shadow-sm'
                  : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
              onClick={() => {
                setActiveTab('meta-adsets')
                setPageNumber(0)
              }}
            >
              <Layers className="h-3.5 w-3.5" />
              Nhóm quảng cáo
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-xs font-mono bg-black/20 text-inherit">
                {metaData?.flat_adsets?.length ?? 0}
              </span>
            </button>

            <button
              type="button"
              className={cn(
                'px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2',
                activeTab === 'meta-ads'
                  ? 'bg-info text-info-foreground shadow-sm'
                  : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
              onClick={() => {
                setActiveTab('meta-ads')
                setPageNumber(0)
              }}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Quảng cáo & Sản phẩm
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-xs font-mono bg-black/20 text-inherit">
                {metaData?.flat_ads?.length ?? 0}
              </span>
            </button>
          </div>

          <div className="text-xs text-muted-foreground font-mono">
            {activeTab === 'meta-ads' && `Hiển thị ${metaData?.flat_ads?.length ?? 0} quảng cáo theo Ads Manager`}
            {activeTab === 'meta-campaigns' && `${metaData?.campaigns?.length ?? 0} Chiến dịch Meta Ads thuộc mọi trạng thái`}
            {activeTab === 'meta-adsets' && `${metaData?.flat_adsets?.length ?? 0} Nhóm quảng cáo đang liên kết`}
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
                  setActiveTab('meta-campaigns')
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
                      setActiveTab('meta-adsets')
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

        {/* Filter controls & Export */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-3 flex-1">
            <input
              aria-label="Tìm kiếm"
              placeholder={
                activeTab === 'meta-ads'
                  ? 'Tìm theo tên quảng cáo, SKU, sản phẩm…'
                  : activeTab === 'meta-adsets'
                  ? 'Tìm theo tên nhóm quảng cáo…'
                  : 'Tìm theo tên chiến dịch…'
              }
              className={cn(field, 'max-w-xs')}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={onSearchKeyDown}
            />
            <select
              aria-label="Lọc trạng thái"
              className={cn(field, 'max-w-[200px]')}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value)
                setPageNumber(0)
              }}
            >
              <option value="ALL">Tất cả trạng thái (All)</option>
              <option value="ACTIVE">Đang chạy / Bật (Active)</option>
              <option value="PAUSED">Đang tắt / Tạm dừng (Paused)</option>
              <option value="DRAFT">Bản nháp (Draft)</option>
              <option value="ARCHIVED">Đã lưu trữ (Archived)</option>
              <option value="COMPLETED">Hoàn thành (Completed)</option>
            </select>
          </div>

          <Button variant="outline" disabled={exporter.busy} onClick={exportRows} className="gap-2">
            <ExternalLink className="h-4 w-4" />
            Export CSV
          </Button>
        </div>

        {exporter.error && <p role="alert" className="text-destructive text-sm">{exporter.error}</p>}

        {/* =========================================================================
            TAB 1: CHIẾN DỊCH META ADS (LIVE GRAPH API)
           ========================================================================= */}
        {activeTab === 'meta-campaigns' && (
          <div className="space-y-4">
            {metaLoading ? (
              <div className="py-12 text-center text-muted-foreground flex items-center justify-center gap-2">
                <RefreshCw className="h-5 w-5 animate-spin text-info" />
                Đang tải dữ liệu chiến dịch từ Meta Marketing API...
              </div>
            ) : filteredCampaigns.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">
                {!canManageCampaignsAndBudget && scopedCampaigns.length === 0
                  ? 'Chưa có chiến dịch Meta Ads nào được phân bổ cho nhóm của bạn. Vui lòng liên hệ Marketing Manager để được ủy thác chiến dịch.'
                  : 'Không tìm thấy chiến dịch Meta Ads nào phù hợp với bộ lọc.'}
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/40 font-semibold text-muted-foreground">
                    <tr>
                      <th className="p-3 w-16 text-center">Bật/Tắt</th>
                      <th className="p-3">Chiến dịch Meta</th>
                      <th className="p-3">Mục tiêu</th>
                      <th className="p-3">Ngân sách</th>
                      <th className="p-3">Phân phối</th>
                      <th className="p-3 text-center">Nhóm QC</th>
                      <th className="p-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredCampaigns.map((camp) => {
                      const isActive = camp.status === 'ACTIVE'
                      const isDraft = camp.status === 'DRAFT' || camp.delivery_status === 'Bản nháp'

                      return (
                        <tr key={camp.campaign_id} className="hover:bg-muted/20 transition-colors">
                          {/* Toggle Switch (Manager only) */}
                          <td className="p-3 text-center">
                            {canManageCampaignsAndBudget ? (
                              <button
                                type="button"
                                onClick={() => handleToggleCampaign(camp)}
                                className={cn(
                                  'w-10 h-5 flex items-center rounded-full p-0.5 transition-colors cursor-pointer mx-auto',
                                  isActive ? 'bg-info' : 'bg-muted-foreground/30'
                                )}
                                title={isActive ? 'Nhấn để tắt chiến dịch' : 'Nhấn để bật chiến dịch'}
                              >
                                <div
                                  className={cn(
                                    'bg-white w-4 h-4 rounded-full shadow-md transform transition-transform',
                                    isActive ? 'translate-x-5' : 'translate-x-0'
                                  )}
                                />
                              </button>
                            ) : (
                              <span
                                className={cn(
                                  'inline-block h-2.5 w-2.5 rounded-full',
                                  isActive ? 'bg-emerald-400' : 'bg-muted-foreground/40'
                                )}
                                title="Chỉ Marketing Manager được quyền bật/tắt hoặc đăng chiến dịch"
                              />
                            )}
                          </td>

                          {/* Campaign Name & ID */}
                          <td className="p-3 font-medium">
                            <div className="text-foreground font-semibold flex items-center gap-2">
                              {camp.campaign_name}
                              {isDraft && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-warning/20 text-warning border border-warning/30">
                                  Bản nháp
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-muted-foreground font-mono flex items-center gap-2 mt-0.5">
                              <span>ID: {camp.campaign_id}</span>
                              <span>·</span>
                              <span className="text-info">Meta Ads</span>
                            </div>
                          </td>

                          {/* Objective */}
                          <td className="p-3 text-muted-foreground font-mono text-xs">
                            {camp.objective || 'OUTCOME_TRAFFIC'}
                          </td>

                          {/* Budget */}
                          <td className="p-3 font-mono font-medium">
                            {money(camp.budget || camp.daily_budget || 0, 'VND')}
                          </td>

                          {/* Delivery Status Badge */}
                          <td className="p-3">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium',
                                isActive
                                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                  : isDraft
                                  ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                  : 'bg-muted text-muted-foreground border border-border'
                              )}
                            >
                              <span
                                className={cn(
                                  'h-1.5 w-1.5 rounded-full',
                                  isActive ? 'bg-emerald-400' : isDraft ? 'bg-amber-400' : 'bg-muted-foreground'
                                )}
                              />
                              {camp.delivery_status || (isActive ? 'Đang chạy' : 'Đang tắt')}
                            </span>
                          </td>

                          {/* AdSet Count */}
                          <td className="p-3 text-center font-mono">
                            <span className="px-2 py-0.5 rounded bg-muted text-xs">
                              {camp.adsets?.length || 0}
                            </span>
                          </td>

                          {/* Actions */}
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
                                onClick={() => setSelectedMetaItem({ kind: 'campaign', data: camp })}
                              >
                                Chi tiết
                              </Button>
                              {canManageCampaignsAndBudget && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-destructive hover:bg-destructive/10"
                                  onClick={() => handleDeleteCampaign(camp)}
                                  title="Xóa chiến dịch"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <div className="text-xs text-muted-foreground">
              Tổng cộng: <strong>{filteredCampaigns.length}</strong> chiến dịch từ Meta Ads Manager.
            </div>
          </div>
        )}

        {/* =========================================================================
            TAB 2: NHÓM QUẢNG CÁO (ADSETS)
           ========================================================================= */}
        {activeTab === 'meta-adsets' && (
          <div className="space-y-4">
            {metaLoading ? (
              <div className="py-12 text-center text-muted-foreground flex items-center justify-center gap-2">
                <RefreshCw className="h-5 w-5 animate-spin text-info" />
                Đang nạp nhóm quảng cáo...
              </div>
            ) : filteredAdSets.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">
                Không tìm thấy nhóm quảng cáo nào phù hợp.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/40 font-semibold text-muted-foreground">
                    <tr>
                      <th className="p-3 w-16 text-center">Bật/Tắt</th>
                      <th className="p-3">Nhóm quảng cáo</th>
                      <th className="p-3">Thuộc Chiến dịch</th>
                      <th className="p-3">Ngân sách ngày</th>
                      <th className="p-3">Nhắm mục tiêu</th>
                      <th className="p-3">Trạng thái</th>
                      <th className="p-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredAdSets.map((as) => {
                      const isActive = as.status === 'ACTIVE'
                      return (
                        <tr key={as.adset_id} className="hover:bg-muted/20 transition-colors">
                          <td className="p-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggleAdSet(as)}
                              className={cn(
                                'w-10 h-5 flex items-center rounded-full p-0.5 transition-colors cursor-pointer mx-auto',
                                isActive ? 'bg-info' : 'bg-muted-foreground/30'
                              )}
                              title={isActive ? 'Nhấn để tắt nhóm QC' : 'Nhấn để bật nhóm QC'}
                            >
                              <div
                                className={cn(
                                  'bg-white w-4 h-4 rounded-full shadow-md transform transition-transform',
                                  isActive ? 'translate-x-5' : 'translate-x-0'
                                )}
                              />
                            </button>
                          </td>
                          <td className="p-3 font-medium">
                            <div className="text-foreground font-semibold">{as.adset_name}</div>
                            <div className="text-xs text-muted-foreground font-mono">ID: {as.adset_id}</div>
                          </td>
                          <td className="p-3 text-muted-foreground text-xs font-mono">
                            {as.campaign_name || as.campaign_id}
                          </td>
                          <td className="p-3 font-mono font-medium">
                            {as.daily_budget ? money(as.daily_budget, 'VND') : 'Sử dụng ngân sách chiến dịch'}
                          </td>
                          <td className="p-3 text-xs text-muted-foreground max-w-xs truncate">
                            {as.targeting_summary || 'Việt Nam · 18 - 65'}
                          </td>
                          <td className="p-3">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium',
                                isActive
                                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                  : 'bg-muted text-muted-foreground border border-border'
                              )}
                            >
                              {as.delivery_status || (isActive ? 'Đang chạy' : 'Đang tắt')}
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
                                onClick={() => setSelectedMetaItem({ kind: 'adset', data: as })}
                              >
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
          </div>
        )}

        {/* =========================================================================
            TAB 3: QUẢNG CÁO (6 QUẢNG CÁO CHÍNH XÁC THEO ADS MANAGER - ẢNH 2)
           ========================================================================= */}
        {activeTab === 'meta-ads' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-info/10 border border-info/30 flex flex-wrap items-center justify-between gap-3 text-xs text-info">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 shrink-0 text-info" />
                <span>
                  Quảng cáo thực tế từ <strong>{metaData?.account_name || 'tài khoản Meta Ads đã cấu hình'}</strong> kèm hình ảnh CDN và Video Meta Ads chính hãng.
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

            {metaLoading ? (
              <div className="py-12 text-center text-muted-foreground flex items-center justify-center gap-2">
                <RefreshCw className="h-5 w-5 animate-spin text-info" />
                Đang nạp quảng cáo & sản phẩm...
              </div>
            ) : filteredAds.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">
                Không tìm thấy quảng cáo nào phù hợp.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/40 font-semibold text-muted-foreground">
                    <tr>
                      <th className="p-3 w-16 text-center">Bật/Tắt</th>
                      <th className="p-3 w-20 text-center">Phương tiện</th>
                      <th className="p-3">Quảng cáo & Sản phẩm liên kết</th>
                      <th className="p-3">Phân phối</th>
                      <th className="p-3">Nhóm quảng cáo</th>
                      <th className="p-3">Ngân sách</th>
                      <th className="p-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredAds.map((ad, idx) => {
                      const isActive = ad.toggle_active
                      const isDraft = ad.delivery_status === 'Bản nháp'
                      const isVideo = ad.media_type === 'video' || !!ad.video_url || !!ad.embed_html

                      return (
                        <tr
                          key={ad.ad_id || idx}
                          className={cn(
                            'hover:bg-muted/20 transition-colors',
                            idx === 1 && 'bg-info/5' /* highlight row like in Image 2 */
                          )}
                        >
                          {/* Toggle Switch */}
                          <td className="p-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggleAd(ad)}
                              className={cn(
                                'w-10 h-5 flex items-center rounded-full p-0.5 transition-colors cursor-pointer mx-auto',
                                isActive ? 'bg-info' : 'bg-muted-foreground/30'
                              )}
                              title={isActive ? 'Nhấn để tắt quảng cáo' : 'Nhấn để bật quảng cáo'}
                            >
                              <div
                                className={cn(
                                  'bg-white w-4 h-4 rounded-full shadow-md transform transition-transform',
                                  isActive ? 'translate-x-5' : 'translate-x-0'
                                )}
                              />
                            </button>
                          </td>

                          {/* Thumbnail */}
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
                                  <div className="w-12 h-12 rounded bg-muted/60 border border-border/80 flex items-center justify-center text-muted-foreground mx-auto">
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

                          {/* Ad & Product info */}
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
                            {ad.body && (
                              <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5 max-w-md">
                                {ad.body}
                              </p>
                            )}
                            <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-2 mt-1">
                              <span className="font-mono text-info font-medium">{ad.product_name}</span>
                              {ad.product_sku && (
                                <span className="font-mono px-1 py-0.2 rounded bg-muted text-[10px]">
                                  SKU: {ad.product_sku}
                                </span>
                              )}
                              {ad.product_price && (
                                <span className="font-mono text-emerald-400 font-medium">
                                  {money(ad.product_price, 'VND')}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Delivery Status */}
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
                              {ad.delivery_status}
                            </span>
                          </td>

                          {/* Adset Name */}
                          <td className="p-3 text-xs text-muted-foreground font-mono">
                            {ad.adset_name || 'H.derma Offers'}
                          </td>

                          {/* Budget */}
                          <td className="p-3 text-xs text-muted-foreground font-mono">
                            Dùng ngân sách nhóm QC
                          </td>

                          {/* Actions */}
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
                                onClick={() => setSelectedMetaItem({ kind: 'ad', data: ad })}
                              >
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
            <div className="text-xs text-muted-foreground flex items-center justify-between">
              <span>Kết quả từ {filteredAds.length} quảng cáo</span>
              <span>Lượt click / chi phí được cập nhật từ Meta Ads Manager</span>
            </div>
          </div>
        )}
      </div>

      {!context?.teams?.length && (
        <p role="status" className="text-xs text-muted-foreground">
          Chưa được phân công Team. Liên hệ Marketing Manager.
        </p>
      )}

      {/* CREATE CAMPAIGN MODAL */}
      {creating && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create New Campaign"
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-4"
        >
          <form onSubmit={create} className="w-full max-w-lg space-y-4 rounded-xl border border-border bg-card p-6 shadow-xl">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Plus className="h-5 w-5 text-info" />
              Tạo Chiến Dịch Mới (Meta Ads Sync)
            </h2>
            <label className="block text-sm font-medium">
              Tên chiến dịch
              <input
                required
                maxLength={120}
                className={cn(field, 'mt-1')}
                value={draft.name}
                onChange={(e) => change('name', e.target.value)}
                placeholder="VD: H.derma Special Offers 2026"
              />
            </label>
            <label className="block text-sm font-medium">
              Mục tiêu chiến dịch (Meta Ads Objective)
              <select
                className={cn(field, 'mt-1')}
                value={draft.objective}
                onChange={(e) => change('objective', e.target.value)}
              >
                <option value="OUTCOME_SALES">OUTCOME_SALES (Doanh số / Chuyển đổi)</option>
                <option value="OUTCOME_TRAFFIC">OUTCOME_TRAFFIC (Lưu lượng truy cập)</option>
                <option value="OUTCOME_LEADS">OUTCOME_LEADS (Khách hàng tiềm năng)</option>
                <option value="OUTCOME_ENGAGEMENT">OUTCOME_ENGAGEMENT (Tương tác)</option>
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium">
                Ngân sách dự kiến (VND)
                <input
                  required
                  type="number"
                  min="1000"
                  max="1000000000"
                  step="1000"
                  className={cn(field, 'mt-1')}
                  value={draft.budget}
                  onChange={(e) => change('budget', e.target.value)}
                  placeholder="120000"
                />
              </label>
              <label className="block text-sm font-medium">
                Đơn vị tiền tệ
                <select className={cn(field, 'mt-1')} value={draft.currency} onChange={(e) => change('currency', e.target.value)}>
                  <option>VND</option>
                  <option>USD</option>
                </select>
              </label>
            </div>
            {context?.teams?.length ? (
              <label className="block text-sm font-medium">
                Phân công Team phụ trách
                <select required className={cn(field, 'mt-1')} value={draft.teamId} onChange={(e) => change('teamId', e.target.value)}>
                  {context?.teams?.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <fieldset>
              <legend className="text-sm font-medium">Kênh quảng cáo</legend>
              <div className="flex gap-4 mt-1.5">
                {['Meta', 'Google Ads', 'TikTok'].map((channel) => (
                  <label key={channel} className="inline-flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={draft.channels.includes(channel)}
                      onChange={(e) =>
                        change(
                          'channels',
                          e.target.checked
                            ? [...draft.channels, channel]
                            : draft.channels.filter((c) => c !== channel)
                        )
                      }
                    />
                    {channel}
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="text-xs text-muted-foreground">
              Chiến dịch sẽ được tạo trực tiếp trên Meta Marketing API và lưu trong phân cấp hệ thống CastraVision.
            </p>
            {action.error && <p role="alert" className="text-destructive text-sm">{action.error}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" disabled={action.busy} onClick={() => setCreating(false)}>
                Hủy
              </Button>
              <Button disabled={action.busy || !draft.channels.length || !draft.name}>
                Tạo chiến dịch
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* META ITEM DETAILS MODAL */}
      {selectedMetaItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Meta Item Details"
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-4"
        >
          <div className="w-full max-w-lg space-y-4 rounded-xl border border-border bg-card p-6 shadow-xl">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Layers className="h-5 w-5 text-info" />
              Chi Tiết Phân Cấp Meta Ads
            </h2>
            {selectedMetaItem.kind === 'campaign' && (
              <div className="space-y-2 text-sm">
                <p><strong>Tên chiến dịch:</strong> {selectedMetaItem.data.campaign_name}</p>
                <p><strong>ID:</strong> <span className="font-mono">{selectedMetaItem.data.campaign_id}</span></p>
                <p><strong>Trạng thái:</strong> {selectedMetaItem.data.status} ({selectedMetaItem.data.delivery_status})</p>
                <p><strong>Ngân sách:</strong> {money(selectedMetaItem.data.budget || selectedMetaItem.data.daily_budget || 0, 'VND')}</p>
                <p><strong>Số nhóm quảng cáo:</strong> {selectedMetaItem.data.adsets?.length || 0}</p>
              </div>
            )}
            {selectedMetaItem.kind === 'adset' && (
              <div className="space-y-2 text-sm">
                <p><strong>Tên nhóm QC:</strong> {selectedMetaItem.data.adset_name}</p>
                <p><strong>Thuộc chiến dịch:</strong> {selectedMetaItem.data.campaign_name || selectedMetaItem.data.campaign_id}</p>
                <p><strong>Trạng thái:</strong> {selectedMetaItem.data.status}</p>
                <p><strong>Ngân sách ngày:</strong> {money(selectedMetaItem.data.daily_budget || 0, 'VND')}</p>
                <p><strong>Số quảng cáo con:</strong> {selectedMetaItem.data.ads?.length || 0}</p>
              </div>
            )}
            {selectedMetaItem.kind === 'ad' && (
              <div className="space-y-3 text-sm">
                {(() => {
                  const detailImageUrl = typeof resolveAdPreviewImage === 'function' ? resolveAdPreviewImage(selectedMetaItem.data) : selectedMetaItem.data.image_url
                  return detailImageUrl ? (
                    <img
                      src={detailImageUrl}
                      alt={selectedMetaItem.data.ad_name}
                      className="w-full h-44 object-cover rounded-lg border border-border"
                    />
                  ) : null
                })()}
                <p><strong>Tên quảng cáo:</strong> {selectedMetaItem.data.ad_name}</p>
                <p><strong>Sản phẩm:</strong> <span className="text-info font-medium">{selectedMetaItem.data.product_name}</span></p>
                <p><strong>Mã SKU:</strong> <span className="font-mono">{selectedMetaItem.data.product_sku}</span></p>
                <p><strong>Giá bán:</strong> <span className="font-mono text-emerald-400">{money(selectedMetaItem.data.product_price || 0, 'VND')}</span></p>
                <p><strong>Trạng thái phân phối:</strong> {selectedMetaItem.data.delivery_status} ({selectedMetaItem.data.status})</p>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button
                variant="outline"
                className="gap-1.5 text-info"
                onClick={() => {
                  setSelectedMetaItem(null)
                  setShowMetaHierarchy(true)
                }}
              >
                <FolderTree className="h-4 w-4" />
                Mở phân cấp đầy đủ
              </Button>
              <Button variant="outline" onClick={() => setSelectedMetaItem(null)}>
                Đóng
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* INTERNAL CAMPAIGN DETAILS MODAL */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Campaign Details"
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-4"
        >
          <WorkflowPanel title={selected.name}>
            <p>Nhóm: {selected.team_name}</p>
            <p>Ngân sách: {money(selected.budget, selected.currency)}</p>
            <p>Trạng thái: {selected.status}</p>
            <p>Kênh: {selected.channels.join(', ')}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => {
                  setPage?.('performance', selected.id)
                  setSelected(null)
                }}
              >
                View Analytics
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setTaskCampaign(selected.id)
                  setShowTasks(true)
                  setSelected(null)
                }}
              >
                Giao việc cho chiến dịch
              </Button>
              <Button
                variant="outline"
                className="gap-1.5 text-info"
                onClick={() => {
                  setShowMetaHierarchy(true)
                  setSelected(null)
                }}
              >
                <Layers className="h-4 w-4" /> Phân cấp Meta Ads
              </Button>
              <Button variant="outline" onClick={() => setSelected(null)}>
                Đóng
              </Button>
            </div>
          </WorkflowPanel>
        </div>
      )}

      {/* Comprehensive 3-Level Meta Ads Hierarchy Modal */}
      <MetaAdsHierarchyModal
        isOpen={showMetaHierarchy}
        onClose={() => setShowMetaHierarchy(false)}
        canManageCampaignsAndBudget={canManageCampaignsAndBudget}
      />
      {/* Meta Creative Video & Image Preview Modal */}
      <MetaCreativePreviewModal item={previewMediaItem} onClose={() => setPreviewMediaItem(null)} />
    </div>
  )
}
