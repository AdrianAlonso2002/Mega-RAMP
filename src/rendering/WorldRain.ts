import * as THREE from "three";
import type { StageWeatherArea } from "./StageWeatherArea";
const CAPACITY = 4096;
/** One draw, 8192 fixed vertices. Falling happens in the vertex shader, in world space. */
export class WorldRain {
  readonly object: THREE.LineSegments<
    THREE.BufferGeometry,
    THREE.LineBasicMaterial
  >;
  private readonly uniforms = {
    rainView: { value: new THREE.Vector4() },
    rainAxis: { value: new THREE.Vector3() },
    rainTime: { value: 0 },
    rainRadius: { value: 32 },
    rainFloor: { value: -4 },
    rainHeight: { value: 24 },
    rainCenter: { value: new THREE.Vector3() },
  };
  private count = 512;
  private time = 0;
  constructor() {
    const positions = new Float32Array(CAPACITY * 6),
      phases = new Float32Array(CAPACITY * 2),
      fades = new Float32Array(CAPACITY * 2);
    for (let i = 0; i < CAPACITY; i++) {
      const angle = i * 2.399963,
        radial = Math.sqrt((i * 0.754877666 + 0.5) % 1),
        x = Math.sin(angle) * radial,
        z = Math.cos(angle) * radial;
      const phase = (i * 0.56984029 + 0.17) % 1,
        length = 0.45 + ((i * 0.618034) % 1) * 0.4;
      for (let tip = 0; tip < 2; tip++) {
        const vertex = i * 2 + tip;
        positions[vertex * 3] = x;
        positions[vertex * 3 + 1] = -tip * length;
        positions[vertex * 3 + 2] = z;
        phases[vertex] = phase;
        fades[vertex] =
          THREE.MathUtils.smoothstep(1 - radial, 0, 0.18) * (tip ? 0.35 : 1);
      }
    }
    const geometry = new THREE.BufferGeometry()
      .setAttribute("position", new THREE.BufferAttribute(positions, 3))
      .setAttribute("rainPhase", new THREE.BufferAttribute(phases, 1))
      .setAttribute("rainAlpha", new THREE.BufferAttribute(fades, 1));
    const material = new THREE.LineBasicMaterial({
      color: 0xbad8eb,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      fog: true,
      toneMapped: false,
    });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader =
        "uniform float rainTime,rainRadius,rainFloor,rainHeight;uniform vec4 rainView;uniform vec3 rainAxis,rainCenter;attribute float rainPhase,rainAlpha;varying float rainFade;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
     transformed.x=rainCenter.x+position.x*rainRadius+position.y*(.24+.09*sin(rainTime*.58));
     transformed.z=rainCenter.z+position.z*rainRadius;
     float dropHeight=mod(rainPhase*rainHeight-rainTime*(7.+rainPhase*1.5),rainHeight);
     transformed.y=rainFloor+dropHeight+position.y;
     rainFade=rainAlpha*smoothstep(0.,2.,dropHeight)*(1.-smoothstep(rainHeight-2.,rainHeight,dropHeight));
     // Retain the full disk behind two smaller world-space volumes.
     int slice=(gl_VertexID/2)%8;
     if(slice<2 && rainView.w>0.){
       float d=slice==0?4.:rainView.w*.8;
       vec3 center=rainView.xyz+rainAxis*d;
       float width=slice==0?9.:26.;
       vec3 drop=vec3(position.x,rainPhase,position.z)*width;
       drop.y-=rainTime*(7.+rainPhase*1.5);
       vec3 offset=mod(drop-center+width*.5,width)-width*.5;
       transformed=center+offset+vec3(position.y*(.24+.09*sin(rainTime*.58)),position.y,0.);
       vec3 edge=abs(offset)/width;
       rainFade=rainAlpha*(1.-smoothstep(.38,.5,max(max(edge.x,edge.y),edge.z)));
     }`,
        );
      shader.fragmentShader =
        "varying float rainFade;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          "#include <color_fragment>\ndiffuseColor.a*=rainFade;",
        );
    };
    material.customProgramCacheKey = () => "mega-ramp-world-rain-v4";
    this.object = new THREE.LineSegments(geometry, material);
    this.object.name = "world-rain";
    this.object.visible = false;
  }
  configure(area: StageWeatherArea): void {
    this.time = 0;
    this.uniforms.rainTime.value = 0;
    this.uniforms.rainCenter.value.copy(area.center);
    this.uniforms.rainRadius.value = area.radius;
    this.uniforms.rainFloor.value = area.floor;
    this.uniforms.rainHeight.value = area.height;
    // Use the entire disk at every density, not only the central prefix of its seeds.
    this.count = Math.min(
      CAPACITY,
      Math.max(512, Math.ceil(area.radius * area.radius * 0.65)),
    );
    this.object.geometry.setDrawRange(0, this.count * 2);
    this.object.material.opacity = 0.38;
    const center = area.center.clone();
    center.y = area.floor + area.height / 2;
    this.object.geometry.boundingSphere = new THREE.Sphere(
      center,
      Math.hypot(area.radius, area.height / 2) + 1,
    );
  }
  update(delta: number, enabled: boolean, intensity: number, medium = false, camera?: THREE.PerspectiveCamera, focus?: THREE.Vector3, low = false): void {
    this.object.visible = enabled && intensity > 0.3;
    if (!this.object.visible) return;
    const divisor = low ? 4 : medium ? 2 : 1;
    this.object.geometry.setDrawRange(0, 2 * Math.ceil(this.count / divisor));
    const view=this.uniforms.rainView.value;
    if(camera && focus){
      const p=camera.position;
      view.set(p.x,p.y,p.z,THREE.MathUtils.clamp(p.distanceTo(focus),9,350));
      camera.getWorldDirection(this.uniforms.rainAxis.value);
    }else view.w=0;
    this.time += Math.max(0, Math.min(delta, 0.05));
    this.uniforms.rainTime.value = this.time;
    this.object.material.opacity = 0.38 * intensity;
  }
  dispose(): void {
    this.object.geometry.dispose();
    this.object.material.dispose();
  }
}
