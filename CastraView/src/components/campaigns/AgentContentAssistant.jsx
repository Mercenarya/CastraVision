import { useState } from 'react'
import PropTypes from 'prop-types'
import { Bot, Sparkles, Send, Copy, Check, AlertCircle, ArrowDownToLine } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { generateContentWithAgent } from '@/services/agentService'

const QUICK_PROMPTS = [
  'Viết caption Meta Ads ngắn gọn từ dữ liệu sản phẩm đang chạy',
  'Đề xuất 3 Hook thu hút dựa trên hiệu suất quảng cáo Meta hiện tại',
  'Tóm tắt nội dung & media quảng cáo hiệu quả nhất để làm mẫu',
]

const CHAR_PRESETS = [150, 300, 500, 1000]

export function AgentContentAssistant({
  channel = 'Meta',
  tone = '',
  campaignName = '',
  strategyContext = null,
  onApplyContent,
  applyLabel = 'Áp dụng toàn bộ',
}) {
  const [prompt, setPrompt] = useState('')
  const [maxChars, setMaxChars] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const [copied, setCopied] = useState(false)

  async function handleSubmit(event) {
    event?.preventDefault()
    const trimmed = prompt.trim()
    if (!trimmed || loading) return

    const parsedTargetChars = maxChars.trim() ? Number(maxChars) : undefined
    if (parsedTargetChars !== undefined && (!Number.isInteger(parsedTargetChars) || parsedTargetChars < 50 || parsedTargetChars > 4000)) {
      setError('Số lượng ký tự yêu cầu phải nằm trong khoảng 50 đến 4000 ký tự.')
      return
    }

    setLoading(true)
    setError(null)
    try {
      const res = await generateContentWithAgent({
        message: trimmed,
        channel,
        tone,
        campaign_name: campaignName,
        strategy_title: strategyContext?.title || '',
        strategy_message: strategyContext?.message || '',
        strategy_rationale: strategyContext?.rationale || '',
        structured: true,
        target_chars: parsedTargetChars,
      })
      setResult(res)
    } catch (err) {
      setError(err?.message || 'Không thể kết nối AI Agent lúc này.')
    } finally {
      setLoading(false)
    }
  }

  async function handleCopy() {
    const textToCopy = result?.sections
      ? [
          `Proposal Title: ${result.sections.proposal_title || ''}`,
          `Hook (0–3s): ${result.sections.hook || ''}`,
          `Headline: ${result.sections.headline || ''}`,
          `Body copy:\n${result.sections.body || ''}`,
          `Call to action: ${result.sections.cta || ''}`,
        ].join('\n\n')
      : result?.reply
    if (!textToCopy) return
    try {
      await navigator.clipboard.writeText(textToCopy)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Không thể sao chép trên trình duyệt này.')
    }
  }

  return (
    <Card className="p-5 border-info/30 bg-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-info/15 text-info border border-info/30">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
              AI Agent Content Studio (Meta Ads)
              <Sparkles className="h-3.5 w-3.5 text-info" />
            </h3>
            <p className="text-xs text-muted-foreground">
              Kết nối trực tiếp dữ liệu chỉ số, nội dung & media từ Meta Ads Manager (trả lời súc tích).
            </p>
          </div>
        </div>

        {result?.meta_context && (
          <div className="flex items-center gap-2 text-[11px] font-mono text-info bg-info/10 border border-info/30 px-2.5 py-1 rounded-full">
            <span>QC: {result.meta_context.ads_count ?? 0}</span>
            <span>·</span>
            <span>Media: {result.meta_context.media_count ?? 0}</span>
            <span>·</span>
            <span>Chỉ số: {result.meta_context.metrics_count ?? 0}</span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setPrompt(item)}
            className="text-xs px-2.5 py-1 rounded-md border border-border bg-muted/40 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            {item}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <Textarea
          aria-label="Yêu cầu AI Agent (Meta Ads)"
          placeholder="Nhập yêu cầu tạo nội dung hoặc phân tích từ dữ liệu Meta Ads..."
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          disabled={loading}
        />
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-2 text-muted-foreground">
            <span>Số ký tự yêu cầu:</span>
            <input
              type="number"
              min={50}
              max={4000}
              step={10}
              placeholder="Mặc định"
              aria-label="Số lượng ký tự yêu cầu"
              className="w-28 rounded-md border border-border bg-background px-2.5 py-1 text-xs text-foreground"
              value={maxChars}
              onChange={(e) => setMaxChars(e.target.value)}
              disabled={loading}
            />
          </label>
          <div className="flex flex-wrap items-center gap-1">
            {CHAR_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setMaxChars(String(preset))}
                className={`px-2 py-0.5 rounded border text-[11px] font-mono cursor-pointer transition-colors ${
                  Number(maxChars) === preset
                    ? 'border-info bg-info/15 text-info'
                    : 'border-border bg-muted/40 text-muted-foreground hover:text-foreground'
                }`}
              >
                {preset}
              </button>
            ))}
            {maxChars && (
              <button
                type="button"
                onClick={() => setMaxChars('')}
                className="px-2 py-0.5 rounded border border-border text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
              >
                Mặc định
              </button>
            )}
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            Kênh: <strong>{channel || 'Meta'}</strong>
            {campaignName ? ` · Chiến dịch: ${campaignName}` : ''}
            {strategyContext?.title ? ` · Chiến lược: ${strategyContext.title}` : ''}
            {tone ? ` · Giọng điệu: ${tone}` : ''}
          </span>
          <Button
            type="submit"
            disabled={loading || !prompt.trim()}
            className="gap-1.5"
          >
            <Send className="h-3.5 w-3.5" />
            {loading ? 'Đang xử lý...' : 'Tạo nội dung AI'}
          </Button>
        </div>
      </form>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {(result?.sections || result?.reply) && (
        <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
          {result?.sections ? (
            <div className="space-y-2.5 text-sm text-foreground">
              {[
                ['Proposal Title', result.sections.proposal_title, 120],
                ['Hook (0–3s)', result.sections.hook, 500],
                ['Headline', result.sections.headline, 60],
                ['Body copy', result.sections.body, 4000],
                ['Call to action', result.sections.cta, 80],
              ].map(([label, val, maxLen]) => (
                <div key={label} className="rounded-md border border-border/60 bg-background/60 p-2.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-info mb-1">
                    <span>{label}</span>
                    <span className="font-mono text-muted-foreground">
                      {(val || '').length}/{maxLen}
                    </span>
                  </div>
                  <div className="whitespace-pre-wrap leading-relaxed text-xs sm:text-sm">
                    {val || '—'}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">
              {result.reply}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60">
            <span className="text-[11px] font-mono text-muted-foreground">
              Độ dài Body: <strong className="text-foreground">{result.char_count ?? result.reply?.length ?? 0}</strong> ký tự
              {(result.target_chars ?? result.max_chars) ? ` / yêu cầu ${result.target_chars ?? result.max_chars}` : ''}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleCopy}
                className="gap-1.5 text-xs"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Đã sao chép' : 'Sao chép gợi ý AI'}
              </Button>
              {onApplyContent && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onApplyContent(result.sections ? { reply: result.reply, sections: result.sections } : result.reply, 'fill-empty')}
                    className="gap-1.5 text-xs"
                  >
                    <ArrowDownToLine className="h-3.5 w-3.5" />
                    Điền vào ô trống
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => onApplyContent(result.sections ? { reply: result.reply, sections: result.sections } : result.reply, 'replace')}
                    className="gap-1.5 text-xs"
                  >
                    <ArrowDownToLine className="h-3.5 w-3.5" />
                    {applyLabel}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </Card>
  )
}

AgentContentAssistant.propTypes = {
  channel: PropTypes.string,
  tone: PropTypes.string,
  campaignName: PropTypes.string,
  strategyContext: PropTypes.shape({
    title: PropTypes.string,
    message: PropTypes.string,
    rationale: PropTypes.string,
  }),
  onApplyContent: PropTypes.func,
  applyLabel: PropTypes.string,
}

export default AgentContentAssistant

