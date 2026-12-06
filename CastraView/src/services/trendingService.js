import { api } from './api'

/**
 * Tìm kiếm từ khóa xu hướng (top & rising) và tự động đánh giá/đề xuất Strategy bằng AI.
 */
export async function searchTrendingKeywords(
  { keywords, months = 12, head = 10, geo = 'VN', campaignName = '', autoAi = true },
  signal
) {
  return api('marketing/trending-keywords/', {
    method: 'POST',
    body: JSON.stringify({
      keywords,
      months,
      head,
      geo,
      campaign_name: campaignName,
      auto_ai: autoAi,
    }),
    signal,
  })
}
