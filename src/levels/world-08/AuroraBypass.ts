import type { LevelData } from "../LevelTypes";
import { auroraBypassPhase } from "./AuroraRoutes";
const REVISION = "opposite-bypass-phases-v1";
/** Preserve authored geometry and carry anchored pickups to the revised starting pose. */
export function upgradeAuroraBypass(data: LevelData): boolean {
  if (
    data.world !== 8 ||
    data.level !== 4 ||
    data.stage !== 6 ||
    data.properties?.auroraBypassRevision === REVISION
  )
    return false;
  let changed = false;
  for (const object of data.objects) {
    const match = /^w8n4e6-rotary-bypass-(\d+)$/.exec(object.id);
    if (!match || object.properties?.norwayAction !== "bypass") continue;
    const index = Number(match[1]),
      phase = auroraBypassPhase(index),
      previous = Number(
        object.properties.phase ??
          Number(object.properties.index ?? index) * 0.55,
      ),
      radius = Number(object.properties.radius ?? 5);
    const dy = radius * (Math.cos(previous) - Math.cos(phase)),
      dz = radius * (Math.sin(phase) - Math.sin(previous));
    for (const pickup of data.objects)
      if (pickup.properties?.norwayAnchor === object.id) {
        pickup.position.y += dy;
        pickup.position.z += dz;
      }
    object.properties = { ...object.properties, phase };
    changed = true;
  }
  if (changed)
    data.properties = { ...data.properties, auroraBypassRevision: REVISION };
  return changed;
}
