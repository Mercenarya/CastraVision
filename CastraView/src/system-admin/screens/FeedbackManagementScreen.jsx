import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MessageSquareText,
  RefreshCw,
  Search,
  Send,
  XCircle,
} from 'lucide-react'
import {
  listPlatformTroubleshootingFeedback,
  updatePlatformTroubleshootingFeedback,
} from '@/services/troubleshootingService'
import { useLanguage } from '@/hooks/useLanguage'

const STATUS_META = {
  open: {
    vi: 'Chờ xử lý',
    en: 'Open',
    className: 'bg-warning/15 text-warning border-warning/30',
  },
  in_progress: {
    vi: 'Đang xử lý',
    en: 'In Progress',
    className: 'bg-info/15 text-info border-info/30',
  },
  resolved: {
    vi: 'Đã xử lý',
    en: 'Resolved',
    className: 'bg-success/15 text-success border-success/30',
  },
  dismissed: {
    vi: 'Đã bỏ qua',
    en: 'Dismissed',
    className: 'bg-muted text-muted-foreground border-border',
  },
}

const PRIORITY_META = {
  critical: { vi: 'Nghiêm trọng', en: 'Critical', className: 'bg-destructive/15 text-destructive' },
  high: { vi: 'Cao', en: 'High', className: 'bg-warning/15 text-warning' },
  medium: { vi: 'Trung bình', en: 'Medium', className: 'bg-info/15 text-info' },
  low: { vi: 'Thấp', en: 'Low', className: 'bg-muted text-muted-foreground' },
}

const CATEGORY_LABELS = {
  bug: { vi: 'Lỗi hệ thống', en: 'System Bug' },
  improvement: { vi: 'Góp ý cải tiến', en: 'Improvement' },
  question: { vi: 'Hỗ trợ / Hỏi đáp', en: 'Support / Question' },
  other: { vi: 'Khác', en: 'Other' },
}

export function FeedbackManagementScreen({ externalSearch = '' }) {
  const { tx, language } = useLanguage()
  const locale = language === 'en' ? 'en-US' : 'vi-VN'
  const [items, setItems] = useState([])
  const [counts, setCounts] = useState({ total: 0, open: 0, in_progress: 0, resolved: 0, dismissed: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState(externalSearch)
  const [selectedId, setSelectedId] = useState('')
  const [nextStatus, setNextStatus] = useState('resolved')
  const [adminNote, setAdminNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState('')

  const loadFeedback = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await listPlatformTroubleshootingFeedback({
        status: statusFilter,
        q: searchQuery.trim(),
      })
      const loadedItems = Array.isArray(data?.items) ? data.items : []
      setItems(loadedItems)
      if (data?.counts) setCounts(data.counts)
      setSelectedId((prev) => {
        if (prev && loadedItems.some((item) => item.id === prev)) return prev
        const first = loadedItems[0]
        if (first) {
          setNextStatus(first.status === 'open' ? 'resolved' : first.status || 'resolved')
          setAdminNote(first.admin_note || '')
        }
        return first?.id || ''
      })
    } catch (err) {
      setError(err?.message || 'Không thể tải danh sách phản hồi người dùng.')
    } finally {
      setLoading(false)
    }
  }, [statusFilter, searchQuery])

  useEffect(() => {
    let active = true
    listPlatformTroubleshootingFeedback({
      status: statusFilter,
      q: searchQuery.trim(),
    })
      .then((data) => {
        if (!active) return
        const loadedItems = Array.isArray(data?.items) ? data.items : []
        setItems(loadedItems)
        if (data?.counts) setCounts(data.counts)
        setSelectedId((prev) => {
          if (prev && loadedItems.some((item) => item.id === prev)) return prev
          const first = loadedItems[0]
          if (first) {
            setNextStatus(first.status === 'open' ? 'resolved' : first.status || 'resolved')
            setAdminNote(first.admin_note || '')
          }
          return first?.id || ''
        })
        setError('')
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Không thể tải danh sách phản hồi người dùng.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [statusFilter, searchQuery])

  const selectedItem = useMemo(
    () => items.find((item) => item.id === selectedId) || items[0] || null,
    [items, selectedId]
  )

  function handleSelectFeedback(item) {
    setSelectedId(item.id)
    setNextStatus(item.status === 'open' ? 'resolved' : item.status || 'resolved')
    setAdminNote(item.admin_note || '')
    setSaveMessage('')
  }

  async function handleSaveDecision(e, forcedStatus = null) {
    if (e) e.preventDefault()
    if (!selectedItem) return
    const targetStatus = forcedStatus || nextStatus
    setSaving(true)
    setSaveMessage('')
    setError('')
    try {
      const data = await updatePlatformTroubleshootingFeedback({
        id: selectedItem.id,
        status: targetStatus,
        adminNote: adminNote.trim(),
      })
      if (Array.isArray(data?.items)) setItems(data.items)
      if (data?.counts) setCounts(data.counts)
      setNextStatus(targetStatus)
      setSaveMessage(tx('Đã cập nhật trạng thái xử lý phản hồi.', 'Feedback status updated successfully.'))
    } catch (err) {
      setError(err?.message || tx('Không thể cập nhật phản hồi.', 'Failed to update feedback.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="sa-page-content space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {tx('Phản hồi & Báo lỗi người dùng', 'User Feedback & Bug Reports')}
          </h1>
          <p className="text-sm text-muted-foreground">
            {tx(
              'Tiếp nhận, phân loại và xử lý các phản hồi từ System Troubleshooting và người dùng toàn hệ thống.',
              'Receive, triage, and resolve feedback from System Troubleshooting and users across the platform.'
            )}
          </p>
        </div>
        <button
          type="button"
          className="sa-btn inline-flex items-center gap-2"
          onClick={loadFeedback}
          disabled={loading}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          {tx('Làm mới', 'Refresh')}
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{tx('Tổng phản hồi', 'Total Feedback')}</span>
            <MessageSquareText className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 text-2xl font-bold">{counts.total ?? 0}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{tx('Chờ xử lý', 'Open')}</span>
            <AlertTriangle className="h-4 w-4 text-warning" />
          </div>
          <p className="mt-2 text-2xl font-bold text-warning">{counts.open ?? 0}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{tx('Đang xử lý', 'In Progress')}</span>
            <Clock className="h-4 w-4 text-info" />
          </div>
          <p className="mt-2 text-2xl font-bold text-info">{counts.in_progress ?? 0}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{tx('Đã xử lý', 'Resolved')}</span>
            <CheckCircle2 className="h-4 w-4 text-success" />
          </div>
          <p className="mt-2 text-2xl font-bold text-success">{counts.resolved ?? 0}</p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: `${tx('Tất cả', 'All')} (${counts.total ?? 0})` },
            { id: 'open', label: `${tx('Chờ xử lý', 'Open')} (${counts.open ?? 0})` },
            { id: 'in_progress', label: `${tx('Đang xử lý', 'In Progress')} (${counts.in_progress ?? 0})` },
            { id: 'resolved', label: `${tx('Đã xử lý', 'Resolved')} (${counts.resolved ?? 0})` },
            { id: 'dismissed', label: `${tx('Đã bỏ qua', 'Dismissed')} (${counts.dismissed ?? 0})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === tab.id
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted/50 text-muted-foreground hover:bg-muted'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tx('Tìm theo tiêu đề, mô tả, vai trò...', 'Search by title, description, role...')}
            className="w-full rounded-lg border border-border bg-background py-1.5 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Main Split View */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Feedback List */}
        <div className="space-y-3 lg:col-span-5">
          {loading ? (
            <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
              {tx('Đang tải danh sách phản hồi...', 'Loading feedback...')}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
              {tx('Chưa có phản hồi nào phù hợp bộ lọc.', 'No feedback matches the current filter.')}
            </div>
          ) : (
            items.map((item) => {
              const st = STATUS_META[item.status] || STATUS_META.open
              const pr = PRIORITY_META[item.priority] || PRIORITY_META.medium
              const cat = CATEGORY_LABELS[item.category] || CATEGORY_LABELS.bug
              const isSelected = selectedItem?.id === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectFeedback(item)}
                  className={`w-full rounded-xl border p-4 text-left transition-colors ${
                    isSelected
                      ? 'border-primary bg-primary/5'
                      : 'border-border bg-card hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-sm line-clamp-1">{item.title}</p>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${st.className}`}>
                      {tx(st.vi, st.en)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                    {item.description || tx('Không có mô tả chi tiết.', 'No detailed description.')}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <span className={`rounded px-1.5 py-0.5 font-medium ${pr.className}`}>{tx(pr.vi, pr.en)}</span>
                      <span>• {tx(cat.vi, cat.en)}</span>
                      <span>• {item.role}</span>
                    </div>
                    <time>{item.created_at ? new Date(item.created_at).toLocaleString(locale) : ''}</time>
                  </div>
                </button>
              )
            })
          )}
        </div>

        {/* Detail & Handling Panel */}
        <div className="lg:col-span-7">
          {!selectedItem ? (
            <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
              {tx('Chọn một phản hồi ở danh sách bên trái để xem chi tiết và xử lý.', 'Select a feedback item on the left to inspect and handle.')}
            </div>
          ) : (
            <form
              onSubmit={handleSaveDecision}
              className="space-y-5 rounded-xl border border-border bg-card p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        (STATUS_META[selectedItem.status] || STATUS_META.open).className
                      }`}
                    >
                      {tx((STATUS_META[selectedItem.status] || STATUS_META.open).vi, (STATUS_META[selectedItem.status] || STATUS_META.open).en)}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-medium ${
                        (PRIORITY_META[selectedItem.priority] || PRIORITY_META.medium).className
                      }`}
                    >
                      {tx('Ưu tiên:', 'Priority:')} {tx((PRIORITY_META[selectedItem.priority] || PRIORITY_META.medium).vi, (PRIORITY_META[selectedItem.priority] || PRIORITY_META.medium).en)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {tx((CATEGORY_LABELS[selectedItem.category] || CATEGORY_LABELS.bug).vi, (CATEGORY_LABELS[selectedItem.category] || CATEGORY_LABELS.bug).en)}
                    </span>
                  </div>
                  <h2 className="mt-2 text-lg font-semibold">{selectedItem.title}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {tx('Người gửi:', 'Reporter:')} <span className="font-medium text-foreground">{selectedItem.role}</span> ({selectedItem.user_id})
                    {' • '}Workspace: <span className="font-mono">{selectedItem.workspace_id}</span>
                    {' • '}{tx('Gửi lúc:', 'Submitted:')} {selectedItem.created_at ? new Date(selectedItem.created_at).toLocaleString(locale) : '—'}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {tx('Nội dung phản hồi', 'Feedback Content')}
                </h3>
                <div className="mt-2 whitespace-pre-wrap rounded-lg border border-border bg-background/60 p-3 text-sm">
                  {selectedItem.description || tx('Không có mô tả chi tiết.', 'No detailed description.')}
                </div>
              </div>

              {Array.isArray(selectedItem.failed_checks) && selectedItem.failed_checks.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-destructive">
                    {tx('Mục chẩn đoán lỗi đính kèm', 'Attached Failed Checks')} ({selectedItem.failed_checks.length})
                  </h3>
                  <ul className="mt-2 space-y-1.5">
                    {selectedItem.failed_checks.map((check, idx) => (
                      <li
                        key={check.id || idx}
                        className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs"
                      >
                        <span className="font-semibold">{check.title || check.id}:</span>{' '}
                        <span className="text-muted-foreground">{check.detail || check.status}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {Array.isArray(selectedItem.custom_checklist) && selectedItem.custom_checklist.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {tx('Checklist tự tạo', 'Custom Checklist')} ({selectedItem.custom_checklist.length})
                  </h3>
                  <ul className="mt-2 space-y-1">
                    {selectedItem.custom_checklist.map((item, idx) => (
                      <li key={item.id || idx} className="flex items-center gap-2 text-xs">
                        {item.checked ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                        <span>{item.label || item.title}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-3 border-t border-border pt-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="sa-feedback-status" className="block text-xs font-medium text-muted-foreground">
                      {tx('Trạng thái xử lý', 'Resolution Status')}
                    </label>
                    <select
                      id="sa-feedback-status"
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                    >
                      <option value="open">{tx('Chờ xử lý', 'Open')}</option>
                      <option value="in_progress">{tx('Đang xử lý', 'In Progress')}</option>
                      <option value="resolved">{tx('Đã xử lý', 'Resolved')}</option>
                      <option value="dismissed">{tx('Đã bỏ qua', 'Dismissed')}</option>
                    </select>
                  </div>
                  <div className="flex items-end text-xs text-muted-foreground">
                    {selectedItem.updated_at && (
                      <span>
                        {tx('Cập nhật lần cuối:', 'Last updated:')} {new Date(selectedItem.updated_at).toLocaleString(locale)}
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="sa-feedback-note" className="block text-xs font-medium text-muted-foreground">
                    {tx('Ghi chú xử lý / Phản hồi cho người dùng', 'Resolution Note / Reply to User')}
                  </label>
                  <textarea
                    id="sa-feedback-note"
                    rows={3}
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder={tx('Nhập kết quả kiểm tra, hướng dẫn khắc phục hoặc ghi chú xử lý...', 'Enter diagnostic notes, fix instructions, or resolution summary...')}
                    className="mt-1 w-full rounded-lg border border-border bg-background p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>

                {saveMessage && (
                  <p role="status" className="text-xs font-medium text-success">
                    {saveMessage}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2">
                  {selectedItem.status !== 'resolved' && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSaveDecision(null, 'resolved')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-success/40 bg-success/15 px-3 py-2 text-xs font-medium text-success hover:bg-success/25 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {tx('Đánh dấu đã xử lý', 'Mark Resolved')}
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {saving ? tx('Đang lưu...', 'Saving...') : tx('Lưu xử lý', 'Save Resolution')}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
