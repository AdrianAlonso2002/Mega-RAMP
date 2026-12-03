import config from "../config/music.json";
/** Paths are public assets, resolved through Vite's deployment base by AudioManager. */
export function musicFileForId(id: string): string | null {
  const level = /^level_([1-8])_([1-4])$/.exec(id);
  const table: Record<string, string | null> = level
    ? config.levels
    : config.minigames;
  const key = level ? `M${level[1]}-N${level[2]}` : id.replace(/^mini_/, "");
  const file = table[key];
  return typeof file === "string" && file.trim() ? file.trim() : null;
}
