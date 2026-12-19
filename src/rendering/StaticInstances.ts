import * as THREE from 'three';
<<<<<<< Updated upstream

/** Strict opt-in: fixed scenery only. Original meshes remain available to collision rays. */
export function instanceStaticDecorations(root:THREE.Group, ids:ReadonlySet<string>,rigidAssembly=false):number {
=======
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Medium-quality overview captures above 200 calls. Keys are W * 1000 + L * 100 + E.
export const denseStages: ReadonlySet<number> = new Set([
  1107, 2208, 2209, 2210, 2309, 2401, 2403, 2406,
  3107, 3207, 3210, 3304, 4102, 4109, 4201, 4210,
  4302, 4307, 4401, 4402, 4408, 4409, 6304,
]);

function appearance(material: THREE.Material): string {
  // Only standard opaque scenery can share independently allocated materials.
  if (!['MeshStandardMaterial','MeshPhongMaterial','MeshLambertMaterial','MeshBasicMaterial'].includes(material.type))
    return material.uuid;
  const record = material as unknown as Record<string, unknown>;
  const keys = Object.keys(record).filter(k => !['uuid','version','_listeners'].includes(k)).sort();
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
function materialIds() {
  const materials = new Map<THREE.Material, number>();
  const signatures = new Map<string, number>();
  return (material: THREE.Material) => {
    const cached = materials.get(material);
    if (cached !== undefined) return cached;
    const key = appearance(material);
    const id = signatures.get(key) ?? signatures.size;
    signatures.set(key, id);
    materials.set(material, id);
    return id;
  };
}

/** Combine different shapes sharing a finish. Only explicitly rigid leaves are
 * eligible. Keep the original objects for physics, camera rays and disposal. */
export function mergeRigidSurfaces(root: THREE.Group, ids: ReadonlySet<string>, pivot = false): number {
  const bins = new Map<string, THREE.Mesh[]>();
  const finishId = materialIds();
  root.updateWorldMatrix(true, true);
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
      transform.multiplyMatrices(inverse, mesh.matrixWorld);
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
    const parts = bin.map(mesh => mesh.geometry.clone().applyMatrix4(
      transform.multiplyMatrices(inverse, mesh.matrixWorld)));
    const geometry = mergeGeometries(parts, false);
    for (const part of parts) part.dispose();
    if (!geometry) continue;
    const first = bin[0];
    const batch = new THREE.Mesh(geometry, first.material);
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

/** Strict opt-in: fixed scenery only. Original meshes remain available to collision rays. */
export function instanceStaticDecorations(root:THREE.Group, ids:ReadonlySet<string>,rigidAssembly=false):number {
  const finishId = materialIds();
>>>>>>> Stashed changes
  const buckets=new Map<string,THREE.Mesh[]>();
  const geometryKeys=new WeakMap<THREE.BufferGeometry,string>();
  const geometryKey=(geometry:THREE.BufferGeometry)=>{
    let key=geometryKeys.get(geometry);if(key)return key;
    let hash=2166136261;
    const attributes=[geometry.index,...Object.keys(geometry.attributes).sort().map(k=>geometry.getAttribute(k))];
    for(const attribute of attributes){if(!attribute)continue;const bytes=new Uint8Array(attribute.array.buffer,attribute.array.byteOffset,attribute.array.byteLength);for(const byte of bytes)hash=Math.imul(hash^byte,16777619);}
    key=`${geometry.type}:${geometry.getAttribute('position').count}:${hash>>>0}`;geometryKeys.set(geometry,key);return key;
  };
  root.updateMatrixWorld(true);
  for(const group of root.children){
    if(!rigidAssembly&&!ids.has(group.uuid)&&!ids.has(group.userData.levelObjectId))continue;
    if(rigidAssembly && !(group instanceof THREE.Mesh))continue;
    group.traverseVisible(node=>{
      if(rigidAssembly && node.parent!==root)return;
<<<<<<< Updated upstream
      if(!(node instanceof THREE.Mesh)||node instanceof THREE.InstancedMesh||!node.visible||node.children.length||node.morphTargetInfluences)return;
      const material=node.material;
      if(Array.isArray(material)){
        if(material.some(m=>m.transparent||m.clippingPlanes?.length||m.onBeforeCompile!==THREE.Material.prototype.onBeforeCompile))return;
        const key=geometryKey(node.geometry)+JSON.stringify([material.map(m=>m.uuid),node.geometry.groups,node.castShadow,node.receiveShadow,node.renderOrder]);
        const list=buckets.get(key)??[];list.push(node);buckets.set(key,list);
        return;
      }
      if(material.transparent||material.onBeforeCompile!==THREE.Material.prototype.onBeforeCompile)return;
      if(material.clippingPlanes?.length) return;
      const source=material as unknown as Record<string,unknown>;
      const signature=['type','color','specular','emissive','emissiveIntensity','shininess','roughness','metalness','side','flatShading','vertexColors','wireframe','opacity','alphaTest','depthTest','depthWrite','blending','polygonOffset','polygonOffsetFactor','polygonOffsetUnits','fog','toneMapped','map','alphaMap','normalMap','bumpMap','roughnessMap','metalnessMap','aoMap','emissiveMap','normalScale','bumpScale','aoMapIntensity','userData'].map(key=>{const value=source[key];return value instanceof THREE.Texture?value.uuid:value instanceof THREE.Color?value.getHex():value instanceof THREE.Vector2?value.toArray():value;});
      const key=geometryKey(node.geometry)+JSON.stringify(signature)+`:${node.castShadow}:${node.receiveShadow}:${node.renderOrder}`;
      const list=buckets.get(key)??[];list.push(node);buckets.set(key,list);
=======
      if(!(node instanceof THREE.Mesh)||node instanceof THREE.InstancedMesh||!node.visible||node.children.length||node.morphTargetInfluences||node.userData.animatedPart)return;
      const materials: THREE.Material[] = Array.isArray(node.material) ? node.material : [node.material];
      if (materials.some(m => !m.visible || m.transparent || m.clippingPlanes?.length ||
        m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile)) return;
      const key = geometryKey(node.geometry) + JSON.stringify([
        materials.map(finishId), Array.isArray(node.material) ? node.geometry.groups : null,
        node.geometry.drawRange, node.castShadow, node.receiveShadow, node.renderOrder,
        node.layers.mask, !!node.userData.graphicsNoShadow,
      ]);
      const list = buckets.get(key) ?? [];
      list.push(node);
      buckets.set(key, list);
>>>>>>> Stashed changes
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
<<<<<<< Updated upstream
    batch.computeBoundingSphere();root.add(batch);saved+=meshes.length-1;
=======
    batch.layers.mask = first.layers.mask;
    batch.computeBoundingSphere();
    root.add(batch);
    saved += (meshes.length - 1) * (Array.isArray(first.material) ? reference.groups.length : 1);
>>>>>>> Stashed changes
  }
  root.userData.savedDecorationDraws=saved;return saved;
}
