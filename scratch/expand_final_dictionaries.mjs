import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

const enPath = path.resolve('CastraView/src/i18n/locales/en.js');
const viPath = path.resolve('CastraView/src/i18n/locales/vi.js');

const enModule = await import(pathToFileURL(enPath).href + '?t=' + Date.now());
const viModule = await import(pathToFileURL(viPath).href + '?t=' + Date.now());

const en = enModule.default || enModule.en;
const vi = viModule.default || viModule.vi;

// 1. Members
en.marketingManager.members = {
  ...en.marketingManager.members,
  exportDirectory: "Export Directory",
  rolePermissionsMatrix: "Role Permissions Matrix",
  inviteMember: "Invite Member",
  policyNoticePrefix: "Policy Notice:",
  policyNoticeText: "The last Marketing Manager cannot be removed or demoted from this tenant.",
  enforcedByRouter: "ENFORCED BY PLATFORM ROUTER",
  enterpriseTier: "ENTERPRISE TIER",
  activeSession: "Active Session",
  kpiTotalMembers: "TOTAL MEMBERS",
  kpiActive: "ACTIVE",
  kpiPending: "PENDING",
  roleDistribution: "Role Distribution & Allocation",
  capacityCompliant: "100% capacity compliant",
  managerScopeDesc: "Full control & compliance authority",
  leaderScopeDesc: "Campaign execution & review",
  employeeScopeDesc: "Standard read & edit scope",
  churnRate: "Access churn rate over 30 days:",
  filterAllRoles: "Role: All Roles",
  filterAdmin: "Role: Marketing Manager",
  filterLeader: "Role: Leader",
  filterEmployee: "Role: Employee",
  filterAllStatuses: "Status: All Statuses",
  filterActive: "Status: Active",
  filterPending: "Status: Pending",
  showingMembers: "Showing {count} of {total} workspace members",
};

vi.marketingManager.members = {
  ...vi.marketingManager.members,
  exportDirectory: "Xuất danh bạ",
  rolePermissionsMatrix: "Ma trận phân quyền",
  inviteMember: "Mời thành viên",
  policyNoticePrefix: "Thông báo chính sách:",
  policyNoticeText: "Marketing Manager cuối cùng không thể bị xóa hoặc hạ cấp khỏi tổ chức này.",
  enforcedByRouter: "BẮT BUỘC BỞI PLATFORM ROUTER",
  enterpriseTier: "HẠNG DOANH NGHIỆP",
  activeSession: "Phiên hoạt động",
  kpiTotalMembers: "TỔNG THÀNH VIÊN",
  kpiActive: "ĐANG HOẠT ĐỘNG",
  kpiPending: "CHỜ DUYỆT",
  roleDistribution: "Phân bổ & Phân quyền vai trò",
  capacityCompliant: "100% tuân thủ hạn mức",
  managerScopeDesc: "Toàn quyền kiểm soát & tuân thủ",
  leaderScopeDesc: "Thực thi & đánh giá chiến dịch",
  employeeScopeDesc: "Phạm vi đọc & chỉnh sửa tiêu chuẩn",
  churnRate: "Tỷ lệ biến động quyền truy cập 30 ngày:",
  filterAllRoles: "Vai trò: Tất cả vai trò",
  filterAdmin: "Vai trò: Marketing Manager",
  filterLeader: "Vai trò: Leader",
  filterEmployee: "Vai trò: Nhân viên",
  filterAllStatuses: "Trạng thái: Tất cả trạng thái",
  filterActive: "Trạng thái: Đang hoạt động",
  filterPending: "Trạng thái: Chờ duyệt",
  showingMembers: "Hiển thị {count} trên {total} thành viên không gian làm việc",
};

// 2. Roles
en.marketingManager.roles = {
  ...en.marketingManager.roles,
  exportSpec: "Export Permissions Spec",
  guardrailTitle: "Final Marketing Manager Guardrail:",
  guardrailDesc: "The last Marketing Manager cannot be removed or demoted.",
  enforcedByRouter: "Enforced by Router",
  highestPrivilege: "Highest Privilege",
  governanceApproval: "Governance & Approval",
  executionScope: "Execution Scope",
  allowed: "Allowed",
  exceptLast: "(Except Last)",
  toBeConfirmed: "To Be Confirmed",
  denied: "Denied",
};

vi.marketingManager.roles = {
  ...vi.marketingManager.roles,
  exportSpec: "Xuất đặc tả phân quyền",
  guardrailTitle: "Rào chắn an toàn Marketing Manager:",
  guardrailDesc: "Marketing Manager cuối cùng không thể bị xóa hoặc hạ cấp.",
  enforcedByRouter: "Bắt buộc bởi Router",
  highestPrivilege: "Quyền hạn cao nhất",
  governanceApproval: "Quản trị & Phê duyệt",
  executionScope: "Phạm vi thực thi",
  allowed: "Được phép",
  exceptLast: "(Ngoại trừ người cuối)",
  toBeConfirmed: "Chờ xác nhận",
  denied: "Từ chối",
};

// 3. Approvals
en.marketingManager.approvals = {
  ...en.marketingManager.approvals,
  refreshQueue: "Refresh Queue",
  exportLog: "Export Approval Log",
  accessPolicyLabel: "Access Policy:",
  accessPolicyText: "Marketing Manager and Leader hold review and signoff authority (FR04). Employees are restricted.",
  enforcedByRbac: "Enforced by RBAC Engine",
  kpiTotal: "TOTAL IN QUEUE",
  kpiTotalSub: "Proposals registered",
  kpiPending: "PENDING REVIEW",
  kpiPendingSub: "Action required",
  kpiApproved: "APPROVED",
  kpiApprovedSub: "Campaign pipeline ready",
  kpiRejected: "REJECTED",
  kpiRejectedSub: "Archived with feedback",
};

vi.marketingManager.approvals = {
  ...vi.marketingManager.approvals,
  refreshQueue: "Làm mới hàng đợi",
  exportLog: "Xuất nhật ký phê duyệt",
  accessPolicyLabel: "Chính sách truy cập:",
  accessPolicyText: "Marketing Manager và Leader nắm quyền đánh giá và ký duyệt (FR04). Nhân viên bị giới hạn.",
  enforcedByRbac: "Thực thi bởi RBAC Engine",
  kpiTotal: "TỔNG TRONG HÀNG ĐỢI",
  kpiTotalSub: "Đề xuất đã ghi nhận",
  kpiPending: "CHỜ ĐÁNH GIÁ",
  kpiPendingSub: "Yêu cầu xử lý",
  kpiApproved: "ĐÃ PHÊ DUYỆT",
  kpiApprovedSub: "Sẵn sàng đưa vào chiến dịch",
  kpiRejected: "ĐÃ TỪ CHỐI",
  kpiRejectedSub: "Đã lưu trữ kèm phản hồi",
};

// 4. Audit
en.marketingManager.audit = {
  ...en.marketingManager.audit,
  exportCsv: "Export Audit Log (CSV)",
  exportFilteredCsv: "Export Filtered Log (CSV)",
  kpiTotalLogged: "TOTAL LOGGED EVENTS",
  kpiLast30Days: "EVENTS (LAST 30 DAYS)",
  kpiSecurityActions: "SECURITY ACTIONS",
  kpiPolicyRejections: "POLICY REJECTIONS",
  allModules: "All Modules",
  past30Days: "Past 30 Days",
  past7Days: "Past 7 Days",
};

vi.marketingManager.audit = {
  ...vi.marketingManager.audit,
  exportCsv: "Xuất nhật ký kiểm toán (CSV)",
  exportFilteredCsv: "Xuất nhật ký đã lọc (CSV)",
  kpiTotalLogged: "TỔNG SỰ KIỆN GHI NHẬN",
  kpiLast30Days: "SỰ KIỆN (30 NGÀY QUA)",
  kpiSecurityActions: "HÀNH ĐỘNG BẢO MẬT",
  kpiPolicyRejections: "TỪ CHỐI DO CHÍNH SÁCH",
  allModules: "Tất cả module",
  past30Days: "30 ngày qua",
  past7Days: "7 ngày qua",
};

// 5. System Admin Create Company
en.systemAdminScreen = {
  ...en.systemAdminScreen,
  createCompanyTitle: "Create Company Account",
  createCompanyDesc: "Provision a new isolated tenant organization on the CastraVision core cluster.",
  formOrgDetails: "Organization Details",
  step1of1: "Step 1 of 1",
  zeroEmployeePolicy: "Zero Employee Data Policy Active",
  clusterPlacement: "Cluster Placement",
  targetPolicy: "Target Policy",
  tenancyVerification: "Tenancy Verification",
  btnResetFields: "Reset Fields",
};

vi.systemAdminScreen = {
  ...vi.systemAdminScreen,
  createCompanyTitle: "Tạo tài khoản công ty",
  createCompanyDesc: "Khởi tạo một tổ chức tenant cô lập mới trên cụm máy chủ CastraVision.",
  formOrgDetails: "Chi tiết tổ chức",
  step1of1: "Bước 1 / 1",
  zeroEmployeePolicy: "Chính sách không dữ liệu nhân viên đang kích hoạt",
  clusterPlacement: "Vị trí cụm máy chủ",
  targetPolicy: "Chính sách mục tiêu",
  tenancyVerification: "Xác minh tổ chức",
  btnResetFields: "Đặt lại các trường",
};

// 6. Competitor Insights
en.sharedPages.competitorInsights = {
  ...en.sharedPages.competitorInsights,
  marketIntelligenceActive: "Market Intelligence • Active",
  last30Days: "Last 30 Days",
  emergingTrends: "Emerging Trends",
  estimatedOpportunities: "Estimated Opportunities",
  monitoredVsDiscovered: "Monitored vs. Discovered Competitors",
  manageTargets: "Manage Targets",
  classification: "Classification",
  channels: "Channels",
  recentActivity: "Recent Activity",
  viewOverview: "View Overview",
};

vi.sharedPages.competitorInsights = {
  ...vi.sharedPages.competitorInsights,
  marketIntelligenceActive: "Thông tin thị trường • Đang hoạt động",
  last30Days: "30 ngày qua",
  emergingTrends: "Xu hướng mới nổi",
  estimatedOpportunities: "Cơ hội ước tính",
  monitoredVsDiscovered: "Đối thủ đang theo dõi & được phát hiện",
  manageTargets: "Quản lý mục tiêu",
  classification: "Phân loại",
  channels: "Kênh quảng cáo",
  recentActivity: "Hoạt động gần đây",
  viewOverview: "Xem tổng quan",
};

// Write files
fs.writeFileSync(enPath, 'export const en = ' + JSON.stringify(en, null, 2) + ';\nexport default en;\n', 'utf8');
fs.writeFileSync(viPath, 'export const vi = ' + JSON.stringify(vi, null, 2) + ';\nexport default vi;\n', 'utf8');

console.log('Dictionaries updated successfully!');
