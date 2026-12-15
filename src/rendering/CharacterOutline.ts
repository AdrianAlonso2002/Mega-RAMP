import * as THREE from 'three';

/**
 * The PNG artwork contains its normalized outline; do not add a second stroke.
 * Alpha-to-coverage reuses the multisampled framebuffer already requested by the
 * renderer to smooth sprite edges, so the ball stays crisp when the chase camera
 * pulls back and the character covers fewer pixels. It costs no extra draw call.
 */
export function createCharacterSpriteMaterial(map:THREE.Texture):THREE.SpriteMaterial {
  return new THREE.SpriteMaterial({map,transparent:true,depthTest:true,depthWrite:false,alphaTest:.04,alphaToCoverage:true});
}
