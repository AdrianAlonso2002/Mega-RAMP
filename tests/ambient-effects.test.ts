import {it,expect} from 'vitest';
import * as THREE from 'three';
import {artDirection} from '../src/rendering/ArtDirection';
import {BackdropEffects} from '../src/rendering/BackdropEffects';
import {applyBackdropHaze} from '../src/rendering/BackdropHaze';
import {WorldAtmosphere} from '../src/rendering/WorldAtmosphere';

it('gives every level an appropriate environment, with indoor and dark exceptions',()=>{
  for(let w=1;w<=8;w++)for(let l=1;l<=4;l++)expect(artDirection(w,l).environmentEffect).not.toBe('none');
  expect(artDirection(5,2)).toMatchObject({environmentEffect:'rain',weather:'rain'});
  expect(artDirection(5,3)).toMatchObject({environmentEffect:'rain',weather:'rain'});
  expect(artDirection(7,3).environmentEffect).toBe('neon');expect(artDirection(8,4).environmentEffect).toBe('aurora');
  expect(artDirection(6,2)).toMatchObject({environmentEffect:'interior',weather:'none'});
  expect(artDirection(3,4,{id:'dark',world:3,level:4,stage:9,name:'Ruta Nocturna',spawn:{x:0,y:0,z:0},objects:[],timeLimit:60}).environmentEffect).toBe('none');
});

it('updates existing sky uniforms without allocations, suppressing motion and low-quality effects',()=>{
  const effects=new BackdropEffects(),uniforms=effects.uniforms,direction=uniforms.ambientSunDirection.value;
  effects.configure(artDirection(8,4));expect(uniforms.ambientSkyMode.value).toBe(2);
  for(let i=0;i<100;i++)effects.update(1/60);
  expect(effects.uniforms).toBe(uniforms);expect(uniforms.ambientSunDirection.value).toBe(direction);
  const time=uniforms.ambientSkyTime.value;expect(time).toBeGreaterThan(1);
  effects.setIntensity(.3);effects.update(1);expect(uniforms.ambientSkyTime.value).toBe(time);
  effects.setQuality('low');effects.update(1);expect(uniforms.ambientSkyAmount.value).toBe(0);expect(uniforms.ambientSkyTime.value).toBe(time);
  effects.setQuality('high');effects.configure(artDirection(6,2));expect(uniforms.ambientSkyAmount.value).toBe(0);
});

it('adds aurora, neon and rays to the existing sky program without extra samplers or passes',()=>{
  const effects=new BackdropEffects(),material=new THREE.MeshBasicMaterial({fog:false});
  applyBackdropHaze(material,{value:new THREE.Color()},{value:.5},effects);
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.basic.vertexShader,fragmentShader:THREE.ShaderLib.basic.fragmentShader} as Parameters<THREE.Material['onBeforeCompile']>[0];
  material.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
  expect(shader.uniforms.ambientSkyTime).toBe(effects.uniforms.ambientSkyTime);
  expect(shader.fragmentShader).toContain('float ribbonHeight');expect(shader.fragmentShader).toContain('float rayAmount');expect(shader.fragmentShader).toContain('float neonBand');
  const version=material.version,key=material.customProgramCacheKey();
  for(const [w,l]of [[1,1],[7,4],[8,4]]){effects.configure(artDirection(w,l));effects.update(.01);expect(material.version).toBe(version);expect(material.customProgramCacheKey()).toBe(key);}
  expect(Object.values(effects.uniforms).some(u=>u.value instanceof THREE.Texture)).toBe(false);material.dispose();
});

it('reuses the fixed particle buffer and texture for rain, wind, snow and petals',()=>{
  const atmosphere=new WorldAtmosphere(),particles=atmosphere.group.children[0] as THREE.Points<THREE.BufferGeometry,THREE.PointsMaterial>;
  const geometry=particles.geometry,buffer=geometry.attributes.position.array,map=particles.material.map,children=atmosphere.group.children.length;
  for(const [w,l]of [[5,2],[5,3],[3,1],[6,1],[7,1]]){
    atmosphere.configure(artDirection(w,l));atmosphere.setQuality('medium');atmosphere.update(.02,new THREE.Vector3());
    expect(geometry.drawRange.count).toBe(32);expect(particles.material.map).toBe(map);expect(geometry.attributes.position.array).toBe(buffer);
    expect(buffer.every(Number.isFinite)).toBe(true);expect(atmosphere.group.children).toHaveLength(children);
  }
  atmosphere.configure(artDirection(5,3));
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.points.vertexShader,fragmentShader:THREE.ShaderLib.points.fragmentShader} as Parameters<THREE.Material['onBeforeCompile']>[0];
  particles.material.onBeforeCompile(shader,{} as THREE.WebGLRenderer);expect(shader.uniforms.weatherRain.value).toBe(1);expect(shader.fragmentShader).toContain('rainStreak');
  atmosphere.setQuality('low');atmosphere.update(.02,new THREE.Vector3());expect(particles.visible).toBe(false);expect(geometry.drawRange.count).toBe(0);
  atmosphere.dispose();
});

it('keeps weather around the player on both sides of their height and freezes reduced motion',()=>{
  const atmosphere=new WorldAtmosphere(),focus=new THREE.Vector3(100,50,-100);
  const particles=atmosphere.group.children[0] as THREE.Points<THREE.BufferGeometry,THREE.PointsMaterial>;
  atmosphere.configure(artDirection(5,2));atmosphere.setQuality('medium');atmosphere.update(.02,focus);
  const positions=particles.geometry.attributes.position.array;
  let below=false,above=false;
  for(let i=0;i<particles.geometry.drawRange.count;i++){
    below ||= positions[i*3+1]<focus.y;above ||= positions[i*3+1]>focus.y;
    expect(Math.abs(positions[i*3]-focus.x)).toBeLessThan(15);
    expect(Math.abs(positions[i*3+2]-focus.z)).toBeLessThan(15);
  }
  expect(below&&above).toBe(true);
  atmosphere.setIntensity(.3);atmosphere.update(0,focus);
  const stationary=Array.from(positions);
  for(let i=0;i<60;i++)atmosphere.update(1/60,focus);
  expect(Array.from(positions)).toEqual(stationary);
  atmosphere.dispose();
});
