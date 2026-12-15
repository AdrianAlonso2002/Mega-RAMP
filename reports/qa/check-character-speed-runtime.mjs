import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const directory = 'reports/ui-review/character-distance';
mkdirSync(directory, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'mega-character-speed-'));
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
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') errors.push(message.params.args);
    if (message.id) { const request = pending.get(message.id); pending.delete(message.id); message.error ? request.reject(message.error) : request.resolve(message.result); }
  };
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params }));
  });
  await call('Runtime.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  const { loaderId } = await call('Page.navigate', { url: 'http://127.0.0.1:5178/reports/qa/character-speed-runtime.html' });
  if (!loaderId) throw new Error('Navigation failed');
  let ready = false;
  for (let i = 0; i < 900 && !ready; i++) { await delay(200); ready = (await call('Runtime.evaluate', { expression: 'Boolean(window.result) && document.readyState==="complete"' })).result?.value; }
  if (!ready) throw new Error('Scene failed to initialize');
  const response = await call('Runtime.evaluate', { expression: 'window.result', awaitPromise: true, returnByValue: true, timeout: 600000 });
  if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text);
  const report = response.result.value;
  writeFileSync(join(directory, '1280-speed-runtime.png'), Buffer.from(report.png, 'base64'));
  console.log(JSON.stringify({ buffer: report.buffer, errors: report.errors, log: report.log }));
  if (errors.length) throw new Error(JSON.stringify(errors));
  await Promise.race([call('Browser.close').catch(() => {}), delay(600)]);
} finally {
  socket?.close(); chrome.kill();
  await delay(400);
  rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
}
