import * as THREE from 'three';

/**
 * The PNG artwork contains its normalized outline; do not add a second stroke.
 * Its antialiased edge is blended directly: a cutout or alpha-to-coverage mask
 * makes the thin black contour crawl and shimmer as the sprite shrinks. The
 * mipmapped texture already smooths minification without another draw call.
 */
export function createCharacterSpriteMaterial(map:THREE.Texture):THREE.SpriteMaterial {
  return new THREE.SpriteMaterial({map,transparent:true,depthTest:true,depthWrite:false});
}
