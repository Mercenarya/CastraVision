import { trService } from '../i18n/index.js'

const activeTasks = new Map()
const listeners = new Set()
let nextId = 1

function emit() {
  const entries = Array.from(activeTasks.values())
  const snapshot = {
    active: entries.length > 0,
    count: entries.length,
    label: entries.length ? entries[entries.length - 1] : '',
  }
  listeners.forEach((listener) => listener(snapshot))
}

/**
 * Bắt đầu một tác vụ loading toàn cục và trả về hàm kết thúc tương ứng.
 */
export function beginLoading(label = '') {
  const id = nextId++
  activeTasks.set(id, String(label || '').trim())
  emit()

  let closed = false
  return function endLoading() {
    if (closed) return
    closed = true
    activeTasks.delete(id)
    emit()
  }
}

/**
 * Đăng ký lắng nghe trạng thái loading toàn cục.
 */
export function subscribeLoading(listener) {
  listeners.add(listener)
  const entries = Array.from(activeTasks.values())
  listener({
    active: entries.length > 0,
    count: entries.length,
    label: entries.length ? entries[entries.length - 1] : '',
  })
  return () => {
    listeners.delete(listener)
  }
}

/**
 * Bọc một hàm async với Global Loading Dialog.
 */
export async function withGlobalLoading(label, fn) {
  const done = beginLoading(label)
  try {
    return await fn()
  } finally {
    done()
  }
}

/**
 * Suy luận thông điệp hiển thị phù hợp theo endpoint API và HTTP method.
 */
export function resolveLoadingLabel(path = '', method = 'GET') {
  const cleanPath = String(path).toLowerCase()
  if (cleanPath.includes('agent/content-gen')) {
    return trService('AI Agent đang tạo nội dung...', 'AI Agent is generating content...')
  }
  if (cleanPath.includes('agent/content-validation')) {
    return trService('AI Agent đang phân tích & đánh giá...', 'AI Agent is analyzing & validating...')
  }
  if (cleanPath.includes('strategies/generate') || cleanPath.includes('leader/generate')) {
    return trService('Đang tạo đề xuất chiến lược...', 'Generating strategy proposal...')
  }
  if (cleanPath.includes('campaign-imports/upload')) {
    return trService('Đang nhập dữ liệu chiến dịch...', 'Importing campaign data...')
  }
  if (cleanPath.includes('marketing/meta-hierarchy')) {
    return trService('Đang đồng bộ dữ liệu Meta Ads...', 'Syncing Meta Ads data...')
  }
  if (cleanPath.includes('marketing/trending-keywords')) {
    return trService('Đang tìm kiếm từ khóa xu hướng...', 'Searching trending keywords...')
  }
  if (cleanPath.includes('brand-safety')) {
    return trService('Đang kiểm tra an toàn nội dung...', 'Checking content brand safety...')
  }
  if (cleanPath.includes('leader/decide')) {
    return trService('Đang cập nhật quyết định phê duyệt...', 'Updating approval decision...')
  }
  if (cleanPath.includes('invitations') || cleanPath.includes('members')) {
    return trService('Đang cập nhật nhân sự Workspace...', 'Updating workspace personnel...')
  }
  if (cleanPath.includes('workspace/env-settings')) {
    return trService('Đang lưu cấu hình tích hợp Workspace...', 'Saving workspace integration settings...')
  }
  if (cleanPath.includes('business-profile')) {
    return trService('Đang lưu hồ sơ doanh nghiệp...', 'Saving business profile...')
  }
  if (cleanPath.includes('leader/submit') || cleanPath.includes('leader/revise')) {
    return trService('Đang gửi yêu cầu xét duyệt...', 'Submitting approval request...')
  }
  if (cleanPath.includes('leader/campaigns')) {
    return trService('Đang tải dữ liệu chiến dịch Team...', 'Loading team campaign data...')
  }
  if (cleanPath.includes('manager/reports') || cleanPath.includes('manager/competitors')) {
    return trService('Đang tổng hợp dữ liệu báo cáo & đối thủ...', 'Aggregating reports & competitor insights...')
  }
  const upperMethod = String(method || 'GET').toUpperCase()
  if (upperMethod === 'DELETE') return trService('Đang xóa dữ liệu...', 'Deleting data...')
  if (['POST', 'PUT', 'PATCH'].includes(upperMethod)) return trService('Đang xử lý yêu cầu...', 'Processing request...')
  return trService('Đang tải dữ liệu...', 'Loading data...')
}

