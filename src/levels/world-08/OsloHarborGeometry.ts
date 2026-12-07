import * as THREE from "three";
import type { LondonBatch } from "../world-06/LondonModels";
import { harborSpokeRoutes } from "./OsloHarbor";

/** Continuous, closed slabs with mitred corners; no overlapping rectangles at the bends. */
export function buildHarborSpokes(
  batch: LondonBatch,
  radius: number,
  width: number,
): void {
  const routes = harborSpokeRoutes(radius);
  for (const [routeIndex, route] of routes.entries()) {
    const routeWidth = width * (routeIndex === 0 ? 1.4 : 2);
    const points = route.map((p) => new THREE.Vector2(p.x, p.z));
    const sides = [-1, 1].map((side) =>
      points.map((point, index) => {
        const before = points[Math.max(0, index - 1)],
          after = points[Math.min(points.length - 1, index + 1)];
        const incoming = point.clone().sub(before).normalize(),
          outgoing = after.clone().sub(point).normalize();
        if (index === 0) incoming.copy(outgoing);
        if (index === points.length - 1) outgoing.copy(incoming);
        const n1 = new THREE.Vector2(-incoming.y, incoming.x),
          n2 = new THREE.Vector2(-outgoing.y, outgoing.x),
          miter = n1.clone().add(n2).normalize();
        return point
          .clone()
          .addScaledVector(
            miter,
            (side * routeWidth * 0.5) / Math.max(0.35, miter.dot(n1)),
          );
      }),
    );
    const outline = [...sides[0], ...sides[1].reverse()],
      shape = new THREE.Shape(outline);
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: 0.45,
      bevelEnabled: false,
      steps: 1,
    });
    geometry.rotateX(Math.PI / 2);
    const normal = geometry.getAttribute("normal"),
      colors: number[] = [],
      color = new THREE.Color();
    for (let i = 0; i < normal.count; i++) {
      color.setHex(normal.getY(i) > 0.5 ? 0xeaf1f2 : 0x8db7c7);
      colors.push(color.r, color.g, color.b);
    }
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    batch.add(geometry, -1);
  }
  // The straight alternative has three wider circular resting places, joined by its narrow spine.
  const direction = routes[0].at(-1)!;
  for (const fraction of [0.24, 0.49, 0.74])
    batch.cylinder(
      Math.max(1.65, width * 1.05) * 1.4,
      0.45,
      direction.x * fraction,
      -0.225,
      direction.z * fraction,
      0x8db7c7,
      "solid",
      32,
    );
}
