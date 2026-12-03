import http from 'http';
import { spawn } from 'child_process';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9240;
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
      console.log(`[BROWSER CONSOLE] [${msg.params.type}] ${text}`);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      console.error(`[BROWSER ERROR]`, msg.params.exceptionDetails);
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

  console.log('\n--- Setting demo role to manager ---');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'manager');
    localStorage.setItem('castravision_active_page', 'overview');
    location.reload();
  `);
  await wait(2000);

  const stateInfo = await evaluate(`({
    activePage: localStorage.getItem('castravision_active_page'),
    demoRole: localStorage.getItem('castravision_demo_role'),
    bodyHtmlSnippet: document.body.innerText.slice(0, 300)
  })`);
  console.log('Current state info:', stateInfo);

  // Hook into setPage or localStorage.setItem to observe calls
  await evaluate(`
    window.__pageChanges = [];
    const origSetItem = localStorage.setItem.bind(localStorage);
    localStorage.setItem = function(key, val) {
      if (key === 'castravision_active_page') {
        window.__pageChanges.push({ val, stack: new Error().stack });
        console.log('[SPY localStorage] set castravision_active_page ->', val);
      }
      return origSetItem(key, val);
    };
  `);

  console.log('\n--- Finding buttons ---');
  const buttons = await evaluate(`
    Array.from(document.querySelectorAll('aside nav button')).map((b, i) => ({
      i,
      text: b.innerText.trim().replace(/\\n/g, ' ')
    }))
  `);
  console.log('Buttons:', buttons);

  console.log('\n--- Clicking button [1] (Workspace Members) ---');
  await evaluate(`
    const b = Array.from(document.querySelectorAll('aside nav button'))[1];
    console.log('[DEBUG] Clicking button:', b?.innerText);
    b?.click();
  `);
  await wait(800);

  const history = await evaluate(`window.__pageChanges`);
  console.log('localStorage.setItem history for castravision_active_page:', history);

  const currentPage = await evaluate(`localStorage.getItem('castravision_active_page')`);
  console.log('Final page after 1 click:', currentPage);

  console.log('\n--- Now clicking button [1] 3 times rapidly ---');
  await evaluate(`
    const b = Array.from(document.querySelectorAll('aside nav button'))[1];
    b?.click();
    b?.click();
    b?.click();
  `);
  await wait(800);

  const history2 = await evaluate(`window.__pageChanges`);
  console.log('History after 3 rapid clicks:', history2);

  chromeProc.kill();
  process.exit(0);
}

run().catch((e) => {
  console.error(e);
  chromeProc.kill();
  process.exit(1);
});
