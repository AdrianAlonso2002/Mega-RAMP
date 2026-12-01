import {describe,it,expect} from 'vitest';
import * as THREE from 'three';
import {Camera} from '../src/rendering/Camera';

describe('Souvenir Shop lateral camera',()=>{
  it.each([30,60,120])('tracks the ball from the right without rotating or horizontal lag at %i FPS',fps=>{
    const camera=new Camera(),target=new THREE.Vector3(0,13.05,14),velocity=new THREE.Vector3(0,0,-12);
    camera.object.aspect=16/9;camera.object.updateProjectionMatrix();camera.setSideView(true);camera.snapTo(target);
    for(let i=0;i<fps*6;i++){
      target.addScaledVector(velocity,1/fps);camera.follow(target,velocity,1/fps);
      expect(camera.object.position.x-target.x).toBeCloseTo(12,7);expect(camera.object.position.z).toBeCloseTo(target.z,7);
      camera.object.updateMatrixWorld();const focus=target.clone().add(new THREE.Vector3(0,.5,0)).project(camera.object);
      expect(Math.abs(focus.x)).toBeLessThan(1e-6);expect(Math.abs(focus.y)).toBeLessThan(1e-6);
    }
    const before=camera.object.position.clone();camera.rotateYaw(2);camera.setMode(1);camera.follow(target,velocity,1/fps);
    expect(camera.object.position.distanceTo(before)).toBeLessThan(1e-6);
  });
  it('keeps neighbouring obstacles visible on narrow screens and uses the same pose on retries and entry',()=>{
    for(const aspect of [16/9,780/360,390/844]){
      const camera=new Camera(),target=new THREE.Vector3(0,13.05,14);camera.object.aspect=aspect;camera.object.updateProjectionMatrix();camera.setSideView(true);
      const position=new THREE.Vector3(),look=new THREE.Vector3();camera.stageEntryPose(target,position,look);camera.snapTo(target);camera.follow(target,new THREE.Vector3(),1/60);
      expect(camera.object.position.distanceTo(position)).toBeLessThan(1e-6);camera.object.updateMatrixWorld();
      for(const z of [-4,4]){
        const point=new THREE.Vector3(0,13.55,target.z+z).project(camera.object);
        expect(Math.abs(point.x)).toBeLessThan(.9);
      }
      camera.follow(target.clone().setY(13.06),new THREE.Vector3(),1/60);
      expect(camera.object.position.y-position.y).toBeLessThan(.003);
      camera.snapTo(target);expect(camera.object.position.distanceTo(position)).toBeLessThan(1e-6);
      camera.setSideView(false);camera.snapTo(target);expect(camera.object.position.z-target.z).toBeCloseTo(6.5);
    }
  });
});
