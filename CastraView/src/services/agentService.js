import { api } from './api'

/**
 * Gửi yêu cầu tới AI Agent (Nemotron + dữ liệu Meta Ads thực tế) cho Content Gen.
 */
export async function generateContentWithAgent(
  {
    message,
    channel,
    tone,
    campaign_name,
    strategy_title,
    strategy_message,
    strategy_rationale,
    structured = true,
    target_chars,
    max_chars,
    days_back = 7,
  },
  signal
) {
  const payload = {
    message,
    channel,
    tone,
    campaign_name,
    strategy_title,
    strategy_message,
    strategy_rationale,
    structured,
    days_back,
  }
  const requestedChars = target_chars ?? max_chars
  if (requestedChars !== undefined && requestedChars !== null && requestedChars !== '') {
    payload.target_chars = Number(requestedChars)
    payload.max_chars = Number(requestedChars)
  }
  return api('agent/content-gen/', {
    method: 'POST',
    body: JSON.stringify(payload),
    signal,
  })
}

/**
 * Gửi nội dung quảng cáo tới AI Validation Agent (Agents/lang_validation.py)
 * để phân tích, chấm điểm và đề xuất cải thiện cho Employee, Leader và Manager.
 */
export async function validateContentWithAgent(
  {
    mode = 'content',
    proposal_title = '',
    hook = '',
    headline = '',
    body = '',
    cta = '',
    channel = 'Meta',
    campaign_name = '',
    strategy_title = '',
    strategy_objective = '',
    audience = '',
    strategy_message = '',
    strategy_rationale = '',
    days_back = 7,
  },
  signal
) {
  return api('agent/content-validation/', {
    method: 'POST',
    body: JSON.stringify({
      mode,
      proposal_title,
      hook,
      headline,
      body,
      cta,
      channel,
      campaign_name,
      strategy_title,
      strategy_objective,
      audience,
      strategy_message,
      strategy_rationale,
      days_back,
    }),
    signal,
  })
}

