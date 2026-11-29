import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { afterAll,beforeAll,describe,expect,it,vi } from 'vitest';
import { crossesCircularGoalOpening } from '../src/game/CircularGoalCrossing';
import { LevelBuilder } from '../src/levels/LevelBuilder';
import { WORLD_04_LEVEL_03_STAGES } from '../src/levels/world-04/level-03-stages';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { SpriteTextures } from '../src/rendering/SpriteTextures';
vi.mock('@dimforge/rapier3d-compat',async()=>{const path='../node_modules/@dimforge/rapier3d-compat/rapier.es.js';return import(path);});
beforeAll(()=>{
  vi.spyOn(SpriteTextures,'getCharacterTexture').mockReturnValue(new THREE.Texture());vi.spyOn(SpriteTextures,'getSphereTexture').mockReturnValue(new THREE.CanvasTexture({width:1,height:1} as HTMLCanvasElement));
  const gradient={addColorStop:()=>{}},context=new Proxy({}, {get:(_t,k)=>k==='createLinearGradient'||k==='createRadialGradient' ? ()=>gradient:k==='measureText' ? ()=>({width:100}):()=>{}});
  vi.stubGlobal('document',{createElement:()=>({width:128,height:128,getContext:()=>context})});
});
afterAll(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});


describe('Las Cruces graphics and descending stages',()=>{
 it('matches visible stern and bow barriers with their real colliders',async()=>{
  const data=structuredClone(WORLD_04_LEVEL_03_STAGES[6]);data.objects=data.objects.filter(o=>o.properties?.variant==='pirate_ship');data.objects[0].rotation.y=.3;
  const physics=new PhysicsWorld();await physics.waitForReady();const scene=new LevelBuilder().build(data,physics,'dragon_ball'),ship=scene.group.getObjectByName('pirate_ship_structure_group')!;
  try{physics.step(1/60);ship.updateWorldMatrix(true,true);
   for(const [name,z,dz,y] of [['stern-bulkhead',10,1,2.8],['bow-bulkhead',-10,-1,2.5]] as const){
    const wall=ship.getObjectByName(name) as THREE.Mesh;expect(wall).toBeDefined();
    const origin=new THREE.Vector3(2,y,z).applyMatrix4(ship.matrixWorld),direction=new THREE.Vector3(0,0,dz).transformDirection(ship.matrixWorld);
    const visible=new THREE.Raycaster(origin,direction,0,8).intersectObject(wall)[0],physical=physics.getWorld()!.castRay(new RAPIER.Ray(origin,direction),8,true);
    expect(visible).toBeDefined();expect(physical!.timeOfImpact).toBeCloseTo(visible.distance,2);
   }
  }finally{scene.destroy();physics.getWorld()?.free();}
 });
 it("keeps all 24 authored stair treads aligned with their native collisions without changing the descent",async()=>{
const data=structuredClone(WORLD_04_LEVEL_03_STAGES[8]),snapshot=JSON.stringify(data),steps=data.objects.filter(o=>o.properties?.variant==='republican_step');
    const physics=new PhysicsWorld();await physics.waitForReady();const scene=new LevelBuilder().build(structuredClone(data),physics,'dragon_ball');
    try{physics.step(1/60);scene.group.updateMatrixWorld(true);
      expect(steps).toHaveLength(24);
      for(const step of steps){
        const origin=new THREE.Vector3(step.position.x+.3,step.position.y+step.scale.y+5,step.position.z);
        const ray=new THREE.Raycaster(origin,new THREE.Vector3(0,-1,0),0,12),visible=ray.intersectObjects(scene.collidableMeshes,false)[0];
        const physical=physics.getWorld()!.castRay(new RAPIER.Ray(origin,{x:0,y:-1,z:0}),12,true);
        expect(visible,step.id).toBeDefined();expect(physical,step.id).not.toBeNull();expect(physical!.timeOfImpact,step.id).toBeCloseTo(visible.distance,2);
      }
      expect(data.objects.filter(o=>o.type==='collectible')).toHaveLength(8);expect(JSON.stringify(data)).toBe(snapshot);
    }finally{scene.destroy();physics.getWorld()?.free();}
  });
 it('has a circular goal 1.5 times the reference size, with a hollow physical centre',async()=>{
  const data=structuredClone(WORLD_04_LEVEL_03_STAGES[9]);data.objects=data.objects.filter(o=>o.type==='goal');
  const physics=new PhysicsWorld();await physics.waitForReady();const scene=new LevelBuilder().build(data,physics,'dragon_ball');
  try{physics.step(1/60);const goal=scene.goal!,circle=goal.mesh.userData.goalCircle;
   expect(circle.radius).toBeCloseTo(1.6*1.5);expect(goal.portalMesh!.geometry).toBeInstanceOf(THREE.CircleGeometry);
   const origin=goal.position.clone().add(new THREE.Vector3(0,circle.centerY,2));expect(physics.getWorld()!.castRay(new RAPIER.Ray(origin,{x:0,y:0,z:-1}),4,true)).toBeNull();
   origin.x+=circle.radius+.15;expect(physics.getWorld()!.castRay(new RAPIER.Ray(origin,{x:0,y:0,z:-1}),4,true)).not.toBeNull();
  }finally{scene.destroy();physics.getWorld()?.free();}
  expect(crossesCircularGoalOpening({x:2,y:2.7,z:30},{x:2,y:2.7,z:-30},2.4,2.7)).toBe(true);
  expect(crossesCircularGoalOpening({x:2.3,y:5,z:30},{x:2.3,y:5,z:-30},2.4,2.7)).toBe(false);
  expect(crossesCircularGoalOpening({x:0,y:2.7,z:-20},{x:0,y:2.7,z:20},2.4,2.7)).toBe(true);
 });
 it('keeps the Carrefour logo clear of the header and ends its pillars below the beam',()=>{
  const {meshes}=LevelBuilder.createCarrefourArchMesh(16,6.5);
  const logo=meshes.find(m=>m.name==='carrefour-logo')!;expect(logo.geometry).toBeInstanceOf(THREE.PlaneGeometry);
  for(const mesh of meshes)mesh.updateMatrixWorld(true);
  const beam=new THREE.Box3().setFromObject(meshes[2]),sign=new THREE.Box3().setFromObject(meshes[3]);
  expect(sign.min.z).toBeGreaterThan(beam.max.z);expect(logo.position.z).toBeGreaterThan(sign.max.z);
  for(const pillar of meshes.slice(0,2))expect(new THREE.Box3().setFromObject(pillar).max.y).toBeCloseTo(beam.min.y);
 });
});
