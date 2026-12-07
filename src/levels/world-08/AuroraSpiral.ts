import type { LevelData, Vector3Data } from "../LevelTypes";
import { buildRiverFrames } from "../world-05/SellaRiver";
export const AURORA_SPIRAL_MAX_GRADE = 0.2;
const REVISION = "progressive-inward-spiral-v1";

/** Bank is rise per metre across the surface, rather than an angle in degrees. */
export function auroraSpiralBanks(
  points: Vector3Data[],
  maximum = AURORA_SPIRAL_MAX_GRADE,
): number[] {
  const frames = buildRiverFrames(points),
    distance = new Float64Array(points.length);
  for (let i = 1; i < points.length; i++)
    distance[i] =
      distance[i - 1] +
      Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  const length = distance.at(-1) || 1;
  return points.map((point, i) => {
    const frame = frames[i],
      inward = frame.x * -point.x + frame.z * -point.z;
    return (
      ((-Math.sign(inward) * maximum * distance[i]) / length) *
      Math.hypot(frame.x, frame.z)
    );
  });
}
/** Change only the crossfall: the centreline, width, spawn and goal stay authored. */
export function upgradeAuroraSpiral(data: LevelData): boolean {
  if (
    data.world !== 8 ||
    data.level !== 4 ||
    data.stage !== 10 ||
    data.properties?.auroraSpiralBankRevision === REVISION
  )
    return false;
  const spiral = data.objects.find(
      (o) => o.id === "w8n4e10-starlight-descending-spiral",
    ),
    points = spiral?.properties?.points as Vector3Data[] | undefined;
  if (!spiral || !points || points.length < 2) return false;
  spiral.properties = {
    ...spiral.properties,
    banks: auroraSpiralBanks(points),
  };
  data.properties = { ...data.properties, auroraSpiralBankRevision: REVISION };
  return true;
}
