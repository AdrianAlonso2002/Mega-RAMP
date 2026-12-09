import * as THREE from "three";
import type { LevelData, LevelObjectData } from "../levels/LevelTypes";
import { decorationHasCollision } from "../levels/DecorationCollision";
const surface = (object: LevelObjectData) =>
  object.type === "decoration"
    ? decorationHasCollision(object)
    : !["collectible", "goal", "spawn"].includes(object.type);
/** Calculated once per stage; excludes remote, non-colliding scenery. */
export class StageWeatherArea {
  readonly center = new THREE.Vector3();
  radius = 32;
  floor = -4;
  height = 24;
  configure(data?: LevelData, root?: THREE.Object3D): void {
    const bounds = new THREE.Box3(),
      part = new THREE.Box3();
    if (data) {
      bounds.expandByPoint(new THREE.Vector3().copy(data.spawn));
      const objects = new Map(
        data.objects.map((object) => [object.id, object]),
      );
      if (root) {
        root.updateWorldMatrix(true, true);
        const visit = (node: THREE.Object3D, selected = false) => {
          const object =
            typeof node.userData.objectIndex === "number"
              ? data.objects[node.userData.objectIndex]
              : objects.get(node.userData.levelObjectId);
          if (object) selected = surface(object);
          if (selected && node instanceof THREE.Mesh) {
            if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
            if (node.geometry.boundingBox)
              bounds.union(
                part
                  .copy(node.geometry.boundingBox)
                  .applyMatrix4(node.matrixWorld),
              );
          }
          for (const child of node.children) visit(child, selected);
        };
        visit(root);
      }
      for (const object of data.objects) {
        if (object.type === "goal" || (!root && surface(object)))
          bounds.expandByPoint(new THREE.Vector3().copy(object.position));
      }
    }
    if (bounds.isEmpty()) {
      this.center.set(0, 0, 0);
      this.radius = 32;
      this.floor = -4;
      this.height = 24;
      return;
    }
    bounds.getCenter(this.center);
    this.radius = Math.max(
      16,
      Math.hypot(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z) / 2 +
        6,
    );
    this.floor = bounds.min.y - 4;
    this.height = Math.max(24, bounds.max.y - bounds.min.y + 22);
  }
}
