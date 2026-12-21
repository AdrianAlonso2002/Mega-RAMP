import { createCangasModel } from "../src/levels/world-05/CangasModels";
import { it, expect } from "vitest";
import * as THREE from "three";
import { indexMeshRaycast } from "../src/rendering/MeshRaycastIndex";
import { cameraObstacle } from "../src/rendering/CameraBlockIndex";
it.each([false,true])("preserves grouped camera hits after moving a dense mesh (indexed=%s)",indexed=>{
  const box=new THREE.BoxGeometry(4,4,4,14,14,14);
  const mesh=new THREE.Mesh(indexed?box:box.toNonIndexed(),
    box.groups.map(()=>new THREE.MeshBasicMaterial({side:THREE.DoubleSide})));
  mesh.name='kyoto-path';
  mesh.scale.set(1.3,.85,.7);
  for(let i=0;i<32;i++){
    mesh.rotation.y=i*.2;
    mesh.position.x=Math.sin(i)*3;
    mesh.updateMatrixWorld(true);
    const ray=new THREE.Raycaster(new THREE.Vector3(.13,.21,6),new THREE.Vector3(0,0,-1),.25,10);
    const proxy=cameraObstacle(mesh);
    expect(proxy).not.toBe(mesh);
    const hits=ray.intersectObject(proxy,false);
    expect(hits.every(hit=>hit.object===mesh)).toBe(true);
    const describeHit=(hit:THREE.Intersection)=>[hit.distance,hit.faceIndex,hit.face?.materialIndex];
    expect(hits.map(describeHit)).toEqual(ray.intersectObject(mesh,false).map(describeHit));
  }
  mesh.material.forEach(m=>m.dispose());
  mesh.geometry.dispose();
  box.dispose();
});
import { createLondonModel } from "../src/levels/world-06/LondonModels";
import { londonMaze } from "../src/levels/world-06/LondonRoutes";
it("preserves every supermarket triangle, transformed ray hit and face while accelerating camera queries", () => {
  const model = createLondonModel({
    id: "shop",
    type: "decoration",
    position: { x: 12, y: 3, z: -5 },
    rotation: { x: 0, y: 0.3, z: 0 },
    scale: { x: 1.2, y: 0.8, z: 1.1 },
    properties: { subType: "london_maze", shop: true, maze: londonMaze(611) },
  })!;
  const mesh = model.meshes[0],
    geometry = mesh.geometry,
    positions = Array.from(geometry.attributes.position.array),
    indexed = mesh.raycast;
  const normal = THREE.Mesh.prototype.raycast,
    ray = new THREE.Raycaster(),
    direction = new THREE.Vector3(),
    origin = new THREE.Vector3();
  model.group.updateMatrixWorld(true);
  for (let i = 0; i < 80; i++) {
    origin
      .set(Math.sin(i * 2.39) * 16, 1.6, Math.cos(i * 2.39) * 16)
      .applyMatrix4(mesh.matrixWorld);
    direction
      .set(Math.sin(i * 0.73), 0.15, Math.cos(i * 0.73))
      .normalize()
      .transformDirection(mesh.matrixWorld);
    ray.set(origin, direction);
    ray.near = 0.25;
    ray.far = 9;
    const expected: THREE.Intersection[] = [],
      actual: THREE.Intersection[] = [];
    normal.call(mesh, ray, expected);
    indexed.call(mesh, ray, actual);
    const shape = (hits: THREE.Intersection[]) =>
      hits
        .map((h) => ({
          distance: h.distance,
          face: h.faceIndex,
          point: h.point.toArray(),
        }))
        .sort(
          (a, b) => a.distance - b.distance || Number(a.face) - Number(b.face),
        );
    expect(shape(actual)).toEqual(shape(expected));
    expect(actual.every((h) => h.object === mesh)).toBe(true);
  }
  expect(mesh.geometry).toBe(geometry);
  expect(Array.from(geometry.attributes.position.array)).toEqual(positions);
  expect(model.meshes).toHaveLength(1);
  const previous = mesh.raycast;
  indexMeshRaycast(mesh);
  expect(mesh.raycast).toBe(previous);
  geometry.dispose();
  expect(mesh.raycast).toBe(normal);
}, 20000);

it("preserves all fabada hits, meshes and physical triangles", () => {
  const model = createCangasModel({
    id: "dish",
    type: "decoration",
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    properties: { subType: "asturias_cangas_fabada" },
  })!;
  model.group.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(),
    normal = THREE.Mesh.prototype.raycast;
  for (let i = 0; i < 80; i++) {
    ray.set(
      new THREE.Vector3(Math.sin(i * 2.39) * 16, -3.1, Math.cos(i * 2.39) * 16),
      new THREE.Vector3(
        Math.sin(i * 0.73),
        0.15,
        Math.cos(i * 0.73),
      ).normalize(),
    );
    ray.far = 9;
    for (const mesh of model.meshes) {
      const expected: THREE.Intersection[] = [],
        actual: THREE.Intersection[] = [];
      normal.call(mesh, ray, expected);
      mesh.raycast(ray, actual);
      const hits = (list: THREE.Intersection[]) =>
        list
          .map((hit) => [hit.distance, hit.faceIndex])
          .sort(
            (a, b) =>
              Number(a[0]) - Number(b[0]) || Number(a[1]) - Number(b[1]),
          );
      expect(hits(actual)).toEqual(hits(expected));
    }
  }
  expect(model.meshes).toHaveLength(2);
  expect(
    model.meshes.reduce(
      (sum, mesh) =>
        sum +
        (mesh.geometry.index?.count ??
          mesh.geometry.attributes.position.count) /
          3,
      0,
    ),
  ).toBe(20936);
  for (const mesh of model.meshes) {
    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();
  }
}, 20000);
