import {expect,it} from 'vitest';
import * as THREE from 'three';
import {createMuseumModel} from '../src/levels/world-06/MuseumModels';
import type {LevelObjectData} from '../src/levels/LevelTypes';

it('joins the Roman arch stones without overlapping front faces, outer gaps or blocking the opening',()=>{
  const obj={id:'roman-arch',type:'decoration',position:new THREE.Vector3(),rotation:new THREE.Vector3(),scale:new THREE.Vector3(1,1,1),properties:{subType:'museum_roman_arch'}} as LevelObjectData;
  const model=createMuseumModel(obj)!;model.group.updateMatrixWorld(true);
  const caster=new THREE.Raycaster();
  try{
    for(let seam=1;seam<14;seam++)for(const offset of [-.012,.012])for(const radius of [2.62,3.8]){
      const angle=seam*Math.PI/14+offset;
      caster.set(new THREE.Vector3(Math.cos(angle)*radius,5.1+Math.sin(angle)*radius,5),new THREE.Vector3(0,0,-1));caster.far=10;
      const front=caster.intersectObjects(model.meshes,false).filter(hit=>Math.abs(hit.point.z-1.05)<1e-5);
      expect(front,`seam ${seam}, offset ${offset}, radius ${radius}`).toHaveLength(1);
    }
    for(let i=0;i<13;i++){
      const angle=(i+.3)*Math.PI/13;
      caster.set(new THREE.Vector3(Math.cos(angle)*2.3,5.1+Math.sin(angle)*2.3,5),new THREE.Vector3(0,0,-1));
      expect(caster.intersectObjects(model.meshes,false)).toHaveLength(0);
    }
    expect(new THREE.Box3().setFromObject(model.group).max.y).toBeCloseTo(9.05);
  }finally{
    model.group.traverse(node=>{if(node instanceof THREE.Mesh){node.geometry.dispose();for(const material of Array.isArray(node.material)?node.material:[node.material])material.dispose();}});
  }
});
