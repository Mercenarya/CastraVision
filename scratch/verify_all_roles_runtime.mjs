import assert from 'node:assert/strict'
import { translate } from '../CastraView/src/i18n/index.js'

console.log('--- Verifying Real Translations Across All 4 Roles ---')

const testCases = [
  // System Admin
  { key: 'systemAdminScreen.telemetryRootConsole', en: 'INFRASTRUCTURE TELEMETRY // ROOT CONSOLE', vi: 'ĐO ĐẠC HẠ TẦNG // BẢNG ĐIỀU KHIỂN GỐC' },
  { key: 'systemAdminScreen.kpiTotalRegistered', en: 'TOTAL REGISTERED', vi: 'TỔNG ĐÃ ĐĂNG KÝ' },
  { key: 'systemAdminScreen.createCompanyTitle', en: 'Provision New Company Workspace', vi: 'Cấp mới Không gian Làm việc Công ty' },
  { key: 'systemAdminScreen.formCompanyName', en: 'Company Name', vi: 'Tên công ty' },

  // Marketing Manager
  { key: 'marketingManager.pageTitles.overview', en: 'Cross-Channel Campaign Overview', vi: 'Tổng quan chiến dịch đa kênh' },
  { key: 'marketingManager.dashboard.title', en: 'Marketing Governance & Performance Console', vi: 'Bảng điều khiển Quản trị & Hiệu suất Tiếp thị' },
  { key: 'marketingManager.members.title', en: 'Workspace Members', vi: 'Thành viên không gian làm việc' },
  { key: 'marketingManager.roles.title', en: 'Role Management & RBAC Permissions', vi: 'Quản lý vai trò & Phân quyền RBAC' },
  { key: 'marketingManager.approvals.title', en: 'Proposal Approval Queue', vi: 'Hàng đợi phê duyệt đề xuất' },
  { key: 'marketingManager.audit.title', en: 'System Audit Log', vi: 'Nhật ký kiểm toán hệ thống' },
  { key: 'marketingManager.inviteModal.title', en: 'Invite New Member', vi: 'Mời thành viên mới' },

  // Shared
  { key: 'sharedPages.competitorInsights.title', en: 'Competitor Intelligence & Insights', vi: 'Thông tin tình báo đối thủ cạnh tranh' },
  { key: 'sharedPages.budgetOptimization.title', en: 'Performance-Based Budget Allocation', vi: 'Phân bổ ngân sách dựa trên hiệu suất' },
  { key: 'sharedPages.recommendationReview.title', en: 'Review Budget Allocation Proposal', vi: 'Đánh giá đề xuất phân bổ ngân sách' },
  { key: 'sharedPages.reports.title', en: 'Export Periodic Reports', vi: 'Xuất báo cáo định kỳ' },

  // Leader
  { key: 'leaderPages.dashboard.assignedCampaigns', en: 'ASSIGNED CAMPAIGNS', vi: 'CHIẾN DỊCH ĐƯỢC GIAO' },
  { key: 'leaderPages.budgetReview.heading', en: 'Proposal Review — Dynamic Budget Reallocation', vi: 'Đánh giá đề xuất — Tái phân bổ ngân sách linh hoạt' },
  { key: 'leaderPages.campaigns.title', en: 'Campaign Management', vi: 'Quản lý chiến dịch' },
  { key: 'leaderPages.performance.title', en: 'Performance Diagnostics', vi: 'Chẩn đoán hiệu suất' },
  { key: 'leaderPages.strategyStudio.title', en: 'Autonomous Architecture Control', vi: 'Kiểm soát kiến trúc tự trị' },

  // Member
  { key: 'memberPages.dashboard.myPriorityTasks', en: 'My Priority Tasks', vi: 'Nhiệm vụ ưu tiên của tôi' },
  { key: 'memberPages.strategyReferences.title', en: 'Strategy References', vi: 'Tài liệu tham khảo chiến lược' },
  { key: 'memberPages.actorPages.budgetTitle', en: 'Budget Optimization Engine', vi: 'Bộ máy tối ưu hóa ngân sách' },
]

for (const tc of testCases) {
  const enVal = translate('en', tc.key)
  const viVal = translate('vi', tc.key)
  assert.equal(enVal, tc.en, `EN mismatch for ${tc.key}`)
  assert.equal(viVal, tc.vi, `VI mismatch for ${tc.key}`)
  console.log(`✅ [${tc.key}] -> EN: "${enVal}" | VI: "${viVal}"`)
}

console.log('\n>>> ALL 23 ROLE TRANSLATION TEST CASES VERIFIED PERFECTLY! <<<')
