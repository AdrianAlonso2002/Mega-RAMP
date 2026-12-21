import * as THREE from 'three';
import type {ArtDirection} from './ArtDirection';

/** Shared uniforms for the existing sky draw. No extra light, geometry or texture. */
export class BackdropEffects {
  readonly uniforms={
    ambientSkyMode:{value:0},ambientSkyTime:{value:0},ambientSkyAmount:{value:0},
    ambientSunDirection:{value:new THREE.Vector3()},ambientSunColor:{value:new THREE.Color()},
    collectibleSkyAmount:{value:0},collectibleSkyRotation:{value:new THREE.Vector2(1,0)},
  };
  private quality='medium';private intensity=1;private enabled=false;private elapsed=0;
  private collectibles=false;
  configure(art:ArtDirection,stage=0):void {
    this.elapsed=0;this.enabled=art.environmentEffect!=='interior'&&art.environmentEffect!=='none'&&!art.dark;
    this.collectibles=stage===5&&!art.dark;
    this.uniforms.ambientSkyMode.value=art.environmentEffect==='sunrays'?1:art.environmentEffect==='aurora'?2:art.environmentEffect==='neon'?3:0;
    this.uniforms.ambientSunDirection.value.set(...art.sunOffset).normalize();this.uniforms.ambientSunColor.value.setHex(art.sun);
    this.update(0);
  }
  setQuality(quality:string):void {this.quality=quality;this.update(0);}
  setIntensity(value:number):void {this.intensity=THREE.MathUtils.clamp(value,0,1);this.update(0);}
  update(delta:number):void {
    if(this.quality!=='low'&&this.intensity>.3)this.elapsed+=Math.min(.05,Math.max(0,delta));
    this.uniforms.ambientSkyTime.value=this.elapsed;
    this.uniforms.ambientSkyAmount.value=this.enabled&&this.quality!=='low'?this.intensity:0;
    this.uniforms.collectibleSkyAmount.value=this.collectibles?this.intensity*(this.quality==='low'?.10:.30):0;
    const angle=this.elapsed*.18;
    this.uniforms.collectibleSkyRotation.value.set(Math.cos(angle),Math.sin(angle));
  }
}

export const BACKDROP_EFFECT_FRAGMENT=`
  if(collectibleSkyAmount>0.0){
    vec2 festiveDirection=vec2(
      ambientSkyDirection.x*collectibleSkyRotation.x-ambientSkyDirection.z*collectibleSkyRotation.y,
      ambientSkyDirection.x*collectibleSkyRotation.y+ambientSkyDirection.z*collectibleSkyRotation.x);
    vec3 festiveWeights=max(vec3(0.0),vec3(festiveDirection.x,
      dot(festiveDirection,vec2(-0.5,0.8660254)),dot(festiveDirection,vec2(-0.5,-0.8660254)))+0.45);
    festiveWeights*=festiveWeights;
    vec3 festiveColor=(vec3(1.0,0.30,0.47)*festiveWeights.x+vec3(1.0,0.82,0.23)*festiveWeights.y+
      vec3(0.18,0.80,0.90)*festiveWeights.z)/max(0.001,festiveWeights.x+festiveWeights.y+festiveWeights.z);
    diffuseColor.rgb=mix(diffuseColor.rgb,festiveColor,collectibleSkyAmount);
  }
  if(ambientSkyAmount>0.0){
    if(ambientSkyMode>0.5&&ambientSkyMode<1.5){
      float sunFacing=max(0.0,dot(ambientSkyDirection,ambientSunDirection));
      float sunGlow=sunFacing*sunFacing;
      float softRays=0.6+0.4*sin(ambientSkyDirection.x*18.0+ambientSkyDirection.z*12.0+ambientSkyTime*0.07);
      float horizonRays=1.0-smoothstep(0.0,0.65,abs(backdropHeight+0.16));
      float shafts=pow(softRays,4.0)*(0.6+0.4*cos(ambientSkyDirection.z*31.0+ambientSkyTime*.12));
      float rayAmount=(sunGlow*0.21+horizonRays*(softRays*.09+shafts*.23)*(.35+.65*sunFacing))*ambientSkyAmount;
      diffuseColor.rgb=mix(diffuseColor.rgb,ambientSunColor,rayAmount);
    }else if(ambientSkyMode>1.5&&ambientSkyMode<2.5){
      float ribbonHeight=-0.16+0.10*sin(ambientSkyDirection.x*6.0+ambientSkyTime*0.12)+0.06*sin(ambientSkyDirection.z*8.0-ambientSkyTime*0.07);
      float ribbon=1.0-smoothstep(0.025,0.18,abs(backdropHeight-ribbonHeight));
      float outerRibbon=1.0-smoothstep(0.02,0.13,abs(backdropHeight-ribbonHeight-0.18));
      float phase=ambientSkyDirection.x*22.0+ambientSkyDirection.z*9.0+ambientSkyTime*0.36;
      float folds=0.62+0.24*sin(phase)+0.14*sin(phase*4.0-ambientSkyTime*.72);
      float rim=1.0-smoothstep(0.0,0.038,abs(backdropHeight-ribbonHeight+0.045));
      diffuseColor.rgb+=vec3(.025,.16,.13)*rim*folds*ambientSkyAmount;
      vec3 curtain=mix(vec3(.08,.72,.42),vec3(.11,.47,.68),smoothstep(.01,.17,backdropHeight-ribbonHeight));
      diffuseColor.rgb=mix(diffuseColor.rgb,curtain,ribbon*folds*0.68*ambientSkyAmount);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.34,0.24,0.65),outerRibbon*folds*0.42*ambientSkyAmount);
    }else if(ambientSkyMode>2.5){
      float neonBand=1.0-smoothstep(0.0,0.65,abs(backdropHeight+0.12));
      float neonPulse=0.9+0.1*sin(ambientSkyTime*0.3);
      vec3 neonColor=mix(vec3(0.06,0.42,0.75),vec3(0.64,0.12,0.5),clamp(ambientSkyDirection.x*0.5+0.5,0.0,1.0));
      diffuseColor.rgb=mix(diffuseColor.rgb,neonColor,neonBand*neonPulse*0.30*ambientSkyAmount);
    }
  }`;
