import { it, expect } from "vitest";
import { artDirection } from "../src/rendering/ArtDirection";
import { latestStageSave, savedStageDate } from "../src/editor/EditorStageSave";
import type { LevelData } from "../src/levels/LevelTypes";
const base: LevelData = {
  id: "test",
  world: 5,
  level: 2,
  stage: 1,
  name: "Test",
  timeLimit: 60,
  spawn: { x: 0, y: 1, z: 0 },
  objects: [],
};
it("keeps per-stage effect overrides through JSON while automatic stages retain their world profile", () => {
  for (const [effect, weather] of [
    ["none", "none"],
    ["rain", "rain"],
    ["snow", "snow"],
    ["wind", "motes"],
    ["neon", "none"],
    ["aurora", "snow"],
    ["petals", "petals"],
  ] as const) {
    const stage = JSON.parse(
      JSON.stringify({ ...base, environmentEffect: effect }),
    );
    expect(artDirection(5, 2, stage)).toMatchObject({
      environmentEffect: effect,
      weather,
    });
  }
  expect(artDirection(5, 2, base).environmentEffect).toBe("rain");
  expect(
    artDirection(5, 2, { ...base, environmentEffect: "unknown" as never })
      .environmentEffect,
  ).toBe("rain");
});
it("reads the newest local or published save without mutating or deleting either", () => {
  const published = {
      ...base,
      lastModified: 100,
      properties: { editorPublished: true },
    },
    local = { ...base, lastModified: 200, environmentEffect: "rain" as const };
  let raw = JSON.stringify(local);
  const storage = { getItem: () => raw };
  expect(latestStageSave(storage, 5, 2, 1, published)).toEqual(local);
  expect(published.lastModified).toBe(100);
  expect(raw).toBe(JSON.stringify(local));
  expect(
    latestStageSave(storage, 5, 2, 1, { ...published, lastModified: 300 })
      ?.lastModified,
  ).toBe(300);
  raw = "damaged";
  expect(latestStageSave(storage, 5, 2, 1, published)).toBe(published);
  expect(savedStageDate(undefined)).toContain("no hay");
  expect(savedStageDate({ ...base, lastModified: Date.now() })).not.toContain(
    "Invalid",
  );
});
