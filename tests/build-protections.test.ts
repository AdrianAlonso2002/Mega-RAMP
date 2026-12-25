import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';

it('keeps the version aligned across package, lockfile, architecture and changelog', () => {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
  const architecture = readFileSync('ARCHITECTURE.md', 'utf8');
  const changelog = readFileSync('CHANGELOG.md', 'utf8');
  const menu = readFileSync('src/ui/UIManager.ts', 'utf8');
  expect(lock.version).toBe(version);
  expect(lock.packages?.[''].version).toBe(version);
  expect(architecture.split(/\r?\n/)[2]).toContain(version);
  expect(changelog).toContain('## ' + version + ' \u2014');
  expect(changelog).not.toMatch(new RegExp('^## Beta ' + version.split('.')[0]));
  expect(menu).toContain('<span>MEGA RAMP</span><span>v${APP_VERSION}</span>');
  expect(menu).not.toContain('Beta');
});

it('rejects a stage chunk reachable through static imports from the entry', () => {
  const script = resolve('scripts/check-level-bundles.mjs');
  const cwd = mkdtempSync(join(tmpdir(), 'mega-ramp-bundle-'));
  const folder = join(cwd, 'dist', 'assets');
  try {
    mkdirSync(folder, { recursive: true });
    mkdirSync(join(cwd, 'reports'));
    for (let world = 1; world <= 8; world++) {
      for (let level = 1; level <= 4; level++) {
        writeFileSync(join(folder, `stages-0${world}-0${level}-test.js`), 'export {};');
      }
    }
    writeFileSync(join(folder, 'index-test.js'), "import('./stages-01-01-test.js');");
    expect(execFileSync(process.execPath, [script], { cwd, encoding: 'utf8' })).toContain('"verifiedLevels":32');
    writeFileSync(join(folder, 'index-test.js'), "import './shared.js';");
    writeFileSync(join(folder, 'shared.js'), "import './stages-01-01-test.js';");
    const result = spawnSync(process.execPath, [script], { cwd, encoding: 'utf8' });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('El arranque importa contenido diferido: stages-01-01-test.js');
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
});

it.each([[222, 1, 220], [16, 10 * 1024 * 1024, 12]])(
  'enforces the resource budget for %i files of %i bytes separately from the shell',
  async (count, size, retained) => {
    const scope = 'https://example.test/game/';
    const files = Object.fromEntries(Array.from({ length: count }, (_, i) => [`asset-${i}.js`, ['v1', size]]));
    const oversized = 'oversized.js';
    files[oversized] = ['v1', 10 * 1024 * 1024 + 1];
    const stores = new Map<string, Map<string, Response>>();
    const handlers = new Map<string, Function>();
    const source = readFileSync('scripts/game-cache.mjs', 'utf8');
    runInNewContext(source, {
      URL, Request,
      GAME_MANIFEST: { revision: 'v1', files, shell: ['index.html'], levels: {} },
      self: {
        registration: { scope },
        addEventListener: (name: string, handler: Function) => handlers.set(name, handler),
      },
      caches: {
        open: async (name: string) => {
          const store = stores.get(name) ?? new Map<string, Response>();
          stores.set(name, store);
          return {
            addAll: async (requests: Request[]) => requests.forEach(r => store.set(r.url, new Response())),
            put: async (key: string, response: Response) => store.set(key, response),
            match: async (key: string) => store.get(key),
            keys: async () => [...store.keys()].map(url => ({ url })),
            delete: async (key: string | { url: string }) =>
              store.delete(typeof key === 'string' ? key : key.url),
          };
        },
      },
      fetch: async () => new Response('asset', { headers: { 'content-type': 'text/javascript' } }),
    });
    let pending: Promise<unknown> = Promise.resolve();
    const waitUntil = (work: Promise<unknown>) => { pending = work; };
    handlers.get('install')!({ waitUntil });
    await pending;
    for (const path of Object.keys(files)) {
      handlers.get('fetch')!({ request: new Request(scope + path), respondWith() {}, waitUntil });
      await pending;
    }
    const shell = [...stores.entries()].find(([name]) => name.endsWith('shell-v1'))![1];
    const resources = [...stores.entries()].find(([name]) => name.endsWith('resources'))![1];
    expect([...shell.keys()]).toEqual([scope + 'index.html']);
    expect(resources.size).toBe(retained);
    expect(resources.has(scope + `asset-${count - 1}.js?revision=v1`)).toBe(true);
    expect(resources.has(scope + oversized + '?revision=v1')).toBe(false);
  },
);
