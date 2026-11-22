import http from 'http';
import { spawn } from 'child_process';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9241;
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

let failures = 0;

async function testRole(roleName) {
  console.log(`\n================ Testing Role: ${roleName} ================`);
  const initialPage = roleName === 'system_admin' ? 'sa-dashboard' : 'overview';
  await evaluate(`
    localStorage.setItem('castravision_demo_role', '${roleName}');
    localStorage.setItem('castravision_active_page', '${initialPage}');
    location.reload();
  `);
  await wait(1800);

  // Get all buttons in the sidebar
  const buttonsInfo = await evaluate(`
    Array.from(document.querySelectorAll('aside nav button, aside .sa-nav-list button')).map((b, idx) => ({
      idx,
      text: b.innerText.trim().replace(/\\n/g, ' '),
      ariaCurrent: b.getAttribute('aria-current')
    }))
  `);

  console.log(`Found ${buttonsInfo.length} sidebar buttons:`);
  for (const b of buttonsInfo) {
    console.log(`  [${b.idx}] "${b.text}" (current: ${b.ariaCurrent})`);
  }

  // Now, test clicking each button once, then 5 times rapidly
  for (let idx = 0; idx < buttonsInfo.length; idx++) {
    const btnText = buttonsInfo[idx].text;
    console.log(`\n--- Testing button [${idx}]: "${btnText}" ---`);

    // 1 click
    await evaluate(`
      const btns = Array.from(document.querySelectorAll('aside nav button, aside .sa-nav-list button'));
      if (btns[${idx}]) btns[${idx}].click();
    `);
    await wait(400);

    let pageAfter1 = await evaluate(`localStorage.getItem('castravision_active_page')`);
    console.log(`  After 1 click -> active page: "${pageAfter1}"`);

    // Now click this same button 5 times rapidly
    console.log(`  Clicking [${idx}] 5 times rapidly...`);
    for (let c = 0; c < 5; c++) {
      await evaluate(`
        const btns = Array.from(document.querySelectorAll('aside nav button, aside .sa-nav-list button'));
        if (btns[${idx}]) btns[${idx}].click();
      `);
      await wait(50);
    }
    await wait(600);

    let pageAfterRapid = await evaluate(`localStorage.getItem('castravision_active_page')`);
    console.log(`  After 5 rapid clicks -> active page: "${pageAfterRapid}"`);

    if (pageAfterRapid !== pageAfter1) {
      console.error(`  🚨 BOUNCE/JUMP DETECTED! Changed from "${pageAfter1}" to "${pageAfterRapid}"!`);
      failures++;
    } else {
      console.log(`  ✓ STABLE: Remains on "${pageAfterRapid}"`);
    }

    // Also check double click
    await evaluate(`
      const btns = Array.from(document.querySelectorAll('aside nav button, aside .sa-nav-list button'));
      if (btns[${idx}]) {
        btns[${idx}].dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      }
    `);
    await wait(400);
    let pageAfterDbl = await evaluate(`localStorage.getItem('castravision_active_page')`);
    if (pageAfterDbl !== pageAfter1) {
      console.error(`  🚨 DOUBLE CLICK BOUNCE DETECTED! Changed to "${pageAfterDbl}"!`);
      failures++;
    } else {
      console.log(`  ✓ DOUBLE-CLICK STABLE: Remains on "${pageAfterDbl}"`);
    }
  }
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
  await wait(2000);

  for (const role of ['manager', 'leader', 'member', 'system_admin']) {
    await testRole(role);
  }

  console.log('\n================ SUMMARY ================');
  if (failures === 0) {
    console.log('🎉 ALL TESTS PASSED! 0 bounces or unexpected overview jumps detected across all roles.');
  } else {
    console.error(`❌ Total failures: ${failures}`);
  }

  chromeProc.kill();
  process.exit(failures === 0 ? 0 : 1);
}

run().catch((e) => {
  console.error(e);
  chromeProc.kill();
  process.exit(1);
});
