import fs from 'node:fs'
import en from '../CastraView/src/i18n/locales/en.js'
import vi from '../CastraView/src/i18n/locales/vi.js'

const enExtra = {
  overviewBreadcrumb: 'Overview',
  backToCompanyManagement: 'Back to Company Management',
  validationError: 'Validation Error',
  timelineSyncTitle: 'Status Synchronized',
  timelineSyncDetail: 'Demo operational status refreshed from local telemetry (Simulated).',
  timelineDomainTitle: 'Domain Staged',
  timelineDomainDetail: 'Domain record staged in demo metadata (Simulated — no live DNS probe performed).',
  timelineCompanyTitle: 'Company Staged (Demo Session)',
  timelineCompanyDetail: 'Company added to the local demo session. No backend tenant or database schema was provisioned.',
  systemAdminActor: 'System Admin',
  uptimeUnavailableBadge: 'UNAVAILABLE',
  privacyIsolationActive: 'PRIVACY ISOLATION ACTIVE',
  dnsVerificationConfirmed: 'DNS Verification Confirmed (Mock)',
  dnsRecordUnverified: 'DNS Record Unverified',
  telemetryFeedActive: 'Telemetry Feed Active (Simulated)',
  nodeSimulated: '{node} (Simulated)',
  defaultNode: 'Enclave Node #04',
}

const viExtra = {
  overviewBreadcrumb: 'Tổng quan',
  backToCompanyManagement: 'Quay lại Quản lý công ty',
  validationError: 'Lỗi xác thực',
  timelineSyncTitle: 'Đồng bộ trạng thái',
  timelineSyncDetail: 'Trạng thái vận hành demo được làm mới từ dữ liệu đo từ xa cục bộ (Mô phỏng).',
  timelineDomainTitle: 'Giai đoạn tên miền',
  timelineDomainDetail: 'Bản ghi tên miền được tạo trong siêu dữ liệu demo (Mô phỏng — không thực hiện truy vấn DNS thực tế).',
  timelineCompanyTitle: 'Giai đoạn công ty (Phiên demo)',
  timelineCompanyDetail: 'Công ty được thêm vào phiên demo cục bộ. Không có khách hàng backend hoặc cấu trúc cơ sở dữ liệu nào được cấp phát.',
  systemAdminActor: 'Quản trị viên hệ thống',
  uptimeUnavailableBadge: 'KHÔNG KHẢ DỤNG',
  privacyIsolationActive: 'CÁCH LY QUYỀN RIÊNG TƯ ĐANG KÍCH HOẠT',
  dnsVerificationConfirmed: 'Xác minh DNS thành công (Mô phỏng)',
  dnsRecordUnverified: 'Bản ghi DNS chưa xác minh',
  telemetryFeedActive: 'Dữ liệu đo từ xa đang hoạt động (Mô phỏng)',
  nodeSimulated: '{node} (Mô phỏng)',
  defaultNode: 'Nút Enclave #04',
}

Object.assign(en.systemAdminScreen, enExtra)
Object.assign(vi.systemAdminScreen, viExtra)

fs.writeFileSync(
  'CastraView/src/i18n/locales/en.js',
  `const en = ${JSON.stringify(en, null, 2)}\n\nexport default en\n`,
  'utf-8'
)

fs.writeFileSync(
  'CastraView/src/i18n/locales/vi.js',
  `const vi = ${JSON.stringify(vi, null, 2)}\n\nexport default vi\n`,
  'utf-8'
)

console.log('Successfully added overview keys to en.js and vi.js!')
