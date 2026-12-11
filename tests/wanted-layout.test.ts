import { describe, expect, it } from "vitest";
import {
  BuscadosGame,
  wantedField,
  type Token,
} from "../src/features/minigames/ArcadeGames";
import { MinigameSession } from "../src/features/minigames/MinigameSession";
import {
  applyBallFinish,
  BALL_FINISH_APPEARANCE,
} from "../src/features/rewards/BallAppearance";
import { BALL_FINISHES } from "../src/features/rewards/Medals";
import { MeshPhongMaterial } from "three";

describe("One wanted layout on every screen", () => {
  it.each([0, 2])(
    "lets faces cross each other without reacting, including target %s",
    (target) => {
      const g = new BuscadosGame();
      g.round = 15;
      g.columns = 3;
      g.target = target;
      g.tokens = [
        {
          id: 1,
          character: 0,
          x: 0.45,
          y: 0.6,
          vx: 0.1,
          vy: 0,
          life: 0,
          duration: 0,
        },
        {
          id: 2,
          character: 1,
          x: 0.55,
          y: 0.6,
          vx: -0.1,
          vy: 0,
          life: 0,
          duration: 0,
        },
        {
          id: 3,
          character: 2,
          x: 0.5,
          y: 0.6,
          vx: 0,
          vy: 0,
          life: 0,
          duration: 0,
        },
      ];
      g.update(0.5);
      expect(g.tokens[0].x).toBeCloseTo(0.5);
      expect(g.tokens[1].x).toBeCloseTo(0.5);
      expect(g.tokens.map((t) => [t.vx, t.vy])).toEqual([
        [0.1, 0],
        [-0.1, 0],
        [0, 0],
      ]);
      g.update(0.5);
      expect(g.tokens[0].x).toBeCloseTo(0.55);
      expect(g.tokens[1].x).toBeCloseTo(0.45);
      expect(g.tokens[2].x).toBe(0.5);
      expect(g.tokens[2].y).toBe(0.6);
      expect(g.tokens.map((t) => [t.vx, t.vy])).toEqual([
        [0.1, 0],
        [-0.1, 0],
        [0, 0],
      ]);
    },
  );
  it("preserves every relative position and face after repeated resizes, including dense moving rounds", () => {
    let seed = 51;
    const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    const g = new BuscadosGame(random);
    for (let round = 0; round < 35; round++) {
      const base = wantedField(800, 500);
      const positions = g.tokens.map((t) => ({
        id: t.id,
        character: t.character,
        x: (t.x * 800 - base.x) / base.width,
        y: (t.y * 500 - base.y) / base.height,
      }));
      const target = g.target,
        columns = g.columns;
      for (const [w, h] of [
        [1920, 900],
        [780, 260],
        [568, 210],
        [1366, 590],
        [800, 500],
      ]) {
        g.setViewport(w, h);
        const f = wantedField(w, h);
        expect(g.columns).toBe(columns);
        expect(g.target).toBe(target);
        expect(g.tokens).toHaveLength(positions.length);
        g.tokens.forEach((t, i) => {
          expect(t.id).toBe(positions[i].id);
          expect(t.character).toBe(positions[i].character);
          expect((t.x * w - f.x) / f.width).toBeCloseTo(positions[i].x, 10);
          expect((t.y * h - f.y) / f.height).toBeCloseTo(positions[i].y, 10);
          expect(t.x * w - g.radius).toBeGreaterThanOrEqual(f.x - 0.001);
          expect(t.x * w + g.radius).toBeLessThanOrEqual(f.x + f.width + 0.001);
          expect(t.y * h - g.radius).toBeGreaterThanOrEqual(f.y - 0.001);
          expect(t.y * h + g.radius).toBeLessThanOrEqual(
            f.y + f.height + 0.001,
          );
        });
        const stationary = g.tokens.filter((t) => t.vx === 0 && t.vy === 0);
        for (let i = 0; i < stationary.length; i++)
          for (let j = i + 1; j < stationary.length; j++) {
            const a = stationary[i],
              b = stationary[j];
            expect(
              Math.hypot((a.x - b.x) * w, (a.y - b.y) * h),
            ).toBeGreaterThanOrEqual(g.radius * 2 - 0.001);
          }
      }
      completeSearch(g);
    }
  });
  it("selects the face painted on top even when a moving distractor overlaps it", () => {
    const target: Token = {
      id: 1,
      character: 2,
      x: 0.5,
      y: 0.5,
      vx: 0,
      vy: 0,
      life: 0,
      duration: 0,
    };
    const other = { ...target, id: 2, character: 3 };
    const s = Object.assign(Object.create(MinigameSession.prototype), {
      width: 800,
      height: 500,
      buscados: {
        tokens: [target, other],
        target: 2,
        radius: 25,
        targetOnTop: true,
      },
    }) as { hitToken(x: number, y: number): Token };
    expect(s.hitToken(0.5, 0.5)).toBe(target);
  });
});

it("uses texture-baked coloured finishes and restores the translucent clear appearance", () => {
  const m = new MeshPhongMaterial({ transparent: true });
  const colors = new Set<string>();
  for (const finish of BALL_FINISHES.filter((f) => f !== "clear")) {
    applyBallFinish(m, finish);
    colors.add(BALL_FINISH_APPEARANCE[finish].tint);
    expect(m.transparent).toBe(true);
    expect(m.opacity).toBe(1);
    expect(m.color.getHex()).toBe(0xffffff);
    expect(m.userData.ballFinish).toBe(finish);
  }
  expect(colors.size).toBe(7);
  applyBallFinish(m, "clear");
  expect(m.opacity).toBe(0.55);
  expect(m.color.getHex()).toBe(0xffffff);
  expect(m.emissiveIntensity).toBe(0);
  m.dispose();
});

function completeSearch(g: BuscadosGame): void {
  g.hit(g.tokens.find((t) => t.character === g.target)!.id);
  g.update(0.5);
}
