import * as THREE from 'three';
import packedGrain from './RioTajoGrain.json';
import { retainSharedTexture } from './StageResources';

const grain = atob(packedGrain);
const finishes = new Map<string, THREE.CanvasTexture>();

// Grain contrast, brush contrast and warmth for each region's existing palette.
const regionalFinish = [
  [1, 1, 0], [.65, 1.1, 2], [1.12, .85, 1], [1.15, 1.25, 0],
  [1.03, .85, -1], [.9, 1, -2], [.7, 1.05, 0], [.78, .85, -3],
] as const;

export function worldFinish(world: number, family: string): THREE.CanvasTexture | null {
  const kind = family === 'wood' ? 'wood'
    : family === 'metal' || family === 'paintedMetal' ? 'metal'
    : family === 'stone' ? 'stone' : 'matte';
  const key = `${world}:${kind}`;
  const cached = finishes.get(key);
  if (cached) return cached;
  const [stoneContrast, brushContrast, warmth] = regionalFinish[world - 1] ?? regionalFinish[0];

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const pixels = ctx?.createImageData?.(64, 64);
  if (!ctx || !pixels?.data) return null;
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const sample = grain.charCodeAt(y * 64 + x);
      const brushed = sample & 15;
      const aggregate = sample >> 4;
      const streak = kind === 'wood' ? Math.sin((y + 2 * Math.sin(x * Math.PI / 32)) * Math.PI / 4) : 0;
      const value = kind === 'wood' ? 234 + brushed + streak * 8 * brushContrast
        : kind === 'metal' ? 240 + brushed * brushContrast
        : kind === 'stone' ? 242 + (aggregate - 8) * 1.5 * stoneContrast : 242 + aggregate * .8 * stoneContrast;
      const i = (y * 64 + x) * 4;
      pixels.data[i] = value + warmth;
      pixels.data[i + 1] = value;
      pixels.data[i + 2] = value - warmth;
      pixels.data[i + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = retainSharedTexture(new THREE.CanvasTexture(canvas));
  texture.userData.worldGrain = true;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  finishes.set(key, texture);
  return texture;
}

export function waterGrain(x: number, y: number): number {
  return (grain.charCodeAt((y & 63) * 64 + (x & 63)) & 15) / 15 - .5;
}
