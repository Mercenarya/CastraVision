import http from 'http';
import { spawn } from 'child_process';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9244;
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

  console.log('\n--- Setting demo role leader ---');
  await evaluate(`
    localStorage.setItem('castravision_demo_role', 'leader');
    localStorage.setItem('castravision_active_page', 'overview');
    location.reload();
  `);
  await wait(2000);

  const btns = await evaluate(`
    Array.from(document.querySelectorAll('aside nav button')).map((b, i) => ({
      i,
      text: b.innerText.trim().replace(/\\n/g, ' '),
      ariaCurrent: b.getAttribute('aria-current')
    }))
  `);
  console.log('Leader buttons found:', btns);

  console.log('\n--- Clicking button [1] (Approvals) ---');
  await evaluate(`
    const b = Array.from(document.querySelectorAll('aside nav button'))[1];
    console.log('[DEBUG] Button 1 text:', b.innerText);
    b.click();
  `);
  await wait(800);

  const state1 = await evaluate(`({
    activePageLS: localStorage.getItem('castravision_active_page'),
    h1: document.querySelector('h1')?.innerText,
    activeButton: document.querySelector('aside nav button[aria-current="page"]')?.innerText?.trim()?.replace(/\\n/g, ' ')
  })`);
  console.log('State after clicking Approvals:', state1);

  console.log('\n--- Clicking button [1] 5 times rapidly ---');
  for (let i = 0; i < 5; i++) {
    await evaluate(`Array.from(document.querySelectorAll('aside nav button'))[1].click()`);
  }
  await wait(800);

  const stateRapid = await evaluate(`({
    activePageLS: localStorage.getItem('castravision_active_page'),
    h1: document.querySelector('h1')?.innerText,
    activeButton: document.querySelector('aside nav button[aria-current="page"]')?.innerText?.trim()?.replace(/\\n/g, ' ')
  })`);
  console.log('State after 5 rapid clicks:', stateRapid);

  console.log('\n--- Checking buttons before clicking button [3] ---');
  const btnsBefore3 = await evaluate(`
    Array.from(document.querySelectorAll('aside nav button')).map((b, i) => ({
      i,
      text: b.innerText.trim().replace(/\\n/g, ' '),
      ariaCurrent: b.getAttribute('aria-current')
    }))
  `);
  console.log('Buttons before clicking [3]:', btnsBefore3);

  console.log('\n--- Clicking button [3] (Campaigns) ---');
  const click3Res = await evaluate(`(() => {
    const btns = Array.from(document.querySelectorAll('aside nav button'));
    console.log('[DEBUG in evaluate] count of buttons:', btns.length);
    const b = btns[3];
    if (!b) return 'Button 3 is undefined! Count: ' + btns.length;
    console.log('[DEBUG in evaluate] Button 3 is:', b.innerText.trim().replace(/\\n/g, ' '));
    b.click();
    return 'Clicked successfully: ' + b.innerText.trim().replace(/\\n/g, ' ');
  })()`);
  console.log('Click 3 result:', click3Res);
  await wait(800);

  const state3 = await evaluate(`({
    activePageLS: localStorage.getItem('castravision_active_page'),
    h1: document.querySelector('h1')?.innerText,
    activeButton: document.querySelector('aside nav button[aria-current="page"]')?.innerText?.trim()?.replace(/\\n/g, ' ')
  })`);
  console.log('State after clicking Campaigns:', state3);

  chromeProc.kill();
  process.exit(0);
}

run().catch((e) => {
  console.error(e);
  chromeProc.kill();
  process.exit(1);
});
