import * as THREE from 'three';

/** Distance to the scaled paddle, in world units (including the rounded tip). */
export function flipperDistance(p:THREE.Vector3,scale:THREE.Vector3,length:number,side:number):number {
 return Math.hypot(
  Math.max(0,Math.abs(p.x+side*length/2)-length/2-.3)*Math.abs(scale.x),
  Math.max(0,Math.abs(p.y-.1)-.325)*Math.abs(scale.y),
  Math.max(0,Math.abs(p.z)-.55)*Math.abs(scale.z),
 );
}

/** Moving-surface collision: preserve lateral momentum, transfer closing speed.
 * Output/scratch vectors belong to the caller; no allocations in the update loop.
 */
export function flipperImpact(p:THREE.Vector3,scale:THREE.Vector3,rotation:THREE.Quaternion,
 angularSpeed:number,length:number,side:number,ballVelocity:{x:number;y:number;z:number},
 output:THREE.Vector3,normal:THREE.Vector3):boolean {
 const x=THREE.MathUtils.clamp(p.x,side<0?0:-length,side<0?length:0)*scale.x;
 const z=THREE.MathUtils.clamp(p.z,-.55,.55)*scale.z;
 output.set(angularSpeed*z,0,-angularSpeed*x).applyQuaternion(rotation);
 const speed=output.length();if(speed<.01)return false;
 normal.copy(output).multiplyScalar(1/speed);
 const closing=speed-(ballVelocity.x*normal.x+ballVelocity.y*normal.y+ballVelocity.z*normal.z);
 if(closing<=0)return false;
 // A small outward component separates the sphere from the table naturally.
 output.set(0,1,0).applyQuaternion(rotation).multiplyScalar(.16*closing);
 output.addScaledVector(normal,1.45*closing).add(ballVelocity);
 return true;
}
