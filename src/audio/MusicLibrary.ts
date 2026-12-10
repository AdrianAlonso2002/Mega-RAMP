import files from 'virtual:music-files';
let catalog=files;
export function availableMusicFiles():readonly string[]{return catalog;}
if(import.meta.hot)import.meta.hot.accept('virtual:music-files',module=>{if(module)catalog=module.default;});
import config from "../config/music.json";
import type {LevelData} from '../levels/LevelTypes';
/** Paths are public assets, resolved through Vite's deployment base by AudioManager. */
export function musicFileForId(id: string): string | null {
  if(id.startsWith('file:')){const path=id.slice(5);return catalog.includes(path)?path:null;}
  if(id==='stage_collectibles')return config.specialStages?.collectibles??null;
  const level = /^level_([1-8])_([1-4])$/.exec(id);
  const table: Record<string, string | null> = level
    ? config.levels
    : config.minigames;
  const key = level ? `M${level[1]}-N${level[2]}` : id.replace(/^mini_/, "");
  const file = table[key];
  return typeof file === "string" && file.trim() ? file.trim() : null;
}

/** Explicit editor choices win; E5 otherwise gets the shared collectible theme. */
export function musicIdForStage(data:Pick<LevelData,'world'|'level'|'stage'|'musicTrack'|'properties'>):string{
  const level=`level_${data.world||1}_${data.level||1}`,track=data.musicTrack;
  if(track&&(data.properties?.musicOverride===true||track.startsWith('file:')))return track;
  if(data.stage===5&&musicFileForId('stage_collectibles'))return 'stage_collectibles';
  return track&&!musicFileForId(level)?track:level;
}
