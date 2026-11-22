import http from 'http';
import { spawn } from 'child_process';

const PORT = 9225;
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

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

async function run() {
  await wait(1000);
  const data = await new Promise((resolve, reject) => {
    http.get(`http://127.0.0.1:${PORT}/json`, (res) => {
      let b = '';
      res.on('data', (c) => (b += c));
      res.on('end', () => resolve(b));
    }).on('error', reject);
  });
  const json = JSON.parse(data);
  const wsUrl = json[0].webSocketDebuggerUrl;
  const ws = new WebSocket(wsUrl);

  await new Promise((r) => ws.addEventListener('open', r, { once: true }));

  let id = 1;
  const callbacks = new Map();
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && callbacks.has(msg.id)) {
      const { resolve, reject } = callbacks.get(msg.id);
      callbacks.delete(msg.id);
      if (msg.error) reject(msg.error);
      else resolve(msg.result);
    }
  });

  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const msgId = id++;
      callbacks.set(msgId, { resolve, reject });
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  }

  await send('Page.enable');
  await send('Runtime.enable');

  await send('Page.navigate', { url: 'http://localhost:5173' });
  await wait(1500);

  await send('Runtime.evaluate', {
    expression: `
      localStorage.setItem('castravision_demo_role', 'system_admin');
      localStorage.setItem('castravision_active_page', 'sa-company-mgmt');
      localStorage.setItem('castravision_language', 'en');
      window.location.reload();
    `,
  });
  await wait(2500);

  const html = await send('Runtime.evaluate', {
    expression: 'document.body.innerText',
    returnByValue: true,
  });
  console.log('PAGE TEXT ON LOAD:\n', html.result.value);

  ws.close();
  chromeProc.kill();
}

run().catch(console.error);
