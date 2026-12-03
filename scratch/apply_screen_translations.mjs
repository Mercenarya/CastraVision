import fs from 'fs';
import path from 'path';

// Helper for safe replace
function updateFile(relPath, replacements) {
  const fullPath = path.resolve(relPath);
  let content = fs.readFileSync(fullPath, 'utf8');
  let count = 0;
  for (const [target, replacement] of replacements) {
    if (content.includes(target)) {
      content = content.replace(target, replacement);
      count++;
    } else {
      console.warn(`[WARN] Target not found in ${relPath}: "${target.slice(0, 40)}..."`);
    }
  }
  fs.writeFileSync(fullPath, content, 'utf8');
  console.log(`[OK] Updated ${relPath} (${count}/${replacements.length} replaced)`);
}

// 1. WorkspaceMembersScreen.jsx
updateFile('CastraView/src/company-admin/screens/WorkspaceMembersScreen.jsx', [
  ['Export Directory', "{t('marketingManager.members.exportDirectory')}"],
  ['Role Permissions Matrix', "{t('marketingManager.members.rolePermissionsMatrix')}"],
  ['+ Invite Member', "+ {t('marketingManager.members.inviteMember')}"],
  [
    '<strong style={{ color: \'#ffffff\' }}>Policy Notice:</strong> The last Marketing Manager cannot be removed or demoted from this tenant.',
    '<strong style={{ color: \'#ffffff\' }}>{t(\'marketingManager.members.policyNoticePrefix\')}</strong> {t(\'marketingManager.members.policyNoticeText\')}'
  ],
  ['<span>ENFORCED BY PLATFORM ROUTER</span>', '<span>{t(\'marketingManager.members.enforcedByRouter\')}</span>'],
  ['<span className="ca-tier-pill-purple">ENTERPRISE TIER</span>', '<span className="ca-tier-pill-purple">{t(\'marketingManager.members.enterpriseTier\')}</span>'],
  ['Active Session', "{t('marketingManager.members.activeSession')}"],
  ['<span className="ca-member-metric-label">TOTAL MEMBERS</span>', '<span className="ca-member-metric-label">{t(\'marketingManager.members.kpiTotalMembers\')}</span>'],
  ['<span className="ca-member-metric-label">ACTIVE</span>', '<span className="ca-member-metric-label">{t(\'marketingManager.members.kpiActive\')}</span>'],
  ['<span className="ca-member-metric-label">PENDING</span>', '<span className="ca-member-metric-label">{t(\'marketingManager.members.kpiPending\')}</span>'],
  ['<span className="ca-distribution-title">Role Distribution & Allocation</span>', '<span className="ca-distribution-title">{t(\'marketingManager.members.roleDistribution\')}</span>'],
  ['<span className="ca-compliance-status">100% capacity compliant</span>', '<span className="ca-compliance-status">{t(\'marketingManager.members.capacityCompliant\')}</span>'],
  ['Full control & compliance authority', "{t('marketingManager.members.managerScopeDesc')}"],
  ['Campaign execution & review', "{t('marketingManager.members.leaderScopeDesc')}"],
  ['Standard read & edit scope', "{t('marketingManager.members.employeeScopeDesc')}"],
  ['Access churn rate over 30 days:', "{t('marketingManager.members.churnRate')}"],
  ['placeholder="Search by name or email..."', 'placeholder={t(\'marketingManager.members.searchPlaceholder\')}'],
  ['<option value="All Roles">Role: All Roles</option>', '<option value="All Roles">{t(\'marketingManager.members.filterAllRoles\')}</option>'],
  ['<option value="Admin">Role: Marketing Manager</option>', '<option value="Admin">{t(\'marketingManager.members.filterAdmin\')}</option>'],
  ['<option value="Manager">Role: Leader</option>', '<option value="Manager">{t(\'marketingManager.members.filterLeader\')}</option>'],
  ['<option value="Member">Role: Employee</option>', '<option value="Member">{t(\'marketingManager.members.filterEmployee\')}</option>'],
  ['<option value="All Statuses">Status: All Statuses</option>', '<option value="All Statuses">{t(\'marketingManager.members.filterAllStatuses\')}</option>'],
  ['<option value="Active">Status: Active</option>', '<option value="Active">{t(\'marketingManager.members.filterActive\')}</option>'],
  ['<option value="Pending">Status: Pending</option>', '<option value="Pending">{t(\'marketingManager.members.filterPending\')}</option>'],
  ['Reset filters', "{t('common.reset')}"],
  ['Showing {filteredMembers.length} of {totalCount} workspace members', "{t('marketingManager.members.showingMembers', { count: filteredMembers.length, total: totalCount })}"],
  ['No members found matching your search', "{t('marketingManager.members.noMembersFound')}"],
]);

// 2. RoleManagementScreen.jsx
updateFile('CastraView/src/company-admin/screens/RoleManagementScreen.jsx', [
  [
    `          <h1
            style={{
              fontFamily: 'var(--ca-font-serif)',
              fontSize: 28,
              fontWeight: 700,
              color: '#ffffff',
              margin: '0 0 8px 0',
              letterSpacing: '-0.01em',
            }}
          >
            Role Management & Permissions
          </h1>`,
    `          <h1
            style={{
              fontFamily: 'var(--ca-font-serif)',
              fontSize: 28,
              fontWeight: 700,
              color: '#ffffff',
              margin: '0 0 8px 0',
              letterSpacing: '-0.01em',
            }}
          >
            {t('marketingManager.roles.title')}
          </h1>`
  ],
  ['Audit Log\n          </button>', "{t('marketingManager.pageTitles.audit')}\n          </button>"],
  ['Export Permissions Spec', "{t('marketingManager.roles.exportSpec')}"],
  ['<span className="ca-guardrail-title">Final Marketing Manager Guardrail:</span>', '<span className="ca-guardrail-title">{t(\'marketingManager.roles.guardrailTitle\')}</span>'],
  ['<span>The last Marketing Manager cannot be removed or demoted.</span>', '<span>{t(\'marketingManager.roles.guardrailDesc\')}</span>'],
  ['Enforced by Router', "{t('marketingManager.roles.enforcedByRouter')}"],
  ['<span className="ca-role-badge-privilege">Highest Privilege</span>', '<span className="ca-role-badge-privilege">{t(\'marketingManager.roles.highestPrivilege\')}</span>'],
  ['<span className="ca-role-badge-gov">Governance & Approval</span>', '<span className="ca-role-badge-gov">{t(\'marketingManager.roles.governanceApproval\')}</span>'],
  ['<span className="ca-role-badge-exec">Execution Scope</span>', '<span className="ca-role-badge-exec">{t(\'marketingManager.roles.executionScope\')}</span>'],
  ['✓ Allowed\n        </span>', "✓ {t('marketingManager.roles.allowed')}\n        </span>"],
  ['(Except Last)', "{t('marketingManager.roles.exceptLast')}"],
  ['To Be Confirmed', "{t('marketingManager.roles.toBeConfirmed')}"],
  ['✕ Denied\n      </span>', "✕ {t('marketingManager.roles.denied')}\n      </span>"],
]);

// 3. ApprovalQueueScreen.jsx
updateFile('CastraView/src/company-admin/screens/ApprovalQueueScreen.jsx', [
  [
    `          <h1 style={{ fontSize: 24, fontWeight: 700, color: '#ffffff', margin: '0 0 6px 0' }}>
            Proposal Approval Queue
          </h1>`,
    `          <h1 style={{ fontSize: 24, fontWeight: 700, color: '#ffffff', margin: '0 0 6px 0' }}>
            {t('marketingManager.approvals.title')}
          </h1>`
  ],
  ['Refresh Queue', "{t('marketingManager.approvals.refreshQueue')}"],
  ['Export Approval Log', "{t('marketingManager.approvals.exportLog')}"],
  ['<span className="ca-access-policy-label">Access Policy:</span>', '<span className="ca-access-policy-label">{t(\'marketingManager.approvals.accessPolicyLabel\')}</span>'],
  [
    'Marketing Manager and Leader hold review and signoff authority (FR04). Employees are restricted.',
    "{t('marketingManager.approvals.accessPolicyText')}"
  ],
  ['• Enforced by RBAC Engine', "• {t('marketingManager.approvals.enforcedByRbac')}"],
  ['<span className="ca-metric-card-label">TOTAL IN QUEUE</span>', '<span className="ca-metric-card-label">{t(\'marketingManager.approvals.kpiTotal\')}</span>'],
  ['Proposals registered', "{t('marketingManager.approvals.kpiTotalSub')}"],
  ['PENDING REVIEW\n              <span className="ca-metric-card-dot cyan" />', "{t('marketingManager.approvals.kpiPending')}\n              <span className=\"ca-metric-card-dot cyan\" />"],
  ['Action required', "{t('marketingManager.approvals.kpiPendingSub')}"],
  ['APPROVED\n              <span className="ca-metric-card-dot green" />', "{t('marketingManager.approvals.kpiApproved')}\n              <span className=\"ca-metric-card-dot green\" />"],
  ['Campaign pipeline ready', "{t('marketingManager.approvals.kpiApprovedSub')}"],
  ['REJECTED\n              <span className="ca-metric-card-dot red" />', "{t('marketingManager.approvals.kpiRejected')}\n              <span className=\"ca-metric-card-dot red\" />"],
  ['Archived with feedback', "{t('marketingManager.approvals.kpiRejectedSub')}"],
]);

// 4. AuditLogScreen.jsx
updateFile('CastraView/src/company-admin/screens/AuditLogScreen.jsx', [
  [
    `          <h1 style={{ fontSize: 28, fontWeight: 700, color: '#ffffff', margin: '0 0 6px 0', letterSpacing: '-0.02em' }}>
            Workspace Audit Log
          </h1>`,
    `          <h1 style={{ fontSize: 28, fontWeight: 700, color: '#ffffff', margin: '0 0 6px 0', letterSpacing: '-0.02em' }}>
            {t('marketingManager.audit.title')}
          </h1>`
  ],
  ['Export Audit Log (CSV)', "{t('marketingManager.audit.exportCsv')}"],
  ['Export Filtered Log (CSV)', "{t('marketingManager.audit.exportFilteredCsv')}"],
  ['TOTAL LOGGED EVENTS', "{t('marketingManager.audit.kpiTotalLogged')}"],
  ['EVENTS (LAST 30 DAYS)', "{t('marketingManager.audit.kpiLast30Days')}"],
  ['SECURITY ACTIONS', "{t('marketingManager.audit.kpiSecurityActions')}"],
  ['POLICY REJECTIONS', "{t('marketingManager.audit.kpiPolicyRejections')}"],
  ['placeholder="Search audit records by actor, target, or details..."', 'placeholder={t(\'marketingManager.audit.searchPlaceholder\')}'],
  ['<option value="All Actions">All Actions</option>', '<option value="All Actions">{t(\'marketingManager.audit.allActions\')}</option>'],
  ['<option value="All Modules">All Modules</option>', '<option value="All Modules">{t(\'marketingManager.audit.allModules\')}</option>'],
  ['<option value="Past 30 Days">Past 30 Days</option>', '<option value="Past 30 Days">{t(\'marketingManager.audit.past30Days\')}</option>'],
  ['<option value="Past 7 Days">Past 7 Days</option>', '<option value="Past 7 Days">{t(\'marketingManager.audit.past7Days\')}</option>'],
]);

// 5. CreateCompanyScreen.jsx
updateFile('CastraView/src/system-admin/screens/CreateCompanyScreen.jsx', [
  [
    `          <button
            type="button"
            className="sa-breadcrumb-link"
            onClick={() => onNavigate('sa-company-mgmt')}
          >
            Company Management
          </button>`,
    `          <button
            type="button"
            className="sa-breadcrumb-link"
            onClick={() => onNavigate('sa-company-mgmt')}
          >
            {t('systemAdminScreen.managementTitle')}
          </button>`
  ],
  ['<span className="sa-breadcrumb-active">Create Company Account</span>', '<span className="sa-breadcrumb-active">{t(\'systemAdminScreen.createCompanyTitle\')}</span>'],
  ['<h1 className="sa-create-title">Create Company Account</h1>', '<h1 className="sa-create-title">{t(\'systemAdminScreen.createCompanyTitle\')}</h1>'],
  ['Provision a new isolated tenant organization on the CastraVision core cluster.', "{t('systemAdminScreen.createCompanyDesc')}"],
  ['<h2 className="sa-form-title">Organization Details</h2>', '<h2 className="sa-form-title">{t(\'systemAdminScreen.formOrgDetails\')}</h2>'],
  ['<span className="sa-step-badge">Step 1 of 1</span>', '<span className="sa-step-badge">{t(\'systemAdminScreen.step1of1\')}</span>'],
  ['COMPANY NAME\n                </label>', "{t('systemAdminScreen.formCompanyName')}\n                </label>"],
  ['COMPANY ACCOUNT EMAIL\n                  </label>', "{t('systemAdminScreen.formAccountEmail')}\n                  </label>"],
  ['AUTHORIZED BUSINESS DOMAIN\n                  </label>', "{t('systemAdminScreen.formDomain')}\n                  </label>"],
  ['ORGANIZATION IDENTIFIER (SLUG)\n                </label>', "{t('systemAdminScreen.formSlug')}\n                </label>"],
  ['ACCOUNT NOTES (OPTIONAL)\n                </label>', "{t('systemAdminScreen.formNotes')}\n                </label>"],
  ['<h4 className="sa-zero-employee-title">Zero Employee Data Policy Active</h4>', '<h4 className="sa-zero-employee-title">{t(\'systemAdminScreen.zeroEmployeePolicy\')}</h4>'],
  ['<h3 className="sa-panel-title">Cluster Placement</h3>', '<h3 className="sa-panel-title">{t(\'systemAdminScreen.clusterPlacement\')}</h3>'],
  ['<span className="sa-cluster-spec-label">Target Policy</span>', '<span className="sa-cluster-spec-label">{t(\'systemAdminScreen.targetPolicy\')}</span>'],
  ['<h3 className="sa-panel-title">Tenancy Verification</h3>', '<h3 className="sa-panel-title">{t(\'systemAdminScreen.tenancyVerification\')}</h3>'],
  ['Cancel\n          </button>', "{t('common.cancel')}\n          </button>"],
  ['Reset Fields\n          </button>', "{t('systemAdminScreen.btnResetFields')}\n          </button>"],
]);

// 6. CompetitorInsightsPage.jsx
updateFile('CastraView/src/pages/CompetitorInsightsPage.jsx', [
  ['Market Intelligence • Active', "{t('sharedPages.competitorInsights.marketIntelligenceActive')}"],
  ['<span>Last 30 Days (Aug 1 - Aug 30, 2025)</span>', "<span>{t('sharedPages.competitorInsights.last30Days')}</span>"],
  ['Market Ad Activity', "{t('sharedPages.competitorInsights.marketAdActivity')}"],
  ['Emerging Trends', "{t('sharedPages.competitorInsights.emergingTrends')}"],
  ['Estimated Opportunities', "{t('sharedPages.competitorInsights.estimatedOpportunities')}"],
  ['Monitored vs. Discovered Competitors', "{t('sharedPages.competitorInsights.monitoredVsDiscovered')}"],
  ['Manage Targets', "{t('sharedPages.competitorInsights.manageTargets')}"],
  ['<span className="text-[10px] font-mono uppercase tracking-wider text-[#908fa0] block">Classification</span>', '<span className="text-[10px] font-mono uppercase tracking-wider text-[#908fa0] block">{t(\'sharedPages.competitorInsights.classification\')}</span>'],
  ['<span className="text-[10px] font-mono uppercase tracking-wider text-[#908fa0] block">Share of Voice</span>', '<span className="text-[10px] font-mono uppercase tracking-wider text-[#908fa0] block">{t(\'sharedPages.competitorInsights.shareOfVoice\')}</span>'],
  ['<span className="text-[10px] font-mono uppercase tracking-wider text-[#908fa0] block font-semibold">Channels</span>', '<span className="text-[10px] font-mono uppercase tracking-wider text-[#908fa0] block font-semibold">{t(\'sharedPages.competitorInsights.channels\')}</span>'],
  ['<span className="text-[10px] font-mono uppercase tracking-wider text-[#908fa0] block font-semibold">Recent Activity</span>', '<span className="text-[10px] font-mono uppercase tracking-wider text-[#908fa0] block font-semibold">{t(\'sharedPages.competitorInsights.recentActivity\')}</span>'],
  ['View Overview\n                  <ArrowRight', "{t('sharedPages.competitorInsights.viewOverview')}\n                  <ArrowRight"],
]);
