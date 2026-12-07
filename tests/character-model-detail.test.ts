import {afterEach, describe, expect, it, vi} from 'vitest';
import * as THREE from 'three';
import {LevelBuilder} from '../src/levels/LevelBuilder';
import type {LevelObjectData} from '../src/levels/LevelTypes';
import {createAsturiasModel} from '../src/levels/world-05/AsturiasModels';
import {createCovadongaModel} from '../src/levels/world-05/CovadongaModels';
import {createBigBenModel} from '../src/levels/world-06/BigBenModels';
import {createNaraModel} from '../src/levels/world-07/NaraModels';
import {createNorwayModel} from '../src/levels/world-08/NorwayModels';
import {modelCollisionGeometry} from '../src/rendering/CharacterModelDetail';
import {disposeStageResources} from '../src/rendering/StageResources';
import {DecorationBodies} from '../src/levels/DecorationBodies';
import type {PhysicsWorld} from '../src/physics/PhysicsWorld';

const object = (subType:string):LevelObjectData => ({
  id:'detail-test',type:'decoration',position:{x:3,y:2,z:-4},rotation:{x:.08,y:.31,z:-.04},
  scale:{x:1.3,y:.8,z:1.6},properties:{subType,hasCollision:true},
});
const meshes = (root:THREE.Object3D) => {
  const result:THREE.Mesh[]=[];root.traverse(o=>{if(o instanceof THREE.Mesh)result.push(o);});return result;
};
afterEach(()=>vi.restoreAllMocks());

describe('Bounded character detail and original physics',()=>{
  for(const [kind,make] of [
    ['asturias_mafalda',(o:LevelObjectData,d:boolean)=>createAsturiasModel(o,d)!],
    ['asturias_gull',(o:LevelObjectData,d:boolean)=>createAsturiasModel(o,d)!],
    ['asturias_cov_cow',(o:LevelObjectData,d:boolean)=>createCovadongaModel(o,d)!],
    ['bigben_guard',(o:LevelObjectData,d:boolean)=>createBigBenModel(o,d)!],
    ['nara_deer',(o:LevelObjectData,d:boolean)=>createNaraModel(o,'medium',d)!],
    ['nara_mochi',(o:LevelObjectData,d:boolean)=>createNaraModel(o,'medium',d)!],
    ['norway_troll',(o:LevelObjectData,d:boolean)=>createNorwayModel(o,'medium',d)!],
  ] as const) {
    it(`preserves every collision vertex and animated pivot of ${kind}`,()=>{
      const source=object(kind), before=JSON.stringify(source), detailed=make(source,true), original=make(source,false);
      try {
        const visual=meshes(detailed.group),physical=meshes(original.group);
        expect(visual.length).toBe(physical.length);
        let detailedTriangles=0,originalTriangles=0;
        for(let i=0;i<visual.length;i++) {
          const collision=modelCollisionGeometry(visual[i]),expected=physical[i].geometry;
          expect(Array.from(collision.attributes.position.array)).toEqual(Array.from(expected.attributes.position.array));
          expect(collision.index?Array.from(collision.index.array):null).toEqual(expected.index?Array.from(expected.index.array):null);
          expect(visual[i].matrixWorld.elements).toEqual(physical[i].matrixWorld.elements);
          expect(visual[i].geometry.attributes.position.array.every(Number.isFinite)).toBe(true);
          const spy=vi.spyOn(collision,'dispose');
          visual[i].geometry.dispose();expect(spy).toHaveBeenCalledOnce();spy.mockRestore();
          detailedTriangles+=(visual[i].geometry.index?.count??visual[i].geometry.attributes.position.count)/3;
          originalTriangles+=(expected.index?.count??expected.attributes.position.count)/3;
        }
        expect(detailedTriangles).toBeGreaterThan(originalTriangles);
        // The guard is a complete mounted troop of three horses and three riders.
        expect(detailedTriangles).toBeLessThan(kind==='bigben_guard'?21000:9000);
        expect(JSON.stringify(source)).toBe(before);
      }finally{disposeStageResources(detailed.group);disposeStageResources(original.group);}
    });
  }

  it('uses the original light mesh for moving fallback collisions, including scale',()=>{
    const model=createAsturiasModel(object('asturias_gull'))!,wing=model.group.getObjectByName('wing-left')!.children[0] as THREE.Mesh;
    const create=vi.fn((..._args:unknown[])=>({body:{}}));
    const physics={createKinematicTrimesh:create} as unknown as PhysicsWorld;
    try{
      new DecorationBodies(physics).attach(wing);
      const expected=modelCollisionGeometry(wing).clone().scale(...wing.getWorldScale(new THREE.Vector3()).toArray());
      expect(Array.from(create.mock.calls[0][1] as unknown as Float32Array)).toEqual(Array.from(expected.attributes.position.array));
      expect(modelCollisionGeometry(wing).attributes.position.count).toBeLessThan(wing.geometry.attributes.position.count);
      expected.dispose();
    }finally{disposeStageResources(model.group);}
  });

  it('batches rigid couples while retaining their character pivots and smooth geometry',()=>{
    for(const make of [()=>LevelBuilder.createLitosDuoMesh(),()=>LevelBuilder.createMadridDuo132BMesh()]){
      const model=make();try{
        expect(model.meshes.length).toBeLessThanOrEqual(24);
        expect(model.group.children.filter(o=>o instanceof THREE.Group)).toHaveLength(2);
        for(const mesh of model.meshes)expect(mesh.geometry.attributes.position.array.every(Number.isFinite)).toBe(true);
      }finally{disposeStageResources(model.group);}
    }
  });

  it('keeps animated dog and cat parts addressable without changing their pivots',()=>{
    const dog=LevelBuilder.createDogMesh(),cat=LevelBuilder.createDogMesh('medium',1,'#ff9800',true);
    try{
      expect(cat.legs).toHaveLength(4);expect(cat.tailMesh.parent).toBe(cat.group);
      expect(cat.headGroup.position.toArray()).toEqual(dog.headGroup.position.toArray());
      expect(cat.tailMesh.geometry.type).toBe('TubeGeometry');
      expect(cat.headGroup.children.length).toBe(dog.headGroup.children.length+4);
    }finally{disposeStageResources(dog.group);disposeStageResources(cat.group);}
  });
});
