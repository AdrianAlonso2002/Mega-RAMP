import type {LevelData} from '../LevelTypes';

/** Shared by gameplay and the editor, including stages already saved in the browser. */
export function sellaGoalWidth(data:LevelData,riverWidth?:number):number {
  if(data.world!==5||data.level!==3)return 2.96;
  if(data.stage===7)return 2.96*1.2;
  if(data.stage!==10)return 2.96;
  if(riverWidth!==undefined)return riverWidth;
  const river=data.objects.find(o=>o.properties?.subType==='asturias_sella_river');
  return Number(river?.properties?.width??24)*Math.max(river?.scale.x??1,river?.scale.z??1);
}

export const CANOE_SCALE=.9;
export const CANOE_PADDLE_X=.94;
export const CANOE_BLADE_REACH=1.1;
export const CANOE_DESCENT_CRUISE=8.5;
export const CANOE_BEND_CRUISE=5.5;
export const CANOE_SAFE_ROCK_SPEED_KMH=10;
export const MEGA_CANOE_MAX_SPEED=100/3.6;
export const MEGA_CANOE_CURRENT_SPEED=60/3.6;
