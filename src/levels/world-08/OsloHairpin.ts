import type {LevelData,Vector3Data} from '../LevelTypes';

const REVISION='oslo-hairpin-climb-v2';
/** Spread the same ascent around the existing tight turn, without changing its footprint. */
export function upgradeOsloHairpin(data:LevelData):boolean {
  if(data.world!==8||data.level!==3||data.stage!==2||data.properties?.osloHairpinRevision===REVISION)return false;
  const route=data.objects.find(o=>o.id==='w8n3e2-opera-double-hairpin'),points=route?.properties?.points as Vector3Data[]|undefined;
  if(!route||!points?.length)return false;
  const nearest=(target:Vector3Data)=>{
    let index=0,distance=Infinity;
    points.forEach((point,i)=>{const d=(point.x-target.x)**2+(point.y-target.y)**2+(point.z-target.z)**2;if(d<distance){distance=d;index=i;}});
    return index;
  };
  const start=nearest({x:61,y:24,z:-28}),end=nearest({x:53,y:32,z:-20});
  if(end<=start+2)return false;
  const lengths=[0];
  for(let i=start+1;i<=end;i++)lengths.push(lengths.at(-1)!+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z));
  const total=lengths.at(-1)!;
  if(total<1)return false;
  const offsets=points.map(()=>0),bottom=points[start].y,top=points[end].y;
  for(let i=start;i<=end;i++){
    const t=lengths[i-start]/total;
    const smooth=t*t*(3-2*t),steep=t-Math.sin(t*Math.PI*2)/(Math.PI*2);
    offsets[i]=bottom+(top-bottom)*(smooth+steep)*.5-points[i].y;
  }
  // Keep pickups at their original clearance over the edited surface.
  for(const object of data.objects){
    if(object.type!=='collectible'&&object.type!=='goal')continue;
    const x=(object.position.x-route.position.x)/route.scale.x,z=(object.position.z-route.position.z)/route.scale.z;
    let best=Infinity,offset=0;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
      const d=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;
      if(d<best){best=d;offset=offsets[i-1]+(offsets[i]-offsets[i-1])*t;}
    }
    if(best<4)object.position.y+=offset*route.scale.y;
  }
  points.forEach((point,i)=>{point.y+=offsets[i];});
  data.properties={...data.properties,osloHairpinRevision:REVISION};
  return true;
}
