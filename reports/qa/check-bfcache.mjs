import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';

const directory = 'reports/ui-review/bfcache';
mkdirSync(directory, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'mega-bfcache-'));
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const base = 'http://127.0.0.1:5178/reports/qa/';
const chrome = spawn(process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--mute-audio', '--no-first-run', '--disable-extensions', '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'
], { windowsHide: true, stdio: 'ignore' });

async function brightness(png) {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let sum = 0;
  for (let i = 0; i < data.length; i += info.channels) sum += data[i] + data[i + 1] + data[i + 2];
  return +(sum / (data.length / info.channels) / 3).toFixed(2);
}

let socket;
try {
  let port;
  for (let i = 0; i < 100 && !port; i++) {
    try { port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').trim().split(/\s/)[0]; } catch { await delay(100); }
  }
  const pages = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  socket = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  const pending = new Map(), consoleErrors = [];
  let sequence = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') consoleErrors.push(message.params.args);
    if (message.method === 'Runtime.exceptionThrown') consoleErrors.push(message.params.exceptionDetails.text);
    if (message.id) { const request = pending.get(message.id); pending.delete(message.id); message.error ? request.reject(message.error) : request.resolve(message.result); }
  };
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression, awaitPromise = false) => {
    const response = await call('Runtime.evaluate', { expression, awaitPromise, returnByValue: true, timeout: 600000 });
    if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text);
    return response.result.value;
  };
  const waitFor = async (expression, label, attempts = 1200, step = 200) => {
    for (let i = 0; i < attempts; i++) {
      try { if ((await evaluate(expression)) === true) return; } catch { /* context swap while navigating */ }
      await delay(step);
    }
    throw new Error('Timeout: ' + label);
  };

  await call('Runtime.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  let loaderId = (await call('Page.navigate', { url: base + 'bfcache-runtime.html' })).loaderId;
  if (!loaderId) throw new Error('Navigation failed');
  await waitFor('Boolean(window.__ready) && document.readyState === "complete"', 'stage boot');
  await evaluate('window.__ready', true);
  await delay(1200);

  const before = await evaluate('window.__capture()');
  writeFileSync(join(directory, 'before.png'), Buffer.from(before.png, 'base64'));

  await call('Page.navigate', { url: base + 'bfcache-away.html' });
  await waitFor('document.readyState === "complete"', 'away page load');
  await delay(300);

  const back = await evaluate('(() => { history.back(); return true; })()');
  if (!back) throw new Error('history.back() failed');
  await waitFor('Boolean(window.__game) && window.__events.some(event => event.type === "pageshow")', 'return to game', 600, 150);
  await delay(2500);

  const after = await evaluate('window.__capture()');
  writeFileSync(join(directory, 'after.png'), Buffer.from(after.png, 'base64'));
  const restoredShot = await call('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(directory, 'restored-page.png'), Buffer.from(restoredShot.data, 'base64'));

  const report = {
    historyBack: {
      restoredFromCache: after.events.some(event => event.type === 'pageshow' && event.persisted),
      events: after.events,
      screen: after.screen,
      destroyed: after.destroyed,
      canvases: after.canvases,
      rendererConnected: after.rendererConnected,
      rendererSize: after.rendererSize,
      brightnessBefore: await brightness(Buffer.from(before.png, 'base64')),
      brightnessAfter: await brightness(Buffer.from(after.png, 'base64')),
    },
  };

  const synthetic = await evaluate('window.__synthetic()', true);
  writeFileSync(join(directory, 'synthetic.png'), Buffer.from(synthetic.png, 'base64'));
  report.synthetic = {
    pausedScreen: synthetic.pausedScreen,
    screen: synthetic.screen,
    destroyed: synthetic.destroyed,
    canvases: synthetic.canvases,
    rendererConnected: synthetic.rendererConnected,
    rendererSize: synthetic.rendererSize,
    events: synthetic.events,
    brightness: await brightness(Buffer.from(synthetic.png, 'base64')),
  };
  report.consoleErrors = consoleErrors;

  const recovery = await evaluate('window.__recovery()', true);
  await evaluate("document.querySelector('style').textContent = ''");
  await delay(250);
  const recoveryShot = await call('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(directory, 'recovery-page.png'), Buffer.from(recoveryShot.data, 'base64'));
  report.recovery = recovery;

  console.log(JSON.stringify(report, null, 2));
  writeFileSync(join(directory, 'report.json'), JSON.stringify(report, null, 2));

  const failures = [];
  if (after.destroyed) failures.push('game was destroyed after coming back');
  if (!after.rendererConnected) failures.push('renderer canvas is not in the DOM after coming back');
  if (after.canvases !== before.canvases) failures.push('canvas count changed: ' + before.canvases + ' -> ' + after.canvases);
  if (after.rendererSize[0] !== before.rendererSize[0] || after.rendererSize[1] !== before.rendererSize[1]) failures.push('renderer canvas resized: ' + before.rendererSize + ' -> ' + after.rendererSize);
  if (after.rendererSize[0] < 100 || after.rendererSize[1] < 100) failures.push('renderer canvas lost its size: ' + after.rendererSize);
  if (report.historyBack.brightnessAfter < 8) failures.push('canvas is black after coming back: ' + report.historyBack.brightnessAfter);
  if (report.historyBack.restoredFromCache && after.screen !== 'pause') failures.push('restored tab did not stay paused: ' + after.screen);
  if (synthetic.pausedScreen !== 'pause') failures.push('pagehide did not pause gameplay: ' + synthetic.pausedScreen);
  if (synthetic.screen !== 'pause') failures.push('pageshow did not keep the pause screen: ' + synthetic.screen);
  if (!synthetic.rendererConnected) failures.push('renderer canvas is not in the DOM after synthetic restore');
  if (synthetic.rendererSize[0] < 100 || synthetic.rendererSize[1] < 100) failures.push('renderer canvas lost its size after synthetic restore: ' + synthetic.rendererSize);
  if (synthetic.brightness < 8) failures.push('canvas is black after synthetic restore: ' + synthetic.brightness);
  if (!recovery.lost) failures.push('context loss simulation did not report a lost context');
  if (!recovery.text?.includes('Recuperando')) failures.push('recovery notice missing: ' + recovery.text);
  if (recovery.button?.className !== 'btn btn-main') failures.push('recovery action is not game-styled: ' + recovery.button?.className);
  if (recovery.button?.text !== 'Recargar') failures.push('recovery action label changed: ' + recovery.button?.text);
  if (consoleErrors.length) failures.push('console errors: ' + JSON.stringify(consoleErrors));
  if (failures.length) throw new Error(failures.join('\n'));

  await Promise.race([call('Browser.close').catch(() => {}), delay(600)]);
} finally {
  socket?.close(); chrome.kill();
  await delay(400);
  rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
}
