import * as THREE from 'three';
import { afterAll,beforeAll,describe,expect,it,vi } from 'vitest';
import { bikeWheelPose } from '../src/levels/BikeCourse';
import { LevelBuilder } from '../src/levels/LevelBuilder';
import { WORLD_02_LEVEL_02_STAGES } from '../src/levels/world-02/level-02-stages';
import { WORLD_06_LEVEL_03_STAGES } from '../src/levels/world-06/level-03-stages';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { SpriteTextures } from '../src/rendering/SpriteTextures';
import { expectSavedLayoutToSurvive } from './helpers/saved-layout-contract';
vi.mock('@dimforge/rapier3d-compat',async()=>{const path='../node_modules/@dimforge/rapier3d-compat/rapier.es.js';return import(path);});
const courses=[WORLD_02_LEVEL_02_STAGES[6],WORLD_06_LEVEL_03_STAGES[4]];
beforeAll(()=>{
  vi.spyOn(SpriteTextures,'getCharacterTexture').mockReturnValue(new THREE.Texture());vi.spyOn(SpriteTextures,'getSphereTexture').mockReturnValue(new THREE.CanvasTexture({width:1,height:1} as HTMLCanvasElement));
  const gradient={addColorStop:()=>{}},context=new Proxy({}, {get:(_t,k)=>k==='createLinearGradient'||k==='createRadialGradient' ? ()=>gradient:k==='measureText' ? ()=>({width:100}):()=>{}});
  vi.stubGlobal('document',{createElement:()=>({width:128,height:128,getContext:()=>context})});
});
afterAll(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});
describe('Reachable Bici and Bici3 transfers',()=>{
  it('keeps both wheel tops level with their receiving platforms and gives time to board at each end',()=>{
for(const [index,data]of courses.entries()){
    const wheels=data.objects.filter(o=>o.properties?.movementType==='bike_wheel_vertical');expect(wheels).toHaveLength(2);
    expect(wheels.map(o=>o.position.y+Number(o.properties!.radius))).toEqual(index===0?[9.5,10]:[11,12]);
    expect(bikeWheelPose(.8,12,1,5.5).offset).toBeCloseTo(0);expect(bikeWheelPose(10,12,1,5.5).offset).toBe(-12);
    expect(bikeWheelPose(10.1,12,1,5.5).pitch).toBe(bikeWheelPose(10,12,1,5.5).pitch);
  }
  });
  it('upgrades saved original bicycle courses while preserving custom additions',()=>{
expectSavedLayoutToSurvive(courses[0]);
  });
  for(const data of courses) it(`${data.name}: keeps authored wheels and pedals visually synchronized with their native moving colliders`,async()=>{
    const physics=new PhysicsWorld();await physics.waitForReady();const snapshot=JSON.stringify(data),scene=new LevelBuilder().build(structuredClone(data),physics,'dragon_ball');
    try{
      const moving=scene.movingPlatforms.filter(p=>p.movementType==='bike_wheel_vertical'||p.movementType==='bike_pedal');expect(moving).toHaveLength(4);
      const start=moving.map(p=>p.mesh.position.clone()),travel=moving.map(()=>0);
      for(let i=0;i<900;i++){
        scene.update(1/60,false);physics.step(1/60);
        moving.forEach((p,index)=>{const pos=p.body.translation(),rot=p.body.rotation();expect(p.mesh.position.distanceTo(new THREE.Vector3(pos.x,pos.y,pos.z))).toBeLessThan(.001);expect(Math.abs(p.mesh.quaternion.dot(new THREE.Quaternion(rot.x,rot.y,rot.z,rot.w)))).toBeCloseTo(1,4);expect(p.body.numColliders()).toBeGreaterThan(0);travel[index]=Math.max(travel[index],p.mesh.position.distanceTo(start[index]));});
      }
      travel.forEach(distance=>expect(distance).toBeGreaterThan(1));scene.reset?.();physics.step(1/60);
      moving.forEach(p=>expect(p.mesh.position.toArray().every(Number.isFinite)).toBe(true));expect(JSON.stringify(data)).toBe(snapshot);
    }finally{scene.destroy();physics.getWorld()?.free();}
  },15000);
});
