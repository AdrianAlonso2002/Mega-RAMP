import { describe, expect, it } from "vitest";
import {
  SotaGame,
  SOTA_SLAP_SECONDS,
  SOTA_COLLECT_SECONDS,
} from "../src/features/minigames/SotaGame";
import {
  BuscadosGame,
  bombBodyHeight,
} from "../src/features/minigames/ArcadeGames";
describe("Sota collection locks", () => {
  it.each([0, 1] as const)(
    "animates a slap award to side %s before allowing another deal",
    (side) => {
      const g = new SotaGame("easy", () => 0.99);
      g.pile = [
        { rank: 2, character: 0 },
        { rank: 2, character: 1 },
      ];
      const before = g.hands[side].length;
      g.slap(side);
      g.update(SOTA_SLAP_SECONDS + 0.01);
      expect(g.collecting?.recipient).toBe(side);
      expect(g.hands[side]).toHaveLength(before);
      expect(g.draw(0)).toBe(false);
      expect(g.draw(1)).toBe(false);
      expect(g.slap(0)).toBe(false);
      g.update(SOTA_COLLECT_SECONDS + 0.01);
      expect(g.collecting).toBeNull();
      expect(g.pile).toHaveLength(0);
      expect(g.hands[side]).toHaveLength(before + 2);
      expect(g.turn).toBe(side);
    },
  );
  it("also animates obligation captures and only declares victory after arrival", () => {
    const g = new SotaGame("easy");
    g.hands = [[{ rank: 4, character: 0 }], []];
    g.pile = [
      { rank: 10, character: 0 },
      { rank: 3, character: 1 },
    ];
    g.pending = { owner: 0, at: 0 };
    g.update(0.01);
    expect(g.collecting?.recipient).toBe(0);
    expect(g.winner).toBeNull();
    g.update(SOTA_COLLECT_SECONDS + 0.01);
    expect(g.winner).toBe(0);
    expect(g.hands[0]).toHaveLength(3);
  });
});
describe("Buscados and mobile proportions", () => {
  it("caps accumulated time at sixty seconds", () => {
    const g = new BuscadosGame();
    for (let i = 0; i < 20; i++) completeSearch(g);
    expect(g.remaining).toBe(60);
  });
  it("raises consecutive miss penalties by 1.5 and resets them after a correct face", () => {
    const g = new BuscadosGame();
    g.remaining = 60;
    const wrong = () =>
      g.tokens.find((t) => t.character !== g.target && !g.reactions.has(t.id))!
        .id;
    for (const penalty of [4, 6, 9, 14]) {
      const before = g.remaining;
      g.hit(wrong());
      expect(g.lastPenalty).toBe(penalty);
      expect(g.remaining).toBe(before - penalty);
    }
    completeSearch(g);
    g.hit(wrong());
    expect(g.lastPenalty).toBe(4);
  });
  it("reduces moving characters on short horizontal screens without enlarging desktop ones", () => {
    expect(bombBodyHeight(1366, 600)).toBe(86);
    expect(bombBodyHeight(780, 300)).toBeCloseTo(51);
    expect(bombBodyHeight(568, 220)).toBeCloseTo(37.4);
  });
});

function completeSearch(g: BuscadosGame): void {
  g.hit(g.tokens.find((t) => t.character === g.target)!.id);
  g.update(0.5);
}
