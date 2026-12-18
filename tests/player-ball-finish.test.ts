import { SceneQuality } from "../src/rendering/SceneQuality";
import { BALL_FINISHES } from "../src/features/rewards/Medals";
import { beforeAll, afterAll, it, expect, vi } from "vitest";
import * as THREE from "three";
import { PhysicsWorld } from "../src/physics/PhysicsWorld";
import { Player } from "../src/player/Player";
import { CHARACTERS } from "../src/player/Characters";
import { SpriteTextures } from "../src/rendering/SpriteTextures";
vi.mock("@dimforge/rapier3d-compat", async () => {
  const path = "../node_modules/@dimforge/rapier3d-compat/rapier.es.js";
  return import(path);
});
beforeAll(() => {
  vi.spyOn(SpriteTextures, "getCharacterTexture").mockReturnValue(
    new THREE.Texture(),
  );
  vi.spyOn(SpriteTextures, "getSphereTexture").mockReturnValue(
    new THREE.CanvasTexture({ width: 1, height: 1 } as HTMLCanvasElement),
  );
  const gradient = { addColorStop: () => {} },
    context = new Proxy(
      {},
      {
        get: (_t, k) =>
          k === "createLinearGradient" || k === "createRadialGradient"
            ? () => gradient
            : k === "measureText"
              ? () => ({ width: 100 })
              : () => {},
      },
    );
  vi.stubGlobal("document", {
    createElement: () => ({
      width: 128,
      height: 128,
      getContext: () => context,
    }),
  });
});
afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("changes characters and finishes with live low, medium and high quality ball variants", async () => {
  const physics = new PhysicsWorld();
  await physics.waitForReady();
  const player = new Player(CHARACTERS[0], physics, { x: 0, y: 2, z: 0 }),
    quality = new SceneQuality(),
    root = new THREE.Group();
  expect(player.getPosition().toArray()).toEqual([0, 2, 0]);
  root.add(player.object);
  const textures = CHARACTERS.map(() => new THREE.CanvasTexture({width:1,height:1} as HTMLCanvasElement));
  vi.mocked(SpriteTextures.getSphereTexture).mockImplementation(
    (id) => textures[CHARACTERS.findIndex((c) => c.id === id)],
  );
  const ball = player.object.children.find(
    (n) => n instanceof THREE.Mesh,
  ) as THREE.Mesh;
  try {
    quality.prepare(root);
    for (const mode of [
      "high",
      "low",
      "medium",
      "high",
      "medium",
      "low",
    ] as const) {
      quality.setQuality(mode);
      for (const finish of BALL_FINISHES)
        for (const character of CHARACTERS) {
          expect(() => {
            player.setBallFinish(finish);
            player.setCharacter(character);
          }).not.toThrow();
          quality.prepare(root);
          const material = ball.material as THREE.MeshPhongMaterial;
          expect(material.map).toBe(textures[CHARACTERS.indexOf(character)]);
          expect(material.opacity).toBe(finish === "clear" ? 0.55 : 1);
          expect(material.color.getHex()).toBe(
            (
              player as unknown as { ballMaterial: THREE.MeshPhongMaterial }
            ).ballMaterial.color.getHex(),
          );
        }
    }
    quality.dispose();
    expect((ball.material as THREE.MeshPhongMaterial).map).toBe(
      textures.at(-1),
    );
  } finally {
    quality.dispose();
    player.destroy();
    physics.getWorld()?.free();
    textures.forEach((t) => t.dispose());
  }
});
