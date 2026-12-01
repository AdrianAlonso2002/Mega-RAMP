import limits from "../levels/StageTimeLimits.json";
import type { LevelData } from "../levels/LevelTypes";

type StageTiming = {seconds:number;challengeSeconds?:number};
const timings=limits as Record<string,StageTiming>;

/** Explicit per-stage seconds. Custom editor stages can override with bombTimeLimit. */
export function stageTimeLimit(data: LevelData): number {
  const override = Number(data.properties?.bombTimeLimit);
  if (Number.isFinite(override) && override >= 10) return override;
  const entry = timings[`${data.world}_${data.level}_${data.stage}`];
  return entry?.seconds ?? Math.max(60, Number(data.timeLimit) || 60);
}

/** Independent editable stage challenge; absent/zero targets disable the extra celebration. */
export function stageChallengeTime(data:LevelData):number {
  const target=Number(timings[`${data.world}_${data.level}_${data.stage}`]?.challengeSeconds);
  return Number.isFinite(target)&&target>0?target:0;
}

/** Expiry wins before goal/collectible checks; presentation uses simulation time, so pause is safe. */
export class StageClock {
  elapsed = 0;
  private expiredFor: number | null = null;
  private lastWarningSecond=11;
  constructor(public readonly limit: number) {}
  get expired(): boolean { return this.expiredFor !== null; }
  get remaining(): number { return Math.max(0, this.limit-this.elapsed); }
  beatsChallenge(seconds:number):boolean {return !this.expired&&Number.isFinite(seconds)&&seconds>0&&this.elapsed<seconds;}
  reset():void {this.elapsed=0;this.expiredFor=null;this.lastWarningSecond=11;}
  takeWarningSecond():number|null {
    const second=Math.ceil(this.remaining);
    if(this.expired||second<1||second>10||second>=this.lastWarningSecond)return null;
    this.lastWarningSecond=second;return second;
  }
  tick(delta:number): "running"|"expired"|"restart" {
    if (this.expiredFor !== null) {this.expiredFor+=Math.max(0,delta);return this.expiredFor>=1?"restart":"expired";}
    this.elapsed=Math.min(this.limit,this.elapsed+Math.max(0,delta));
    if(this.elapsed>=this.limit){this.expiredFor=0;return "expired";}
    return "running";
  }
}
