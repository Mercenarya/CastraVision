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
  'about:blank',
]);

async function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
async function getWsUrl() {
  for (let i = 0; i < 20; i++) {
    try {
      const data = await new Promise((res, rej) => {
        http.get('http://127.0.0.1:' + PORT + '/json', r => {
          let b = ''; r.on('data', c => b += c); r.on('end', () => res(b));
        }).on('error', rej);
      });
      const json = JSON.parse(data);
      if (json[0]?.webSocketDebuggerUrl) return json[0].webSocketDebuggerUrl;
    } catch {}
    await wait(300);
  }
}

async function test() {
  const wsUrl = await getWsUrl();
  const ws = new WebSocket(wsUrl);
  await new Promise(r => ws.addEventListener('open', r, { once: true }));
  let id = 1;
  const cbs = new Map();
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.id && cbs.has(m.id)) { const cb = cbs.get(m.id); cbs.delete(m.id); cb(m.result); }
  });
  function send(method, params = {}) {
    return new Promise(r => { const msgId = id++; cbs.set(msgId, r); ws.send(JSON.stringify({ id: msgId, method, params })); });
  }
  async function evaluate(expression) {
    const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    return res.result?.value;
  }
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.navigate', { url: BASE_URL });
  await wait(1000);

  for (const role of ['manager', 'leader', 'member', 'system_admin']) {
    console.log(`\n================= TESTING ROLE: ${role.toUpperCase()} =================`);
    await evaluate(`
      localStorage.setItem('castravision_demo_role', '${role}');
      localStorage.setItem('castravision_active_page', 'overview');
      location.reload();
    `);
    await wait(1500);

    const buttons = await evaluate(`
      Array.from(document.querySelectorAll('aside button')).map((b, idx) => ({
        idx,
        text: b.innerText.trim().replace(/\\n/g, ' ')
      }))
    `);
    console.log('Sidebar buttons found:', buttons);

    for (const b of buttons) {
      // Click button
      await evaluate(`document.querySelectorAll('aside button')[${b.idx}].click()`);
      await wait(150);
      const page1 = await evaluate(`localStorage.getItem('castravision_active_page')`);

      // Click 3 more times rapidly
      for (let i = 0; i < 3; i++) {
        await evaluate(`document.querySelectorAll('aside button')[${b.idx}].click()`);
        await wait(30);
      }
      await wait(300);
      const pageAfter = await evaluate(`localStorage.getItem('castravision_active_page')`);
      const bodySnippet = await evaluate(`document.body.innerText.slice(0, 100).replace(/\\n/g, ' ')`);

      const anomaly = pageAfter === 'overview' && b.idx !== 0;
      console.log(` [${b.text}] -> target page: "${page1}" | after 3 rapid clicks: "${pageAfter}" ${anomaly ? '⚠️ JUMPED TO OVERVIEW!' : '✓'}`);
    }
  }

  chromeProc.kill();
  process.exit(0);
}

test().catch(e => { console.error(e); chromeProc.kill(); process.exit(1); });
