import {applyRequestedStageUpdates} from '../src/levels/RequestedStageUpdates';
import {it,expect} from 'vitest';import * as THREE from 'three';
import {WORLD_07_LEVEL_04_STAGES as stages} from '../src/levels/world-07/level-04-stages';
import {createTokyoModel} from '../src/levels/world-07/TokyoModels';
import {upgradeTokyoPinball,pinballSurfacePoint} from '../src/levels/world-07/PinballLayout';
import {stabilizeNeonSurfaces} from '../src/levels/world-07/NeonSurfaces';
import {disposeStageResources} from '../src/rendering/StageResources';
it('regrades old pinballs once and retains unrelated editor objects and horizontal placement',()=>{
 const d=structuredClone(stages[3]);delete d.properties!.pinballInclineRevision;
 const points=d.objects.find(o=>o.id==='w7n4e3-pachinko-table')!.properties!.points as {x:number;y:number;z:number}[];
 d.objects=d.objects.filter(o=>o.id==='w7n4e3-pachinko-table');const table=d.objects[0];table.rotation.x=.4;table.position={x:0,y:0,z:0};const xz=points.map(p=>[p.x,p.z]);for(const p of points)p.y=16+(12-p.z)*.2;
 const custom={id:'obj-custom-preserved',type:'decoration' as const,position:{x:1,y:2,z:3},rotation:{x:0,y:0,z:0},scale:{x:1,y:1,z:1}};d.objects.push(custom);
 expect(upgradeTokyoPinball(d)).toBe(true);const low=pinballSurfacePoint(d,0),high=pinballSurfacePoint(d,1);expect(Math.atan2(high.y-low.y,low.z-high.z)*180/Math.PI).toBeCloseTo(70);expect(high.distanceTo(low)).toBeCloseTo(Math.hypot(64,12.8));
 expect(points.map(p=>[p.x,p.z])).toEqual(xz);expect(custom.position).toEqual({x:1,y:2,z:3});const before=JSON.stringify(d);expect(upgradeTokyoPinball(d)).toBe(false);expect(JSON.stringify(d)).toBe(before);
});
it('removes coplanar faces at the E6 turns without changing its centreline or adding meshes',()=>{
 const o=stages[6].objects.find(o=>o.properties?.subType==='tokyo_path')!,before=JSON.stringify(o),model=createTokyoModel(o)!;
 const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);model.group.updateMatrixWorld(true);
 try{stabilizeNeonSurfaces(model.group);
 for(const [cx,cz] of [[-58,0],[-58,-8],[-38,-8],[-38,8],[-18,8],[2,-8],[22,-8],[22,8],[42,8],[62,8],[62,0]])for(let x=cx-1.813;x<cx+1.8;x+=.223)for(let z=cz-1.817;z<cz+1.8;z+=.217){ray.set(new THREE.Vector3(x,25,z),down);const tops=ray.intersectObjects(model.meshes,false).filter(h=>Math.abs(h.point.y-17)<1e-5);expect(tops.length).toBeLessThanOrEqual(1);}
 for(const p of (o.properties!.points as {x:number;y:number;z:number}[]).slice(1,-1)){ray.set(new THREE.Vector3(p.x,p.y+.1,p.z),down);expect(ray.intersectObjects(model.meshes,false)[0]).toBeDefined();}
 expect(JSON.stringify(o)).toBe(before);expect(model.meshes).toHaveLength(1);
 }finally{disposeStageResources(model.group);}
});

it.each(['low','medium','high'])('keeps E7 walkway turns single-surfaced in %s quality without altering the route',quality=>{
 const paths=stages[7].objects.filter(o=>o.properties?.subType==='tokyo_path'),before=JSON.stringify(paths),models=paths.map(o=>createTokyoModel(o,quality)!);
 const root=new THREE.Group(),ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);models.forEach(m=>root.add(m.group));root.updateMatrixWorld(true);
 try{
  stabilizeNeonSurfaces(root);
  const meshes=models.flatMap(m=>m.meshes);let overlaps=0;
  for(const [cx,cz] of [[-60,-34],[-50,-34],[-50,-24],[-40,-24],[-40,-10],[12,-10],[12,0]])for(let x=cx-1.719;x<cx+1.72;x+=.187)for(let z=cz-1.713;z<cz+1.72;z+=.193){ray.set(new THREE.Vector3(x,23.1,z),down);const tops=ray.intersectObjects(meshes,false).filter(h=>Math.abs(h.point.y-23)<1e-5);if(tops.length>1)overlaps++;}
  expect(overlaps).toBe(0);
  for(const path of paths)for(const p of (path.properties!.points as {x:number;y:number;z:number}[]).slice(1,-1)){ray.set(new THREE.Vector3(p.x,p.y+.1,p.z),down);expect(ray.intersectObjects(meshes,false)[0]).toBeDefined();}
  expect(JSON.stringify(paths)).toBe(before);expect(models.every(m=>m.meshes.length===1)).toBe(true);
 }finally{models.forEach(m=>disposeStageResources(m.group));}
});

it.each(['customSaved','userSaved','editorPublished'])('updates the old editor copy even with %s enabled',flag=>{
 const d=structuredClone(stages[3]);delete d.properties!.pinballInclineRevision;
 const table=d.objects.find(o=>o.id==='w7n4e3-pachinko-table')!;table.position={x:0,y:0,z:0};table.rotation={x:.4,y:0,z:0};
 const points=table.properties!.points as {x:number;y:number;z:number}[];for(const p of points)p.y=16+(12-p.z)*.2;
 if(flag==='customSaved')d.customSaved=true;else d.properties![flag]=true;
 const result=applyRequestedStageUpdates(d,7,4,3),low=pinballSurfacePoint(result,0),high=pinballSurfacePoint(result,1);
 expect(Math.atan2(high.y-low.y,low.z-high.z)*180/Math.PI).toBeCloseTo(70);
 const before=JSON.stringify(result);applyRequestedStageUpdates(result,7,4,3);expect(JSON.stringify(result)).toBe(before);
});
