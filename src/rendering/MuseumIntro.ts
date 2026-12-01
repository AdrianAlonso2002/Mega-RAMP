import * as THREE from 'three';
import type {LevelData} from '../levels/LevelTypes';

/** Authored interior shots: no exterior orbit, per-frame search or route allocation. */
export class MuseumIntroPlan {
  readonly center=new THREE.Vector3();
  readonly duration:number;
  private readonly start=new THREE.Vector3();
  private readonly controlA=new THREE.Vector3();
  private readonly controlB=new THREE.Vector3();
  private readonly end:THREE.Vector3;
  private readonly endLook:THREE.Vector3;
  private readonly direction=new THREE.Vector3();
  private readonly straight:boolean;
  constructor(data:LevelData,spawn:THREE.Vector3,goal:THREE.Vector3,finalPosition:THREE.Vector3,finalLook:THREE.Vector3){
    this.straight=data.stage===10;this.duration=this.straight?9:5.2;
    this.end=finalPosition.clone();this.endLook=finalLook.clone();
    if(this.straight){
      this.start.copy(finalPosition);this.start.z=Math.min(goal.z+2,finalPosition.z);
      this.direction.subVectors(finalLook,finalPosition);
      this.center.lerpVectors(goal,spawn,.5);
    }else{
      const room=data.objects.find(o=>o.properties?.subType==='museum_diamond');
      this.center.copy(room?.position??spawn);
      this.start.copy(this.center).add(new THREE.Vector3(-12,8,-15));
      this.controlA.copy(this.center).add(new THREE.Vector3(-22,7,4));
      this.controlB.copy(finalPosition);this.controlB.x=this.center.x;this.controlB.z-=4;
    }
  }
  sample(progress:number,position:THREE.Vector3,lookAt:THREE.Vector3):void {
    const t=THREE.MathUtils.smootherstep(progress,0,1);
    if(this.straight){
      position.lerpVectors(this.start,this.end,t);lookAt.copy(position).add(this.direction);
    }else{
      const r=1-t;
      position.copy(this.start).multiplyScalar(r*r*r).addScaledVector(this.controlA,3*r*r*t)
        .addScaledVector(this.controlB,3*r*t*t).addScaledVector(this.end,t*t*t);
      lookAt.lerpVectors(this.center,this.endLook,t);
    }
  }
  obstructionTarget(_progress:number,out:THREE.Vector3):void {out.copy(this.endLook);}
}
