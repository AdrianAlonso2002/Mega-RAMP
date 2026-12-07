import {it,expect} from 'vitest';
import * as THREE from 'three';
import {WORLD_08_LEVEL_04_STAGES as stages} from '../src/levels/world-08/level-04-stages';
import {createNorwayModel} from '../src/levels/world-08/NorwayModels';
import {stabilizeNeonSurfaces} from '../src/levels/world-07/NeonSurfaces';
import {disposeStageResources} from '../src/rendering/StageResources';

it('keeps the E7 tight turns single-surfaced without changing the saved route',()=>{
 const object=stages[7].objects.find(o=>o.id.endsWith('road-to-nowhere'))!,before=JSON.stringify(object),model=createNorwayModel(object)!;
 const root=new THREE.Group(),ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);root.add(model.group);
 const original=model.meshes.map(mesh=>{const copy=new THREE.Mesh(mesh.geometry.clone(),mesh.material);copy.matrixWorld.copy(mesh.matrixWorld);return copy;});
 try{
  stabilizeNeonSurfaces(root);let overlaps=0,missing=0;
  for(const [cx,cz] of [[-74,-30],[-34,-30],[-34,28],[25,28],[25,-18],[-19,-18],[-19,16],[12,16],[12,-7],[-7,-7]]){
   for(let x=cx-1.173;x<cx+1.18;x+=.137)for(let z=cz-1.179;z<cz+1.18;z+=.139){
    ray.set(new THREE.Vector3(x,28.2,z),down);
    const top=ray.intersectObjects(model.meshes,false).filter(h=>Math.abs(h.point.y-28)<1e-5);
    const previous=ray.intersectObjects(original,false).filter(h=>Math.abs(h.point.y-28)<1e-5);
    if(previous.length&&!top.length)missing++;
    if(top.length>1)overlaps++;
   }
  }
  expect(overlaps).toBe(0);
  expect(missing).toBe(0);
  const points=object.properties!.points as {x:number;y:number;z:number}[];
  for(const p of points.slice(1,-1).filter(p=>p.y===28)){
   ray.set(new THREE.Vector3(p.x,p.y+.1,p.z),down);
   const hit=ray.intersectObjects(model.meshes,false).find(h=>Math.abs(h.point.y-p.y)<1e-4);
   if(hit)expect(hit.point.y).toBeCloseTo(p.y,4);
   else{
    // At an exact shared vertex Float32 triangulation can miss the vertical ray.
    // Check a non-diagonal stencil within 1.3 mm of shared Float32 seams.
    for(const [dx,dz] of [[-.001,-.001],[0,-.001],[.001,-.001],[-.001,0],[.001,0],[-.001,.001],[0,.001],[.001,.001]]){
     ray.set(new THREE.Vector3(p.x+dx,p.y+.1,p.z+dz*1.3),down);
     const nearby=ray.intersectObjects(model.meshes,false)[0],previous=ray.intersectObjects(original,false).find(h=>Math.abs(h.point.y-p.y)<1e-5);if(previous){expect(nearby,JSON.stringify({p,dx,dz})).toBeDefined();expect(nearby!.point.y).toBeCloseTo(p.y,3);}
    }
   }
  }
  expect(JSON.stringify(object)).toBe(before);expect(model.meshes).toHaveLength(1);
 }finally{original.forEach(mesh=>mesh.geometry.dispose());disposeStageResources(root);}
}, 15_000);

