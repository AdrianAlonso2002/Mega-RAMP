import {it,expect} from 'vitest';
import * as THREE from 'three';
import {WORLD_08_LEVEL_01_STAGES as stages} from '../src/levels/world-08/level-01-stages';
import {createNorwayModel} from '../src/levels/world-08/NorwayModels';
import {NorwayLevel} from '../src/levels/world-08/NorwayLevel';
import {stabilizeNeonSurfaces} from '../src/levels/world-07/NeonSurfaces';
import {disposeStageResources} from '../src/rendering/StageResources';
import type {PhysicsWorld} from '../src/physics/PhysicsWorld';
it.each([7,9,10])('does not show the removed bottom hint in M8-N1-E%s',stage=>{
 expect(new NorwayLevel({} as PhysicsWorld,stages[stage]).mechanicHint).toBeNull();
});
it.each(['low','medium','high'])('cleans E7 walkway turns in %s quality without changing paths or mesh count',quality=>{
 const paths=stages[7].objects.filter(o=>o.properties?.subType==='norway_path'),before=JSON.stringify(paths),models=paths.map(o=>createNorwayModel(o,quality)!);
 const root=new THREE.Group(),ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);models.forEach(m=>root.add(m.group));root.updateMatrixWorld(true);
 try{
  stabilizeNeonSurfaces(root);let overlaps=0;
  for(const [cx,cz]of [[-76,8],[-58,8],[-58,0],[60,0],[60,-12]])for(let x=cx-1.719;x<cx+1.72;x+=.181)for(let z=cz-1.713;z<cz+1.72;z+=.193){ray.set(new THREE.Vector3(x,38,z),down);const tops=ray.intersectObjects(models.flatMap(m=>m.meshes),false).filter(h=>h.face!.normal.y>.8);if(tops.length>1&&Math.abs(tops[0].point.y-tops[1].point.y)<1e-5)overlaps++;}
  expect(overlaps).toBe(0);
  for(let i=0;i<paths.length;i++)for(const p of (paths[i].properties!.points as {x:number;y:number;z:number}[]).slice(1,-1)){ray.set(new THREE.Vector3(p.x,p.y+.1,p.z),down);expect(ray.intersectObjects(models[i].meshes,false)[0]).toBeDefined();}
  expect(JSON.stringify(paths)).toBe(before);expect(models.every(m=>m.meshes.length===1)).toBe(true);
 }finally{models.forEach(m=>disposeStageResources(m.group));}
});
