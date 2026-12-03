import config from "../../config/minigames.json";
export { config as MINIGAME_CONFIG };
export const DIFFICULTIES = ["easy", "medium", "hard", "impossible"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const MINIGAME_BALLS = ["green", "lilac", "red"] as const;
export type MinigameBall = (typeof MINIGAME_BALLS)[number];
export type MinigameId = "sota" | "bombas" | "buscados";
export const DIFFICULTY_NAMES: Record<Difficulty, string> = {
  easy: "Fácil",
  medium: "Medio",
  hard: "Difícil",
  impossible: "Imposible",
};
export const MINI_CHARACTERS = ["rony", "adri", "misi", "pao"] as const;
export interface MiniRecord {
  plays: number;
  bestScore: number;
  bestDuration: number;
}
export interface SotaRecord {
  plays: number;
  wins: number;
  bestTime: number | null;
}
export interface MinigameStats {
  sota: Record<Difficulty, SotaRecord>;
  bombas: MiniRecord;
  buscados: MiniRecord;
}
export interface MiniResult {
  game: MinigameId;
  difficulty: Difficulty;
  won: boolean;
  score: number;
  duration: number;
}
export function newMinigameStats(): MinigameStats {
  return {
    sota: Object.fromEntries(
      DIFFICULTIES.map((d) => [d, { plays: 0, wins: 0, bestTime: null }]),
    ) as Record<Difficulty, SotaRecord>,
    bombas: { plays: 0, bestScore: 0, bestDuration: 0 },
    buscados: { plays: 0, bestScore: 0, bestDuration: 0 },
  };
}
/** Copy only known, finite fields. Legacy saves have no minigame statistics. */
export function validateMinigameStats(value: unknown): MinigameStats {
  const out = newMinigameStats();
  if (value === undefined) return out;
  const obj = (v: unknown): Record<string, unknown> => {
    if (!v || typeof v !== "object" || Array.isArray(v))
      throw Error("Estadísticas de minijuegos no válidas.");
    return v as Record<string, unknown>;
  };
  const n = (v: unknown, integer = true): number => {
    if (
      typeof v !== "number" ||
      !Number.isFinite(v) ||
      v < 0 ||
      v > 1e9 ||
      (integer && !Number.isInteger(v))
    )
      throw Error("Estadísticas de minijuegos no válidas.");
    return v;
  };
  const input = obj(value),
    sota = obj(input.sota);
  for (const d of DIFFICULTIES) {
    const r = obj(sota[d]);
    out.sota[d] = {
      plays: n(r.plays),
      wins: n(r.wins),
      bestTime: r.bestTime === null ? null : n(r.bestTime, false),
    };
    if (out.sota[d].wins > out.sota[d].plays)
      throw Error("Victorias no válidas.");
  }
  for (const id of ["bombas", "buscados"] as const) {
    const r = obj(input[id]);
    out[id] = {
      plays: n(r.plays),
      bestScore: n(r.bestScore),
      bestDuration: n(r.bestDuration, false),
    };
  }
  return out;
}
export function miniBallUnlocked(
  stats: MinigameStats,
  finish: string,
): boolean {
  return finish === "green"
    ? stats.sota.hard.wins > 0
    : finish === "lilac"
      ? stats.bombas.bestScore >= config.bombasRewardScore
      : finish === "red"
        ? stats.buscados.bestScore >= config.buscadosRewardScore
        : false;
}
export function miniBallHint(finish: string): string {
  return finish === "green"
    ? "Gana en Sota · Difícil"
    : finish === "lilac"
      ? `Consigue ${config.bombasRewardScore} puntos en Bombas`
      : `Consigue ${config.buscadosRewardScore} puntos en Buscados`;
}
