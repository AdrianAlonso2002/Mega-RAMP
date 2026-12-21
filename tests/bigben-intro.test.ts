import {describe,it,expect} from 'vitest';
import * as THREE from 'three';
import {BigBenIntroPlan} from '../src/rendering/BigBenIntro';
import {TowerClockPortal} from '../src/rendering/TowerClockPortal';
import {createBigBenModel} from '../src/levels/world-06/BigBenModels';
import {SceneQuality} from '../src/rendering/SceneQuality';
import type {LevelObjectData} from '../src/levels/LevelTypes';
const tower:LevelObjectData={id:'tower',type:'decoration',position:{x:0,y:0,z:0},rotation:{x:0,y:0,z:0},scale:{x:1,y:1,z:1},properties:{subType:'bigben_tower'}};
const clockY=94.8,end=new THREE.Vector3(11.9,14.5,10),look=new THREE.Vector3(10,13.55,10);
describe('Final Big Ben introduction',()=>{
  it('keeps the descent and landing below ten degrees per step at 30 Hz',()=>{
    const plan=new BigBenIntroPlan(tower,clockY,end,look);
    const camera=new THREE.PerspectiveCamera(),aim=new THREE.Vector3(),last=new THREE.Quaternion();
    for(let i=0;i<=345;i++){
      plan.sample(i/345,camera.position,aim);
      camera.lookAt(aim);
      if(i)expect(last.angleTo(camera.quaternion)).toBeLessThan(THREE.MathUtils.degToRad(10));
      last.copy(camera.quaternion);
    }
  });
  it('orbits outside from above, crosses the open clock and descends through the central shaft',()=>{
    const plan=new BigBenIntroPlan(tower,clockY,end,look),p=new THREE.Vector3(),aim=new THREE.Vector3();
    let turns=0,previousAngle:number|undefined;
    const camera=new THREE.PerspectiveCamera(),previousRotation=new THREE.Quaternion();
    for(let i=0;i<=1200;i++){
      const progress=i/1200,seconds=progress*plan.duration;plan.sample(progress,p,aim);
      expect([...p.toArray(),...aim.toArray()].every(Number.isFinite)).toBe(true);expect(p.distanceTo(aim)).toBeGreaterThan(.1);
      camera.position.copy(p);camera.lookAt(aim);
      if(i>0)expect(camera.quaternion.angleTo(previousRotation)).toBeLessThan(.15);
      previousRotation.copy(camera.quaternion);
      if(seconds<4.5){
        expect(Math.hypot(p.x,p.z)).toBeGreaterThanOrEqual(34);expect(p.y).toBeGreaterThan(clockY+7);
        const angle=Math.atan2(p.x,p.z);if(previousAngle!==undefined)turns+=Math.atan2(Math.sin(angle-previousAngle),Math.cos(angle-previousAngle));previousAngle=angle;
      }
      if(seconds>4.5&&seconds<6.1&&p.z>=13.3&&p.z<=15.2){expect(Math.hypot(p.x,p.y-clockY)).toBeLessThan(4);expect(plan.clockOpening(progress)).toBe(1);}
      if(seconds>=6.1&&seconds<=10.1){expect(Math.abs(p.x)).toBeLessThanOrEqual(6);expect(Math.abs(p.z)).toBeLessThanOrEqual(7.01);expect(p.y).toBeGreaterThanOrEqual(19.9);}
    }
    expect(turns/(Math.PI*2)).toBeGreaterThan(1.24);expect(p.distanceTo(end)).toBeLessThan(1e-8);expect(aim.distanceTo(look)).toBeLessThan(1e-8);
    expect(plan.clockOpening(0)).toBe(0);expect(plan.clockOpening(1)).toBe(0);
  });
  it('has continuous position and look at each phase boundary and honours edited tower transforms',()=>{
    const data=structuredClone(tower);data.position={x:5,y:3,z:-7};data.rotation.y=.4;data.scale={x:1.2,y:.8,z:1.2};
    const plan=new BigBenIntroPlan(data,clockY,end,look),a=new THREE.Vector3(),b=new THREE.Vector3(),la=new THREE.Vector3(),lb=new THREE.Vector3();
    for(const seconds of [4.5,6.1,10.1]){
      plan.sample((seconds-.00001)/plan.duration,a,la);plan.sample((seconds+.00001)/plan.duration,b,lb);
      expect(a.distanceTo(b)).toBeLessThan(.001);expect(la.distanceTo(lb)).toBeLessThan(.001);
    }
    plan.sample(1,a,la);expect(a.distanceTo(end)).toBeLessThan(1e-8);expect(la.distanceTo(look)).toBeLessThan(1e-8);
  });
  it('opens only visually, shares one uniform across quality variants, and restores the clock',()=>{
    const model=createBigBenModel(tower)!,portal=model.group.userData.bigBenClockPortal as TowerClockPortal;
    const meshes=model.meshes,geometry=meshes.map(m=>m.geometry),quality=new SceneQuality();quality.prepare(model.group);
    try{
      for(const q of ['low','medium','high'] as const){
        quality.setQuality(q);const mesh=model.group.getObjectByName('ben-clock-entry-face')!.children[0] as THREE.Mesh;
        const material=mesh.material as THREE.Material;
        const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <clipping_planes_fragment>'} as Parameters<THREE.Material['onBeforeCompile']>[0];
        material.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
        expect(shader.fragmentShader).toContain('discard');portal.setOpening(1);expect(shader.uniforms.towerClockOpening.value).toBe(1);
        expect(mesh.material).toBe(material);expect(material.transparent).toBe(false);expect(material.opacity).toBe(1);
        expect(model.meshes).toBe(meshes);expect(model.meshes.map(m=>m.geometry)).toEqual(geometry);
        portal.setOpening(0);expect(shader.uniforms.towerClockOpening.value).toBe(0);
      }
    }finally{quality.dispose();model.group.traverse(node=>{if(node instanceof THREE.Mesh){node.geometry.dispose();for(const m of Array.isArray(node.material)?node.material:[node.material])m.dispose();}});}
  });
});
