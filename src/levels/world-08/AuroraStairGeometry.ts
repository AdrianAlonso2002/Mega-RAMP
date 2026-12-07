import * as THREE from "three";
import type { Vector3Data } from "../LevelTypes";
import { auroraStairProfile } from "./AuroraStairs";

/** One closed slab: genuinely vertical risers, no ramps or overlapping boxes. */
export function auroraStairGeometry(
  points: Vector3Data[] = auroraStairProfile(),
  width = 4.2,
): THREE.BufferGeometry {
  const profile = points.filter((p, i) => {
    if (i === 0 || i === points.length - 1) return true;
    const a = points[i - 1],
      b = points[i + 1];
    return (
      Math.abs((p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x)) > 1e-8
    );
  });
  const shape = new THREE.Shape(
    profile.map((p) => new THREE.Vector2(p.x, p.y)),
  );
  const bottom = Math.min(...profile.map((p) => p.y)) - 0.55;
  shape.lineTo(profile.at(-1)!.x, bottom);
  shape.lineTo(profile[0].x, bottom);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: false,
    steps: 1,
  });
  geometry.translate(0, 0, -width * 0.5);
  const normals = geometry.getAttribute("normal"),
    color = new THREE.Color(),
    colors = new Float32Array(normals.count * 3);
  for (let i = 0; i < normals.count; i++) {
    color.setHex(
      normals.getY(i) > 0.5
        ? 0xecf5f8
        : normals.getY(i) < -0.5
          ? 0x263e54
          : 0x8fbdd3,
    );
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}
