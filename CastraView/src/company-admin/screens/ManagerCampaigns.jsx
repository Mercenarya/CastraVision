import { useState, useEffect, useCallback } from 'react'
import { usePersistedState } from '@/lib/browserCache'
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
import { money } from '@/services/leaderWorkflowContract'
import { downloadCsv } from '@/services/leaderWorkflow'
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
  createMetaAdSet,
  createMetaAd,
} from '@/services/metaAdsService'

const field = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm'

export default function ManagerCampaigns({ onNavigate: _onNavigate, user: _user }) {
  // Tabs: 'meta-campaigns' | 'meta-adsets' | 'meta-ads'
  const [activeTab, setActiveTab] = usePersistedState('managerCampaigns:activeTab', 'meta-campaigns')

  // Search and status filter
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = usePersistedState('managerCampaigns:statusFilter', 'ALL')

  // Cascading Hierarchy Navigation State
  const [selectedCampaignId, setSelectedCampaignId] = useState(null)
  const [selectedCampaignName, setSelectedCampaignName] = useState('')
  const [selectedAdSetId, setSelectedAdSetId] = useState(null)
  const [selectedAdSetName, setSelectedAdSetName] = useState('')
  const [mediaFilter, setMediaFilter] = useState('ALL') // 'ALL' | 'VIDEO' | 'IMAGE'
  const [previewMediaItem, setPreviewMediaItem] = useState(null)

  // Live Meta Ads data
  const [metaData, setMetaData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [successMsg, setSuccessMsg] = useState(null)

  // Modals & Panels
  const [creatingCampaign, setCreatingCampaign] = useState(false)
  const [creatingAdSet, setCreatingAdSet] = useState(false)
  const [creatingAd, setCreatingAd] = useState(false)
  const [selectedItem, setSelectedItem] = useState(null)
  const [showHierarchyModal, setShowHierarchyModal] = useState(false)

  // Drafts
  const [campaignDraft, setCampaignDraft] = useState({
    name: '',
    objective: 'OUTCOME_SALES',
    budget: '120000',
    currency: 'VND',
    status: 'ACTIVE',
  })

  const [adsetDraft, setAdsetDraft] = useState({
    campaignId: '',
    name: '',
    dailyBudget: '35000',
    targeting: 'Toàn quốc (VN) | Tuổi: 18 - 65',
    status: 'ACTIVE',
  })

  const [adDraft, setAdDraft] = useState({
    adsetId: '',
    name: '',
    productName: '',
    productSku: '',
    productPrice: '450000',
    imageUrl: '',
    status: 'ACTIVE',
  })

  // Fetch data
  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await getMetaHierarchy({ status: statusFilter })
      if (res.status === 'success') {
        setMetaData(res)
      } else {
        setError(res.diagnostic_message || 'Không thể tải dữ liệu phân cấp Meta Ads.')
      }
    } catch (err) {
      setError(err.message || 'Lỗi kết nối Meta Marketing API.')
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  function showNotification(msg) {
    setSuccessMsg(msg)
    setTimeout(() => setSuccessMsg(null), 4000)
  }

  // Toggle handlers
  async function handleToggleCampaign(camp) {
    const newStatus = camp.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE'
    try {
      await updateMetaCampaignStatus(camp.campaign_id, newStatus)
      showNotification(`Đã ${newStatus === 'ACTIVE' ? 'Bật' : 'Tắt'} chiến dịch "${camp.campaign_name}".`)
      fetchData()
    } catch (err) {
      setError('Lỗi cập nhật trạng thái chiến dịch: ' + err.message)
    }
  }

  async function handleToggleAdSet(adset) {
    const newStatus = adset.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE'
    try {
      await updateMetaAdSetStatus(adset.adset_id, newStatus)
      showNotification(`Đã ${newStatus === 'ACTIVE' ? 'Bật' : 'Tắt'} nhóm QC "${adset.adset_name}".`)
      fetchData()
    } catch (err) {
      setError('Lỗi cập nhật trạng thái nhóm QC: ' + err.message)
    }
  }

  async function handleToggleAd(ad) {
    const newStatus = ad.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE'
    try {
      await updateMetaAdStatus(ad.ad_id, newStatus)
      showNotification(`Đã ${newStatus === 'ACTIVE' ? 'Bật' : 'Tắt'} quảng cáo "${ad.ad_name}".`)
      fetchData()
    } catch (err) {
      setError('Lỗi cập nhật trạng thái quảng cáo: ' + err.message)
    }
  }

  async function handleDeleteCampaign(camp) {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa chiến dịch "${camp.campaign_name}"?`)) return
    try {
      await deleteMetaCampaign(camp.campaign_id)
      showNotification(`Đã xóa thành công chiến dịch "${camp.campaign_name}".`)
      fetchData()
    } catch (err) {
      setError('Lỗi xóa chiến dịch: ' + err.message)
    }
  }

  // Create Handlers
  async function handleCreateCampaign(e) {
    e.preventDefault()
    try {
      await createMetaCampaign({
        name: campaignDraft.name,
        objective: campaignDraft.objective,
        budget: Number(campaignDraft.budget),
        status: campaignDraft.status,
      })
      setCreatingCampaign(false)
      setCampaignDraft({ name: '', objective: 'OUTCOME_SALES', budget: '120000', currency: 'VND', status: 'ACTIVE' })
      showNotification('Đã tạo mới chiến dịch thành công trên Meta Ads!')
      fetchData()
    } catch (err) {
      setError('Lỗi tạo chiến dịch: ' + err.message)
    }
  }

  async function handleCreateAdSet(e) {
    e.preventDefault()
    try {
      await createMetaAdSet({
        campaign_id: adsetDraft.campaignId || metaData?.campaigns?.[0]?.campaign_id,
        name: adsetDraft.name,
        daily_budget: Number(adsetDraft.dailyBudget),
        targeting_summary: adsetDraft.targeting,
        status: adsetDraft.status,
      })
      setCreatingAdSet(false)
      setAdsetDraft({ campaignId: '', name: '', dailyBudget: '35000', targeting: 'Toàn quốc (VN) | Tuổi: 18 - 65', status: 'ACTIVE' })
      showNotification('Đã tạo nhóm quảng cáo mới thành công!')
      fetchData()
    } catch (err) {
      setError('Lỗi tạo nhóm QC: ' + err.message)
    }
  }

  async function handleCreateAd(e) {
    e.preventDefault()
    try {
      await createMetaAd({
        adset_id: adDraft.adsetId || metaData?.flat_adsets?.[0]?.adset_id,
        name: adDraft.name,
        product_name: adDraft.productName,
        product_sku: adDraft.productSku,
        product_price: Number(adDraft.productPrice),
        image_url: adDraft.imageUrl,
        status: adDraft.status,
      })
      setCreatingAd(false)
      setAdDraft({ adsetId: '', name: '', productName: '', productSku: '', productPrice: '450000', imageUrl: '', status: 'ACTIVE' })
      showNotification('Đã tạo quảng cáo và liên kết sản phẩm thành công!')
      fetchData()
    } catch (err) {
      setError('Lỗi tạo quảng cáo: ' + err.message)
    }
  }

  // Export CSV
  function handleExportCsv() {
    if (activeTab === 'meta-campaigns' && metaData?.campaigns) {
      downloadCsv(
        'meta_campaigns_manager.csv',
        ['ID', 'Tên Chiến dịch', 'Mục tiêu', 'Ngân sách (VND)', 'Trạng thái', 'Phân phối', 'Nhóm QC'],
        metaData.campaigns.map((c) => [
          c.campaign_id,
          c.campaign_name,
          c.objective,
          c.budget,
          c.status,
          c.delivery_status,
          c.adsets?.length || 0,
        ])
      )
    } else if (activeTab === 'meta-adsets' && metaData?.flat_adsets) {
      downloadCsv(
        'meta_adsets_manager.csv',
        ['ID', 'Tên Nhóm QC', 'Chiến dịch', 'Ngân sách ngày (VND)', 'Trạng thái', 'Quảng cáo con'],
        metaData.flat_adsets.map((as) => [
          as.adset_id,
          as.adset_name,
          as.campaign_name || as.campaign_id,
          as.daily_budget,
          as.status,
          as.ads?.length || 0,
        ])
      )
    } else if (activeTab === 'meta-ads' && metaData?.flat_ads) {
      downloadCsv(
        'meta_ads_manager.csv',
        ['ID', 'Tên Quảng cáo', 'Sản phẩm', 'Mã SKU', 'Giá bán (VND)', 'Nhóm QC', 'Trạng thái', 'Phân phối'],
        metaData.flat_ads.map((a) => [
          a.ad_id,
          a.ad_name,
          a.product_name,
          a.product_sku,
          a.product_price,
          a.adset_name,
          a.status,
          a.delivery_status,
        ])
      )
    }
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

  // Filtered lists with cascading hierarchy support
  const filteredCampaigns = (metaData?.campaigns || []).filter((c) => {
    const matchSearch = !search || c.campaign_name.toLowerCase().includes(search.toLowerCase())
    return matchSearch
  })

  const filteredAdSets = (metaData?.flat_adsets || []).filter((as) => {
    const matchSearch =
      !search ||
      as.adset_name.toLowerCase().includes(search.toLowerCase()) ||
      (as.campaign_name && as.campaign_name.toLowerCase().includes(search.toLowerCase()))
    const matchCamp = !selectedCampaignId || as.campaign_id === selectedCampaignId
    return matchSearch && matchCamp
  })

  const filteredAds = (metaData?.flat_ads || []).filter((ad) => {
    const matchSearch =
      !search ||
      ad.ad_name.toLowerCase().includes(search.toLowerCase()) ||
      (ad.product_name && ad.product_name.toLowerCase().includes(search.toLowerCase())) ||
      (ad.product_sku && ad.product_sku.toLowerCase().includes(search.toLowerCase()))
    const matchCamp = !selectedCampaignId || ad.campaign_id === selectedCampaignId
    const matchAdSet = !selectedAdSetId || ad.adset_id === selectedAdSetId
    const matchMedia =
      mediaFilter === 'ALL' ||
      (mediaFilter === 'VIDEO' && (ad.media_type === 'video' || !!ad.video_url || !!ad.embed_html)) ||
      (mediaFilter === 'IMAGE' && (ad.media_type === 'image' || (!ad.video_url && !ad.embed_html)))
    return matchSearch && matchCamp && matchAdSet && matchMedia
  })

  const summary = metaData?.summary || {}

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Quản trị Chiến dịch, Nhóm QC & Quảng cáo
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-info/15 text-info border border-info/30">
              Meta Ads Live Sync
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Đồng bộ dữ liệu thời gian thực tài khoản <strong className="text-foreground">{metaData?.account_name || (error ? 'Chưa kết nối Meta Ads' : 'Chưa cấu hình tài khoản Meta Ads')}</strong> ở mọi chế độ trạng thái.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            className="gap-2 text-info border-info/40 hover:bg-info/10"
            onClick={() => setShowHierarchyModal(true)}
          >
            <FolderTree className="h-4 w-4" /> Cây phân cấp
          </Button>
          <Button variant="outline" className="gap-2" onClick={fetchData} disabled={loading}>
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin text-info')} />
            Đồng bộ Meta
          </Button>
          <Button onClick={() => setCreatingCampaign(true)} className="gap-1.5">
            <Plus className="h-4 w-4" /> Tạo chiến dịch mới
          </Button>
        </div>
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-sm">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Status Metric Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-xs text-muted-foreground">Tổng chiến dịch</span>
          <p className="text-2xl font-bold font-mono">{summary.total_campaigns ?? 0}</p>
          <span className="text-[11px] text-info">Toàn quyền Workspace (tất cả chiến dịch)</span>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-1">
          <span className="text-xs text-emerald-400">Đang chạy (Active)</span>
          <p className="text-2xl font-bold font-mono text-emerald-400">{summary.active_campaigns ?? 3}</p>
          <span className="text-[11px] text-muted-foreground">Tự động tối ưu</span>
        </div>
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-1">
          <span className="text-xs text-amber-400">Bản nháp (Draft)</span>
          <p className="text-2xl font-bold font-mono text-amber-400">{summary.draft_campaigns ?? 1}</p>
          <span className="text-[11px] text-muted-foreground">Đang thiết lập</span>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-xs text-muted-foreground">Đang tắt (Paused)</span>
          <p className="text-2xl font-bold font-mono text-muted-foreground">{summary.paused_campaigns ?? 5}</p>
          <span className="text-[11px] text-muted-foreground">Tạm dừng chi tiêu</span>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-xs text-muted-foreground">Nhóm quảng cáo</span>
          <p className="text-2xl font-bold font-mono text-info">{summary.total_adsets ?? 5}</p>
          <span className="text-[11px] text-muted-foreground">Targeting Audiences</span>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <span className="text-xs text-muted-foreground">Quảng cáo & SP</span>
          <p className="text-2xl font-bold font-mono text-violet-400">{summary.total_ads ?? 7}</p>
          <span className="text-[11px] text-muted-foreground">Sản phẩm liên kết</span>
        </div>
      </div>

      {/* Main Content Box */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-5">
        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between border-b border-border/80 pb-3 gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={cn(
                'px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer',
                activeTab === 'meta-campaigns'
                  ? 'bg-info text-info-foreground shadow-sm'
                  : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
              onClick={() => setActiveTab('meta-campaigns')}
            >
              <Radio className="h-3.5 w-3.5" />
              Chiến dịch ({summary.total_campaigns ?? 11})
            </button>

            <button
              type="button"
              className={cn(
                'px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer',
                activeTab === 'meta-adsets'
                  ? 'bg-info text-info-foreground shadow-sm'
                  : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
              onClick={() => setActiveTab('meta-adsets')}
            >
              <Layers className="h-3.5 w-3.5" />
              Nhóm quảng cáo ({summary.total_adsets ?? 5})
            </button>

            <button
              type="button"
              className={cn(
                'px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer',
                activeTab === 'meta-ads'
                  ? 'bg-info text-info-foreground shadow-sm'
                  : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
              onClick={() => setActiveTab('meta-ads')}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Quảng cáo & Sản phẩm ({summary.total_ads ?? 7})
            </button>
          </div>

          <div className="flex items-center gap-2">
            {activeTab === 'meta-adsets' && (
              <Button size="sm" variant="outline" onClick={() => setCreatingAdSet(true)} className="gap-1.5 text-xs">
                <Plus className="h-3.5 w-3.5" /> Thêm nhóm QC
              </Button>
            )}
            {activeTab === 'meta-ads' && (
              <Button size="sm" variant="outline" onClick={() => setCreatingAd(true)} className="gap-1.5 text-xs">
                <Plus className="h-3.5 w-3.5" /> Thêm quảng cáo
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={handleExportCsv} className="gap-1.5 text-xs">
              <ExternalLink className="h-3.5 w-3.5" /> Xuất CSV
            </Button>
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

        {/* Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <input
              placeholder={
                activeTab === 'meta-ads'
                  ? 'Tìm theo tên quảng cáo, SKU, sản phẩm…'
                  : activeTab === 'meta-adsets'
                  ? 'Tìm theo tên nhóm quảng cáo…'
                  : 'Tìm theo tên chiến dịch…'
              }
              className={cn(field, 'max-w-xs')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              className={cn(field, 'max-w-[200px]')}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">Tất cả trạng thái (All)</option>
              <option value="ACTIVE">Đang chạy / Bật (Active)</option>
              <option value="PAUSED">Đang tắt / Tạm dừng (Paused)</option>
              <option value="DRAFT">Bản nháp (Draft)</option>
              <option value="ARCHIVED">Đã lưu trữ (Archived)</option>
              <option value="COMPLETED">Hoàn thành (Completed)</option>
            </select>
          </div>

          <div className="text-xs text-muted-foreground font-mono">
            Hiển thị: <strong>{activeTab === 'meta-campaigns' ? filteredCampaigns.length : activeTab === 'meta-adsets' ? filteredAdSets.length : filteredAds.length}</strong> mục
          </div>
        </div>

        {/* =========================================================================
            TAB 1: CAMPAIGNS (FULL LIST ACROSS ALL STATUSES)
           ========================================================================= */}
        {activeTab === 'meta-campaigns' && (
          <div className="space-y-4">
            {loading ? (
              <div className="py-12 text-center text-muted-foreground flex items-center justify-center gap-2">
                <RefreshCw className="h-5 w-5 animate-spin text-info" />
                Đang tải danh sách chiến dịch Meta Ads...
              </div>
            ) : filteredCampaigns.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">Không tìm thấy chiến dịch nào.</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/40 font-semibold text-muted-foreground">
                    <tr>
                      <th className="p-3 w-16 text-center">Bật/Tắt</th>
                      <th className="p-3">Chiến dịch Meta</th>
                      <th className="p-3">Mục tiêu</th>
                      <th className="p-3">Ngân sách</th>
                      <th className="p-3">Trạng thái phân phối</th>
                      <th className="p-3 text-center">Nhóm QC</th>
                      <th className="p-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredCampaigns.map((camp) => {
                      const isActive = camp.status === 'ACTIVE'
                      const isDraft = camp.status === 'DRAFT' || camp.delivery_status === 'Bản nháp'
                      const isArchived = camp.status === 'ARCHIVED'
                      const isCompleted = camp.status === 'COMPLETED'

                      return (
                        <tr key={camp.campaign_id} className="hover:bg-muted/20 transition-colors">
                          <td className="p-3 text-center">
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
                          </td>

                          <td className="p-3">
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
                              <span className="text-info">Meta Marketing API</span>
                            </div>
                          </td>

                          <td className="p-3 text-xs font-mono text-muted-foreground">{camp.objective}</td>

                          <td className="p-3 font-mono font-medium">
                            {money(camp.budget || camp.daily_budget || 0, 'VND')}
                          </td>

                          <td className="p-3">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium',
                                isActive
                                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                  : isDraft
                                  ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                  : isArchived
                                  ? 'bg-slate-500/15 text-slate-400 border border-slate-500/30'
                                  : isCompleted
                                  ? 'bg-violet-500/15 text-violet-400 border border-violet-500/30'
                                  : 'bg-muted text-muted-foreground border border-border'
                              )}
                            >
                              <span
                                className={cn(
                                  'h-1.5 w-1.5 rounded-full',
                                  isActive
                                    ? 'bg-emerald-400'
                                    : isDraft
                                    ? 'bg-amber-400'
                                    : isArchived
                                    ? 'bg-slate-400'
                                    : isCompleted
                                    ? 'bg-violet-400'
                                    : 'bg-muted-foreground'
                                )}
                              />
                              {camp.delivery_status || (isActive ? 'Đang chạy' : 'Đang tắt')}
                            </span>
                          </td>

                          <td className="p-3 text-center font-mono">
                            <span className="px-2 py-0.5 rounded bg-muted text-xs">
                              {camp.adsets?.length || 0}
                            </span>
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
                              >
                                Chi tiết
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-destructive hover:bg-destructive/10"
                                onClick={() => handleDeleteCampaign(camp)}
                                title="Xóa chiến dịch"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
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
            TAB 2: AD SETS
           ========================================================================= */}
        {activeTab === 'meta-adsets' && (
          <div className="space-y-4">
            {filteredAdSets.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">Không tìm thấy nhóm quảng cáo nào.</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/40 font-semibold text-muted-foreground">
                    <tr>
                      <th className="p-3 w-16 text-center">Bật/Tắt</th>
                      <th className="p-3">Nhóm quảng cáo</th>
                      <th className="p-3">Thuộc Chiến dịch</th>
                      <th className="p-3">Ngân sách ngày</th>
                      <th className="p-3">Nhắm mục tiêu (Targeting)</th>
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

                          <td className="p-3 text-xs text-muted-foreground font-mono">
                            {as.campaign_name || as.campaign_id}
                          </td>

                          <td className="p-3 font-mono font-medium">
                            {as.daily_budget ? money(as.daily_budget, 'VND') : 'Theo ngân sách chiến dịch'}
                          </td>

                          <td className="p-3 text-xs text-muted-foreground max-w-xs truncate">
                            {as.targeting_summary || 'Việt Nam · 18 - 65'}
                          </td>

                          <td className="p-3">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium',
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
                                onClick={() => setSelectedItem({ kind: 'adset', data: as })}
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
            TAB 3: ADS & LINKED PRODUCTS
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

            {filteredAds.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">Không tìm thấy quảng cáo nào phù hợp.</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/40 font-semibold text-muted-foreground">
                    <tr>
                      <th className="p-3 w-16 text-center">Bật/Tắt</th>
                      <th className="p-3 w-20 text-center">Phương tiện</th>
                      <th className="p-3">Quảng cáo & Nội dung</th>
                      <th className="p-3">Trạng thái phân phối</th>
                      <th className="p-3">Thuộc Nhóm QC</th>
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
                        <tr key={ad.ad_id || idx} className="hover:bg-muted/20 transition-colors">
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
                                  <div className="w-12 h-12 rounded-lg bg-muted/60 border border-border flex items-center justify-center text-muted-foreground">
                                    <ImageIcon className="h-5 w-5" />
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
                            {ad.body && (
                              <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5 max-w-md">
                                {ad.body}
                              </p>
                            )}
                            <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-2 mt-1">
                              <span className="font-mono text-info font-medium">{ad.product_name}</span>
                              {ad.product_sku && (
                                <span className="font-mono px-1.5 py-0.2 rounded bg-muted text-[10px]">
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

                          <td className="p-3 text-xs text-muted-foreground font-mono">
                            {ad.adset_name || 'H.derma Offers'}
                          </td>

                          <td className="p-3 text-xs text-muted-foreground font-mono">
                            Dùng ngân sách nhóm QC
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
                                onClick={() => setSelectedItem({ kind: 'ad', data: ad })}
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
      </div>

      {/* MODAL: CREATE CAMPAIGN */}
      {creatingCampaign && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-4"
        >
          <form
            onSubmit={handleCreateCampaign}
            className="w-full max-w-lg space-y-4 rounded-xl border border-border bg-card p-6 shadow-xl"
          >
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Plus className="h-5 w-5 text-info" /> Tạo Chiến Dịch Mới (Manager)
            </h2>
            <label className="block text-sm font-medium">
              Tên chiến dịch
              <input
                required
                className={cn(field, 'mt-1')}
                value={campaignDraft.name}
                onChange={(e) => setCampaignDraft({ ...campaignDraft, name: e.target.value })}
                placeholder="VD: H.derma Holiday Campaign 2026"
              />
            </label>
            <label className="block text-sm font-medium">
              Mục tiêu chiến dịch (Meta Objective)
              <select
                className={cn(field, 'mt-1')}
                value={campaignDraft.objective}
                onChange={(e) => setCampaignDraft({ ...campaignDraft, objective: e.target.value })}
              >
                <option value="OUTCOME_SALES">OUTCOME_SALES (Doanh số & Đơn hàng)</option>
                <option value="OUTCOME_TRAFFIC">OUTCOME_TRAFFIC (Lưu lượng truy cập)</option>
                <option value="OUTCOME_LEADS">OUTCOME_LEADS (Khách hàng tiềm năng)</option>
                <option value="OUTCOME_ENGAGEMENT">OUTCOME_ENGAGEMENT (Tương tác)</option>
                <option value="OUTCOME_AWARENESS">OUTCOME_AWARENESS (Nhận diện thương hiệu)</option>
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium">
                Ngân sách chiến dịch (VND)
                <input
                  required
                  type="number"
                  min="1000"
                  step="1000"
                  className={cn(field, 'mt-1')}
                  value={campaignDraft.budget}
                  onChange={(e) => setCampaignDraft({ ...campaignDraft, budget: e.target.value })}
                />
              </label>
              <label className="block text-sm font-medium">
                Trạng thái ban đầu
                <select
                  className={cn(field, 'mt-1')}
                  value={campaignDraft.status}
                  onChange={(e) => setCampaignDraft({ ...campaignDraft, status: e.target.value })}
                >
                  <option value="ACTIVE">Hoạt động (Active)</option>
                  <option value="PAUSED">Tạm dừng (Paused)</option>
                  <option value="DRAFT">Bản nháp (Draft)</option>
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setCreatingCampaign(false)}>
                Hủy
              </Button>
              <Button disabled={!campaignDraft.name}>Tạo chiến dịch</Button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: CREATE ADSET */}
      {creatingAdSet && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-4"
        >
          <form
            onSubmit={handleCreateAdSet}
            className="w-full max-w-lg space-y-4 rounded-xl border border-border bg-card p-6 shadow-xl"
          >
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Layers className="h-5 w-5 text-info" /> Tạo Nhóm Quảng Cáo Mới
            </h2>
            <label className="block text-sm font-medium">
              Thuộc chiến dịch
              <select
                className={cn(field, 'mt-1')}
                value={adsetDraft.campaignId}
                onChange={(e) => setAdsetDraft({ ...adsetDraft, campaignId: e.target.value })}
              >
                {metaData?.campaigns?.map((c) => (
                  <option key={c.campaign_id} value={c.campaign_id}>
                    {c.campaign_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium">
              Tên nhóm quảng cáo
              <input
                required
                className={cn(field, 'mt-1')}
                value={adsetDraft.name}
                onChange={(e) => setAdsetDraft({ ...adsetDraft, name: e.target.value })}
                placeholder="VD: H.derma Anti-Aging Audience 25-45"
              />
            </label>
            <label className="block text-sm font-medium">
              Ngân sách ngày (VND)
              <input
                required
                type="number"
                min="1000"
                step="1000"
                className={cn(field, 'mt-1')}
                value={adsetDraft.dailyBudget}
                onChange={(e) => setAdsetDraft({ ...adsetDraft, dailyBudget: e.target.value })}
              />
            </label>
            <label className="block text-sm font-medium">
              Nhắm mục tiêu (Targeting Summary)
              <input
                className={cn(field, 'mt-1')}
                value={adsetDraft.targeting}
                onChange={(e) => setAdsetDraft({ ...adsetDraft, targeting: e.target.value })}
              />
            </label>
            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setCreatingAdSet(false)}>
                Hủy
              </Button>
              <Button disabled={!adsetDraft.name}>Tạo nhóm QC</Button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: CREATE AD */}
      {creatingAd && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-4"
        >
          <form
            onSubmit={handleCreateAd}
            className="w-full max-w-lg space-y-4 rounded-xl border border-border bg-card p-6 shadow-xl"
          >
            <h2 className="text-xl font-bold flex items-center gap-2">
              <ImageIcon className="h-5 w-5 text-info" /> Tạo Quảng Cáo & Liên Kết Sản Phẩm
            </h2>
            <label className="block text-sm font-medium">
              Thuộc nhóm quảng cáo
              <select
                className={cn(field, 'mt-1')}
                value={adDraft.adsetId}
                onChange={(e) => setAdDraft({ ...adDraft, adsetId: e.target.value })}
              >
                {metaData?.flat_adsets?.map((as) => (
                  <option key={as.adset_id} value={as.adset_id}>
                    {as.adset_name} ({as.campaign_name})
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium">
              Tên quảng cáo
              <input
                required
                className={cn(field, 'mt-1')}
                value={adDraft.name}
                onChange={(e) => setAdDraft({ ...adDraft, name: e.target.value })}
                placeholder="VD: Enzyme Biotics Peel - Banner Feed"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium">
                Tên sản phẩm
                <input
                  required
                  className={cn(field, 'mt-1')}
                  value={adDraft.productName}
                  onChange={(e) => setAdDraft({ ...adDraft, productName: e.target.value })}
                  placeholder="VD: Kem Dưỡng H.derma"
                />
              </label>
              <label className="block text-sm font-medium">
                Mã SKU
                <input
                  required
                  className={cn(field, 'mt-1')}
                  value={adDraft.productSku}
                  onChange={(e) => setAdDraft({ ...adDraft, productSku: e.target.value })}
                  placeholder="HD-SERUM-30ML"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium">
                Giá bán (VND)
                <input
                  required
                  type="number"
                  className={cn(field, 'mt-1')}
                  value={adDraft.productPrice}
                  onChange={(e) => setAdDraft({ ...adDraft, productPrice: e.target.value })}
                />
              </label>
              <label className="block text-sm font-medium">
                Trạng thái ban đầu
                <select
                  className={cn(field, 'mt-1')}
                  value={adDraft.status}
                  onChange={(e) => setAdDraft({ ...adDraft, status: e.target.value })}
                >
                  <option value="ACTIVE">Hoạt động (Active)</option>
                  <option value="PAUSED">Tạm dừng (Paused)</option>
                  <option value="DRAFT">Bản nháp (Draft)</option>
                </select>
              </label>
            </div>
            <label className="block text-sm font-medium">
              URL hình ảnh sản phẩm / Banner
              <input
                className={cn(field, 'mt-1')}
                value={adDraft.imageUrl}
                onChange={(e) => setAdDraft({ ...adDraft, imageUrl: e.target.value })}
                placeholder="https://..."
              />
            </label>
            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setCreatingAd(false)}>
                Hủy
              </Button>
              <Button disabled={!adDraft.name || !adDraft.productName}>Tạo quảng cáo</Button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ITEM DETAILS */}
      {selectedItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-4"
        >
          <div className="w-full max-w-lg space-y-4 rounded-xl border border-border bg-card p-6 shadow-xl">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Layers className="h-5 w-5 text-info" /> Chi Tiết Phân Cấp Meta Ads
            </h2>

            {selectedItem.kind === 'campaign' && (
              <div className="space-y-2 text-sm">
                <p><strong>Tên chiến dịch:</strong> {selectedItem.data.campaign_name}</p>
                <p><strong>ID:</strong> <span className="font-mono">{selectedItem.data.campaign_id}</span></p>
                <p><strong>Mục tiêu:</strong> {selectedItem.data.objective}</p>
                <p><strong>Trạng thái:</strong> {selectedItem.data.status} ({selectedItem.data.delivery_status})</p>
                <p><strong>Ngân sách:</strong> {money(selectedItem.data.budget || 0, 'VND')}</p>
                <p><strong>Số nhóm QC con:</strong> {selectedItem.data.adsets?.length || 0}</p>
              </div>
            )}

            {selectedItem.kind === 'adset' && (
              <div className="space-y-2 text-sm">
                <p><strong>Tên nhóm QC:</strong> {selectedItem.data.adset_name}</p>
                <p><strong>ID:</strong> <span className="font-mono">{selectedItem.data.adset_id}</span></p>
                <p><strong>Thuộc chiến dịch:</strong> {selectedItem.data.campaign_name || selectedItem.data.campaign_id}</p>
                <p><strong>Ngân sách ngày:</strong> {money(selectedItem.data.daily_budget || 0, 'VND')}</p>
                <p><strong>Nhắm mục tiêu:</strong> {selectedItem.data.targeting_summary}</p>
                <p><strong>Trạng thái:</strong> {selectedItem.data.status}</p>
                <p><strong>Số quảng cáo con:</strong> {selectedItem.data.ads?.length || 0}</p>
              </div>
            )}

            {selectedItem.kind === 'ad' && (
              <div className="space-y-3 text-sm">
                {(() => {
                  const detailImageUrl = typeof resolveAdPreviewImage === 'function' ? resolveAdPreviewImage(selectedItem.data) : selectedItem.data.image_url
                  return detailImageUrl ? (
                    <img
                      src={detailImageUrl}
                      alt={selectedItem.data.ad_name}
                      className="w-full h-44 object-cover rounded-lg border border-border"
                    />
                  ) : null
                })()}
                <p><strong>Tên quảng cáo:</strong> {selectedItem.data.ad_name}</p>
                <p><strong>ID:</strong> <span className="font-mono">{selectedItem.data.ad_id}</span></p>
                <p><strong>Sản phẩm:</strong> <span className="text-info font-medium">{selectedItem.data.product_name}</span></p>
                <p><strong>Mã SKU:</strong> <span className="font-mono">{selectedItem.data.product_sku}</span></p>
                <p><strong>Giá bán:</strong> <span className="font-mono text-emerald-400">{money(selectedItem.data.product_price || 0, 'VND')}</span></p>
                <p><strong>Phân phối:</strong> {selectedItem.data.delivery_status} ({selectedItem.data.status})</p>
                <p><strong>Nhóm QC:</strong> {selectedItem.data.adset_name}</p>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button
                variant="outline"
                className="gap-1.5 text-info"
                onClick={() => {
                  setSelectedItem(null)
                  setShowHierarchyModal(true)
                }}
              >
                <FolderTree className="h-4 w-4" /> Mở cây phân cấp
              </Button>
              <Button variant="outline" onClick={() => setSelectedItem(null)}>
                Đóng
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Meta Hierarchy Modal */}
      <MetaAdsHierarchyModal isOpen={showHierarchyModal} onClose={() => setShowHierarchyModal(false)} />

      {/* Meta Creative Video & Image Preview Modal */}
      <MetaCreativePreviewModal item={previewMediaItem} onClose={() => setPreviewMediaItem(null)} />
    </div>
  )
}
