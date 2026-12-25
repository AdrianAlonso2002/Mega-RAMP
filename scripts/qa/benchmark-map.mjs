import {spawn} from 'node:child_process';
import {mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve, sep} from 'node:path';

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const arg = (name, fallback) => {
  const prefix = `--${name}=`;
  return process.argv.find(value => value.startsWith(prefix))?.slice(prefix.length) ?? fallback;
};
const label = arg('label', 'run');
const outPath = resolve(arg('out', `reports/qa/map-benchmark-${label}.json`));
const gpuModes = arg('gpus', 'high,low').split(',').filter(Boolean);
const qualities = arg('qualities', 'low,medium,high').split(',').filter(Boolean);
const scenarios = arg('scenarios', 'mobile,desktop').split(',').filter(Boolean);
const reps = Number(arg('reps', '2'));
const durationMs = Number(arg('duration', '4000'));
const stateMode = arg('state', 'unlocked');
const captureScreenshots = arg('screenshots', '1') !== '0';
const screenshotDir = resolve(arg('screenshot-dir', 'reports/qa'));
const baseUrl = arg('url', 'http://127.0.0.1:5178/reports/qa/map-benchmark.html');
const chromePath = arg('chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe');

const configs = [];
for (const gpu of gpuModes) {
  for (const quality of qualities) {
    if (scenarios.includes('mobile')) configs.push({id: `mobile-${quality}`, gpu, quality, width: 844, height: 390, dpr: 2, touch: true, mode: 'touch'});
    if (scenarios.includes('desktop')) configs.push({id: `desktop-${quality}`, gpu, quality, width: 1366, height: 768, dpr: 1, touch: false, mode: 'wheel'});
  }
}

async function runSession(config) {
  const profile = mkdtempSync(join(tmpdir(), 'mega-ramp-map-bench-'));
  const gpuFlag = config.gpu === 'high' ? '--force_high_performance_gpu' : '--force_low_power_gpu';
  const chrome = spawn(chromePath, [
    '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
    gpuFlag, '--ignore-gpu-blocklist', '--enable-gpu', '--remote-debugging-port=0',
    `--user-data-dir=${profile}`, 'about:blank',
  ], {windowsHide: true, stdio: 'ignore'});
  let ws;
  const sessionErrors = [];
  try {
    let port;
    for (let i = 0; i < 150; i++) {
      try { port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; break; } catch { await delay(100); }
    }
    if (!port) throw new Error('Chrome startup failed');
    const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    ws = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolveOpen, rejectOpen) => { ws.onopen = resolveOpen; ws.onerror = rejectOpen; });
    let sequence = 0;
    const pending = new Map();
    let layers = [];
    ws.onmessage = event => {
      const message = JSON.parse(event.data);
      if (message.method === 'LayerTree.layerTreeDidChange' && message.params.layers) layers = message.params.layers;
      if (message.method === 'Runtime.exceptionThrown') sessionErrors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
      if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') sessionErrors.push(message.params.entry.text);
      if (message.id) {
        const waiter = pending.get(message.id);
        pending.delete(message.id);
        if (waiter) message.error ? waiter.reject(message.error) : waiter.resolve(message.result);
      }
    };
    const call = (method, params = {}) => new Promise((resolveCall, rejectCall) => {
      const id = ++sequence;
      pending.set(id, {resolve: resolveCall, reject: rejectCall});
      ws.send(JSON.stringify({id, method, params}));
    });
    const evaluate = async expression => {
      const result = await call('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true});
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
      return result.result.value;
    };
    const perfMetrics = async () => Object.fromEntries((await call('Performance.getMetrics')).metrics.map(metric => [metric.name, metric.value]));

    await call('Page.enable');
    await call('Runtime.enable');
    await call('Log.enable');
    await call('Performance.enable');
    await call('Emulation.setDeviceMetricsOverride', {width: config.width, height: config.height, deviceScaleFactor: config.dpr, mobile: config.touch});
    if (config.touch) await call('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5});
    await call('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-motion', value: 'no-preference'}]});
    await call('Page.navigate', {url: `${baseUrl}?quality=${config.quality}&state=${stateMode}`});

    let info;
    for (let i = 0; i < 400; i++) {
      await delay(100);
      try {
        const result = await evaluate('window.mapBench?.ready ? window.mapBench.info : null');
        if (result) { info = result; break; }
      } catch {}
    }
    if (!info) throw new Error('Benchmark page did not become ready');
    if ((info.errors ?? []).length) throw new Error(`Benchmark page errors: ${info.errors.join(' | ')}`);

    // Warm up video decoding, compositor layers and style caches without recording.
    await delay(800);
    await call('Runtime.evaluate', {expression: 'new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))', awaitPromise: true});
    const baselineMarkers = await evaluate('mapBench.markers()');

    const runs = [];
    for (let rep = 0; rep < reps; rep++) {
      const before = await perfMetrics();
      const run = await evaluate(`mapBench.run({mode:${JSON.stringify(config.mode)},durationMs:${durationMs}})`);
      const after = await perfMetrics();
      const delta = {};
      for (const key of ['TaskDuration', 'ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration', 'LayoutCount', 'RecalcStyleCount', 'TaskOtherDuration']) {
        delta[key] = Number(((after[key] ?? 0) - (before[key] ?? 0)).toFixed(6));
      }
      run.mainThread = delta;
      run.heapUsed = after.JSHeapUsedSize ?? null;
      run.nodes = after.Nodes ?? null;
      run.markers = await evaluate('mapBench.markers()');
      runs.push(run);
      await delay(450);
    }

    // Compositor layers at the overview pose, after all runs have settled.
    await evaluate('mapBench.resetOverview()');
    await delay(400);
    await call('LayerTree.enable');
    await delay(350);
    await evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))');
    await delay(250);
    const layerSummary = layers.map(layer => ({
      id: layer.layerId, backendNodeId: layer.backendNodeId ?? null,
      bounds: layer.drawsContent ? [layer.width, layer.height] : [layer.width, layer.height],
      drawsContent: !!layer.drawsContent, paintCount: layer.paintCount ?? null,
      offset: [layer.offsetX ?? 0, layer.offsetY ?? 0],
    }));
    await call('LayerTree.disable');

    const markersAfter = await evaluate('mapBench.markers()');
    const memory = await call('Runtime.getHeapUsage').catch(() => null);
    let screenshot = null;
    if (captureScreenshots) {
      const image = await call('Page.captureScreenshot', {format: 'png', captureBeyondViewport: false});
      mkdirSync(screenshotDir, {recursive: true});
      const version = JSON.parse(readFileSync('package.json', 'utf8')).version;
      screenshot = join(screenshotDir, `${version}-map-${label}-${config.id}.png`);
      writeFileSync(screenshot, Buffer.from(image.data, 'base64'));
    }

    const aggregate = (field, reducer) => runs.length ? reducer(runs.map(run => run[field])) : 0;
    return {
      id: config.id, gpuMode: config.gpu, gpu: info.renderer, quality: config.quality,
      viewport: [config.width, config.height], dpr: config.dpr, touch: config.touch, mode: config.mode,
      stateMode, animated: info.animated, minZoom: info.minZoom,
      markersBefore: baselineMarkers, markersAfter,
      summary: {
        fps: Number(aggregate('fps', values => values.reduce((a, b) => a + b, 0) / values.length).toFixed(2)),
        meanMs: Number(aggregate('meanMs', values => values.reduce((a, b) => a + b, 0) / values.length).toFixed(2)),
        p95Ms: Number(aggregate('p95Ms', values => values.reduce((a, b) => a + b, 0) / values.length).toFixed(2)),
        p99Ms: Number(aggregate('p99Ms', values => values.reduce((a, b) => a + b, 0) / values.length).toFixed(2)),
        jank33: Number(aggregate('jank33', values => values.reduce((a, b) => a + b, 0) / values.length).toFixed(2)),
        jank50: Number(aggregate('jank50', values => values.reduce((a, b) => a + b, 0) / values.length).toFixed(2)),
        longTasks: Number(aggregate('longTasks', values => values.reduce((a, b) => a + b, 0) / values.length).toFixed(2)),
        longTaskMs: Number(aggregate('longTaskMs', values => values.reduce((a, b) => a + b, 0) / values.length).toFixed(2)),
        taskMs: Number(aggregate('mainThread', values => values.reduce((a, b) => a + b.TaskDuration, 0) / values.length * 1000).toFixed(2)),
        scriptMs: Number(aggregate('mainThread', values => values.reduce((a, b) => a + b.ScriptDuration, 0) / values.length * 1000).toFixed(2)),
        styleMs: Number(aggregate('mainThread', values => values.reduce((a, b) => a + b.RecalcStyleDuration, 0) / values.length * 1000).toFixed(2)),
        layoutMs: Number(aggregate('mainThread', values => values.reduce((a, b) => a + b.LayoutDuration, 0) / values.length * 1000).toFixed(2)),
        styleRecalcs: Number(aggregate('mainThread', values => values.reduce((a, b) => a + b.RecalcStyleCount, 0) / values.length).toFixed(1)),
        layouts: Number(aggregate('mainThread', values => values.reduce((a, b) => a + b.LayoutCount, 0) / values.length).toFixed(1)),
        videoPlayEvents: Number(aggregate('video', values => values.reduce((a, b) => a + b.playEvents, 0) / values.length).toFixed(2)),
        videoLoadstarts: Number(aggregate('video', values => values.reduce((a, b) => a + b.loadstarts, 0) / values.length).toFixed(2)),
        videoSrcChanges: Number(aggregate('video', values => values.reduce((a, b) => a + b.srcChanges, 0) / values.length).toFixed(2)),
        videoResizes: Number(aggregate('video', values => values.reduce((a, b) => a + b.resizes, 0) / values.length).toFixed(2)),
        videoTimeDelta: Number(aggregate('video', values => values.reduce((a, b) => a + b.currentTimeDelta, 0) / values.length).toFixed(2)),
        compositorLayers: layerSummary.length,
        compositorArea: layerSummary.filter(layer => layer.drawsContent).reduce((total, layer) => total + layer.bounds[0] * layer.bounds[1], 0),
      },
      layers: layerSummary,
      runs,
      heapUsed: memory?.usedSize ?? runs.at(-1)?.heapUsed ?? null,
      nodes: markersAfter.nodes,
      errors: [...new Set([...sessionErrors, ...(info.errors ?? [])])],
      screenshot,
    };
  } finally {
    try { if (ws?.readyState === WebSocket.OPEN) await Promise.race([new Promise(r => { ws.onclose = r; ws.send(JSON.stringify({id: 999999, method: 'Browser.close'})); }), delay(600)]); } catch {}
    ws?.close();
    chrome.kill();
    await delay(350);
    const target = resolve(profile);
    const tempRoot = resolve(tmpdir()) + sep;
    if (target.startsWith(tempRoot) && target.includes('mega-ramp-map-bench-')) {
      try { rmSync(target, {recursive: true, force: true}); } catch {}
    }
  }
}

const results = [];
for (const config of configs) {
  const started = Date.now();
  try {
    const result = await runSession(config);
    results.push(result);
    console.log(`${result.id} | ${result.gpu.split('(')[1]?.split(')')[0] ?? result.gpu} | fps ${result.summary.fps} p95 ${result.summary.p95Ms} jank33 ${result.summary.jank33} style ${result.summary.styleMs}ms layers ${result.summary.compositorLayers} | ${Date.now() - started}ms`);
  } catch (error) {
    const result = {id: config.id, gpuMode: config.gpu, quality: config.quality, viewport: [config.width, config.height], dpr: config.dpr, touch: config.touch, mode: config.mode, error: String(error?.stack ?? error)};
    results.push(result);
    console.error(`${config.id} FAILED: ${error?.message ?? error}`);
  }
}

const output = {
  label, timestamp: new Date().toISOString(), baseUrl, durationMs, reps, stateMode,
  chromeVersion: process.env.CHROME_VERSION ?? null,
  nodeVersion: process.version,
  configs, results,
};
writeFileSync(outPath, JSON.stringify(output, null, 2) + '\n');
console.log(`Saved ${outPath}`);
if (results.some(result => result.error)) process.exitCode = 1;
