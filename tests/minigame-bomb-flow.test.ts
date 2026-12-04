import { describe, expect, it, vi } from "vitest";
import {
  BombasGame,
  BuscadosGame,
  BOMB_BLAST_AT,
  BOMB_EXPLOSION_SECONDS,
  type Token,
} from "../src/features/minigames/ArcadeGames";
import { MinigameSession } from "../src/features/minigames/MinigameSession";
const token = (id: number, character = 0): Token => ({
  id,
  character,
  x: 0.5,
  y: 0.5,
  vx: 0.05,
  vy: 0.03,
  life: 14,
  duration: 14,
});

describe("Bombas release and explosion sequence", () => {
  it("keeps a freely dropped character at its release position and preserves movement", () => {
    const g = new BombasGame(),
      t = token(1);
    g.tokens = [t];
    g.dragging = t.id;
    const session = Object.assign(Object.create(MinigameSession.prototype), {
      dragged: t,
      pointer: 1,
      dragStart: { x: 0.1, y: 0.1 },
      bombas: g,
      width: 800,
      height: 500,
      canvas: { hasPointerCapture: () => false },
      coords: () => ({ x: 0.55, y: 0.6 }),
      audio: { playCollect: vi.fn() },
    }) as {
      releasePointer(e: { pointerId: number }): void;
      dragged: Token | null;
    };
    session.releasePointer({ pointerId: 1 });
    expect(t.x).toBe(0.55);
    expect(t.y).toBe(0.6);
    expect(t.vx).toBe(0.05);
    expect(t.vy).toBe(0.03);
    expect(session.dragged).toBeNull();
    expect(g.dragging).toBe(-1);
  });
  it("freezes the clock and everyone else, then explodes only the destination pen", () => {
    const g = new BombasGame(() => 0.5);
    for (let id = 0; id < 8; id++) {
      const t = token(id, id % 2);
      g.tokens.push(t);
      g.deliver(id, t.character);
    }
    const originalScore = g.score,
      removedScore = g.characterScores[1];
    const wrong = token(8, 0),
      other = token(9, 2);
    g.tokens.push(wrong, other);
    const position = { ...other },
      clock = g.time,
      spawn = g.nextSpawn;
    expect(g.deliver(8, 1)).toBe(false);
    const crowd=g.explosions[0].crowd!;
    expect(crowd.tokens).toHaveLength(4);
    expect(crowd.count).toBe(4);
    g.update(BOMB_BLAST_AT - 0.01);
    expect(g.explosions[0].blasted).toBe(false);
    expect(g.score).toBe(originalScore);
    expect(g.time).toBe(clock);
    expect(g.nextSpawn).toBe(spawn);
    expect(other).toEqual(position);
    g.update(0.02);
    expect(g.blastSerial).toBe(1);
    expect(g.lives).toBe(0);
    expect(g.score).toBe(originalScore - removedScore);
    expect(g.capturedCounts[1]).toBe(0);
    expect(g.captured[1]).toHaveLength(0);
    expect(crowd.tokens).toHaveLength(4); // Still available to paint all four bursts.
    expect(g.capturedCounts[0]).toBe(4);
    g.update(BOMB_EXPLOSION_SECONDS);
    expect(g.explosions).toHaveLength(0);
    expect(g.blastSerial).toBe(1);
    expect(g.time).toBe(clock);
    expect(other).toEqual(position);
  });
  it("loses one life per timed-out character and continues until the third explosion", () => {
    const g = new BombasGame();
    g.nextSpawn = 999;
    for (let n = 0; n < 3; n++) {
      const t = token(n);
      t.life = 0.01;
      g.tokens.push(t);
      g.update(0.02);
      expect(g.explosions[0].token.id).toBe(n);
      expect(g.lives).toBe(3 - n);
      const time = g.time;
      g.update(BOMB_BLAST_AT + 0.01);
      expect(g.lives).toBe(2 - n);
      if (n < 2) expect(g.time).toBeGreaterThan(time);
      g.update(BOMB_EXPLOSION_SECONDS);
      expect(g.explosions).toHaveLength(0);
    }
    expect(g.resolving).toBe(true);
    expect(g.blastSerial).toBe(3);
  });
  it("spawns gradual waves of one to four with a maximum of two per door", () => {
    let seed = 5;
    const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    const averages: number[] = [];
    for (const time of [0, 40, 100, 160, 220]) {
      let total = 0;
      for (let trial = 0; trial < 200; trial++) {
        const g = new BombasGame(random);
        g.time = time;
        g.nextSpawn = 0;
        g.update(0);
        total += g.tokens.length;
        expect(g.tokens.length).toBeGreaterThanOrEqual(1);
        expect(g.tokens.length).toBeLessThanOrEqual(4);
        const counts = [0, 0, 0, 0];
        for (const t of g.tokens)
          counts[t.y === 0.08 ? 0 : t.x === 0.94 ? 1 : t.y === 0.92 ? 2 : 3]++;
        expect(Math.max(...counts)).toBeLessThanOrEqual(2);
      }
      averages.push(total / 200);
    }
    expect(averages[0]).toBe(1);
    for (let i = 1; i < averages.length; i++) {
      expect(averages[i]).toBeGreaterThan(averages[i - 1]);
      expect(averages[i] - averages[i - 1]).toBeLessThan(1);
    }
  });
});

describe("Buscados speed reward", () => {
  it.each([
    [0, 30, 300],
    [5, 25, 263],
    [27, 3, 100],
    [28, 3, 100],
  ])(
    "rewards a %s-second search with %s seconds and %s points",
    (delay, seconds, points) => {
      const g = new BuscadosGame();
      g.update(delay);
      const before = g.remaining;
      expect(g.hit(g.tokens.find((t) => t.character === g.target)!.id)).toBe(
        true,
      );
      expect(g.lastBonus).toEqual({ seconds, points });
      expect(g.remaining).toBe(Math.min(60, before + seconds));
      expect(g.score).toBe(points);
      g.update(0.5);
      expect(g.roundStartedAt).toBe(g.time);
    },
  );
  it("does not reset search age when resizing or reward expired searches", () => {
    const g = new BuscadosGame();
    g.update(5);
    g.setViewport(780, 300);
    completeSearch(g);
    expect(g.lastBonus.seconds).toBe(25);
    g.update(g.remaining + 1);
    const score = g.score;
    expect(g.hit(g.tokens.find((t) => t.character === g.target)!.id)).toBe(
      false,
    );
    expect(g.score).toBe(score);
  });
});

function completeSearch(g: BuscadosGame): void {
  g.hit(g.tokens.find((t) => t.character === g.target)!.id);
  g.update(0.5);
}
