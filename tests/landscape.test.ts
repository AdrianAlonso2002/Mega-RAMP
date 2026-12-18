import { expect, it } from "vitest";
import * as THREE from "three";
import { artDirection } from "../src/rendering/ArtDirection";
import { landscape } from "../src/rendering/Landscape";
import { StageWeatherArea } from "../src/rendering/StageWeatherArea";
import { WorldAtmosphere } from "../src/rendering/WorldAtmosphere";

it("keeps the landscape outside distant decorations on all quality settings", () => {
  const area = new StageWeatherArea();
  area.center.set(-50, 0, 20);
  const prop = new THREE.Mesh(
    new THREE.BoxGeometry(10, 4, 10),
    new THREE.MeshBasicMaterial(),
  );
  prop.position.set(100, 0, 20);
  for (const quality of ["low", "medium", "high"] as const) {
    for (const world of [1, 2, 3, 4, 5, 7, 8]) {
      const mesh = landscape(
        world,
        area,
        artDirection(world, 1),
        prop,
        11,
        quality,
      );
      const p = mesh.attributes.position;
      let minimum = Infinity;
      for (let i = 0; i < p.count; i++) {
        minimum = Math.min(minimum, Math.hypot(p.getX(i), p.getZ(i)));
      }
      expect(minimum).toBeGreaterThan(155);
      expect(mesh.attributes.color.count).toBe(p.count);
      expect(mesh.attributes.color.normalized).toBe(true);
      expect(mesh.attributes.color.array.byteLength).toBe(p.count * 6);
      mesh.dispose();
    }
  }
  prop.geometry.dispose();
  prop.material.dispose();
});

it("keeps falling petals near the player even far from the spawn point", () => {
  const atmosphere = new WorldAtmosphere();
  atmosphere.configure(artDirection(7, 1), 7);
  const focus = new THREE.Vector3(300, 50, -120);
  atmosphere.update(0.02, focus);
  const particles = atmosphere.group.children[0] as THREE.Points;
  const p = particles.geometry.attributes.position;
  expect(particles.visible).toBe(true);
  const y = p.getY(0);
  atmosphere.update(0.02, focus);
  expect(p.getY(0)).toBeLessThan(y);
  expect(Math.abs(p.getX(0) - focus.x)).toBeLessThanOrEqual(10);
  expect(Math.abs(p.getZ(0) - focus.z)).toBeLessThanOrEqual(10);
  atmosphere.dispose();
});
