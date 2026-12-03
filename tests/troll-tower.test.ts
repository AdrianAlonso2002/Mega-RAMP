import {it,expect} from 'vitest';
import * as THREE from 'three';
import {trollTowerLayout} from '../src/levels/world-08/TrollTowerLayout';
import {createNorwayModel} from '../src/levels/world-08/NorwayModels';
import {disposeStageResources} from '../src/rendering/StageResources';
import type {LevelObjectData} from '../src/levels/LevelTypes';
it('narrows continuously to half width and rises above the summit before a short inward landing',()=>{
 const {route,height,bodyRadius,railsUntil}=trollTowerLayout();
 expect(route.widths[0]).toBe(2.4);expect(route.widths.at(-1)).toBeCloseTo(1.2);
 expect(route.widths.every((w,i)=>!i||w<=route.widths[i-1])).toBe(true);
 expect(Math.max(...route.points.map(p=>p.y))).toBeCloseTo(height+.65);
 const end=route.points.at(-1)!;expect(Math.hypot(end.x,end.z)).toBeLessThan(bodyRadius);expect(end.y).toBeCloseTo(height+.035);
 expect(route.points[Math.round(railsUntil*(route.points.length-1))].y).toBeCloseTo(height/2,0);
});
it.each(['low','medium','high'])('has one summit surface, supported access and no upper red rails in %s quality',quality=>{
 const o:LevelObjectData={id:'w8n1e9-troll-tower',type:'decoration',position:{x:0,y:0,z:0},rotation:{x:0,y:0,z:0},scale:{x:1,y:1,z:1},properties:{subType:'norway_tower',height:48,radius:11,width:2.4,turns:4}},before=JSON.stringify(o),model=createNorwayModel(o,quality)!;
 model.group.updateMatrixWorld(true);const ray=new THREE.Raycaster(new THREE.Vector3(.173,52,.219),new THREE.Vector3(0,-1,0));
 try{
  expect(ray.intersectObjects(model.meshes,false).filter(h=>Math.abs(h.point.y-48)<1e-5)).toHaveLength(1);
  const {route,helixEnd}=trollTowerLayout();
  for(const p of route.points.slice(helixEnd)){ray.set(new THREE.Vector3(p.x,p.y+.1,p.z),new THREE.Vector3(0,-1,0));const hit=ray.intersectObjects(model.meshes,false)[0];expect(hit).toBeDefined();expect(hit.point.y).toBeCloseTo(p.y,3);}
  const red=new THREE.Color(0xbb462c);let count=0;
  for(const mesh of model.meshes){const colors=mesh.geometry.getAttribute('color'),positions=mesh.geometry.getAttribute('position');for(let i=0;i<colors.count;i++)if(Math.abs(colors.getX(i)-red.r)+Math.abs(colors.getY(i)-red.g)+Math.abs(colors.getZ(i)-red.b)<1e-5){count++;expect(positions.getY(i)).toBeLessThan(24.6);}}
  expect(count).toBeGreaterThan(0);expect(JSON.stringify(o)).toBe(before);
 }finally{disposeStageResources(model.group);}
});
