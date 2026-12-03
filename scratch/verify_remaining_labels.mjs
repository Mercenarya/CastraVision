import http from 'http';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9228;
const BASE_URL = 'http://localhost:5173';
const SCREENSHOTS_DIR = 'd:\\essclip\\CAPSTONE2APP\\CastraVision\\docs\\UI\\final_regression_audit';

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
      if (msg.params.type === 'error') {
        const text = msg.params.args.map((a) => a.value || a.description || '').join(' ');
        consoleErrors.push(text);
        console.error('[BROWSER ERROR]:', text);
      }
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      const desc = msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text;
      consoleErrors.push(desc);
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

  await send('Page.navigate', { url: BASE_URL });
  await wait(1500);

  const results = {};

  // =========================================================================
  // 1. ROLE MANAGEMENT SCREEN (EN & VI)
  // =========================================================================
  console.log('\n--- 1. TESTING ROLE MANAGEMENT BUTTON LABEL ---');

  // 1A. English
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'manager');
    localStorage.setItem('castravision_active_page', 'roles');
    localStorage.setItem('castravision_language', 'en');
    window.location.reload();
  `);
  await wait(2200);

  const roleBtnTextEn = await evaluate(`
    const btn = document.querySelector('.ca-btn.ca-btn-primary');
    btn ? btn.textContent.trim() : null;
  `);
  console.log('Role export button (EN):', roleBtnTextEn);
  results.roleExportEn = roleBtnTextEn === 'Export Permissions Spec';
  await captureScreenshot('roles_export_btn_en.png');

  // Test click on export spec
  const roleExportClicked = await evaluate(`
    const btn = document.querySelector('.ca-btn.ca-btn-primary');
    if (btn) {
      btn.click();
      true;
    } else false;
  `);
  console.log('Role export button click execution:', roleExportClicked);
  results.roleExportClickIntact = roleExportClicked;

  // 1B. Vietnamese
  await evaluate(`
    localStorage.setItem('castravision_language', 'vi');
    window.location.reload();
  `);
  await wait(2200);

  const roleBtnTextVi = await evaluate(`
    const btn = document.querySelector('.ca-btn.ca-btn-primary');
    btn ? btn.textContent.trim() : null;
  `);
  console.log('Role export button (VI):', roleBtnTextVi);
  results.roleExportVi = roleBtnTextVi === 'Xuất đặc tả phân quyền';
  await captureScreenshot('roles_export_btn_vi.png');

  // =========================================================================
  // 2. APPROVAL QUEUE SCREEN (EN & VI)
  // =========================================================================
  console.log('\n--- 2. TESTING APPROVAL QUEUE BUTTON LABEL ---');

  // 2A. English
  await evaluate(`
    localStorage.setItem('castravision_active_page', 'approvals');
    localStorage.setItem('castravision_language', 'en');
    window.location.reload();
  `);
  await wait(2200);

  const approvalBtnTextEn = await evaluate(`
    const btns = Array.from(document.querySelectorAll('button'));
    const btn = btns.find(b => b.textContent.includes('Export Approval Log') || b.textContent.includes('Xuất nhật ký phê duyệt'));
    btn ? btn.textContent.trim() : null;
  `);
  console.log('Approval export button (EN):', approvalBtnTextEn);
  results.approvalExportEn = approvalBtnTextEn === 'Export Approval Log';
  await captureScreenshot('approvals_export_btn_en.png');

  // Test click on export approval log
  const approvalExportClicked = await evaluate(`
    const btns = Array.from(document.querySelectorAll('button'));
    const btn = btns.find(b => b.textContent.includes('Export Approval Log') || b.textContent.includes('Xuất nhật ký phê duyệt'));
    if (btn) {
      btn.click();
      true;
    } else false;
  `);
  console.log('Approval export button click execution:', approvalExportClicked);
  results.approvalExportClickIntact = approvalExportClicked;

  // 2B. Vietnamese
  await evaluate(`
    localStorage.setItem('castravision_language', 'vi');
    window.location.reload();
  `);
  await wait(2200);

  const approvalBtnTextVi = await evaluate(`
    const btns = Array.from(document.querySelectorAll('button'));
    const btn = btns.find(b => b.textContent.includes('Export Approval Log') || b.textContent.includes('Xuất nhật ký phê duyệt'));
    btn ? btn.textContent.trim() : null;
  `);
  console.log('Approval export button (VI):', approvalBtnTextVi);
  results.approvalExportVi = approvalBtnTextVi === 'Xuất nhật ký phê duyệt';
  await captureScreenshot('approvals_export_btn_vi.png');

  // =========================================================================
  // 3. CONSOLE & SUMMARY
  // =========================================================================
  console.log('\n================ REGRESSION VERIFICATION SUMMARY ================');
  console.log('Console Errors Caught:', consoleErrors.length);
  results.consoleErrorsCaught = consoleErrors.length;
  console.log('Results Matrix:\n', JSON.stringify(results, null, 2));

  ws.close();
  chromeProc.kill();
  process.exit(0);
}

main().catch((err) => {
  console.error('Fatal test error:', err);
  chromeProc.kill();
  process.exit(1);
});
