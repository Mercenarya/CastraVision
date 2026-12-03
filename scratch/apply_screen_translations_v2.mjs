import fs from 'fs';
import path from 'path';

function updateFileNorm(relPath, replacements) {
  const fullPath = path.resolve(relPath);
  let content = fs.readFileSync(fullPath, 'utf8');
  const isCrlf = content.includes('\r\n');
  let normContent = content.replace(/\r\n/g, '\n');
  let count = 0;
  for (const [target, replacement] of replacements) {
    const normTarget = target.replace(/\r\n/g, '\n');
    const normReplacement = replacement.replace(/\r\n/g, '\n');
    if (normContent.includes(normTarget)) {
      normContent = normContent.replace(normTarget, normReplacement);
      count++;
    } else {
      console.warn(`[WARN] Target not found in ${relPath}: "${normTarget.slice(0, 40).replace(/\n/g, ' ')}..."`);
    }
  }
  const finalContent = isCrlf ? normContent.replace(/\n/g, '\r\n') : normContent;
  fs.writeFileSync(fullPath, finalContent, 'utf8');
  console.log(`[OK] Updated ${relPath} (${count}/${replacements.length} replaced)`);
}

// 2. RoleManagementScreen.jsx
updateFileNorm('CastraView/src/company-admin/screens/RoleManagementScreen.jsx', [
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
  ['<span className="ca-role-badge-privilege">Highest Privilege</span>', '<span className="ca-role-badge-privilege">{t(\'marketingManager.roles.highestPrivilege\')}</span>'],
  ['<span className="ca-role-badge-gov">Governance & Approval</span>', '<span className="ca-role-badge-gov">{t(\'marketingManager.roles.governanceApproval\')}</span>'],
  ['<span className="ca-role-badge-exec">Execution Scope</span>', '<span className="ca-role-badge-exec">{t(\'marketingManager.roles.executionScope\')}</span>'],
  ['✓ Allowed\n        </span>', "✓ {t('marketingManager.roles.allowed')}\n        </span>"],
  ['✕ Denied\n      </span>', "✕ {t('marketingManager.roles.denied')}\n      </span>"],
]);

// 3. ApprovalQueueScreen.jsx
updateFileNorm('CastraView/src/company-admin/screens/ApprovalQueueScreen.jsx', [
  [
    `          <h1 style={{ fontSize: 24, fontWeight: 700, color: '#ffffff', margin: '0 0 6px 0' }}>
            Proposal Approval Queue
          </h1>`,
    `          <h1 style={{ fontSize: 24, fontWeight: 700, color: '#ffffff', margin: '0 0 6px 0' }}>
            {t('marketingManager.approvals.title')}
          </h1>`
  ],
  ['PENDING REVIEW\n              <span className="ca-metric-card-dot cyan" />', "{t('marketingManager.approvals.kpiPending')}\n              <span className=\"ca-metric-card-dot cyan\" />"],
  ['APPROVED\n              <span className="ca-metric-card-dot green" />', "{t('marketingManager.approvals.kpiApproved')}\n              <span className=\"ca-metric-card-dot green\" />"],
  ['REJECTED\n              <span className="ca-metric-card-dot red" />', "{t('marketingManager.approvals.kpiRejected')}\n              <span className=\"ca-metric-card-dot red\" />"],
]);

// 4. AuditLogScreen.jsx
updateFileNorm('CastraView/src/company-admin/screens/AuditLogScreen.jsx', [
  [
    `          <h1 style={{ fontSize: 28, fontWeight: 700, color: '#ffffff', margin: '0 0 6px 0', letterSpacing: '-0.02em' }}>
            Workspace Audit Log
          </h1>`,
    `          <h1 style={{ fontSize: 28, fontWeight: 700, color: '#ffffff', margin: '0 0 6px 0', letterSpacing: '-0.02em' }}>
            {t('marketingManager.audit.title')}
          </h1>`
  ],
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
updateFileNorm('CastraView/src/system-admin/screens/CreateCompanyScreen.jsx', [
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
  ['COMPANY NAME\n                </label>', "{t('systemAdminScreen.formCompanyName')}\n                </label>"],
  ['COMPANY ACCOUNT EMAIL\n                  </label>', "{t('systemAdminScreen.formAccountEmail')}\n                  </label>"],
  ['AUTHORIZED BUSINESS DOMAIN\n                  </label>', "{t('systemAdminScreen.formDomain')}\n                  </label>"],
  ['ORGANIZATION IDENTIFIER (SLUG)\n                </label>', "{t('systemAdminScreen.formSlug')}\n                </label>"],
  ['ACCOUNT NOTES (OPTIONAL)\n                </label>', "{t('systemAdminScreen.formNotes')}\n                </label>"],
  ['Cancel\n          </button>', "{t('common.cancel')}\n          </button>"],
  ['Reset Fields\n          </button>', "{t('systemAdminScreen.btnResetFields')}\n          </button>"],
]);

// 6. CompetitorInsightsPage.jsx
updateFileNorm('CastraView/src/pages/CompetitorInsightsPage.jsx', [
  ['<span>{selectedPeriod}</span>', "<span>{t('sharedPages.competitorInsights.last30Days')}</span>"],
]);
