import { it, expect } from "vitest";
import { WORLD_08_LEVEL_04_STAGES as stages } from "../src/levels/world-08/level-04-stages";
import {
  createNorwayModel,
  previewNorwayModel,
} from "../src/levels/world-08/NorwayModels";
import { disposeStageResources } from "../src/rendering/StageResources";
import { AURORA_GEAR_SPEED } from "../src/levels/world-08/AuroraGearMeshing";

type Point = { x: number; z: number };
const cross = (a: Point, b: Point, c: Point) =>
  (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
function pointSegment(p: Point, a: Point, b: Point): number {
  const x = b.x - a.x,
    z = b.z - a.z,
    t = Math.max(
      0,
      Math.min(1, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z)),
    );
  return (p.x - a.x - t * x) ** 2 + (p.z - a.z - t * z) ** 2;
}
function segmentDistance(a: Point, b: Point, c: Point, d: Point): number {
  if (
    cross(a, b, c) * cross(a, b, d) <= 0 &&
    cross(c, d, a) * cross(c, d, b) <= 0 &&
    Math.max(a.x, b.x) >= Math.min(c.x, d.x) &&
    Math.max(c.x, d.x) >= Math.min(a.x, b.x) &&
    Math.max(a.z, b.z) >= Math.min(c.z, d.z) &&
    Math.max(c.z, d.z) >= Math.min(a.z, b.z)
  )
    return 0;
  return Math.min(
    pointSegment(a, c, d),
    pointSegment(b, c, d),
    pointSegment(c, a, b),
    pointSegment(d, a, b),
  );
}
function clearance(a: Point[], b: Point[]): number {
  const minBX = Math.min(...b.map((p) => p.x)),
    maxAX = Math.max(...a.map((p) => p.x));
  let closest = Infinity;
  for (let i = 0; i < a.length; i++) {
    const p = a[i],
      q = a[(i + 1) % a.length];
    if (Math.max(p.x, q.x) < minBX - 0.8) continue;
    for (let j = 0; j < b.length; j++) {
      const r = b[j],
        s = b[(j + 1) % b.length];
      if (Math.min(r.x, s.x) > maxAX + 0.8) continue;
      closest = Math.min(closest, segmentDistance(p, q, r, s));
    }
  }
  return Math.sqrt(closest);
}

it("keeps the actual tooth meshes separated by a small gap throughout their synchronized cycle", () => {
  const gears = stages[9].objects.filter(
      (o) => o.properties?.subType === "aurora_gear",
    ),
    models = gears.map((o) => createNorwayModel(o)!);
  try {
    const outlines = models.map((model, index) => {
      const unique = new Map<string, Point>(),
        radius = Number(gears[index].properties!.radius);
      for (const mesh of model.meshes) {
        const positions = mesh.geometry.getAttribute("position");
        for (let i = 0; i < positions.count; i++) {
          const x = positions.getX(i),
            z = positions.getZ(i);
          if (
            Math.abs(positions.getY(i)) < 1e-5 &&
            Math.hypot(x, z) >= radius - 1e-4
          )
            unique.set(`${Math.round(x * 1e4)}:${Math.round(z * 1e4)}`, {
              x,
              z,
            });
        }
      }
      const points = [...unique.values()].sort(
        (a, b) => Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x),
      );
      expect(points).toHaveLength(48);
      return points;
    });
    const minimum = [Infinity, Infinity, Infinity, Infinity],
      maximum = [0, 0, 0, 0],
      period = Math.PI / 6 / AURORA_GEAR_SPEED;
    for (let frame = 0; frame < 2048; frame++) {
      const time = (period * frame) / 2048;
      const world = models.map((model, index) => {
        previewNorwayModel(gears[index], model.group, time);
        model.group.updateMatrixWorld(true);
        const m = model.group.matrixWorld.elements;
        return outlines[index].map((p) => ({
          x: m[0] * p.x + m[8] * p.z + m[12],
          z: m[2] * p.x + m[10] * p.z + m[14],
        }));
      });
      for (let pair = 0; pair < 4; pair++) {
        const gap = clearance(world[pair], world[pair + 1]);
        minimum[pair] = Math.min(minimum[pair], gap);
        maximum[pair] = Math.max(maximum[pair], gap);
      }
    }
    for (let pair = 0; pair < 4; pair++) {
      expect(
        minimum[pair],
        `pair ${pair}: no tooth intersection`,
      ).toBeGreaterThan(0.075);
      expect(
        maximum[pair],
        `pair ${pair}: remains close enough to transfer`,
      ).toBeLessThan(0.8);
    }
    expect(gears.map((o) => o.properties!.speed)).toEqual([
      0.2, -0.2, 0.2, -0.2, 0.2,
    ]);
  } finally {
    models.forEach((m) => disposeStageResources(m.group));
  }
});
