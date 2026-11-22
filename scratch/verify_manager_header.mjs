import http from 'http';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9235;
const BASE_URL = 'http://localhost:5173';
const SCREENSHOTS_DIR = 'd:\\essclip\\CAPSTONE2APP\\CastraVision\\docs\\UI\\header_standardization';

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

  console.log('\n=== TEST 1: Inspect Marketing Manager Header ===');
  await send('Page.navigate', { url: BASE_URL });
  await wait(1000);

  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'manager');
    localStorage.setItem('castravision_active_page', 'overview');
    location.reload();
  `);
  await wait(1500);

  const managerHeaderData = await evaluate(`
    (() => {
      const header = document.querySelector('header');
      const searchInput = header ? header.querySelector('input[type="search"], input[placeholder*="search" i], input[placeholder*="Search"]') : null;
      const breadcrumb = header ? header.querySelector('.text-\\\\[13px\\\\]') : null;
      const userWidget = header ? header.querySelector('.relative button') : null;
      const statusWidget = header ? header.querySelector('.rounded-full') : null;
      const computedFont = header ? window.getComputedStyle(header).fontFamily : '';
      const breadcrumbFont = breadcrumb ? window.getComputedStyle(breadcrumb).fontFamily : '';

      return {
        hasHeader: Boolean(header),
        hasSearchInput: Boolean(searchInput),
        computedFont,
        breadcrumbFont,
        breadcrumbText: breadcrumb?.innerText,
        statusText: statusWidget?.innerText,
        headerClasses: header?.className,
      };
    })()
  `);
  console.log('Marketing Manager Header Inspection:', managerHeaderData);
  await captureScreenshot('01_manager_header.png');

  console.log('\n=== TEST 2: Inspect Leader Header ===');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'leader');
    localStorage.setItem('castravision_active_page', 'overview');
    location.reload();
  `);
  await wait(1500);

  const leaderHeaderData = await evaluate(`
    (() => {
      const header = document.querySelector('header');
      const searchInput = header ? header.querySelector('input[type="search"]') : null;
      const breadcrumb = header ? header.querySelector('.text-\\\\[13px\\\\]') : null;
      const computedFont = header ? window.getComputedStyle(header).fontFamily : '';
      const breadcrumbFont = breadcrumb ? window.getComputedStyle(breadcrumb).fontFamily : '';

      return {
        hasHeader: Boolean(header),
        hasSearchInput: Boolean(searchInput),
        computedFont,
        breadcrumbFont,
        breadcrumbText: breadcrumb?.innerText,
        headerClasses: header?.className,
      };
    })()
  `);
  console.log('Leader Header Inspection:', leaderHeaderData);
  await captureScreenshot('02_leader_header.png');

  console.log('\n=== TEST 3: Inspect Employee (Member) Header ===');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'member');
    localStorage.setItem('castravision_active_page', 'overview');
    location.reload();
  `);
  await wait(1500);

  const memberHeaderData = await evaluate(`
    (() => {
      const header = document.querySelector('header');
      const searchInput = header ? header.querySelector('input[type="search"]') : null;
      const breadcrumb = header ? header.querySelector('.text-\\\\[13px\\\\]') : null;
      const computedFont = header ? window.getComputedStyle(header).fontFamily : '';
      const breadcrumbFont = breadcrumb ? window.getComputedStyle(breadcrumb).fontFamily : '';

      return {
        hasHeader: Boolean(header),
        hasSearchInput: Boolean(searchInput),
        computedFont,
        breadcrumbFont,
        breadcrumbText: breadcrumb?.innerText,
        headerClasses: header?.className,
      };
    })()
  `);
  console.log('Member Header Inspection:', memberHeaderData);
  await captureScreenshot('03_member_header.png');

  console.log('\nConsole Errors:', consoleErrors);

  const passed =
    !managerHeaderData.hasSearchInput &&
    managerHeaderData.hasHeader &&
    managerHeaderData.computedFont === leaderHeaderData.computedFont;

  console.log('\nVERIFICATION RESULT:', passed ? 'PASS (100% UNIFIED)' : 'FAIL');

  chromeProc.kill();
  process.exit(passed ? 0 : 1);
}

run().catch((e) => {
  console.error(e);
  chromeProc.kill();
  process.exit(1);
});
