import {BACKDROP_EFFECT_FRAGMENT,type BackdropEffects} from './BackdropEffects';
import * as THREE from 'three';
import type {LevelObjectData} from '../levels/LevelTypes';
import {decorationHasCollision} from '../levels/DecorationCollision';

/** Classify once when constructing a model, using the editor's actual collision setting.
 * Routes and active mechanisms stay clear even when their collision is managed separately.
 */
export function isBackdropScenery(object: LevelObjectData): boolean {
  if(object.type!=='decoration'||decorationHasCollision(object))return false;
  const properties=object.properties??{},kind=String(properties.subType??'');
  if(Object.keys(properties).some(key=>key.endsWith('Action')||key==='movementType'))return false;
  return !/(?:^|_)(?:path|road|track|bridge|platform|stairs|stair|ramp|jump|launch|portal|goal|hint|sign|billboard|label|plaque)(?:_|$)/.test(kind);
}

/** Only explicitly non-colliding landscape models opt in; playable materials stay clear. */
export function markBackdropScenery(group: THREE.Group): void {
  group.traverse(node=>{
    if(!(node instanceof THREE.Mesh))return;
    for(const material of Array.isArray(node.material)?node.material:[node.material])
      material.userData.graphicsBackdropScenery=true;
  });
}

/** Atmospheric depth in the existing skydome draw: no extra mesh, texture or pass.
 * Height is interpolated from the sphere vertices; the fragment uses only smoothstep/mix.
 */
export function applyBackdropHaze(
  material: THREE.MeshBasicMaterial,
  color: {value: THREE.Color},
  strength: {value: number},
  effects?:BackdropEffects,
  lateSky?:{value:boolean},
): void {
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = function(shader, renderer) {
    compile.call(this, shader, renderer);
    if(lateSky){
      shader.uniforms.lateSky=lateSky;
      shader.vertexShader='uniform bool lateSky;\n'+shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nif(lateSky) gl_Position.z=gl_Position.w;'
      );
    }
    if(effects)Object.assign(shader.uniforms,effects.uniforms);
    shader.uniforms.artHorizonColor = color;
    shader.uniforms.artHorizonStrength = strength;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float backdropHeight;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nbackdropHeight=normalize(position).y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float backdropHeight;uniform vec3 artHorizonColor;uniform float artHorizonStrength;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float backdropLower=1.0-smoothstep(-0.4,0.015,backdropHeight);
        float backdropHorizon=1.0-smoothstep(0.015,0.23,abs(backdropHeight+0.025));
        float backdropAmount=max(backdropLower*0.9,backdropHorizon*0.38)*artHorizonStrength;
        diffuseColor.rgb=mix(diffuseColor.rgb,artHorizonColor,backdropAmount);`);
    if(effects){
      shader.vertexShader='varying vec3 ambientSkyDirection;\n'+shader.vertexShader.replace('backdropHeight=normalize(position).y;','ambientSkyDirection=normalize(position);backdropHeight=ambientSkyDirection.y;');
      shader.fragmentShader='varying vec3 ambientSkyDirection;uniform float ambientSkyMode,ambientSkyTime,ambientSkyAmount,collectibleSkyAmount;uniform vec2 collectibleSkyRotation;uniform vec3 ambientSunDirection,ambientSunColor;\n'+shader.fragmentShader.replace('#include <color_fragment>',BACKDROP_EFFECT_FRAGMENT+'\n#include <color_fragment>');
    }
  };
  material.customProgramCacheKey = () => key + '|mega-ramp-backdrop-haze-v4'+(effects?'-ambient':'')+(lateSky?'-far':'');
}
