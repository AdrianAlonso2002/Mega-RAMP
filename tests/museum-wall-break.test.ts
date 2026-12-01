import {expect,it,vi} from 'vitest';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {PhysicsWorld} from '../src/physics/PhysicsWorld';
import {createMuseumBreakWall,MuseumWallBreak} from '../src/levels/world-06/MuseumWallBreak';

vi.mock('@dimforge/rapier3d-compat',async()=>{const path='../node_modules/@dimforge/rapier3d-compat/rapier.es.js';return import(path);});

it('breaks only the impact opening, removes its collisions, animates one instanced mesh and restores it on retry',async()=>{
  const physics=new PhysicsWorld();await physics.waitForReady();
  const group=new THREE.Group(),mesh=createMuseumBreakWall(group,0xb7aa8d),wall=new MuseumWallBreak(group,mesh,physics,true);
  const intact=mesh.geometry,debris=group.getObjectByName('museum-rex-wall-debris') as THREE.InstancedMesh;
  const hit=(x:number,y:number)=>physics.getWorld()!.castRay(new RAPIER.Ray({x,y,z:20},{x:0,y:0,z:1}),20,true);
  try{
    physics.step(1/60);expect(hit(0,5)).not.toBeNull();expect(hit(13,5)).not.toBeNull();
    expect(physics.getWorld()!.colliders.len()).toBe(1);expect(mesh).not.toBeInstanceOf(THREE.InstancedMesh);
    expect(group.userData.museumCameraMeshes).toEqual([mesh]);expect(debris.count).toBe(0);
    expect(intact.boundingSphere!.radius).toBeLessThan(20);
    expect(wall.tryImpact(new THREE.Box3(new THREE.Vector3(-4,0,40),new THREE.Vector3(4,12,46)))).toBe(false);
    const impact=new THREE.Box3(new THREE.Vector3(-4,0,29),new THREE.Vector3(4,12,35));
    expect(wall.tryImpact(impact)).toBe(true);expect(wall.brokenCount).toBeGreaterThan(0);expect(wall.brokenCount).toBeLessThan(160);
    expect(physics.getWorld()!.colliders.len()).toBe(1);expect(debris.count).toBeLessThanOrEqual(48);
    expect(wall.tryImpact(impact)).toBe(false);physics.step(1/60);
    expect(hit(0,5)).toBeNull();expect(hit(13,5)).not.toBeNull();expect(hit(0,16)).not.toBeNull();
    const matrix=new THREE.Matrix4(),point=new THREE.Vector3();
    wall.update(.4);debris.getMatrixAt(0,matrix);point.setFromMatrixPosition(matrix);expect(point.z).toBeLessThan(30);
    wall.update(2);expect(debris.count).toBe(0);
    expect(group.children).toEqual([mesh,debris]); // No per-shard mesh or rigid body.
    wall.reset();physics.step(1/60);expect(wall.broken).toBe(false);expect(wall.brokenCount).toBe(0);expect(hit(0,5)).not.toBeNull();
    expect(mesh.geometry).toBe(intact);expect(debris.count).toBe(0);
    expect(wall.tryImpact(impact,.3)).toBe(true);
    expect((wall as any).fragments.length).toBeLessThanOrEqual(12);
    wall.update(.8);expect((wall as any).fragments).toHaveLength(0);physics.step(1/60);expect(hit(0,5)).toBeNull();
    for(let i=0;i<3;i++){wall.reset();wall.tryImpact(impact);expect(physics.getWorld()!.colliders.len()).toBe(1);}
    wall.reset();wall.tryImpact(new THREE.Box3(new THREE.Vector3(-40,-1,29),new THREE.Vector3(40,40,35)));
    physics.step(1/60);expect(hit(13,16)).toBeNull();wall.reset();physics.step(1/60);expect(hit(13,16)).not.toBeNull();
  }finally{wall.destroy();mesh.geometry.dispose();debris.geometry.dispose();(mesh.material as THREE.Material).dispose();physics.clearStageColliders();physics.getWorld()?.free();}
});
