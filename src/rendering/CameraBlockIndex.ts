import * as THREE from 'three';

// CPU-only views over contiguous triangles. Preserve draw order, material groups
// and face indices, without uploading another geometry or changing physics.
const blocks = new WeakMap<THREE.Mesh, () => THREE.Mesh>();
const stride = 48 * 3;
const models = new Set(['cov-foliage','cov-stone','cov-wood','kyoto-path',
  'london-solid','london-glow','london-metal',
  'icecream-continuous-ramp']);

export function cameraObstacle(mesh: THREE.Mesh): THREE.Mesh {
  if (!models.has(mesh.name) || mesh.raycast !== THREE.Mesh.prototype.raycast) return mesh;
  const source = mesh.geometry;
  const position = source.attributes.position;
  const index = source.index;
  const count = index?.count ?? position.count;
  if (count < 3072 || source.morphAttributes.position || source.drawRange.start !== 0 ||
      source.drawRange.count < count || !(position instanceof THREE.BufferAttribute)) return mesh;
  const cached = blocks.get(mesh)?.();
  if (cached) return cached;

  const bounds: THREE.Box3[] = [];
  const point = new THREE.Vector3();
  for (let start=0; start<count; start+=stride) {
    const box = new THREE.Box3();
    const end = Math.min(start+stride,count);
    for (let i=start; i<end; i++) {
      box.expandByPoint(point.fromBufferAttribute(position,index ? index.getX(i) : i));
    }
    bounds.push(box.expandByScalar(1e-5));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.attributes = source.attributes;
  geometry.index = index;
  geometry.groups = source.groups;
  if (!source.boundingSphere) source.computeBoundingSphere();
  geometry.boundingSphere = source.boundingSphere;
  const proxy = new THREE.Mesh(geometry,mesh.material);
  const inverse = new THREE.Matrix4(), ray = new THREE.Ray();
  proxy.raycast = (caster,hits) => {
    ray.copy(caster.ray).applyMatrix4(inverse);
    const first = hits.length;
    for (let i=0; i<bounds.length; i++) {
      if (!ray.intersectsBox(bounds[i])) continue;
      geometry.setDrawRange(i*stride,stride);
      THREE.Mesh.prototype.raycast.call(proxy,caster,hits);
    }
    for (let i=first; i<hits.length; i++) hits[i].object = mesh;
  };
  const version = position.version, indexVersion = index?.version;
  const refresh = () => {
    if (source !== mesh.geometry || position !== source.attributes.position ||
        index !== source.index || version !== position.version || indexVersion !== index?.version) {
      blocks.delete(mesh);
      return mesh;
    }
    proxy.layers.mask = mesh.layers.mask;
    proxy.matrixWorld.copy(mesh.matrixWorld);
    proxy.material = mesh.material;
    inverse.copy(mesh.matrixWorld).invert();
    return proxy;
  };
  blocks.set(mesh,refresh);
  return refresh();
}
