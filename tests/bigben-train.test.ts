import {describe,it,expect} from 'vitest';
import * as THREE from 'three';
import {createBigBenModel} from '../src/levels/world-06/BigBenModels';
import type {LevelObjectData} from '../src/levels/LevelTypes';

function train(closed=false,modern=false){
  const obj:LevelObjectData={id:'train',type:'decoration',position:{x:0,y:0,z:0},rotation:{x:0,y:0,z:0},scale:{x:1,y:1,z:1},properties:{subType:'bigben_steam_train',closed,modern}};
  const model=createBigBenModel(obj)!;model.group.updateMatrixWorld(true);
  const hits=(origin:THREE.Vector3,direction:THREE.Vector3)=>new THREE.Raycaster(origin,direction).intersectObjects(model.meshes,false);
  const dispose=()=>model.group.traverse(node=>{if(node instanceof THREE.Mesh){node.geometry.dispose();for(const material of Array.isArray(node.material)?node.material:[node.material])material.dispose();}});
  return {model,hits,dispose};
}
describe('Big Ben train surfaces',()=>{
  it.each([false,true])('has one exposed face at the brown/body seam on both sides and ends: modern %s',modern=>{
    const {hits,dispose}=train(true,modern);
    try{
      for(const y of [.46,.475,.49,.4999,.5001,.53])for(const side of [-1,1]){
        const lateral=hits(new THREE.Vector3(side*8,y,.137),new THREE.Vector3(-side,0,0));
        expect(lateral.filter(hit=>Math.abs(hit.point.x-side*2.75)<1e-5),`side ${side}, y ${y}`).toHaveLength(1);
        const end=hits(new THREE.Vector3(.137,y,side*26),new THREE.Vector3(0,0,-side));
        expect(end.filter(hit=>Math.abs(hit.point.z-side*11.5)<1e-5),`end ${side}, y ${y}`).toHaveLength(1);
      }
    }finally{dispose();}
  });
  it.each([[false,false],[false,true],[true,false],[true,true]])('retains the floor height and batching, separating the underside from the station: closed %s, modern %s',(closed,modern)=>{
    const {model,hits,dispose}=train(closed,modern);
    try{
      expect(model.meshes).toHaveLength(1);
      const underside=hits(new THREE.Vector3(.2,-2,.1),new THREE.Vector3(0,1,0))[0];
      expect(underside.point.y).toBeCloseTo(.02,5);
      if(!closed){
        const floor=hits(new THREE.Vector3(.2,1.5,.1),new THREE.Vector3(0,-1,0))[0];expect(floor.point.y).toBeCloseTo(.5,5);
      }
      const bounds=new THREE.Box3().setFromObject(model.group);expect(bounds.min.z).toBeCloseTo(modern?(closed?-11.5:-11.75):-21.5,4);
      const normals=model.meshes[0].geometry.getAttribute('normal');expect(Array.from(normals.array).every(Number.isFinite)).toBe(true);
    }finally{dispose();}
  });
  it('joins the uprights to the roof without closing the central entrance',()=>{
    const {hits,dispose}=train();try{
      const supports=hits(new THREE.Vector3(5,4.25,-10.03),new THREE.Vector3(-1,0,0));expect(supports.length).toBeGreaterThan(0);
      expect(supports[0].point.x).toBeCloseTo(2.79,4);
      const doorway=hits(new THREE.Vector3(0,2.4,14),new THREE.Vector3(0,0,-1));expect(doorway[0].point.z).toBeLessThan(-11);
    }finally{dispose();}
  });
});
