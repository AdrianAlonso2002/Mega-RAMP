import {MediumQualityShadows} from './MediumQualityShadows';
import * as THREE from "three";
import {
  GRAPHICS_PROFILES,
  graphicsPixelRatio,
  type GraphicsQuality,
} from "./GraphicsQuality";
import { SceneQuality } from "./SceneQuality";
import { HighQualityShadows } from "./HighQualityShadows";
import {holdSceneMaterials} from './MaterialDisposalGuard';

export class Renderer {
  readonly object: THREE.WebGLRenderer;

  private resolutionScale = 1;
  getResolutionScale(): number {
    return this.resolutionScale;
  }
  setResolutionScale(value: number): void {
    const next = THREE.MathUtils.clamp(value, 0.55, 1);
    if (Math.abs(next - this.resolutionScale) < 0.001) return;
    this.resolutionScale = next;
    this.resize();
  }
  private width = 1;
  private readonly observer?: ResizeObserver;
  private bufferRatio = 0;
  private height = 1;
  private camera?: THREE.PerspectiveCamera;
  private readonly visuals: SceneQuality;
  private shadows?: HighQualityShadows|MediumQualityShadows;
  private contextLost=false;
  private readonly onContextLost=(event:Event):void=>{event.preventDefault();this.contextLost=true;this.clearShadows();this.visuals.releaseGPUResources();this.container.dispatchEvent(new Event('mega-ramp-context-lost'));};
  private readonly onContextRestored=():void=>{this.contextLost=false;this.container.dispatchEvent(new Event('mega-ramp-context-restored'));};

  constructor(private readonly container: HTMLElement) {
    this.object = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      stencil: true,
      powerPreference: "high-performance",
    });

    this.object.outputColorSpace = THREE.SRGBColorSpace;
    this.object.toneMapping = THREE.NoToneMapping;
    this.object.shadowMap.enabled = false;
    this.object.shadowMap.type = THREE.PCFSoftShadowMap;
    this.visuals = new SceneQuality(
      this.object.capabilities.getMaxAnisotropy(),
    );

    this.container.appendChild(this.object.domElement);
    this.object.domElement.addEventListener('webglcontextlost',this.onContextLost);
    this.object.domElement.addEventListener('webglcontextrestored',this.onContextRestored);

    this.resize();

    window.addEventListener("resize", this.resize, {
      passive: true,
    });
    if (typeof ResizeObserver !== "undefined") {
      this.observer = new ResizeObserver(this.resize);
      this.observer.observe(this.object.domElement);
    }
  }

  private quality: GraphicsQuality = "medium";

  getQuality(): GraphicsQuality {
    return this.quality;
  }

  setQuality(quality: "low" | "medium" | "high"): void {
    if (this.quality !== quality) {
      this.clearShadows();
      this.resolutionScale = 1;
    }
    this.quality = quality;
    this.visuals.setQuality(quality);
    this.object.shadowMap.enabled = GRAPHICS_PROFILES[quality].shadows;
    this.object.toneMapping =
      quality === "low"
        ? THREE.ReinhardToneMapping
        : THREE.ACESFilmicToneMapping;
    this.object.toneMappingExposure = 1.12;
    this.resize();
  }

  attachCamera(camera: THREE.Camera): void {
    this.object.setViewport(0, 0, this.width, this.height);

    if (camera instanceof THREE.PerspectiveCamera) {
      this.camera = camera;
      camera.aspect = this.width / this.height;
      camera.updateProjectionMatrix();
    }
  }

  private readonly resize = (): void => {
    const { width, height } = this.object.domElement.getBoundingClientRect();
    if (width < 1 || height < 1) return;
    const ratio = graphicsPixelRatio(width, height, this.quality) * this.resolutionScale;
    if (width === this.width && height === this.height && ratio === this.bufferRatio) return;
    this.width = width;
    this.height = height;
    this.bufferRatio = ratio;
    this.object.setDrawingBufferSize(width, height, ratio);
    if (this.camera) {
      this.camera.aspect = this.width / this.height;
      this.camera.updateProjectionMatrix();
    }
  };

  async prepareScene(scene:THREE.Scene,camera:THREE.Camera):Promise<void>{
    if(this.contextLost)throw new Error('El contexto gráfico se está recuperando.');
    this.prepareVisuals(scene,camera);
    const releaseMaterials=holdSceneMaterials(scene);
    try{await this.object.compileAsync(scene,camera);}
    finally{releaseMaterials();}
  }

  /** Drain the one-off upload and shadow workload behind the loading cover.
   * Never block the main thread with gl.finish or wait for a lost context. */
  async settleStageUploads(signal:AbortSignal):Promise<void> {
    if(this.quality!=='high'||this.contextLost||signal.aborted)return;
    const gl=this.object.getContext() as WebGL2RenderingContext;
    if(!gl.fenceSync)return;
    const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    if(!fence)return;
    try {
      gl.flush();
      const deadline=performance.now()+32;
      while(!signal.aborted&&!this.contextLost&&performance.now()<deadline &&
        gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED) {
        await new Promise<void>(resolve=>setTimeout(resolve,4));
      }
    } finally {gl.deleteSync(fence);}
  }

  render(scene: THREE.Scene, camera: THREE.Camera, warming=false): void {
    if(this.contextLost)return;
    this.prepareVisuals(scene,camera);
    const art = scene.userData.artDirection as
      { exposure: number; sunOffset: [number, number, number] } | undefined;
    this.object.toneMappingExposure = scene.userData.artDark
      ? 1.12
      : (art?.exposure ?? 1.08);
    if(!warming||this.quality!=='high'){
      this.object.render(scene,camera);
      return;
    }
    // Warm shader variants, textures and shadow maps without shading a second
    // full-screen image behind the loading cover. Restore before visible draws.
    const scissor=this.object.getScissor(new THREE.Vector4());
    const enabled=this.object.getScissorTest();
    try {
      this.object.setScissor(0,0,8,8);
      this.object.setScissorTest(true);
      this.object.render(scene,camera);
    } finally {
      this.object.setScissor(scissor);
      this.object.setScissorTest(enabled);
    }
  }

  private clearShadows():void {
    this.visuals.observeMaterials(undefined);
    this.shadows?.dispose();this.shadows=undefined;
  }

  private prepareVisuals(scene:THREE.Scene,camera:THREE.Camera):void {
    if(this.shadows&&(this.shadows.scene!==scene||this.shadows.camera!==camera))this.clearShadows();
    this.visuals.prepare(scene);
    if(this.quality==='low'||!(camera instanceof THREE.PerspectiveCamera))return;
    if(!this.shadows) {
      const sun=scene.children.find(child=>child instanceof THREE.DirectionalLight&&child.userData.graphicsSun===true) as THREE.DirectionalLight|undefined;
      if(!sun)return;
      this.shadows=this.quality==='high'?new HighQualityShadows(scene,camera,sun):new MediumQualityShadows(scene,camera,sun);
      if(this.shadows instanceof HighQualityShadows)this.visuals.observeMaterials({added:this.shadows.addMaterial,removed:this.shadows.removeMaterial});
    }
    this.shadows.update();
  }

  destroy(): void {
    this.object.domElement.removeEventListener('webglcontextlost',this.onContextLost);
    this.object.domElement.removeEventListener('webglcontextrestored',this.onContextRestored);
    this.clearShadows();
    this.visuals.dispose();
    window.removeEventListener("resize", this.resize);
    this.observer?.disconnect();

    this.object.dispose();
    this.object.domElement.remove();
  }

  getPixelRatio(): number {
    return this.object.getPixelRatio();
  }

  /** Recreates the drawing buffer and viewport after the page was frozen or restored. */
  refreshSurface(): void {
    this.bufferRatio = 0;
    this.resize();
  }

  isContextLost(): boolean {
    if (this.contextLost) return true;
    try {
      return this.object.getContext().isContextLost();
    } catch {
      return true;
    }
  }
}
