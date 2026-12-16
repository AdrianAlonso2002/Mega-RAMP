import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import * as THREE from 'three';
import {PhysicsWorld} from '../src/physics/PhysicsWorld';
import {Player} from '../src/player/Player';
import {CHARACTERS} from '../src/player/Characters';
import {createCharacterSpriteMaterial} from '../src/rendering/CharacterOutline';
import {SpriteTextures} from '../src/rendering/SpriteTextures';

vi.mock('@dimforge/rapier3d-compat', async () => {
  const path = '../node_modules/@dimforge/rapier3d-compat/rapier.es.js';
  return import(path);
});

beforeAll(() => {
  vi.spyOn(SpriteTextures, 'getCharacterTexture').mockReturnValue(new THREE.Texture());
  vi.spyOn(SpriteTextures, 'getSphereTexture').mockReturnValue(
    new THREE.CanvasTexture({width:1,height:1} as HTMLCanvasElement),
  );
  const gradient = {addColorStop: () => {}};
  const context = new Proxy({}, {
    get: (_t, key) => key === 'createLinearGradient' || key === 'createRadialGradient'
      ? () => gradient
      : key === 'measureText' ? () => ({width:100}) : () => {},
  });
  vi.stubGlobal('document', {
    createElement: () => ({width:128,height:128,getContext:() => context}),
  });
});
afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const idle = {horizontal:0,vertical:0};
const shot = (player:Player, distance:number, height:number, fov:number) => {
  const camera = new THREE.PerspectiveCamera(fov, 16/9, .1, 800);
  const spawn = (player as unknown as {object:THREE.Object3D}).object.position;
  camera.position.set(spawn.x, spawn.y + height, spawn.z + distance);
  camera.updateMatrixWorld();
  player.update(0, idle, camera);
};

describe('Readable character inside the ball at speed', () => {
  it('blends the antialiased contour continuously instead of a hard alpha cutout', () => {
    const map = new THREE.Texture();
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.LinearFilter;
    const material = createCharacterSpriteMaterial(map);
    expect(material.alphaTest).toBe(0);
    expect(material.alphaToCoverage).toBe(false);
    expect(material.transparent).toBe(true);
    expect(material.depthWrite).toBe(false);
    expect(material.map).toBe(map);
    material.dispose();
  });

  it('keeps the near framing untouched and enlarges the billboard only when it shrinks', async () => {
    const physics = new PhysicsWorld();
    await physics.waitForReady();
    const player = new Player(CHARACTERS[0], physics, {x:0,y:2,z:0});
    const sprite = (player as unknown as {sprite:THREE.Sprite}).sprite;
    const base = (player as unknown as {baseScale:number}).baseScale;
    try {
      shot(player, 6.5, 3.2, 56);
      expect(sprite.scale.x).toBeCloseTo(base, 5);
      // Speed pullback: distance 9.5 / height 4.1 / fov 62.
      shot(player, 9.5, 4.1, 62);
      const grown = sprite.scale.x / base;
      expect(grown).toBeGreaterThan(1.05);
      expect(grown).toBeLessThanOrEqual(1.09 + 1e-6);
      // The artwork (max 0.486 of the canvas radius) must stay inside the glass.
      expect(.486 * sprite.scale.x).toBeLessThan(player.radius);
      // Far cinematic or flight framing never grows past the cap.
      shot(player, 40, 12, 56);
      expect(sprite.scale.x).toBeCloseTo(base * 1.09, 5);
    } finally {
      player.destroy();
      physics.getWorld()?.free();
    }
  });

  it('keeps the mounted canoe pose and restores the compensation exactly', async () => {
    const physics = new PhysicsWorld();
    await physics.waitForReady();
    const player = new Player(CHARACTERS[0], physics, {x:0,y:2,z:0});
    const sprite = (player as unknown as {sprite:THREE.Sprite}).sprite;
    const base = (player as unknown as {baseScale:number}).baseScale;
    try {
      shot(player, 9.5, 4.1, 62);
      const compensated = sprite.scale.x;
      player.setVehicleMounted(true);
      expect(sprite.scale.x).toBeCloseTo(compensated * .83, 6);
      player.setVehicleMounted(false);
      expect(sprite.scale.x).toBeCloseTo(compensated, 6);
      player.respawn();
      expect(sprite.scale.x).toBeCloseTo(base, 6);
      shot(player, 6.5, 3.2, 56);
      expect(sprite.scale.x).toBeCloseTo(base, 5);
    } finally {
      player.destroy();
      physics.getWorld()?.free();
    }
  });
});
