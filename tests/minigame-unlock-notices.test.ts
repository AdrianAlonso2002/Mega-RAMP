import { afterEach, it, expect, vi } from "vitest";
import { MinigameSession } from "../src/features/minigames/MinigameSession";
import { ProgressionManager } from "../src/progression/ProgressionManager";
import {
  MINIGAME_CONFIG,
  type MinigameId,
} from "../src/features/minigames/MinigameData";

afterEach(() => vi.unstubAllGlobals());
it.each(['bombas', 'buscados'] as const)('%s celebrates qualifying scores even without a new unlock, never plays lose', (game) => {
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const threshold = game === 'bombas' ? MINIGAME_CONFIG.bombasRewardScore : MINIGAME_CONFIG.buscadosRewardScore;
  for (const score of [0, threshold - 1, threshold, threshold + 1]) {
    const playResult = vi.fn();
    const session = Object.assign(Object.create(MinigameSession.prototype), {
      game, finished: false, raf: 0, cancelDrag: vi.fn(),
      // Ball already unlocked: a qualifying score still deserves the win sound.
      progress: { recordMinigame: vi.fn(() => []) },
      audio: { playResult }, controller: new AbortController(),
      root: { querySelector: () => ({ addEventListener: vi.fn() }) },
      dialog: vi.fn(), [game]: { time: 20, score },
    });
    session.finish(false);
    if (score >= threshold) expect(playResult).toHaveBeenCalledExactlyOnceWith('win');
    else expect(playResult).not.toHaveBeenCalled();
    session.finish(false);
    expect(playResult.mock.calls.length).toBe(score >= threshold ? 1 : 0);
  }
});
it.each([
  ["sota", "green", 40],
  ["bombas", "lilac", MINIGAME_CONFIG.bombasRewardScore],
  ["buscados", "red", MINIGAME_CONFIG.buscadosRewardScore],
] as const)(
  "announces and persists the %s ball only on its first unlock",
  (game, finish, score) => {
    const saved = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
    });
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    const progress = new ProgressionManager();
    for (const difficulty of ["easy", "medium"] as const) {
      progress.beginMinigame("sota", difficulty);
      progress.recordMinigame({
        game: "sota",
        difficulty,
        score: 40,
        duration: 20,
        won: true,
      });
    }
    const playGoal = vi.fn(),
      playClick = vi.fn();
    const session = () => {
      progress.beginMinigame(game, "hard");
      const dialog = vi.fn(),
        value = Object.create(MinigameSession.prototype);
      Object.assign(value, {
        game: game as MinigameId,
        difficulty: "hard",
        finished: false,
        cancelDrag: vi.fn(),
        raf: 0,
        progress,
        audio: { playGoal, playClick,playResult:vi.fn() },
        controller: new AbortController(),
        root: { querySelector: () => ({ addEventListener: vi.fn() }) },
        dialog,
        sota: game === "sota" ? { time: 20, cardsPlayed: score } : undefined,
        bombas: game === "bombas" ? { time: 20, score } : undefined,
        buscados: game === "buscados" ? { time: 20, score } : undefined,
      });
      value.finish(game === "sota");
      return { value, dialog };
    };
    const first = session();
    expect(first.dialog.mock.calls[0][1]).toContain(
      `data-ball-reward="${finish}"`,
    );
    expect(playGoal).toHaveBeenCalledOnce();
    expect(progress.isBallUnlocked(finish)).toBe(true);
    first.value.finish(true);
    expect(first.dialog).toHaveBeenCalledOnce();
    expect(new ProgressionManager().isBallUnlocked(finish)).toBe(true);
    const second = session();
    expect(second.dialog.mock.calls[0][1]).not.toContain("data-ball-reward");
  },
);
