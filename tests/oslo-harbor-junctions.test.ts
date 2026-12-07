import {it,expect} from 'vitest';
import * as THREE from 'three';
import {WORLD_08_LEVEL_03_STAGES as stages} from '../src/levels/world-08/level-03-stages';
import {createOsloModel} from '../src/levels/world-08/OsloModels';
import {disposeStageResources} from '../src/rendering/StageResources';
import {createNorwayModel} from '../src/levels/world-08/NorwayModels';
import {stabilizeNeonSurfaces} from '../src/levels/world-07/NeonSurfaces';

it('keeps the widened harbor junctions single-surfaced around the hub and circular pads',()=>{
 const object=structuredClone(stages[8].objects.find(o=>o.id.endsWith('radial-harbor-spokes'))!);
 object.position={x:0,y:0,z:0};object.rotation={x:0,y:0,z:0};object.scale={x:1,y:1,z:1};
 const model=createOsloModel(object)!;
 const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0),origin=new THREE.Vector3(),duplicates:number[][]=[];
 try{
  model.group.updateMatrixWorld(true);
  const radius=Number(object.properties!.radius);
  for(let x=-7.913;x<8;x+=.31)for(let z=-radius*.85;z<8;z+=.307){
   ray.set(origin.set(x,1,z),down);
   const hits=ray.intersectObjects(model.meshes,false).filter(h=>Math.abs(h.point.y)<1e-5);
   if(hits.length>1)duplicates.push([x,z,hits.length]);
  }
  expect(duplicates.slice(0,10)).toEqual([]);
 }finally{disposeStageResources(model.group);}
});

it('separates the hub and rotating arms in depth without moving their geometry or adding draw calls',()=>{
 const objects=stages[8].objects.filter(o=>/radial-harbor-spokes|harbor-goal-island/.test(o.id));
 const models=objects.map(o=>createNorwayModel(o)!);
 const root=new THREE.Group();models.forEach(m=>root.add(m.group));
 const buffers=models.map(m=>m.meshes.map(mesh=>mesh.geometry.getAttribute('position').array));
 const transforms=models.map(m=>m.group.position.toArray());
 try{
  stabilizeNeonSurfaces(root);
  const offsets=models.map(m=>(m.meshes[0].material as THREE.Material).polygonOffsetUnits);
  expect(Math.abs(offsets[0]-offsets[1])).toBeGreaterThanOrEqual(8);
  models.forEach((m,index)=>{
   expect(m.group.position.toArray()).toEqual(transforms[index]);
   m.meshes.forEach((mesh,i)=>expect(mesh.geometry.getAttribute('position').array).toBe(buffers[index][i]));
   expect(m.group.userData.neonDepthBias).toBe(4);
  });
 }finally{disposeStageResources(root);}
});
