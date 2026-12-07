import {afterEach, describe, expect, it, vi} from 'vitest';
import * as THREE from 'three';
import {artDirection} from '../src/rendering/ArtDirection';
import {applyBackdropHaze,isBackdropScenery} from '../src/rendering/BackdropHaze';
import {WorldColorGrade} from '../src/rendering/WorldColorGrade';
import {SceneQuality} from '../src/rendering/SceneQuality';
import {WorldAtmosphere} from '../src/rendering/WorldAtmosphere';
import {SceneManager, type SceneContext} from '../src/game/SceneManager';
import {LevelBuilder} from '../src/levels/LevelBuilder';
import {disposeStageResources} from '../src/rendering/StageResources';
import {WORLD_08_LEVEL_04_STAGES} from '../src/levels/world-08/level-04-stages';

type Shader=Parameters<THREE.Material['onBeforeCompile']>[0];
const shader=():Shader=>({uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
  fragmentShader:'#include <common>\n#include <map_fragment>\n#include <normal_fragment_maps>\n#include <colorspace_fragment>\n#include <fog_fragment>'} as Shader);
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});

describe('Background depth without obscuring jumps',()=>{
  it('keeps 70–100 metres clear and fades only the distance in all outdoor palettes',()=>{
    for(let w=1;w<=8;w++)for(let l=1;l<=4;l++){
      const art=artDirection(w,l);if(art.interior)continue;
      expect(art.fogClearDistance).toBeGreaterThanOrEqual(70);
      expect(art.fogClearDistance).toBeLessThanOrEqual(100);
      const opacity=(distance:number)=>1-Math.exp(-Math.pow(art.fogDensity*Math.max(0,distance-art.fogClearDistance),2));
      expect(opacity(40)).toBe(0);expect(opacity(art.fogClearDistance)).toBe(0);
      expect(opacity(art.fogClearDistance+.1)).toBeLessThan(.000001);
      expect(opacity(250)).toBeGreaterThan(.05);expect(opacity(250)).toBeLessThan(.4);
      expect(opacity(400)).toBeGreaterThan(opacity(250));
      expect(art.hazeStrength).toBeGreaterThan(.35);expect(art.hazeStrength).toBeLessThan(.7);
    }
  });
  it('leaves interiors and pitch-black stages free of the outdoor veil',()=>{
    expect(artDirection(6,2)).toMatchObject({fogDensity:0,fogClearDistance:0,hazeStrength:0});
    expect(artDirection(3,4,{world:3,level:4,stage:9,name:'Ruta Nocturna'} as never))
      .toMatchObject({dark:true,fogDensity:0,fogClearDistance:0,hazeStrength:0});
  });
  it('keeps water, honey and scripted fog native without recompiling materials',()=>{
    const root=new THREE.Scene(),fog=new THREE.FogExp2(0),source=new THREE.MeshPhongMaterial(),mesh=new THREE.Mesh(new THREE.BoxGeometry(),source),quality=new SceneQuality();
    root.userData.artDirection=artDirection(8,1);root.userData.artClearFog=fog;root.fog=fog;root.add(mesh);quality.prepare(root);
    const material=mesh.material,key=material.customProgramCacheKey(),compiled=shader();material.onBeforeCompile(compiled,{} as THREE.WebGLRenderer);
    expect(compiled.uniforms.worldFogClearDistance.value).toBe(75);
    expect(compiled.fragmentShader).toContain('worldFogDepth=max(0.0,vFogDepth-worldFogClearDistance)');
    const version=material.version;
    for(const density of [.024,.03,.015]){
      root.fog=new THREE.FogExp2(0x224466,density);quality.prepare(root);
      expect(compiled.uniforms.worldFogClearDistance.value).toBe(0);expect(material.version).toBe(version);expect(material.customProgramCacheKey()).toBe(key);
    }
    root.fog=fog;quality.prepare(root);expect(compiled.uniforms.worldFogClearDistance.value).toBe(75);
    quality.dispose();mesh.geometry.dispose();source.dispose();
  });
  it('distinguishes the non-physical fjord backdrop from playable surfaces in every quality',()=>{
    for(const enabled of [false,true]){
      const object={id:'fjord-backdrop',type:'decoration' as const,position:{x:0,y:-38,z:0},rotation:{x:0,y:0,z:0},scale:{x:3,y:3,z:3},properties:{subType:'norway_fjord',hasCollision:enabled}};
      const model=LevelBuilder.createDecorationMesh(object),root=new THREE.Scene(),quality=new SceneQuality();
      root.userData.artDirection=artDirection(8,4);root.userData.artClearFog=root.fog=new THREE.FogExp2(0x203e53,.0028);root.add(model.group);quality.prepare(root);
      for(const preset of ['low','medium','high'] as const){
        quality.setQuality(preset);const material=model.meshes[0].material as THREE.Material,compiled=shader();material.onBeforeCompile(compiled,{} as THREE.WebGLRenderer);
        expect(compiled.fragmentShader.includes('dot(worldSceneryViewPosition,worldSceneryViewPosition)')).toBe(!enabled);
        root.fog=new THREE.FogExp2(0,.024);quality.prepare(root);expect(compiled.uniforms.worldFogSceneryGain.value).toBe(1);
        root.fog=root.userData.artClearFog;quality.prepare(root);expect(compiled.uniforms.worldFogSceneryGain.value).toBeCloseTo(1+artDirection(8,4).hazeStrength*1.1);
      }
      quality.dispose();disposeStageResources(model.group);
    }
  });
  it('treats the actual E1 mountains as scenery, preserving authored objects and mesh budgets',()=>{
    const data=WORLD_08_LEVEL_04_STAGES[1],before=JSON.stringify(data),mountains=data.objects.filter(o=>o.properties?.subType==='norway_mountain');
    expect(mountains.length).toBeGreaterThan(0);
    for(const object of mountains){
      expect(isBackdropScenery(object)).toBe(true);
      const model=LevelBuilder.createDecorationMesh(object);
      try{for(const mesh of model.meshes)for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])expect(material.userData.graphicsBackdropScenery).toBe(true);}
      finally{disposeStageResources(model.group);}
    }
    for(const object of data.objects.filter(o=>o.type!=='decoration'||o.properties?.hasCollision===true))expect(isBackdropScenery(object)).toBe(false);
    expect(JSON.stringify(data)).toBe(before);
  });
  it('adds lateral distance cues from overhead views without fogging the nearby track',()=>{
    const art=artDirection(8,4),gain=1+art.hazeStrength*1.1;
    const depth=20,lateral=175;
    const oldFog=1-Math.exp(-Math.pow(art.fogDensity*depth*gain,2));
    const sceneryFog=1-Math.exp(-art.fogDensity*art.fogDensity*(depth*depth+lateral*lateral)*gain*gain);
    expect(oldFog).toBeLessThan(.02);expect(sceneryFog).toBeGreaterThan(.45);expect(sceneryFog).toBeLessThan(.6);
    const trackFog=1-Math.exp(-Math.pow(art.fogDensity*Math.max(0,depth-art.fogClearDistance),2));expect(trackFog).toBe(0);
    const material=new THREE.MeshPhongMaterial(),grade=new WorldColorGrade();material.userData.graphicsBackdropScenery=true;grade.add(material);
    const compiled={uniforms:{},vertexShader:THREE.ShaderLib.phong.vertexShader,fragmentShader:THREE.ShaderLib.phong.fragmentShader} as Shader;
    material.onBeforeCompile(compiled,{} as THREE.WebGLRenderer);
    expect(compiled.vertexShader).toContain('worldSceneryViewPosition=mvPosition.xyz');
    expect(compiled.fragmentShader).toContain('dot(worldSceneryViewPosition,worldSceneryViewPosition)');
    grade.remove(material);material.dispose();
  });
  it('classifies scenery consistently across worlds while excluding active or walkable models',()=>{
    const base={id:'classification',type:'decoration' as const,position:{x:0,y:0,z:0},rotation:{x:0,y:0,z:0},scale:{x:1,y:1,z:1}};
    for(const subType of ['norway_mountain','kyoto_sakura','madrid_residential_building','asturias_cov_landscape','london_terrace'])
      expect(isBackdropScenery({...base,properties:{subType,hasCollision:false}})).toBe(true);
    for(const subType of ['norway_path','kyoto_bridge','asturias_cangas_track','fjord_jump','hint_sign'])
      expect(isBackdropScenery({...base,properties:{subType,hasCollision:false}})).toBe(false);
    expect(isBackdropScenery({...base,properties:{subType:'nara_deer',hasCollision:false,naraAction:'deer'}})).toBe(false);
    expect(isBackdropScenery({...base,properties:{subType:'bench',hasCollision:true}})).toBe(false);
  });
  it('integrates haze into one existing sky material, with no animated noise or fragment exponentials',()=>{
    const material=new THREE.MeshBasicMaterial({fog:false}),color={value:new THREE.Color()},strength={value:.5};
    const hook=vi.fn();material.onBeforeCompile=hook;applyBackdropHaze(material,color,strength);
    const compiled=shader();material.onBeforeCompile(compiled,{} as THREE.WebGLRenderer);
    expect(hook).toHaveBeenCalledOnce();expect(compiled.uniforms.artHorizonStrength).toBe(strength);
    expect(compiled.fragmentShader).toContain('smoothstep(-0.4,0.015,backdropHeight)');
    expect(compiled.fragmentShader).not.toMatch(/exp\(|pow\(|sin\(|texture2D|sampler2D/);
    const service=new WorldAtmosphere();expect(service.group.getObjectByName('soft-background-depth')).toBeUndefined();
    service.dispose();material.dispose();
  });
  it('keeps polished ice and metal smooth and reserves procedural grain for rough surfaces',()=>{
    for(const family of ['ice','metal','plastic','neutral','wood','stone','food']){
      const source=new THREE.MeshStandardMaterial();source.userData.graphicsSurface=family;
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(),source),quality=new SceneQuality();quality.setQuality('high');quality.prepare(mesh);
      const compiled=shader();mesh.material.onBeforeCompile(compiled,{} as THREE.WebGLRenderer);
      expect(compiled.fragmentShader.includes('qualityGrain(')).toBe(['wood','stone','food'].includes(family));
      if(family==='wood')expect(compiled.fragmentShader).toContain('dot(vViewPosition,vViewPosition)');
      quality.dispose();mesh.geometry.dispose();source.dispose();
    }
  });
  it('restores a pre-existing fog shader hook on release',()=>{
    const grade=new WorldColorGrade(),material=new THREE.MeshPhongMaterial(),hook=vi.fn();material.onBeforeCompile=hook;
    grade.configure(artDirection(2,3),false,true);grade.add(material);grade.remove(material);
    expect(material.onBeforeCompile).toBe(hook);material.dispose();
  });
});

describe('Environment lifetime',()=>{
  it('releases temporary backgrounds once, retains cached images and unregisters intro events',()=>{
    const target=new EventTarget();vi.stubGlobal('window',target);
    const manager=new SceneManager();vi.spyOn(manager,'cleanupCurrentStage').mockImplementation(()=>{});
    manager.initialize({progression:{getGraphicsQuality:()=> 'medium'}} as unknown as SceneContext);
    const state=manager as unknown as {
      temporarySkyTextures:Set<THREE.CanvasTexture>;skyboxTextureCache:Map<string,THREE.CanvasTexture>;
      applyTextureToScene:(t:THREE.CanvasTexture)=>void;releaseTemporarySkyTexture:(t:THREE.CanvasTexture)=>void;
      isIntroActive:boolean;isPointerRushing:boolean;
      vfxGroup:THREE.Group;
    };
    const temporary=new THREE.CanvasTexture({} as HTMLCanvasElement),cached=new THREE.CanvasTexture({} as HTMLCanvasElement);
    const temporaryDispose=vi.spyOn(temporary,'dispose'),cachedDispose=vi.spyOn(cached,'dispose');
    state.temporarySkyTextures.add(temporary);state.skyboxTextureCache.set('cached',cached);
    state.applyTextureToScene(temporary);state.applyTextureToScene(cached);state.releaseTemporarySkyTexture(temporary);
    expect(temporaryDispose).toHaveBeenCalledOnce();expect(cachedDispose).not.toHaveBeenCalled();
    state.isIntroActive=true;target.dispatchEvent(new Event('pointerdown'));expect(state.isPointerRushing).toBe(true);
    const sky=manager.scene.children.find(o=>o instanceof THREE.Mesh&&o.geometry instanceof THREE.SphereGeometry) as THREE.Mesh;
    const geometryDispose=vi.spyOn(sky.geometry,'dispose');
    const ripple=state.vfxGroup.children[0] as THREE.Mesh,rippleDispose=vi.spyOn(ripple.geometry,'dispose');
    manager.destroy();expect(cachedDispose).toHaveBeenCalledOnce();expect(geometryDispose).toHaveBeenCalledOnce();expect(rippleDispose).toHaveBeenCalledOnce();
    state.isPointerRushing=false;target.dispatchEvent(new Event('pointerdown'));expect(state.isPointerRushing).toBe(false);
  });
});
