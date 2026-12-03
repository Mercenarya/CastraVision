import { api } from './api'

/**
 * Gửi yêu cầu tới AI Agent (Nemotron + dữ liệu Meta Ads thực tế) cho Content Gen.
 */
export async function generateContentWithAgent(
  { message, channel, tone, campaign_name, target_chars, max_chars, days_back = 7 },
  signal
) {
  const payload = {
    message,
    channel,
    tone,
    campaign_name,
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

