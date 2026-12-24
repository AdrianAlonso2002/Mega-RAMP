import {it,expect} from 'vitest';
import * as THREE from 'three';
import {artDirection} from '../src/rendering/ArtDirection';
import {BackdropEffects} from '../src/rendering/BackdropEffects';
import {applyBackdropHaze} from '../src/rendering/BackdropHaze';
import {WorldAtmosphere} from '../src/rendering/WorldAtmosphere';
import {InteractionEffects} from '../src/rendering/InteractionEffects';

it('keeps the full goal burst and stops streaming expired particles',()=>{
  const effects=new InteractionEffects(new THREE.Texture());
  const pos=effects.points.geometry.getAttribute('position') as THREE.BufferAttribute;
  const color=effects.points.geometry.getAttribute('color') as THREE.BufferAttribute;
  effects.emit(new THREE.Vector3(1,2,3),'goal',1);
  effects.update(1/60,1);
  expect(Array.from({length:48},(_,i)=>pos.getY(i)).filter(y=>y>2)).toHaveLength(32);
  expect(pos.getX(0)).toBeCloseTo(1+4.5/60);
  expect(color.getX(0)).toBeCloseTo(.9);
  effects.update(.51,1);
  expect(effects.points.visible).toBe(false);
  const versions=[pos.version,color.version];
  for(let i=0;i<60;i++)effects.update(1/60,1);
  expect([pos.version,color.version]).toEqual(versions);
  effects.emit(new THREE.Vector3(),'goal',1);
  effects.update(1/60,1);
  expect(effects.points.visible).toBe(true);
  expect(pos.version).toBeGreaterThan(versions[0]);
  effects.clear();
  effects.update(0,1);
  expect(effects.points.visible).toBe(false);
  effects.dispose();
});

it('gives every level an appropriate environment, with indoor and dark exceptions',()=>{
  for(let w=1;w<=8;w++)for(let l=1;l<=4;l++)expect(artDirection(w,l).environmentEffect).not.toBe('none');
  expect(artDirection(5,2)).toMatchObject({environmentEffect:'rain',weather:'rain'});
  expect(artDirection(5,3)).toMatchObject({environmentEffect:'rain',weather:'rain'});
  expect(artDirection(7,3).environmentEffect).toBe('neon');expect(artDirection(8,4).environmentEffect).toBe('aurora');
  expect(artDirection(6,2)).toMatchObject({environmentEffect:'interior',weather:'motes'});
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

it('projects only the late sky onto the far plane without changing the atmospheric shader',()=>{
  const late={value:false},material=new THREE.MeshBasicMaterial({depthWrite:false});
  applyBackdropHaze(material,{value:new THREE.Color()},{value:.5},new BackdropEffects(),late);
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.basic.vertexShader,fragmentShader:THREE.ShaderLib.basic.fragmentShader} as Parameters<THREE.Material['onBeforeCompile']>[0];
  material.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
  expect(shader.vertexShader).toContain('if(lateSky) gl_Position.z=gl_Position.w;');
  const key=material.customProgramCacheKey();
  late.value=true;
  expect(shader.uniforms.lateSky.value).toBe(true);
  expect(material.customProgramCacheKey()).toBe(key);
  expect(material.depthWrite).toBe(false);
  material.dispose();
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
    expect(geometry.drawRange.count).toBe(w===5?0:48);expect(particles.material.map).toBe(map);expect(geometry.attributes.position.array).toBe(buffer);
    expect(buffer.every(Number.isFinite)).toBe(true);expect(atmosphere.group.children).toHaveLength(children);
  }
  atmosphere.setQuality('low');atmosphere.update(.02,new THREE.Vector3());expect(particles.visible).toBe(true);expect(geometry.drawRange.count).toBe(24);
  atmosphere.dispose();
});

it('keeps ambient particles in world space and freezes reduced motion',()=>{
  const atmosphere=new WorldAtmosphere(),focus=new THREE.Vector3(100,50,-100);
  const particles=atmosphere.group.children[0] as THREE.Points<THREE.BufferGeometry,THREE.PointsMaterial>;
  atmosphere.configure(artDirection(6,1));atmosphere.setQuality('medium');atmosphere.update(.02,focus);
  const positions=particles.geometry.attributes.position.array;
  let below=false,above=false;
  for(let i=0;i<particles.geometry.drawRange.count;i++){
    below ||= positions[i*3+1]<0;above ||= positions[i*3+1]>0;
    expect(Math.abs(positions[i*3])).toBeLessThan(33);
    expect(Math.abs(positions[i*3+2])).toBeLessThan(33);
  }
  expect(below&&above).toBe(true);
  atmosphere.setIntensity(.3);atmosphere.update(0,focus);
  const stationary=Array.from(positions);
  for(let i=0;i<60;i++)atmosphere.update(1/60,focus);
  expect(Array.from(positions)).toEqual(stationary);
  atmosphere.dispose();
});

it('keeps three visible depth bands across a zoom without replacing the particle buffer',()=>{
  const atmosphere=new WorldAtmosphere(), focus=new THREE.Vector3();
  atmosphere.configure(artDirection(7,1),7);
  atmosphere.setQuality('high');
  const camera=new THREE.PerspectiveCamera(60,2, .1,500);
  const points=atmosphere.group.children[0] as THREE.Points;
  const buffer=points.geometry.getAttribute('position');
  for(const distance of [10,85,24]){
    camera.position.set(0,distance*.6,distance*.8);
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    atmosphere.update(.016,focus,null,camera);
    expect(points.geometry.getAttribute('position')).toBe(buffer);
    const bands=new Set<number>();
    for(let i=0;i<points.geometry.drawRange.count;i++){
      const v=new THREE.Vector3().fromBufferAttribute(buffer,i).applyMatrix4(camera.matrixWorldInverse);
      const depth=-v.z/distance;
      v.applyMatrix4(camera.projectionMatrix);
      if(Math.max(Math.abs(v.x),Math.abs(v.y))<1)bands.add(depth<.54?0:depth<.97?1:2);
    }
    expect(bands.size).toBe(3);
  }
  atmosphere.dispose();
});

it('bakes mipmapped accent sprites and fades them by projected CSS size without new programs',()=>{
  const atmosphere=new WorldAtmosphere();
  const particles=atmosphere.group.children[0] as THREE.Points<THREE.BufferGeometry,THREE.PointsMaterial>;
  const material=particles.material;
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.points.vertexShader,fragmentShader:THREE.ShaderLib.points.fragmentShader} as Parameters<THREE.Material['onBeforeCompile']>[0];
  material.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
  const seed=shader.uniforms.particleSeedTexture.value as THREE.DataTexture;
  const leaf=shader.uniforms.particleLeafTexture.value as THREE.DataTexture;
  expect(seed).not.toBe(leaf);
  for(const texture of [seed,leaf]){
    expect(texture).toBeInstanceOf(THREE.DataTexture);
    expect(texture.generateMipmaps).toBe(true);
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter);
    expect(texture.magFilter).toBe(THREE.LinearFilter);
    const data=texture.image.data as Uint8Array;
    let opaque=false,transparent=false;
    for(let i=3;i<data.length;i+=4){opaque ||= data[i]>240;transparent ||= data[i]===0;}
    expect(opaque).toBe(true);expect(transparent).toBe(true);
  }
  expect(shader.fragmentShader).toContain('texture2D(particleSeedTexture,uv)');
  expect(shader.fragmentShader).toContain('texture2D(particleLeafTexture,uv+.5)');
  expect(shader.fragmentShader).not.toContain('fibrePhase');
  expect(shader.vertexShader).toContain('particlePixelRatio');
  expect(shader.vertexShader).toContain('accentFade=smoothstep(3.25,7.,cssSize)');
  expect(shader.vertexShader).not.toContain('windTime*(.75+seed)');
  expect(material.customProgramCacheKey()).toBe('mega-ramp-weather-sectors-v8');
  for(const [world,level] of [[1,1],[4,1],[7,1]]){
    atmosphere.configure(artDirection(world,level),world);
    expect(material.customProgramCacheKey()).toBe('mega-ramp-weather-sectors-v8');
  }
  const pixelRatio=shader.uniforms.particlePixelRatio as {value:number};
  atmosphere.update(.016,new THREE.Vector3(),null,new THREE.PerspectiveCamera(),2.5);
  expect(pixelRatio.value).toBe(2.5);
  atmosphere.update(.016,new THREE.Vector3());
  expect(pixelRatio.value).toBe(1);
  atmosphere.dispose();
});

it('keeps Villamanta seeds and Carabanchel leaves stable, player-independent and banded across zoom',()=>{
  const atmosphere=new WorldAtmosphere();
  const camera=new THREE.PerspectiveCamera(60,2,.1,500);
  const points=atmosphere.group.children[0] as THREE.Points;
  const position=points.geometry.getAttribute('position');
  const fade=points.geometry.getAttribute('weatherFade');
  for(const world of [1,4] as const){
    atmosphere.configure(artDirection(world,1),world);
    atmosphere.setQuality('high');
    const focusA=new THREE.Vector3(0,0,0);
    const focusB=new THREE.Vector3(120,0,-80);
    camera.position.set(0,18,24);
    camera.lookAt(focusA);
    camera.updateMatrixWorld();
    atmosphere.update(.016,focusA,null,camera);
    const posA=position.clone();
    const fadeA=fade.clone();
    // Moving player focus while keeping camera fixed preserves near-band coordinates.
    atmosphere.update(0,focusB,null,camera);
    const nearMatched=[];
    for(let i=0;i<points.geometry.drawRange.count;i++){
      if(((i*.279509+.23)%1)<.18&&fadeA.getX(i)>.2){
        nearMatched.push(Math.hypot(position.getX(i)-posA.getX(i),position.getY(i)-posA.getY(i),position.getZ(i)-posA.getZ(i)));
      }
    }
    expect(nearMatched.length).toBeGreaterThan(0);
    expect(nearMatched.every(distance=>distance<1e-5)).toBe(true);
    // Boundary fade stays continuous in [0, 1] and never flips to negative/NaN.
    for(let i=0;i<points.geometry.drawRange.count;i++){
      const alpha=fade.getX(i);
      expect(alpha).toBeGreaterThanOrEqual(0);
      expect(alpha).toBeLessThanOrEqual(1);
    }
  }
  atmosphere.dispose();
});

it('keeps visible flakes anchored during a small camera translation at every quality',()=>{
  const atmosphere=new WorldAtmosphere();
  const camera=new THREE.PerspectiveCamera(60,2,.1,500);
  const focus=new THREE.Vector3();
  atmosphere.configure(artDirection(7,1),7);
  const geometry=(atmosphere.group.children[0] as THREE.Points).geometry;
  for(const quality of ['low','medium','high'] as const){
    atmosphere.setQuality(quality);
    camera.position.set(0,0,10);
    atmosphere.update(.016,focus,null,camera);
    expect(geometry.drawRange.count).toBe({low:60,medium:120,high:320}[quality]);
    const original=geometry.attributes.position.clone();
    const fade=geometry.attributes.weatherFade.clone();
    camera.position.x+=.1;
    atmosphere.update(0,focus,null,camera);
    let visible=0;
    for(let i=0;i<geometry.drawRange.count;i++){
      if(fade.getX(i)<.1)continue;
      visible++;
      expect(geometry.attributes.position.getX(i)).toBe(original.getX(i));
      expect(geometry.attributes.position.getZ(i)).toBe(original.getZ(i));
    }
    expect(visible).toBeGreaterThan(0);
  }
  atmosphere.dispose();
});
