import type * as THREE from "three";
import type { LevelObjectData } from "../LevelTypes";

/** Use the same parent/local transform for launch markers in gameplay and editor preview. */
export function attachNorwayPreviewAnchors(
  objects: LevelObjectData[],
  resolve: (id: string) => THREE.Object3D | undefined,
  includePickups = false,
): void {
  for (const object of objects) {
    const anchor =
      object.properties?.osloAnchor ??
      (includePickups ? object.properties?.norwayAnchor : undefined);
    if (typeof anchor !== "string") continue;
    const child = resolve(object.id),
      parent = resolve(anchor);
    if (child && parent && child !== parent) {
      parent.attach(child);
      child.userData.norwayPreviewAnchored = true;
    }
  }
}
