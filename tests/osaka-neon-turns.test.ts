import {it,expect} from 'vitest';
import * as THREE from 'three';
import {WORLD_07_LEVEL_03_STAGES as stages} from '../src/levels/world-07/level-03-stages';
import {createOsakaModel} from '../src/levels/world-07/OsakaModels';
import {stabilizeNeonSurfaces} from '../src/levels/world-07/NeonSurfaces';
import {disposeStageResources} from '../src/rendering/StageResources';

it('keeps the E7 neon turns single-surfaced with every route point supported',()=>{
 const paths=stages[7].objects.filter(o=>o.properties?.subType==='osaka_path'),before=JSON.stringify(paths),models=paths.map(o=>createOsakaModel(o)!);
 const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
 try{
  models.forEach((model,index)=>{
   model.group.updateMatrixWorld(true);stabilizeNeonSurfaces(model.group);
   const points=paths[index].properties!.points as {x:number;y:number;z:number}[];
   let overlaps=0;
   for(let x=-48.017;x<58;x+=.467)for(let z=-39.013;z<33;z+=.453){ray.set(new THREE.Vector3(x,24.1,z),down);const hits=ray.intersectObjects(model.meshes,false).filter(h=>Math.abs(h.point.y-24)<1e-5);if(hits.length>1)overlaps++;}
   expect(overlaps,paths[index].id).toBe(0);
   for(const p of points.slice(1,-1)){ray.set(new THREE.Vector3(p.x,p.y+.1,p.z),down);expect(ray.intersectObjects(model.meshes,false)[0],paths[index].id+JSON.stringify(p)).toBeDefined();}
   expect(model.meshes).toHaveLength(1);
  });
  expect(JSON.stringify(paths)).toBe(before);
 }finally{models.forEach(m=>disposeStageResources(m.group));}
});
