import {describe,it,expect,vi} from 'vitest';
import * as THREE from 'three';
import {HighQualityShadows} from '../src/rendering/HighQualityShadows';
import {SceneQuality} from '../src/rendering/SceneQuality';

const definesOf=(material:THREE.Material)=>(material as THREE.Material&{defines?:Record<string,unknown>}).defines;
function fixture(){
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(56,16/9,.1,800),sun=new THREE.DirectionalLight(0xffcc88,1.3);
  camera.position.set(0,15,20);camera.lookAt(0,0,-100);scene.add(sun,camera);
  return {scene,camera,sun,shadows:new HighQualityShadows(scene,camera,sun)};
}
function covered(shadows:HighQualityShadows,point:THREE.Vector3):boolean {
  shadows.scene.updateMatrixWorld(true);
  return shadows.csm.lights.some(light=>{
    light.shadow.updateMatrices(light);
    return new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(light.shadow.camera.projectionMatrix,light.shadow.camera.matrixWorldInverse)).containsPoint(point);
  });
}
describe('High quality shadow coverage',()=>{
  it('covers visible surfaces beyond the previous 36-metre cutoff, including after camera movement and zoom changes',()=>{
    const {shadows,camera}=fixture();
    for(const distance of [10,80,300,750]) {
      const point=camera.position.clone().addScaledVector(camera.getWorldDirection(new THREE.Vector3()),distance);
      expect(covered(shadows,point),`distance ${distance}`).toBe(true);
    }
    camera.position.x=1000;camera.far=1200;camera.aspect=.6;camera.updateProjectionMatrix();shadows.update();
    expect(shadows.csm.maxFar).toBe(1200);
    expect(covered(shadows,camera.position.clone().addScaledVector(camera.getWorldDirection(new THREE.Vector3()),1100))).toBe(true);
    shadows.dispose();
  });
  it('preserves custom material hooks, uniforms, cache keys and lighting on cleanup',()=>{
    const {shadows,sun,scene}=fixture(),material=new THREE.MeshStandardMaterial();
    const uniform={value:7};material.onBeforeCompile=shader=>{shader.uniforms.customUniform=uniform;};
    material.customProgramCacheKey=()=> 'original-key';Object.assign(material,{defines:{ORIGINAL:1}});
    const original=material.onBeforeCompile;
    shadows.addMaterial(material);shadows.addMaterial(material);
    const shader={uniforms:{}} as Parameters<THREE.Material['onBeforeCompile']>[0];
    material.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
    expect(shader.uniforms.customUniform).toBe(uniform);expect(shader.uniforms.shadowFar.value).toBe(800);
    expect(material.customProgramCacheKey()).toContain('original-key');expect(sun.visible).toBe(false);
    expect(shadows.csm.shaders.size).toBe(1);
    shadows.dispose();
    expect(material.onBeforeCompile).toBe(original);expect(material.customProgramCacheKey()).toBe('original-key');
    expect(definesOf(material)).toEqual({ORIGINAL:1});expect(sun.visible).toBe(true);
    expect(scene.children.filter(child=>child instanceof THREE.DirectionalLight)).toEqual([sun]);
  });
  it('registers late materials and releases removed variants without rescanning unchanged scenes',()=>{
    const {scene,shadows}=fixture(),quality=new SceneQuality();quality.setQuality('high');quality.prepare(scene);
    const added=vi.fn(shadows.addMaterial);quality.observeMaterials({added,removed:shadows.removeMaterial});
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial());scene.add(mesh);
    expect(definesOf(mesh.material)?.USE_CSM).toBe(1);
    const count=added.mock.calls.length;quality.prepare(scene);quality.prepare(scene);expect(added).toHaveBeenCalledTimes(count);
    const old=mesh.material;mesh.material=new THREE.MeshStandardMaterial({color:'red'});quality.prepare(scene);
    expect(definesOf(old)?.USE_CSM).toBeUndefined();expect(definesOf(mesh.material)?.USE_CSM).toBe(1);
    scene.remove(mesh);expect(shadows.csm.shaders.size).toBe(0);
    quality.observeMaterials(undefined);shadows.dispose();quality.setQuality('medium');quality.dispose();
  });
});
