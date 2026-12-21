import { it, expect } from "vitest";
import * as THREE from "three";
import { StageWeatherArea } from "../src/rendering/StageWeatherArea";
import { WorldRain } from "../src/rendering/WorldRain";
import { WorldAtmosphere } from "../src/rendering/WorldAtmosphere";
import { artDirection } from "../src/rendering/ArtDirection";
import type { LevelData } from "../src/levels/LevelTypes";
const stage: LevelData = {
  id: "rain",
  world: 5,
  level: 2,
  stage: 1,
  name: "Rain",
  spawn: { x: 0, y: 1, z: 0 },
  objects: [
    {
      id: "road",
      type: "platform",
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 60, y: 1, z: 80 },
    },
    {
      id: "mountain",
      type: "decoration",
      position: { x: 2000, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      properties: { subType: "mountain", hasCollision: false },
    },
  ],
  timeLimit: 60,
};
function fixture() {
  const root = new THREE.Group(),
    deck = new THREE.Mesh(
      new THREE.BoxGeometry(60, 1, 80),
      new THREE.MeshBasicMaterial(),
    ),
    scenery = new THREE.Mesh(
      new THREE.BoxGeometry(100, 100, 100),
      new THREE.MeshBasicMaterial(),
    );
  deck.userData.levelObjectId = "road";
  scenery.userData.levelObjectId = "mountain";
  scenery.position.x = 2000;
  root.add(deck, scenery);
  return root;
}
it("covers the whole playable footprint with a circle, excluding distant decoration", () => {
  const area = new StageWeatherArea(),
    root = fixture();
  area.configure(stage, root);
  expect(area.radius).toBeGreaterThan(50);
  expect(area.radius).toBeLessThan(60);
  expect(area.center.x).toBe(0);
  for (const [x, z] of [
    [-30, -40],
    [-30, 40],
    [30, -40],
    [30, 40],
  ])
    expect(Math.hypot(x - area.center.x, z - area.center.z)).toBeLessThan(
      area.radius,
    );
});
it("reuses the rain field with increasing budgets at all three qualities", () => {
  const atmosphere = new WorldAtmosphere(),
    root = fixture(),
    focus = new THREE.Vector3();
  atmosphere.configure(artDirection(5, 2), 5, stage, root);
  const rain = atmosphere.group.getObjectByName(
    "world-rain",
  ) as THREE.LineSegments;
  const buffer = rain.geometry.attributes.position.array;
  let previousCount = 0;
  for (const quality of ["low", "medium", "high"] as const) {
    atmosphere.setQuality(quality);
    atmosphere.update(0.02, focus);
    expect(rain.visible).toBe(true);
    expect(rain.geometry.drawRange.count).toBeGreaterThan(previousCount);
    previousCount = rain.geometry.drawRange.count;
    expect(atmosphere.group.children[0].visible).toBe(false);
  }
  const position = Array.from(buffer);
  focus.set(1000, 900, 800);
  atmosphere.update(0.02, focus);
  expect(Array.from(buffer)).toEqual(position);
  expect(rain.position.toArray()).toEqual([0, 0, 0]);
  expect(rain.geometry.drawRange.count).toBeLessThanOrEqual(8192);
  expect(rain.geometry.attributes.position.array).toBe(buffer);
  atmosphere.setIntensity(0.3);
  atmosphere.update(0.02, focus);
  expect(rain.visible).toBe(false);
  atmosphere.dispose();
});
it("moves drops on the GPU with shared time and keeps camera movement out of their shader", () => {
  const rain = new WorldRain(),
    area = new StageWeatherArea();
  area.configure(stage, fixture());
  rain.configure(area);
  const shader = {
    uniforms: {},
    vertexShader: THREE.ShaderLib.basic.vertexShader,
    fragmentShader: THREE.ShaderLib.basic.fragmentShader,
  } as Parameters<THREE.Material["onBeforeCompile"]>[0];
  rain.object.material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  const time = shader.uniforms.rainTime;
  rain.update(0.02, true, 1);
  expect(time.value).toBeGreaterThan(0);
  expect(shader.vertexShader).toContain("rainPhase*rainHeight-rainTime*(7.+rainPhase*1.5)");
  expect(shader.vertexShader).not.toContain("cameraPosition");
  expect(shader.fragmentShader).toContain("rainFade");
  expect(shader.uniforms.rainCenter.value).toEqual(area.center);
  const fixed = time.value;
  rain.update(0.02, false, 1);
  expect(time.value).toBe(fixed);
  rain.dispose();
});
