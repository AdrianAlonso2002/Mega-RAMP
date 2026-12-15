import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const directory = 'reports/ui-review/minigame-previews';
mkdirSync(directory, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'mega-minigame-previews-'));
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const chrome = spawn(process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--mute-audio', '--no-first-run', '--disable-extensions', '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'
], { windowsHide: true, stdio: 'ignore' });
let socket;
try {
  let port;
  for (let i = 0; i < 100 && !port; i++) {
    try { port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').trim().split(/\s/)[0]; } catch { await delay(100); }
  }
  const pages = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  socket = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  const pending = new Map(), errors = [];
  let sequence = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    if (message.id) { const request = pending.get(message.id); pending.delete(message.id); message.error ? request.reject(message.error) : request.resolve(message.result); }
  };
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params }));
  });
  await call('Runtime.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1320, deviceScaleFactor: 1, mobile: false });
  const { loaderId } = await call('Page.navigate', { url: 'http://127.0.0.1:5178/reports/qa/minigame-previews.html' });
  if (!loaderId) throw new Error('Navigation failed');
  let ready = false;
  for (let i = 0; i < 900 && !ready; i++) { await delay(200); ready = (await call('Runtime.evaluate', { expression: 'Boolean(window.result) && document.readyState === "complete"' })).result?.value; }
  if (!ready) throw new Error('Preview art failed to initialize');
  const response = await call('Runtime.evaluate', { expression: 'window.result', awaitPromise: true, returnByValue: true, timeout: 120000 });
  if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text);
  const report = response.result.value;
  for (const [id, png] of Object.entries(report.images)) writeFileSync(join(directory, `${id}.png`), Buffer.from(png, 'base64'));
  const shot = await call('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(directory, 'montage.png'), Buffer.from(shot.data, 'base64'));
  console.log(JSON.stringify({ files: Object.keys(report.images), errors }));
  if (errors.length) throw new Error(JSON.stringify(errors));
  await Promise.race([call('Browser.close').catch(() => {}), delay(600)]);
} finally {
  socket?.close(); chrome.kill();
  await delay(400);
  rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
}
