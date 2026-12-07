import {upgradeHarborSpokes} from './OsloHarbor';
import * as THREE from "three";
import type { LevelData, LevelObjectData, Vector3Data } from "../LevelTypes";

const LEGACY_REVISION = "oslo-platform-polish-v1";
const REVISION = "oslo-platform-polish-v2";
export const OSLO_DRUM_SPEEDS = [2.2, -2.7, 3.4, -4.2] as const;
const vector = (p: Vector3Data) => new THREE.Vector3(p.x, p.y, p.z);
function matrix(object: LevelObjectData) {
  return new THREE.Matrix4().compose(
    vector(object.position),
    new THREE.Quaternion().setFromEuler(
      new THREE.Euler(object.rotation.x, object.rotation.y, object.rotation.z),
    ),
    vector(object.scale),
  );
}
/** Sample the actual edited ribbon, rather than assuming gates are aligned to world X. */
function routeSampler(route: LevelObjectData) {
  const transform = matrix(route),
    points = (route.properties?.points as Vector3Data[]).map((p) =>
      vector(p).applyMatrix4(transform),
    ),
    lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
  const at = (distance: number) => {
    distance = THREE.MathUtils.clamp(distance, 0, lengths.at(-1)!);
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < distance) i++;
    return points[i - 1]
      .clone()
      .lerp(
        points[i],
        (distance - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1),
      );
  };
  const nearest = (position: Vector3Data) => {
    const target = vector(position);
    let best = Infinity,
      distance = 0;
    for (let i = 1; i < points.length; i++) {
      const segment = points[i].clone().sub(points[i - 1]),
        t = THREE.MathUtils.clamp(
          target
            .clone()
            .sub(points[i - 1])
            .dot(segment) / (segment.lengthSq() || 1),
          0,
          1,
        );
      const squared = target.distanceToSquared(
        points[i - 1].clone().addScaledVector(segment, t),
      );
      if (squared < best) {
        best = squared;
        distance = lengths[i - 1] + t * (lengths[i] - lengths[i - 1]);
      }
    }
    return distance;
  };
  const rotation = (distance: number) => {
    const d = at(distance + 0.25).sub(at(distance - 0.25));
    // Three.js XYZ Euler: apply the local slope before the world heading.
    const q = new THREE.Quaternion()
      .setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-d.z, d.x))
      .multiply(
        new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(0, 0, 1),
          Math.atan2(d.y, Math.hypot(d.x, d.z)),
        ),
      );
    const e = new THREE.Euler().setFromQuaternion(q);
    return { x: e.x, y: e.y, z: e.z };
  };
  return { at, nearest, rotation };
}

/** One-time adjustments also apply to published/browser saves; later editor changes stay intact. */
export function upgradeOsloPolish(data: LevelData): boolean {
  const harborChanged=upgradeHarborSpokes(data);
  if (
    data.world !== 8 ||
    data.level !== 3 ||
    ![6, 7, 8, 10].includes(data.stage) ||
    data.properties?.osloPolishRevision ===
      (data.stage === 10 ? LEGACY_REVISION : REVISION)
  )
    return harborChanged;
  if (data.stage === 6)
    for (let i = 0; i < 4; i++) {
      const drum = data.objects.find((o) => o.id === `w8n3e6-royal-drum-${i}`);
      if (drum)
        drum.properties = { ...drum.properties, speed: OSLO_DRUM_SPEEDS[i] };
    }
  if (data.stage === 7)
    for (const object of data.objects) {
      if (object.properties?.subType !== "oslo_studded") continue;
      const road = object.id.includes("-pointy-road-");
      object.properties = {
        ...object.properties,
        height: 0.24,
        studSpacing: 2.6,
        studEndMargin: road || object.id.endsWith("final-climb") ? 2.2 : 0.65,
        studEdgeInset: 0.35,
        centerStuds: road
          ? [-0.28, 0, 0.28].map(
              (t) => t * Number(object.properties?.length ?? 14),
            )
          : [],
      };
    }
  if (data.stage === 8) {
    const pad = data.objects.find((o) => o.id.endsWith("ring-entry-hop")),
      approach = data.objects.find((o) => o.id.endsWith("harbor-approach")),
      ring = data.objects.find((o) => o.id.endsWith("harbor-ring"));
    if (pad && approach && ring?.properties?.points) {
      const sample = routeSampler(approach),
        distance = sample.nearest(pad.position),
        direction = sample
          .at(distance + 0.3)
          .sub(sample.at(distance - 0.3))
          .setY(0)
          .normalize(),
        origin = vector(pad.position);
      const points = (ring.properties.points as Vector3Data[]).map((p) =>
        vector(p).applyMatrix4(matrix(ring)),
      );
      let best = Infinity,
        target: THREE.Vector3 | undefined;
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1],
          edge = points[i].clone().sub(a),
          offset = a.clone().sub(origin),
          cross = direction.x * edge.z - direction.z * edge.x;
        if (Math.abs(cross) < 1e-8) continue;
        const t = (offset.x * edge.z - offset.z * edge.x) / cross,
          u = (offset.x * direction.z - offset.z * direction.x) / cross;
        if (t > 0 && t < best && u >= 0 && u <= 1) {
          best = t;
          target = a.clone().addScaledVector(edge, u);
        }
      }
      if (target) {
        pad.rotation = sample.rotation(distance);
        pad.properties = { ...pad.properties, target };
      }
    }
  }
  if (data.stage === 10) {
    for (const suffix of ["fortress-arrival", "fortress-final-climb"]) {
      const route = data.objects.find((o) => o.id.endsWith(suffix));
      if (!route?.properties?.points) continue;
      const sampler = routeSampler(route),
        uphill = suffix.endsWith("climb");
      for (let i = 0; i < (uphill ? 2 : 3); i++) {
        const gate = data.objects.find((o) =>
            o.id.endsWith(
              `${uphill ? "fortress-uphill-gate" : "fortress-gate"}-${i}`,
            ),
          ),
          pad = data.objects.find((o) =>
            o.id.endsWith(
              `${uphill ? "fortress-uphill-hop" : "fortress-gate-hop"}-${i}`,
            ),
          );
        if (!gate || !pad) continue;
        const distance = sampler.nearest(gate.position),
          takeoff = distance - 2.8;
        gate.position = sampler.at(distance);
        gate.rotation = sampler.rotation(distance);
        pad.position = sampler.at(takeoff);
        pad.position.y += 0.03;
        pad.rotation = sampler.rotation(takeoff);
        pad.properties = {
          ...pad.properties,
          width: Math.min(2.1, Number(pad.properties?.width ?? 2.1)),
          target: sampler.at(distance + 4),
        };
      }
    }
    const pad = data.objects.find((o) => o.id.endsWith("bridge-gate-hop")),
      bridge = data.objects.find((o) =>
        o.id.endsWith("fortress-moving-bridge"),
      );
    if (pad && bridge) {
      const transform = matrix(bridge),
        local = vector(pad.position).applyMatrix4(transform.clone().invert());
      local.y = 0.03;
      local.z = 0;
      pad.position = local.applyMatrix4(transform);
      pad.rotation = { ...bridge.rotation };
      pad.properties = {
        ...pad.properties,
        width: Math.min(2, Number(bridge.properties?.width ?? 2.1) - 0.1),
        osloLocalTarget: { x: -4, y: 0, z: 0 },
      };
    }
  }
  data.properties = {
    ...data.properties,
    osloPolishRevision: data.stage === 10 ? LEGACY_REVISION : REVISION,
  };
  return true;
}
