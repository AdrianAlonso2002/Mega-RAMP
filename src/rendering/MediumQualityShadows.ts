import * as THREE from "three";
import { GRAPHICS_PROFILES } from "./GraphicsQuality";

/** One local 1024px shadow map; no cascades or shader wrappers. */
export class MediumQualityShadows {
  readonly light = new THREE.DirectionalLight();
  private readonly focus = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly worldUp = new THREE.Vector3(0, 1, 0);
  private readonly wasVisible: boolean;
  constructor(
    readonly scene: THREE.Scene,
    readonly camera: THREE.PerspectiveCamera,
    readonly sun: THREE.DirectionalLight,
  ) {
    this.wasVisible = sun.visible;
    sun.visible = false;
    this.light.castShadow = true;
    this.light.shadow.mapSize.setScalar(GRAPHICS_PROFILES.medium.shadowSize);
    const shadow = this.light.shadow.camera;
    shadow.left = shadow.bottom = -38;
    shadow.right = shadow.top = 38;
    shadow.near = 1;
    shadow.far = 180;
    shadow.updateProjectionMatrix();
    this.light.shadow.bias = -0.00015;
    this.light.shadow.normalBias = 0.035;
    this.light.shadow.radius = 1;
    scene.add(this.light, this.light.target);
    this.update();
  }
  update(): void {
    this.camera
      .getWorldDirection(this.focus)
      .multiplyScalar(14)
      .add(this.camera.position);
    const art = this.scene.userData.artDirection as
      { sunOffset?: [number, number, number] } | undefined;
    this.direction.set(...(art?.sunOffset ?? [20, 35, 15])).normalize();
    this.right.crossVectors(this.worldUp, this.direction).normalize();
    this.up.crossVectors(this.direction, this.right);
    const texel = 76 / GRAPHICS_PROFILES.medium.shadowSize;
    this.focus.addScaledVector(
      this.right,
      Math.round(this.focus.dot(this.right) / texel) * texel -
        this.focus.dot(this.right),
    );
    this.focus.addScaledVector(
      this.up,
      Math.round(this.focus.dot(this.up) / texel) * texel -
        this.focus.dot(this.up),
    );
    this.light.position.copy(this.focus).addScaledVector(this.direction, 80);
    this.light.target.position.copy(this.focus);
    this.light.color.copy(this.sun.color);
    this.light.intensity = this.sun.intensity;
    this.light.visible = this.wasVisible;
    this.light.castShadow = this.sun.intensity > 0;
    this.light.target.updateMatrixWorld();
    this.light.updateMatrixWorld();
  }
  dispose(): void {
    this.light.removeFromParent();
    this.light.target.removeFromParent();
    this.light.dispose();
    this.sun.visible = this.wasVisible;
  }
}
