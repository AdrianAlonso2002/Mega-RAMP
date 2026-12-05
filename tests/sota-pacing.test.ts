import { describe, expect, it } from "vitest";
import {
  SotaGame,
  SOTA_DEAL_SECONDS,
  SOTA_COLLECT_SECONDS,
} from "../src/features/minigames/SotaGame";
import {
  DIFFICULTIES,
  MINIGAME_CONFIG,
} from "../src/features/minigames/MinigameData";
const card = (rank: number, character = 0) => ({ rank, character });

describe("Sota suspense and obligation grace", () => {
  it.each([
    ['easy',[3,3,3],[1,1,1]],['medium',[2,2,2],[2,2,2]],
    ['hard',[1,2,2],[3,2,2]],['impossible',[0,1,1],[4,3,3]],
  ] as const)('fixes the opening figures in %s without duplicate cards or unbalanced hand sizes',(difficulty,player,rival)=>{
    for(let seed=1;seed<=50;seed++){
      let state=seed;const random=()=>((state=(state*1664525+1013904223)>>>0)/2**32);
      const g=new SotaGame(difficulty,random);
      expect(g.hands.map(hand=>hand.length)).toEqual([20,20]);
      expect(new Set(g.hands.flat().map(card=>card.rank+':'+card.character)).size).toBe(40);
      for(const [side,counts]of [player,rival].entries())
        expect([10,11,12].map(rank=>g.hands[side].filter(card=>card.rank===rank).length)).toEqual(counts);
    }
  });
  it('unlocks dealing as soon as collection arrives and counts every successful deal',()=>{
    const g=new SotaGame('easy',()=>.99);
    g.pile=[card(2),card(2,1)];g.slap(0);g.update(2.01);
    expect(g.draw(0)).toBe(false);expect(g.cardsPlayed).toBe(0);
    g.update(SOTA_COLLECT_SECONDS+.001);
    expect(g.draw(1)).toBe(false);
    expect(g.draw(0)).toBe(true);expect(g.cardsPlayed).toBe(1);
    expect(g.draw(g.turn)).toBe(false);expect(g.cardsPlayed).toBe(1);
    g.time+=SOTA_DEAL_SECONDS+.001;
    expect(g.draw(g.turn)).toBe(true);expect(g.cardsPlayed).toBe(2);
  });
  it("does not let a delayed frame award a rival palm scheduled after collection", () => {
    const g = new SotaGame("hard");
    g.pile = [card(4), card(4, 1)];
    g.pending = { owner: 0, at: 1 };
    Object.assign(g, { slapAt: 1.02 });
    g.update(1.03);
    expect(g.reveal).toBeNull();
    expect(g.collecting?.recipient).toBe(0);
  });
  it("leaves the completed obligation on the table for a second after arrival, even with no hand left", () => {
    const g = new SotaGame("easy", () => 0.99);
    g.hands = [
      [card(11), card(7)],
      [card(5), card(5, 1)],
    ];
    g.draw(0);
    g.time += 0.3;
    g.draw(1);
    g.time += 0.3;
    g.draw(1);
    const cards = g.pile.length;
    g.update(SOTA_DEAL_SECONDS + 0.99);
    expect(g.pile).toHaveLength(cards);
    expect(g.collecting).toBeNull();
    expect(g.draw(1)).toBe(false);
    expect(g.slap(0)).toBe(true);
    expect(g.pending).toBeNull();
    expect(g.message).toBe("¡Has palmeado!");
  });
  it.each([0, 1] as const)(
    "shows side %s, then the result after one second, then gathers after another",
    (side) => {
      const g = new SotaGame("easy");
      g.pile = [card(3), card(3, 1)];
      g.slap(side);
      expect(g.message).toBe(
        side === 0 ? "¡Has palmeado!" : "¡El rival ha palmeado!",
      );
      expect(g.reveal?.resolved).toBe(false);
      g.update(0.99);
      expect(g.reveal?.resolved).toBe(false);
      expect(g.collecting).toBeNull();
      g.update(0.02);
      expect(g.reveal?.resolved).toBe(true);
      expect(g.message).toContain("BIEN");
      g.update(0.98);
      expect(g.collecting).toBeNull();
      expect(g.draw(side)).toBe(false);
      g.update(0.02);
      expect(g.collecting?.recipient).toBe(side);
      g.update(SOTA_COLLECT_SECONDS + 0.01);
      expect(g.turn).toBe(side);
      expect(g.pile).toHaveLength(0);
    },
  );
  it("does not reveal an incorrect palm through its initial message", () => {
    const g = new SotaGame("easy");
    g.pile = [card(10), card(11, 1)];
    g.slap(0);
    expect(g.message).not.toContain("MAL");
    g.update(1.01);
    expect(g.message).toContain("MAL");
  });
});

describe("Sota variable opponent", () => {
  it.each(DIFFICULTIES)(
    "varies %s dealing time and card motion within its configured limits",
    (difficulty) => {
      let seed = 71;
      const random = () =>
        (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
      const timings: number[] = [],
        tilts = new Set<number>(),
        rules = MINIGAME_CONFIG.sota[difficulty];
      for (let i = 0; i < 30; i++) {
        const g = new SotaGame(difficulty, random);
        g.hands = [
          [card(4), card(7)],
          [card(6), card(2)],
        ];
        g.draw(0);
        for (let step = 0; step < 300 && g.lastDrawer !== 1; step++)
          g.update(0.01);
        expect(g.lastDrawer).toBe(1);
        expect(g.time).toBeGreaterThanOrEqual(rules.drawMin - 0.001);
        expect(g.time).toBeLessThanOrEqual(
          rules.drawMax + rules.hesitationMax + 0.011,
        );
        timings.push(g.time);
        tilts.add(g.dealTilt);
      }
      expect(Math.max(...timings) - Math.min(...timings)).toBeGreaterThan(0.04);
      expect(tilts.size).toBeGreaterThan(20);
    },
  );
  it("raises real-pair recognition by difficulty and allows rare court-card mistakes on every difficulty", () => {
    let seed = 123;
    const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    const rates: number[] = [];
    for (const difficulty of DIFFICULTIES) {
      let palms = 0;
      for (let i = 0; i < 400; i++) {
        const g = new SotaGame(difficulty, random);
        g.hands = [
          [card(5), card(7)],
          [card(2), card(3)],
        ];
        g.pile = [card(5, 1)];
        g.draw(0);
        g.update(2);
        if (g.reveal?.side === 1) palms++;
      }
      rates.push(palms / 400);
      const mistaken = new SotaGame(difficulty, () => 0);
      mistaken.hands = [[card(10), card(7)], [card(2)]];
      mistaken.pile = [card(11, 1)];
      mistaken.draw(0);
      mistaken.update(2);
      expect(mistaken.reveal?.correct).toBe(false);
      expect(
        MINIGAME_CONFIG.sota[difficulty].reactionMin,
      ).toBeGreaterThanOrEqual(0.18);
    }
    expect(rates[0]).toBeLessThan(0.2);
    for (let i = 1; i < rates.length; i++)
      expect(rates[i]).toBeGreaterThan(rates[i - 1]);
  });
});
