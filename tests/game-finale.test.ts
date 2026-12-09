import { afterEach, it, expect, vi } from "vitest";
import { ProgressionManager } from "../src/progression/ProgressionManager";
import { finaleTime } from "../src/ui/GameFinale";
afterEach(() => vi.unstubAllGlobals());
it("sums the 32 level records independently from per-stage best times and collections", () => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  });
  const progress = new ProgressionManager();
  for (let world = 1; world <= 8; world++)
    for (let level = 1; level <= 4; level++) {
      progress.recordLevelCompletion(
        world,
        level,
        60 + world + level,
        level === 1 ? 100 : 75,
        "adri",
      );
      for (let stage = 1; stage <= 10; stage++)
        progress.completeStage(world, level, stage, 0.1, 10);
    }
  const summary = progress.getFinalSummary();
  expect(summary.recordedLevels).toBe(32);
  expect(summary.bestTime).toBe(2144);
  expect(summary.collectibles).toBe(2600);
  expect(summary.stages).toBe(320);
  expect(finaleTime(summary.bestTime)).toBe("00:35:44");
  expect(finaleTime(59.999)).toBe("00:00:59");
});
it("reports partial or legacy records honestly rather than synthesizing a complete time", () => {
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
  const progress = new ProgressionManager();
  progress.completeStage(8, 4, 10, 30, 10);
  const summary = progress.getFinalSummary();
  expect(summary.recordedLevels).toBe(0);
  expect(summary.bestTime).toBe(0);
});
