import type {MinigameStats,MinigameBall} from '../features/minigames/MinigameData';
import type {Medal, BallFinish} from '../features/rewards/Medals';
export interface StageProgress {
  completed: boolean;
  bestTime: number | null;
  collectibles: number;
  /** Persistent unique prizes, including collections on alternative routes and failed runs. */
  collectedIds?: string[];
}

export interface LevelRecord {
  completed: boolean;
  bestTime: number | null;
  totalCollectibles: number;
  completedCharacters: string[];
  clearCount: number;
  medals?: Medal[];
}

export interface GameProgress {
  /** Optional in legacy saves; only literal true enables development controls. */
  admin?: boolean;
  minigames?: MinigameStats;
  minigameRewards?:MinigameBall[];
  selectedCharacter: string;
  ballFinish?: BallFinish;
  characterSkins?: Record<string, string>;
  announcedSkinRewards?: string[];
  worlds: Record<
    string,
    Record<
      string,
      Record<string, StageProgress>
    >
  >;
  levelRecords?: Record<
    string,
    LevelRecord
  >;
}

export interface SkinReward {characterId:string;skinId:string}
