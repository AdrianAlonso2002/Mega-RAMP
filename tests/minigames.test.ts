import {
  unlockedFaces,
  FACE_STATES,
  wantedFaceExclusions,
} from "../src/features/minigames/MinigameArt";
import { sotaTable, containsCard } from "../src/features/minigames/SotaTable";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SotaGame,
  SOTA_SLAP_SECONDS,
  SOTA_COLLECT_SECONDS,
  type Card,
} from "../src/features/minigames/SotaGame";
import {
  BombasGame,
  BuscadosGame,
  wantedField,
  bombCornerSize,
  bombBodyHeight,
  residentPosition,
  MAX_PEN_RESIDENTS,
} from "../src/features/minigames/ArcadeGames";
import {
  DIFFICULTIES,
  MINIGAME_CONFIG,
  validateMinigameStats,
} from "../src/features/minigames/MinigameData";
import { ProgressionManager } from "../src/progression/ProgressionManager";
import {
  readProgressBackup,
  validateProgress,
} from "../src/progression/ProgressBackup";

beforeEach(() => {
  const storage = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => storage.set(k, v),
  });
});
afterEach(() => vi.unstubAllGlobals());
const card = (rank: number, character = 0): Card => ({ rank, character });
describe("Sota: rank-only slap and challenges", () => {
  it("creates exactly forty unique cards, twenty each", () => {
    const g = new SotaGame("easy");
    expect(g.hands.map((h) => h.length)).toEqual([20, 20]);
    expect(
      new Set(g.hands.flat().map((c) => `${c.rank}:${c.character}`)).size,
    ).toBe(40);
  });
  it("accepts equal ranks across characters and rejects equal character alone", () => {
    const g = new SotaGame("easy");
    g.pile = [card(2, 0), card(2, 3)];
    expect(g.slap(0)).toBe(true);
    expect(g.reveal?.correct).toBe(true);
    g.update(SOTA_SLAP_SECONDS + 0.01);
    g.update(SOTA_COLLECT_SECONDS + 0.01);
    expect(g.hands[0].length).toBe(22);
    g.time += 0.3;
    g.pile = [card(3, 1), card(6, 1)];
    expect(g.slap(0)).toBe(false);
    expect(g.pile.length).toBe(2);
    g.update(SOTA_SLAP_SECONDS + 0.01);
    g.update(SOTA_COLLECT_SECONDS + 0.01);
    expect(g.pile).toEqual([]);
    expect(g.turn).toBe(1);
    g.time += 0.3;
    g.pile = [card(10, 0), card(10, 1)];
    expect(g.slap(0)).toBe(true);
  });
  it.each([
    [10, 1],
    [11, 2],
    [12, 3],
  ])("rank %s forces %s consecutive cards, then captures", (rank, count) => {
    const g = new SotaGame("easy", () => .5);
    g.hands = [
      [card(rank), card(7)],
      [card(1), card(2), card(3), card(4)],
    ];
    g.time = 0.2;
    expect(g.draw(0)).toBe(true);
    expect(g.challenge?.remaining).toBe(count);
    for (let i = 0; i < count; i++) {
      g.time += 0.3;
      expect(g.draw(1)).toBe(true);
    }
    expect(g.pending?.owner).toBe(0);
    g.update(1.27);
    g.update(SOTA_COLLECT_SECONDS + 0.01);
    expect(g.pile).toEqual([]);
    expect(g.hands[0].length).toBe(count + 2);
    expect(g.turn).toBe(0);
  });
  it("a new face reverses obligation; last-double slap beats pending capture", () => {
    const g = new SotaGame("easy");
    g.hands = [
      [card(12), card(4)],
      [card(10), card(2)],
    ];
    g.time = 0.2;
    g.draw(0);
    g.time += 0.3;
    g.draw(1);
    expect(g.challenge).toEqual({ owner: 1, remaining: 1 });
    expect(g.turn).toBe(0);
    g.time += 0.3;
    g.draw(0);
    expect(g.pending?.owner).toBe(1);
    g.pile = [card(5, 0), card(5, 2)];
    g.time += 0.27;
    expect(g.slap(0)).toBe(true);
    g.update(SOTA_SLAP_SECONDS + 0.01);
    g.update(SOTA_COLLECT_SECONDS + 0.01);
    expect(g.pending).toBeNull();
    expect(g.turn).toBe(0);
  });
  it("a last-card double remains available to the empty-handed player", () => {
    const g = new SotaGame("hard");
    g.hands = [[card(2)], [card(3)]];
    g.pile = [card(2, 1)];
    g.time = 0.2;
    g.draw(0);
    g.update(0.05);
    expect(g.winner).toBeNull();
    expect(g.slap(0)).toBe(false);
    g.update(0.22);
    expect(g.slap(0)).toBe(true);
    g.update(SOTA_SLAP_SECONDS + 0.01);
    g.update(SOTA_COLLECT_SECONDS + 0.01);
    expect(g.hands[0].length).toBe(2);
  });
  it("conserves all forty cards throughout long simulated duels", () => {
    let seed = 5;
    const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    for (const difficulty of DIFFICULTIES) {
      const g = new SotaGame(difficulty, random);
      for (let i = 0; i < 100000 && g.winner === null; i++) {
        g.update(0.05);
        if (g.match && random() < 0.12) g.slap(0);
        else g.draw(0);
        expect(g.hands[0].length + g.hands[1].length + g.pile.length).toBe(40);
      }
      expect(g.winner).not.toBeNull();
      expect(g.hands[g.winner!].length).toBe(40);
    }
  });
});
describe("Sota continuous dealing", () => {
  it("only lets the current player cover a matching pair without requiring a slap", () => {
    for (const side of [0, 1] as const) {
      const g = new SotaGame("easy", () => 0.99);
      g.pile = [card(2), card(2, 1)];
      g.turn = side;
      g.hands = [[card(6)], [card(7)]];
      expect(g.draw((1 - side) as 0 | 1)).toBe(false);
      expect(g.draw(side)).toBe(true);
      expect(g.pile.at(-1)?.rank).toBe(side === 0 ? 6 : 7);
    }
  });
  it("does not let the bot cover a pair on the human turn", () => {
    const g = new SotaGame("easy", () => 0.99);
    g.pile = [card(2), card(2, 1)];
    g.turn = 0;
    g.update(1);
    expect(g.pile).toHaveLength(2);
    expect(g.turn).toBe(0);
  });
  it("allows the bot to keep dealing when it chooses not to slap", () => {
    const g = new SotaGame("easy", () => 0.99);
    g.hands = [[card(2)], [card(2, 1), card(6)]];
    g.pile = [card(2, 2)];
    g.draw(0);
    g.update(2);
    expect(g.pile.length).toBe(3);
  });
});
describe("Sota difficulty", () => {
  it("easy and medium can miss pairs while impossible always reacts correctly", () => {
    for (const difficulty of ["easy", "medium", "impossible"] as const) {
      const g = new SotaGame(difficulty, () => 0.9);
      g.hands = [[card(4), card(6)], [card(7, 2)]];
      g.pile = [card(4, 1)];
      g.draw(0);
      g.update(0.8);
      expect(!!g.reveal).toBe(difficulty === "impossible");
      if (g.reveal) expect(g.reveal.correct).toBe(true);
    }
  });
  it("an easy opponent can mistake similar cards and give the player the pile; impossible never makes that mistake", () => {
    for (const difficulty of ["easy", "impossible"] as const) {
      const g = new SotaGame(difficulty, () => 0.01);
      g.hands = [[card(4), card(6)], [card(7, 2)]];
      g.pile = [card(3, 1)];
      g.draw(0);
      g.update(1.5);
      if (difficulty === "easy") {
        expect(g.reveal?.correct).toBe(false);
        expect(g.reveal?.recipient).toBe(0);
      } else expect(g.reveal).toBeNull();
    }
  });
});
describe("Sota table interaction", () => {
  it("keeps three large, separate card hit areas inside wide and tall boards", () => {
    for (const [w, h] of [
      [1880, 960],
      [1320, 590],
      [614, 190],
      [368, 716],
      [298, 420],
    ]) {
      const table = sotaTable(w, h),
        cards = Object.values(table);
      for (const box of cards) {
        expect(box.x - box.width / 2).toBeGreaterThan(0);
        expect(box.x + box.width / 2).toBeLessThan(w);
        expect(box.y - box.height / 2).toBeGreaterThan(0);
        expect(box.y + box.height / 2).toBeLessThan(h);
        expect(containsCard(box, box.x, box.y)).toBe(true);
      }
      for (let i = 0; i < cards.length; i++)
        for (let j = i + 1; j < cards.length; j++) {
          const a = cards[i],
            b = cards[j];
          expect(
            Math.abs(a.x - b.x) > (a.width + b.width) / 2 + 12 ||
              Math.abs(a.y - b.y) > (a.height + b.height) / 2 + 12,
          ).toBe(true);
        }
    }
  });
  it("awards an incorrect slap to the opponent and makes the recipient lead", () => {
    const g = new SotaGame("easy");
    g.pile = [card(2), card(3)];
    const before = g.hands[1].length;
    expect(g.slap(0)).toBe(false);
    expect(g.reveal?.recipient).toBe(1);
    expect(g.reveal?.correct).toBe(false);
    expect(g.slap(1)).toBe(false);
    expect(g.draw(0)).toBe(false);
    g.update(SOTA_SLAP_SECONDS + 0.01);
    g.update(SOTA_COLLECT_SECONDS + 0.01);
    expect(g.hands[1].length).toBe(before + 2);
    expect(g.turn).toBe(1);
  });
  it("only reveals the previous card after a slap and records the last dealing side", () => {
    const g = new SotaGame("easy");
    g.hands = [
      [card(4), card(7)],
      [card(5), card(6)],
    ];
    expect(g.draw(0)).toBe(true);
    expect(g.lastDrawer).toBe(0);
    expect(g.reveal).toBeNull();
    g.time += 0.3;
    expect(g.draw(1)).toBe(true);
    expect(g.lastDrawer).toBe(1);
    g.time += 0.3;
    g.slap(0);
    expect(g.reveal?.cards.map((c) => c.rank)).toEqual([4, 5]);
    expect(g.pile.length).toBe(2);
  });
});
describe("Arcade rules", () => {
  it("lets bubbles move inward from every door without sticking to the edge", () => {
    const g = new BombasGame(() => 0.5);
    for (let door = 0; door < 4; door++) {
      g.serial = door;
      g.nextSpawn = 0;
      g.update(0.05);
      const t = g.tokens.at(-1)!;
      const before = { x: t.x, y: t.y };
      for (let i = 0; i < 20; i++) g.update(0.05);
      if (door === 0) expect(t.y).toBeGreaterThan(before.y);
      if (door === 1) expect(t.x).toBeLessThan(before.x);
      if (door === 2) expect(t.y).toBeLessThan(before.y);
      if (door === 3) expect(t.x).toBeGreaterThan(before.x);
    }
  });
  it("keeps all faces inside the field in dense independent moving rounds", () => {
    for (const [w, h] of [
      [300, 380],
      [600, 160],
      [1320, 590],
    ]) {
      const g = new BuscadosGame();
      g.setViewport(w, h);
      for (let n = 0; n < 40; n++) completeSearch(g);
      const field = wantedField(w, h),
        r = g.radius;
      for (let n = 0; n < 90; n++) {
        g.update(0.1);
        for (const t of g.tokens) {
          expect(t.x * w - r).toBeGreaterThanOrEqual(field.x - 0.01);
          expect(t.x * w + r).toBeLessThanOrEqual(field.x + field.width + 0.01);
          expect(t.y * h - r).toBeGreaterThanOrEqual(field.y - 0.01);
          expect(t.y * h + r).toBeLessThanOrEqual(
            field.y + field.height + 0.01,
          );
        }
      }
    }
  }, 15000);
  it("keeps the first five searches still, then introduces diagonal motion and denser boards", () => {
    const g = new BuscadosGame();
    const first = g.tokens.map((t) => [t.x, t.y]);
    g.update(0.2);
    expect(g.tokens.map((t) => [t.x, t.y])).toEqual(first);
    for (let i = 0; i < 15; i++) completeSearch(g);
    expect(g.tokens.every((t) => Math.hypot(t.vx, t.vy) > 0)).toBe(true);
    expect(g.tokens.some((t) => t.vx !== 0 && t.vy !== 0)).toBe(true);
    expect(g.tokens.length).toBeGreaterThan(first.length);
  });
  it("creates mixed, simultaneous late waves with no more than two characters per door", () => {
    const g = new BombasGame(() => 0.5);
    g.time = 210;
    g.update(0.5);
    expect(g.tokens.length).toBeGreaterThanOrEqual(3);
    expect(g.tokens.length).toBeLessThanOrEqual(4);
    const doors = new Map<string, number>();
    for (const t of g.tokens) {
      const key =
        t.x > 0.8 ? "right" : t.x < 0.2 ? "left" : t.y < 0.2 ? "top" : "bottom";
      doors.set(key, (doors.get(key) ?? 0) + 1);
      expect(Math.hypot(t.vx, t.vy)).toBeGreaterThan(0);
    }
    expect(Math.max(...doors.values())).toBeLessThanOrEqual(2);
  });
  it("offers only unlocked skins in every expression", () => {
    const faces = unlockedFaces({
      isSkinUnlocked: (_id, skin) => skin === "normal",
    });
    expect(faces).toHaveLength(16);
    expect(faces.every((f) => f.skin === "normal")).toBe(true);
    expect(new Set(faces.map((f) => f.state))).toEqual(new Set(FACE_STATES));
    const more = unlockedFaces({
      isSkinUnlocked: (id, skin) =>
        skin === "normal" || (id === "adri" && skin === "ssj"),
    });
    expect(more).toHaveLength(20);
    expect(more.filter((f) => f.skin === "ssj")).toHaveLength(4);
  });
  it("always has exactly one wanted face and a bounded per-hit time bonus", () => {
    const g = new BuscadosGame();
    for (let i = 0; i < 150; i++) {
      expect(g.tokens.filter((t) => t.character === g.target)).toHaveLength(1);
      expect(g.tokens.length).toBeLessThanOrEqual(300);
      const target = g.tokens.find((t) => t.character === g.target)!;
      expect(g.hit(target.id)).toBe(true);
      g.update(0.5);
      expect(g.lastBonus.seconds).toBeLessThanOrEqual(30);
    }
    expect(g.score).toBeGreaterThan(MINIGAME_CONFIG.buscadosRewardScore);
  });
  it("wrong targets lose time and reaching zero blocks further points", () => {
    const g = new BuscadosGame();
    g.hit(g.tokens.find((t) => t.character !== g.target)!.id);
    expect(g.remaining).toBe(26);
    g.update(30);
    expect(g.remaining).toBe(0);
    expect(g.hit(g.tokens.find((t) => t.character === g.target)!.id)).toBe(
      false,
    );
    expect(g.score).toBe(0);
  });
  it("delivers only the selected character, preserving the rest and the running clock", () => {
    const g = new BombasGame(() => 0.5);
    g.time = 210;
    g.update(0.5);
    expect(g.tokens.length).toBeGreaterThan(2);
    const delivered = g.tokens[0],
      others = g.tokens.slice(1),
      time = g.time,
      spawn = g.nextSpawn;
    expect(g.deliver(delivered.id, delivered.character)).toBe(true);
    expect(g.tokens).toEqual(others);
    expect(g.time).toBe(time);
    expect(g.nextSpawn).toBeLessThanOrEqual(spawn);
    expect(g.lives).toBe(3);
    const lives = others.map((t) => t.life);
    g.update(0.1);
    expect(g.time).toBeGreaterThan(time);
    expect(g.tokens.map((t) => t.id)).toEqual(others.map((t) => t.id));
    g.tokens.forEach((t, index) => expect(t.life).toBeLessThan(lives[index]));
    const wrong = g.tokens[0];
    expect(g.deliver(wrong.id, (wrong.character + 1) % 4)).toBe(false);
    expect(g.tokens).toHaveLength(others.length - 1);
  });
  it("sorts matching bubbles, penalizes wrong corners, and caps active entities", () => {
    const g = new BombasGame(() => 0.1);
    g.update(0.5);
    const token = g.tokens[0];
    expect(g.deliver(token.id, token.character)).toBe(true);
    expect(g.score).toBe(20);
    g.update(3);
    expect(g.deliver(g.tokens[0].id, 3)).toBe(false);
    g.update(1);
    expect(g.lives).toBe(0);
    for (let i = 0; i < 5000; i++) g.update(0.05);
    expect(g.tokens.length).toBeLessThanOrEqual(22);
    expect(g.lives).toBe(0);
  });
});
describe("Bombas enclosures", () => {
  it("keeps exact delivery totals while bounding memory in long sessions", () => {
    const g = new BombasGame(() => 0.5);
    for (let id = 0; id < 40000; id++) {
      const character = id % 4;
      g.tokens.push({
        id,
        character,
        x: 0.5,
        y: 0.5,
        vx: 0,
        vy: 0,
        life: 10,
        duration: 10,
      });
      expect(g.deliver(id, character)).toBe(true);
    }
    expect(g.capturedCounts).toEqual([10000, 10000, 10000, 10000]);
    expect(g.captured.map((pen) => pen.length)).toEqual(
      Array(4).fill(MAX_PEN_RESIDENTS),
    );
    expect(g.captured[0][0].id).toBe(0);
    expect(g.characterScores.reduce((a, b) => a + b, 0)).toBe(g.score);
    expect(g.tokens).toHaveLength(0);
  });
  it("removes expired tokens together without losing surviving identities", () => {
    const g = new BombasGame();
    g.nextSpawn = 999;
    g.tokens = [1, 0.01, 1, 0.02].map((life, id) => ({
      id,
      character: 0,
      x: 0.5,
      y: 0.5,
      vx: 0,
      vy: 0,
      life,
      duration: life,
    }));
    const survivors = [g.tokens[0], g.tokens[2]];
    g.update(0.1);
    expect(g.tokens).toEqual(survivors);
    expect(g.tokens[0]).toBe(survivors[0]);
    g.update(0.5);
    expect(g.lives).toBe(1);
  });
  it("advances difficulty through time and score with a fixed maximum", () => {
    const g = new BombasGame(() => 0.5);
    g.time = 10;
    const initial = g.pressure;
    g.score = 500;
    expect(g.pressure).toBeGreaterThan(initial);
    const scored = g.pressure;
    g.time += 10;
    expect(g.pressure).toBeGreaterThan(scored);
    g.score = 100000;
    g.time = 100000;
    expect(g.pressure).toBe(140);
    g.update(0.01);
    expect(g.tokens.length).toBeLessThanOrEqual(4);
    expect(g.tokens.every((t) => Math.hypot(t.vx, t.vy) <= 0.305)).toBe(true);
  });
  it("keeps larger pens separate with room for a character between them", () => {
    for (const [w, h] of [
      [1920, 900],
      [800, 500],
      [640, 190],
      [300, 700],
    ]) {
      const pen = bombCornerSize(w, h);
      const body = bombBodyHeight(w, h);
      expect(w - pen.width * 2).toBeGreaterThanOrEqual(body * 0.72 + 11.99);
      expect(h - pen.height * 2).toBeGreaterThanOrEqual(body * 0.96 + 11.99);
    }
  });
  it("blocks free characters at all four pens while allowing the dragged character through", () => {
    for (const [w, h] of [
      [800, 500],
      [640, 210],
      [300, 700],
    ])
      for (let corner = 0; corner < 4; corner++) {
        const g = new BombasGame();
        g.setViewport(w, h);
        g.nextSpawn = 999;
        const right = corner % 2 === 1,
          bottom = corner >= 2;
        const t = {
          id: 1,
          character: 0,
          x: right ? 0.9 : 0.1,
          y: 0.5,
          vx: 0,
          vy: bottom ? 0.5 : -0.5,
          life: 999,
          duration: 999,
        };
        g.tokens = [t];
        for (let i = 0; i < 30; i++) g.update(0.05);
        const size = bombCornerSize(w, h);
        expect(bottom ? t.y < 1 - size.height / h : t.y > size.height / h).toBe(
          true,
        );
        g.dragging = 1;
        t.x = right ? 0.99 : 0.01;
        t.y = bottom ? 0.99 : 0.01;
        g.update(0.01);
        expect(t.x).toBe(right ? 0.99 : 0.01);
      }
  });
  it("keeps delivered characters moving and clears only the wrongly entered pen", () => {
    const g = new BombasGame(() => 0.5);
    let id = 0;
    for (const character of [0, 1, 0, 1, 0]) {
      const t = {
        id: id++,
        character,
        x: 0.5,
        y: 0.5,
        vx: 0,
        vy: 0,
        life: 10,
        duration: 10,
      };
      g.tokens.push(t);
      g.deliver(t.id, character);
    }
    expect(g.captured.map((p) => p.length)).toEqual([3, 2, 0, 0]);
    const otherPoints = g.characterScores[1];
    const captured = g.captured[0][0],
      p = residentPosition(captured, g.time);
    g.nextSpawn = 999;
    g.update(0.37);
    const next = residentPosition(captured, g.time);
    expect(next).not.toEqual(p);
    expect(next.x >= 0 && next.x <= 1 && next.y >= 0 && next.y <= 1).toBe(true);
    g.tokens.push({
      id: id++,
      character: 0,
      x: 0.5,
      y: 0.5,
      vx: 0,
      vy: 0,
      life: 10,
      duration: 10,
    });
    expect(g.deliver(id - 1, 1)).toBe(false);
    const total = g.score;
    g.update(1);
    expect(g.lives).toBe(0);
    expect(g.score).toBe(total - otherPoints);
    expect(g.characterScores[1]).toBe(0);
    expect(g.captured[1]).toHaveLength(0);
    expect(g.captured[0]).toHaveLength(3);
  });
});
describe("Minigame persistence and exclusive rewards", () => {
  it("requires 10000 points for the Buscados ball", () => {
    const p = new ProgressionManager();
    p.beginMinigame("buscados", "easy");
    expect(
      p.recordMinigame({
        game: "buscados",
        difficulty: "easy",
        won: false,
        score: 9999,
        duration: 100,
      }),
    ).toEqual([]);
    expect(p.isBallUnlocked("red")).toBe(false);
    p.beginMinigame("buscados", "easy");
    expect(
      p.recordMinigame({
        game: "buscados",
        difficulty: "easy",
        won: false,
        score: 10000,
        duration: 100,
      }),
    ).toEqual(["red"]);
  });
  it("requires 5000 points for the Bombas ball", () => {
    const p = new ProgressionManager();
    p.beginMinigame("bombas", "easy");
    expect(
      p.recordMinigame({
        game: "bombas",
        difficulty: "easy",
        won: false,
        score: 4999,
        duration: 100,
      }),
    ).toEqual([]);
    expect(p.isBallUnlocked("lilac")).toBe(false);
    p.beginMinigame("bombas", "easy");
    expect(
      p.recordMinigame({
        game: "bombas",
        difficulty: "easy",
        won: false,
        score: 5000,
        duration: 100,
      }),
    ).toEqual(["lilac"]);
  });
  it("preserves the wanted face, token identities, clock and score across rotation and repeated resize", () => {
    let calls = 0;
    const g = new BuscadosGame(() => {
      calls++;
      return 0.4;
    });
    for (let i = 0; i < 30; i++) completeSearch(g);
    const target = g.target,
      round = g.round,
      score = g.score,
      remaining = g.remaining;
    const tokens = [...g.tokens],
      identities = tokens.map((t) => [t.id, t.character]);
    const randomCalls = calls;
    for (const [w, h] of [
      [300, 700],
      [1200, 250],
      [300, 700],
      [300, 700],
    ]) {
      g.setViewport(w, h);
      expect(g.target).toBe(target);
      expect(g.round).toBe(round);
      expect(g.score).toBe(score);
      expect(g.remaining).toBe(remaining);
      expect(calls).toBe(randomCalls);
      expect(g.tokens.map((t) => [t.id, t.character])).toEqual(identities);
      expect(g.tokens.every((t, i) => t === tokens[i])).toBe(true);
      const field = wantedField(w, h);
      for (const t of g.tokens) {
        expect(t.x * w - g.radius).toBeGreaterThanOrEqual(field.x);
        expect(t.x * w + g.radius).toBeLessThanOrEqual(field.x + field.width);
        expect(t.y * h - g.radius).toBeGreaterThanOrEqual(field.y);
        expect(t.y * h + g.radius).toBeLessThanOrEqual(field.y + field.height);
      }
    }
  });
  it("excludes only Adri normal/special in both directions, allowing Pao outfits together", () => {
    const faces = unlockedFaces({ isSkinUnlocked: () => true });
    const exclusions = wantedFaceExclusions(faces);
    for (let target = 0; target < faces.length; target++) {
      const g = new BuscadosGame(
        () => (target + 0.25) / faces.length,
        faces.length,
        exclusions,
      );
      expect(g.target).toBe(target);
      expect(g.tokens.filter((t) => t.character === target)).toHaveLength(1);
      for (const t of g.tokens)
        expect(exclusions[target]).not.toContain(t.character);
      const face = faces[target];
      const paired =
        face.id === "adri" && ["normal", "especial"].includes(face.skin);
      expect(exclusions[target]).toHaveLength(paired ? 4 : 0);
      if (paired)
        expect(
          exclusions[target].every(
            (i) => faces[i].id === face.id && faces[i].skin !== face.skin,
          ),
        ).toBe(true);
    }
  });
  it("unlocks Sota sequentially and awards green once only after Hard", () => {
    const p = new ProgressionManager();
    expect(p.beginMinigame("sota", "hard")).toBe(false);
    for (const difficulty of DIFFICULTIES) {
      expect(p.beginMinigame("sota", difficulty)).toBe(true);
      const rewards = p.recordMinigame({
        game: "sota",
        difficulty,
        won: true,
        score: 40,
        duration: 150,
      });
      expect(rewards).toEqual(difficulty === "hard" ? ["green"] : []);
    }
    expect(p.isBallUnlocked("green")).toBe(true);
    p.beginMinigame("sota", "hard");
    expect(
      p.recordMinigame({
        game: "sota",
        difficulty: "hard",
        won: true,
        score: 40,
        duration: 180,
      }),
    ).toEqual([]);
    expect(p.getMinigameStats().sota.hard.bestTime).toBe(150);
  });
  it("keeps survival score and duration records independent and round trips all new fields", () => {
    const p = new ProgressionManager();
    p.beginMinigame("bombas", "easy");
    expect(
      p.recordMinigame({
        game: "bombas",
        difficulty: "easy",
        won: false,
        score: MINIGAME_CONFIG.bombasRewardScore,
        duration: 100,
      }),
    ).toEqual(["lilac"]);
    p.beginMinigame("bombas", "easy");
    p.recordMinigame({
      game: "bombas",
      difficulty: "easy",
      won: false,
      score: 200,
      duration: 200,
    });
    p.beginMinigame("buscados", "easy");
    expect(
      p.recordMinigame({
        game: "buscados",
        difficulty: "easy",
        won: false,
        score: MINIGAME_CONFIG.buscadosRewardScore,
        duration: 80,
      }),
    ).toEqual(["red"]);
    p.setBallFinish("red");
    const backup = p.exportBackup(),
      other = new ProgressionManager();
    other.importBackup(backup);
    expect(other.getMinigameStats().bombas).toEqual({
      plays: 2,
      bestScore: MINIGAME_CONFIG.bombasRewardScore,
      bestDuration: 200,
    });
    expect(other.getBallFinish()).toBe("red");
    expect(readProgressBackup(backup).minigames?.buscados.bestScore).toBe(
      MINIGAME_CONFIG.buscadosRewardScore,
    );
    other.resetProgress();
    expect(other.getMinigameStats().bombas.plays).toBe(0);
    expect(other.isBallUnlocked("red")).toBe(false);
    expect(other.getBallFinish()).toBe("clear");
  });
  it("accepts legacy saves, rejects invalid statistics and never grants arcade balls for world medals", () => {
    const p = new ProgressionManager();
    expect(
      validateProgress({ selectedCharacter: "rony", worlds: {} }).minigames,
    ).toBeUndefined();
    const stats = p.getMinigameStats();
    stats.bombas.bestScore = Infinity;
    expect(() => validateMinigameStats(stats)).toThrow();
    for (let w = 1; w <= 8; w++)
      for (let l = 1; l <= 4; l++)
        p.recordLevelCompletion(w, l, 10, 100, "rony", {
          fullRun: true,
          deaths: 0,
        });
    expect(p.isBallUnlocked("green")).toBe(false);
    expect(p.isBallUnlocked("red")).toBe(false);
    expect(p.isBallUnlocked("lilac")).toBe(false);
  });
});

function completeSearch(g: BuscadosGame): void {
  g.hit(g.tokens.find((t) => t.character === g.target)!.id);
  g.update(0.5);
}
