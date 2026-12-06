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
    return 'AI Agent đang tạo nội dung...'
  }
  if (cleanPath.includes('agent/content-validation')) {
    return 'AI Agent đang phân tích & đánh giá...'
  }
  if (cleanPath.includes('strategies/generate') || cleanPath.includes('leader/generate')) {
    return 'Đang tạo đề xuất chiến lược...'
  }
  if (cleanPath.includes('campaign-imports/upload')) {
    return 'Đang nhập dữ liệu chiến dịch...'
  }
  if (cleanPath.includes('marketing/meta-hierarchy')) {
    return 'Đang đồng bộ dữ liệu Meta Ads...'
  }
  if (cleanPath.includes('marketing/trending-keywords')) {
    return 'Đang tìm kiếm từ khóa xu hướng...'
  }
  if (cleanPath.includes('brand-safety')) {
    return 'Đang kiểm tra an toàn nội dung...'
  }
  if (cleanPath.includes('leader/decide')) {
    return 'Đang cập nhật quyết định phê duyệt...'
  }
  if (cleanPath.includes('invitations') || cleanPath.includes('members')) {
    return 'Đang cập nhật nhân sự Workspace...'
  }
  if (cleanPath.includes('workspace/env-settings')) {
    return 'Đang lưu cấu hình tích hợp Workspace...'
  }
  if (cleanPath.includes('business-profile')) {
    return 'Đang lưu hồ sơ doanh nghiệp...'
  }
  if (cleanPath.includes('leader/submit') || cleanPath.includes('leader/revise')) {
    return 'Đang gửi yêu cầu xét duyệt...'
  }
  if (cleanPath.includes('leader/campaigns')) {
    return 'Đang tải dữ liệu chiến dịch Team...'
  }
  if (cleanPath.includes('manager/reports') || cleanPath.includes('manager/competitors')) {
    return 'Đang tổng hợp dữ liệu báo cáo & đối thủ...'
  }
  const upperMethod = String(method || 'GET').toUpperCase()
  if (upperMethod === 'DELETE') return 'Đang xóa dữ liệu...'
  if (['POST', 'PUT', 'PATCH'].includes(upperMethod)) return 'Đang xử lý yêu cầu...'
  return 'Đang tải dữ liệu...'
}

