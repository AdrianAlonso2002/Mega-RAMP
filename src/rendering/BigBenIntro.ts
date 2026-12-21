import * as THREE from 'three';
import type {LevelObjectData} from '../levels/LevelTypes';

/** Precomputed clock-tower shot; sampling reuses vectors and does not search the scene. */
export class BigBenIntroPlan {
  readonly duration=11.5;
  readonly center=new THREE.Vector3();
  private readonly matrix=new THREE.Matrix4();
  private readonly end:THREE.Vector3;
  private readonly endLook:THREE.Vector3;
  private readonly entry=new THREE.CubicBezierCurve3();
  private readonly descent:THREE.CatmullRomCurve3;
  private readonly settle=new THREE.CubicBezierCurve3();
  private readonly descentLookStart=new THREE.Vector3();
  private readonly localLook=new THREE.Vector3();
  private readonly fromAim=new THREE.Spherical();
  private readonly shaftAim=new THREE.Spherical();
  private readonly finalAim=new THREE.Spherical();
  constructor(tower:LevelObjectData,private readonly clockY:number,finalPosition:THREE.Vector3,finalLook:THREE.Vector3){
    this.matrix.compose(new THREE.Vector3().copy(tower.position),new THREE.Quaternion().setFromEuler(new THREE.Euler(tower.rotation.x,tower.rotation.y,tower.rotation.z,'YXZ')),new THREE.Vector3().copy(tower.scale));
    const inverse=this.matrix.clone().invert();this.end=finalPosition.clone().applyMatrix4(inverse);this.endLook=finalLook.clone().applyMatrix4(inverse);
    this.center.set(0,clockY-25,0).applyMatrix4(this.matrix);
    this.entry.v0.set(0,clockY+8,34);this.entry.v1.set(0,clockY,28);this.entry.v2.set(0,clockY,20);this.entry.v3.set(0,clockY,7);
    this.descent=new THREE.CatmullRomCurve3([this.entry.v3.clone(),new THREE.Vector3(5,clockY-16,0),new THREE.Vector3(0,clockY-34,-5),new THREE.Vector3(-5,clockY-53,0),new THREE.Vector3(0,20,0)],false,'centripetal');
    this.descentLookStart.set(0,clockY-16,0);
    this.settle.v0.copy(this.descent.points.at(-1)!);this.settle.v1.set(0,18,0);this.settle.v2.copy(this.end).add(new THREE.Vector3(0,1,0));this.settle.v3.copy(this.end);
    this.fromAim.setFromVector3(this.descentLookStart.clone().sub(this.entry.v3));
    this.shaftAim.setFromVector3(this.endLook.clone().sub(this.settle.v0));
    this.finalAim.setFromVector3(this.endLook.clone().sub(this.end));
  }
  // Interpolate the viewing direction: crossing above a fixed target used to
  // whip the yaw around near the foot of the shaft.
  private aim(position:THREE.Vector3,look:THREE.Vector3,a:THREE.Spherical,b:THREE.Spherical,t:number){
    const delta=b.theta-a.theta;
    look.setFromSphericalCoords(THREE.MathUtils.lerp(a.radius,b.radius,t),
      THREE.MathUtils.lerp(a.phi,b.phi,t),a.theta+t*Math.atan2(Math.sin(delta),Math.cos(delta))).add(position);
  }
  sample(progress:number,position:THREE.Vector3,lookAt:THREE.Vector3):void {
    const seconds=THREE.MathUtils.clamp(progress,0,1)*this.duration;
    if(seconds<=4.5){
      const t=THREE.MathUtils.smootherstep(seconds/4.5,0,1),angle=(t-1)*Math.PI*2*1.25,radius=THREE.MathUtils.lerp(55,34,t);
      position.set(Math.sin(angle)*radius,THREE.MathUtils.lerp(this.clockY+35,this.clockY+8,t),Math.cos(angle)*radius);
      lookAt.set(0,THREE.MathUtils.lerp(this.clockY-25,this.clockY,t),THREE.MathUtils.lerp(0,14.66,t));
    }else if(seconds<=6.1){
      const t=THREE.MathUtils.smootherstep((seconds-4.5)/1.6,0,1);this.entry.getPoint(t,position);
      this.localLook.set(0,this.clockY,14.66);lookAt.lerpVectors(this.localLook,this.descentLookStart,t);
    }else if(seconds<=10.1){
      const t=THREE.MathUtils.smootherstep((seconds-6.1)/4,0,1);this.descent.getPoint(t,position);
      this.aim(position,lookAt,this.fromAim,this.shaftAim,t);
    }else{
      const t=THREE.MathUtils.smootherstep((seconds-10.1)/1.4,0,1);this.settle.getPoint(t,position);
      this.aim(position,lookAt,this.shaftAim,this.finalAim,t);
    }
    position.applyMatrix4(this.matrix);lookAt.applyMatrix4(this.matrix);
  }
  clockOpening(progress:number):number {
    const seconds=THREE.MathUtils.clamp(progress,0,1)*this.duration;
    if(seconds<4.5)return 0;
    if(seconds<=6.1)return THREE.MathUtils.smootherstep((seconds-4.5)/1.6,.12,.58);
    return 1-THREE.MathUtils.smootherstep((seconds-6.1)/.7,0,1);
  }
  obstructionTarget(_progress:number,out:THREE.Vector3):void {out.copy(this.endLook).applyMatrix4(this.matrix);}
}
