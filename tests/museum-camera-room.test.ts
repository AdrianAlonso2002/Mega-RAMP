import {expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {Camera,type InteriorCameraRoom} from '../src/rendering/Camera';

it('keeps the chase camera inside the hall, including the finish and retries, without probing the whole building',()=>{
  const matrix=new THREE.Matrix4().makeTranslation(5,2,-10),room:InteriorCameraRoom={
    bounds:new THREE.Box3(new THREE.Vector3(-13.5,1.4,-1854.4),new THREE.Vector3(13.5,18.2,29.4)),matrix,inverse:matrix.clone().invert(),obstacles:[]
  };
  const hall=new THREE.Mesh(new THREE.BoxGeometry(29,17,1890),new THREE.MeshBasicMaterial());
  const probe=vi.spyOn(hall,'raycast').mockImplementation(()=>{throw Error('Whole hall probed');});
  const camera=new Camera();camera.setMuseumChase(true,room);
  try{
    for(const x of [-12.9,0,12.9])for(const z of [22,12,-900,-1833]){
      const target=new THREE.Vector3(x,1.05,z).applyMatrix4(matrix);
      camera.snapTo(target,[hall]);camera.follow(target,new THREE.Vector3(),1/60,[hall]);
      expect(room.bounds.containsPoint(camera.object.position.clone().applyMatrix4(room.inverse))).toBe(true);
      const position=new THREE.Vector3(),look=new THREE.Vector3();camera.stageEntryPose(target,position,look,[hall]);
      expect(camera.object.position.distanceTo(position)).toBeLessThan(1e-8);
    }
    expect(probe).not.toHaveBeenCalled();
  }finally{hall.geometry.dispose();hall.material.dispose();}
});

it('still checks a nearby animal occluder inside the analytic room',()=>{
  const room:InteriorCameraRoom={bounds:new THREE.Box3(new THREE.Vector3(-13.5,1.4,-1854.4),new THREE.Vector3(13.5,18.2,29.4)),matrix:new THREE.Matrix4(),inverse:new THREE.Matrix4(),obstacles:[]};
  const target=new THREE.Vector3(0,1.05,12),camera=new Camera();camera.setMuseumChase(true,room);camera.snapTo(target);
  const freeDistance=camera.object.position.distanceTo(target);
  const animal=new THREE.Mesh(new THREE.BoxGeometry(4,10,2),new THREE.MeshBasicMaterial());animal.position.set(5,5,0);animal.updateMatrixWorld(true);
  try{
    room.obstacles.push(animal);camera.snapTo(target);camera.follow(target,new THREE.Vector3(),1/60);
    expect(camera.object.position.distanceTo(target)).toBeLessThan(freeDistance*.8);
  }finally{animal.geometry.dispose();animal.material.dispose();}
});
