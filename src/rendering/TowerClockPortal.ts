import * as THREE from 'three';

/** A temporary visual aperture. Collision geometry and material render modes stay unchanged. */
export class TowerClockPortal {
  private readonly opening={value:0};
  constructor(readonly clockY:number,materials:Iterable<THREE.Material>){
    for(const material of new Set(materials)){
      const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
      material.onBeforeCompile=(shader,renderer)=>{
        previous.call(material,shader,renderer);
        shader.uniforms.towerClockOpening=this.opening;
        shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 towerClockLocal;')
          .replace('#include <begin_vertex>','#include <begin_vertex>\ntowerClockLocal=transformed;');
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 towerClockLocal;uniform float towerClockOpening;')
          .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>\nif(towerClockOpening>0.0 && towerClockLocal.z>13.2 && towerClockLocal.z<15.2 && length(towerClockLocal.xy-vec2(0.0,${clockY.toFixed(5)}))<5.4*towerClockOpening) discard;`);
      };
      material.customProgramCacheKey=()=>`${key}|tower-clock-aperture-v1-${clockY}`;
      material.userData.graphicsShaderCompatible=true;material.needsUpdate=true;
    }
  }
  setOpening(value:number):void {this.opening.value=THREE.MathUtils.clamp(value,0,1);}
  getOpening():number {return this.opening.value;}
}
