import * as THREE from "three";
import type { LevelObjectData } from "../levels/LevelTypes";
import { worldFinish } from './WorldFinishes';
import { surfaceFamily } from './ArtDirection';

const detailed = new Set([
  "tree",
  "bush",
  "lantern",
  "town_hall",
  "madrid_terrace_bar_umbrella",
  "madrid_recycle_bins",
  "madrid_residential_building",
  "madrid_kiosk_press",
  "asturias_cathedral",
  "asturias_apple_tree",
  "asturias_sidreria",
  "asturias_car",
  "asturias_cider",
  "asturias_cart",
  "asturias_horreo",
  "asturias_cow",
  "asturias_mafalda",
  "asturias_cangas_magnet",
  "asturias_cangas_kayak",
  "asturias_sella_canoe",
  "asturias_cov_bus",
  "asturias_cov_beech",
  "asturias_cov_basilica",
  "london_clocktower",
  "london_doubledecker",
  "london_terrace",
  "cojo",
  "limp_kicker",
  "palm_tree",
  "beach_umbrella",
  "giant_umbrella",
  "lifeguard_sweeper",
  "tram_square",
  "tram_circle",
  "tram_linear",
  "giant_bouncy_palm",
  "pine_hurdes",
  "moss_patch",
  "village_boys",
  "village_girls",
  "emt_bus_34",
  "emt_bus_35",
  "litos_duo",
  "giant_goku_saiyan",
  "clapping_gloves",
  "madrid_duo_132b",
  "pirate_ship",
  "stracciatella_cone",
  "villamanta_bus",
]);
const treated = new WeakSet<THREE.BufferGeometry>();

/** Bake a warm rim and cooler undersides into the existing model, once at load. */
export function finishScenery(root: THREE.Object3D, obj: LevelObjectData, world?: number) {
  const props = obj.properties;
  if (!props) return;
  const kind = String(props.subType ?? props.variant ?? props.movementType);
  if (!detailed.has(kind) && !detailed.has(String(props.movementType))) return;
  const foliage = /tree|bush|pine|beech|moss|palm/.test(kind);
  const vehicle = /bus|tram|car$|doubledecker|kayak|canoe/.test(kind);
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || Array.isArray(node.material)) return;
    const mat = node.material;
    if (
      mat.transparent ||
      (mat.map && !mat.map.userData.worldGrain) ||
      mat.isMeshBasicMaterial ||
      mat.emissive?.getHex()
    )
      return;
    const geo: THREE.BufferGeometry = node.geometry;
    if (world && world <= 8 && typeof document !== 'undefined' && !mat.map &&
        !mat.alphaTest && geo.hasAttribute('uv') &&
        (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhongMaterial ||
          mat instanceof THREE.MeshLambertMaterial)) {
      const family = mat.userData.graphicsSurface ?? surfaceFamily(mat.name || kind);
      if (family !== 'glass' && family !== 'liquid' && family !== 'ice') mat.map = worldFinish(world, family);
    }
    const pos = geo.getAttribute("position"),
      normal = geo.getAttribute("normal");
    if (!pos || !normal) return;
    mat.vertexColors = true;
    if (treated.has(geo)) return;
    treated.add(geo);
    if (!geo.boundingBox) geo.computeBoundingBox();
    const bounds = geo.boundingBox!;
    const height = Math.max(0.001, bounds.max.y - bounds.min.y);
    const original = geo.getAttribute("color");
    const tint = new THREE.BufferAttribute(
      new Uint8Array(pos.count * 3),
      3,
      true,
    );
    for (let i = 0; i < pos.count; i++) {
      const h = (pos.getY(i) - bounds.min.y) / height;
      const light = 0.5 + 0.35 * normal.getY(i) + 0.15 * normal.getX(i);
      const tone = 0.64 + 0.2 * h + 0.16 * light;
      const r = original?.getX(i) ?? 1,
        g = original?.getY(i) ?? 1,
        b = original?.getZ(i) ?? 1;
      const warmth = foliage ? 0.1 * h : 0.035 * h;
      tint.setXYZ(
        i,
        r * Math.min(1, tone + warmth),
        g * Math.min(1, tone + 0.035),
        b * Math.min(1, tone + (vehicle ? 0.12 : 0.08) * (1 - h)),
      );
    }
    geo.setAttribute("color", tint);
  });
}
