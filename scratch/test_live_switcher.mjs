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

  // Set Manager in EN
  await send('Runtime.evaluate', {
    expression: `
      localStorage.setItem('castravision_demo_role', 'manager');
      localStorage.setItem('castravision_active_page', 'overview');
      localStorage.setItem('castravision_language', 'en');
      window.location.reload();
    `,
  });
  await wait(2500);

  // Click Avatar button
  const avatarResult = await send('Runtime.evaluate', {
    expression: `
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.getAttribute('aria-haspopup') === 'true' && b.textContent.includes('GD'));
      if (btn) {
        btn.click();
        'CLICKED_AVATAR';
      } else {
        'NO_AVATAR';
      }
    `,
    returnByValue: true,
  });
  console.log('Avatar click:', avatarResult.result.value);
  await wait(600);

  // Click Language item
  const langClick = await send('Runtime.evaluate', {
    expression: `
      const langBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Language') || b.textContent.includes('Ngôn ngữ'));
      if (langBtn) {
        langBtn.click();
        'CLICKED_LANG_MENU';
      } else {
        'NO_LANG_MENU';
      }
    `,
    returnByValue: true,
  });
  console.log('Lang menu click:', langClick.result.value);
  await wait(600);

  // Click Tiếng Việt
  const viClick = await send('Runtime.evaluate', {
    expression: `
      const viBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Tiếng Việt');
      if (viBtn) {
        viBtn.click();
        'CLICKED_TIENG_VIET';
      } else {
        'NO_TIENG_VIET';
      }
    `,
    returnByValue: true,
  });
  console.log('Tieng Viet click:', viClick.result.value);
  await wait(800);

  const lang = await send('Runtime.evaluate', {
    expression: `localStorage.getItem('castravision_language')`,
    returnByValue: true,
  });
  console.log('Language in localStorage after live switch:', lang.result.value);

  // Check if live page text changed to Vietnamese without reload
  const pageText = await send('Runtime.evaluate', {
    expression: `document.body.innerText.includes('Tổng quan chiến dịch đa kênh') || document.body.innerText.includes('Bảng điều khiển')`,
    returnByValue: true,
  });
  console.log('Page updated to Vietnamese immediately:', pageText.result.value);

  ws.close();
  chromeProc.kill();
}

run().catch(console.error);
