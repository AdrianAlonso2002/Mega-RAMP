import type { LevelData, Vector3Data } from "../LevelTypes";

export const AURORA_STEP_HEIGHT = 0.74;
export const AURORA_STAIR_EDGES = [-46, -28, -12, 5, 22, 43] as const;
const REVISION = "aurora-momentum-stairs-v1";
export function auroraStairProfile(height = AURORA_STEP_HEIGHT): Vector3Data[] {
  const points: Vector3Data[] = [{ x: AURORA_STAIR_EDGES[0], y: 24, z: 0 }];
  for (let i = 1; i < AURORA_STAIR_EDGES.length; i++) {
    points.push({ x: AURORA_STAIR_EDGES[i], y: 24 + (i - 1) * height, z: 0 });
    if (i < AURORA_STAIR_EDGES.length - 1)
      points.push({ x: AURORA_STAIR_EDGES[i], y: 24 + i * height, z: 0 });
  }
  return points;
}
/** Upgrade only this staircase; saved decorations, transforms and prize counts survive. */
export function upgradeAuroraStairs(data: LevelData): boolean {
  if (
    data.world !== 8 ||
    data.level !== 4 ||
    data.stage !== 1 ||
    data.properties?.auroraStairRevision === REVISION
  )
    return false;
  const object = data.objects.find(
    (o) => o.id === "w8n4e1-four-shallow-stairs",
  );
  if (!object) return false;
  const previous = object.properties?.points as Vector3Data[] | undefined;
  if (object.properties?.subType !== "aurora_stairs" && previous?.length) {
    const c = Math.cos(object.rotation.y),
      s = Math.sin(object.rotation.y),
      width = Number(
        (object.properties?.widths as number[] | undefined)?.[0] ?? 4.2,
      );
    const positions = [
      data.spawn,
      ...data.objects
        .filter((item) => item.type === "goal" || item.type === "collectible")
        .map((item) => item.position),
    ];
    for (const position of positions) {
      const dx = position.x - object.position.x,
        dz = position.z - object.position.z;
      const x = (dx * c - dz * s) / object.scale.x,
        z = (dx * s + dz * c) / object.scale.z;
      if (x < -46 || x > 43 || Math.abs(z) > width * 0.5 + 1) continue;
      let oldY = previous[0].y;
      for (let i = 1; i < previous.length; i++) {
        const a = previous[i - 1],
          b = previous[i];
        if (x < a.x || x > b.x) continue;
        oldY =
          a.y +
          (b.y - a.y) * Math.max(0, Math.min(1, (x - a.x) / (b.x - a.x || 1)));
        break;
      }
      const step = AURORA_STAIR_EDGES.slice(1, -1).filter(
        (edge) => x >= edge,
      ).length;
      position.y += (24 + step * AURORA_STEP_HEIGHT - oldY) * object.scale.y;
    }
  }
  object.properties = {
    ...object.properties,
    subType: "aurora_stairs",
    points: auroraStairProfile(),
    width: Number(
      (object.properties?.widths as number[] | undefined)?.[0] ??
        object.properties?.width ??
        4.2,
    ),
    hasCollision: true,
  };
  data.properties = { ...data.properties, auroraStairRevision: REVISION };
  return true;
}
