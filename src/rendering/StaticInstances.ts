import * as THREE from 'three';
import type {LevelObjectData} from '../levels/LevelTypes';
import {surfaceFamily} from './ArtDirection';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Medium-quality overview captures above 200 calls. Keys are W * 1000 + L * 100 + E.
export const denseStages: ReadonlySet<number> = new Set([
  1107, 2208, 2209, 2210, 2309, 2401, 2403, 2406,
  3107, 3207, 3210, 3304, 4102, 4109, 4201, 4210,
  4302, 4307, 4401, 4402, 4408, 4409, 6304,
]);

function appearance(material: THREE.Material, bakeColor=false): string {
  // Only standard opaque scenery can share independently allocated materials.
  if (!['MeshStandardMaterial','MeshPhongMaterial','MeshLambertMaterial','MeshBasicMaterial'].includes(material.type))
    return material.uuid;
  const record = material as unknown as Record<string, unknown>;
  const keys = Object.keys(record).filter(k => !(bakeColor && k==='color') && !['uuid','version','_listeners'].includes(k)).sort();
  try {
    return JSON.stringify([material.type, ...keys.map(k => {
      const value = record[k];
      return [k, value instanceof THREE.Texture ? value.uuid : value instanceof THREE.Color ? value.toArray() : value];
    })]);
  } catch {
    // Editor extensions may attach cyclic metadata. Only share the same material.
    return material.uuid;
  }
}

// Assign short local keys, even when hundreds of parts share one material.
function materialIds(bakeColor=false) {
  const materials = new Map<THREE.Material, number>();
  const signatures = new Map<string, number>();
  return (material: THREE.Material) => {
    const cached = materials.get(material);
    if (cached !== undefined) return cached;
    const key = appearance(material,bakeColor);
    const id = signatures.get(key) ?? signatures.size;
    signatures.set(key, id);
    materials.set(material, id);
    return id;
  };
}

/** Combine different shapes sharing a finish. Only explicitly rigid leaves are
 * eligible. Keep the original objects for physics, camera rays and disposal. */
export function mergeRigidSurfaces(root: THREE.Group, ids: ReadonlySet<string>, pivot = false): number {
  return mergeSurfaces(root, ids, pivot ? 'pivot' : 'stage');
}

function mergeSurfaces(root: THREE.Group, ids: ReadonlySet<string>, mode:'stage'|'pivot'|'model'): number {
  const localModel = mode==='model', pivot = mode!=='stage';
  const bins = new Map<string, THREE.Mesh[]>();
  const finishId = materialIds(localModel);
  if (!localModel) root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const transform = new THREE.Matrix4();
  const center = new THREE.Vector3();
  for (const part of root.children) {
    if (!pivot && !ids.has(part.uuid)) continue;
    part.traverseVisible(mesh => {
      if (!(mesh instanceof THREE.Mesh) || mesh instanceof THREE.InstancedMesh ||
          mesh instanceof THREE.SkinnedMesh || mesh.children.length || mesh.morphTargetInfluences ||
          mesh.userData.graphicsDetail || mesh.userData.animatedPart || (pivot && mesh.parent !== root)) return;
      const m = mesh.material, g: THREE.BufferGeometry = mesh.geometry;
      if (Array.isArray(m) || !m.visible || m.transparent || m.clippingPlanes?.length ||
          m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile ||
          g.drawRange.start || g.drawRange.count !== Infinity || Object.keys(g.morphAttributes).length) return;
      const attributes = Object.keys(g.attributes).sort();
      if (!g.attributes.position || attributes.some(k => !(g.attributes[k] instanceof THREE.BufferAttribute))) return;
      if (localModel) {
        // Keep local-space surface grain, custom shaders and dynamic parts intact.
        if (!['MeshStandardMaterial','MeshPhongMaterial','MeshLambertMaterial','MeshBasicMaterial'].includes(m.type) ||
            mesh.customDepthMaterial || mesh.customDistanceMaterial || mesh.userData.staticBatch ||
            mesh.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender ||
            m.wireframe || m.alphaTest || !m.depthWrite ||
            ['stone','wood','food'].includes(m.userData.graphicsSurface ?? surfaceFamily(m.name)) ||
            (m.vertexColors && g.attributes.color?.itemSize !== 3)) return;
        if (mesh.matrixAutoUpdate) mesh.updateMatrix();
        transform.copy(mesh.matrix);
      } else transform.multiplyMatrices(inverse, mesh.matrixWorld);
      if (transform.determinant() <= 0) return;
      if (!g.boundingSphere) g.computeBoundingSphere();
      if (!g.boundingSphere || g.boundingSphere.radius * transform.getMaxScaleOnAxis() > 24) return;
      center.copy(g.boundingSphere.center).applyMatrix4(transform);
      // Spatial cells retain frustum culling and keep the shadow bound below 100.
      const cell = center.toArray().map(v => Math.round(v / 32));
      const finish = finishId(m);
      const key = JSON.stringify([cell, finish, !!g.index, mesh.castShadow, mesh.receiveShadow,
        mesh.renderOrder, mesh.layers.mask, !!mesh.userData.graphicsNoShadow, attributes.map(k => {
          const a = g.attributes[k];
          return [k, a.itemSize, a.normalized, a.array.constructor.name];
        })]);
      const bin = bins.get(key) ?? [];
      bin.push(mesh);
      bins.set(key, bin);
    });
  }
  let saved = 0;
  for (const bin of bins.values()) {
    if (bin.length < 2) continue;
    const first = bin[0];
    // The local-model filter above only admits single, colored materials.
    type Painted = THREE.Material & {color: THREE.Color};
    const base = first.material as Painted;
    const tint = localModel && bin.some(mesh => !base.color.equals((mesh.material as Painted).color));
    const parts = bin.map(mesh => {
      const part = mesh.geometry.clone().applyMatrix4(localModel ? mesh.matrix :
        transform.multiplyMatrices(inverse, mesh.matrixWorld));
      if (tint) {
        // Preserve the original linear RGB product, including painted vertex shading.
        const source = mesh.material as Painted;
        const color = source.color;
        const old = source.vertexColors ? part.attributes.color : undefined;
        const rgb = new THREE.BufferAttribute(new Float32Array(part.attributes.position.count * 3),3);
        for (let i=0;i<rgb.count;i++) rgb.setXYZ(i,color.r*(old?.getX(i)??1),
          color.g*(old?.getY(i)??1),color.b*(old?.getZ(i)??1));
        part.setAttribute('color',rgb);
      }
      return part;
    });
    const geometry = mergeGeometries(parts, false);
    for (const part of parts) part.dispose();
    if (!geometry) continue;
    const material = tint ? base.clone() : base;
    if (tint) { material.color.setRGB(1,1,1); material.vertexColors=true; }
    const batch = new THREE.Mesh(geometry, material);
    batch.name = 'rigid-surface-batch';
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    batch.layers.mask = first.layers.mask;
    batch.renderOrder = first.renderOrder;
    batch.userData = { staticBatch: true, graphicsNoShadow: first.userData.graphicsNoShadow };
    for (const mesh of bin) {
      mesh.visible = false;
      mesh.userData.instanceSource = true;
    }
    root.add(batch);
    saved += bin.length - 1;
  }
  return saved;
}

// Fixed decoration factories only. A missing movementType alone does not imply
// a fixed object: world controllers also animate actors by subtype or action.
const fixedScenery = new Set([
  'fence','lantern','palm_tree','seashell','sunbed','beach_umbrella',
  'hurdes_stone_wall','village_lantern_post','wooden_bench_rustic','moss_patch',
  'village_stones','pine_hurdes','terrace_table_set','pergola_green_post','waterfall_rock_cliff',
  'madrid_street_lamp_urban','madrid_granite_bollard','madrid_residential_building',
  'madrid_parked_car','bazar_shelf_display','cruces_cypress',
  'asturias_apple_tree','asturias_marking','asturias_peak','asturias_sella_rock',
  'asturias_cov_beech','asturias_cov_waymarker','asturias_cov_outcrop',
  'london_christmas_tree','london_path','museum_bookshelf','museum_column','museum_roman_arch',
  'oxford_shop','oxford_pier','bigben_column','bigben_road','london_terrace','london_lamp',
  'kyoto_island','kyoto_sakura','kyoto_lantern','kyoto_zen','kyoto_pine','kyoto_torii',
  'kyoto_bamboo','kyoto_machiya','kyoto_paper_lantern','nara_path','nara_lantern_field',
  'osaka_takoyaki_stall','osaka_building','osaka_path','osaka_arch','osaka_ramen_stall',
  'osaka_lantern','tokyo_building','tokyo_path','tokyo_vending',
  'norway_cabin','norway_cairn','norway_mountain','norway_pine','norway_crystals',
  'norway_path','norway_rorbu','norway_lantern','norway_ice_column','norway_glacier',
  'fjord_pier','oslo_gate','oslo_tile','oslo_building','aurora_scraper',
]);

const complexModels = new Set([
  'tree','bush','bench','town_hall','lifeguard_chair','village_church_tower','stone_bridge_arch',
  'madrid_terrace_bar_umbrella','madrid_kiosk_press','madrid_bus_stop','madrid_recycle_bins',
  'shop','market_stall','hippie_stall','beach_kiosk','shopping_carts','mercadona_shelves',
  'supermarket_checkout','bazar_shelves','carrefour_arch','islazul_mall_facade','cinema_screen_monumental',
  'asturias_cathedral','asturias_sidreria','asturias_horreo','asturias_cart','asturias_cov_basilica',
  'london_telephone','london_doubledecker','london_taxi','london_bench','museum_parthenon',
  'oxford_campus','oxford_college','kyoto_shrine','kyoto_teahouse','kyoto_pavilion','nara_pagoda',
  'osaka_castle','tokyo_tower','oslo_fortress','oslo_palace','aurora_hotel',
]);

// These controllers transform whole groups. Heads, wheels and legs retain
// their own local coordinates. The wagging tail is tagged animatedPart.
const articulated = new Set(['bull','village_dogs','carabanchel_dog','emt_bus_34','emt_bus_35',
  'tram_square','bike_wheel_vertical','sea_urchin']);

export function isRigidModel(object:LevelObjectData):boolean {
  const p=object.properties;
  if (!p) return false;
  if (articulated.has(String(p.variant ?? p.movementType))) return true;
  if (object.type!=='decoration' && object.type!=='platform') return false;
  const kind=String(p.subType ?? p.variant);
  return (fixedScenery.has(kind) || complexModels.has(kind)) &&
    !Object.keys(p).some(key=>/action$|anchor$|movement|animate|speed|spin/i.test(key));
}

const noIds = new Set<string>();
export function mergeModelParts(models: readonly THREE.Group[]):number {
  let saved=0;
  for (const model of models) {
    model.traverseVisible(node=>{
      if (!(node instanceof THREE.Group) || node.userData.animatedPart || node.userData.graphicsDetail) return;
      if (node.userData.rigidCopies) {
        saved+=instanceStaticDecorations(node,new Set(node.children.map(child=>child.uuid)));
        return;
      }
      let leaves=0;
      for (const child of node.children) {
        if (child instanceof THREE.Mesh && child.visible && !child.children.length && ++leaves===2) {
          saved+=mergeSurfaces(node,noIds,'model');
          break;
        }
      }
    });
  }
  return saved;
}

export function repeatedSceneryIds(objects: readonly LevelObjectData[]): Set<string> {
  const first = new Map<string,string>();
  const ids = new Set<string>();
  for (const object of objects) {
    const p = object.properties;
    if (object.type !== 'decoration' || !p || typeof p.subType !== 'string' || !fixedScenery.has(p.subType)) continue;
    if (Object.keys(p).some(key => {
      // These hazard tags affect collision responses only.
      if (p.subType === 'asturias_sella_rock' && p[key] === 'rock' &&
          (key === 'sellaAction' || key === 'covadongaAction')) return false;
      return /action$|anchor$|movement|animate|speed|spin/i.test(key);
    })) continue;
    const previous = first.get(p.subType);
    if (previous === undefined) first.set(p.subType, object.id);
    else { ids.add(previous); ids.add(object.id); }
  }
  return ids;
}

/** Strict opt-in: fixed scenery only. Original meshes remain available to collision rays. */
export function instanceStaticDecorations(root:THREE.Group, ids:ReadonlySet<string>,rigidAssembly=false,
  repeated?:ReadonlySet<string>):number {
  const finishId = materialIds();
  const buckets=new Map<string,THREE.Mesh[]>();
  const geometryKeys=new WeakMap<THREE.BufferGeometry,string>();
  const geometryKey=(geometry:THREE.BufferGeometry)=>{
    let key=geometryKeys.get(geometry);if(key)return key;
    let hash=2166136261;
    const attributes=[geometry.index,...Object.keys(geometry.attributes).sort().map(k=>geometry.getAttribute(k))];
    for(const attribute of attributes){if(!attribute)continue;const bytes=new Uint8Array(attribute.array.buffer,attribute.array.byteOffset,attribute.array.byteLength);for(let i=0;i<bytes.length;i++)hash=Math.imul(hash^bytes[i],16777619);}
    key=`${geometry.type}:${geometry.getAttribute('position').count}:${hash>>>0}`;geometryKeys.set(geometry,key);return key;
  };
  root.updateMatrixWorld(true);
  for(const group of root.children){
    const existing = rigidAssembly || ids.has(group.uuid) || ids.has(group.userData.levelObjectId);
    if(!existing && !repeated?.has(group.userData.levelObjectId))continue;
    if(rigidAssembly && !(group instanceof THREE.Mesh))continue;
    group.traverseVisible(node=>{
      if(rigidAssembly && node.parent!==root)return;
      if(!(node instanceof THREE.Mesh)||node instanceof THREE.InstancedMesh||!node.visible||node.children.length||node.morphTargetInfluences||node.userData.animatedPart)return;
      const materials: THREE.Material[] = Array.isArray(node.material) ? node.material : [node.material];
      let cell = '';
      if (!existing) {
        if (node instanceof THREE.SkinnedMesh || node.userData.graphicsDetail ||
            node.customDepthMaterial || node.customDistanceMaterial || node.matrixWorld.determinant() <= 0) return;
        for (let parent = node.parent; parent && parent !== root; parent = parent.parent) {
          if (parent.userData.animatedPart || parent.userData.graphicsDetail) return;
        }
        // SceneQuality derives shadow eligibility from the local mesh scale.
        // InstancedMesh has unit scale, so reject copies that would change it.
        if (!node.geometry.boundingSphere) node.geometry.computeBoundingSphere();
        const radius = node.geometry.boundingSphere?.radius;
        if (radius === undefined || (radius < 100) !== (radius * Math.max(node.scale.x,node.scale.y,node.scale.z) < 100)) return;
        // Bound each batch so distant copies can still leave the camera frustum.
        const e = node.matrixWorld.elements;
        cell = [e[12],e[13],e[14]].map(v => Math.round(v / 48)).join(',');
      }
      if (materials.some(m => !m.visible || m.transparent || m.clippingPlanes?.length ||
        m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile)) return;
      const key = geometryKey(node.geometry) + JSON.stringify([
        materials.map(finishId), Array.isArray(node.material) ? node.geometry.groups : null,
        node.geometry.drawRange, node.castShadow, node.receiveShadow, node.renderOrder,
        node.layers.mask, !!node.userData.graphicsNoShadow, cell,
      ]);
      const list = buckets.get(key) ?? [];
      list.push(node);
      buckets.set(key, list);
    });
  }
  const inverse=new THREE.Matrix4().copy(root.matrixWorld).invert(),matrix=new THREE.Matrix4();let saved=0;
  for(const meshes of buckets.values()){
    if(meshes.length<2)continue;
    if(meshes.some(mesh=>mesh.matrixWorld.determinant()<0||mesh.userData.graphicsDetail))continue;
    // Exact equality guards the hash and excludes custom geometry with differing attributes.
    const first=meshes[0],reference=first.geometry;
    const names=Object.keys(reference.attributes);
    const identical=meshes.every(({geometry})=>{
      if(geometry===reference)return true;
      if(names.length!==Object.keys(geometry.attributes).length)return false;
      const index=reference.index, other=geometry.index;
      if(index!==other && (!index || !other || index.count!==other.count ||
        !index.array.every((v,i)=>v===other.array[i])))return false;
      return names.every(key=>{
        const a=reference.getAttribute(key), b=geometry.getAttribute(key);
        return b && a.itemSize===b.itemSize && a.normalized===b.normalized &&
          a.array.constructor===b.array.constructor && a.array.length===b.array.length &&
          a.array.every((v,i)=>v===b.array[i]);
      });
    });
    if(!identical)continue;
    const batch=new THREE.InstancedMesh(reference,first.material,meshes.length);batch.name='static-decoration-batch';batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;batch.renderOrder=first.renderOrder;batch.userData={...first.userData,staticBatch:true};
    meshes.forEach((mesh,i)=>{matrix.multiplyMatrices(inverse,mesh.matrixWorld);batch.setMatrixAt(i,matrix);mesh.visible=false;mesh.userData.instanceSource=true;});
    batch.layers.mask = first.layers.mask;
    batch.computeBoundingSphere();
    root.add(batch);
    saved += (meshes.length - 1) * (Array.isArray(first.material) ? reference.groups.length : 1);
  }
  root.userData.savedDecorationDraws=saved;return saved;
}
