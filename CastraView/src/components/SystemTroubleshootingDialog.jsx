import { useState } from 'react'
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Wrench,
  XCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useLanguage } from '@/hooks/useLanguage'
import { cn } from '@/lib/utils'
import {
  runSystemTroubleshooting,
  sendTroubleshootingFeedback,
} from '@/services/troubleshootingService'

const CUSTOM_CHECKLIST_KEY = 'castravision.customTroubleshootingChecklist'

const DEFAULT_CUSTOM_ITEMS = [
  {
    id: 'custom-login-workspace',
    title: 'Kiểm tra đăng nhập & chuyển đổi Workspace không bị treo loading',
    status: 'pending',
  },
  {
    id: 'custom-meta-sync',
    title: 'Kiểm tra đồng bộ chiến dịch Meta Ads & hiển thị ảnh/video Media',
    status: 'pending',
  },
  {
    id: 'custom-approval-flow',
    title: 'Kiểm tra tạo đề xuất Content Gen & xét duyệt Approvals',
    status: 'pending',
  },
]

function loadCustomChecklist() {
  try {
    const raw = localStorage.getItem(CUSTOM_CHECKLIST_KEY)
    if (!raw) return DEFAULT_CUSTOM_ITEMS
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_CUSTOM_ITEMS
  } catch {
    return DEFAULT_CUSTOM_ITEMS
  }
}

function saveCustomChecklist(items) {
  try {
    localStorage.setItem(CUSTOM_CHECKLIST_KEY, JSON.stringify(items))
  } catch {
    // ignore storage errors
  }
}

const STATUS_STYLE = {
  pass: 'border-success/30 bg-success/10 text-success',
  warn: 'border-warning/30 bg-warning/10 text-warning',
  fail: 'border-destructive/30 bg-destructive/10 text-destructive',
  pending: 'border-border bg-muted text-muted-foreground',
}

export function SystemTroubleshootingDialog({ compact = false }) {
  const { tx } = useLanguage()
  const [open, setOpen] = useState(false)
  const [running, setRunning] = useState(false)
  const [report, setReport] = useState(null)
  const [runError, setRunError] = useState('')
  const [customItems, setCustomItems] = useState(() => loadCustomChecklist())
  const [newItemTitle, setNewItemTitle] = useState('')

  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [feedbackTitle, setFeedbackTitle] = useState('')
  const [feedbackDesc, setFeedbackDesc] = useState('')
  const [feedbackBusy, setFeedbackBusy] = useState(false)
  const [feedbackResult, setFeedbackResult] = useState('')
  const [feedbackError, setFeedbackError] = useState('')

  async function handleRunChecks() {
    setRunning(true)
    setRunError('')
    try {
      const res = await runSystemTroubleshooting()
      setReport(res)
      const issues = (res?.checks || []).filter((c) => c.status !== 'pass')
      if (issues.length > 0 && !feedbackOpen) {
        setFeedbackOpen(true)
      }
    } catch (err) {
      setRunError(err?.message || tx('Không thể chạy kiểm tra hệ thống.', 'Unable to run system diagnostics.'))
      setFeedbackOpen(true)
    } finally {
      setRunning(false)
    }
  }

  function handleOpen() {
    setOpen(true)
    setFeedbackResult('')
    setFeedbackError('')
    if (!report) {
      handleRunChecks()
    }
  }

  function updateCustomItems(next) {
    setCustomItems(next)
    saveCustomChecklist(next)
  }

  function handleAddCustomItem(e) {
    e.preventDefault()
    const clean = newItemTitle.trim()
    if (!clean) return
    updateCustomItems([
      ...customItems,
      { id: `custom-${Date.now()}`, title: clean, status: 'pending' },
    ])
    setNewItemTitle('')
  }

  function handleCycleCustomStatus(id) {
    const order = ['pending', 'pass', 'fail']
    updateCustomItems(
      customItems.map((item) => {
        if (item.id !== id) return item
        const nextStatus = order[(order.indexOf(item.status) + 1) % order.length]
        return { ...item, status: nextStatus }
      })
    )
  }

  function handleRemoveCustomItem(id) {
    updateCustomItems(customItems.filter((item) => item.id !== id))
  }

  const failedSystemChecks = (report?.checks || []).filter((c) => c.status === 'fail' || c.status === 'warn')
  const failedCustomChecks = customItems.filter((c) => c.status === 'fail')
  const hasAnyIssues = failedSystemChecks.length > 0 || failedCustomChecks.length > 0 || Boolean(runError)

  async function handleSendFeedback(e) {
    e.preventDefault()
    setFeedbackBusy(true)
    setFeedbackError('')
    setFeedbackResult('')
    try {
      await sendTroubleshootingFeedback({
        title:
          feedbackTitle.trim() ||
          tx('Báo cáo lỗi từ System Troubleshooting', 'Error report from System Troubleshooting'),
        description: feedbackDesc.trim() || runError || tx('Phát hiện mục kiểm tra không đạt.', 'Detected failing diagnostic checks.'),
        failedChecks: [
          ...failedSystemChecks.map((c) => ({ id: c.id, title: c.title, status: c.status, detail: c.detail })),
          ...failedCustomChecks.map((c) => ({ id: c.id, title: c.title, status: 'fail', detail: 'Checklist tự tạo đánh dấu Lỗi' })),
        ],
        customChecklist: customItems,
      })
      setFeedbackResult(
        tx(
          'Đã gửi phản hồi lỗi tới System Admin thành công.',
          'Error feedback has been sent to System Admin.'
        )
      )
      setFeedbackDesc('')
      setFeedbackTitle('')
    } catch (err) {
      setFeedbackError(err?.message || tx('Gửi phản hồi thất bại.', 'Failed to send feedback.'))
    } finally {
      setFeedbackBusy(false)
    }
  }

  const summary = report?.summary
  const hasFailed = (summary?.failed || 0) > 0 || Boolean(runError)
  const hasWarn = (summary?.warnings || 0) > 0

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className={cn(
          'hidden sm:flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap',
          hasFailed
            ? 'border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20'
            : hasWarn
              ? 'border-warning/40 bg-warning/10 text-warning hover:bg-warning/20'
              : 'border-[#464554]/60 bg-[#0a0e18] text-[#c7c4d7] hover:border-info/50 hover:text-white'
        )}
        title={tx('Nhấp để kiểm tra & chẩn đoán lỗi hệ thống', 'Click to run system troubleshooting')}
      >
        <Wrench className="size-3.5 text-info shrink-0" />
        <span>
          {compact
            ? tx('Kiểm tra hệ thống', 'Troubleshooting')
            : tx('Chẩn đoán & Troubleshooting', 'System Troubleshooting')}
        </span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto border-border bg-card text-card-foreground">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold">
              <Activity className="size-5 text-info" />
              {tx('Kiểm tra & Chẩn đoán hệ thống (Troubleshooting)', 'System Troubleshooting & Diagnostics')}
            </DialogTitle>
            <DialogDescription>
              {tx(
                'Chạy kiểm tra tự động các dịch vụ cốt lõi, tự tạo checklist kiểm thử và gửi phản hồi lỗi trực tiếp tới System Admin.',
                'Run live diagnostics across core services, manage custom troubleshooting checklists, and send error reports to System Admin.'
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5">
            {/* Run button & Summary */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3.5">
              <div className="text-xs space-y-0.5">
                <p className="font-semibold text-foreground">
                  {summary
                    ? tx(
                        `Kết quả: ${summary.passed}/${summary.total} đạt · ${summary.warnings} cảnh báo · ${summary.failed} lỗi`,
                        `Result: ${summary.passed}/${summary.total} passed · ${summary.warnings} warnings · ${summary.failed} failed`
                      )
                    : tx('Nhấn nút để chạy bộ kiểm tra hệ thống', 'Click to run live system checks')}
                </p>
                {report?.checked_at && (
                  <p className="text-[11px] text-muted-foreground">
                    {tx('Cập nhật lúc:', 'Last checked:')} {new Date(report.checked_at).toLocaleTimeString()}
                  </p>
                )}
              </div>
              <Button type="button" size="sm" onClick={handleRunChecks} disabled={running} className="gap-1.5">
                <RefreshCw className={cn('size-3.5', running && 'animate-spin')} />
                {running ? tx('Đang kiểm tra…', 'Checking…') : tx('Chạy kiểm tra hệ thống', 'Run System Check')}
              </Button>
            </div>

            {runError && (
              <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                {runError}
              </div>
            )}

            {/* Automated System Checklist */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {tx('Checklist chẩn đoán tự động', 'Automated Diagnostic Checklist')}
              </h3>
              <div className="space-y-2">
                {(report?.checks || []).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-border bg-background/50 p-3 text-xs"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      {item.status === 'pass' ? (
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                      ) : item.status === 'warn' ? (
                        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
                      ) : (
                        <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground">
                          <span className="text-muted-foreground font-mono mr-1.5">[{item.category}]</span>
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-muted-foreground break-words">{item.detail}</p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className={cn('rounded border px-2 py-0.5 text-[10px] font-bold uppercase', STATUS_STYLE[item.status] || STATUS_STYLE.pending)}>
                        {item.status === 'pass' ? tx('Đạt', 'Pass') : item.status === 'warn' ? tx('Cảnh báo', 'Warn') : tx('Lỗi', 'Fail')}
                      </span>
                      <span className="font-mono text-[10px] text-muted-foreground">{item.latency_ms} ms</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Custom User-Created Checklist */}
            <div className="space-y-2.5 rounded-xl border border-border bg-background/40 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {tx('Checklist tự tạo để kiểm thử hệ thống', 'Custom Troubleshooting Checklist')}
                </h3>
                <span className="text-[11px] text-muted-foreground">
                  {tx('Bấm trạng thái để đổi (Chờ → Đạt → Lỗi)', 'Click status to toggle (Pending → Pass → Fail)')}
                </span>
              </div>

              <form onSubmit={handleAddCustomItem} className="flex gap-2">
                <input
                  type="text"
                  value={newItemTitle}
                  onChange={(e) => setNewItemTitle(e.target.value)}
                  placeholder={tx('Nhập bước kiểm tra mới (VD: Kiểm tra nút Export CSV)...', 'Add a custom check step...')}
                  className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
                />
                <Button type="submit" size="sm" variant="outline" className="gap-1">
                  <Plus className="size-3.5" />
                  {tx('Thêm mục', 'Add')}
                </Button>
              </form>

              <div className="space-y-1.5">
                {customItems.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs">
                    <span className="min-w-0 flex-1 break-words text-foreground">{item.title}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCycleCustomStatus(item.id)}
                        className={cn(
                          'rounded border px-2 py-0.5 text-[10px] font-bold uppercase cursor-pointer',
                          STATUS_STYLE[item.status] || STATUS_STYLE.pending
                        )}
                      >
                        {item.status === 'pass'
                          ? tx('Đạt', 'Pass')
                          : item.status === 'fail'
                            ? tx('Lỗi', 'Fail')
                            : tx('Chưa test', 'Pending')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomItem(item.id)}
                        aria-label={tx('Xóa mục checklist', 'Remove checklist item')}
                        className="p-1 text-muted-foreground hover:text-destructive cursor-pointer"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Feedback to System Admin */}
            <div className="space-y-3 rounded-xl border border-border bg-background/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                    {tx('Phản hồi lỗi tới System Admin', 'Report Issues to System Admin')}
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    {hasAnyIssues
                      ? tx(
                          `Phát hiện ${failedSystemChecks.length + failedCustomChecks.length} mục cần chú ý/lỗi — bạn có thể gửi báo cáo ngay.`,
                          `Detected ${failedSystemChecks.length + failedCustomChecks.length} issue(s) — send a report directly to System Admin.`
                        )
                      : tx('Bạn vẫn có thể gửi phản hồi nếu phát hiện lỗi phát sinh.', 'You can also report any manual issue discovered.')}
                  </p>
                </div>
                <Button type="button" size="sm" variant="outline" onClick={() => setFeedbackOpen((v) => !v)}>
                  {feedbackOpen ? tx('Thu gọn', 'Hide') : tx('Gửi phản hồi lỗi', 'Report Error')}
                </Button>
              </div>

              {feedbackOpen && (
                <form onSubmit={handleSendFeedback} className="space-y-2.5">
                  <input
                    type="text"
                    value={feedbackTitle}
                    onChange={(e) => setFeedbackTitle(e.target.value)}
                    placeholder={tx('Tiêu đề lỗi (VD: Lỗi kết nối Meta Ads hoặc Supabase)', 'Error title')}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                  />
                  <textarea
                    rows={3}
                    value={feedbackDesc}
                    onChange={(e) => setFeedbackDesc(e.target.value)}
                    placeholder={tx('Mô tả chi tiết lỗi hoặc bước tái hiện để System Admin xử lý...', 'Describe the error or steps to reproduce for System Admin...')}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                  />
                  {feedbackError && <p className="text-xs text-destructive">{feedbackError}</p>}
                  {feedbackResult && <p className="text-xs font-medium text-success">{feedbackResult}</p>}
                  <Button type="submit" size="sm" disabled={feedbackBusy} className="gap-1.5">
                    <Send className="size-3.5" />
                    {feedbackBusy ? tx('Đang gửi…', 'Sending…') : tx('Gửi cho System Admin', 'Send to System Admin')}
                  </Button>
                </form>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

export default SystemTroubleshootingDialog

