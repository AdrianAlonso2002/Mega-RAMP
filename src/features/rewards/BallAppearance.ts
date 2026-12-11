import * as THREE from 'three';
import type {BallFinish} from './Medals';

/** Fixed palette shared by the ball and its speed wake. */
export const BALL_FINISH_APPEARANCE:Record<BallFinish,{
  tint:string;
  opacity:number;
  shininess:number;
  specular:string;
  emissive:string;
  emissiveIntensity:number;
  trailAccent:string;
  trailSheen:number;
  trailOpacity:number;
  stripeEffect:'plain'|'metallic'|'platinum';
  surfacePattern:'none'|'bronze'|'silver'|'gold'|'circles'|'hearts'|'asterisks'|'stars';
}>={
  clear:{tint:'#ffffff',opacity:.55,shininess:95,specular:'#ffffff',emissive:'#000000',emissiveIntensity:0,trailAccent:'#ffffff',trailSheen:0,trailOpacity:.2,stripeEffect:'plain',surfacePattern:'none'},
  bronze:{tint:'#b87333',opacity:.50,shininess:120,specular:'#f4d0a6',emissive:'#805329',emissiveIntensity:.018,trailAccent:'#b87333',trailSheen:0,trailOpacity:.2,stripeEffect:'metallic',surfacePattern:'bronze'},
  green:{tint:'#71dda0',opacity:.35,shininess:108,specular:'#ffffff',emissive:'#000000',emissiveIntensity:0,trailAccent:'#71dda0',trailSheen:0,trailOpacity:.2,stripeEffect:'plain',surfacePattern:'circles'},
  silver:{tint:'#a4b3c0',opacity:.50,shininess:150,specular:'#edf8ff',emissive:'#647988',emissiveIntensity:.028,trailAccent:'#a4b3c0',trailSheen:0,trailOpacity:.2,stripeEffect:'metallic',surfacePattern:'silver'},
  lilac:{tint:'#bd8be9',opacity:.35,shininess:112,specular:'#ffffff',emissive:'#000000',emissiveIntensity:0,trailAccent:'#bd8be9',trailSheen:0,trailOpacity:.2,stripeEffect:'plain',surfacePattern:'hearts'},
  gold:{tint:'#e2a817',opacity:.50,shininess:180,specular:'#fff0b6',emissive:'#98701e',emissiveIntensity:.045,trailAccent:'#e2a817',trailSheen:0,trailOpacity:.2,stripeEffect:'metallic',surfacePattern:'gold'},
  red:{tint:'#f45e6d',opacity:.35,shininess:112,specular:'#ffffff',emissive:'#000000',emissiveIntensity:0,trailAccent:'#f45e6d',trailSheen:0,trailOpacity:.2,stripeEffect:'plain',surfacePattern:'asterisks'},
  platinum:{tint:'#55b7e8',opacity:.50,shininess:220,specular:'#e8faff',emissive:'#348fc4',emissiveIntensity:.075,trailAccent:'#55b7e8',trailSheen:.42,trailOpacity:.3,stripeEffect:'platinum',surfacePattern:'stars'},
};

/** Finish tint is baked into the cached shell texture; opacity stays out of the material. */
export function applyBallFinish(material:THREE.MeshPhongMaterial, finish:BallFinish):void {
  const appearance=BALL_FINISH_APPEARANCE[finish];
  material.color.set(0xffffff);
  material.opacity=finish==='clear'?.55:1;
  material.shininess=appearance.shininess;
  material.specular.set(appearance.specular);
  material.emissive.set(appearance.emissive);
  material.emissiveIntensity=appearance.emissiveIntensity;
  material.userData.ballFinish=finish;
}
