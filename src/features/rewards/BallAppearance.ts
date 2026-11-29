import * as THREE from 'three';
import {MEDAL_COLORS, type BallFinish} from './Medals';

/** Colour lives on the source material, so quality variants and preview stay consistent. */
export function applyBallFinish(material:THREE.MeshPhongMaterial, finish:BallFinish):void {
  material.color.set(finish==='clear'?0xffffff:MEDAL_COLORS[finish]);
  material.opacity=finish==='clear'?.55:.47;
  material.shininess=finish==='platinum'?125:finish==='gold'?115:95;
  material.specular.set(finish==='clear'?0xffffff:MEDAL_COLORS[finish]);
  material.emissive.set(finish==='platinum'?0x07221f:0x000000);
  material.emissiveIntensity=finish==='platinum'?.32:0;
  material.userData.ballFinish=finish;
}
