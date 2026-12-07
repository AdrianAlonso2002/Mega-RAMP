import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { afterEach,beforeAll,describe,expect,it,vi } from 'vitest';
import { LevelBuilder } from '../src/levels/LevelBuilder';
import { LevelLoader } from '../src/levels/LevelLoader';
import type { LevelObjectData } from '../src/levels/LevelTypes';
import { WORLD_07_LEVEL_04_STAGES as stages } from '../src/levels/world-07/level-04-stages';
import { createTokyoModel,previewTokyoModel } from '../src/levels/world-07/TokyoModels';
import { CHAIN_DELAY,TOKYO_BUDGETS,TOKYO_DECORATIONS,TOKYO_NAMES,tokyoChainAngle,tokyoChainPeriod,tokyoPedestrianPose,tokyoPulsePose } from '../src/levels/world-07/TokyoRoutes';
import {pinballSurfacePoint} from '../src/levels/world-07/PinballLayout';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { CHARACTERS } from '../src/player/Characters';
import { Player } from '../src/player/Player';
import { SpriteTextures } from '../src/rendering/SpriteTextures';
import { disposeStageResources } from '../src/rendering/StageResources';
import { expectSavedLayoutToSurvive } from "./helpers/saved-layout-contract";
vi.mock('@dimforge/rapier3d-compat',async()=>{const path='../node_modules/@dimforge/rapier3d-compat/rapier.es.js';return import(path);});
beforeAll(async()=>{await RAPIER.init({});vi.spyOn(SpriteTextures,'getCharacterTexture').mockReturnValue(new THREE.Texture());vi.spyOn(SpriteTextures,'getSphereTexture').mockReturnValue(new THREE.CanvasTexture({width:1,height:1} as HTMLCanvasElement));});
afterEach(()=>vi.unstubAllGlobals());
function documentStub(){const gradient={addColorStop:()=>{}},ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='measureText'?()=>({width:100}):()=>{}});vi.stubGlobal('document',{createElement:()=>({width:128,height:128,getContext:()=>ctx})});}
async function fixture(stage:number,withoutFlippers=false,character=0,withoutRotors=false){documentStub();const physics=new PhysicsWorld();await physics.waitForReady();const data=structuredClone(stages[stage]);if(withoutFlippers)data.objects=data.objects.filter(o=>o.properties?.subType!=='tokyo_flipper');if(withoutRotors)data.objects=data.objects.filter(o=>o.properties?.subType!=='nara_rotor');const scene=new LevelBuilder().build(data,physics,'dragon_ball'),player=new Player(CHARACTERS[character],physics,scene.spawnPoint),camera=new THREE.PerspectiveCamera();player.respawn();
 let elapsed=0;const step=(dt=1/60,input={horizontal:0,vertical:0})=>{elapsed+=dt;const motion=scene.tokyo?.update(dt,player,input,camera)??scene.nara?.update(dt,player,input,camera);if(!motion)player.update(dt,input,camera);scene.update(dt,false,player.getPosition(),player);physics.step(dt);};
 return {data,scene,physics,player,camera,step,get time(){return elapsed;},dispose:()=>{scene.destroy();player.destroy();physics.getWorld()?.free();}};
}
describe('Tokyo courses and native mechanisms',()=>{
 it.each([6,7,8])('replaces legacy E%i challenge geometry once and preserves custom editor objects',stage=>{
expectSavedLayoutToSurvive(stages[stage]);
  });
 it('has only one connected vending route, with sideways turns and diagonal transfers',async()=>{const paths=stages[6].objects.filter(o=>o.properties?.subType==='tokyo_path');expect(paths).toHaveLength(1);const route=paths[0].properties!.points as {x:number;y:number;z:number}[];expect(Math.max(...route.map(p=>p.z))-Math.min(...route.map(p=>p.z))).toBeGreaterThan(20);const f=await fixture(6,false,0,true);try{f.player.teleportTo(route[0].x,route[0].y+1.05,route[0].z);let index=1,won=false;for(let frame=0;frame<9000;frame++){const p=f.player.getPosition();while(index<route.length-1&&Math.hypot(route[index].x-p.x,route[index].z-p.z)<.5)index++;const target=route[index],dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz)||1;f.player.setLinearVelocity({x:dx/d*3,y:f.player.linvel().y,z:dz/d*3});f.step();expect(f.player.getPosition().y).toBeGreaterThan(target.y-2);if(index===route.length-1&&d<1){won=true;break;}}expect(won).toBe(true);}finally{f.dispose();}});
 it('opens chained tiles one by one, holds each flat for one second and snaps upright',()=>{expect(tokyoChainAngle(0,0,12)).toBeCloseTo(Math.PI/2);expect(tokyoChainAngle(2,0,12)).toBe(0);expect(tokyoChainAngle(2.75,0,12)).toBe(0);expect(tokyoChainAngle(2.97,0,12)).toBeCloseTo(Math.PI/2);expect(tokyoChainAngle(2,3,12)).toBeGreaterThan(.3);const tiles=stages[7].objects.filter(o=>o.properties?.chain);expect(tiles).toHaveLength(32);expect(tiles.every(o=>o.properties?.tokyoAction==='tile'&&!o.properties.restDock)).toBe(true);expect(tiles.filter(o=>o.id.includes('return-tile'))).toHaveLength(20);});
 it('can follow both complete opening waves, including the longer return bridge, with native collisions',async()=>{const f=await fixture(7);try{
  const walk=(points:{x:number;y:number;z:number}[])=>{let index=0;for(let frame=0;frame<9000;frame++){const p=f.player.getPosition();while(index<points.length-1&&Math.hypot(points[index].x-p.x,points[index].z-p.z)<.45)index++;const t=points[index],dx=t.x-p.x,dz=t.z-p.z,d=Math.hypot(dx,dz)||1;if(index===points.length-1&&d<.12){f.player.setLinearVelocity({x:0,y:f.player.linvel().y,z:0});return;}f.player.setLinearVelocity({x:dx/d*4,y:f.player.linvel().y,z:dz/d*4});f.step();expect(f.player.getPosition().y).toBeGreaterThan(21);}throw Error('Could not reach the next bridge');};
  const arrival=stages[7].objects.find(o=>o.id==='w7n4e7-capsule-arrival')!.properties!.points as {x:number;y:number;z:number}[];walk([...arrival.filter(p=>p.x<-31),{x:-31,y:23,z:-10}]);
  const cross=(count:number,offset:number,lane:number,direction:number,end:number)=>{const period=tokyoChainPeriod(count);let started=false;for(let frame=0;frame<1500;frame++){const phase=((f.time-offset)%period+period)%period;if(phase>=1.58&&phase<1.66){started=true;break;}f.player.setLinearVelocity({x:0,y:f.player.linvel().y,z:0});f.step();expect(f.player.getPosition().y).toBeGreaterThan(21);}expect(started).toBe(true);let crossed=false;for(let frame=0;frame<1000;frame++){const p=f.player.getPosition();if(direction*(p.x-end)>=0){crossed=true;break;}f.player.setLinearVelocity({x:direction*3/CHAIN_DELAY,y:f.player.linvel().y,z:(lane-p.z)*4});f.step();expect(f.player.getPosition().y,`chain ${count}, ${JSON.stringify(p)}`).toBeGreaterThan(21);}expect(crossed).toBe(true);};
  cross(12,0,-10,1,6.2);walk([{x:12,y:23,z:-10},{x:12,y:23,z:0},{x:6.8,y:23,z:0}]);cross(20,2,0,-1,-54.2);walk([{x:-59.7,y:23,z:0}]);expect(f.player.getPosition().distanceTo(f.scene.goal!.position)).toBeLessThan(1.6);
 }finally{f.dispose();}},15000);
 it('runs one fast neon car per bowl, keeps tyre smoke buffers and knocks the player hard',async()=>{const cars=stages[8].objects.filter(o=>o.properties?.subType==='tokyo_car');expect(cars).toHaveLength(3);expect(cars.map(o=>o.properties!.color)).toEqual([0x39ff52,0x22bfff,0xff32bc]);expect(cars.every(o=>Math.abs(Number(o.properties!.speed))>=3)).toBe(true);const f=await fixture(8);try{const car=f.scene.group.getObjectByName('tokyo-car')!,smoke=car.getObjectByName('tokyo-tyre-smoke') as THREE.Points,buffer=smoke.geometry.getAttribute('position'),point=car.localToWorld(new THREE.Vector3(1.4,.8,0));f.player.teleportTo(point.x,point.y,point.z);f.step();expect(Math.hypot(f.player.linvel().x,f.player.linvel().z)).toBeGreaterThan(25);expect(f.player.linvel().y).toBeGreaterThan(9);for(let i=0;i<30;i++)f.step();expect(smoke.geometry.getAttribute('position')).toBe(buffer);}finally{f.dispose();}});
 it('articulates the kaiju and fires an upward decorative atomic ray without creating colliders',async()=>{const f=await fixture(9);try{const monster=f.scene.group.getObjectByName('tokyo-godzilla')!,head=monster.getObjectByName('kaiju-head')!,ray=monster.getObjectByName('kaiju-ray')!,obj=stages[9].objects.find(o=>o.properties?.subType==='tokyo_godzilla')!,bodies=f.physics.getWorld()!.bodies.len(),vertices:THREE.BufferAttribute[]=[];monster.traverse(o=>{if(o instanceof THREE.Mesh)vertices.push(o.geometry.getAttribute('position') as THREE.BufferAttribute);});expect(vertices.reduce((sum,a)=>sum+a.count,0)).toBeGreaterThan(10000);previewTokyoModel(obj,monster,0);expect(ray.visible).toBe(false);previewTokyoModel(obj,monster,9);monster.updateWorldMatrix(true,true);expect(head.rotation.x).toBeGreaterThan(1);expect(ray.visible).toBe(true);expect(new THREE.Vector3(0,0,-1).applyQuaternion(ray.getWorldQuaternion(new THREE.Quaternion())).y).toBeGreaterThan(.9);expect(f.physics.getWorld()!.bodies.len()).toBe(bodies);previewTokyoModel(obj,monster,14);expect(ray.visible).toBe(false);expect(vertices.every(a=>Array.from(a.array).every(Number.isFinite))).toBe(true);}finally{f.dispose();}});
 it("preserves editor-authored layouts: updates older arcade saves while retaining custom objects and applying the migration only once",()=>{ for(const stage of [4,5,6,7])expectSavedLayoutToSurvive(stages[stage]); });
 it('gives neighbouring walls visibly different speeds and arranges twenty prizes as a symmetrical torii',()=>{const gates=stages[4].objects.filter(o=>o.properties?.tokyoAction==='gate'),speeds=gates.map(o=>Number(o.properties!.speed));expect(new Set(speeds).size).toBeGreaterThan(5);expect(Math.max(...speeds)/Math.min(...speeds)).toBeGreaterThan(4);for(let i=1;i<speeds.length;i++)expect(speeds[i]).not.toBe(speeds[i-1]);const prizes=stages[5].objects.filter(o=>o.type==='collectible');expect(prizes).toHaveLength(20);for(const p of prizes)expect(prizes.some(q=>q.position.x===-p.position.x&&q.position.z===p.position.z)).toBe(true);expect(prizes.filter(o=>o.position.z===-7)).toHaveLength(5);expect(prizes.filter(o=>o.position.z>=-2&&Math.abs(o.position.x)===8)).toHaveLength(8);});
 it.each([[-1,-1],[-1,1],[1,-1],[1,1]])('grabs and lifts the actual ball at tray corner %j,%j',async(sx,sz)=>{const f=await fixture(2);try{f.player.teleportTo(sx*10.95,11.1,sz*10.95);for(let i=0;i<95;i++)f.step(1/60,{horizontal:sx,vertical:-sz});for(let i=0;i<190;i++)f.step();expect(f.player.isInVehicle()).toBe(true);expect(f.player.getPosition().y).toBeGreaterThan(23);expect(Math.abs(f.player.getPosition().x)).toBeGreaterThan(10.5);expect(Math.abs(f.player.getPosition().z)).toBeGreaterThan(10.5);}finally{f.dispose();}});
 it.each([0,1,2,3].flatMap(character=>[30,60,120].map(fps=>[character,fps])))('gravity defeats uphill input for character %i at %i FPS',async(character,fps)=>{
 const f=await fixture(3,true,character);try{
  const start=pinballSurfacePoint(f.data,.5,0,.8);f.player.teleportTo(start.x,start.y,start.z);let minimum=start.z;
  for(let i=0;i<fps*3;i++){f.step(1/fps,{horizontal:0,vertical:1});minimum=Math.min(minimum,f.player.getBody()!.translation().z);}
  expect(minimum).toBeGreaterThan(start.z-.2);expect(f.player.getBody()!.translation().z).toBeGreaterThan(start.z+3);
 }finally{f.dispose();}
 });
 it('can lift an ordinary prize ball from the wall without pinning it inside the glass',async()=>{const f=await fixture(2);try{f.step();let decoy:RAPIER.RigidBody|undefined;f.physics.getWorld()!.forEachRigidBody(body=>{if(!decoy&&body.isDynamic()&&body.handle!==f.player.getBody()!.handle)decoy=body;});expect(decoy).toBeDefined();decoy!.setTranslation({x:10.8,y:10.95,z:-10.8},true);decoy!.setLinvel({x:0,y:0,z:0},true);for(let i=0;i<95;i++)f.step(1/60,{horizontal:1,vertical:1});for(let i=0;i<190;i++)f.step();expect(decoy!.isEnabled()).toBe(false);expect(decoy!.translation().y).toBeGreaterThan(23);expect(decoy!.translation().x+.9).toBeLessThan(11.75);expect(decoy!.translation().z-.9).toBeGreaterThan(-11.75);}finally{f.dispose();}});
 it('alternates green walking silhouettes and genuine red stops, with staggered side/centre rewards',()=>{documentStub();const obj=stages[1].objects.find(o=>o.properties?.subType==='tokyo_pedestrian')!,model=createTokyoModel(obj)!;previewTokyoModel(obj,model.group,.65);expect(model.group.getObjectByName('signal-stop')!.visible).toBe(false);expect(tokyoPedestrianPose(.65,0).speed).toBeGreaterThan(9);previewTokyoModel(obj,model.group,1.6);const x=model.group.position.x;expect(model.group.getObjectByName('signal-stop')!.visible).toBe(true);previewTokyoModel(obj,model.group,1.8);expect(model.group.position.x).toBe(x);expect(stages[1].objects.filter(o=>o.type==='collectible').map(o=>o.position.x)).toEqual([-3.8,0,3.8,0,-3.8,0,3.8,0]);disposeStageResources(model.group);});
 it('pushes the ball on contact with a stopped red silhouette as well as a walking green one',async()=>{for(const t of [.6,1.6]){const f=await fixture(1);try{f.scene.tokyo!.update(t,f.player,{horizontal:0,vertical:0},new THREE.PerspectiveCamera());const signal=f.scene.group.getObjectByName('tokyo-pedestrian')!;f.player.teleportTo(signal.position.x,signal.position.y+.9,signal.position.z+.7);f.step();expect(Math.abs(f.player.linvel().x)).toBeGreaterThan(10);expect(f.player.linvel().y).toBeGreaterThan(4);}finally{f.dispose();}}});
 it("preserves editor-authored layouts: opens the old left wall in saved pinballs without replacing unrelated editor work",()=>{ expectSavedLayoutToSurvive(stages[3]); });
 it('registers all ten names and one hundred collectible placements',async()=>{vi.stubGlobal('localStorage',{getItem:()=>null,setItem:()=>{}});let total=0;for(let s=1;s<=10;s++){const d=await new LevelLoader().loadStage(7,4,s);expect(d.name).toBe(TOKYO_NAMES[s-1]);expect(d.objects.filter(o=>o.type==='collectible')).toHaveLength(TOKYO_BUDGETS[s-1]);expect(new Set(d.objects.map(o=>o.id)).size).toBe(d.objects.length);total+=LevelLoader.getStageCollectiblesCount(7,4,s);}expect(total).toBe(100);});
 it.each([1,2,3,4,5,6,7,8,9,10])('builds E%i with physical spawn and supported rewards',async(stage)=>{
  const f=await fixture(stage);try{expect(f.scene.tokyo).toBeDefined();f.scene.group.updateMatrixWorld(true);const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);for(const point of [stages[stage].spawn,...stages[stage].objects.filter(o=>o.type==='collectible'||o.type==='goal').map(o=>o.position)]){ray.set(new THREE.Vector3(point.x,point.y+.04,point.z),down);const hit=ray.intersectObjects(f.scene.collidableMeshes,false)[0];expect(hit,`E${stage}: ${JSON.stringify(point)}`).toBeDefined();expect((point.y-hit.point.y)*(stage===3?Math.cos(70*Math.PI/180):1)).toBeLessThan(2);}
   for(let i=0;i<30;i++)f.step();expect(f.player.getPosition().y).toBeGreaterThan(stages[stage].spawn.y-2);
  }finally{f.dispose();}
 });
 it('renders all reusable assets with finite geometry at every quality',()=>{documentStub();for(const quality of ['low','medium','high'])for(const [kind] of TOKYO_DECORATIONS){const o:LevelObjectData={id:'preview',type:'decoration',position:{x:0,y:0,z:0},rotation:{x:0,y:0,z:0},scale:{x:1,y:1,z:1},properties:{subType:`tokyo_${kind}`}},m=createTokyoModel(o,quality)!;expect(m).not.toBeNull();for(const t of [0,2,6,900])previewTokyoModel(o,m.group,t);m.group.updateMatrixWorld(true);m.group.traverse(n=>{expect(n.matrixWorld.elements.every(Number.isFinite)).toBe(true);if(n instanceof THREE.Mesh)expect(Array.from(n.geometry.getAttribute('position').array).every(Number.isFinite)).toBe(true);});disposeStageResources(m.group);}});
 it('moves physical zebra crossings without rebuilding their geometry and resets the complete pose',async()=>{const f=await fixture(1);try{const o=f.scene.group.getObjectByProperty('name','tokyo-stripe')!,y=o.position.y,geo=(o.children[0] as THREE.Mesh).geometry;for(let i=0;i<90;i++)f.step();expect(Math.abs(o.position.y-y)).toBeGreaterThan(.2);expect((o.children[0] as THREE.Mesh).geometry).toBe(geo);f.scene.reset?.();expect(o.position.y).toBe(y);}finally{f.dispose();}});
 it('keeps a buried target physical, prevents wrong-ball wins, and frees every extra rigid body',async()=>{const f=await fixture(2);try{const world=f.physics.getWorld()!,before=world.bodies.len();for(let i=0;i<125;i++)f.step();expect(world.bodies.len()).toBe(before+27);expect(f.scene.tokyo?.finishRequested).toBe(false);expect(f.player.isInVehicle()).toBe(false);f.scene.reset?.();expect(f.player.isInVehicle()).toBe(false);f.scene.tokyo!.destroy();expect(world.bodies.len()).toBe(before);}finally{f.dispose();}});
 it('grabs the actual target, carries its visible ball and wins only after a released drop in the corner',async()=>{const f=await fixture(2);try{
  // Put the target in a clear part of the tray, with the decoy pile elsewhere.
  f.player.teleportTo(8,11.1,0);for(let i=0;i<70;i++)f.step(1/60,{horizontal:1,vertical:0});for(let i=0;i<55;i++)f.step();expect(f.player.isInVehicle()).toBe(true);expect(f.scene.tokyo?.finishRequested).toBe(false);
  for(let i=0;i<77;i++)f.step(1/60,{horizontal:0,vertical:1});for(let i=0;i<255;i++)f.step();expect(f.player.isInVehicle()).toBe(false);expect(f.scene.tokyo?.finishRequested,JSON.stringify(f.player.getPosition())).toBe(true);
 }finally{f.dispose();}});
 it('launches the ball up the pinball table using native flipper contact',async()=>{const f=await fixture(3);try{for(let i=0;i<43;i++)f.step();const launch=f.scene.group.getObjectByName('tokyo-flipper')!.localToWorld(new THREE.Vector3(6,.1,-1.25));f.player.teleportTo(launch.x,launch.y,launch.z);let launched=false;for(let i=0;i<120;i++){f.step();if(f.player.linvel().y>15)launched=true;}expect(launched).toBe(true);const initial=f.scene.goal!.position.x;for(let i=0;i<120;i++)f.step();expect(Math.abs(f.scene.goal!.position.x-initial)).toBeGreaterThan(.5);}finally{f.dispose();}});

 it.each([0,1,2,3])('character %i traverses the edited flat approach with a turn using normal controls',async(character)=>{
  const f=await fixture(3,false,character);try{
   const approach=f.data.objects.find(o=>o.id==='w7n4e3-pinball-approach')!,matrix=new THREE.Matrix4().compose(new THREE.Vector3().copy(approach.position),new THREE.Quaternion().setFromEuler(new THREE.Euler(approach.rotation.x,approach.rotation.y,approach.rotation.z)),new THREE.Vector3().copy(approach.scale));
   const points=(approach.properties!.points as {x:number;y:number;z:number}[]).map(p=>new THREE.Vector3().copy(p).applyMatrix4(matrix));
   const end=points.at(-1)!;
   expect(points.every(p=>Math.abs(p.y-end.y)<1e-8)).toBe(true);
   expect(points[0].x).toBeCloseTo(points[3].x);expect(points.at(-2)!.z).toBeCloseTo(end.z);
   let entered=false,index=4;
   for(let frame=0;frame<1800;frame++){const current=f.player.getBody()!.translation();while(index<points.length-1&&Math.hypot(points[index].x-current.x,points[index].z-current.z)<1.2)index++;
    const target=points[index];f.camera.position.set(0,0,0);f.camera.lookAt(0,0,-1);const dx=target.x-current.x,dz=target.z-current.z,d=Math.hypot(dx,dz)||1,v=f.player.linvel();
    f.step(1/60,{horizontal:THREE.MathUtils.clamp((dx/d*3-v.x)*.5,-1,1),vertical:THREE.MathUtils.clamp((v.z-dz/d*3)*.5,-1,1)});const p=f.player.getBody()!.translation();if(p.x>end.x-1){entered=true;break;}expect(p.y,JSON.stringify({p,index,target,end})).toBeGreaterThan(end.y-2);}
   expect(entered).toBe(true);
  }finally{f.dispose();}
 });
 it('can enter through the actual left-wall opening with native ball collisions',async()=>{
const f=await fixture(3);try{
    const approach=stages[3].objects.find(o=>o.id==='w7n4e3-pinball-approach')!.properties!.points as {x:number;y:number;z:number}[],start=approach.at(-4)!,z=approach.at(-1)!.z,floor=approach.at(-1)!.y;
    f.player.teleportTo(start.x,start.y+.8,start.z);let entered=false;
    for(let i=0;i<240;i++){const p=f.player.getPosition();f.player.setLinearVelocity({x:3,y:f.player.linvel().y,z:(z-p.z)*4});f.step();expect(f.player.getPosition().y).toBeGreaterThan(floor-1);if(f.player.getPosition().x>-11.2){entered=true;break;}}
    expect(entered).toBe(true);
  }finally{f.dispose();}
  });


 it('leaves freely imposed uphill momentum untouched instead of blocking stage velocities',async()=>{
 const f=await fixture(3,true);try{
  const start=pinballSurfacePoint(f.data,.5,0,3);f.player.teleportTo(start.x,start.y,start.z);f.player.setLinearVelocity({x:0,y:8,z:-2});
  f.scene.tokyo!.update(1/60,f.player,{horizontal:0,vertical:0},new THREE.PerspectiveCamera());
  expect(f.player.linvel().y).toBe(8);expect(f.player.linvel().z).toBe(-2);
  f.physics.step(1/60);expect(f.player.getBody()!.translation().z).toBeLessThan(start.z);
 }finally{f.dispose();}
 });
 it.each([.2,1.2])('does not activate the special impulse while resting or returning at %s seconds',async(time)=>{
 const f=await fixture(3);try{for(let i=0;i<Math.round(time*60);i++)f.step();
 const impulse=vi.spyOn(f.player,'setLinearVelocity');
 for(const flipper of f.scene.group.children.filter(o=>o.name==='tokyo-flipper')){const p=flipper.localToWorld(new THREE.Vector3(flipper.position.x<0?6:-6,.65,-.75));f.player.teleportTo(p.x,p.y,p.z);impulse.mockClear();f.step();expect(impulse).not.toHaveBeenCalled();}
 }finally{f.dispose();}
 });
 it('never calls teleport when the moving solid strikes the ball',async()=>{
 const f=await fixture(3);try{for(let i=0;i<43;i++)f.step();const flipper=f.scene.group.getObjectByName('tokyo-flipper')!,p=flipper.localToWorld(new THREE.Vector3(8,.65,-.75));f.player.teleportTo(p.x,p.y,p.z);f.player.setLinearVelocity({x:0,y:0,z:0});const teleport=vi.spyOn(f.player,'teleportTo');f.step();expect(teleport).not.toHaveBeenCalled();expect(f.player.linvel().y).toBeGreaterThan(20);
 }finally{f.dispose();}
 });
 it.each([-1,1].flatMap(side=>[30,60,120].flatMap(fps=>[45,120].map(speed=>[side,fps,speed]))))('keeps the sphere outside the solid paddle on side %s at %s FPS and speed %s',async(side,fps,speed)=>{
 const f=await fixture(3);try{
  const object=f.data.objects.filter(o=>o.properties?.subType==='tokyo_flipper')[side<0?0:1],flipper=f.scene.group.children.filter(o=>o.name==='tokyo-flipper')[side<0?0:1];
  const bodies:RAPIER.RigidBody[]=[];f.physics.getWorld()!.bodies.forEach(body=>{const p=body.translation();if(body.isKinematic()&&Math.hypot(p.x-object.position.x,p.y-object.position.y,p.z-object.position.z)<.01)bodies.push(body);});
  expect(bodies).toHaveLength(1);const body=bodies[0];expect(body.numColliders()).toBe(3);
  for(let i=0;i<body.numColliders();i++)expect(body.collider(i).shapeType()).not.toBe(RAPIER.ShapeType.TriMesh);
  for(let i=0;i<Math.round(.7*fps);i++)f.step(1/fps);
  const p=flipper.localToWorld(new THREE.Vector3(-side*8,.1,-1.3));f.player.teleportTo(p.x,p.y,p.z);
  const v=new THREE.Vector3(0,0,speed).applyQuaternion(flipper.quaternion);f.player.setLinearVelocity(v);
  for(let frame=0;frame<fps;frame++){f.step(1/fps);const centre=f.player.getBody()!.translation();expect(Math.abs(flipper.quaternion.dot(new THREE.Quaternion().copy(body.rotation())))).toBeCloseTo(1,5);for(let i=0;i<body.numColliders();i++)expect(body.collider(i).containsPoint(centre),JSON.stringify({side,fps,frame,centre})).toBe(false);}
 }finally{f.dispose();}
 });
 it('gives a stronger native launch at the flipper tip than near its hinge',async()=>{
  const speeds:number[]=[];
  for(const distance of [2,10.6]){const f=await fixture(3);try{
   for(let i=0;i<43;i++)f.step();const flipper=f.scene.group.getObjectByName('tokyo-flipper')!,p=flipper.localToWorld(new THREE.Vector3(distance,.1,-1.25));
   f.player.teleportTo(p.x,p.y,p.z);f.step();const v=f.player.linvel();speeds.push(Math.hypot(v.y,v.z));
  }finally{f.dispose();}}
  expect(speeds[1]).toBeGreaterThan(speeds[0]*2);
 });
 it.each([-1,1].flatMap(side=>[30,60,120].map(fps=>[side,fps])))('launches from side %s to the upper goal area at %s FPS',async(side,fps)=>{const f=await fixture(3);try{for(let i=0;i<Math.round(.7*fps);i++)f.step(1/fps);const flipper=f.scene.group.children.filter(o=>o.name==='tokyo-flipper')[side<0?0:1],point=flipper.localToWorld(new THREE.Vector3(-side*10.6,.65,-.75));f.player.teleportTo(point.x,point.y,point.z);let reached=false,strong=false,minZ=Infinity,maxY=-Infinity;for(let i=0;i<3*fps;i++){f.step(1/fps);const p=f.player.getPosition();minZ=Math.min(minZ,p.z);maxY=Math.max(maxY,p.y);if(f.player.linvel().y>30)strong=true;if(p.z<f.scene.goal!.position.z+4&&p.y>f.scene.goal!.position.y-4)reached=true;}expect(strong).toBe(true);expect(reached,JSON.stringify({p:f.player.getPosition(),minZ,maxY,goal:f.scene.goal!.position})).toBe(true);}finally{f.dispose();}});
 it('crosses both finale chain bridges using native floor collisions',async()=>{for(const island of [0,1]){const f=await fixture(10);try{const start=-46+island*64,offset=island*1.7,period=tokyoChainPeriod(8);f.player.teleportTo(start,23.05,0);let ready=false;for(let frame=0;frame<1500;frame++){const phase=((f.time-offset)%period+period)%period;if(phase>1.58&&phase<1.66){ready=true;break;}f.player.setLinearVelocity({x:0,y:f.player.linvel().y,z:0});f.step();}expect(ready).toBe(true);let crossed=false;for(let frame=0;frame<600;frame++){f.player.setLinearVelocity({x:3.5/CHAIN_DELAY,y:f.player.linvel().y,z:0});f.step();expect(f.player.getPosition().y).toBeGreaterThan(20);if(f.player.getPosition().x>start+28.3){crossed=true;break;}}expect(crossed).toBe(true);}finally{f.dispose();}}});
 it('adds two emitters to E9, eight emitters and eight neon rotors to E10, and migrates saves once',()=>{
for(const stage of [9,10]){const data=stages[stage];expect(data.objects.filter(o=>o.properties?.subType==='tokyo_pulse_emitter')).toHaveLength(stage===9?2:8);if(stage===10)expect(data.objects.filter(o=>o.properties?.subType==='nara_rotor')).toHaveLength(8);expectSavedLayoutToSurvive(data);}
  });
 it('charges before releasing an expanding wave, reuses geometry, pushes the ball and resets',async()=>{const f=await fixture(10);try{const object=stages[10].objects.find(o=>o.properties?.subType==='tokyo_pulse_emitter')!,group=f.scene.group.children.find(o=>o.name==='tokyo-pulse_emitter')!,ring=group.getObjectByName('tokyo-shockwave') as THREE.Mesh,geometry=ring.geometry;expect(tokyoPulsePose(.9).active).toBe(false);expect(tokyoPulsePose(1.2).active).toBe(true);for(let i=0;i<60;i++)f.step();const pose=tokyoPulsePose(f.time+1/60);f.player.teleportTo(object.position.x+pose.radius,object.position.y+.9,object.position.z);f.player.setLinearVelocity({x:0,y:0,z:0});f.step();expect(Math.hypot(f.player.linvel().x,f.player.linvel().z)).toBeGreaterThan(25);expect(f.player.linvel().y).toBeGreaterThan(6);expect(ring.geometry).toBe(geometry);f.scene.tokyo!.reset();expect(ring.visible).toBe(false);}finally{f.dispose();}});
 it('reaches the Shinjuku landing with the authored automatic jump',async()=>{const f=await fixture(9);try{f.player.teleportTo(-35.8,24.85,-81);let launched=false,landed=false;for(let i=0;i<180;i++){f.step();const p=f.player.getPosition();if(f.player.linvel().y>7)launched=true;if(p.x>-24&&p.y<25.3&&p.y>24.65)landed=true;}expect(launched).toBe(true);expect(landed).toBe(true);}finally{f.dispose();}});
});





