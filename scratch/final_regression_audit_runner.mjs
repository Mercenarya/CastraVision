import http from 'http';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9226;
const BASE_URL = 'http://localhost:5173';
const SCREENSHOTS_DIR = 'd:\\essclip\\CAPSTONE2APP\\CastraVision\\docs\\UI\\final_regression_audit';

// Start headless Chrome on dedicated audit port 9226
const chromeProc = spawn(CHROME_PATH, [
  `--remote-debugging-port=${PORT}`,
  '--headless=new',
  '--disable-gpu',
  '--no-sandbox',
  'about:blank',
]);

async function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function getWsUrl() {
  for (let i = 0; i < 30; i++) {
    try {
      const data = await new Promise((resolve, reject) => {
        http.get(`http://127.0.0.1:${PORT}/json`, (res) => {
          let b = '';
          res.on('data', (c) => (b += c));
          res.on('end', () => resolve(b));
        }).on('error', reject);
      });
      const json = JSON.parse(data);
      if (json && json[0] && json[0].webSocketDebuggerUrl) {
        return json[0].webSocketDebuggerUrl;
      }
    } catch {}
    await wait(400);
  }
  throw new Error('Chrome debug port not ready');
}

let ws, id = 1;
const callbacks = new Map();
const consoleErrors = [];
const consoleLogs = [];

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const msgId = id++;
    callbacks.set(msgId, { resolve, reject });
    ws.send(JSON.stringify({ id: msgId, method, params }));
  });
}

async function evaluate(expression) {
  const res = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (res.result && res.result.exceptionDetails) {
    throw new Error(JSON.stringify(res.result.exceptionDetails));
  }
  return res.result ? res.result.value : null;
}

async function captureScreenshot(filename) {
  const res = await send('Page.captureScreenshot', { format: 'png' });
  const buf = Buffer.from(res.data, 'base64');
  const fullPath = path.join(SCREENSHOTS_DIR, filename);
  fs.writeFileSync(fullPath, buf);
  console.log(`[EVIDENCE] Saved screenshot: ${filename} (${buf.length} bytes)`);
}

async function main() {
  console.log('Connecting to headless Chrome on port', PORT);
  const wsUrl = await getWsUrl();
  ws = new WebSocket(wsUrl);

  await new Promise((resolve) => {
    ws.addEventListener('open', resolve, { once: true });
  });

  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    if (msg.method === 'Runtime.consoleAPICalled') {
      const text = msg.params.args.map((a) => a.value || a.description || '').join(' ');
      if (msg.params.type === 'error') {
        consoleErrors.push({ type: 'console.error', text });
        console.error('[BROWSER ERROR]:', text);
      } else {
        consoleLogs.push({ type: msg.params.type, text });
      }
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      const desc = msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text;
      consoleErrors.push({ type: 'runtime.exception', text: desc });
      console.error('[RUNTIME EXCEPTION]:', desc);
    }
    if (msg.id && callbacks.has(msg.id)) {
      const { resolve, reject } = callbacks.get(msg.id);
      callbacks.delete(msg.id);
      if (msg.error) reject(msg.error);
      else resolve(msg.result);
    }
  });

  await send('Page.enable');
  await send('Runtime.enable');

  const auditResults = {
    authAndSessionSafety: {},
    navigationAndRuntime: {},
    translationRegression: {},
    screenshots: [],
    consoleErrors: [],
  };

  // =========================================================================
  // SECTION 1: AUTHENTICATION AND DEMO SESSION SAFETY AUDIT
  // =========================================================================
  console.log('\n======================================================');
  console.log('--- SECTION 1: AUTHENTICATION & DEMO SESSION SAFETY ---');
  console.log('======================================================');

  await send('Page.navigate', { url: BASE_URL });
  await wait(1500);

  // Test 1.1: Invalid demo role must be rejected and cleared, user remains on AuthScreen
  console.log('Checking Test 1.1: Invalid demo role handling...');
  await evaluate(`
    localStorage.clear();
    localStorage.setItem('castravision_demo_role', 'unauthorized_attacker');
    localStorage.setItem('castravision_active_page', 'overview');
    window.location.reload();
  `);
  await wait(2200);

  const invalidRoleCleared = await evaluate(`localStorage.getItem('castravision_demo_role') === null`);
  const onAuthScreen = await evaluate(`
    document.querySelector('.auth-page') !== null &&
    (document.body.innerText.includes('Welcome Back') || document.body.innerText.includes('Chào mừng trở lại'))
  `);
  console.log('  -> Invalid role cleared from localStorage:', invalidRoleCleared);
  console.log('  -> Remained securely on AuthScreen:', onAuthScreen);
  auditResults.authAndSessionSafety.invalidRoleRejected = invalidRoleCleared && onAuthScreen;

  // Test 1.2: Valid demo role loads only permitted development roles
  console.log('Checking Test 1.2: Permitted dev demo roles...');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'manager');
    localStorage.setItem('castravision_active_page', 'overview');
    localStorage.setItem('castravision_language', 'en');
    window.location.reload();
  `);
  await wait(2500);

  const managerLoaded = await evaluate(`
    document.body.innerText.includes('Cross-Channel Campaign Overview') &&
    document.body.innerText.includes('MANAGER')
  `);
  console.log('  -> Manager demo role loaded under DEV mode:', managerLoaded);
  auditResults.authAndSessionSafety.validDevRolePermitted = managerLoaded;

  // Test 1.3: Logout flow clears session state and localStorage demo keys
  console.log('Checking Test 1.3: Logout clears session and demo storage...');
  // Open Avatar Menu and trigger logout
  await evaluate(`
    const avatarBtn = Array.from(document.querySelectorAll('button')).find(b => b.getAttribute('aria-haspopup') === 'true' && b.textContent.includes('GD'));
    if (avatarBtn) avatarBtn.click();
  `);
  await wait(500);

  const logoutBtnClicked = await evaluate(`
    const signoutBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Sign Out') || b.textContent.includes('Đăng xuất'));
    if (signoutBtn) {
      signoutBtn.click();
      true;
    } else false;
  `);
  console.log('  -> Sign out button clicked:', logoutBtnClicked);
  await wait(2000);

  const postLogoutCleared = await evaluate(`
    localStorage.getItem('castravision_demo_role') === null &&
    localStorage.getItem('castravision_active_page') === null
  `);
  const postLogoutAuthScreen = await evaluate(`document.querySelector('.auth-page') !== null`);
  console.log('  -> Demo session cleared on logout:', postLogoutCleared);
  console.log('  -> Returned to AuthScreen after logout:', postLogoutAuthScreen);
  auditResults.authAndSessionSafety.logoutClearsState = postLogoutCleared && postLogoutAuthScreen;

  // =========================================================================
  // SECTION 2: NAVIGATION & RUNTIME REGRESSION AUDIT (EN and VI)
  // =========================================================================
  console.log('\n======================================================');
  console.log('--- SECTION 2: NAVIGATION & RUNTIME REGRESSION ---');
  console.log('======================================================');

  // 2.1 System Admin: Company Management -> Overview -> Back (EN)
  console.log('Checking 2.1: System Admin Navigation (English)...');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'system_admin');
    localStorage.setItem('castravision_active_page', 'sa-company-mgmt');
    localStorage.setItem('castravision_language', 'en');
    window.location.reload();
  `);
  await wait(2500);

  const saMgmtEn = await evaluate(`
    document.body.innerText.includes('Company Management') &&
    document.body.innerText.includes('TOTAL REGISTERED TENANTS')
  `);
  console.log('  -> System Admin Company Management (EN) rendered:', saMgmtEn);
  await captureScreenshot('audit_sa_company_mgmt_en.png');
  auditResults.navigationAndRuntime.saMgmtEn = saMgmtEn;

  // Click View Overview link
  await evaluate(`
    const link = document.querySelector('.sa-btn-link');
    if (link) link.click();
  `);
  await wait(1500);

  const saOverviewEn = await evaluate(`
    document.body.innerText.includes('Company Management') &&
    document.body.innerText.includes('Overview') &&
    document.body.innerText.includes('Back to Company Management')
  `);
  console.log('  -> System Admin Company Overview (EN) opened without crash:', saOverviewEn);
  await captureScreenshot('audit_sa_company_overview_en.png');
  auditResults.navigationAndRuntime.saOverviewEn = saOverviewEn;

  // Click Back button
  await evaluate(`
    const backBtn = document.querySelector('.sa-btn-back') || document.querySelector('.sa-breadcrumb-link');
    if (backBtn) backBtn.click();
  `);
  await wait(1200);

  const saBackWorksEn = await evaluate(`
    document.body.innerText.includes('Company Management') &&
    document.body.innerText.includes('TOTAL REGISTERED TENANTS')
  `);
  console.log('  -> Navigated back to Company Management (EN):', saBackWorksEn);
  auditResults.navigationAndRuntime.saBackWorksEn = saBackWorksEn;

  // 2.2 System Admin: Company Management -> Overview -> Back (VI)
  console.log('Checking 2.2: System Admin Navigation (Vietnamese)...');
  await evaluate(`
    localStorage.setItem('castravision_language', 'vi');
    window.location.reload();
  `);
  await wait(2200);

  const saMgmtVi = await evaluate(`
    document.body.innerText.includes('Quản lý Công ty') &&
    document.body.innerText.includes('TỔNG SỐ TỔ CHỨC ĐÃ ĐĂNG KÝ')
  `);
  console.log('  -> System Admin Company Management (VI) rendered:', saMgmtVi);
  await captureScreenshot('audit_sa_company_mgmt_vi.png');
  auditResults.navigationAndRuntime.saMgmtVi = saMgmtVi;

  // Click View Overview link in VI
  await evaluate(`
    const link = document.querySelector('.sa-btn-link');
    if (link) link.click();
  `);
  await wait(1500);

  const saOverviewVi = await evaluate(`
    document.body.innerText.includes('Quản lý Công ty') &&
    document.body.innerText.includes('Tổng quan') &&
    document.body.innerText.includes('Quay lại Quản lý Công ty')
  `);
  console.log('  -> System Admin Company Overview (VI) opened without crash:', saOverviewVi);
  await captureScreenshot('audit_sa_company_overview_vi.png');
  auditResults.navigationAndRuntime.saOverviewVi = saOverviewVi;

  // Click Back button in VI
  await evaluate(`
    const backBtn = document.querySelector('.sa-btn-back') || document.querySelector('.sa-breadcrumb-link');
    if (backBtn) backBtn.click();
  `);
  await wait(1200);

  const saBackWorksVi = await evaluate(`
    document.body.innerText.includes('Quản lý Công ty') &&
    document.body.innerText.includes('TỔNG SỐ TỔ CHỨC ĐÃ ĐĂNG KÝ')
  `);
  console.log('  -> Navigated back to Company Management (VI):', saBackWorksVi);
  auditResults.navigationAndRuntime.saBackWorksVi = saBackWorksVi;

  // 2.3 Leader Dashboard (EN and VI)
  console.log('Checking 2.3: Leader Dashboard (EN & VI)...');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'leader');
    localStorage.setItem('castravision_active_page', 'overview');
    localStorage.setItem('castravision_language', 'en');
    window.location.reload();
  `);
  await wait(2500);

  const leaderMountedEn = await evaluate(`
    document.body.innerText.includes('Assigned Campaigns') &&
    document.body.innerText.includes('Review Pending Content')
  `);
  console.log('  -> Leader Dashboard (EN) rendered (No t reference error):', leaderMountedEn);
  await captureScreenshot('audit_leader_overview_en.png');
  auditResults.navigationAndRuntime.leaderDashboardEn = leaderMountedEn;

  await evaluate(`
    localStorage.setItem('castravision_language', 'vi');
    window.location.reload();
  `);
  await wait(2200);

  const leaderMountedVi = await evaluate(`
    document.body.innerText.includes('Chiến dịch được giao') ||
    document.body.innerText.includes('Giám sát triển khai tiếp thị')
  `);
  console.log('  -> Leader Dashboard (VI) rendered (No t reference error):', leaderMountedVi);
  await captureScreenshot('audit_leader_overview_vi.png');
  auditResults.navigationAndRuntime.leaderDashboardVi = leaderMountedVi;

  // 2.4 Employee Dashboard (EN and VI)
  console.log('Checking 2.4: Employee Dashboard (EN & VI)...');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'member');
    localStorage.setItem('castravision_active_page', 'overview');
    localStorage.setItem('castravision_language', 'en');
    window.location.reload();
  `);
  await wait(2500);

  const empMountedEn = await evaluate(`
    document.body.innerText.includes('My Priority Tasks') &&
    document.body.innerText.includes('AI Content Studio')
  `);
  console.log('  -> Employee Dashboard (EN) rendered (No t reference error):', empMountedEn);
  await captureScreenshot('audit_employee_overview_en.png');
  auditResults.navigationAndRuntime.employeeDashboardEn = empMountedEn;

  await evaluate(`
    localStorage.setItem('castravision_language', 'vi');
    window.location.reload();
  `);
  await wait(2200);

  const empMountedVi = await evaluate(`
    document.body.innerText.includes('Nhiệm vụ ưu tiên của tôi') ||
    document.body.innerText.includes('Xưởng nội dung AI')
  `);
  console.log('  -> Employee Dashboard (VI) rendered (No t reference error):', empMountedVi);
  await captureScreenshot('audit_employee_overview_vi.png');
  auditResults.navigationAndRuntime.employeeDashboardVi = empMountedVi;

  // =========================================================================
  // SECTION 3: TRANSLATION REGRESSION AUDIT ON 6 SCREENS (EN & VI)
  // =========================================================================
  console.log('\n======================================================');
  console.log('--- SECTION 3: TRANSLATION REGRESSION ON 6 SCREENS ---');
  console.log('======================================================');

  // Screen 1: Workspace Members (EN & VI)
  console.log('Checking Screen 1: Workspace Members Screen...');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'manager');
    localStorage.setItem('castravision_active_page', 'members');
    localStorage.setItem('castravision_language', 'en');
    window.location.reload();
  `);
  await wait(2500);
  await captureScreenshot('audit_screen1_members_en.png');
  const membersEn = await evaluate(`
    document.body.innerText.includes('Workspace Members') &&
    document.body.innerText.includes('Export Directory') &&
    document.body.innerText.includes('Role Permissions Matrix') &&
    document.body.innerText.includes('Invite Member')
  `);
  console.log('  -> Workspace Members (EN) static strings verified:', membersEn);

  await evaluate(`
    localStorage.setItem('castravision_language', 'vi');
    window.location.reload();
  `);
  await wait(2200);
  await captureScreenshot('audit_screen1_members_vi.png');
  const membersVi = await evaluate(`
    document.body.innerText.includes('Thành viên không gian làm việc') &&
    document.body.innerText.includes('Xuất danh bạ') &&
    document.body.innerText.includes('Ma trận phân quyền') &&
    document.body.innerText.includes('Mời thành viên')
  `);
  console.log('  -> Workspace Members (VI) static strings verified:', membersVi);
  auditResults.translationRegression.members = { en: membersEn, vi: membersVi };

  // Screen 2: Role Management (EN & VI)
  console.log('Checking Screen 2: Role Management Screen...');
  await evaluate(`
    localStorage.setItem('castravision_active_page', 'roles');
    localStorage.setItem('castravision_language', 'en');
    window.location.reload();
  `);
  await wait(2200);
  await captureScreenshot('audit_screen2_roles_en.png');
  const rolesEn = await evaluate(`
    document.body.innerText.includes('Role Management & RBAC Permissions') &&
    document.body.innerText.includes('Audit Log') &&
    document.body.innerText.includes('Export Permissions Spec')
  `);
  console.log('  -> Role Management (EN) static strings verified:', rolesEn);

  await evaluate(`
    localStorage.setItem('castravision_language', 'vi');
    window.location.reload();
  `);
  await wait(2200);
  await captureScreenshot('audit_screen2_roles_vi.png');
  const rolesVi = await evaluate(`
    document.body.innerText.includes('Quản lý vai trò & Phân quyền RBAC') &&
    document.body.innerText.includes('Nhật ký kiểm toán') &&
    document.body.innerText.includes('Xuất đặc tả phân quyền')
  `);
  console.log('  -> Role Management (VI) static strings verified:', rolesVi);
  auditResults.translationRegression.roles = { en: rolesEn, vi: rolesVi };

  // Screen 3: Approval Queue (EN & VI)
  console.log('Checking Screen 3: Approval Queue Screen...');
  await evaluate(`
    localStorage.setItem('castravision_active_page', 'approvals');
    localStorage.setItem('castravision_language', 'en');
    window.location.reload();
  `);
  await wait(2200);
  await captureScreenshot('audit_screen3_approvals_en.png');
  const approvalsEn = await evaluate(`
    document.body.innerText.includes('Proposal Approval Queue') &&
    document.body.innerText.includes('Refresh Queue') &&
    document.body.innerText.includes('Export Approval Log') &&
    document.body.innerText.includes('TOTAL IN QUEUE')
  `);
  console.log('  -> Approval Queue (EN) static strings verified:', approvalsEn);

  await evaluate(`
    localStorage.setItem('castravision_language', 'vi');
    window.location.reload();
  `);
  await wait(2200);
  await captureScreenshot('audit_screen3_approvals_vi.png');
  const approvalsVi = await evaluate(`
    document.body.innerText.includes('Hàng đợi phê duyệt đề xuất') &&
    document.body.innerText.includes('Làm mới hàng đợi') &&
    document.body.innerText.includes('Export Approval Log') &&
    document.body.innerText.includes('TỔNG TRONG HÀNG ĐỢI')
  `);
  console.log('  -> Approval Queue (VI) static strings verified:', approvalsVi);
  auditResults.translationRegression.approvals = { en: approvalsEn, vi: approvalsVi };

  // Screen 4: Audit Log (EN & VI)
  console.log('Checking Screen 4: Audit Log Screen...');
  await evaluate(`
    localStorage.setItem('castravision_active_page', 'audit');
    localStorage.setItem('castravision_language', 'en');
    window.location.reload();
  `);
  await wait(2200);
  // In dev emulation, select Admin (Authorized) to inspect KPI cards & table
  await evaluate(`
    const adminTab = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Admin (Authorized)'));
    if (adminTab) adminTab.click();
  `);
  await wait(1000);
  await captureScreenshot('audit_screen4_audit_en.png');
  const auditEn = await evaluate(`
    document.body.innerText.includes('TOTAL EVENTS LOGGED') ||
    document.body.innerText.includes('AUTHENTICATION EVENTS') ||
    document.body.innerText.includes('System Audit Log')
  `);
  console.log('  -> Audit Log (EN) static strings verified:', auditEn);

  await evaluate(`
    localStorage.setItem('castravision_language', 'vi');
    window.location.reload();
  `);
  await wait(2200);
  await evaluate(`
    const adminTab = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Admin (Authorized)'));
    if (adminTab) adminTab.click();
  `);
  await wait(1000);
  await captureScreenshot('audit_screen4_audit_vi.png');
  const auditVi = await evaluate(`
    document.body.innerText.includes('TỔNG SỰ KIỆN GHI NHẬN') ||
    document.body.innerText.includes('HOẠT ĐỘNG XÁC THỰC') ||
    document.body.innerText.includes('Nhật ký kiểm toán hệ thống')
  `);
  console.log('  -> Audit Log (VI) static strings verified:', auditVi);
  auditResults.translationRegression.audit = { en: auditEn, vi: auditVi };

  // Screen 5: Create Company Screen (EN & VI)
  console.log('Checking Screen 5: Create Company Screen...');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'system_admin');
    localStorage.setItem('castravision_active_page', 'sa-create-company');
    localStorage.setItem('castravision_language', 'en');
    window.location.reload();
  `);
  await wait(2200);
  await captureScreenshot('audit_screen5_create_company_en.png');
  const createCompanyEn = await evaluate(`
    document.body.innerText.includes('Provision New Company Workspace') ||
    document.body.innerText.includes('Create Company Account') ||
    document.body.innerText.includes('COMPANY NAME')
  `);
  console.log('  -> Create Company (EN) static strings verified:', createCompanyEn);

  await evaluate(`
    localStorage.setItem('castravision_language', 'vi');
    window.location.reload();
  `);
  await wait(2200);
  await captureScreenshot('audit_screen5_create_company_vi.png');
  const createCompanyVi = await evaluate(`
    document.body.innerText.includes('Cấp mới Không gian Làm việc Công ty') ||
    document.body.innerText.includes('Tạo tài khoản công ty') ||
    document.body.innerText.includes('TÊN CÔNG TY')
  `);
  console.log('  -> Create Company (VI) static strings verified:', createCompanyVi);
  auditResults.translationRegression.createCompany = { en: createCompanyEn, vi: createCompanyVi };

  // Screen 6: Competitor Insights Page (EN & VI)
  console.log('Checking Screen 6: Competitor Insights Page...');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'manager');
    localStorage.setItem('castravision_active_page', 'insights');
    localStorage.setItem('castravision_language', 'en');
    window.location.reload();
  `);
  await wait(2200);
  await captureScreenshot('audit_screen6_insights_en.png');
  const insightsEn = await evaluate(`
    document.body.innerText.includes('Competitor Intelligence & Insights') &&
    document.body.innerText.includes('TRACKED COMPETITORS')
  `);
  console.log('  -> Competitor Insights (EN) static strings verified:', insightsEn);

  await evaluate(`
    localStorage.setItem('castravision_language', 'vi');
    window.location.reload();
  `);
  await wait(2200);
  await captureScreenshot('audit_screen6_insights_vi.png');
  const insightsVi = await evaluate(`
    document.body.innerText.includes('Thông tin tình báo đối thủ cạnh tranh') &&
    document.body.innerText.includes('ĐỐI THỦ ĐANG THEO DÕI')
  `);
  console.log('  -> Competitor Insights (VI) static strings verified:', insightsVi);
  auditResults.translationRegression.insights = { en: insightsEn, vi: insightsVi };

  // =========================================================================
  // SECTION 4: CONSOLE ERROR & EXCEPTION SUMMARY
  // =========================================================================
  console.log('\n======================================================');
  console.log('--- SECTION 4: CONSOLE ERRORS & RUNTIME DIAGNOSTICS ---');
  console.log('======================================================');
  console.log('Total console.error caught:', consoleErrors.filter(e => e.type === 'console.error').length);
  console.log('Total runtime exceptions caught:', consoleErrors.filter(e => e.type === 'runtime.exception').length);

  if (consoleErrors.length > 0) {
    console.log('Detailed caught errors:', JSON.stringify(consoleErrors, null, 2));
  } else {
    console.log('CLEAN AUDIT: Exactly 0 runtime errors or console exceptions detected across all flows!');
  }

  auditResults.consoleErrors = consoleErrors;

  // Save audit results JSON to disk for report compilation
  fs.writeFileSync(
    path.join(SCREENSHOTS_DIR, 'final_regression_audit_results.json'),
    JSON.stringify(auditResults, null, 2)
  );
  console.log('\nAudit test results JSON saved successfully!');

  ws.close();
  chromeProc.kill();
  process.exit(0);
}

main().catch((err) => {
  console.error('Fatal audit runner error:', err);
  chromeProc.kill();
  process.exit(1);
});
