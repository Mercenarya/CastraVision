import http from 'http';
import { spawn } from 'child_process';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9245;
const BASE_URL = 'http://localhost:5173';

const chromeProc = spawn(CHROME_PATH, [
  `--remote-debugging-port=${PORT}`,
  '--headless=new',
  '--disable-gpu',
  '--no-sandbox',
  '--window-size=1280,900',
  '--user-data-dir=D:\\essclip\\CAPSTONE2APP\\CastraVision\\scratch\\chrome-test-profile',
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

let totalAnomalies = 0;

async function verifyRole(roleName) {
  console.log(`\n======================================================`);
  console.log(`VERIFYING SIDEBAR FOR ROLE: ${roleName.toUpperCase()}`);
  console.log(`======================================================`);

  const initialPage = roleName === 'system_admin' ? 'sa-dashboard' : 'overview';
  await evaluate(`
    localStorage.setItem('castravision_demo_role', '${roleName}');
    localStorage.setItem('castravision_active_page', '${initialPage}');
    location.reload();
  `);
  await wait(2000);

  // Get all buttons on sidebar
  const buttons = await evaluate(`
    Array.from(document.querySelectorAll('aside nav button, aside .sa-nav-list button')).map((b, i) => ({
      i,
      text: b.innerText.trim().replace(/\\n/g, ' ')
    }))
  `);

  console.log(`Discovered ${buttons.length} navigation buttons in sidebar:`);
  for (const b of buttons) {
    console.log(`  [${b.i}] "${b.text}"`);
  }

  for (const b of buttons) {
    console.log(`\n▶ Testing item [${b.i}]: "${b.text}"`);

    // Click once
    await evaluate(`
      const btn = Array.from(document.querySelectorAll('aside nav button, aside .sa-nav-list button'))[${b.i}];
      btn?.click();
    `);
    await wait(600);

    const pageAfterClick = await evaluate(`localStorage.getItem('castravision_active_page')`);
    console.log(`  Target page reached: "${pageAfterClick}"`);

    // Now click 5 times rapidly
    console.log(`  -> Performing 5 rapid clicks on "${b.text}"...`);
    for (let c = 0; c < 5; c++) {
      await evaluate(`
        const btn = Array.from(document.querySelectorAll('aside nav button, aside .sa-nav-list button'))[${b.i}];
        btn?.click();
      `);
      await wait(40);
    }
    await wait(600);

    const pageAfterRapid = await evaluate(`localStorage.getItem('castravision_active_page')`);
    console.log(`  -> Page after 5 rapid clicks: "${pageAfterRapid}"`);

    if (pageAfterRapid !== pageAfterClick) {
      console.error(`  🚨 ANOMALY: Page bounced from "${pageAfterClick}" to "${pageAfterRapid}"!`);
      totalAnomalies++;
    } else {
      console.log(`  ✓ STABLE: Correctly retained on "${pageAfterRapid}" without unexpected jump!`);
    }

    // Double-click test
    await evaluate(`
      const btn = Array.from(document.querySelectorAll('aside nav button, aside .sa-nav-list button'))[${b.i}];
      btn?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    `);
    await wait(300);

    const pageAfterDbl = await evaluate(`localStorage.getItem('castravision_active_page')`);
    if (pageAfterDbl !== pageAfterClick) {
      console.error(`  🚨 ANOMALY: Double-click bounced to "${pageAfterDbl}"!`);
      totalAnomalies++;
    } else {
      console.log(`  ✓ DOUBLE-CLICK STABLE: Retained "${pageAfterDbl}"`);
    }
  }
}

async function run() {
  const wsUrl = await getWsUrl();
  ws = new WebSocket(wsUrl);
  await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.navigate', { url: BASE_URL });
  await wait(2000);

  for (const role of ['manager', 'leader', 'member', 'system_admin']) {
    await verifyRole(role);
  }

  console.log(`\n======================================================`);
  console.log(`FINAL REPORT: ${totalAnomalies === 0 ? 'ALL ROLES PASSED (0 ANOMALIES)' : 'FAILED WITH ' + totalAnomalies + ' ANOMALIES'}`);
  console.log(`======================================================`);

  chromeProc.kill();
  process.exit(totalAnomalies === 0 ? 0 : 1);
}

run().catch((e) => {
  console.error(e);
  chromeProc.kill();
  process.exit(1);
});
