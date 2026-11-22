# Detailed UI Differences: Current vs HEAD vs origin/Dat

## MarketingManagerLayout.jsx
- Path: `CastraView/src/company-admin/MarketingManagerLayout.jsx`
- Status: Identical to origin/Dat
- Diff vs HEAD: 302 lines

```diff
diff --git a/CastraView/src/company-admin/MarketingManagerLayout.jsx b/CastraView/src/company-admin/MarketingManagerLayout.jsx
index c8e7127..e5d58f5 100644
--- a/CastraView/src/company-admin/MarketingManagerLayout.jsx
+++ b/CastraView/src/company-admin/MarketingManagerLayout.jsx
@@ -3,16 +3,22 @@
  * Integrates the standardized Sidebar, Header, and views matching approved Figma designs.
  */
 
-import { useState, useEffect } from 'react'
-import { useLanguage } from '@/hooks/useLanguage'
+import { useState, useEffect, useCallback } from 'react'
+import LiveManagerDashboard from './screens/LiveManagerDashboard'
+import LiveAuditLog from './screens/LiveAuditLog'
+import ManagerSearch from './ManagerSearch'
+import { managerSummary } from '../services/marketingManager'
+import { useManagerQuery } from '../hooks/useManagerQuery'
+import WorkflowPerformance from '../leader/screens/WorkflowPerformance'
 import './company-admin.css'
 import MarketingManagerSidebar from './MarketingManagerSidebar'
 import MarketingManagerHeader from './MarketingManagerHeader'
-import InviteMemberModal from './screens/InviteMemberModal'
 import MarketingManagerDashboardScreen from './screens/MarketingManagerDashboardScreen'
-import WorkspaceMembersScreen from './screens/WorkspaceMembersScreen'
+import PersonnelPage from '../pages/membership/PersonnelPage'
+import { membershipService } from '../services/membership'
+import MembershipNotifications from '../pages/membership/MembershipNotifications'
 import RoleManagementScreen from './screens/RoleManagementScreen'
-import ApprovalQueueScreen from './screens/ApprovalQueueScreen'
+import WorkflowInbox from '../leader/WorkflowInbox'
 import AuditLogScreen from './screens/AuditLogScreen'
 import AuditLogDetailsScreen from './screens/AuditLogDetailsScreen'
 import {
@@ -29,14 +35,16 @@ import {
 
 export default function MarketingManagerLayout({
   user,
+  membership = null,
   profile,
   page = 'overview',
   setPage,
   onSignOut,
   notify,
+  personnelService = membershipService,
+  onSelectWorkspace,
   children,
 }) {
-  const { t } = useLanguage()
   const [workspace] = useState(() => ({
     ...INITIAL_WORKSPACE,
     name: profile?.business_name || INITIAL_WORKSPACE.name,
@@ -45,12 +53,27 @@ export default function MarketingManagerLayout({
       : INITIAL_WORKSPACE.fullName,
   }))
 
-  const [members, setMembers] = useState(INITIAL_MEMBERS)
-  const [proposals, setProposals] = useState(INITIAL_PROPOSALS)
+  const [members] = useState(INITIAL_MEMBERS)
+  const [proposals] = useState(INITIAL_PROPOSALS)
   const [auditLogs] = useState(INITIAL_AUDIT_LOGS)
   const [selectedAuditRecord, setSelectedAuditRecord] = useState(null)
   const [inviteModalOpen, setInviteModalOpen] = useState(false)
+  const [notificationTarget, setNotificationTarget] = useState(null)
+  const [headerSearch, setHeaderSearch] = useState('')
   const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
+  const [searchSelection, setSearchSelection] = useState(null)
+  const [summaryRevision, setSummaryRevision] = useState(0)
+  useEffect(() => {
+    const update = () => setSummaryRevision(value => value + 1)
+    window.addEventListener('castra:workflow-changed', update)
+    return () => window.removeEventListener('castra:workflow-changed', update)
+  }, [])
+  const liveWorkspaceId = membership?.workspaceId
+  const isLive = /^[0-9a-f-]{36}$/i.test(liveWorkspaceId || '')
+  const summaryLoad = useCallback(signal => isLive ? managerSummary(liveWorkspaceId, signal) : Promise.resolve(null), [isLive, liveWorkspaceId])
+  const summary = useManagerQuery(`${membership?.workspaceId}:${page}:${summaryRevision}`, summaryLoad)
+  const liveName = isLive ? membership.workspaceName : workspace.name
+  const pendingCount = isLive ? (summary.data?.pending ?? '—') : proposals.filter(p => p.status === 'pending' || p.status === 'edited').length
 
   // Manage drawer keyboard accessibility (Escape) and prevent background scrolling
   useEffect(() => {
@@ -78,49 +101,17 @@ export default function MarketingManagerLayout({
         : page
 
   function handleNavigate(targetPage) {
+    setSearchSelection(null)
     if (setPage) {
       setPage(targetPage)
     }
   }
 
   function handleOpenInvite() {
+    handleNavigate('members')
     setInviteModalOpen(true)
   }
 
-  async function handleInviteMember({ email: _email, role: _role } = {}) {
-    // Phase 4.1: Strictly prevent creating fake member records or claiming email delivery
-    // when no authoritative backend invitation endpoint exists.
-    notify?.(t('marketingManager.inviteNotAvailable'), 'warning')
-    return {
-      success: false,
-      error: 'Invitations are not available yet. Email delivery has not been configured.',
-    }
-  }
-
-  function handleUpdateMemberRole(memberId, newRole) {
-    setMembers((prev) =>
-      prev.map((m) => {
-        if (m.id === memberId) {
-          return {
-            ...m,
-            role: newRole,
-            permissionsSummary:
-              newRole === 'Admin'
-                ? 'Full access, RBAC, Approvals, Billing & Audit'
-                : newRole === 'Manager'
-                  ? 'FR04 Proposal Approval, Edit Proposals, Strategy'
-                  : 'FR02 Strategy & FR03 Content Creation, Data Import',
-          }
-        }
... (182 more lines truncated)
```

## MarketingManagerSidebar.jsx
- Path: `CastraView/src/company-admin/MarketingManagerSidebar.jsx`
- Status: Identical to origin/Dat
- Diff vs HEAD: 49 lines

```diff
diff --git a/CastraView/src/company-admin/MarketingManagerSidebar.jsx b/CastraView/src/company-admin/MarketingManagerSidebar.jsx
index e172455..3e32a8f 100644
--- a/CastraView/src/company-admin/MarketingManagerSidebar.jsx
+++ b/CastraView/src/company-admin/MarketingManagerSidebar.jsx
@@ -59,12 +59,12 @@ export default function MarketingManagerSidebar({
           role="button"
           tabIndex={0}
           onClick={() => {
-            if (activeKey !== 'overview') onNavigate('overview')
+            onNavigate('overview')
             if (isDrawer && onClose) onClose()
           }}
           onKeyDown={(e) => {
             if (e.key === 'Enter') {
-              if (activeKey !== 'overview') onNavigate('overview')
+              onNavigate('overview')
               if (isDrawer && onClose) onClose()
             }
           }}
@@ -136,9 +136,7 @@ export default function MarketingManagerSidebar({
                       : 'text-[#c7c4d7] hover:text-[#dfe2f1] hover:bg-[#262a35]/60'
                   }`}
                   onClick={() => {
-                    if (activeKey !== item.key) {
-                      onNavigate(item.key)
-                    }
+                    onNavigate(item.key)
                     if (isDrawer && onClose) onClose()
                   }}
                   aria-current={isActive ? 'page' : undefined}
@@ -193,8 +191,12 @@ export default function MarketingManagerSidebar({
       {/* Bottom Footer Area (Inside Sidebar) */}
       <div className="p-3 border-t border-[#464554] bg-[#171b26] flex-shrink-0">
         <div
-          className="bg-[#0a0e18] border border-[#464554]/70 rounded-lg p-2.5 flex items-center justify-between"
+          className="bg-[#0a0e18] border border-[#464554]/70 rounded-lg p-2.5 flex items-center justify-between cursor-pointer hover:border-[#8083ff]/50 transition-colors"
+          role="button"
+          tabIndex={0}
           title="Active Company Workspace"
+          onClick={() => onNavigate('overview')}
+          onKeyDown={(e) => e.key === 'Enter' && onNavigate('overview')}
         >
           <div className="flex items-center gap-2.5 min-w-0">
             <div className="w-7 h-7 rounded bg-[#262a35] border border-[#464554] flex items-center justify-center text-[11px] font-bold text-[#dfe2f1] flex-shrink-0">
@@ -217,4 +219,3 @@ export default function MarketingManagerSidebar({
     </aside>
   )
 }
-
```

## MarketingManagerHeader.jsx
- Path: `CastraView/src/company-admin/MarketingManagerHeader.jsx`
- Status: Identical to origin/Dat
- Diff vs HEAD: 179 lines

```diff
diff --git a/CastraView/src/company-admin/MarketingManagerHeader.jsx b/CastraView/src/company-admin/MarketingManagerHeader.jsx
index 26d9157..70754d9 100644
--- a/CastraView/src/company-admin/MarketingManagerHeader.jsx
+++ b/CastraView/src/company-admin/MarketingManagerHeader.jsx
@@ -7,6 +7,7 @@ import { useState, useRef, useEffect } from 'react'
 import { useLanguage } from '@/hooks/useLanguage'
 import { LanguageDropdownSubmenu } from '@/components/LanguageDropdownSubmenu'
 import {
+  IconSearch,
   IconSignOut,
   IconUser,
 } from './ui/Icons'
@@ -14,9 +15,12 @@ import {
 export default function MarketingManagerHeader({
   workspaceName = 'Workspace',
   currentPageTitle = 'Marketing Manager Console',
+  searchValue = '',
+  onSearchChange,
   user,
   onSignOut,
   onOpenMobileMenu,
+  notifications,
   onNavigate,
 }) {
   const { t } = useLanguage()
@@ -63,11 +67,11 @@ export default function MarketingManagerHeader({
 
   return (
     <header
-      className="sticky top-0 h-16 bg-[#171b26] border-b border-[#464554] px-4 sm:px-6 flex items-center justify-between flex-shrink-0 z-20"
+      className="h-16 bg-[#171b26] border-b border-[#464554] px-6 flex items-center justify-between flex-shrink-0 z-20"
       aria-label="Marketing Manager Header"
     >
       {/* Left side: Mobile hamburger & Breadcrumbs */}
-      <div className="flex items-center gap-3 min-w-0">
+      <div className="flex items-center gap-3">
         <button
           type="button"
           className="lg:hidden p-1.5 text-[#c7c4d7] hover:text-[#dfe2f1] hover:bg-[#262a35] rounded-md transition-colors cursor-pointer"
@@ -91,35 +95,51 @@ export default function MarketingManagerHeader({
         </button>
 
         {/* Breadcrumb Navigation */}
-        <div className="flex items-center gap-2 text-[13px] font-medium text-[#c7c4d7] truncate">
+        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[13px] font-medium text-[#c7c4d7]">
           <span
-            className="hover:text-[#dfe2f1] cursor-pointer transition-colors whitespace-nowrap"
+            className="hover:text-[#dfe2f1] cursor-pointer transition-colors"
             onClick={() => onNavigate?.('overview')}
           >
             {workspaceName}
           </span>
           <svg
-            className="w-3.5 h-3.5 text-[#464554] flex-shrink-0"
-            viewBox="0 0 24 24"
+            className="w-3.5 h-3.5 text-[#464554]"
             fill="none"
             stroke="currentColor"
-            strokeWidth="2.5"
             strokeLinecap="round"
             strokeLinejoin="round"
+            strokeWidth="2.5"
+            viewBox="0 0 24 24"
           >
             <polyline points="9 18 15 12 9 6" />
           </svg>
-          <span className="text-[#dfe2f1] font-semibold truncate">{currentPageTitle}</span>
-        </div>
+          <span className="text-[#dfe2f1] font-semibold">{currentPageTitle}</span>
+        </nav>
       </div>
 
       {/* Header Actions & Utilities */}
-      <div className="flex items-center gap-3 sm:gap-5 flex-shrink-0">
+      <div className="flex items-center gap-4 sm:gap-5">
+        {/* Global Search Field (optional) */}
+        {onSearchChange && (
+          <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0a0e18] border border-[#464554]/60 text-xs text-[#c7c4d7] w-64">
+            <IconSearch size={14} className="text-[#908fa0]" />
+            <input
+              type="search"
+              className="bg-transparent border-0 outline-none text-[#dfe2f1] placeholder-[#908fa0] w-full text-xs"
+              placeholder="Tìm chiến dịch, đề xuất…"
+              maxLength={120}
+              value={searchValue}
+              onChange={(e) => onSearchChange(e.target.value)}
+              aria-label="Global search"
+            />
+          </div>
+        )}
+
         {/* System Status Indicator */}
         <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0a0e18] border border-[#464554]/60">
           <span className="relative flex h-2 w-2">
-            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#28A745] opacity-75" />
-            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#28A745]" />
+            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#03b5d3] opacity-75" />
+            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#03b5d3]" />
           </span>
           <span className="text-[12px] font-medium text-[#c7c4d7]">{t('header.allSystemsNominal')}</span>
         </div>
@@ -127,28 +147,7 @@ export default function MarketingManagerHeader({
         <div className="hidden sm:block h-5 w-px bg-[#464554]" />
 
         {/* Notifications Icon Button */}
-        <button
-          type="button"
-          className="relative p-2 text-[#c7c4d7] hover:text-[#dfe2f1] hover:bg-[#262a35] rounded-lg transition-colors focus:outline-none cursor-pointer"
-          aria-label={t('navigation.notifications')}
-          title="3 unread notifications"
-        >
-          <svg
-            className="w-4 h-4"
-            fill="none"
-            stroke="currentColor"
-            strokeLinecap="round"
-            strokeLinejoin="round"
-            strokeWidth="2"
-            viewBox="0 0 24 24"
-          >
... (59 more lines truncated)
```

## LeaderLayout.jsx
- Path: `CastraView/src/leader/LeaderLayout.jsx`
- Status: Identical to origin/Dat
- Diff vs HEAD: 86 lines

```diff
diff --git a/CastraView/src/leader/LeaderLayout.jsx b/CastraView/src/leader/LeaderLayout.jsx
index 437dfc5..2a8ba7c 100644
--- a/CastraView/src/leader/LeaderLayout.jsx
+++ b/CastraView/src/leader/LeaderLayout.jsx
@@ -24,6 +24,7 @@ const PAGE_TITLES = {
   'team-tasks': 'Team Tasks',
   profile: 'Account Settings',
   notifications: 'Notifications',
+  proposal: 'Proposal Review',
 }
 
 /**
@@ -42,16 +43,18 @@ export default function LeaderLayout({
   page = 'overview',
   setPage,
   logout,
+  notificationCount,
+  approvalCount,
   children,
 }) {
   const { t } = useLanguage()
   const [profileDropdownOpen, setProfileDropdownOpen] = useState(false)
   const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
 
-  const userName = user?.full_name || 'David Kross'
-  const userEmail = user?.email || 'd.kross@acmecorp.com'
-  const companyName = profile?.business_name || 'Acme Corp Enterprise'
-  const companyCode = 'acme-corp-prod-01'
+  const userName = user?.full_name || user?.email || 'Tài khoản'
+  const userEmail = user?.email || ''
+  const companyName = profile?.business_name || 'Workspace'
+  const companyCode = profile?.workspace_id || ''
 
   const userInitials = userName
     ? userName
@@ -88,6 +91,7 @@ export default function LeaderLayout({
         onNavigate={setPage}
         companyName={companyName}
         companyCode={companyCode}
+        approvalCount={approvalCount}
       />
 
       {/* Mobile Drawer Backdrop & Sidebar */}
@@ -110,6 +114,7 @@ export default function LeaderLayout({
               onClose={() => setMobileMenuOpen(false)}
               companyName={companyName}
               companyCode={companyCode}
+              approvalCount={approvalCount}
             />
           </div>
         </div>
@@ -177,7 +182,7 @@ export default function LeaderLayout({
                 <span className="relative inline-flex rounded-full h-2 w-2 bg-[#28A745]" />
               </span>
               <span className="text-[12px] font-medium text-[#c7c4d7]">
-                {t('header.allSystemsNominal')}
+                Leader Workspace
               </span>
             </div>
 
@@ -187,7 +192,7 @@ export default function LeaderLayout({
             <button
               type="button"
               className="relative p-2 text-[#c7c4d7] hover:text-[#dfe2f1] hover:bg-[#262a35] rounded-lg transition-colors focus:outline-none"
-              aria-label={t('navigation.notifications')}
+              aria-label={`${notificationCount ?? '—'} thông báo chưa đọc`}
               onClick={() => setPage?.('notifications')}
             >
               <svg
@@ -203,7 +208,7 @@ export default function LeaderLayout({
                 <path d="M13.73 21a2 2 0 0 1-3.46 0" />
               </svg>
               <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#ffb4ab] text-[#690005] text-[10px] font-extrabold flex items-center justify-center leading-none ring-2 ring-[#171b26]">
-                5
+                {notificationCount ?? '—'}
               </span>
             </button>
 
@@ -311,5 +316,7 @@ LeaderLayout.propTypes = {
   page: PropTypes.string,
   setPage: PropTypes.func,
   logout: PropTypes.func,
+  notificationCount: PropTypes.number,
+  approvalCount: PropTypes.number,
   children: PropTypes.node,
 }
```

## LeaderSidebar.jsx
- Path: `CastraView/src/leader/LeaderSidebar.jsx`
- Status: Identical to origin/Dat
- Diff vs HEAD: 27 lines

```diff
diff --git a/CastraView/src/leader/LeaderSidebar.jsx b/CastraView/src/leader/LeaderSidebar.jsx
index a3cc6f5..a73dc46 100644
--- a/CastraView/src/leader/LeaderSidebar.jsx
+++ b/CastraView/src/leader/LeaderSidebar.jsx
@@ -22,6 +22,7 @@ export default function LeaderSidebar({
   onClose,
   companyName = 'Acme Corp Enterprise',
   companyCode = 'acme-corp-prod-01',
+  approvalCount,
 }) {
   // Map internal/subpage navigation keys to active sidebar item
   const resolveActiveKey = (key) => {
@@ -43,7 +44,7 @@ export default function LeaderSidebar({
 
   return (
     <RoleSidebar
-      navItems={LEADER_NAV_ITEMS}
+      navItems={LEADER_NAV_ITEMS.map(item => item.key === 'approvals' ? { ...item, badge: approvalCount || undefined } : item)}
       activeKey={resolveActiveKey(activeKey)}
       onNavigate={onNavigate}
       sectionTitle="WORKSPACE NAVIGATION"
@@ -64,4 +65,5 @@ LeaderSidebar.propTypes = {
   onClose: PropTypes.func,
   companyName: PropTypes.string,
   companyCode: PropTypes.string,
+  approvalCount: PropTypes.number,
 }
```

## MemberLayout.jsx
- Path: `CastraView/src/member/MemberLayout.jsx`
- Status: Identical to origin/Dat
- Diff vs HEAD: 127 lines

```diff
diff --git a/CastraView/src/member/MemberLayout.jsx b/CastraView/src/member/MemberLayout.jsx
index c7eae15..1c8adaf 100644
--- a/CastraView/src/member/MemberLayout.jsx
+++ b/CastraView/src/member/MemberLayout.jsx
@@ -5,16 +5,16 @@ import { LanguageDropdownSubmenu } from '@/components/LanguageDropdownSubmenu'
 import EmployeeSidebar from './EmployeeSidebar'
 
 const MEMBER_PAGE_TITLES = {
-  overview: 'My Dashboard',
-  tasks: 'My Tasks',
-  'emp-tasks': 'My Tasks',
-  content: 'Content Studio',
-  'assigned-campaigns': 'Assigned Campaigns',
-  campaigns: 'Assigned Campaigns',
-  submissions: 'My Submissions',
-  strategy: 'Strategy Reference',
-  notifications: 'Notifications',
-  profile: 'My Profile',
+  overview: 'navigation.overview',
+  tasks: 'navigation.myTasks',
+  'emp-tasks': 'navigation.myTasks',
+  content: 'navigation.contentGen',
+  'assigned-campaigns': 'navigation.assignedCampaigns',
+  campaigns: 'navigation.assignedCampaigns',
+  submissions: 'navigation.mySubmissions',
+  strategy: 'navigation.strategyReference',
+  notifications: 'navigation.notifications',
+  profile: 'navigation.settings',
 }
 
 /**
@@ -30,6 +30,9 @@ const MEMBER_PAGE_TITLES = {
 export default function MemberLayout({
   user,
   profile,
+  workspaceId,
+  unreadCount,
+  taskCount,
   page = 'overview',
   setPage,
   logout,
@@ -39,10 +42,10 @@ export default function MemberLayout({
   const [profileDropdownOpen, setProfileDropdownOpen] = useState(false)
   const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
 
-  const userName = user?.full_name || 'Alex Mercer'
-  const userEmail = user?.email || 'alex.mercer@acmecorp.com'
-  const companyName = profile?.business_name || 'Acme Corp Enterprise'
-  const companyCode = 'acme-corp-prod-01'
+  const userName = user?.full_name || user?.email || 'Người dùng'
+  const userEmail = user?.email || ''
+  const companyName = profile?.business_name || 'Workspace'
+  const companyCode = workspaceId || ''
 
   const userInitials = userName
     ? userName
@@ -79,6 +82,8 @@ export default function MemberLayout({
         onNavigate={setPage}
         companyName={companyName}
         companyCode={companyCode}
+        unreadCount={unreadCount}
+        taskCount={taskCount}
       />
 
       {/* Mobile Drawer Backdrop & Sidebar */}
@@ -101,6 +106,8 @@ export default function MemberLayout({
               onClose={() => setMobileMenuOpen(false)}
               companyName={companyName}
               companyCode={companyCode}
+              unreadCount={unreadCount}
+              taskCount={taskCount}
             />
           </div>
         </div>
@@ -154,7 +161,7 @@ export default function MemberLayout({
                 <polyline points="9 18 15 12 9 6" />
               </svg>
               <span className="text-[#dfe2f1] font-semibold truncate">
-                {MEMBER_PAGE_TITLES[page] || t('navigation.dashboard')}
+                {t(MEMBER_PAGE_TITLES[page] || 'navigation.overview')}
               </span>
             </div>
           </div>
@@ -163,12 +170,8 @@ export default function MemberLayout({
           <div className="flex items-center gap-3 sm:gap-5 flex-shrink-0">
             {/* System Status Widget */}
             <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0a0e18] border border-[#464554]/60">
-              <span className="relative flex h-2 w-2">
-                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#28A745] opacity-75" />
-                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#28A745]" />
-              </span>
               <span className="text-[12px] font-medium text-[#c7c4d7]">
-                {t('header.allSystemsNominal')}
+                {t('employeeLive.monitoringUnavailable')}
               </span>
             </div>
 
@@ -193,9 +196,7 @@ export default function MemberLayout({
                 <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                 <path d="M13.73 21a2 2 0 0 1-3.46 0" />
               </svg>
-              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#ffb4ab] text-[#690005] text-[10px] font-extrabold flex items-center justify-center leading-none ring-2 ring-[#171b26]">
-                2
-              </span>
+              {Number.isInteger(unreadCount) && unreadCount > 0 && <span className="absolute right-0 top-0 rounded-full bg-info px-1 text-xs text-info-foreground">{unreadCount}</span>}
             </button>
 
             <div className="h-5 w-px bg-[#464554]" />
@@ -264,7 +265,7 @@ export default function MemberLayout({
                     {t('navigation.myTasks')}
                   </button>
                   <div className="my-1 border-t border-[#464554]/60" />
-                  <LanguageDropdownSubmenu />
+                  <LanguageDropdownSubmenu onLanguageChange={() => setProfileDropdownOpen(false)} />
                   <div className="my-1 border-t border-[#464554]/60" />
                   <button
                     type="button"
@@ -299,6 +300,9 @@ MemberLayout.propTypes = {
     role: PropTypes.string,
   }),
... (7 more lines truncated)
```

## EmployeeSidebar.jsx
- Path: `CastraView/src/member/EmployeeSidebar.jsx`
- Status: Identical to origin/Dat
- Diff vs HEAD: 33 lines

```diff
diff --git a/CastraView/src/member/EmployeeSidebar.jsx b/CastraView/src/member/EmployeeSidebar.jsx
index b4e0bcd..820d18a 100644
--- a/CastraView/src/member/EmployeeSidebar.jsx
+++ b/CastraView/src/member/EmployeeSidebar.jsx
@@ -20,8 +20,10 @@ export default function EmployeeSidebar({
   onNavigate,
   isDrawer = false,
   onClose,
-  companyName = 'Acme Corp Enterprise',
-  companyCode = 'acme-corp-prod-01',
+  companyName = 'Workspace',
+  companyCode = '',
+  unreadCount,
+  taskCount,
 }) {
   // Map internal/subpage navigation keys to active sidebar item
   const resolveActiveKey = (key) => {
@@ -32,7 +34,7 @@ export default function EmployeeSidebar({
 
   return (
     <RoleSidebar
-      navItems={EMPLOYEE_NAV_ITEMS}
+      navItems={EMPLOYEE_NAV_ITEMS.map(item => item.key === 'notifications' && Number.isInteger(unreadCount) ? { ...item, badge: unreadCount } : item.key === 'tasks' && Number.isInteger(taskCount) ? { ...item, badge: taskCount } : item)}
       activeKey={resolveActiveKey(activeKey)}
       onNavigate={onNavigate}
       sectionTitle="WORKSPACE NAVIGATION"
@@ -53,4 +55,6 @@ EmployeeSidebar.propTypes = {
   onClose: PropTypes.func,
   companyName: PropTypes.string,
   companyCode: PropTypes.string,
+  unreadCount: PropTypes.number,
+  taskCount: PropTypes.number,
 }
```

## SystemAdminLayout.jsx
- Path: `CastraView/src/system-admin/SystemAdminLayout.jsx`
- Status: Identical to origin/Dat
- Diff vs HEAD: 170 lines

```diff
diff --git a/CastraView/src/system-admin/SystemAdminLayout.jsx b/CastraView/src/system-admin/SystemAdminLayout.jsx
index 5348cb9..08f5397 100644
--- a/CastraView/src/system-admin/SystemAdminLayout.jsx
+++ b/CastraView/src/system-admin/SystemAdminLayout.jsx
@@ -5,31 +5,45 @@ import { PlatformOverviewScreen } from './screens/PlatformOverviewScreen'
 import { CompanyManagementScreen } from './screens/CompanyManagementScreen'
 import { CompanyOverviewScreen } from './screens/CompanyOverviewScreen'
 import { CreateCompanyScreen } from './screens/CreateCompanyScreen'
-import { INITIAL_COMPANIES } from './mockData'
+import { platformService } from '../services/platform'
+import { usePlatformCompanies } from '../hooks/usePlatformCompanies'
 import SettingsPage from '@/pages/SettingsPage'
 import './system-admin.css'
 
 /**
  * SystemAdminLayout — Master layout container for System Admin operations
  */
-export function SystemAdminLayout({ user, page, onNavigate, onLogout, onSignOut, notify, onUserUpdate }) {
-  const [internalTab, setInternalTab] = useState(page || 'sa-dashboard')
-  const activeTab = page === 'profile' ? 'profile' : internalTab
+export function SystemAdminLayout({ user, page, onNavigate, onLogout, onSignOut, notify, onUserUpdate, service = platformService }) {
+  const [internalTab, setInternalTab] = useState(page || (new URLSearchParams(window.location.search).has('company') ? 'sa-company-overview' : 'sa-dashboard'))
+  const [previousPage, setPreviousPage] = useState(page)
+  if (page !== previousPage) {
+    setPreviousPage(page)
+    if (page) setInternalTab(page)
+  }
+  const activeTab = internalTab
   const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
-  const [companies, setCompanies] = useState(INITIAL_COMPANIES)
-  const [selectedCompanyId, setSelectedCompanyId] = useState(
-    INITIAL_COMPANIES[0]?.id || 'cv-org-9041'
-  )
+  const { companies, loading, error, refresh } = usePlatformCompanies(service, user?.id)
+  const [selectedCompanyId, setSelectedCompanyId] = useState(() => new URLSearchParams(window.location.search).get('company'))
+  const [detail, setDetail] = useState(null)
+  const detailGeneration = React.useRef(0)
+  const [detailError, setDetailError] = useState('')
+  const [detailRefresh, setDetailRefresh] = useState(0)
   const [globalSearch, setGlobalSearch] = useState('')
 
-  useEffect(() => {
-    if (page && page !== internalTab) {
-      setInternalTab(page)
-    }
-  }, [page, internalTab])
-
   const handleSignOut = onLogout || onSignOut
 
+  useEffect(() => {
+    if (!selectedCompanyId) return undefined
+    const controller = new AbortController()
+    const generation = ++detailGeneration.current
+    service.company(selectedCompanyId, controller.signal).then(record => {
+      if (!controller.signal.aborted && generation === detailGeneration.current) setDetail(record)
+    }).catch(failure => {
+      if (!controller.signal.aborted && generation === detailGeneration.current) setDetailError(failure.message)
+    })
+    return () => controller.abort()
+  }, [selectedCompanyId, service, user?.id, detailRefresh])
+
   // Close drawer on Escape key and prevent body scroll when drawer is open
   useEffect(() => {
     if (!mobileMenuOpen) return
@@ -89,7 +103,7 @@ export function SystemAdminLayout({ user, page, onNavigate, onLogout, onSignOut,
 
   // Get currently selected company record
   const selectedCompany = useMemo(() => {
-    return companies.find((c) => c.id === selectedCompanyId) || companies[0]
+    return companies.find((c) => c.id === selectedCompanyId) || (selectedCompanyId ? null : companies[0])
   }, [companies, selectedCompanyId])
 
   // Navigation handler
@@ -103,28 +117,35 @@ export function SystemAdminLayout({ user, page, onNavigate, onLogout, onSignOut,
   // Company selection handler
   const handleSelectCompany = (company) => {
     setSelectedCompanyId(company.id)
+    const url = new URL(window.location.href)
+    url.searchParams.set('company', company.id)
+    window.history.replaceState({}, '', url)
+    setDetail(null)
+    setDetailError('')
+    setDetailRefresh(value => value + 1)
     handleNavigate('sa-company-overview')
   }
 
   // Create company handler
-  const handleCreateCompany = (newCompany) => {
-    setCompanies((prev) => [newCompany, ...prev])
-    setSelectedCompanyId(newCompany.id)
-    if (notify) notify(`Company "${newCompany.name}" added to the local demo session. No backend tenant was provisioned.`)
+  const handleCreateCompany = async (data) => {
+    const saved = await service.create(data)
+    await refresh()
+    handleSelectCompany(saved)
+    notify?.('Đã lưu doanh nghiệp. Lời mời Marketing Manager đang chờ gửi; gửi tại trang chi tiết.')
+    return saved
   }
 
   // Update company handler
-  const handleUpdateCompany = (updatedCompany) => {
-    setCompanies((prev) =>
-      prev.map((c) => (c.id === updatedCompany.id ? updatedCompany : c))
-    )
-    if (notify) notify(`Organization details for "${updatedCompany.name}" updated.`)
+  const handleUpdateCompany = async (id, data) => {
+    const saved = await service.update(id, data)
+    setDetail(await service.company(saved.id))
+    await refresh()
+    notify?.('Đã lưu và đọc lại thông tin doanh nghiệp.')
+    return saved
   }
 
   // Refresh handler
-  const handleRefresh = () => {
-    if (notify) notify('Platform state refreshed (local simulation).')
-  }
+  const handleRefresh = () => refresh().catch(() => {})
 
   // Global search from top header
... (50 more lines truncated)
```

## SystemAdminSidebar.jsx
- Path: `CastraView/src/system-admin/SystemAdminSidebar.jsx`
- Status: Identical to origin/Dat
- Diff vs HEAD: 24 lines

```diff
diff --git a/CastraView/src/system-admin/SystemAdminSidebar.jsx b/CastraView/src/system-admin/SystemAdminSidebar.jsx
index 9c53f43..21297c3 100644
--- a/CastraView/src/system-admin/SystemAdminSidebar.jsx
+++ b/CastraView/src/system-admin/SystemAdminSidebar.jsx
@@ -83,9 +83,7 @@ export function SystemAdminSidebar({ activeTab, onNavigate, isDrawer = false, on
                 type="button"
                 className={`sa-nav-item ${isActive ? 'active' : ''}`}
                 onClick={() => {
-                  if (!isActive) {
-                    onNavigate(item.id)
-                  }
+                  onNavigate(item.id)
                   if (isDrawer && onClose) onClose()
                 }}
               >
@@ -110,7 +108,7 @@ export function SystemAdminSidebar({ activeTab, onNavigate, isDrawer = false, on
             <span className="sa-privacy-badge-title">Strict Tenant Privacy</span>
           </div>
           <div className="sa-privacy-badge-subtext">
-            Zero Employee PII Exposure active across all tenant clusters.
+            Quản trị metadata và số liệu tổng hợp; không cung cấp danh sách nhân viên.
           </div>
         </div>
       </div>
```

## SettingsPage.jsx
- Path: `CastraView/src/pages/SettingsPage.jsx`
- Status: Identical to origin/Dat
- Diff vs HEAD: 49 lines

```diff
diff --git a/CastraView/src/pages/SettingsPage.jsx b/CastraView/src/pages/SettingsPage.jsx
index 77e20ad..aa412ac 100644
--- a/CastraView/src/pages/SettingsPage.jsx
+++ b/CastraView/src/pages/SettingsPage.jsx
@@ -1,3 +1,4 @@
+import BrandSafetyRules from '@/components/BrandSafetyRules'
 import React, { useState, useMemo } from 'react'
 import PropTypes from 'prop-types'
 import { Building2, ShieldCheck, Bell } from 'lucide-react'
@@ -26,6 +27,7 @@ export function SettingsPage({
   notify,
   onUserUpdate,
   onProfileUpdated,
+  accountContent,
 }) {
   const { t } = useLanguage()
 
@@ -103,7 +105,7 @@ export function SettingsPage({
       <main className="w-full">
         {/* TAB 1: Business Profile (Workspace actors only; strictly forbidden for System Admin) */}
         {activeTab === 'business' && normalizedRole !== 'system_admin' && (
-          <BusinessProfileTab
+          <> <BusinessProfileTab
             user={user}
             actorRole={normalizedRole}
             membership={membership}
@@ -113,12 +115,12 @@ export function SettingsPage({
             error={error}
             notify={notify}
             onProfileUpdated={onProfileUpdated}
-          />
+          /><BrandSafetyRules key={String(user?.id) + ':' + membership?.workspaceId} scopeKey={/^[0-9a-f-]{36}$/i.test(user?.id || '') && /^[0-9a-f-]{36}$/i.test(membership?.workspaceId || '') ? user.id + ':' + membership.workspaceId : ''} allowEdit={normalizedRole === 'manager'} /></>
         )}
 
         {/* TAB 2: Account & Security (All 4 roles) */}
         {activeTab === 'security' && (
-          <AccountSecurityTab
+          accountContent || <AccountSecurityTab
             user={user}
             role={normalizedRole}
             membership={membership}
@@ -150,6 +152,7 @@ SettingsPage.propTypes = {
   notify: PropTypes.func,
   onUserUpdate: PropTypes.func,
   onProfileUpdated: PropTypes.func,
+  accountContent: PropTypes.node,
 }
 
 export default SettingsPage
```

## AccountSecurityTab.jsx
- Path: `CastraView/src/components/settings/AccountSecurityTab.jsx`
- Status: Identical to origin/Dat
- Diff vs HEAD: 379 lines

```diff
diff --git a/CastraView/src/components/settings/AccountSecurityTab.jsx b/CastraView/src/components/settings/AccountSecurityTab.jsx
index 920e6c8..6a2943b 100644
--- a/CastraView/src/components/settings/AccountSecurityTab.jsx
+++ b/CastraView/src/components/settings/AccountSecurityTab.jsx
@@ -1,3 +1,4 @@
+import { useWorkflowError } from '@/hooks/useWorkflowError'
 import React, { useState } from 'react'
 import PropTypes from 'prop-types'
 import { useLanguage } from '@/hooks/useLanguage'
@@ -14,6 +15,7 @@ import {
   ShieldCheck,
 } from 'lucide-react'
 import { supabase } from '@/lib/supabase'
+import { changeAccountPassword } from '@/services/accountSecurityService'
 
 /**
  * AccountSecurityTab
@@ -27,22 +29,17 @@ export function AccountSecurityTab({
   onUserUpdate,
 }) {
   const { t } = useLanguage()
+  const formatError = useWorkflowError()
 
   // ─── 1. Personal Information State ──────────────────────────────────────────
   const initialFullName =
+    user?.full_name ||
     user?.user_metadata?.full_name ||
     user?.displayName ||
     (user?.email ? user.email.split('@')[0] : 'User')
 
   const initialJobTitle =
-    user?.user_metadata?.job_title ||
-    (role === 'manager'
-      ? 'Senior Marketing Director'
-      : role === 'leader'
-      ? 'Growth Marketing Lead'
-      : role === 'system_admin'
-      ? 'Root System Administrator'
-      : 'Senior Content Specialist')
+    user?.job_title ?? user?.user_metadata?.job_title ?? ''
 
   const [fullName, setFullName] = useState(initialFullName)
   const [jobTitle, setJobTitle] = useState(initialJobTitle)
@@ -121,14 +118,13 @@ export function AccountSecurityTab({
     user?.id?.startsWith('sa-') ||
     user?.id?.startsWith('mgr-') ||
     user?.id?.startsWith('ldr-') ||
-    user?.id?.startsWith('mbr-') ||
-    !user?.aud
+    user?.id?.startsWith('mbr-')
   )
 
   const handleResetPersonal = () => {
     setFullName(initialFullName)
     setJobTitle(initialJobTitle)
-    setPersonalMsg({ text: t('settings.accountSecurity.undoSuccess'), type: 'info' })
+    setPersonalMsg({ text: t('employeeSettings.personalReset'), type: 'info' })
     setTimeout(() => setPersonalMsg({ text: '', type: '' }), 3000)
   }
 
@@ -138,7 +134,7 @@ export function AccountSecurityTab({
     const cleanJobTitle = jobTitle.trim()
 
     if (!cleanFullName) {
-      setPersonalMsg({ text: t('settings.accountSecurity.fullNameRequired'), type: 'error' })
+      setPersonalMsg({ text: t('employeeSettings.nameRequired'), type: 'error' })
       return
     }
 
@@ -159,9 +155,7 @@ export function AccountSecurityTab({
         if (authError) {
           // Operation A failed: preserve existing profile data, report error, do not proceed to Operation B
           setPersonalMsg({
-            text: t('settings.accountSecurity.authErrorPrefix', {
-              error: authError.message || t('settings.accountSecurity.authErrorDefault')
-            }),
+            text: t('employeeSettings.accountError', {message: authError.message || t('employeeSettings.authSaveError')}),
             type: 'error',
           })
           return
@@ -175,16 +169,18 @@ export function AccountSecurityTab({
         // --- Operation B: public.profiles table ---
         let profileSyncError = null
         try {
-          const { error: pErr } = await supabase
+          const { data: savedProfile, error: pErr } = await supabase
             .from('profiles')
             .update({
               full_name: cleanFullName,
               updated_at: new Date().toISOString(),
             })
             .eq('id', user.id)
+            .select('id')
+            .maybeSingle()
 
-          if (pErr) {
-            profileSyncError = pErr
+          if (pErr || !savedProfile) {
+            profileSyncError = pErr || new Error(t('employeeSettings.profileMissing'))
           }
         } catch (syncEx) {
           profileSyncError = syncEx
@@ -193,16 +189,14 @@ export function AccountSecurityTab({
         // --- Evaluate persistence results ---
         if (!profileSyncError) {
           // Both operations succeeded
-          const fullSuccessMsg = t('settings.accountSecurity.fullSuccess')
+          const fullSuccessMsg = t('employeeSettings.personalSaved')
           setPersonalMsg({ text: fullSuccessMsg, type: 'success' })
           if (notify) notify(fullSuccessMsg)
         } else {
           // Partial Failure: Auth succeeded, but public.profiles failed
-          const partialMsg = t('settings.accountSecurity.partialWarning', {
-            error: profileSyncError.message || 'RLS'
-          })
+          const partialMsg = t('employeeSettings.partialError', {message: profileSyncError.message || t('employeeSettings.rlsError')})
           setPersonalMsg({ text: partialMsg, type: 'warning' })
-          if (notify) notify(t('settings.accountSecurity.partialNotify'))
+          if (notify) notify(t('employeeSettings.partialNotice'))
         }
... (259 more lines truncated)
```

## BusinessProfileTab.jsx
- Path: `CastraView/src/components/settings/BusinessProfileTab.jsx`
- Status: Identical to origin/Dat
- Diff vs HEAD: 480 lines

```diff
diff --git a/CastraView/src/components/settings/BusinessProfileTab.jsx b/CastraView/src/components/settings/BusinessProfileTab.jsx
index 75bf60d..defca1d 100644
--- a/CastraView/src/components/settings/BusinessProfileTab.jsx
+++ b/CastraView/src/components/settings/BusinessProfileTab.jsx
@@ -1,4 +1,4 @@
-import React, { useState, useEffect, useMemo, useCallback } from 'react'
+import React, { useState, useEffect, useMemo, useRef, useLayoutEffect } from 'react'
 import PropTypes from 'prop-types'
 import { useLanguage } from '@/hooks/useLanguage'
 import {
@@ -73,44 +73,45 @@ export function BusinessProfileTab({
   const [localSuccess, setLocalSuccess] = useState('')
 
   const workspaceId = membership?.workspaceId
-  const workspaceName = membership?.workspaceName || draft.business_name || 'CastraVision Workspace'
+  const workspaceName = membership?.workspaceName || 'CastraVision Workspace'
+  const context = useRef({ workspaceId, workspaceName, onProfileUpdated })
+  useLayoutEffect(() => {
+    context.current = { workspaceId, workspaceName, onProfileUpdated }
+    return () => { context.current = { workspaceId: null } }
+  }, [workspaceId, workspaceName, onProfileUpdated])
+  const [loadRevision, setLoadRevision] = useState(0)
 
   // Load profile from Supabase on mount or when workspace changes
-  const loadProfile = useCallback(async () => {
-    if (!workspaceId) return
-
-    setLoading(true)
-    setFetchError('')
-    try {
-      const result = await getBusinessProfile(workspaceId, workspaceName)
-      if (result?.profile) {
+  useEffect(() => {
+    let active = true
+    const name = context.current.workspaceName
+    Promise.resolve().then(async () => {
+      if (!active) return
+      setDraft(EMPTY_PROFILE)
+      setOriginalData(EMPTY_PROFILE)
+      setHasChanges(false)
+      setLocalSuccess('')
+      setValidationError('')
+      setFetchError('')
+      if (!workspaceId) { setLoading(false); setFetchError({ key: 'noWorkspace' }); return }
+      setLoading(true)
+      try {
+        const result = await getBusinessProfile(workspaceId, name)
+        if (!active) return
+        if (!result?.profile) throw new Error('PROFILE_UNAVAILABLE')
         setDraft(result.profile)
         setOriginalData(result.profile)
         setIsExistingProfile(result.exists)
         setHasChanges(false)
-        if (onProfileUpdated) {
-          onProfileUpdated(result.profile)
-        }
-      } else {
-        setIsExistingProfile(false)
+        context.current.onProfileUpdated?.(result.profile)
+      } catch (err) {
+        if (active) setFetchError(err.message && err.message !== 'PROFILE_UNAVAILABLE' ? { message: err.message } : { key: 'businessLoadError' })
+      } finally {
+        if (active) setLoading(false)
       }
-    } catch (err) {
-      // In demo mode or offline, fallback to initialProfile
-      if (initialProfile) {
-        setDraft(initialProfile)
-        setOriginalData(initialProfile)
-        setIsExistingProfile(true)
-      } else {
-        setFetchError(err.message || t('settings.businessProfile.errorLoading'))
-      }
-    } finally {
-      setLoading(false)
-    }
-  }, [workspaceId, workspaceName, initialProfile, onProfileUpdated, t])
-
-  useEffect(() => {
-    loadProfile()
-  }, [loadProfile])
+    })
+    return () => { active = false }
+  }, [workspaceId, loadRevision])
 
   const setField = (key, value) => {
     if (!canEdit) return
@@ -139,13 +140,14 @@ export function BusinessProfileTab({
     setHasChanges(false)
     setValidationError('')
     setLocalSuccess('')
-    if (notify) notify(t('settings.businessProfile.undoToast'))
+    if (notify) notify(t('employeeSettings.businessReset'))
   }
 
   const handleSubmit = async (e) => {
     e.preventDefault()
+    if (isSaving || busy || loading || fetchError) return
     if (!canEdit) {
-      setValidationError(t('settings.businessProfile.readOnlyWarning'))
+      setValidationError(t('employeeSettings.businessReadOnlyError'))
       return
     }
 
@@ -154,55 +156,57 @@ export function BusinessProfileTab({
 
     // Client-side validations
     if (!draft.business_name?.trim()) {
-      setValidationError(t('settings.businessProfile.nameRequired'))
+      setValidationError(t('employeeSettings.businessNameRequired'))
       return
     }
     if (!draft.industry?.trim()) {
-      setValidationError(t('settings.businessProfile.industryRequired'))
+      setValidationError(t('employeeSettings.industryRequired'))
       return
     }
     if (!draft.business_size) {
-      setValidationError(t('settings.businessProfile.sizeRequired'))
+      setValidationError(t('employeeSettings.sizeRequired'))
... (360 more lines truncated)
```

## NotificationPreferencesTab.jsx
- Path: `CastraView/src/components/settings/NotificationPreferencesTab.jsx`
- Status: Identical to origin/Dat
- Diff vs HEAD: 275 lines

```diff
diff --git a/CastraView/src/components/settings/NotificationPreferencesTab.jsx b/CastraView/src/components/settings/NotificationPreferencesTab.jsx
index 7cdc45c..db3f742 100644
--- a/CastraView/src/components/settings/NotificationPreferencesTab.jsx
+++ b/CastraView/src/components/settings/NotificationPreferencesTab.jsx
@@ -97,7 +97,7 @@ export function NotificationPreferencesTab({ user, notify }) {
   const handleSave = () => {
     if (!storageKey || typeof window === 'undefined') {
       setFeedback({
-        text: t('settings.notificationPreferences.identitySaveError'),
+        text: t('employeeSettings.prefsNoIdentity'),
         type: 'error',
       })
       return
@@ -106,12 +106,12 @@ export function NotificationPreferencesTab({ user, notify }) {
     try {
       window.localStorage.setItem(storageKey, JSON.stringify(preferences))
       setCommittedPreferences(preferences)
-      const successMsg = t('settings.notificationPreferences.saveSuccessLocal')
+      const successMsg = t('employeeSettings.prefsSaved')
       setFeedback({ text: successMsg, type: 'success' })
       if (notify) notify(successMsg)
     } catch {
       setFeedback({
-        text: t('settings.notificationPreferences.saveErrorLocal'),
+        text: t('employeeSettings.prefsSaveError'),
         type: 'error',
       })
     }
@@ -119,16 +119,17 @@ export function NotificationPreferencesTab({ user, notify }) {
 
   // Reset to Defaults
   const handleReset = () => {
-    setPreferences(DEFAULT_PREFERENCES)
     if (storageKey && typeof window !== 'undefined') {
       try {
         window.localStorage.removeItem(storageKey)
       } catch {
-        // Ignore
+        setFeedback({ text: t('employeeSettings.prefsResetError'), type: 'error' })
+        return
       }
     }
+    setPreferences(DEFAULT_PREFERENCES)
     setCommittedPreferences(DEFAULT_PREFERENCES)
-    const resetMsg = t('settings.notificationPreferences.resetSuccess')
+    const resetMsg = t('employeeSettings.prefsReset')
     setFeedback({ text: resetMsg, type: 'info' })
     if (notify) notify(resetMsg)
   }
@@ -143,9 +144,7 @@ export function NotificationPreferencesTab({ user, notify }) {
               {t('settings.notificationPreferences.title')}
             </h2>
             {hasUnsavedChanges && (
-              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#ffb4ab]/15 text-[#ffb4ab] border border-[#ffb4ab]/30">
-                {t('settings.notificationPreferences.unsavedBadge')}
-              </span>
+              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#ffb4ab]/15 text-[#ffb4ab] border border-[#ffb4ab]/30">{t('employeeSettings.unsaved')}</span>
             )}
           </div>
           <p className="text-xs text-[#c7c4d7] mt-0.5">
@@ -179,9 +178,7 @@ export function NotificationPreferencesTab({ user, notify }) {
       {!userId && (
         <div className="mx-6 mt-6 p-4 rounded-lg bg-[#ffb4ab]/10 border border-[#ffb4ab]/30 text-[#ffb4ab] text-xs flex items-center gap-3">
           <AlertCircle className="w-4 h-4 flex-shrink-0" />
-          <span>
-            {t('settings.notificationPreferences.identityWarning')}
-          </span>
+          <span>{t('employeeSettings.prefsLogin')}</span>
         </div>
       )}
 
@@ -211,21 +208,15 @@ export function NotificationPreferencesTab({ user, notify }) {
         <div className="pt-0 space-y-4">
           <div className="flex items-center gap-2 pb-2 border-b border-[#464554]/40">
             <Megaphone className="w-4 h-4 text-[#8083ff]" />
-            <h3 className="text-xs font-bold text-[#dfe2f1] uppercase font-mono tracking-wider">
-              {t('settings.notificationPreferences.groupCampaign')}
-            </h3>
+            <h3 className="text-xs font-bold text-[#dfe2f1] uppercase font-mono tracking-wider">{t('employeeSettings.campaignNotifications')}</h3>
           </div>
 
           <div className="space-y-3">
             {/* Toggle 1.1 */}
             <div className="flex items-center justify-between p-3.5 rounded-lg bg-[#0a0e18] border border-[#464554]/60">
               <div className="space-y-0.5 pr-4">
-                <p className="text-sm font-medium text-[#dfe2f1]">
-                  {t('settings.notificationPreferences.campaignPerformance')}
-                </p>
-                <p className="text-xs text-[#c7c4d7]">
-                  {t('settings.notificationPreferences.campaignPerformanceDesc')}
-                </p>
+                <p className="text-sm font-medium text-[#dfe2f1]">{t('employeeSettings.campaignPerformance')}</p>
+                <p className="text-xs text-[#c7c4d7]">{t('employeeSettings.campaignPerformanceDescription')}</p>
               </div>
               <button
                 type="button"
@@ -251,12 +242,8 @@ export function NotificationPreferencesTab({ user, notify }) {
             {/* Toggle 1.2 */}
             <div className="flex items-center justify-between p-3.5 rounded-lg bg-[#0a0e18] border border-[#464554]/60">
               <div className="space-y-0.5 pr-4">
-                <p className="text-sm font-medium text-[#dfe2f1]">
-                  {t('settings.notificationPreferences.campaignStatus')}
-                </p>
-                <p className="text-xs text-[#c7c4d7]">
-                  {t('settings.notificationPreferences.campaignStatusDesc')}
-                </p>
+                <p className="text-sm font-medium text-[#dfe2f1]">{t('employeeSettings.campaignStatus')}</p>
+                <p className="text-xs text-[#c7c4d7]">{t('employeeSettings.campaignStatusDescription')}</p>
               </div>
               <button
                 type="button"
@@ -285,21 +272,15 @@ export function NotificationPreferencesTab({ user, notify }) {
         <div className="pt-6 space-y-4">
           <div className="flex items-center gap-2 pb-2 border-b border-[#464554]/40">
             <CheckSquare className="w-4 h-4 text-[#4cd7f6]" />
-            <h3 className="text-xs font-bold text-[#dfe2f1] uppercase font-mono tracking-wider">
-              {t('settings.notificationPreferences.groupApprovals')}
-            </h3>
+            <h3 className="text-xs font-bold text-[#dfe2f1] uppercase font-mono tracking-wider">{t('employeeSettings.approvalNotifications')}</h3>
           </div>
... (155 more lines truncated)
```

