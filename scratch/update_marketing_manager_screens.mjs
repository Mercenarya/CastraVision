import fs from 'node:fs'
import path from 'node:path'

// Helper to inject useLanguage hook if missing
function ensureUseLanguage(code) {
  if (!code.includes("import { useLanguage }")) {
    // Add import
    code = code.replace(
      /import\s*\{([^}]+)\}\s*from\s*['"]react['"]/,
      "import {$1} from 'react'\nimport { useLanguage } from '@/hooks/useLanguage'"
    )
  }
  // Add const { t } = useLanguage() inside component function
  if (!code.includes("const { t } = useLanguage()")) {
    code = code.replace(
      /export default function (\w+)\(([^)]*)\)\s*\{/,
      "export default function $1($2) {\n  const { t } = useLanguage()"
    )
  }
  return code
}

// 1. MarketingManagerDashboardScreen.jsx
{
  const p = path.resolve('CastraView/src/company-admin/screens/MarketingManagerDashboardScreen.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = ensureUseLanguage(code)

  code = code.replace('<span>+ Invite Member</span>', "<span>+ {t('marketingManager.members.inviteBtn')}</span>")
  code = code.replace('<span>Manage Roles</span>', "<span>{t('marketingManager.pageTitles.roles')}</span>")
  code = code.replace('<span>Workspace Settings</span>', "<span>{t('marketingManager.pageTitles.profile')}</span>")
  code = code.replace('<h1 className="ca-dashboard-title">Marketing Manager Dashboard</h1>', '<h1 className="ca-dashboard-title">{t(\'marketingManager.dashboard.title\')}</h1>')
  code = code.replace('<span className="ca-kpi-label">CURRENT WORKSPACE</span>', '<span className="ca-kpi-label">{t(\'marketingManager.pageTitles.overview\')}</span>')
  code = code.replace('<span className="ca-kpi-label">WORKSPACE MEMBERS</span>', '<span className="ca-kpi-label">{t(\'marketingManager.members.title\')}</span>')
  code = code.replace('<span className="ca-kpi-label">PENDING APPROVALS</span>', '<span className="ca-kpi-label">{t(\'marketingManager.approvals.title\')}</span>')
  code = code.replace('<span className="ca-kpi-label">AUDIT EVENTS (30D)</span>', '<span className="ca-kpi-label">{t(\'marketingManager.audit.title\')}</span>')
  code = code.replace('<h2 className="ca-health-title">Workspace Scope & Operational Health</h2>', '<h2 className="ca-health-title">{t(\'marketingManager.dashboard.campaignHealthTitle\')}</h2>')
  code = code.replace('<h2 className="ca-split-title">Pending Approvals (FR04)</h2>', '<h2 className="ca-split-title">{t(\'marketingManager.dashboard.pendingProposalsTitle\')}</h2>')
  code = code.replace('<h2 className="ca-split-title">Audit Trail (FR11)</h2>', '<h2 className="ca-split-title">{t(\'marketingManager.dashboard.recentAudits\')}</h2>')
  code = code.replace('<span>View Queue</span>', "<span>{t('marketingManager.dashboard.viewAllProposals')}</span>")
  code = code.replace('<span>View Log</span>', "<span>{t('marketingManager.dashboard.viewAllAudits')}</span>")
  code = code.replace('<span>View Full Audit Log (142 Events)</span>', "<span>{t('marketingManager.dashboard.viewAllAudits')}</span>")
  code = code.replace('<span>View All 6 Proposals in Approval Queue</span>', "<span>{t('marketingManager.dashboard.viewAllProposals')}</span>")

  fs.writeFileSync(p, code, 'utf-8')
  console.log('MarketingManagerDashboardScreen.jsx updated')
}

// 2. WorkspaceMembersScreen.jsx
{
  const p = path.resolve('CastraView/src/company-admin/screens/WorkspaceMembersScreen.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = ensureUseLanguage(code)

  code = code.replace('title="Workspace Members & Access Control"', "title={t('marketingManager.members.title')}")
  code = code.replace('subtitle="Manage workspace members, assign RBAC privileges (Admin, Manager, Member), and govern workspace access."', "subtitle={t('marketingManager.members.subtitle')}")
  code = code.replace('Export Directory\n            </SecondaryButton>', "{t('marketingManager.members.exportBtn')}\n            </SecondaryButton>")
  code = code.replace('+ Invite Member\n            </PrimaryButton>', "{t('marketingManager.members.inviteBtn')}\n            </PrimaryButton>")
  code = code.replace('placeholder="Search members by name, email, or role..."', "placeholder={t('marketingManager.members.searchPlaceholder')}")
  code = code.replace('<th>MEMBER</th>', "<th>{t('marketingManager.members.colMember')}</th>")
  code = code.replace('<th>ROLE</th>', "<th>{t('marketingManager.members.colRole')}</th>")
  code = code.replace('<th>PERMISSIONS SUMMARY</th>', "<th>{t('marketingManager.members.colPermissions')}</th>")
  code = code.replace('<th>STATUS</th>', "<th>{t('marketingManager.members.colStatus')}</th>")
  code = code.replace('<th>DATE JOINED</th>', "<th>{t('marketingManager.members.colJoined')}</th>")
  code = code.replace('<th>ACTIONS</th>', "<th>{t('marketingManager.members.colActions')}</th>")
  code = code.replace('<span>Change Role</span>', "<span>{t('marketingManager.members.actionChangeRole')}</span>")
  code = code.replace('<span>Remove Member</span>', "<span>{t('marketingManager.members.actionRemove')}</span>")
  code = code.replace('No members match the current filter criteria.', "{t('marketingManager.members.noMembersFound')}")

  fs.writeFileSync(p, code, 'utf-8')
  console.log('WorkspaceMembersScreen.jsx updated')
}

// 3. RoleManagementScreen.jsx
{
  const p = path.resolve('CastraView/src/company-admin/screens/RoleManagementScreen.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = ensureUseLanguage(code)

  code = code.replace('Role Management & RBAC Permissions', "{t('marketingManager.roles.title')}")
  code = code.replace('System-defined roles, capability matrices, and access privileges for enterprise workspace governance.', "{t('marketingManager.roles.subtitle')}")
  code = code.replace('<th>MODULE / CAPABILITY</th>', "<th>{t('marketingManager.roles.colCapability')}</th>")
  code = code.replace('<th>MARKETING MANAGER</th>', "<th>{t('marketingManager.roles.colManager')}</th>")
  code = code.replace('<th>LEADER</th>', "<th>{t('marketingManager.roles.colLeader')}</th>")
  code = code.replace('<th>EMPLOYEE</th>', "<th>{t('marketingManager.roles.colEmployee')}</th>")

  fs.writeFileSync(p, code, 'utf-8')
  console.log('RoleManagementScreen.jsx updated')
}

// 4. ApprovalQueueScreen.jsx
{
  const p = path.resolve('CastraView/src/company-admin/screens/ApprovalQueueScreen.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = ensureUseLanguage(code)

  code = code.replace('Proposal Approval Queue\n          </h1>', "{t('marketingManager.approvals.title')}\n          </h1>")
  code = code.replace('Review, edit, approve, or reject AI-generated campaign strategies, copy, and budget recommendations before campaign launch.', "{t('marketingManager.approvals.subtitle')}")
  code = code.replace('Governance Warning: Budget reallocation proposals exceeding $5,000 require Marketing Manager sign-off.', "{t('marketingManager.approvals.thresholdWarning')}")
  code = code.replace('<th>PROPOSAL / TITLE</th>', "<th>{t('marketingManager.approvals.colProposal')}</th>")
  code = code.replace('<th>SUBMITTED BY</th>', "<th>{t('marketingManager.approvals.colSubmittedBy')}</th>")
  code = code.replace('<th>TYPE</th>', "<th>{t('marketingManager.approvals.colType')}</th>")
  code = code.replace('<th>ESTIMATED IMPACT</th>', "<th>{t('marketingManager.approvals.colImpact')}</th>")
  code = code.replace('<th>STATUS</th>', "<th>{t('marketingManager.approvals.colStatus')}</th>")
  code = code.replace('<th>ACTIONS</th>', "<th>{t('marketingManager.approvals.colActions')}</th>")
  code = code.replace('<span>Approve</span>', "<span>{t('marketingManager.approvals.btnApprove')}</span>")
  code = code.replace('<span>Reject</span>', "<span>{t('marketingManager.approvals.btnReject')}</span>")

  fs.writeFileSync(p, code, 'utf-8')
  console.log('ApprovalQueueScreen.jsx updated')
}

// 5. AuditLogScreen.jsx
{
  const p = path.resolve('CastraView/src/company-admin/screens/AuditLogScreen.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = ensureUseLanguage(code)

  code = code.replace('Workspace Audit Log\n          </h1>', "{t('marketingManager.audit.title')}\n          </h1>")
  code = code.replace('Comprehensive, chronological audit log tracking human-in-the-loop approvals, member management, and workspace configuration events for {workspace.name}.', "{t('marketingManager.audit.subtitle')}")
  code = code.replace('placeholder="Search audit records by actor, target, event ID, or details..."', "placeholder={t('marketingManager.audit.searchPlaceholder')}")
  code = code.replace('<th>TIMESTAMP</th>', "<th>{t('marketingManager.audit.colTimestamp')}</th>")
  code = code.replace('<th>ACTOR</th>', "<th>{t('marketingManager.audit.colActor')}</th>")
  code = code.replace('<th>ACTION</th>', "<th>{t('marketingManager.audit.colAction')}</th>")
  code = code.replace('<th>TARGET / ENTITY</th>', "<th>{t('marketingManager.audit.colTarget')}</th>")
  code = code.replace('<th>IP / NODE</th>', "<th>{t('marketingManager.audit.colIp')}</th>")
  code = code.replace('<th>SEVERITY</th>', "<th>{t('marketingManager.audit.colSeverity')}</th>")
  code = code.replace('<th>DETAILS</th>', "<th>{t('marketingManager.audit.colDetails')}</th>")
  code = code.replace('<span>View Details</span>', "<span>{t('marketingManager.audit.btnViewDetails')}</span>")

  fs.writeFileSync(p, code, 'utf-8')
  console.log('AuditLogScreen.jsx updated')
}

// 6. AuditLogDetailsScreen.jsx
{
  const p = path.resolve('CastraView/src/company-admin/screens/AuditLogDetailsScreen.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = ensureUseLanguage(code)

  code = code.replace('System Audit Log', "{t('marketingManager.auditDetails.backBtn')}")
  code = code.replace('Event Metadata', "{t('marketingManager.auditDetails.sectionMetadata')}")
  code = code.replace('Event Payload & Changes', "{t('marketingManager.auditDetails.sectionPayload')}")

  fs.writeFileSync(p, code, 'utf-8')
  console.log('AuditLogDetailsScreen.jsx updated')
}

// 7. InviteMemberModal.jsx
{
  const p = path.resolve('CastraView/src/company-admin/screens/InviteMemberModal.jsx')
  let code = fs.readFileSync(p, 'utf-8')
  code = ensureUseLanguage(code)

  code = code.replace('Invite New Member\n', "{t('marketingManager.inviteModal.title')}\n")
  code = code.replace('Send a cryptographically signed invitation to join this workspace.', "{t('marketingManager.inviteModal.subtitle')}")
  code = code.replace('Email Address\n', "{t('marketingManager.inviteModal.emailLabel')}\n")
  code = code.replace('placeholder="colleague@company.com"', "placeholder={t('marketingManager.inviteModal.emailPlaceholder')}")
  code = code.replace('Assigned Role\n', "{t('marketingManager.inviteModal.roleLabel')}\n")
  code = code.replace('Target Workspace\n', "{t('marketingManager.inviteModal.targetWorkspace')}\n")
  code = code.replace('Expiration\n', "{t('marketingManager.inviteModal.expirationLabel')}\n")
  code = code.replace('Send Invitation\n', "{t('marketingManager.inviteModal.btnSend')}\n")
  code = code.replace('Sending Invitation...\n', "{t('marketingManager.inviteModal.btnSending')}\n")
  code = code.replace('Cancel\n', "{t('marketingManager.inviteModal.btnCancel')}\n")

  fs.writeFileSync(p, code, 'utf-8')
  console.log('InviteMemberModal.jsx updated')
}
