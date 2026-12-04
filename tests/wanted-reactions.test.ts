import { describe, expect, it } from "vitest";
import { BuscadosGame } from "../src/features/minigames/ArcadeGames";
import { MinigameSession } from "../src/features/minigames/MinigameSession";

describe("Wanted expressions and layers", () => {
  it("keeps a correct face happy for half a second and blocks duplicate rewards", () => {
    const g = new BuscadosGame(),
      target = g.tokens.find((t) => t.character === g.target)!;
    const tokens = g.tokens;
    expect(g.hit(target.id)).toBe(true);
    const score = g.score,
      remaining = g.remaining;
    expect(g.reactions.get(target.id)?.correct).toBe(true);
    expect(g.solved).toBe(true);
    expect(g.round).toBe(0);
    expect(g.hit(target.id)).toBe(false);
    expect(g.score).toBe(score);
    g.update(0.49);
    expect(g.tokens).toBe(tokens);
    expect(g.remaining).toBe(remaining);
    g.update(0.011);
    expect(g.round).toBe(1);
    expect(g.tokens).not.toBe(tokens);
    expect(g.reactions.size).toBe(0);
    expect(g.solved).toBe(false);
    expect(g.remaining).toBe(remaining);
  });
  it("shows a wrong face as scary, then removes only it without rearranging the others", () => {
    const g = new BuscadosGame();
    const wrong = g.tokens.find((t) => t.character !== g.target)!,
      survivor = g.tokens.find((t) => t.character === g.target)!;
    const position = { x: survivor.x, y: survivor.y },
      count = g.tokens.length,
      radius = g.radius;
    g.hit(wrong.id);
    expect(g.reactions.get(wrong.id)?.correct).toBe(false);
    expect(g.remaining).toBe(26);
    expect(g.hit(wrong.id)).toBe(false);
    expect(g.remaining).toBe(26);
    g.update(0.27);
    expect(g.tokens).toContain(wrong);
    g.update(0.02);
    expect(g.tokens).not.toContain(wrong);
    expect(g.reactions.get(wrong.id)?.blasted).toBe(true);
    expect(g.blastSerial).toBe(1);
    expect(g.tokens).toHaveLength(count - 1);
    expect(g.radius).toBe(radius);
    expect(survivor.x).toBe(position.x);
    expect(survivor.y).toBe(position.y);
    g.update(0.5);
    expect(g.reactions.size).toBe(0);
    expect(g.blastSerial).toBe(1);
  });
  it("finishes the final scary response even when the penalty exhausts the clock", () => {
    const g = new BuscadosGame();
    g.remaining = 2;
    const wrong = g.tokens.find((t) => t.character !== g.target)!;
    g.hit(wrong.id);
    expect(g.remaining).toBe(0);
    expect(g.reactions.size).toBe(1);
    g.update(0.29);
    expect(g.reactions.size).toBe(1);
    expect(g.blastSerial).toBe(1);
    g.update(0.5);
    expect(g.reactions.size).toBe(0);
    expect(g.tokens).not.toContain(wrong);
  });
  it("randomizes rear layers only on later rounds and moving games", () => {
    let seed = 41;
    const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    const g = new BuscadosGame(random),
      layers = new Set<boolean>();
    for (let i = 0; i < 80; i++) {
      if (g.round < 8) expect(g.targetOnTop).toBe(true);
      if (g.round >= 20) layers.add(g.targetBehind);
      g.hit(g.tokens.find((t) => t.character === g.target)!.id);
      g.update(0.5);
    }
    expect(layers).toEqual(new Set([true, false]));
    g.motionEnabled = false;
    g.hit(g.tokens.find((t) => t.character === g.target)!.id);
    g.update(0.5);
    expect(g.targetBehind).toBe(false);
  });
  it("clicks the visible foreground face when the target is behind it", () => {
    const g = new BuscadosGame();
    g.target = 0;
    g.targetBehind = true;
    const target = {
      id: 1,
      character: 0,
      x: 0.5,
      y: 0.5,
      vx: 0.1,
      vy: 0,
      life: 0,
      duration: 0,
    };
    const foreground = { ...target, id: 2, character: 1 };
    g.tokens = [target, foreground];
    const session = Object.assign(Object.create(MinigameSession.prototype), {
      width: 800,
      height: 500,
      buscados: g,
    }) as { hitToken(x: number, y: number): typeof target };
    expect(session.hitToken(0.5, 0.5)).toBe(foreground);
    g.targetBehind = false;
    expect(session.hitToken(0.5, 0.5)).toBe(target);
  });
});
