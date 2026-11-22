import React from 'react'
import PropTypes from 'prop-types'
import {
  Building2,
  Users,
  FileCheck,
  Activity,
  Sparkles,
  Settings,
  UserPlus,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react'

export default function LiveManagerDashboard({ query, membership, user, onNavigate, onInvite }) {
  const { data, loading, error, reload } = query
  const totalMembers = data ? data.admins + data.leaders + data.employees : 0

  return (
    <section className="space-y-6 max-w-7xl mx-auto w-full pb-10" aria-label="Bảng điều khiển Marketing Manager">
      {/* ── 1. PAGE HEADER & QUICK ACTIONS ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container-lowest border border-outline-variant text-secondary text-xs font-mono font-medium">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary-container opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-secondary-container" />
              </span>
              SME AI ENGINE • SẴN SÀNG
            </span>
            <span className="text-xs text-on-surface-variant font-mono">
              Workspace ID: {membership?.workspaceId?.slice(0, 8)}…
            </span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold text-on-surface tracking-tight">
            Marketing Manager Dashboard
          </h1>
          <p className="text-sm text-on-surface-variant max-w-2xl">
            Quản trị không gian làm việc <strong className="text-on-surface font-semibold">{membership?.workspaceName}</strong>, kiểm soát phân quyền nhân sự và theo dõi báo cáo tiếp thị AI tập trung.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0">
          <button
            type="button"
            onClick={reload}
            disabled={loading}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface border border-outline-variant text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            title="Tải lại số liệu từ máy chủ"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-secondary ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface border border-outline-variant text-xs font-semibold transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-primary-container" />
            <span>Cài đặt hồ sơ</span>
          </button>
          <button
            type="button"
            onClick={onInvite}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-container hover:bg-primary-container/90 text-on-primary-container text-xs font-bold transition-all shadow-sm cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Mời nhân sự</span>
          </button>
        </div>
      </div>

      {/* ── 2. LOADING & ERROR STATES ── */}
      {loading && (
        <div className="p-8 text-center rounded-xl bg-surface-container border border-outline-variant text-on-surface-variant space-y-2" role="status">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto text-primary-container" />
          <p className="text-sm font-medium">Đang tải số liệu doanh nghiệp…</p>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-error-container/20 border border-error text-error text-sm flex items-center gap-3" role="alert">
          <span className="text-lg">⚠</span>
          <span>{error}</span>
          <button type="button" onClick={reload} className="ml-auto underline font-semibold cursor-pointer">
            Thử lại
          </button>
        </div>
      )}

      {/* ── 3. KPI METRIC CARDS (4 CARDS) ── */}
      {data && (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Chỉ số quan trọng">
            {/* Card 1: Doanh nghiệp */}
            <div className="bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col justify-between shadow-sm">
              <div className="flex items-center justify-between text-xs font-mono text-on-surface-variant uppercase tracking-wider">
                <span>Doanh nghiệp hiện tại</span>
                <Building2 className="w-4 h-4 text-primary-container" />
              </div>
              <div className="mt-3">
                <div className="text-xl lg:text-2xl font-bold text-on-surface truncate" title={membership.workspaceName}>
                  {membership.workspaceName}
                </div>
                <p className="text-xs text-on-surface-variant mt-1 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-success" />
                  <span>Không gian làm việc đã xác thực</span>
                </p>
              </div>
              <div className="mt-4 pt-2.5 border-t border-outline-variant/60 flex items-center justify-between text-xs text-on-surface-variant">
                <span>Vai trò của bạn:</span>
                <span className="font-mono font-bold text-primary-container uppercase">Marketing Manager</span>
              </div>
            </div>

            {/* Card 2: Thành viên */}
            <div className="bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col justify-between shadow-sm">
              <div className="flex items-center justify-between text-xs font-mono text-on-surface-variant uppercase tracking-wider">
                <span>Thành viên hoạt động</span>
                <Users className="w-4 h-4 text-secondary" />
              </div>
              <div className="mt-3 flex items-baseline gap-2.5">
                <span className="text-3xl font-bold text-on-surface">{totalMembers}</span>
                <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-surface-container-lowest text-secondary border border-outline-variant">
                  {totalMembers} hồ sơ
                </span>
              </div>
              <div className="w-full bg-surface-container-lowest h-1.5 rounded-full mt-3 overflow-hidden flex">
                <div className="bg-primary-container h-full" style={{ width: `${totalMembers ? (data.admins / totalMembers) * 100 : 33}%` }} title="Admins" />
                <div className="bg-secondary h-full" style={{ width: `${totalMembers ? (data.leaders / totalMembers) * 100 : 33}%` }} title="Leaders" />
                <div className="bg-tertiary-container h-full" style={{ width: `${totalMembers ? (data.employees / totalMembers) * 100 : 34}%` }} title="Employees" />
              </div>
              <div className="mt-2.5 pt-2 border-t border-outline-variant/60 text-xs text-on-surface-variant flex justify-between">
                <span>{data.admins} MGR</span>
                <span>{data.leaders} Leader</span>
                <span>{data.employees} Member</span>
              </div>
            </div>

            {/* Card 3: Đề xuất chờ duyệt */}
            <div className="bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col justify-between shadow-sm">
              <div className="flex items-center justify-between text-xs font-mono text-on-surface-variant uppercase tracking-wider">
                <span>Hàng đợi duyệt đề xuất</span>
                <FileCheck className="w-4 h-4 text-warning" />
              </div>
              <div className="mt-3 flex items-baseline gap-2.5">
                <span className="text-3xl font-bold text-on-surface">{data.pending}</span>
                <span className={`text-xs font-mono font-semibold px-2 py-0.5 rounded bg-surface-container-lowest border border-outline-variant ${data.pending > 0 ? 'text-warning' : 'text-success'}`}>
                  {data.pending > 0 ? 'Cần xử lý' : 'Đã duyệt hết'}
                </span>
              </div>
              <div className="mt-4 pt-2.5 border-t border-outline-variant/60 flex items-center justify-between text-xs text-on-surface-variant">
                <span>Trạng thái:</span>
                <button
                  type="button"
                  onClick={() => onNavigate('approvals')}
                  className="text-primary-container hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <span>Mở hàng đợi</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Card 4: Nhật ký kiểm toán 30 ngày */}
            <div className="bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col justify-between shadow-sm">
              <div className="flex items-center justify-between text-xs font-mono text-on-surface-variant uppercase tracking-wider">
                <span>Nhật ký kiểm toán 30 ngày</span>
                <Activity className="w-4 h-4 text-tertiary-container" />
              </div>
              <div className="mt-3 flex items-baseline gap-2.5">
                <span className="text-3xl font-bold text-on-surface">{data.recent.total}</span>
                <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-surface-container-lowest text-tertiary-container border border-outline-variant">
                  Ghi nhận UTC
                </span>
              </div>
              <div className="mt-4 pt-2.5 border-t border-outline-variant/60 flex items-center justify-between text-xs text-on-surface-variant">
                <span>Lịch sử hệ thống:</span>
                <button
                  type="button"
                  onClick={() => onNavigate('audit')}
                  className="text-primary-container hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <span>Xem chi tiết</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          </section>

          {/* ── 4. AI WORKFLOW PROMPT & NAVIGATION SHORTCUTS ── */}
          <div className="bg-surface-container border border-primary-container/40 rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-primary-container/20 border border-primary-container/40 flex items-center justify-center text-primary-container flex-shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-on-surface block">
                  Trung tâm Vận hành Chiến lược Tiếp thị SME
                </span>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Tận dụng AI để tự động phân tích thị trường, cân đối ngân sách theo ROAS và xuất báo cáo định kỳ cho các kênh Meta, Google và TikTok.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('budget')}
                className="px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-bright text-secondary border border-outline-variant text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Phân bổ ngân sách</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="px-3 py-1.5 rounded-lg bg-primary-container hover:bg-primary-container/90 text-on-primary-container text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>Xuất báo cáo định kỳ</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* ── 5. LOWER SPLIT: PERSONNEL OVERVIEW & AUDIT LOG FEED ── */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 6 cols: Personnel & Structure */}
            <div className="lg:col-span-6 bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col justify-between space-y-4 shadow-sm">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-outline-variant/60 pb-3">
                  <h2 className="text-base font-bold text-on-surface flex items-center gap-2">
                    <Users className="w-4 h-4 text-primary-container" />
                    <span>Cấu trúc nhân sự & Không gian làm việc</span>
                  </h2>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-surface-container-lowest text-on-surface-variant border border-outline-variant">
                    {totalMembers} Thành viên
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant/60 text-center">
                    <span className="text-[10px] font-mono uppercase text-on-surface-variant block">Quản trị</span>
                    <strong className="text-lg font-bold text-primary-container block mt-0.5">{data.admins}</strong>
                    <span className="text-[10px] text-on-surface-variant">Manager</span>
                  </div>
                  <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant/60 text-center">
                    <span className="text-[10px] font-mono uppercase text-on-surface-variant block">Trưởng nhóm</span>
                    <strong className="text-lg font-bold text-secondary block mt-0.5">{data.leaders}</strong>
                    <span className="text-[10px] text-on-surface-variant">Leader</span>
                  </div>
                  <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant/60 text-center">
                    <span className="text-[10px] font-mono uppercase text-on-surface-variant block">Nhân viên</span>
                    <strong className="text-lg font-bold text-tertiary-container block mt-0.5">{data.employees}</strong>
                    <span className="text-[10px] text-on-surface-variant">Employee</span>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-surface-container-lowest border border-outline-variant text-xs text-on-surface-variant space-y-1">
                  <div className="flex items-center justify-between">
                    <span>Tài khoản phiên làm việc:</span>
                    <strong className="text-on-surface font-mono">{user.full_name || user.email}</strong>
                  </div>
                  <p className="text-[11px] text-on-surface-variant/80 pt-1">
                    Số liệu phản ánh tư cách thành viên chính thức trong cơ sở dữ liệu. Quyền Marketing Manager được phân cấp phê duyệt các biến động ngân sách trên 20%.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('members')}
                  className="flex-1 py-2 px-3 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface border border-outline-variant text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-primary-container" />
                  <span>Quản lý thành viên</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('approvals')}
                  className="flex-1 py-2 px-3 rounded-lg bg-primary-container hover:bg-primary-container/90 text-on-primary-container text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <FileCheck className="w-3.5 h-3.5" />
                  <span>Hàng đợi duyệt ({data.pending})</span>
                </button>
              </div>
            </div>

            {/* Right 6 cols: Recent Audit Log Feed */}
            <div className="lg:col-span-6 bg-surface-container border border-outline-variant rounded-lg p-5 flex flex-col justify-between space-y-4 shadow-sm">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-outline-variant/60 pb-3">
                  <h2 className="text-base font-bold text-on-surface flex items-center gap-2">
                    <Activity className="w-4 h-4 text-tertiary-container" />
                    <span>Nhật ký kiểm toán gần đây</span>
                  </h2>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-surface-container-lowest text-on-surface-variant border border-outline-variant">
                    {data.recent.items.length} mới nhất
                  </span>
                </div>

                <div className="space-y-2">
                  {data.recent.items.length > 0 ? (
                    data.recent.items.slice(0, 4).map((log) => (
                      <div
                        key={log.id}
                        className="p-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant flex items-center justify-between text-xs gap-3"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-secondary flex-shrink-0" />
                          <span className="font-semibold text-on-surface truncate">{log.action}</span>
                          <span className="text-on-surface-variant font-mono text-[11px] truncate">({log.entity_type})</span>
                        </div>
                        <span className="text-[11px] font-mono text-on-surface-variant flex-shrink-0">
                          {new Date(log.created_at).toLocaleDateString('vi-VN')}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="p-6 text-center text-xs text-on-surface-variant bg-surface-container-lowest rounded-lg border border-outline-variant">
                      Chưa ghi nhận sự kiện kiểm toán mới trong chu kỳ này.
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('audit')}
                className="w-full py-2 px-3 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface border border-outline-variant text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Xem toàn bộ nhật ký hệ thống</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  )
}

LiveManagerDashboard.propTypes = {
  query: PropTypes.shape({
    data: PropTypes.object,
    loading: PropTypes.bool,
    error: PropTypes.string,
    reload: PropTypes.func,
  }).isRequired,
  membership: PropTypes.shape({
    workspaceId: PropTypes.string,
    workspaceName: PropTypes.string,
    role: PropTypes.string,
  }).isRequired,
  user: PropTypes.shape({
    id: PropTypes.string,
    full_name: PropTypes.string,
    email: PropTypes.string,
    role: PropTypes.string,
  }).isRequired,
  onNavigate: PropTypes.func.isRequired,
  onInvite: PropTypes.func.isRequired,
}
