/**
 * MarketingManagerLayout.jsx — Universal Shared Layout for Marketing Manager
 * Integrates the standardized Sidebar, Header, and views matching approved Figma designs.
 */

import { useState, useEffect, useCallback } from 'react'
import LiveManagerDashboard from './screens/LiveManagerDashboard'
import LiveAuditLog from './screens/LiveAuditLog'
import ManagerSearch from './ManagerSearch'
import { managerSummary } from '../services/marketingManager'
import { useManagerQuery } from '../hooks/useManagerQuery'
import WorkflowPerformance from '../leader/screens/WorkflowPerformance'
import './company-admin.css'
import MarketingManagerSidebar from './MarketingManagerSidebar'
import MarketingManagerHeader from './MarketingManagerHeader'
import PersonnelPage from '../pages/membership/PersonnelPage'
import { membershipService } from '../services/membership'
import MembershipNotifications from '../pages/membership/MembershipNotifications'
import WorkflowInbox from '../leader/WorkflowInbox'
import {
  canAccessFR04ApprovalQueue,
  canAccessFR11AuditLog,
} from '../auth/permissions'

export default function MarketingManagerLayout({
  user,
  membership = null,
  profile,
  page = 'overview',
  setPage,
  onSignOut,
  notify,
  personnelService = membershipService,
  onSelectWorkspace,
  children,
}) {
  const [inviteModalOpen, setInviteModalOpen] = useState(false)
  const [notificationTarget, setNotificationTarget] = useState(null)
  const [headerSearch, setHeaderSearch] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [searchSelection, setSearchSelection] = useState(null)
  const [summaryRevision, setSummaryRevision] = useState(0)
  useEffect(() => {
    const update = () => setSummaryRevision(value => value + 1)
    window.addEventListener('castra:workflow-changed', update)
    return () => window.removeEventListener('castra:workflow-changed', update)
  }, [])
  const liveWorkspaceId = membership?.workspaceId
  const isLive = /^[0-9a-f-]{36}$/i.test(liveWorkspaceId || '')
  const summaryLoad = useCallback(signal => isLive ? managerSummary(liveWorkspaceId, signal) : Promise.resolve(null), [isLive, liveWorkspaceId])
  const summary = useManagerQuery(`${membership?.workspaceId}:${page}:${summaryRevision}`, summaryLoad)
  const liveName = isLive ? membership.workspaceName : (profile?.business_name || 'Chưa chọn Không gian làm việc')
  const pendingCount = isLive ? (summary.data?.pending ?? '—') : '—'

  // Manage drawer keyboard accessibility (Escape) and prevent background scrolling
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') setMobileMenuOpen(false)
    }
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden'
      window.addEventListener('keydown', handleKeyDown)
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [mobileMenuOpen])

  // Map internal page keys
  const activeKey =
    page === 'admin'
      ? 'overview'
      : page === 'budget-review'
        ? 'budget'
        : page

  function handleNavigate(targetPage) {
    setSearchSelection(null)
    if (setPage) {
      setPage(targetPage)
    }
  }

  function handleOpenInvite() {
    handleNavigate('members')
    setInviteModalOpen(true)
  }

  const pageTitleMap = {
    overview: 'Cross-Channel Campaign Overview',
    admin: 'Marketing Manager Console',
    members: 'Workspace Members & Access Control',
    roles: 'Role Management & RBAC Permissions',
    audit: 'System Audit Log',
    'audit-details': 'Audit Log Record Details',
    approvals: 'Proposal Approval Queue',
    budget: 'Budget Optimization & ROAS',
    'budget-review': 'Budget Recommendation Review',
    reports: 'Omnichannel Performance Reports',
    insights: 'Competitor Intelligence & Insights',
    import: 'Campaign Data Import',
    content: 'Content Studio',
    profile: 'Business Profile & Settings',
  }

  const currentTitle = pageTitleMap[page] || 'Marketing Manager Console'

  const canApprove = canAccessFR04ApprovalQueue(user, membership)
  const canViewAudit = canAccessFR11AuditLog(user, membership)

  return (
    <div className="flex h-screen overflow-hidden bg-[#0f131d] text-[#dfe2f1] font-sans antialiased">
      {/* ── UNIFIED SIDEBAR (Shared across all Marketing Manager screens) ── */}
      <MarketingManagerSidebar
        activeKey={activeKey}
        onNavigate={handleNavigate}
        pendingApprovalsCount={pendingCount}
        workspaceName={liveName}
        planName={isLive ? (membership?.workspaceName || 'Workspace') : 'Enterprise'}
        canApprove={canApprove}
        canViewAudit={canViewAudit}
      />

      {/* ── MOBILE DRAWER NAVIGATION ── */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/70 z-50 flex lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Menu điều hướng di động"
        >
          <div onClick={(e) => e.stopPropagation()} className="h-full">
            <MarketingManagerSidebar
              activeKey={activeKey}
              onNavigate={(target) => {
                handleNavigate(target)
                setMobileMenuOpen(false)
              }}
              pendingApprovalsCount={pendingCount}
              workspaceName={liveName}
              planName={isLive ? (membership?.workspaceName || 'Workspace') : 'Enterprise'}
              canApprove={canApprove}
              canViewAudit={canViewAudit}
              isDrawer
              onClose={() => setMobileMenuOpen(false)}
            />
          </div>
        </div>
      )}

      {/* ── MAIN CONTENT WRAPPER ── */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-[#0f131d]">
        {/* ── UNIFIED HEADER (Shared across all Marketing Manager screens) ── */}
        <MarketingManagerHeader
          workspaceName={liveName}
          onNavigate={handleNavigate}
          currentPageTitle={currentTitle}
          searchValue={headerSearch}
          onSearchChange={setHeaderSearch}
          user={user}
          onSignOut={onSignOut}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          notifications={<MembershipNotifications userId={user?.id} service={personnelService} onOpenResource={async item => {
            window.history.replaceState({}, '', window.location.pathname + window.location.search + '#personnel-requests')
            if (item.workspaceId !== membership?.workspaceId) onSelectWorkspace?.(item.workspaceId)
            setNotificationTarget(item.requestId || item.invitationId || 'requests')
            handleNavigate('members')
          }} />}
        />

        {/* ── PAGE CONTENT CANVAS ── */}
        <main className="flex-1 bg-[#0f131d] overflow-y-auto custom-scrollbar p-6 lg:p-8 space-y-6">
          <div className="max-w-7xl mx-auto space-y-6 w-full">
            {isLive && <ManagerSearch key={membership.workspaceId} query={headerSearch} workspaceId={membership.workspaceId} onSelect={item => { setSearchSelection(item); setHeaderSearch('') }} />}
            {searchSelection && (searchSelection.type === 'proposal' ? <WorkflowInbox key={searchSelection.id} initialId={searchSelection.id} /> : <WorkflowPerformance key={searchSelection.id} initialCampaign={searchSelection.id} onCreated={id => setSearchSelection({ type: 'proposal', id })} />)}
            {!searchSelection && <>
            {/* Screen 1: Marketing Manager Console Dashboard / Overview */}
            {!searchSelection && (page === 'overview' || page === 'admin') && (isLive ? <LiveManagerDashboard query={summary} membership={membership} user={user} onNavigate={handleNavigate} onInvite={handleOpenInvite} /> : (
              (children && (!Array.isArray(children) || children.some(Boolean)))
                ? children
                : (
                  <div className="flex flex-col items-center justify-center p-12 text-center rounded-xl bg-[#131926] border border-[#1e293b] space-y-4 max-w-xl mx-auto my-12" role="status">
                    <div className="w-16 h-16 rounded-full bg-warning/10 text-warning flex items-center justify-center text-3xl">
                      🏢
                    </div>
                    <h2 className="text-xl font-bold text-[#dfe2f1]">Chưa chọn Không gian làm việc</h2>
                    <p className="text-sm text-[#94a3b8] max-w-md">
                      Bạn chưa chọn hoặc chưa có Không gian làm việc hợp lệ để hiển thị dữ liệu chiến dịch.
                      Vui lòng chọn một Không gian làm việc hoặc liên hệ Quản trị viên để được cấp quyền.
                    </p>
                    {onSelectWorkspace && (
                      <button
                        type="button"
                        onClick={() => onSelectWorkspace?.()}
                        className="px-4 py-2 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary/90 transition-colors"
                      >
                        Chọn Không gian làm việc
                      </button>
                    )}
                  </div>
                )
            ))}

          {/* Screen 6: Workspace Members & Access Control */}
          {page === 'members' && (
            <PersonnelPage
              key={`${membership?.workspaceId}:${notificationTarget || ''}`}
              initialTab={notificationTarget || window.location.hash === '#personnel-requests' ? 'requests' : 'members'}
              initialSearch={notificationTarget && notificationTarget !== 'requests' ? notificationTarget : ''}
              workspaceId={membership?.workspaceId}
              userId={user?.id}
              service={personnelService}
              openInvite={inviteModalOpen}
              onInviteClose={() => setInviteModalOpen(false)}
              notify={notify}
            />
          )}

            {/* Screen 5: Role Management & RBAC */}
            {page === 'roles' && (
              isLive ? (
                <PersonnelPage
                  key={`${membership?.workspaceId}:roles`}
                  initialTab="members"
                  workspaceId={membership?.workspaceId}
                  userId={user?.id}
                  service={personnelService}
                  notify={notify}
                />
              ) : (
                (children && (!Array.isArray(children) || children.some(Boolean)))
                  ? children
                  : (
                    <div className="flex flex-col items-center justify-center p-12 text-center rounded-xl bg-[#131926] border border-[#1e293b] space-y-4 max-w-xl mx-auto my-12" role="status">
                      <div className="w-16 h-16 rounded-full bg-warning/10 text-warning flex items-center justify-center text-3xl">
                        👥
                      </div>
                      <h2 className="text-xl font-bold text-[#dfe2f1]">Phân quyền thành viên chưa sẵn sàng</h2>
                      <p className="text-sm text-[#94a3b8] max-w-md">
                        Cần có Không gian làm việc hợp lệ để quản lý vai trò và thành viên.
                      </p>
                    </div>
                  )
              )
            )}

          {/* Screen 7: Proposal Approval Queue (FR04 Gated) */}
          {page === 'approvals' && (
            <WorkflowInbox />
          )}

            {/* Screen 2 & 3: Audit Log and Details */}
            {page === 'audit' && isLive && <LiveAuditLog key={membership.workspaceId} workspaceId={membership.workspaceId} />}
            {page === 'audit' && !isLive && (
              (children && (!Array.isArray(children) || children.some(Boolean)))
                ? children
                : (
                  <div className="flex flex-col items-center justify-center p-12 text-center rounded-xl bg-[#131926] border border-[#1e293b] space-y-4 max-w-xl mx-auto my-12" role="status">
                    <div className="w-16 h-16 rounded-full bg-warning/10 text-warning flex items-center justify-center text-3xl">
                      📋
                    </div>
                    <h2 className="text-xl font-bold text-[#dfe2f1]">Nhật ký hoạt động chưa sẵn sàng</h2>
                    <p className="text-sm text-[#94a3b8] max-w-md">
                      Cần có Không gian làm việc hợp lệ để truy vấn lịch sử nhật ký kiểm toán từ hệ thống.
                    </p>
                  </div>
                )
            )}

            {/* Pass-through for existing workspace screens (Import, Content, Settings/Profile, Budget, Reports, Insights) */}
            {!['overview', 'admin', 'members', 'roles', 'approvals', 'audit'].includes(page) && (
              children
            )}
            </>}
          </div>
        </main>
      </div>


      {/* ── REUSABLE INVITE MEMBER MODAL ── */}
    </div>
  )
}
