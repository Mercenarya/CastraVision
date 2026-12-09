import { useState } from 'react'
import PropTypes from 'prop-types'
import {
  ShieldCheck,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  ArrowDownToLine,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useLanguage } from '@/hooks/useLanguage'
import { validateContentWithAgent } from '@/services/agentService'

export function AgentContentValidation({
  mode = 'content',
  proposalTitle = '',
  hook = '',
  headline = '',
  body = '',
  cta = '',
  strategyObjective = '',
  audience = '',
  channel = 'Meta',
  campaignName = '',
  strategyContext = null,
  onApplyImproved,
}) {
  const { tx } = useLanguage()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [report, setReport] = useState(null)

  const contentCriteriaLabels = {
    hook_strength: tx('Sức hút Hook (0–3s)', 'Hook Strength (0–3s)'),
    strategy_alignment: tx('Bám sát Chiến lược', 'Strategy Alignment'),
    clarity_persuasion: tx('Rõ ràng & Thuyết phục', 'Clarity & Persuasion'),
    cta_effectiveness: tx('Hiệu quả CTA', 'CTA Effectiveness'),
    channel_fit: tx('Phù hợp Kênh', 'Channel Fit'),
  }

  const strategyCriteriaLabels = {
    objective_clarity: tx('Độ rõ Mục tiêu', 'Objective Clarity'),
    audience_targeting: tx('Nhắm Đối tượng', 'Audience Targeting'),
    message_alignment: tx('Thông điệp & Lập luận', 'Message & Rationale'),
    market_fit: tx('Phù hợp Meta Ads', 'Meta Ads Fit'),
    channel_readiness: tx('Sẵn sàng Đa kênh', 'Omnichannel Readiness'),
  }

  const isStrategy = mode === 'strategy'
  const criteriaLabels = isStrategy ? strategyCriteriaLabels : contentCriteriaLabels

  const hasContent = isStrategy
    ? Boolean(
        strategyObjective.trim() ||
          audience.trim() ||
          strategyContext?.message?.trim() ||
          strategyContext?.rationale?.trim()
      )
    : Boolean(
        proposalTitle.trim() || hook.trim() || headline.trim() || body.trim() || cta.trim()
      )

  async function handleValidate() {
    if (!hasContent || loading) return
    setLoading(true)
    setError(null)
    try {
      const res = await validateContentWithAgent({
        mode,
        proposal_title: proposalTitle,
        hook,
        headline,
        body,
        cta,
        channel,
        campaign_name: campaignName,
        strategy_title: strategyContext?.title || '',
        strategy_objective: strategyObjective,
        audience,
        strategy_message: strategyContext?.message || '',
        strategy_rationale: strategyContext?.rationale || '',
      })
      setReport(res)
    } catch (err) {
      setError(err?.message || tx('Không thể kết nối AI Validation Agent lúc này.', 'Unable to connect to AI Validation Agent right now.'))
    } finally {
      setLoading(false)
    }
  }

  const verdictStyle =
    report?.verdict === 'ready'
      ? 'border-success/40 bg-success/10 text-success'
      : report?.verdict === 'needs_rewrite'
        ? 'border-destructive/40 bg-destructive/10 text-destructive'
        : 'border-warning/40 bg-warning/10 text-warning'

  return (
    <Card className="p-4 border-violet/30 bg-card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet/15 text-violet border border-violet/30">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
              {isStrategy
                ? tx('AI Validation & Đề xuất tối ưu Chiến lược', 'AI Validation & Strategy Optimization')
                : tx('AI Validation & Đề xuất tối ưu nội dung', 'AI Validation & Content Optimization')}
              <Sparkles className="h-3.5 w-3.5 text-violet" />
            </h3>
            <p className="text-xs text-muted-foreground">
              {isStrategy
                ? tx('Phân tích Mục tiêu, Đối tượng mục tiêu & định hướng thông điệp dựa trên dữ liệu Meta Ads thực tế.', 'Analyze Objective, Target Audience & messaging direction based on live Meta Ads data.')
                : tx('Phân tích Hook, Headline, Body, CTA theo Chiến lược & dữ liệu Meta Ads thực tế.', 'Analyze Hook, Headline, Body, and CTA against Strategy & live Meta Ads data.')}
            </p>
          </div>
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!hasContent || loading}
          onClick={handleValidate}
          className="gap-1.5 text-xs"
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          {loading ? tx('Đang phân tích...', 'Analyzing...') : tx('Phân tích & Đánh giá AI', 'AI Analyze & Evaluate')}
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {report && (
        <div className="space-y-3 rounded-lg border border-border bg-muted/20 p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-foreground">
                {report.overall_score}/100
              </span>
              <span className={`rounded-full border px-2.5 py-0.5 font-semibold ${verdictStyle}`}>
                {report.verdict_label}
              </span>
            </div>
            {report.meta_context && (
              <span className="font-mono text-[11px] text-muted-foreground">
                {tx('QC', 'Ads')}: {report.meta_context.ads_count ?? 0} · {tx('Chỉ số', 'Metrics')}: {report.meta_context.metrics_count ?? 0}
              </span>
            )}
          </div>

          {report.summary && (
            <p className="text-foreground leading-relaxed">{report.summary}</p>
          )}

          {report.criteria_scores && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {Object.entries(criteriaLabels).map(([key, label]) => (
                <div
                  key={key}
                  className="rounded-md border border-border/60 bg-background/60 p-2"
                >
                  <div className="text-[11px] text-muted-foreground">{label}</div>
                  <div className="mt-0.5 font-mono font-bold text-foreground">
                    {report.criteria_scores[key] ?? '—'}/100
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="grid gap-2.5 sm:grid-cols-3">
            <div className="rounded-md border border-border/60 bg-background/60 p-2.5 space-y-1">
              <div className="flex items-center gap-1 font-semibold text-success">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {tx('Điểm mạnh', 'Strengths')}
              </div>
              <ul className="list-disc pl-4 space-y-1 text-muted-foreground">
                {(report.strengths || []).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-md border border-border/60 bg-background/60 p-2.5 space-y-1">
              <div className="flex items-center gap-1 font-semibold text-warning">
                <AlertTriangle className="h-3.5 w-3.5" />
                {tx('Vấn đề cần sửa', 'Issues to Fix')}
              </div>
              <ul className="list-disc pl-4 space-y-1 text-muted-foreground">
                {(report.issues || []).length ? (
                  report.issues.map((item) => <li key={item}>{item}</li>)
                ) : (
                  <li>{tx('Không phát hiện lỗi cấu trúc nghiêm trọng.', 'No major structural issues detected.')}</li>
                )}
              </ul>
            </div>

            <div className="rounded-md border border-border/60 bg-background/60 p-2.5 space-y-1">
              <div className="flex items-center gap-1 font-semibold text-info">
                <Sparkles className="h-3.5 w-3.5" />
                {tx('Đề xuất cải thiện', 'Suggestions')}
              </div>
              <ul className="list-disc pl-4 space-y-1 text-muted-foreground">
                {(report.suggestions || []).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          {report.improved_sections && (
            <div className="space-y-2 rounded-md border border-info/30 bg-info/5 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-info">
                  {tx('Phiên bản đề xuất tối ưu từ AI', 'AI-Optimized Version')}
                </span>
                {onApplyImproved && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => onApplyImproved(report.improved_sections)}
                    className="gap-1.5 text-xs"
                  >
                    <ArrowDownToLine className="h-3.5 w-3.5" />
                    {tx('Áp dụng đề xuất cải thiện', 'Apply improvements')}
                  </Button>
                )}
              </div>
              {isStrategy ? (
                <div className="grid gap-1.5 text-foreground">
                  <div><strong>{tx('Mục tiêu chiến lược:', 'Strategic Objective:')}</strong> {report.improved_sections.strategy_objective}</div>
                  <div className="whitespace-pre-wrap"><strong>{tx('Đối tượng mục tiêu:', 'Target Audience:')}</strong> {report.improved_sections.audience}</div>
                  {report.improved_sections.strategy_message && (
                    <div><strong>{tx('Thông điệp đề xuất:', 'Proposed Message:')}</strong> {report.improved_sections.strategy_message}</div>
                  )}
                  {report.improved_sections.strategy_rationale && (
                    <div className="whitespace-pre-wrap"><strong>{tx('Cơ sở chiến lược:', 'Strategic Rationale:')}</strong> {report.improved_sections.strategy_rationale}</div>
                  )}
                </div>
              ) : (
                <div className="grid gap-1.5 text-foreground">
                  <div><strong>{tx('Proposal Title:', 'Proposal Title:')}</strong> {report.improved_sections.proposal_title}</div>
                  <div><strong>Hook (0–3s):</strong> {report.improved_sections.hook}</div>
                  <div><strong>{tx('Headline:', 'Headline:')}</strong> {report.improved_sections.headline}</div>
                  <div className="whitespace-pre-wrap"><strong>{tx('Body copy:', 'Body copy:')}</strong> {report.improved_sections.body}</div>
                  <div><strong>{tx('Call to action:', 'Call to action:')}</strong> {report.improved_sections.cta}</div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  )
}

AgentContentValidation.propTypes = {
  mode: PropTypes.oneOf(['content', 'strategy']),
  proposalTitle: PropTypes.string,
  hook: PropTypes.string,
  headline: PropTypes.string,
  body: PropTypes.string,
  cta: PropTypes.string,
  strategyObjective: PropTypes.string,
  audience: PropTypes.string,
  channel: PropTypes.string,
  campaignName: PropTypes.string,
  strategyContext: PropTypes.shape({
    title: PropTypes.string,
    message: PropTypes.string,
    rationale: PropTypes.string,
  }),
  onApplyImproved: PropTypes.func,
}

export default AgentContentValidation
