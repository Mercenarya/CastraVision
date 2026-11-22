import http from 'http';
import { spawn } from 'child_process';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9238;
const BASE_URL = 'http://localhost:5173';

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
  return res.result ? res.result.value : undefined;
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
      const text = msg.params.args.map((a) => a.value || JSON.stringify(a)).join(' ');
      consoleLogs.push(`[${msg.params.type}] ${text}`);
    }
    if (msg.id && callbacks.has(msg.id)) {
      const cb = callbacks.get(msg.id);
      callbacks.delete(msg.id);
      cb.resolve(msg.result);
    }
  });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.navigate', { url: BASE_URL });
  await wait(1500);

  console.log('\n--- Logging in as Manager ---');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'manager');
    localStorage.setItem('castravision_active_page', 'overview');
    location.reload();
  `);
  await wait(1500);

  const initialRole = await evaluate(`localStorage.getItem('castravision_demo_role')`);
  console.log('Current role:', initialRole);

  // Find all sidebar buttons
  const sidebarButtons = await evaluate(`
    Array.from(document.querySelectorAll('aside button')).map(b => ({
      text: b.innerText.trim().replace(/\\n/g, ' '),
      hasOnClick: Boolean(b.onclick)
    }))
  `);
  console.log('Sidebar buttons in Manager:', sidebarButtons);

  // Click on "Workspace Members"
  console.log('\n1. Clicking "Workspace Members" once...');
  await evaluate(`
    const btn = Array.from(document.querySelectorAll('aside button')).find(b => b.innerText.includes('Thành viên') || b.innerText.includes('Workspace Members') || b.innerText.includes('Members'));
    if (btn) btn.click();
  `);
  await wait(500);
  let currentPage = await evaluate(`localStorage.getItem('castravision_active_page')`);
  console.log('Current page after 1 click:', currentPage);

  // Click on "Workspace Members" multiple times (rapid clicks)
  console.log('\n2. Clicking "Workspace Members" 5 times rapidly...');
  for (let i = 0; i < 5; i++) {
    await evaluate(`
      const btn = Array.from(document.querySelectorAll('aside button')).find(b => b.innerText.includes('Thành viên') || b.innerText.includes('Workspace Members') || b.innerText.includes('Members'));
      if (btn) btn.click();
    `);
    await wait(50);
  }
  await wait(500);
  currentPage = await evaluate(`localStorage.getItem('castravision_active_page')`);
  console.log('Current page after 5 rapid clicks on same item:', currentPage);

  // Click on "Role Management" multiple times
  console.log('\n3. Clicking "Role Management" 5 times rapidly...');
  for (let i = 0; i < 5; i++) {
    await evaluate(`
      const btn = Array.from(document.querySelectorAll('aside button')).find(b => b.innerText.includes('Vai trò') || b.innerText.includes('Role Management') || b.innerText.includes('Roles'));
      if (btn) btn.click();
    `);
    await wait(50);
  }
  await wait(500);
  currentPage = await evaluate(`localStorage.getItem('castravision_active_page')`);
  console.log('Current page after clicking Role Management:', currentPage);

  // Now test Leader
  console.log('\n--- Switching to Leader role ---');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'leader');
    localStorage.setItem('castravision_active_page', 'overview');
    location.reload();
  `);
  await wait(1500);

  const leaderSidebarButtons = await evaluate(`
    Array.from(document.querySelectorAll('aside button')).map(b => b.innerText.trim().replace(/\\n/g, ' '))
  `);
  console.log('Leader sidebar buttons:', leaderSidebarButtons);

  console.log('\n4. Leader: Clicking "Strategy Studio" 5 times rapidly...');
  for (let i = 0; i < 5; i++) {
    await evaluate(`
      const btn = Array.from(document.querySelectorAll('aside button')).find(b => b.innerText.includes('Chiến lược') || b.innerText.includes('Strategy Studio'));
      if (btn) btn.click();
    `);
    await wait(50);
  }
  await wait(500);
  currentPage = await evaluate(`localStorage.getItem('castravision_active_page')`);
  console.log('Leader page after rapid clicking Strategy Studio:', currentPage);

  console.log('\n5. Leader: Clicking "Approvals" 5 times rapidly...');
  for (let i = 0; i < 5; i++) {
    await evaluate(`
      const btn = Array.from(document.querySelectorAll('aside button')).find(b => b.innerText.includes('Phê duyệt') || b.innerText.includes('Approvals'));
      if (btn) btn.click();
    `);
    await wait(50);
  }
  await wait(500);
  currentPage = await evaluate(`localStorage.getItem('castravision_active_page')`);
  console.log('Leader page after rapid clicking Approvals:', currentPage);

  console.log('\n--- Switching to Member role ---');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'member');
    localStorage.setItem('castravision_active_page', 'overview');
    location.reload();
  `);
  await wait(1500);

  console.log('\n6. Member: Clicking "Content Studio" 5 times rapidly...');
  for (let i = 0; i < 5; i++) {
    await evaluate(`
      const btn = Array.from(document.querySelectorAll('aside button')).find(b => b.innerText.includes('Nội dung') || b.innerText.includes('Content Studio'));
      if (btn) btn.click();
    `);
    await wait(50);
  }
  await wait(500);
  currentPage = await evaluate(`localStorage.getItem('castravision_active_page')`);
  console.log('Member page after rapid clicking Content Studio:', currentPage);

  console.log('\nConsole logs recorded:');
  consoleLogs.slice(-15).forEach(l => console.log(' ', l));

  chromeProc.kill();
  process.exit(0);
}

run().catch((e) => {
  console.error(e);
  chromeProc.kill();
  process.exit(1);
});
