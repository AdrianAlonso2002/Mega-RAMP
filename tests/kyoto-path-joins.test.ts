import {it,expect} from 'vitest';
import * as THREE from 'three';
import {createKyotoModel} from '../src/levels/world-07/KyotoModels';
import {WORLD_07_LEVEL_01_STAGES as stages} from '../src/levels/world-07/level-01-stages';

it('has one floor surface through Golden Pavilion’s tight first turn, preserving the saved centreline',()=>{
  const object=stages[8].objects.find(o=>o.properties?.subType==='kyoto_path')!,before=JSON.stringify(object);
  const model=createKyotoModel(object)!,ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
  model.group.updateMatrixWorld(true);
  const points=object.properties!.points as {x:number;y:number;z:number}[];
  try{
    for(let x=25.737;x<29;x+=.121)for(let z=-1.263;z<2;z+=.117){
      ray.set(new THREE.Vector3(x,18.1,z),down);
      const top=ray.intersectObjects(model.meshes,false).filter(hit=>Math.abs(hit.point.y-18)<1e-5);
      expect(top.length,`floor overlap at ${x}, ${z}`).toBeLessThanOrEqual(1);
    }
    for(let i=1;i<points.length-1;i++){
      const p=points[i];ray.set(new THREE.Vector3(p.x,p.y+.1,p.z),down);
      const hit=ray.intersectObjects(model.meshes,false)[0];expect(hit,`centre section ${i}`).toBeDefined();expect(hit.point.y).toBeCloseTo(p.y,4);
    }
    expect(JSON.stringify(object)).toBe(before);expect(model.meshes).toHaveLength(1);
  }finally{model.group.traverse(node=>{if(node instanceof THREE.Mesh){node.geometry.dispose();for(const m of Array.isArray(node.material)?node.material:[node.material])m.dispose();}});}
});
