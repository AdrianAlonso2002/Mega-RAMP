import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';

const directory = 'reports/ui-review/character-distance';
mkdirSync(directory, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'mega-character-distance-'));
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
  for (const [width, height] of [[1280, 720], [780, 360]]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 1000 });
    const { loaderId } = await call('Page.navigate', { url: 'http://127.0.0.1:5178/reports/qa/character-distance.html?quality=high' });
    if (!loaderId) throw new Error('Navigation failed');
    let ready = false;
    for (let i = 0; i < 900 && !ready; i++) { await delay(100); ready = (await call('Runtime.evaluate', { expression: 'Boolean(window.result) && document.readyState==="complete"' })).result?.value; }
    if (!ready) throw new Error('Scene failed to initialize');
    const response = await call('Runtime.evaluate', { expression: 'window.result', awaitPromise: true, returnByValue: true, timeout: 240000 });
    if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text);
    const report = response.result.value;
    console.log(JSON.stringify(report.shots.map(s => ({ label: s.label, screenPx: s.screenPx, texture: s.texture }))));
    for (const shot of report.shots) {
      const file = join(directory, `${width}-${shot.label}.png`);
      writeFileSync(file, Buffer.from(shot.png, 'base64'));
      const meta = await sharp(file).metadata();
      const cropSize = Math.min(meta.width, meta.height, Math.round(shot.screenPx * 4));
      const left = Math.round((meta.width - cropSize) / 2), top = Math.round((meta.height - cropSize) / 2);
      await sharp(file).extract({ left, top, width: cropSize, height: cropSize })
        .resize(384, 384, { kernel: 'nearest' }).png().toFile(join(directory, `${width}-${shot.label}-zoom.png`));
      await sharp(file).extract({ left, top, width: cropSize, height: cropSize })
        .resize(384, 384, { kernel: 'lanczos3' }).png().toFile(join(directory, `${width}-${shot.label}-smooth.png`));
      console.log('wrote', width, shot.label, 'crop', cropSize);
    }
  }
  if (errors.length) throw new Error(JSON.stringify(errors));
  await Promise.race([call('Browser.close').catch(() => {}), delay(600)]);
} finally {
  socket?.close(); chrome.kill();
  await delay(400);
  rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
}
