import * as THREE from 'three';
import {CSM} from 'three/addons/csm/CSM.js';
import {GRAPHICS_PROFILES} from './GraphicsQuality';

interface MaterialBinding {
  compile:THREE.Material['onBeforeCompile'];
  cache:THREE.Material['customProgramCacheKey'];
  defines:Record<string,unknown>|undefined;
}
type LitMaterial=THREE.Material&{defines?:Record<string,unknown>};

/** High quality covers the entire visible scene, with finer shadows near the player. */
export class HighQualityShadows {
  readonly csm:CSM;
  private readonly bindings=new Map<LitMaterial,MaterialBinding>();
  private readonly sunOffset=new THREE.Vector3();
  private readonly projection=new THREE.Matrix4();
  private readonly sunVisible:boolean;
  private readonly sunCastShadow:boolean;
  constructor(readonly scene:THREE.Scene,readonly camera:THREE.PerspectiveCamera,readonly sun:THREE.DirectionalLight) {
    this.sunVisible=sun.visible;this.sunCastShadow=sun.castShadow;
    this.csm=new CSM({camera,parent:scene,cascades:3,maxFar:camera.far,mode:'custom',
      // Keep close detail instead of stretching one shadow texture across a long level.
      customSplitsCallback:(_count,near,far,breaks)=>{
        breaks.push((near+Math.min(40,(far-near)*.25))/far,(near+Math.min(160,(far-near)*.6))/far,1);
      },
      shadowMapSize:GRAPHICS_PROFILES.high.shadowSize,shadowBias:-.00012,
      lightIntensity:sun.intensity,lightNear:1,lightFar:camera.far*2+400,lightMargin:200});
    // Keep the last cascade opaque up to the view's far plane (no distance fade-out).
    this.csm.fade=false;
    for(const light of this.csm.lights) {
      light.shadow.normalBias=.035;light.shadow.radius=2;
    }
    sun.visible=false;sun.castShadow=false;
    this.projection.copy(camera.projectionMatrix);
    this.update();
  }
  readonly addMaterial=(material:THREE.Material):void=>{
    if(!(material instanceof THREE.MeshStandardMaterial||material instanceof THREE.MeshPhongMaterial||
      material instanceof THREE.MeshLambertMaterial||material instanceof THREE.MeshToonMaterial)||this.bindings.has(material)) return;
    const lit=material as LitMaterial;
    const binding:MaterialBinding={compile:material.onBeforeCompile,cache:material.customProgramCacheKey,
      defines:lit.defines?{...lit.defines}:undefined};
    // Resolve the previous cache key before wrapping onBeforeCompile.
    const cacheKey=material.customProgramCacheKey();
    this.csm.setupMaterial(material);
    const csmCompile=material.onBeforeCompile;
    material.onBeforeCompile=function(shader,renderer){binding.compile.call(this,shader,renderer);csmCompile.call(this,shader,renderer);};
    material.customProgramCacheKey=()=>`${cacheKey}|mega-ramp-csm-3`;
    this.bindings.set(lit,binding);material.needsUpdate=true;
  };
  readonly removeMaterial=(material:THREE.Material):void=>{
    const lit=material as LitMaterial,binding=this.bindings.get(lit);if(!binding)return;
    material.onBeforeCompile=binding.compile;material.customProgramCacheKey=binding.cache;
    // Only restore CSM-owned defines; leave other live shader changes intact.
    for(const key of ['USE_CSM','CSM_CASCADES','CSM_FADE']) {
      if(binding.defines&&key in binding.defines) lit.defines![key]=binding.defines[key];
      else if(lit.defines) delete lit.defines[key];
    }
    if(!binding.defines&&lit.defines&&Object.keys(lit.defines).length===0) delete lit.defines;
    this.csm.shaders.delete(material);this.bindings.delete(lit);material.needsUpdate=true;
  };
  update():void {
    if(!this.projection.equals(this.camera.projectionMatrix)) {
      this.csm.maxFar=this.camera.far;this.csm.lightFar=this.camera.far*2+400;
      for(const light of this.csm.lights) light.shadow.camera.far=this.csm.lightFar;
      this.csm.updateFrustums();this.projection.copy(this.camera.projectionMatrix);
    }
    const art=this.scene.userData.artDirection as {sunOffset?:[number,number,number]}|undefined;
    const offset=art?.sunOffset;
    const x=offset?.[0]??20,y=offset?.[1]??35,z=offset?.[2]??15;
    if(this.sunOffset.x!==x||this.sunOffset.y!==y||this.sunOffset.z!==z) {
      this.sunOffset.set(x,y,z);
      this.csm.lightDirection.copy(this.sunOffset).normalize().negate();
    }
    for(const light of this.csm.lights) {
      light.color.copy(this.sun.color);light.intensity=this.sun.intensity;
      light.visible=this.sunVisible;light.castShadow=this.sun.intensity>0;
    }
    this.camera.updateWorldMatrix(true,false);this.csm.update();
  }
  dispose():void {
    for(const material of this.bindings.keys())this.removeMaterial(material);
    this.csm.remove();this.csm.dispose();
    for(const light of this.csm.lights)light.dispose();
    this.sun.visible=this.sunVisible;this.sun.castShadow=this.sunCastShadow;
  }
}
