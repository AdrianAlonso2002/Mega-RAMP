import {expect,it,vi} from 'vitest';
import * as THREE from 'three';
import saved from '../src/levels/editor-saved/world-01-02.json';
import type {LevelData} from '../src/levels/LevelTypes';
import {upgradeBusAssembly,createBusAssembly} from '../src/levels/world-01/BusAssembly';
import {PhysicsWorld} from '../src/physics/PhysicsWorld';
vi.mock('@dimforge/rapier3d-compat',async()=>{const path='../node_modules/@dimforge/rapier3d-compat/rapier.es.js';return import(path);});

it('unifies the saved bus without changing its journey, scenery or collectibles',()=>{
  const data=structuredClone(saved['1_2_1']) as LevelData,original=structuredClone(data),chassis=data.objects.find(o=>o.id==='bus-chassis')!;
  const motion={...chassis.properties};upgradeBusAssembly(data);
  expect(data.objects.filter(o=>o.id.startsWith('bus-'))).toHaveLength(1);
  expect(chassis.properties).toMatchObject(motion!);
  expect(data.objects.filter(o=>!o.id.startsWith('bus-'))).toEqual(original.objects.filter(o=>!o.id.startsWith('bus-')));
  const snapshot=structuredClone(data);upgradeBusAssembly(data);expect(data).toEqual(snapshot);
  const model=createBusAssembly(chassis);expect(model.parts.filter(p=>p.id.startsWith('bus-seat-'))).toHaveLength(6);
  for(const seat of model.parts.filter(p=>p.id.startsWith('bus-seat-'))){expect(seat.scale.y).toBe(.06);expect(seat.position.y+seat.scale.y/2).toBeCloseTo(chassis.scale.y/2+.06);}
  model.mesh.geometry.dispose();model.mesh.material.dispose();
});

it('allows a full-sized ball to roll across all three low seats without getting trapped',async()=>{
  const data=structuredClone(saved['1_2_1']) as LevelData;upgradeBusAssembly(data);
  const object=data.objects.find(o=>o.id==='bus-chassis')!,model=createBusAssembly(object),physics=new PhysicsWorld();await physics.waitForReady();
  try{
    const bus=physics.createKinematicBox(object.position,new THREE.Quaternion(),{x:object.scale.x/2,y:object.scale.y/2,z:object.scale.z/2})!;
    for(const part of model.parts)if(part.id!=='bus-chassis')physics.addBoxColliderToBody(bus.body,part.position,{x:part.scale.x/2,y:part.scale.y/2,z:part.scale.z/2});
    expect(bus.body.numColliders()).toBe(model.parts.length);
    for(const x of [-.85,.85]){
      const ball=physics.createBallBody(.75,{x,y:1.55,z:2})!;
      for(let frame=0;frame<140;frame++){const velocity=ball.body.linvel();ball.body.setLinvel({x:0,y:velocity.y,z:-2},true);physics.step(1/60);}
      expect(ball.body.translation().z).toBeLessThan(-1.6);expect(ball.body.translation().y).toBeGreaterThan(1.3);
      physics.removeRigidBody(ball.body);
    }
  }finally{model.mesh.geometry.dispose();model.mesh.material.dispose();physics.destroy();}
});

it('has a single exterior surface at overlapping roof corners and consistent outward normals',()=>{
  const data=structuredClone(saved['1_2_1']) as LevelData;upgradeBusAssembly(data);
  const {mesh}=createBusAssembly(data.objects.find(o=>o.id==='bus-chassis')!);
  mesh.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(new THREE.Vector3(-1.52,4,3.04),new THREE.Vector3(0,-1,0),0,2.2);
  expect(ray.intersectObject(mesh)).toHaveLength(1);
  const p=mesh.geometry.attributes.position,n=mesh.geometry.attributes.normal;
  const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),normal=new THREE.Vector3();
  for(let i=0;i<p.count;i+=3){
    a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2);
    normal.fromBufferAttribute(n,i);expect(b.sub(a).cross(c.sub(a)).dot(normal)).toBeGreaterThan(0);
  }
  mesh.geometry.dispose();mesh.material.dispose();
});
