import http from 'http';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9230;
const BASE_URL = 'http://localhost:5173';
const SCREENSHOTS_DIR = 'd:\\essclip\\CAPSTONE2APP\\CastraVision\\docs\\UI\\official_app_audit';

if (!fs.existsSync(SCREENSHOTS_DIR)) {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
}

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
  return res.result ? res.result.value : undefined;
}

async function captureScreenshot(filename) {
  const res = await send('Page.captureScreenshot', { format: 'png' });
  const buffer = Buffer.from(res.data, 'base64');
  const outPath = path.join(SCREENSHOTS_DIR, filename);
  fs.writeFileSync(outPath, buffer);
  console.log(`Saved screenshot: ${filename}`);
}

async function run() {
  console.log('Connecting to Chrome...');
  const wsUrl = await getWsUrl();
  ws = new WebSocket(wsUrl);

  await new Promise((resolve) => {
    ws.addEventListener('open', resolve, { once: true });
  });

  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    if (msg.method === 'Runtime.consoleAPICalled') {
      if (msg.params.type === 'error') {
        const text = msg.params.args.map((a) => a.value || JSON.stringify(a)).join(' ');
        if (!text.includes('Failed to load resource') && !text.includes('404')) {
          consoleErrors.push(text);
        }
      }
    }
    if (msg.id && callbacks.has(msg.id)) {
      const cb = callbacks.get(msg.id);
      callbacks.delete(msg.id);
      cb.resolve(msg.result);
    }
  });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });

  console.log('\n=== STEP 1: Verify Elimination of Review/Preview Page (/dashboard-preview) ===');
  await send('Page.navigate', { url: `${BASE_URL}/dashboard-preview` });
  await wait(1200);

  const previewDomCheck = await evaluate(`
    ({
      hasPreviewBar: Boolean(document.querySelector('.dev-preview-bar')),
      hasPreviewRoot: Boolean(document.querySelector('.dev-preview-root')),
      bodyText: document.body.innerText.slice(0, 150)
    })
  `);
  console.log('Preview route check (/dashboard-preview):', previewDomCheck);
  if (previewDomCheck.hasPreviewBar || previewDomCheck.hasPreviewRoot) {
    console.error('FAIL: Review/preview page still exists!');
  } else {
    console.log('PASS: Review page successfully eliminated from /dashboard-preview');
  }

  console.log('\n=== STEP 2: Official Main Page (/) & AuthScreen Verification ===');
  await evaluate(`
    localStorage.clear();
    location.href = '${BASE_URL}/';
  `);
  await wait(1500);

  const authScreenState = await evaluate(`
    ({
      title: document.querySelector('.auth-heading h1')?.innerText,
      hasSystemAdminBtn: Array.from(document.querySelectorAll('button')).some(b => b.innerText.includes('System Admin')),
      hasManagerBtn: Array.from(document.querySelectorAll('button')).some(b => b.innerText.includes('Marketing Manager')),
      hasLeaderBtn: Array.from(document.querySelectorAll('button')).some(b => b.innerText.includes('Leader')),
      hasEmployeeBtn: Array.from(document.querySelectorAll('button')).some(b => b.innerText.includes('Employee')),
    })
  `);
  console.log('AuthScreen official state:', authScreenState);
  await captureScreenshot('01_official_auth_screen.png');

  console.log('\n=== STEP 3: Verify Account 1: System Admin (tritran0932523321@gmail.com) ===');
  // Click System Admin button on AuthScreen
  await evaluate(`
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('System Admin'));
    btn ? btn.click() : null;
  `);
  await wait(1500);

  const saStateEn = await evaluate(`
    ({
      role: localStorage.getItem('castravision_demo_role'),
      headerTitle: document.querySelector('.sa-header-title, h1, .sa-title')?.innerText,
      pageText: document.body.innerText.slice(0, 200)
    })
  `);
  console.log('System Admin (EN):', saStateEn);
  await captureScreenshot('02_official_system_admin_en.png');

  // Switch to Vietnamese
  await evaluate(`
    const langBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('English') || b.innerText.includes('Tiếng Việt') || b.innerText.includes('🌐') || b.title?.includes('ngôn ngữ') || b.title?.includes('language'));
    if (langBtn) langBtn.click();
    else {
      // Find language toggle in profile or header
      const allBtns = Array.from(document.querySelectorAll('button'));
      const viToggle = allBtns.find(b => b.textContent.includes('VI') || b.textContent.includes('Tiếng Việt'));
      if (viToggle) viToggle.click();
    }
  `);
  await wait(800);
  await captureScreenshot('03_official_system_admin_vi.png');

  console.log('\n=== STEP 4: Verify Account 2: Marketing Manager (GRFDonk@gmail.com) ===');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'manager');
    localStorage.setItem('castravision_active_page', 'roles');
    location.href = '${BASE_URL}/';
  `);
  await wait(1500);

  const managerRolesEn = await evaluate(`
    ({
      role: localStorage.getItem('castravision_demo_role'),
      activePage: localStorage.getItem('castravision_active_page'),
      exportSpecBtn: Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Export Permissions Spec') || b.innerText.includes('Xuất tài liệu phân quyền'))?.innerText
    })
  `);
  console.log('Marketing Manager - Role Management:', managerRolesEn);
  await captureScreenshot('04_official_manager_roles.png');

  // Navigate to Approval Queue
  await evaluate(`
    localStorage.setItem('castravision_active_page', 'approvals');
    location.href = '${BASE_URL}/';
  `);
  await wait(1500);

  const managerApprovals = await evaluate(`
    ({
      exportApprovalLogBtn: Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Export Approval Log') || b.innerText.includes('Xuất nhật ký phê duyệt'))?.innerText
    })
  `);
  console.log('Marketing Manager - Approval Queue:', managerApprovals);
  await captureScreenshot('05_official_manager_approvals.png');

  // Switch Marketing Manager to Vietnamese and verify labels
  await evaluate(`
    localStorage.setItem('castravision_language', 'vi');
    localStorage.setItem('castravision_active_page', 'roles');
    location.reload();
  `);
  await wait(1500);
  const managerRolesVi = await evaluate(`
    ({
      exportSpecBtn: Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('phân quyền') || b.innerText.includes('Export'))?.innerText
    })
  `);
  console.log('Marketing Manager - Role Management (VI):', managerRolesVi);
  await captureScreenshot('04b_official_manager_roles_vi.png');

  await evaluate(`
    localStorage.setItem('castravision_active_page', 'approvals');
    location.reload();
  `);
  await wait(1500);
  const managerApprovalsVi = await evaluate(`
    ({
      exportApprovalLogBtn: Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('phê duyệt') || b.innerText.includes('Export'))?.innerText
    })
  `);
  console.log('Marketing Manager - Approval Queue (VI):', managerApprovalsVi);
  await captureScreenshot('05b_official_manager_approvals_vi.png');

  // Test Competitor Insights
  await evaluate(`
    localStorage.setItem('castravision_active_page', 'insights');
    location.href = '${BASE_URL}/';
  `);
  await wait(1500);
  await captureScreenshot('06_official_manager_insights.png');

  console.log('\n=== STEP 5: Verify Account 3: Leader (tranthanhtri2@gmail.com) ===');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'leader');
    localStorage.setItem('castravision_active_page', 'overview');
    location.href = '${BASE_URL}/';
  `);
  await wait(1500);

  const leaderState = await evaluate(`
    ({
      role: localStorage.getItem('castravision_demo_role'),
      headerUser: document.querySelector('.user-name, .header-user, .ca-user-name, header')?.innerText,
      hasPendingReviews: Boolean(document.querySelector('.pending-reviews, .card, table')),
      bodyText: document.body.innerText.slice(0, 200)
    })
  `);
  console.log('Leader Dashboard:', leaderState);
  await captureScreenshot('07_official_leader_dashboard.png');

  console.log('\n=== STEP 6: Verify Account 4: Employee / Member (Bengin2@gmail.com) ===');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'member');
    localStorage.setItem('castravision_active_page', 'overview');
    location.href = '${BASE_URL}/';
  `);
  await wait(1500);

  const memberState = await evaluate(`
    ({
      role: localStorage.getItem('castravision_demo_role'),
      bodyText: document.body.innerText.slice(0, 200)
    })
  `);
  console.log('Member Dashboard:', memberState);
  await captureScreenshot('08_official_member_dashboard.png');

  console.log('\nConsole Errors logged:', consoleErrors);
  console.log('\nALL CHECKS FINISHED!');
  
  chromeProc.kill();
  process.exit(0);
}

run().catch((err) => {
  console.error('Test error:', err);
  chromeProc.kill();
  process.exit(1);
});
