import type {LevelData,Vector3Data} from '../LevelTypes';

const REVISION='fjord-crossings-clearance-v1';
/** One-time height-only repair, shared by authored saves, gameplay and project publishing. */
export function upgradeFjordCrossings(data:LevelData):boolean {
  if(data.world!==8||data.level!==2||(data.stage!==1&&data.stage!==6)||data.properties?.fjordCrossingRevision===REVISION)return false;
  const suffix=data.stage===1?'landing-curve':'loop-exit';
  const route=data.objects.find(o=>o.id===`w8n2e${data.stage}-${suffix}`);
  const points=route?.properties?.points as Vector3Data[]|undefined;
  if(!route||!points||points.length<2)return false;
  const start=data.stage===1 ? .28 : .65,end=data.stage===1 ? .62 : .87;
  const offsets=points.map((_,i)=>{
    const t=Math.max(0,Math.min(1,(i/(points.length-1)-start)/(end-start)));
    return 3.5*t*t*(3-2*t);
  });
  // Place rewards and the goal on the same route branch before changing its height.
  for(const object of data.objects){
    if(object.type!=='goal'&&object.type!=='collectible')continue;
    const x=(object.position.x-route.position.x)/route.scale.x,z=(object.position.z-route.position.z)/route.scale.z;
    let best=Infinity,offset=0;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
      const distance=(x-a.x-dx*t)**2+(z-a.z-dz*t)**2;
      if(distance<best){best=distance;offset=offsets[i-1]+(offsets[i]-offsets[i-1])*t;}
    }
    if(best<4)object.position.y+=offset*route.scale.y;
  }
  points.forEach((point,i)=>{point.y+=offsets[i];});
  data.properties={...data.properties,fjordCrossingRevision:REVISION};
  return true;
}
