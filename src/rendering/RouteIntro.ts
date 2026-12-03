import * as THREE from 'three';
import type {LevelData,Vector3Data} from '../levels/LevelTypes';

/** A finish-to-start flyover, prepared once from the editor's actual route. */
export class RouteIntroPlan {
  readonly duration=12;
  readonly center=new THREE.Vector3();
  private readonly route:THREE.CatmullRomCurve3;
  private readonly end:THREE.Vector3;
  private readonly endLook:THREE.Vector3;
  private readonly arrival:THREE.Vector3;
  private readonly arrivalLook:THREE.Vector3;
  private readonly arrivalRotation=new THREE.Quaternion();
  private readonly finalRotation=new THREE.Quaternion();
  private readonly rotation=new THREE.Quaternion();
  constructor(data:LevelData,spawn:THREE.Vector3,goal:THREE.Vector3,final:THREE.Vector3,finalLook:THREE.Vector3){
    const object=data.objects.find(o=>o.properties?.subType==='osaka_path'&&(o.properties.points as unknown[])?.length>2);
    const matrix=new THREE.Matrix4();
    if(object)matrix.compose(new THREE.Vector3().copy(object.position),new THREE.Quaternion().setFromEuler(new THREE.Euler(object.rotation.x,object.rotation.y,object.rotation.z)),new THREE.Vector3().copy(object.scale));
    const points=object?(object.properties!.points as Vector3Data[]).map(p=>new THREE.Vector3().copy(p).applyMatrix4(matrix)):[spawn.clone(),goal.clone()];
    const nearest=(target:THREE.Vector3)=>points.reduce((best,p,i)=>p.distanceToSquared(target)<points[best].distanceToSquared(target)?i:best,0);
    const start=nearest(goal),finish=nearest(spawn),direction=start>finish?-1:1,flight:THREE.Vector3[]=[];
    for(let i=start;direction<0?i>=finish:i<=finish;i+=direction){
      const p=points[i].clone();p.y+=8.5;
      if(!flight.length||p.distanceToSquared(flight.at(-1)!)>=9||i===finish)flight.push(p);
    }
    if(flight.length<2)flight.push(spawn.clone().add(new THREE.Vector3(0,8.5,0)));
    this.route=new THREE.CatmullRomCurve3(flight,false,'centripetal');this.route.arcLengthDivisions=Math.max(200,flight.length*8);this.route.updateArcLengths();
    this.end=final.clone();this.endLook=finalLook.clone();this.arrival=flight.at(-1)!.clone();
    this.arrivalLook=this.route.getTangentAt(1).multiplyScalar(12).add(this.arrival);this.arrivalLook.y-=8.5;
    const matrixLook=new THREE.Matrix4(),up=new THREE.Vector3(0,1,0);
    this.arrivalRotation.setFromRotationMatrix(matrixLook.lookAt(this.arrival,this.arrivalLook,up));
    this.finalRotation.setFromRotationMatrix(matrixLook.lookAt(this.end,this.endLook,up));
    this.center.lerpVectors(spawn,goal,.5);
  }
  sample(progress:number,position:THREE.Vector3,look:THREE.Vector3):void{
    const t=THREE.MathUtils.clamp(progress,0,1);
    if(t<.86){
      const u=THREE.MathUtils.smootherstep(t/.86,0,1);
      this.route.getPointAt(u,position);
      if(u>=1-1e-8)look.copy(this.arrivalLook);
      else {this.route.getPointAt(Math.min(1,u+.001),look).sub(position).normalize().multiplyScalar(12).add(position);look.y-=8.5;}
    }else{
      const u=THREE.MathUtils.smootherstep((t-.86)/.14,0,1);
      position.lerpVectors(this.arrival,this.end,u);
      this.rotation.slerpQuaternions(this.arrivalRotation,this.finalRotation,u);
      look.set(0,0,-1).applyQuaternion(this.rotation).multiplyScalar(THREE.MathUtils.lerp(this.arrival.distanceTo(this.arrivalLook),this.end.distanceTo(this.endLook),u)).add(position);
    }
  }
  obstructionTarget(progress:number,out:THREE.Vector3):void{
    if(progress<.86){this.route.getPointAt(THREE.MathUtils.smootherstep(progress/.86,0,1),out);out.y-=8.5;}
    else out.copy(this.endLook);
  }
}
