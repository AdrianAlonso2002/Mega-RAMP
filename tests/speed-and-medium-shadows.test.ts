import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { Camera } from "../src/rendering/Camera";
import { SpeedTrail } from "../src/rendering/SpeedTrail";
import { MediumQualityShadows } from "../src/rendering/MediumQualityShadows";
import { SceneQuality } from "../src/rendering/SceneQuality";
import { BALL_FINISHES } from "../src/features/rewards/Medals";
import { BALL_FINISH_APPEARANCE } from "../src/features/rewards/BallAppearance";

describe("Bounded motion effects and medium shadows", () => {
  it.each([30, 60, 120])(
    "keeps a ball-sized volumetric head and a pointed tail at %s FPS",
    (fps) => {
      const trail = new SpeedTrail(),
        position = new THREE.Vector3();
      const geometry = trail.object.geometry,
        normal = geometry.getAttribute("normal").array,
        index = geometry.index;
      try {
        for (let frame = 0; frame < fps * 2; frame++) {
          position.x += 18 / fps;
          trail.update(1 / fps, position, 18, false, 1, 0.75);
        }
        const points = geometry.getAttribute("position"),
          alpha = geometry.getAttribute("trailAlpha");
        const center = (ring: number) => {
          const value = new THREE.Vector3();
          for (let side = 0; side < 10; side++)
            value.add(
              new THREE.Vector3().fromBufferAttribute(points, ring * 10 + side),
            );
          return value.multiplyScalar(0.1);
        };
        const head = center(0),
          tail = center(23);
        expect(
          new THREE.Vector3().fromBufferAttribute(points, 0).distanceTo(head),
        ).toBeCloseTo(0.75 * 0.92, 4);
        expect(tail.distanceTo(head)).toBeGreaterThan(3.8);
        expect(tail.distanceTo(head)).toBeLessThan(4.5);
        for (let side = 0; side < 10; side++)
          expect(
            new THREE.Vector3()
              .fromBufferAttribute(points, 230 + side)
              .distanceTo(tail),
          ).toBeLessThan(0.00001);
        expect(alpha.getX(0)).toBe(1);
        expect(alpha.getX(230)).toBe(0);
        expect(geometry.getAttribute("normal").array).toBe(normal);
        expect(geometry.index).toBe(index);
        expect(trail.object.material.uniforms.opacity.value).toBe(0.2);
      } finally {
        trail.dispose();
      }
    },
  );
  it("updates all eight tints without replacing or recompiling the material", () => {
    const trail = new SpeedTrail(),
      material = trail.object.material,
      tint = material.uniforms.tint.value,
      version = material.version;
    try {
      for (const finish of BALL_FINISHES) {
        trail.setFinish(finish);
        expect(material.uniforms.tint.value).toBe(tint);
        expect(tint.getHex()).toBe(
          new THREE.Color(BALL_FINISH_APPEARANCE[finish].trailAccent).getHex(),
        );
        expect(material.version).toBe(version);
      }
      trail.setFinish("clear");
      expect(tint.getHex()).toBe(0xffffff);
    } finally {
      trail.dispose();
    }
  });
  it("keeps curved and vertical wakes finite and fades completely after stopping", () => {
    const trail = new SpeedTrail(),
      position = new THREE.Vector3();
    try {
      for (let frame = 0; frame < 300; frame++) {
        const t = frame / 60;
        position.set(Math.sin(t * 2) * 4, t * 12, Math.cos(t * 2) * 4);
        trail.update(1 / 60, position, 16, true, 1);
      }
      expect(trail.object.visible).toBe(true);
      for (const name of ["position", "normal", "trailAlpha"])
        expect(
          Array.from(trail.object.geometry.getAttribute(name).array).every(
            Number.isFinite,
          ),
        ).toBe(true);
      for (let frame = 0; frame < 30; frame++)
        trail.update(1 / 60, position, 0, false, 1);
      expect(trail.object.visible).toBe(false);
    } finally {
      trail.dispose();
    }
  });
  it("reuses trail geometry and buffers, clears teleports, and respects reduced effects", () => {
    const trail = new SpeedTrail(),
      position = new THREE.Vector3(),
      geometry = trail.object.geometry,
      buffer = geometry.getAttribute("position").array;
    for (let i = 0; i < 600; i++) {
      position.x += 0.3;
      trail.update(1 / 60, position, 18, false, 1);
    }
    expect(trail.object.visible).toBe(true);
    expect(trail.object.geometry).toBe(geometry);
    expect(geometry.getAttribute("position").array).toBe(buffer);
    expect(geometry.getAttribute("position").count).toBe(240);
    position.x += 100;
    trail.update(1 / 60, position, 0, false, 1);
    expect(trail.object.visible).toBe(false);
    position.x += 0.3;
    trail.update(1 / 60, position, 18, true, 0.3);
    expect(trail.object.visible).toBe(false);
    trail.dispose();
  });
  it("smoothly widens and restores FOV, without speed zoom in reduced motion", () => {
    const camera = new Camera(),
      position = new THREE.Vector3(),
      velocity = new THREE.Vector3(30, 0, 0);
    camera.follow(position, velocity, 1 / 60);
    expect(camera.object.fov).toBeGreaterThan(56);
    expect(camera.object.fov).toBeLessThan(57);
    for (let i = 0; i < 180; i++) camera.follow(position, velocity, 1 / 60);
    expect(camera.object.fov).toBeCloseTo(62, 2);
    velocity.setScalar(0);
    for (let i = 0; i < 240; i++) camera.follow(position, velocity, 1 / 60);
    expect(camera.object.fov).toBeCloseTo(56, 2);
    camera.setEffectsIntensity(0.3);
    velocity.set(30, 0, 0);
    for (let i = 0; i < 120; i++) camera.follow(position, velocity, 1 / 60);
    expect(camera.object.fov).toBeCloseTo(56, 2);
  });
  it("uses exactly one 1024px directional shadow and restores lighting on cleanup", () => {
    const scene = new THREE.Scene(),
      camera = new THREE.PerspectiveCamera(),
      sun = new THREE.DirectionalLight();
    scene.add(sun);
    const shadows = new MediumQualityShadows(scene, camera, sun);
    expect(shadows.light.shadow.mapSize.x).toBe(1024);
    expect(sun.visible).toBe(false);
    expect(
      scene.children.filter(
        (child) => child instanceof THREE.DirectionalLight && child.castShadow,
      ),
    ).toHaveLength(1);
    const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(),
        new THREE.MeshStandardMaterial(),
      ),
      quality = new SceneQuality();
    scene.add(mesh);
    quality.prepare(scene);
    expect(mesh.castShadow).toBe(true);
    expect(mesh.receiveShadow).toBe(true);
    quality.setQuality("low");
    expect(mesh.castShadow).toBe(false);
    expect(mesh.receiveShadow).toBe(false);
    camera.position.set(200, 40, -200);
    shadows.update();
    expect(shadows.light.target.position.x).toBeGreaterThan(150);
    shadows.dispose();
    expect(sun.visible).toBe(true);
    expect(
      scene.children.filter((child) => child instanceof THREE.DirectionalLight),
    ).toEqual([sun]);
    quality.dispose();
  });
});
