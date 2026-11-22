import fs from 'node:fs'
import en from '../CastraView/src/i18n/locales/en.js'
import vi from '../CastraView/src/i18n/locales/vi.js'

const enPrivacy = {
  privacyNoticeMgmtTitle: 'TENANT PRIVACY BOUNDARY ACTIVE',
  privacyNoticeZeroPii: 'ZERO PII POLICY',
  privacyNoticeMgmtDesc: 'Employee count reflects aggregated tenant seat quota. Individual employee identities, profiles, directory rosters, and workspace marketing strategies remain strictly inaccessible to System Admin console accounts.',
  privacyNoticeNote: '*(Demonstration sandbox note: Architecture isolates tenant data; cryptographic enclave claims represent planned production specification.)*',
  privacyNoticeEnforcedTitle: 'Tenant Privacy Boundary Enforced',
  privacyNoticeZeroKnowledge: 'ZERO-KNOWLEDGE GUARD',
  privacyNoticeEnforcedDesc: 'System Admin role possesses tenant-level operational oversight only. Access to company-internal employee rosters, personal identifiable information (PII), workgroups, and private AI campaign outputs is strictly isolated by cryptographic zero-knowledge tenant partitions.',
}

const viPrivacy = {
  privacyNoticeMgmtTitle: 'RANH GIỚI BẢO MẬT KHÁCH HÀNG ĐANG HOẠT ĐỘNG',
  privacyNoticeZeroPii: 'CHÍNH SÁCH KHÔNG PII',
  privacyNoticeMgmtDesc: 'Số lượng nhân viên phản ánh định mức ghế tổng hợp của khách hàng. Danh tính, hồ sơ cá nhân, danh sách thư mục và chiến lược tiếp thị của không gian làm việc hoàn toàn không thể truy cập từ tài khoản điều khiển System Admin.',
  privacyNoticeNote: '*(Lưu ý môi trường demo: Kiến trúc cách ly dữ liệu khách hàng; các cơ chế bảo mật mật mã đại diện cho thông số sản phẩm dự kiến.)*',
  privacyNoticeEnforcedTitle: 'Ranh giới Bảo mật Khách hàng Được Thực thi',
  privacyNoticeZeroKnowledge: 'BẢO VỆ KHÔNG KIẾN THỨC',
  privacyNoticeEnforcedDesc: 'Vai trò System Admin chỉ có quyền giám sát vận hành ở cấp khách hàng. Quyền truy cập vào danh sách nhân viên nội bộ công ty, thông tin nhận dạng cá nhân (PII), nhóm làm việc và kết quả chiến dịch AI riêng tư được cách ly nghiêm ngặt bởi các phân vùng mật mã không kiến thức.',
}

Object.assign(en.systemAdminScreen, enPrivacy)
Object.assign(vi.systemAdminScreen, viPrivacy)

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

console.log('Successfully added privacy notice keys to en.js and vi.js!')
