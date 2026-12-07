import type {LevelData} from '../LevelTypes';

export const FJORD_MOTION_REVISION='fjord-motion-125-v1';
export const FJORD_PIPE_REVISION='fjord-pipes-window-v1';
export const FJORD_PIPE_SPEEDS=[1.4,-1.8,3] as const;
/** Upgrade old editor saves once; future authored speed changes remain editable. */
export function upgradeFjordMechanics(data:LevelData):boolean {
  if(data.world!==8||data.level!==2||(data.stage!==8&&data.stage!==9))return false;
  if(data.stage===9){
    if(data.properties?.fjordPipeRevision===FJORD_PIPE_REVISION)return false;
    let changed=false;
    for(const object of data.objects){
      const match=/^w8n2e9-rotating-pipe-([0-2])$/.exec(object.id);
      if(!match||object.properties?.subType!=='fjord_pipe')continue;
      object.properties.speed=FJORD_PIPE_SPEEDS[Number(match[1])];
      changed=true;
    }
    if(changed)data.properties={...data.properties,fjordMotionRevision:FJORD_MOTION_REVISION,fjordPipeRevision:FJORD_PIPE_REVISION};
    return changed;
  }
  if(data.properties?.fjordMotionRevision===FJORD_MOTION_REVISION)return false;
  const objects=data.objects.filter(object=>object.properties?.subType==='fjord_stair');
  if(!objects.length)return false;
  for(const object of objects){
    const speed=Number(object.properties!.speed??1);
    if(Number.isFinite(speed))object.properties!.speed=Number((speed*1.25).toFixed(6));
  }
  data.properties={...data.properties,fjordMotionRevision:FJORD_MOTION_REVISION};
  return true;
}
