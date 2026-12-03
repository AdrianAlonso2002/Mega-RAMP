import {it,expect,vi} from 'vitest';
import * as THREE from 'three';
import {WorldColorGrade} from '../src/rendering/WorldColorGrade';
import {artDirection} from '../src/rendering/ArtDirection';
import {SceneQuality} from '../src/rendering/SceneQuality';
type Shader=Parameters<THREE.Material['onBeforeCompile']>[0];
const shader=()=>({uniforms:{},vertexShader:'void main() {}',fragmentShader:'void main() { gl_FragColor=vec4(0.5);\n#include <colorspace_fragment>\n}'} as Shader);
it('chains existing shaders once, preserves uniforms/alpha, and restores them on release',()=>{
 const grade=new WorldColorGrade(),material=new THREE.MeshBasicMaterial({transparent:true,opacity:.4}),compile=vi.fn((s:Shader)=>{s.uniforms.original={value:7};});material.onBeforeCompile=compile;
 const key=material.customProgramCacheKey();grade.configure(artDirection(5,3));grade.add(material);grade.add(material);
 const s=shader();material.onBeforeCompile(s,{} as THREE.WebGLRenderer);
 expect(compile).toHaveBeenCalledOnce();expect(s.uniforms.original.value).toBe(7);expect(s.uniforms.worldGradeAmount).toBe(grade.uniforms.worldGradeAmount);
 expect(s.fragmentShader.match(/float wgLuma/g)).toHaveLength(1);expect(s.fragmentShader).not.toContain('gl_FragColor.a=');expect(material.opacity).toBe(.4);
 grade.remove(material);expect(material.onBeforeCompile).toBe(compile);expect(material.customProgramCacheKey()).toBe(key);
});
it('updates shared uniforms across all 32 palettes without changing shader cache keys or exceeding a gentle channel adjustment',()=>{
 const grade=new WorldColorGrade(),material=new THREE.MeshPhongMaterial();grade.add(material);const key=material.customProgramCacheKey(),s=shader();material.onBeforeCompile(s,{} as THREE.WebGLRenderer);
 for(let w=1;w<=8;w++)for(let l=1;l<=4;l++){
  grade.configure(artDirection(w,l));expect(material.customProgramCacheKey()).toBe(key);
  for(const band of ['worldGradeShadows','worldGradeMidtones','worldGradeHighlights'] as const)for(const gain of grade.uniforms[band].value.toArray())expect(Math.abs((gain-1)*grade.uniforms.worldGradeAmount.value)).toBeLessThanOrEqual(.045001);
 }
 grade.configure(artDirection(7,3),true);expect(s.uniforms.worldGradeAmount.value).toBe(0);
 grade.configure(undefined);expect(s.uniforms.worldGradeAmount.value).toBe(0);grade.remove(material);
});
it('protects character sprites, player glass, collectibles and effect particles',()=>{
 const grade=new WorldColorGrade();for(const m of [new THREE.SpriteMaterial(),new THREE.PointsMaterial(),Object.assign(new THREE.MeshBasicMaterial(),{userData:{collectibleMaterial:true}}),Object.assign(new THREE.MeshPhysicalMaterial(),{userData:{graphicsPlayerBall:true}})]){
  const before=m.onBeforeCompile;grade.add(m);expect(m.onBeforeCompile).toBe(before);m.dispose();
 }
});
it('uses one grade through low/medium/high variants and releases the original material cleanly',()=>{
 const root=new THREE.Scene(),source=new THREE.MeshPhongMaterial(),mesh=new THREE.Mesh(new THREE.BoxGeometry(),source),quality=new SceneQuality(),original=source.onBeforeCompile;
 root.userData.artDirection=artDirection(2,3);root.add(mesh);quality.prepare(root);
 for(const level of ['low','medium','high'] as const){quality.setQuality(level);const material=mesh.material,s=shader();material.onBeforeCompile(s,{} as THREE.WebGLRenderer);expect(s.uniforms.worldGradeAmount.value).toBe(.1);expect(s.fragmentShader.match(/float wgLuma/g)).toHaveLength(1);}
 quality.dispose();expect(mesh.material).toBe(source);expect(source.onBeforeCompile).toBe(original);mesh.geometry.dispose();source.dispose();
});
