import * as THREE from 'three';
import type {LevelData,Vector3Data} from '../LevelTypes';

// Legacy authoring coordinates; live launches use the actual saved goal.
export const PINBALL_SLOPE=1.15;
export const pinballHeight=(z:number)=>16+(12-z)*PINBALL_SLOPE;
const REVISION='pinball-gravity-v2';
const MINIMUM_PITCH=70*Math.PI/180;
function tableFrame(data:LevelData){
 const table=data.objects.find(o=>o.id==='w7n4e3-pachinko-table');if(!table)return;
 const points=table.properties?.points as Vector3Data[]|undefined,length=Number(table.properties?.length??64);
 const first=new THREE.Vector3().copy(points?.[0]??{x:0,y:0,z:length/2}),last=new THREE.Vector3().copy(points?.at(-1)??{x:0,y:0,z:-length/2});
 const slope=(last.y-first.y)/(first.z-last.z),rotation=new THREE.Quaternion().setFromEuler(new THREE.Euler(table.rotation.x,table.rotation.y,table.rotation.z));
 const matrix=new THREE.Matrix4().compose(new THREE.Vector3().copy(table.position),rotation,new THREE.Vector3().copy(table.scale));
 return {table,points,first,last,slope,rotation,matrix};
}
export function pinballSurfacePoint(data:LevelData,fraction:number,x=0,offset=0):THREE.Vector3{
 const frame=tableFrame(data);if(!frame)throw Error('Missing pinball table');
 const point=frame.first.clone().lerp(frame.last,fraction);point.x=x;point.applyMatrix4(frame.matrix);
 const normal=new THREE.Vector3(0,1,frame.slope).normalize().applyQuaternion(frame.rotation);
 return point.addScaledVector(normal,offset);
}
/** Rotate the editor's actual table as one solid, preserving its length and lower anchor. */
function upgradePinballIncline(data:LevelData):boolean{
 if(data.world!==7||data.level!==4||data.stage!==3||data.properties?.pinballInclineRevision===REVISION)return false;
 const frame=tableFrame(data);if(!frame||!Number.isFinite(frame.slope))return false;
 const {table,first,slope,matrix}=frame,anchor=first.clone().applyMatrix4(matrix);
 const pitch=table.rotation.x+Math.atan(slope),delta=Math.max(0,MINIMUM_PITCH-pitch);
 table.rotation.x+=delta;
 const rotation=new THREE.Quaternion().setFromEuler(new THREE.Euler(table.rotation.x,table.rotation.y,table.rotation.z));
 const next=new THREE.Matrix4().compose(new THREE.Vector3().copy(table.position),rotation,new THREE.Vector3().copy(table.scale));
 const shift=anchor.clone().sub(first.clone().applyMatrix4(next));table.position.x+=shift.x;table.position.y+=shift.y;table.position.z+=shift.z;next.setPosition(table.position.x,table.position.y,table.position.z);
 const normal=new THREE.Vector3(0,1,slope).normalize().applyQuaternion(rotation),inverse=matrix.clone().invert();
 const place=(point:Vector3Data)=>{
  const local=new THREE.Vector3().copy(point);if(!frame.points)local.applyMatrix4(inverse);
  const surface=first.y-(local.z-first.z)*slope,offset=local.y-surface;
  return local.setY(surface).applyMatrix4(next).addScaledVector(normal,offset);
 };
 for(const object of data.objects){
  if(object===table||!object.id.startsWith('w7n4e3-')||object.id.includes('skyline-'))continue;
  const route=object.properties?.points as Vector3Data[]|undefined;
  if(route){
   const last=route.at(-1)!,move=place(last).sub(new THREE.Vector3().copy(last));
   const lengths=[0];for(let i=1;i<route.length;i++)lengths.push(lengths[i-1]+new THREE.Vector3().copy(route[i]).distanceTo(new THREE.Vector3().copy(route[i-1])));
   for(let i=0;i<route.length;i++){const t=THREE.MathUtils.smootherstep(lengths[i]/(lengths.at(-1)||1),0,1);route[i].x+=move.x*t;route[i].y+=move.y*t;route[i].z+=move.z*t;}
  }else{
   object.position={...place(object.position)};
   if(object.type==='platform'||object.type==='bumper'||object.type==='goal'||object.properties?.subType==='tokyo_flipper')object.rotation.x=table.rotation.x+Math.atan(slope);
  }
 }
 data.properties={...data.properties,pinballInclineRevision:REVISION};return true;
}

/** A level approach with a rounded turn meets the table at its existing side opening. */
function upgradePinballApproach(data:LevelData):boolean{
 if(data.world!==7||data.level!==4||data.stage!==3||data.properties?.pinballApproachRevision==='flat-turn-v2')return false;
 const approach=data.objects.find(o=>o.id==='w7n4e3-pinball-approach');
 const old=approach?.properties?.points as Vector3Data[]|undefined;if(!approach||!old?.length)return false;
 const transform=new THREE.Matrix4().compose(new THREE.Vector3().copy(approach.position),new THREE.Quaternion().setFromEuler(new THREE.Euler(approach.rotation.x,approach.rotation.y,approach.rotation.z)),new THREE.Vector3().copy(approach.scale));
 const end=new THREE.Vector3().copy(old.at(-1)!).applyMatrix4(transform),start=new THREE.Vector3().copy(old[0]).applyMatrix4(transform).setY(end.y);
 const radius=Math.min(3,(end.x-start.x)/2),points:Vector3Data[]=[];
 const addLine=(a:THREE.Vector3,b:THREE.Vector3)=>{const count=Math.max(1,Math.ceil(a.distanceTo(b)/.65));for(let i=points.length?1:0;i<=count;i++)points.push({...a.clone().lerp(b,i/count)});};
 const turnStart=new THREE.Vector3(start.x,end.y,end.z+radius),turnEnd=new THREE.Vector3(start.x+radius,end.y,end.z);
 addLine(start,turnStart);
 for(let i=1;i<=12;i++){const angle=Math.PI+i/12*Math.PI/2;points.push({x:start.x+radius+Math.cos(angle)*radius,y:end.y,z:end.z+radius+Math.sin(angle)*radius});}
 addLine(turnEnd,end);
 const width=Number((approach.properties?.widths as number[]|undefined)?.[0]??3.6);
 approach.position={x:0,y:0,z:0};approach.rotation={x:0,y:0,z:0};approach.scale={x:1,y:1,z:1};
 approach.properties={...approach.properties,points,widths:points.map(()=>width),banks:points.map(()=>0)};
 data.spawn={...points[3],y:end.y+1.05};
 data.properties={...data.properties,pinballApproachRevision:'flat-turn-v2'};return true;
}

export function upgradeTokyoPinball(data:LevelData):boolean{
 const incline=upgradePinballIncline(data);
 return upgradePinballApproach(data)||incline;
}
