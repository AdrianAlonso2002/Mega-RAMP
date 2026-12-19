import {describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {SceneQuality} from '../src/rendering/SceneQuality';
import {SharedTextureCache,disposeStageResources} from '../src/rendering/StageResources';
<<<<<<< Updated upstream
import {instanceStaticDecorations} from '../src/rendering/StaticInstances';

describe('Bounded render work',()=>{
=======
import {denseStages, instanceStaticDecorations, mergeRigidSurfaces} from '../src/rendering/StaticInstances';
import {readFileSync} from 'node:fs';

describe('Bounded render work',()=>{
 it('covers exactly the 23 stages above 200 calls in the medium overview',()=>{
   const ids = new Set<number>();
   for (const file of ['world-one-after','world-2-after','world-3-after','world-4-after','level-atlas']) {
     const report = JSON.parse(readFileSync('reports/qa/' + file + '.json', 'utf8'));
     for (const row of report.results) {
       if (row.quality !== 'medium' || row.calls <= 200) continue;
       const [world, level, stage] = row.stage.split('-').map(Number);
       ids.add(world * 1000 + level * 100 + stage);
     }
   }
   expect(ids.size).toBe(23);
   expect(denseStages).toEqual(ids);
 });
 it('keeps animated, distant and transparent parts independent and preserves collision sources',()=>{
   const root = new THREE.Group(), group = new THREE.Group();
   root.position.x = 9;
   root.add(group);
   group.position.x = 2;
   const parts = [0, 2, 4, 6, 90].map((x,i)=>{
     const m = new THREE.MeshStandardMaterial({transparent:i===3});
     const part = new THREE.Mesh(new THREE.BoxGeometry(i+1, 1, 1), m);
     part.position.x = x;
     group.add(part);
     return part;
   });
   parts[2].userData.animatedPart = true;
   expect(mergeRigidSurfaces(root, new Set([group.uuid]))).toBe(1);
   const batch = root.getObjectByName('rigid-surface-batch') as THREE.Mesh;
   expect(batch.geometry.index?.count).toBe(72);
   expect(parts.map(m=>m.visible)).toEqual([false,false,true,true,true]);
   root.updateMatrixWorld(true);
   const ray = new THREE.Raycaster(new THREE.Vector3(11,5,0), new THREE.Vector3(0,-1,0));
   expect(ray.intersectObject(parts[0])[0].distance).toBeCloseTo(4.5);
   expect(ray.intersectObject(batch)[0].distance).toBeCloseTo(4.5);
   disposeStageResources(root);
 });
 it('keeps matching geometry with distinct texture maps or shadow settings separate',()=>{
   const root = new THREE.Group();
   const shared = new THREE.Texture();
   for (let i=0;i<3;i++) {
     const mesh = new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({map:i===1?new THREE.Texture():shared}));
     mesh.userData.graphicsNoShadow = i === 2;
     root.add(mesh);
   }
   expect(instanceStaticDecorations(root,new Set(),true)).toBe(0);
   expect(mergeRigidSurfaces(root,new Set(),true)).toBe(0);
   disposeStageResources(root);
 });
>>>>>>> Stashed changes
 it('shares one grain program across surface families while retaining independent uniforms and finishes',()=>{
  const root=new THREE.Group(),quality=new SceneQuality();
  const meshes=['wood','stone','food'].map(family=>{
   const material=new THREE.MeshStandardMaterial({color:0xc9a075});material.userData.graphicsSurface=family;
   const mesh=new THREE.Mesh(new THREE.BoxGeometry(),material);root.add(mesh);return mesh;
  });
  quality.setQuality('high');quality.prepare(root);
  const programs=meshes.map(mesh=>mesh.material.customProgramCacheKey());expect(new Set(programs).size).toBe(1);
  const shaders=meshes.map(mesh=>{
   const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
   mesh.material.onBeforeCompile(shader as any,{} as THREE.WebGLRenderer);return shader as any;
  });
  expect(new Set(shaders.map(s=>s.fragmentShader)).size).toBe(1);
  expect(new Set(shaders.map(s=>s.uniforms.qualityGrainScale.value.toArray().join(','))).size).toBe(3);
  expect(meshes.every(mesh=>mesh.material.color.getHex()===0xc9a075)).toBe(true);
  quality.dispose();
 });
 it('handles a changed material immediately at the next preparation without reading every static material',()=>{
  const root=new THREE.Group();for(let i=0;i<1000;i++)root.add(new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshPhongMaterial()));
  const quality=new SceneQuality();quality.prepare(root);
  const getter=vi.spyOn(root.children[0] as THREE.Mesh,'material','get');
  for(let i=0;i<100;i++)quality.prepare(root);expect(getter).not.toHaveBeenCalled();
  const changed=root.children[500] as THREE.Mesh;changed.material=new THREE.MeshPhongMaterial({color:0xff0000});quality.prepare(root);
  expect((changed.material as THREE.MeshPhongMaterial).color.getHex()).toBe(0xff0000);
  quality.dispose();expect(Object.getOwnPropertyDescriptor(changed,'material')?.get).toBeUndefined();
 });
 it('keeps normalized and raw vertex colours in separate batches',()=>{
  const root=new THREE.Group(), group=new THREE.Group();
  group.userData.levelObjectId='trees';root.add(group);
  for(const normalized of [false,true]){
   const geometry=new THREE.BoxGeometry();
   geometry.setAttribute('color',new THREE.BufferAttribute(new Uint8Array(geometry.attributes.position.count*3).fill(100),3,normalized));
   group.add(new THREE.Mesh(geometry,new THREE.MeshPhongMaterial({vertexColors:true})));
  }
  expect(instanceStaticDecorations(root,new Set(['trees']))).toBe(0);
  disposeStageResources(root);
 });
 it('instances identical static parts while retaining their raycast sources and releases geometry once',()=>{
  const root=new THREE.Group(),ids=new Set<string>();
  for(let i=0;i<4;i++){const group=new THREE.Group();group.userData.levelObjectId=`tree${i}`;ids.add(`tree${i}`);group.position.x=i*4;group.add(new THREE.Mesh(new THREE.BoxGeometry(1,2,1),new THREE.MeshPhongMaterial({color:0x334455})));root.add(group);}
  expect(instanceStaticDecorations(root,ids)).toBe(3);
  const batch=root.children.find(c=>c instanceof THREE.InstancedMesh) as THREE.InstancedMesh;expect(batch.count).toBe(4);
  const source=root.children[0].children[0] as THREE.Mesh;expect(source.visible).toBe(false);
  const ray=new THREE.Raycaster(new THREE.Vector3(0,5,0),new THREE.Vector3(0,-1,0));expect(ray.intersectObject(source)).not.toHaveLength(0);
  const dispose=vi.spyOn(source.geometry,'dispose');disposeStageResources(root);expect(dispose).toHaveBeenCalledOnce();
 });
 it('preserves local transforms and independent animated pivots',()=>{
  const body=new THREE.Group(), head=new THREE.Group();
  body.position.set(1,2,3);body.rotation.y=.4;body.add(head);
  const material=new THREE.MeshStandardMaterial(), geometry=new THREE.BoxGeometry();
  for(const parent of [body,head])for(const x of [-1,1]){
    const mesh=new THREE.Mesh(geometry,material);mesh.position.x=x;parent.add(mesh);
  }
  for(const parent of [body,head])expect(instanceStaticDecorations(parent,new Set(),true)).toBe(1);
  head.rotation.x=.6;head.position.y=2;body.updateMatrixWorld(true);
  for(const parent of [body,head]){
    const batch=parent.children.find(n=>n instanceof THREE.InstancedMesh) as THREE.InstancedMesh;
    const sources=parent.children.filter(n=>n.userData.instanceSource);
    expect(sources).toHaveLength(2);
    sources.forEach((source,i)=>{
      const matrix=new THREE.Matrix4();batch.getMatrixAt(i,matrix);
      matrix.premultiply(batch.matrixWorld).elements.forEach((value,k)=>expect(value).toBeCloseTo(source.matrixWorld.elements[k],5));
    });
  }
  disposeStageResources(body);
 });
 it('evicts old inactive textures while protecting live scene and preview textures',()=>{
  const cache=new SharedTextureCache(),a=new THREE.Texture(),live=new THREE.Texture(),sphere=new THREE.Texture();cache.set('old',a);cache.set('live',live);cache.set('sphere_rony',sphere);
  const dispose=vi.spyOn(a,'dispose'),liveDispose=vi.spyOn(live,'dispose');cache.prune(2,new Set([live]));expect(dispose).toHaveBeenCalledOnce();expect(liveDispose).not.toHaveBeenCalled();expect(cache.has('sphere_rony')).toBe(true);
 });
});
