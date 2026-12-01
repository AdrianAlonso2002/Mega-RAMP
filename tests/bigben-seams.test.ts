import {it,expect} from 'vitest';
import * as THREE from 'three';
import {createBigBenModel} from '../src/levels/world-06/BigBenModels';
import {towerTraps} from '../src/levels/world-06/BigBenRoutes';
import type {LevelObjectData} from '../src/levels/LevelTypes';
function fixture(kind:string){
  const obj:LevelObjectData={id:kind,type:'decoration',position:{x:0,y:0,z:0},rotation:{x:0,y:0,z:0},scale:{x:1,y:1,z:1},properties:{subType:`bigben_${kind}`}};
  const model=createBigBenModel(obj)!;model.group.updateMatrixWorld(true);
  const hits=(origin:THREE.Vector3,direction:THREE.Vector3)=>new THREE.Raycaster(origin,direction).intersectObjects(model.meshes,true);
  const dispose=()=>model.group.traverse(node=>{if(node instanceof THREE.Mesh){node.geometry.dispose();for(const m of Array.isArray(node.material)?node.material:[node.material])m.dispose();}});
  return {hits,dispose};
}
it('keeps one exposed surface where the bridge span and handrails meet both towers',()=>{
  const {hits,dispose}=fixture('bridge');try{
    for(const side of [-1,1])for(const [y,z] of [[22.23,.137],[25.03,3.027]]){
      const front=hits(new THREE.Vector3(side*25,y,z),new THREE.Vector3(-side,0,0));
      expect(front.filter(hit=>Math.abs(hit.point.x-side*16)<1e-5)).toHaveLength(1);
    }
  }finally{dispose();}
});
it('joins every trap frame without duplicated faces at its four corners, retaining the opening',()=>{
  const {hits,dispose}=fixture('tower');try{
    for(const trap of towerTraps())for(const side of [-1,1])for(const vertical of [-1,1]){
      const p=trap.position.clone(),normal=trap.direction.clone(),u=trap.edge%2?p.z:p.x;
      p.addScaledVector(normal,-4.85);p.y+=vertical*.88;
      if(trap.edge%2)p.z=u+side*1.77;else p.x=u+side*1.77;
      const front=hits(p,normal).filter(hit=>Math.abs(Math.abs(trap.edge%2?hit.point.x:hit.point.z)-13.32)<1e-4);
      expect(front,`trap ${trap.index}, corner ${side}/${vertical}`).toHaveLength(1);
    }
    for(const side of [-1,1])for(const other of [-1,1]){
      const front=hits(new THREE.Vector3(side*14.05,20.31,other*22),new THREE.Vector3(0,0,-other));
      expect(front.filter(hit=>Math.abs(hit.point.z-other*14.5)<1e-5)).toHaveLength(1);
    }
  }finally{dispose();}
});
