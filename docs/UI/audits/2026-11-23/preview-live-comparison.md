# Đối chiếu preview/live — GreenStep

Nhánh main, không apply stash/worktree khác. Preview đang dùng CrossChannelCampaignOverview, không phải MarketingManagerDashboardScreen cũ.

| Màn | Preview | Live | Nguyên nhân / hướng sửa |
|---|---|---|---|
| Overview | Bundle chiến dịch, 5 KPI, biểu đồ và bảng kênh | LiveManagerDashboard: 4 KPI quản trị, hai list chữ | Khác component; dùng analytics thật, giữ phần nhân sự/audit phụ |
| Audit | AuditLogScreen: toolbar, bảng metadata, detail | LiveAuditLog: input rời, detail generic | Giữ service/filter/export; khôi phục card/table/detail có nhãn |
| Budget | BudgetOptimizationPage: KPI/allocations/review | LiveManagerBudget lồng WorkflowPerformance, padding và title kép | Bỏ padding kép riêng MM, thêm hierarchy đúng ngân sách/kỳ/chỉ số |
| Reports | ReportsPage: các bước chọn kỳ/campaign/metric và summary phải | LiveManagerReports: hai card ngang, history list | Chia vùng trái/bên phải, summary động; giữ export/history thật |
| Competitor | CompetitorInsightsPage: config và hai vùng kết quả | LiveManagerCompetitors: banner và list card dọc | Khôi phục config/tracked/provider panel; không giả insight |

Preview có chỉ số AI/tokens/health và dữ liệu fixture: không đưa chúng vào live. API Audit chỉ trả metadata; không bổ sung before/after nhạy cảm vượt contract.

Đã mở cả preview và live bằng tài khoản MM GreenStep trong browser context riêng. Screenshot trực tiếp đã quan sát; công cụ lưu ảnh theo đường dẫn workspace bị từ chối nên đang xử lý lưu bằng chứng riêng. Chưa kết luận visual PASS.
