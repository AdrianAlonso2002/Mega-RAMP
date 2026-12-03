import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { PhysicsWorld } from '../../physics/PhysicsWorld';
import type { LevelObjectData } from '../LevelTypes';

/** Shared dimensions keep the wood and its physical surface identical. */
export function naraRotorSolids(obj:LevelObjectData):{x:number;length:number;height:number;width:number}[]{
  const length=Number(obj.properties?.length??8),width=Number(obj.properties?.width??.45);
  return [{x:0,length,height:.35,width},...[-1,1].map(side=>({x:side*(length/2-.2),length:.3,height:.42,width:width+.07}))];
}

/** Three small solids, including the end caps. Nonuniform scales can shear a rotating arm. */
export class NaraRotorCollider {
  readonly body:RAPIER.RigidBody;
  private readonly position=new THREE.Vector3();
  private readonly rotation=new THREE.Quaternion();
  private readonly scale=new THREE.Vector3();
  private readonly inverse=new THREE.Matrix4();
  private readonly residual=new THREE.Matrix4();
  private readonly corner=new THREE.Vector3();
  private readonly solids:{collider:RAPIER.Collider;local:Float32Array;scaled:Float32Array}[]=[];
  private readonly deforms:boolean;
  constructor(private readonly physics:PhysicsWorld,private readonly arm:THREE.Object3D,obj:LevelObjectData){
    arm.updateWorldMatrix(true,false);
    arm.parent!.getWorldScale(this.scale);
    this.deforms=Math.abs(this.scale.x-this.scale.z)>1e-6;
    this.readPose();
    const first=physics.createKinematicBox(this.position,this.rotation,{x:.1,y:.1,z:.1},.5,.05)!;
    this.body=first.body;
    naraRotorSolids(obj).forEach((box,index)=>{
      const local=new Float32Array(24);let offset=0;
      for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
        local[offset++]=box.x+x*box.length/2;local[offset++]=y*box.height/2;local[offset++]=z*box.width/2;
      }
      const collider=index===0?first.collider:physics.addBoxColliderToBody(this.body,{x:0,y:0,z:0},{x:.1,y:.1,z:.1},.5,.05)!;
      this.solids.push({collider,local,scaled:new Float32Array(24)});
    });
    this.updateShapes();
  }
  private readPose():void{
    this.arm.updateWorldMatrix(true,false);
    this.arm.getWorldPosition(this.position);
    // Multiplying rotations explicitly avoids decomposing a sheared world matrix.
    this.arm.parent!.getWorldQuaternion(this.rotation);this.rotation.multiply(this.arm.quaternion);
  }
  private updateShapes():void{
    this.inverse.compose(this.position,this.rotation,this.scale.set(1,1,1)).invert();
    this.residual.multiplyMatrices(this.inverse,this.arm.matrixWorld);
    for(const solid of this.solids){
      for(let i=0;i<24;i+=3){
        this.corner.fromArray(solid.local,i).applyMatrix4(this.residual).toArray(solid.scaled,i);
      }
      this.physics.setConvexColliderShape(solid.collider,solid.scaled);
    }
  }
  sync(immediate=false):void{
    this.readPose();
    // Equal horizontal scales only need a rigid pose; rebuild eight-corner hulls
    // solely when unequal editor scales change their shape as the arm turns.
    if(this.deforms)this.updateShapes();
    if(immediate){this.body.setTranslation(this.position,true);this.body.setRotation(this.rotation,true);}
    this.body.setNextKinematicTranslation(this.position);this.body.setNextKinematicRotation(this.rotation);
  }
}
