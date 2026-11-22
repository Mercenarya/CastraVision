import fs from 'fs';
import path from 'path';

const file = path.resolve('CastraView/src/company-admin/screens/AuditLogScreen.jsx');
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  "{isFilteredState ? '{t('marketingManager.audit.exportFilteredCsv')}' : 'Export Audit Log (CSV)'}",
  "{isFilteredState ? t('marketingManager.audit.exportFilteredCsv') : t('marketingManager.audit.exportCsv')}"
);

content = content.replace(
  `            <span className="ca-audit-kpi-label">
              {isEmptyState
                ? '{t('marketingManager.audit.kpiTotalLogged')}'
                : isErrorMode
                  ? '{t('marketingManager.audit.kpiTotalLogged')}'
                  : isFilteredState
                    ? 'MATCHING EVENTS'
                    : 'TOTAL LOGGED EVENTS'}
            </span>`,
  `            <span className="ca-audit-kpi-label">
              {t('marketingManager.audit.kpiTotalLogged')}
            </span>`
);

content = content.replace(
  `            <span className="ca-audit-kpi-label">
              {isEmptyState
                ? 'MATCHING EVENTS'
                : isErrorMode
                  ? '{t('marketingManager.audit.kpiLast30Days')}'
                  : isFilteredState
                    ? 'FILTERED TIMEFRAME'
                    : '{t('marketingManager.audit.kpiLast30Days')}'}
            </span>`,
  `            <span className="ca-audit-kpi-label">
              {t('marketingManager.audit.kpiLast30Days')}
            </span>`
);

content = content.replace(
  "placeholder={isErrorMode ? 'Filter service offline' : 'Filter by actor, action, target, or details...'}",
  "placeholder={isErrorMode ? 'Filter service offline' : t('marketingManager.audit.searchPlaceholder')}"
);

content = content.replace(
  '<option value="All">All Actions</option>',
  '<option value="All">{t(\'marketingManager.audit.allActions\')}</option>'
);

content = content.replace(
  '<option value="All">All Modules</option>',
  '<option value="All">{t(\'marketingManager.audit.allModules\')}</option>'
);

fs.writeFileSync(file, content, 'utf8');
console.log('Fixed AuditLogScreen.jsx clean!');
