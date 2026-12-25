import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

/**
 * The dev-server bridge (scripts/editor-stage-sync.ts) and the in-page exporter
 * (src/editor/ProjectStageSync.ts) must apply the same one-time stage migrations,
 * otherwise published editor saves and the data the game later loads would diverge.
 */
const MIGRATION = /\b(rebuildWheelTrain|upgrade[A-Z]\w+|polishLasCruces|applyCollectibleCorrections)\(/g;

function migrationsOf(file: string): string[] {
  const names = [...readFileSync(file, 'utf8').matchAll(MIGRATION)].map(([, name]) => name!);
  return [...new Set(names)];
}

it('keeps editor export migrations aligned between the dev server and the browser', () => {
  const server = migrationsOf('scripts/editor-stage-sync.ts');
  const browser = migrationsOf('src/editor/ProjectStageSync.ts');
  const game = migrationsOf('src/levels/RequestedStageUpdates.ts');
  expect(server.length).toBeGreaterThan(0);
  expect(browser.length).toBeGreaterThan(0);
  // upgradeTokyoPinball runs only in the browser, right before the POST.
  expect(browser.filter((name) => !server.includes(name))).toEqual(['upgradeTokyoPinball']);
  // Every migration on either side must also run when the game loads a stage.
  for (const name of [...server, ...browser]) expect(game, name).toContain(name);
});
