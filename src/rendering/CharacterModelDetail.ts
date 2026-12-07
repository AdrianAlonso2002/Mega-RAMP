import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries, mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

const collisionGeometries = new WeakMap<THREE.Mesh, THREE.BufferGeometry>();

/** Small, bounded silhouette budgets. Geometry is created only when a model loads. */
export function characterSphere(quality: string, radius = 1, width = 8, height = 6,
  phiStart = 0, phiLength = Math.PI * 2, thetaStart = 0, thetaLength = Math.PI): THREE.SphereGeometry {
  const tiny = radius < .1, low = quality === 'low';
  return new THREE.SphereGeometry(radius, Math.max(width, tiny ? 10 : low ? 14 : 20),
    Math.max(height, tiny ? 8 : low ? 10 : 14), phiStart, phiLength, thetaStart, thetaLength);
}

export function characterCylinder(quality: string, top = 1, bottom = 1, height = 1,
  radial = 8, vertical = 1, open = false, start = 0, length = Math.PI * 2): THREE.CylinderGeometry {
  return new THREE.CylinderGeometry(top, bottom, height, Math.max(radial, quality === 'low' ? 10 : 16), vertical, open, start, length);
}

export function characterEllipsoid(quality:string, rx:number, ry:number, rz:number): THREE.BufferGeometry {
  const radius = Math.max(rx,ry,rz);
  return characterSphere(quality,radius).scale(rx/radius,ry/radius,rz/radius);
}

export function characterCone(quality: string, radius = 1, height = 1, radial = 8,
  vertical = 1, open = false, start = 0, length = Math.PI * 2): THREE.ConeGeometry {
  return new THREE.ConeGeometry(radius, height, Math.max(radial, quality === 'low' ? 10 : 16), vertical, open, start, length);
}

export function characterBox(_quality: string, width = 1, height = 1, depth = 1): THREE.BufferGeometry {
  // Keep tiny badges, straps and flat details crisp; bevel bodies and larger limbs.
  const shortest = Math.min(width, height, depth);
  if(shortest < .09) return new THREE.BoxGeometry(width, height, depth);
  return indexCharacterGeometry(new RoundedBoxGeometry(width, height, depth, 1, shortest * .12));
}

/** Weld identical position/normal/UV/color tuples; retain hard seams and colours. */
export function indexCharacterGeometry(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const indexed = mergeVertices(geometry, 1e-5);
  geometry.dispose();
  return indexed;
}

/** A single draw call for small readable eyes, nose and smile, without textures. */
export function characterFace(parent: THREE.Group, x: number, y: number, z: number, scale = 1): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  for(const [px,py,pz,rx,ry,rz,color] of [
    [-.065,.025,0,.025,.032,.014,0x262421], [.065,.025,0,.025,.032,.014,0x262421],
    [-.071,.035,.01,.007,.008,.004,0xfff8ec], [.059,.035,.01,.007,.008,.004,0xfff8ec],
    [0,-.025,.008,.021,.027,.02,0xd29878], [0,-.075,0,.039,.009,.009,0x954e43],
  ]) {
    const geometry = new THREE.SphereGeometry(1,8,6).scale(rx*scale,ry*scale,rz*scale).translate(px*scale,py*scale,pz*scale);
    const tint = new THREE.Color(color), values = new Float32Array(geometry.attributes.position.count*3);
    for(let i=0;i<values.length;i+=3)tint.toArray(values,i);
    geometry.setAttribute('color',new THREE.BufferAttribute(values,3));parts.push(geometry);
  }
  const geometry = mergeGeometries(parts)!;parts.forEach(p=>p.dispose());
  const mesh = new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.65}));
  mesh.name='character-face';mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}

/** Only for rigid figures: keep the character group pivots, batch by material inside each. */
export function batchRigidCharacter(group: THREE.Group): THREE.Mesh[] {
  const removed = new Set<THREE.BufferGeometry>();
  const visit = (parent: THREE.Object3D) => {
    const bins = new Map<THREE.Material, THREE.Mesh[]>();
    for(const child of [...parent.children]) {
      if(child instanceof THREE.Group) visit(child);
      if(child instanceof THREE.Mesh && !Array.isArray(child.material)) {
        const bin = bins.get(child.material) ?? [];bin.push(child);bins.set(child.material,bin);
      }
    }
    for(const [material, meshes] of bins) {
      if(meshes.length<2)continue;
      const parts = meshes.map(mesh=>{mesh.updateMatrix();return mesh.geometry.clone().applyMatrix4(mesh.matrix);});
      const geometry = mergeGeometries(parts);parts.forEach(p=>p.dispose());
      if(!geometry)throw new Error('Rigid character attributes must match');
      const merged = new THREE.Mesh(indexCharacterGeometry(geometry),material);merged.name='character-parts';
      for(const mesh of meshes){parent.remove(mesh);removed.add(mesh.geometry);}
      parent.add(merged);
    }
  };
  visit(group);
  const meshes: THREE.Mesh[] = [], live = new Set<THREE.BufferGeometry>();
  group.traverse(o=>{if(o instanceof THREE.Mesh){meshes.push(o);live.add(o.geometry);}});
  removed.forEach(g=>{if(!live.has(g))g.dispose();});
  return meshes;
}

export function modelCollisionGeometry(mesh: THREE.Mesh): THREE.BufferGeometry {
  return collisionGeometries.get(mesh) ?? mesh.geometry;
}

/** Retain the original low-poly colliders independently of the visible silhouette.
 * Both factories have identical hierarchies. Animation pivots and scales stay intact.
 */
export function preserveModelCollisions(group: THREE.Group, original: THREE.Group): void {
  const visible: THREE.Mesh[] = [], physical: THREE.Mesh[] = [];
  group.traverse(o => {if (o instanceof THREE.Mesh) visible.push(o);});
  original.traverse(o => {if (o instanceof THREE.Mesh) physical.push(o);});
  if (visible.length !== physical.length) throw new Error('Character model collision hierarchy mismatch');
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
  for (let i = 0; i < visible.length; i++) {
    const geometry = physical[i].geometry;
    collisionGeometries.set(visible[i], geometry);
    if (!geometries.has(geometry)) {
      geometries.add(geometry);
      visible[i].geometry.addEventListener('dispose', () => geometry.dispose());
    }
    const sourceMaterial = physical[i].material;
    for (const material of Array.isArray(sourceMaterial) ? sourceMaterial : [sourceMaterial]) materials.add(material);
  }
  materials.forEach(m => m.dispose());
}
