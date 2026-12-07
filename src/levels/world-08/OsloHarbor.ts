import type { LevelData, Vector3Data } from "../LevelTypes";

export const HARBOR_SPOKE_LAYOUT = "lightning-beads";
const REVISION = "harbor-lightning-beads-v1";

/** Local centre lines shared by construction and traversal checks. All three share one pivot. */
export function harborSpokeRoutes(radius: number): Vector3Data[][] {
  return [0, 1, 2].map((index) => {
    const angle = Math.PI / 2 + (index * Math.PI * 2) / 3;
    const nodes =
      index === 0
        ? [
            [0, 0],
            [1, 0],
          ]
        : [
            [0, 0],
            [0.28, 0],
            [0.4, 0.17],
            [0.62, -0.13],
            [0.76, 0.1],
            [1, 0],
          ];
    return nodes.map(([distance, offset]) => ({
      x:
        radius *
        (distance * Math.cos(angle) +
          offset * (index === 2 ? -1 : 1) * Math.sin(angle)),
      y: 0,
      z:
        radius *
        (-distance * Math.sin(angle) +
          offset * (index === 2 ? -1 : 1) * Math.cos(angle)),
    }));
  });
}

/** Preserve every authored transform, speed, pickup and other stage setting. */
export function upgradeHarborSpokes(data: LevelData): boolean {
  if (
    data.world !== 8 ||
    data.level !== 3 ||
    data.stage !== 8 ||
    data.properties?.osloHarborRevision === REVISION
  )
    return false;
  const spokes = data.objects.find(
    (o) => o.id === "w8n3e8-radial-harbor-spokes",
  );
  if (!spokes) return false;
  spokes.properties = {
    ...spokes.properties,
    spokeLayout: HARBOR_SPOKE_LAYOUT,
  };
  data.properties = { ...data.properties, osloHarborRevision: REVISION };
  return true;
}
