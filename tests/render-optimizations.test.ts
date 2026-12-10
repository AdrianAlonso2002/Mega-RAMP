import {describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {SceneQuality} from '../src/rendering/SceneQuality';
import {SharedTextureCache,disposeStageResources} from '../src/rendering/StageResources';
import {instanceStaticDecorations} from '../src/rendering/StaticInstances';

describe('Bounded render work',()=>{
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
 it('instances identical static parts while retaining their raycast sources and releases geometry once',()=>{
  const root=new THREE.Group(),ids=new Set<string>();
  for(let i=0;i<4;i++){const group=new THREE.Group();group.userData.levelObjectId=`tree${i}`;ids.add(`tree${i}`);group.position.x=i*4;group.add(new THREE.Mesh(new THREE.BoxGeometry(1,2,1),new THREE.MeshPhongMaterial({color:0x334455})));root.add(group);}
  expect(instanceStaticDecorations(root,ids)).toBe(3);
  const batch=root.children.find(c=>c instanceof THREE.InstancedMesh) as THREE.InstancedMesh;expect(batch.count).toBe(4);
  const source=root.children[0].children[0] as THREE.Mesh;expect(source.visible).toBe(false);
  const ray=new THREE.Raycaster(new THREE.Vector3(0,5,0),new THREE.Vector3(0,-1,0));expect(ray.intersectObject(source)).not.toHaveLength(0);
  const dispose=vi.spyOn(source.geometry,'dispose');disposeStageResources(root);expect(dispose).toHaveBeenCalledOnce();
 });
 it('evicts old inactive textures while protecting live scene and preview textures',()=>{
  const cache=new SharedTextureCache(),a=new THREE.Texture(),live=new THREE.Texture(),sphere=new THREE.Texture();cache.set('old',a);cache.set('live',live);cache.set('sphere_rony',sphere);
  const dispose=vi.spyOn(a,'dispose'),liveDispose=vi.spyOn(live,'dispose');cache.prune(2,new Set([live]));expect(dispose).toHaveBeenCalledOnce();expect(liveDispose).not.toHaveBeenCalled();expect(cache.has('sphere_rony')).toBe(true);
 });
});
