import http from 'http';
import { spawn } from 'child_process';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9243;
const BASE_URL = 'http://localhost:5173';

const chromeProc = spawn(CHROME_PATH, [
  `--remote-debugging-port=${PORT}`,
  '--headless=new',
  '--disable-gpu',
  '--no-sandbox',
  '--window-size=1280,900',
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

let totalErrors = 0;

async function testRoleFull(roleName) {
  console.log(`\n======================================================`);
  console.log(`TESTING ROLE: ${roleName.toUpperCase()}`);
  console.log(`======================================================`);

  const initialPage = roleName === 'system_admin' ? 'sa-dashboard' : 'overview';
  await evaluate(`
    localStorage.setItem('castravision_demo_role', '${roleName}');
    localStorage.setItem('castravision_active_page', '${initialPage}');
    location.reload();
  `);
  await wait(2000);

  const buttonCount = await evaluate(`
    document.querySelectorAll('aside nav button, aside .sa-nav-list button').length
  `);
  console.log(`Sidebar loaded with ${buttonCount} navigation items.`);

  for (let idx = 0; idx < buttonCount; idx++) {
    const itemInfo = await evaluate(`(() => {
      const btns = Array.from(document.querySelectorAll('aside nav button, aside .sa-nav-list button'));
      const b = btns[${idx}];
      return b ? b.innerText.trim().replace(/\\n/g, ' ') : null;
    })()`);

    console.log(`\n[${idx + 1}/${buttonCount}] Testing "${itemInfo}"`);

    // 1. First click
    await evaluate(`
      const btns = Array.from(document.querySelectorAll('aside nav button, aside .sa-nav-list button'));
      btns[${idx}]?.click();
    `);
    await wait(400);

    const pageAfter1 = await evaluate(`localStorage.getItem('castravision_active_page')`);
    console.log(`  -> Navigated to page: "${pageAfter1}"`);

    // 2. Rapid clicks (5 clicks in quick succession)
    console.log(`  -> Performing 5 rapid clicks on the same item...`);
    for (let c = 0; c < 5; c++) {
      await evaluate(`
        const btns = Array.from(document.querySelectorAll('aside nav button, aside .sa-nav-list button'));
        btns[${idx}]?.click();
      `);
      await wait(50);
    }
    await wait(500);

    const pageAfterRapid = await evaluate(`localStorage.getItem('castravision_active_page')`);
    console.log(`  -> Page after 5 rapid clicks: "${pageAfterRapid}"`);

    if (pageAfterRapid !== pageAfter1) {
      console.error(`  🚨 DEFECT: Page bounced from "${pageAfter1}" to "${pageAfterRapid}"!`);
      totalErrors++;
    } else {
      console.log(`  ✓ STABLE: Successfully remained on "${pageAfterRapid}"`);
    }

    // 3. Double-click simulation
    await evaluate(`
      const btns = Array.from(document.querySelectorAll('aside nav button, aside .sa-nav-list button'));
      btns[${idx}]?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    `);
    await wait(300);

    const pageAfterDbl = await evaluate(`localStorage.getItem('castravision_active_page')`);
    if (pageAfterDbl !== pageAfter1) {
      console.error(`  🚨 DEFECT: Double-click bounced to "${pageAfterDbl}"!`);
      totalErrors++;
    } else {
      console.log(`  ✓ STABLE: Double-click retained page "${pageAfterDbl}"`);
    }
  }
}

async function run() {
  const wsUrl = await getWsUrl();
  ws = new WebSocket(wsUrl);
  await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));

  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && callbacks.has(msg.id)) {
      const cb = callbacks.get(msg.id);
      callbacks.delete(msg.id);
      cb.resolve(msg.result);
    }
  });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.navigate', { url: BASE_URL });
  await wait(2000);

  for (const role of ['manager', 'leader', 'member', 'system_admin']) {
    await testRoleFull(role);
  }

  console.log(`\n======================================================`);
  console.log(`FINAL RESULT: ${totalErrors === 0 ? 'ALL PASS (0 ERRORS)' : 'FAILED (' + totalErrors + ' ERRORS)'}`);
  console.log(`======================================================`);

  chromeProc.kill();
  process.exit(totalErrors === 0 ? 0 : 1);
}

run().catch((e) => {
  console.error(e);
  chromeProc.kill();
  process.exit(1);
});
