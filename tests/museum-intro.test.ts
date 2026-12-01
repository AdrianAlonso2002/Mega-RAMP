import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {MuseumIntroPlan} from '../src/rendering/MuseumIntro';
import {Camera} from '../src/rendering/Camera';
import {WORLD_06_LEVEL_02_STAGES as stages} from '../src/levels/world-06/level-02-stages';

describe('Museum interior introductions',()=>{
  it('keeps the E1 sweep inside the reading room and above the diamond route',()=>{
    const data=stages[1],spawn=new THREE.Vector3().copy(data.spawn),camera=new Camera();camera.setStageHeading(0);
    const final=new THREE.Vector3(),finalLook=new THREE.Vector3();camera.stageEntryPose(spawn,final,finalLook);
    const plan=new MuseumIntroPlan(data,spawn,new THREE.Vector3(0,12.1,-25),final,finalLook),position=new THREE.Vector3(),look=new THREE.Vector3();
    const centre=data.objects.find(o=>o.properties?.subType==='museum_diamond')!.position;
    for(let i=0;i<=300;i++){
      plan.sample(i/300,position,look);
      const x=position.x-centre.x,z=position.z-centre.z;
      expect(Math.hypot(x,z)).toBeLessThan(43);
      expect(Math.abs(x)+Math.abs(z)).toBeLessThan(31.6);
      expect(Math.abs(x)+Math.abs(z)).toBeGreaterThan(9);
      expect(position.y).toBeGreaterThan(centre.y+2);expect(position.y).toBeLessThan(centre.y+21);
    }
    plan.sample(1,position,look);expect(position.distanceTo(final)).toBeLessThan(1e-9);expect(look.distanceTo(finalLook)).toBeLessThan(1e-9);
  });
  it('flies straight from the chase finish to the exact gameplay pose without an orbit or handoff snap',()=>{
    const data=stages[10],spawn=new THREE.Vector3().copy(data.spawn),goal=new THREE.Vector3().copy(data.objects.find(o=>o.type==='goal')!.position),camera=new Camera();
    camera.setMuseumChase(true);const final=new THREE.Vector3(),finalLook=new THREE.Vector3();camera.stageEntryPose(spawn,final,finalLook);
    const plan=new MuseumIntroPlan(data,spawn,goal,final,finalLook),position=new THREE.Vector3(),look=new THREE.Vector3(),direction=finalLook.clone().sub(final);
    let previous=-Infinity;
    for(let i=0;i<=540;i++){
      plan.sample(i/540,position,look);
      expect(position.x).toBe(final.x);expect(position.y).toBe(final.y);
      expect(position.z).toBeGreaterThanOrEqual(previous);previous=position.z;
      expect(look.clone().sub(position).distanceTo(direction)).toBeLessThan(1e-9);
      expect(Math.abs(position.x)).toBeLessThan(13);expect(position.y).toBeLessThan(18);
      camera.frameIntro(position,look,look,i===0?0:1/60);
    }
    expect(position.z).toBe(final.z);
    const lastPosition=camera.object.position.clone(),lastRotation=camera.object.quaternion.clone();
    camera.snapTo(spawn,[],true);camera.follow(spawn,new THREE.Vector3(),1/60,[]);
    expect(camera.object.position.distanceTo(lastPosition)).toBeLessThan(1e-8);
    expect(camera.object.quaternion.angleTo(lastRotation)).toBeLessThan(1e-7);
  });
});
