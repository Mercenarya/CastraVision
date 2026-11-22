import http from 'http';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9225;
const BASE_URL = 'http://localhost:5173';
const SCREENSHOTS_DIR = 'd:\\essclip\\CAPSTONE2APP\\CastraVision\\docs\\UI\\i18n_acceptance';

// Start Chrome
const chromeProc = spawn(CHROME_PATH, [
  `--remote-debugging-port=${PORT}`,
  '--headless=new',
  '--disable-gpu',
  '--no-sandbox',
  '--user-data-dir=C:\\Users\\PC\\.gemini\\antigravity-ide\\brain\\8895803a-74f6-4163-9b34-389eba1db9f0\\chrome_regression_profile_2',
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
  console.log(`Saved screenshot: ${filename} (${buf.length} bytes)`);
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
      if (msg.params.type === 'error') {
        const text = msg.params.args.map((a) => a.value || a.description || '').join(' ');
        consoleErrors.push(text);
        console.error('[BROWSER CONSOLE ERROR]:', text);
      }
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      const desc = msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text;
      consoleErrors.push(desc);
      console.error('[BROWSER RUNTIME EXCEPTION]:', desc);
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

  const results = {};

  // -------------------------------------------------------------
  // Test 1: System Admin Flow (Select Company -> Overview -> Back)
  // -------------------------------------------------------------
  console.log('\n--- TEST 1: System Admin Navigation & i18n ---');
  await send('Page.navigate', { url: BASE_URL });
  await wait(1500);

  // Authenticate System Admin using official demo role
  await evaluate(`
    localStorage.clear();
    localStorage.setItem('castravision_demo_role', 'system_admin');
    localStorage.setItem('castravision_active_page', 'sa-company-mgmt');
    localStorage.setItem('castravision_language', 'en');
    window.location.reload();
  `);
  await wait(2500);

  // Check Company Management rendered
  const isCompanyMgmtRendered = await evaluate(`
    document.body.innerText.includes('Company Management') || document.body.innerText.includes('Tenant Organizations');
  `);
  console.log('Is Company Management rendered:', isCompanyMgmtRendered);

  // Select first company to trigger Overview
  const selectedResult = await evaluate(`
    const viewBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('View Overview') || b.textContent.includes('Overview'));
    if (viewBtn) {
      viewBtn.click();
      'CLICKED_VIEW_OVERVIEW';
    } else {
      'NO_VIEW_OVERVIEW_BTN';
    }
  `);
  console.log('Select company result:', selectedResult);
  await wait(1200);

  const isOverviewRendered = await evaluate(`
    document.body.innerText.includes('Domain Verification') || document.body.innerText.includes('Storage Allocation');
  `);
  console.log('Is Company Overview rendered:', isOverviewRendered);
  results.saCompanyOverviewOpen = isOverviewRendered;
  await captureScreenshot('reg_sa_company_overview_en.png');

  // Test Back button
  const backResult = await evaluate(`
    const backBtn = document.querySelector('.sa-btn-back') || document.querySelector('.sa-breadcrumb-link');
    if (backBtn) {
      backBtn.click();
      'CLICKED_BACK';
    } else {
      'NO_BACK_BTN';
    }
  `);
  console.log('Back button result:', backResult);
  await wait(1000);

  const isBackSuccess = await evaluate(`
    document.body.innerText.includes('Tenant Organizations') || document.body.innerText.includes('Company Management');
  `);
  console.log('Returned to Company Management:', isBackSuccess);
  results.saCompanyBackWorks = isBackSuccess;

  // Test Create Company Screen translations
  await evaluate(`
    const createBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('+ Register Company') || b.textContent.includes('+ Đăng ký Công ty'));
    if (createBtn) createBtn.click();
  `);
  await wait(1000);
  await captureScreenshot('reg_sa_create_company_en.png');

  // Switch to VI via localStorage & reload to check translations
  await evaluate(`
    localStorage.setItem('castravision_language', 'vi');
    window.location.reload();
  `);
  await wait(2000);
  await captureScreenshot('reg_sa_create_company_vi.png');
  const createCompanyViText = await evaluate(`
    document.body.innerText.includes('Chi tiết tổ chức') && document.body.innerText.includes('TÊN CÔNG TY');
  `);
  console.log('Create company VI labels translated:', createCompanyViText);
  results.createCompanyVi = createCompanyViText;

  // -------------------------------------------------------------
  // Test 2: Leader Dashboard (Verify NO Runtime Crash)
  // -------------------------------------------------------------
  console.log('\n--- TEST 2: Leader Dashboard ---');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'leader');
    localStorage.setItem('castravision_active_page', 'overview');
    localStorage.setItem('castravision_language', 'en');
    window.location.reload();
  `);
  await wait(2500);

  const isLeaderMounted = await evaluate(`
    document.querySelector('.ldr-page') !== null && document.body.innerText.includes('Assigned Campaigns');
  `);
  console.log('Leader Dashboard rendered successfully (No crash):', isLeaderMounted);
  results.leaderDashboardEn = isLeaderMounted;
  await captureScreenshot('reg_leader_overview_en.png');

  // Switch Leader to VI
  await evaluate(`
    localStorage.setItem('castravision_language', 'vi');
    window.location.reload();
  `);
  await wait(2000);
  const isLeaderViMounted = await evaluate(`
    document.querySelector('.ldr-page') !== null && (document.body.innerText.includes('Chiến dịch được giao') || document.body.innerText.includes('Đang hoạt động'));
  `);
  console.log('Leader Dashboard rendered in VI (No crash):', isLeaderViMounted);
  results.leaderDashboardVi = isLeaderViMounted;
  await captureScreenshot('reg_leader_overview_vi.png');

  // -------------------------------------------------------------
  // Test 3: Employee Dashboard (Verify NO Runtime Crash)
  // -------------------------------------------------------------
  console.log('\n--- TEST 3: Employee Dashboard ---');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'member');
    localStorage.setItem('castravision_active_page', 'overview');
    localStorage.setItem('castravision_language', 'en');
    window.location.reload();
  `);
  await wait(2500);

  const isEmployeeMounted = await evaluate(`
    document.querySelector('.emp-page') !== null && document.body.innerText.includes('AI Content Studio');
  `);
  console.log('Employee Dashboard rendered successfully (No crash):', isEmployeeMounted);
  results.employeeDashboardEn = isEmployeeMounted;
  await captureScreenshot('reg_employee_overview_en.png');

  // Switch Employee to VI
  await evaluate(`
    localStorage.setItem('castravision_language', 'vi');
    window.location.reload();
  `);
  await wait(2000);
  const isEmployeeViMounted = await evaluate(`
    document.querySelector('.emp-page') !== null && document.body.innerText.includes('Tạo nội dung phù hợp');
  `);
  console.log('Employee Dashboard rendered in VI (No crash):', isEmployeeViMounted);
  results.employeeDashboardVi = isEmployeeViMounted;
  await captureScreenshot('reg_employee_overview_vi.png');

  // -------------------------------------------------------------
  // Test 4: Marketing Manager 6 Identified Pages
  // -------------------------------------------------------------
  console.log('\n--- TEST 4: Marketing Manager Pages Translation ---');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'manager');
    localStorage.setItem('castravision_active_page', 'overview');
    localStorage.setItem('castravision_language', 'vi');
    window.location.reload();
  `);
  await wait(2500);

  // 1. Members
  await evaluate(`
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Thành viên') || b.textContent.includes('Members'));
    if (btn) btn.click();
  `);
  await wait(1200);
  await captureScreenshot('reg_manager_members_vi.png');
  const membersViCheck = await evaluate(`
    document.body.innerText.includes('Xuất danh bạ') && document.body.innerText.includes('Mời thành viên');
  `);
  console.log('Workspace Members VI translated:', membersViCheck);
  results.membersVi = membersViCheck;

  // 2. Roles
  await evaluate(`
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Vai trò') || b.textContent.includes('Roles'));
    if (btn) btn.click();
  `);
  await wait(1200);
  await captureScreenshot('reg_manager_roles_vi.png');
  const rolesViCheck = await evaluate(`
    document.body.innerText.includes('Quản lý vai trò') || document.body.innerText.includes('Xuất đặc tả phân quyền');
  `);
  console.log('Role Management VI translated:', rolesViCheck);
  results.rolesVi = rolesViCheck;

  // 3. Approvals
  await evaluate(`
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Phê duyệt') || b.textContent.includes('Approvals'));
    if (btn) btn.click();
  `);
  await wait(1200);
  await captureScreenshot('reg_manager_approvals_vi.png');
  const approvalsViCheck = await evaluate(`
    document.body.innerText.includes('TỔNG TRONG HÀNG ĐỢI') && document.body.innerText.includes('CHỜ ĐÁNH GIÁ');
  `);
  console.log('Approvals Queue VI translated:', approvalsViCheck);
  results.approvalsVi = approvalsViCheck;

  // 4. Audit Log
  await evaluate(`
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Kiểm toán') || b.textContent.includes('Audit'));
    if (btn) btn.click();
  `);
  await wait(1200);
  await captureScreenshot('reg_manager_audit_vi.png');
  const auditViCheck = await evaluate(`
    document.body.innerText.includes('TỔNG SỰ KIỆN GHI NHẬN') || document.body.innerText.includes('Xuất nhật ký kiểm toán');
  `);
  console.log('Audit Log VI translated:', auditViCheck);
  results.auditVi = auditViCheck;

  // 5. Insights
  await evaluate(`
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Thị trường') || b.textContent.includes('Insights'));
    if (btn) btn.click();
  `);
  await wait(1200);
  await captureScreenshot('reg_manager_insights_vi.png');
  const insightsViCheck = await evaluate(`
    document.body.innerText.includes('Thông tin thị trường') && (document.body.innerText.includes('Đối thủ đang theo dõi') || document.body.innerText.includes('30 ngày qua'));
  `);
  console.log('Insights VI translated:', insightsViCheck);
  results.insightsVi = insightsViCheck;

  // -------------------------------------------------------------
  // Test 5: Live Avatar Switcher (EN <-> VI) & Persistence
  // -------------------------------------------------------------
  console.log('\n--- TEST 5: Interactive Avatar Switcher & Persistence ---');
  await evaluate(`
    localStorage.setItem('castravision_language', 'en');
    window.location.reload();
  `);
  await wait(2000);
  const langEnBefore = await evaluate(`localStorage.getItem('castravision_language')`);
  console.log('Language before switch:', langEnBefore);

  // Open Avatar Menu
  await evaluate(`
    const avatarBtn = document.querySelector('.header-avatar-btn') || document.querySelector('.sa-user-profile-btn') || document.querySelector('button[aria-label="User Profile"]');
    if (avatarBtn) avatarBtn.click();
  `);
  await wait(600);

  // Click Language Submenu
  await evaluate(`
    const langItem = Array.from(document.querySelectorAll('.dropdown-item, .sa-profile-dropdown-item')).find(el => el.textContent.includes('Language') || el.textContent.includes('Ngôn ngữ'));
    if (langItem) langItem.click();
  `);
  await wait(600);

  // Click Tiếng Việt
  await evaluate(`
    const viBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Tiếng Việt'));
    if (viBtn) viBtn.click();
  `);
  await wait(800);

  const langViAfter = await evaluate(`localStorage.getItem('castravision_language')`);
  console.log('Language after live switch to VI:', langViAfter);
  results.liveSwitcherToVi = langViAfter === 'vi';

  // Summary
  console.log('\n================ REGRESSION TEST SUMMARY ================');
  console.log('Total Console Errors caught:', consoleErrors.length);
  if (consoleErrors.length > 0) {
    console.log('Errors:', consoleErrors);
  }
  console.log('Results Matrix:', JSON.stringify(results, null, 2));

  ws.close();
  chromeProc.kill();
  process.exit(0);
}

main().catch((err) => {
  console.error('Fatal test error:', err);
  chromeProc.kill();
  process.exit(1);
});
