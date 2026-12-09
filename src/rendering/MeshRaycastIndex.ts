import * as THREE from "three";

interface Node {
  box: THREE.Box3;
  left?: Node;
  right?: Node;
  mesh?: THREE.Mesh;
  faces?: number[];
}
/** CPU-only index of the exact rendered triangles. It never changes GPU geometry or physics. */
export function indexMeshRaycast(mesh: THREE.Mesh): void {
  const source = mesh.geometry,
    position = source.getAttribute("position"),
    index = source.index;
  const count = (index?.count ?? position.count) / 3;
  if (count < 512 || source.groups.length || mesh.userData.indexedRaycast)
    return;
  const vertices = (face: number) =>
    [0, 1, 2].map((c) => (index ? index.getX(face * 3 + c) : face * 3 + c));
  const centers = new Float32Array(count * 3),
    boxes: THREE.Box3[] = [];
  const point = new THREE.Vector3();
  for (let f = 0; f < count; f++) {
    const box = new THREE.Box3();
    for (const v of vertices(f))
      box.expandByPoint(point.fromBufferAttribute(position, v));
    box.getCenter(point).toArray(centers, f * 3);
    boxes.push(box);
  }
  const leaves: THREE.BufferGeometry[] = [];
  const build = (faces: number[]): Node => {
    const box = new THREE.Box3();
    for (const f of faces) box.union(boxes[f]);
    if (faces.length <= 128) {
      const geometry = new THREE.BufferGeometry();
      geometry.attributes = source.attributes;
      geometry.setIndex(faces.flatMap(vertices));
      geometry.boundingBox = box;
      geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      leaves.push(geometry);
      return { box, faces, mesh: new THREE.Mesh(geometry, mesh.material) };
    }
    box.getSize(point);
    const axis =
      point.x >= point.y && point.x >= point.z ? 0 : point.y >= point.z ? 1 : 2;
    faces.sort((a, b) => centers[a * 3 + axis] - centers[b * 3 + axis]);
    const mid = faces.length >> 1;
    return {
      box,
      left: build(faces.slice(0, mid)),
      right: build(faces.slice(mid)),
    };
  };
  const root = build(Array.from({ length: count }, (_, i) => i)),
    inverse = new THREE.Matrix4(),
    localRay = new THREE.Ray(),
    hitPoint = new THREE.Vector3();
  const original = mesh.raycast,
    stack: Node[] = [];
  mesh.raycast = function (raycaster, hits) {
    if (this.geometry !== source) {
      original.call(this, raycaster, hits);
      return;
    }
    inverse.copy(this.matrixWorld).invert();
    localRay.copy(raycaster.ray).applyMatrix4(inverse);
    stack.push(root);
    while (stack.length) {
      const node = stack.pop()!;
      if (!localRay.intersectBox(node.box, hitPoint)) continue;
      if (node.mesh) {
        node.mesh.matrixWorld.copy(this.matrixWorld);
        node.mesh.material = this.material;
        const start = hits.length;
        node.mesh.raycast(raycaster, hits);
        for (let i = start; i < hits.length; i++) {
          hits[i].object = this;
          const face = hits[i].faceIndex;
          if (face != null) hits[i].faceIndex = node.faces![face];
        }
      } else {
        stack.push(node.left!, node.right!);
      }
    }
  };
  mesh.userData.indexedRaycast = true;
  source.addEventListener("dispose", () => {
    for (const leaf of leaves) leaf.dispose();
    mesh.raycast = original;
  });
}
