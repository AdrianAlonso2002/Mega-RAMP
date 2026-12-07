import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import type { LevelData } from "../LevelTypes";
import { AURORA_GEAR_WIDTHS } from "./AuroraRoutes";
import {
  auroraGearCenters,
  AURORA_GEAR_SPEED,
  AURORA_GEAR_PHASE_STEP,
} from "./AuroraGearMeshing";
import type { LevelObjectData } from "../LevelTypes";
const REVISION = "progressive-gear-rings-v1";
/** Enlarge only the holes. Outer teeth, motion and every authored transform survive. */
function upgradeGearWidths(data: LevelData): boolean {
  if (
    data.world !== 8 ||
    data.level !== 4 ||
    data.stage !== 9 ||
    data.properties?.auroraGearRevision === REVISION
  )
    return false;
  let changed = false;
  for (const object of data.objects) {
    const match = /^w8n4e9-motion-gear-(\d+)$/.exec(object.id);
    if (!match || object.properties?.subType !== "aurora_gear") continue;
    const index = Number(match[1]),
      width = AURORA_GEAR_WIDTHS[index];
    if (width === undefined) continue;
    const radius = Number(object.properties.radius ?? 12);
    const transform = new Matrix4().compose(
        new Vector3(object.position.x, object.position.y, object.position.z),
        new Quaternion().setFromEuler(
          new Euler(object.rotation.x, object.rotation.y, object.rotation.z),
        ),
        new Vector3(object.scale.x, object.scale.y, object.scale.z),
      ),
      inverse = transform.clone().invert();
    for (const pickup of data.objects) {
      if (
        pickup.type !== "collectible" ||
        pickup.properties?.norwayAnchor !== object.id
      )
        continue;
      const local = new Vector3(
          pickup.position.x,
          pickup.position.y,
          pickup.position.z,
        ).applyMatrix4(inverse),
        length = Math.hypot(local.x, local.z),
        center = radius - width * 0.5;
      if (length > 1e-6) {
        local.x *= center / length;
        local.z *= center / length;
      } else {
        local.x = center;
        local.z = 0;
      }
      local.applyMatrix4(transform);
      pickup.position = { x: local.x, y: local.y, z: local.z };
    }
    object.properties = { ...object.properties, width };
    changed = true;
  }
  if (changed)
    data.properties = { ...data.properties, auroraGearRevision: REVISION };
  return changed;
}

const MESH_REVISION = "clearance-matched-gears-v1";
function gearMatrix(object: LevelObjectData): Matrix4 {
  return new Matrix4().compose(
    new Vector3(object.position.x, object.position.y, object.position.z),
    new Quaternion().setFromEuler(
      new Euler(
        object.rotation.x,
        object.rotation.y +
          Number(object.properties?.meshPhaseSteps ?? 0) *
            AURORA_GEAR_PHASE_STEP,
        object.rotation.z,
      ),
    ),
    new Vector3(object.scale.x, object.scale.y, object.scale.z),
  );
}
function upgradeGearMeshing(data: LevelData): boolean {
  if (data.properties?.auroraGearMeshingRevision === MESH_REVISION)
    return false;
  const gears = Array.from({ length: 5 }, (_, i) =>
    data.objects.find((o) => o.id === `w8n4e9-motion-gear-${i}`),
  );
  if (gears.some((o) => !o)) return false;
  const centers = auroraGearCenters(
      gears.map((o) => Number(o!.properties!.radius)),
    ),
    origin = { ...gears[0]!.position },
    lastBefore = { ...gears[4]!.position };
  for (let i = 0; i < 5; i++) {
    const gear = gears[i]!,
      inverse = gearMatrix(gear).invert();
    gear.position.x = origin.x + centers[i];
    gear.position.z = origin.z;
    gear.rotation.y = 0;
    gear.properties = {
      ...gear.properties,
      speed: (i % 2 ? -1 : 1) * AURORA_GEAR_SPEED,
      meshPhaseSteps: i % 2,
    };
    const matrix = gearMatrix(gear);
    for (const pickup of data.objects)
      if (pickup.properties?.norwayAnchor === gear.id) {
        const p = new Vector3(
          pickup.position.x,
          pickup.position.y,
          pickup.position.z,
        )
          .applyMatrix4(inverse)
          .applyMatrix4(matrix);
        pickup.position = { x: p.x, y: p.y, z: p.z };
      }
  }
  const dx = gears[4]!.position.x - lastBefore.x,
    dz = gears[4]!.position.z - lastBefore.z;
  for (const object of data.objects)
    if (object.id === "w8n4e9-cape-finish" || object.type === "goal") {
      object.position.x += dx;
      object.position.z += dz;
    }
  data.properties = {
    ...data.properties,
    auroraGearMeshingRevision: MESH_REVISION,
  };
  return true;
}
export function upgradeAuroraGears(data: LevelData): boolean {
  if (data.world !== 8 || data.level !== 4 || data.stage !== 9) return false;
  const widths = upgradeGearWidths(data),
    meshing = upgradeGearMeshing(data);
  return widths || meshing;
}
