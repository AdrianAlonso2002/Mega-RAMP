import {describe,it,expect} from 'vitest';
import * as THREE from 'three';
import {WORLD_07_LEVEL_03_STAGES as stages} from '../src/levels/world-07/level-03-stages';
import {createOsakaModel} from '../src/levels/world-07/OsakaModels';
import {trimSushiBridgeJoins} from '../src/rendering/SushiBridgeJoins';
import {RouteIntroPlan} from '../src/rendering/RouteIntro';
import {disposeStageResources} from '../src/rendering/StageResources';

describe('Osaka entry and island joins',()=>{
  it('travels from the finish to the player continuously and finishes at the gameplay pose',()=>{
    const data=stages[3],spawn=new THREE.Vector3().copy(data.spawn),goal=new THREE.Vector3().copy(data.objects.find(o=>o.type==='goal')!.position);
    const end=spawn.clone().add(new THREE.Vector3(0,4,6.5)),endLook=spawn.clone().add(new THREE.Vector3(0,.5,0));
    const plan=new RouteIntroPlan(data,spawn,goal,end,endLook),p=new THREE.Vector3(),look=new THREE.Vector3(),camera=new THREE.PerspectiveCamera();
    let previousZ=-Infinity,previousRotation:THREE.Quaternion|undefined;
    for(let i=0;i<=1440;i++){
      plan.sample(i/1440,p,look);expect(p.toArray().every(Number.isFinite)).toBe(true);
      if(i===0){expect(Math.hypot(p.x-goal.x,p.z-goal.z)).toBeLessThan(3);expect(p.y).toBeGreaterThan(goal.y+7);}
      if(i/1440<.86){expect(p.z).toBeGreaterThanOrEqual(previousZ-.001);previousZ=p.z;}
      camera.position.copy(p);camera.lookAt(look);
      if(previousRotation)expect(previousRotation.angleTo(camera.quaternion)).toBeLessThan(.04);
      previousRotation=camera.quaternion.clone();
    }
    expect(p.distanceTo(end)).toBeLessThan(1e-8);expect(look.distanceTo(endLook)).toBeLessThan(1e-8);
  });
  it('removes overlapping bridge tops while leaving the entire centreline supported',()=>{
    const data=stages[4],original=JSON.stringify(data),islands=data.objects.filter(o=>o.type==='cylinder'),models=data.objects.filter(o=>o.properties?.subType==='osaka_path').map(o=>createOsakaModel(o)!);
    const disks=islands.map(o=>{const mesh=new THREE.Mesh(new THREE.CylinderGeometry(o.scale.x/2,o.scale.x/2,o.scale.y,16),new THREE.MeshBasicMaterial());mesh.position.copy(o.position);mesh.rotation.set(o.rotation.x,o.rotation.y,o.rotation.z);mesh.updateMatrixWorld(true);return mesh;});
    const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);let overlapBefore=0,overlapAfter=0;
    const inspect=(meshes:THREE.Mesh[])=>{let overlaps=0;for(const o of islands)for(let x=-6.1;x<6.1;x+=.297)for(let z=-6.1;z<6.1;z+=.311){ray.set(new THREE.Vector3(o.position.x+x,16.1,o.position.z+z),down);const hits=ray.intersectObjects(meshes,false).filter(h=>Math.abs(h.point.y-16)<1e-5);if(hits.length>1)overlaps++;}return overlaps;};
    try{
      const meshes=models.flatMap(m=>m.meshes);models.forEach(m=>m.group.updateMatrixWorld(true));overlapBefore=inspect([...meshes,...disks]);
      meshes.forEach(m=>trimSushiBridgeJoins(m,islands));overlapAfter=inspect([...meshes,...disks]);
      expect(overlapBefore).toBeGreaterThan(20);expect(overlapAfter).toBe(0);
      for(const object of data.objects.filter(o=>o.properties?.subType==='osaka_path'))for(const point of object.properties!.points as {x:number;y:number;z:number}[]){ray.set(new THREE.Vector3(point.x,point.y+.1,point.z),down);expect(ray.intersectObjects([...meshes,...disks],false).length).toBeGreaterThan(0);}
      expect(JSON.stringify(data)).toBe(original);expect(meshes).toHaveLength(5);
    }finally{models.forEach(m=>disposeStageResources(m.group));disks.forEach(m=>{m.geometry.dispose();(m.material as THREE.Material).dispose();});}
  });
});
