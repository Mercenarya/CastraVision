import http from 'http';
import { spawn } from 'child_process';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9242;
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

async function run() {
  const wsUrl = await getWsUrl();
  ws = new WebSocket(wsUrl);
  await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));

  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    if (msg.method === 'Runtime.consoleAPICalled') {
      const text = msg.params.args.map((a) => a.value || JSON.stringify(a)).join(' ');
      console.log(`[BROWSER] ${text}`);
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

  console.log('\n--- Setting demo role manager ---');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'manager');
    localStorage.setItem('castravision_active_page', 'overview');
    location.reload();
  `);
  await wait(2000);

  console.log('\n--- Checking initial state ---');
  const init = await evaluate(`({
    role: localStorage.getItem('castravision_demo_role'),
    page: localStorage.getItem('castravision_active_page'),
    h1: document.querySelector('h1')?.innerText,
    buttonsCount: document.querySelectorAll('aside nav button').length
  })`);
  console.log('Init state:', init);

  console.log('\n--- Clicking button [1] (Workspace Members) ---');
  const clickRes = await evaluate(`(() => {
    const btns = Array.from(document.querySelectorAll('aside nav button'));
    const b = btns[1];
    if (!b) return 'Button 1 not found';
    b.click();
    return 'Clicked ' + b.innerText;
  })()`);
  console.log('Click result:', clickRes);

  await wait(1000);

  const afterClick = await evaluate(`({
    page: localStorage.getItem('castravision_active_page'),
    h1: document.querySelector('h1')?.innerText,
    activeButton: document.querySelector('aside nav button[aria-current="page"]')?.innerText
  })`);
  console.log('After click state:', afterClick);

  console.log('\n--- Now clicking button [1] 5 times rapidly ---');
  for (let i = 0; i < 5; i++) {
    await evaluate(`document.querySelectorAll('aside nav button')[1]?.click()`);
  }
  await wait(1000);

  const afterRapid = await evaluate(`({
    page: localStorage.getItem('castravision_active_page'),
    h1: document.querySelector('h1')?.innerText,
    activeButton: document.querySelector('aside nav button[aria-current="page"]')?.innerText
  })`);
  console.log('After 5 rapid clicks state:', afterRapid);

  console.log('\n--- Now clicking button [2] (Role Management) ---');
  await evaluate(`document.querySelectorAll('aside nav button')[2]?.click()`);
  await wait(1000);

  const afterRoleClick = await evaluate(`({
    page: localStorage.getItem('castravision_active_page'),
    h1: document.querySelector('h1')?.innerText,
    activeButton: document.querySelector('aside nav button[aria-current="page"]')?.innerText
  })`);
  console.log('After Role Management click state:', afterRoleClick);

  chromeProc.kill();
  process.exit(0);
}

run().catch((e) => {
  console.error(e);
  chromeProc.kill();
  process.exit(1);
});
