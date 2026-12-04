import * as THREE from 'three';
import {MEDAL_COLORS, type BallFinish} from './Medals';

/** Colour lives on the source material, so quality variants and preview stay consistent. */
export function applyBallFinish(material:THREE.MeshPhongMaterial, finish:BallFinish):void {
  material.color.set(finish==='clear'?0xffffff:MEDAL_COLORS[finish]);
  if(finish!=='clear')material.color.offsetHSL(0,.18,-.045);
  material.opacity=finish==='clear'?.55:.63;
  material.shininess=finish==='platinum'?125:finish==='gold'?115:95;
  material.specular.set(finish==='clear'?0xffffff:MEDAL_COLORS[finish]);
  material.emissive.set(finish==='clear'?0x000000:MEDAL_COLORS[finish]);
  material.emissiveIntensity=finish==='clear'?0:finish==='platinum'?.1:.045;
  material.userData.ballFinish=finish;
}
