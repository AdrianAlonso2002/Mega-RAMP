import * as THREE from 'three';
import type {ArtDirection} from './ArtDirection';

interface Binding {compile:THREE.Material['onBeforeCompile'];cache:THREE.Material['customProgramCacheKey']}
const COLOR_OUTPUT='#include <colorspace_fragment>';
// Reuse Three's fog, with a clear foreground. No extra sample or rendering pass.
const DISTANCE_FOG=THREE.ShaderChunk.fog_fragment.replace(
 'float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );',
 'float worldFogDepth=max(0.0,vFogDepth-worldFogClearDistance);\nfloat fogFactor=1.0-exp(-fogDensity*fogDensity*worldFogDepth*worldFogDepth);',
);
const SCENERY_FOG=THREE.ShaderChunk.fog_fragment.replace(
 'float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );',
 `float sceneryDistanceSquared=mix(vFogDepth*vFogDepth,dot(worldSceneryViewPosition,worldSceneryViewPosition),worldFogSceneryAmount);
 float fogFactor=1.0-exp(-fogDensity*fogDensity*sceneryDistanceSquared*worldFogSceneryGain*worldFogSceneryGain);`,
);
/** Small split-tone adjustment in existing material shaders: no full-screen pass or render target. */
export class WorldColorGrade {
 private palette?:ArtDirection;private dark=false;private distanceFog=false;
 private readonly bindings=new WeakMap<THREE.Material,Binding>();
 private readonly color=new THREE.Color();
 readonly uniforms={
  worldGradeAmount:{value:0},
  worldFogClearDistance:{value:0},
  worldFogSceneryGain:{value:1},
  worldFogSceneryAmount:{value:0},
  worldGradeShadows:{value:new THREE.Vector3(1,1,1)},
  worldGradeMidtones:{value:new THREE.Vector3(1,1,1)},
  worldGradeHighlights:{value:new THREE.Vector3(1,1,1)},
 };
 private gain(hex:number,target:THREE.Vector3):void {
  this.color.setHex(hex);
  const mean=(this.color.r+this.color.g+this.color.b)/3||1;
  target.set(this.color.r/mean,this.color.g/mean,this.color.b/mean).clampScalar(.55,1.45);
 }
 configure(palette?:ArtDirection,dark=false,distanceFog=false):void {
  if(this.palette===palette&&this.dark===dark&&this.distanceFog===distanceFog)return;
  this.palette=palette;this.dark=dark;this.distanceFog=distanceFog;
  this.uniforms.worldGradeAmount.value=palette && !dark && !palette.dark ? .1 : 0;
  // Underwater, darkness and scripted weather keep their own native fog.
  this.uniforms.worldFogClearDistance.value=palette&&!dark&&!palette.dark&&distanceFog ? palette.fogClearDistance:0;
  this.uniforms.worldFogSceneryAmount.value=palette&&!dark&&!palette.dark&&distanceFog ? 1:0;
  this.uniforms.worldFogSceneryGain.value=palette&&!dark&&!palette.dark&&distanceFog ? 1+palette.hazeStrength*1.1:1;
  if(!palette)return;
  this.gain(palette.fill,this.uniforms.worldGradeShadows.value);
  this.gain(palette.sky,this.uniforms.worldGradeMidtones.value);
  this.gain(palette.sun,this.uniforms.worldGradeHighlights.value);
 }
 add(material:THREE.Material):void {
  // Faces, reward colours, highlights/effects and transparent player glass stay recognisable.
  if(this.bindings.has(material)||material instanceof THREE.SpriteMaterial||material instanceof THREE.PointsMaterial||
   material instanceof THREE.LineBasicMaterial||material instanceof THREE.RawShaderMaterial||
   material.userData.collectibleMaterial||material.userData.graphicsPlayerBall||material.userData.graphicsNoColorGrade)return;
  const binding:Binding={compile:material.onBeforeCompile,cache:material.customProgramCacheKey},key=material.customProgramCacheKey();
  const uniforms=this.uniforms,scenery=material.userData.graphicsBackdropScenery===true;
  material.onBeforeCompile=function(shader,renderer){
   binding.compile.call(this,shader,renderer);
   if(!shader.fragmentShader.includes(COLOR_OUTPUT))return;
   Object.assign(shader.uniforms,uniforms);
   if(scenery)shader.vertexShader='varying vec3 worldSceneryViewPosition;\n'+shader.vertexShader
     .replace('#include <project_vertex>','#include <project_vertex>\nworldSceneryViewPosition=mvPosition.xyz;');
   shader.fragmentShader=(scenery?'varying vec3 worldSceneryViewPosition;\n':'')+'uniform float worldFogClearDistance,worldFogSceneryGain,worldFogSceneryAmount;uniform float worldGradeAmount;uniform vec3 worldGradeShadows,worldGradeMidtones,worldGradeHighlights;\n'+shader.fragmentShader.replace('#include <fog_fragment>',scenery?SCENERY_FOG:DISTANCE_FOG).replace(COLOR_OUTPUT,`
    // Work on tone-mapped linear colour before display conversion; alpha is untouched.
    float wgLuma=clamp(dot(gl_FragColor.rgb,vec3(0.2126,0.7152,0.0722)),0.0,1.0);
    float wgShadow=1.0-smoothstep(0.04,0.45,wgLuma);
    float wgHighlight=smoothstep(0.5,0.95,wgLuma);
    vec3 wgGain=worldGradeShadows*wgShadow+worldGradeMidtones*(1.0-wgShadow-wgHighlight)+worldGradeHighlights*wgHighlight;
    float wgChroma=max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b))-min(gl_FragColor.r,min(gl_FragColor.g,gl_FragColor.b));
    float wgProtect=1.0-0.8*smoothstep(0.18,0.65,wgChroma);
    gl_FragColor.rgb*=mix(vec3(1.0),wgGain,worldGradeAmount*wgProtect);
    ${COLOR_OUTPUT}`);
  };
  material.customProgramCacheKey=()=>key+'|mega-ramp-world-grade-v3-radial-fog'+(scenery?'-scenery':'');
  this.bindings.set(material,binding);material.needsUpdate=true;
 }
 remove(material:THREE.Material):void {
  const binding=this.bindings.get(material);if(!binding)return;
  material.onBeforeCompile=binding.compile;material.customProgramCacheKey=binding.cache;
  this.bindings.delete(material);material.needsUpdate=true;
 }
}
