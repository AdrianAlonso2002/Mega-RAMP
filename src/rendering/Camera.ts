import * as THREE from "three";
import { cameraObstacle } from './CameraBlockIndex';
export interface InteriorCameraRoom {
  bounds:THREE.Box3;
  matrix:THREE.Matrix4;
  inverse:THREE.Matrix4;
  obstacles:THREE.Object3D[];
}

export type CinematicTramMode = "tranvia1" | "tranvia2" | "bus35" | "bus34" | "mina" | "fixed_padel" | null;

export class Camera {
  readonly object: THREE.PerspectiveCamera;

  private readonly desiredPos = new THREE.Vector3();
  private readonly lookTarget = new THREE.Vector3();
  private readonly currentLookAt = new THREE.Vector3();
  private readonly smoothedTarget = new THREE.Vector3();
  private isInitialized = false;

  private readonly baseFov=56;
  private effectsIntensity=1;
  setEffectsIntensity(value:number):void{this.effectsIntensity=THREE.MathUtils.clamp(value,0,1);}
  private updateSpeedFov(velocity:THREE.Vector3,delta:number):void{
    const fixed=this.sideView||this.busView||this.naraTrainView||this.cannonScene||this.museumChase||this.isCinematicTram||this.canoeCinematic;
    const factor=this.effectsIntensity<=.3||fixed?0:this.effectsIntensity;
    const target=this.baseFov+6*THREE.MathUtils.smoothstep(Math.hypot(velocity.x,velocity.y,velocity.z),10,30)*factor;
    const next=fixed?this.baseFov:this.object.fov+(target-this.object.fov)*(delta===0?1:1-Math.exp(-3*delta));
    if(Math.abs(next-this.object.fov)>.0001){this.object.fov=next;this.object.updateProjectionMatrix();}
  }
  private distance = 6.5;
  private height = 3.2;
  private yaw = 0; // Horizontal rotation angle in radians
  private stageYaw=0;
  private chaseYawVelocity=0;
  private mode:1|2|3=2;
  private steerHeadingHold=0;
  setMode(mode:1|2|3):void {
    if(this.mode===mode)return;
    this.mode=mode;this.manualYawCooldown=0;this.chaseYawVelocity=0;this.steerHeadingHold=0;
    if(mode===2&&!this.isCinematicTram&&!this.canoeFollowing){this.distance=6.5;this.height=3.2;}
  }
  setStageHeading(yaw:number):void {this.stageYaw=Number.isFinite(yaw)?yaw:0;this.yaw=this.stageYaw;this.lastMovingAngle=this.stageYaw;this.chaseYawVelocity=0;this.steerHeadingHold=0;}
  private stillTimer = 0;
  private lastMovingAngle = 0;
  private manualYawCooldown = 0;
  private readonly lookAhead = new THREE.Vector3();
  private sideView=false;
  private sideViewInitialized=false;
  setSideView(active:boolean):void {
    if(active===this.sideView)return;
    this.sideView=active;this.sideViewInitialized=false;this.isInitialized=false;
  }
  isSideView():boolean {return this.sideView;}
  private sideViewPose(target:THREE.Vector3,position:THREE.Vector3,lookAt:THREE.Vector3):void {
    // Keep a useful stretch of the counter visible on narrow screens too.
    const distance=Math.max(12,5/(Math.tan(this.object.fov*Math.PI/360)*Math.max(.4,this.object.aspect)));
    lookAt.set(target.x,target.y+.5,target.z);
    position.set(target.x+distance,lookAt.y+distance*.42,target.z);
  }
  private followSideView(target:THREE.Vector3,delta:number):void {
    if(!this.sideViewInitialized)this.smoothedTarget.copy(target);
    // Track horizontal travel directly; filter tiny vertical contact corrections only.
    this.smoothedTarget.x=target.x;this.smoothedTarget.z=target.z;
    this.smoothedTarget.y+=(target.y-this.smoothedTarget.y)*(1-Math.exp(-12*delta));
    this.sideViewPose(this.smoothedTarget,this.desiredPos,this.currentLookAt);
    this.object.position.copy(this.desiredPos);this.object.lookAt(this.currentLookAt);
    this.sideViewInitialized=true;
  }
  private busView=false;
  private busViewInitialized=false;
  private readonly busOrigin=new THREE.Vector3();
  private readonly busPrevious=new THREE.Vector3();
  setBusView(origin:THREE.Vector3|null):void {
    const active=origin!==null;
    if(active!==this.busView){this.busViewInitialized=false;this.isInitialized=false;}
    this.busView=active;
    if(origin)this.busOrigin.copy(origin);
  }
  private busPose(position:THREE.Vector3,look:THREE.Vector3):void {
    const height=Math.max(18,7/(Math.tan(this.object.fov*Math.PI/360)*Math.max(.4,this.object.aspect)));
    position.set(this.busOrigin.x+7,this.busOrigin.y+height,this.busOrigin.z+12);
    look.copy(this.busOrigin);look.y+=1;
  }
  private followBus(delta:number):void {
    if(this.busViewInitialized){
      this.tempCheckVec.subVectors(this.busOrigin,this.busPrevious);
      this.object.position.add(this.tempCheckVec);this.currentLookAt.add(this.tempCheckVec);
    }
    this.busPose(this.desiredPos,this.lookTarget);
    const blend=this.busViewInitialized?1-Math.exp(-5*delta):1;
    this.object.position.lerp(this.desiredPos,blend);this.currentLookAt.lerp(this.lookTarget,blend);
    this.object.lookAt(this.currentLookAt);this.busPrevious.copy(this.busOrigin);this.busViewInitialized=true;
  }
  private canoeFollowing=false;
  private canoeCinematic=false;
  private cannonScene=false;
  private readonly cannonOrigin=new THREE.Vector3();
  private readonly cannonGoal=new THREE.Vector3();
  private cannonSceneInitialized=false;
  private museumChase=false;
  private museumChaseInitialized=false;
  private museumRoom?:InteriorCameraRoom;
  private naraTrainView=false;
  private machineOverhead=false;
  private naraTrainInitialized=false;
  private readonly naraTrainOrigin=new THREE.Vector3();
  private readonly naraTrainPrevious=new THREE.Vector3();
  setNaraTrainView(origin:THREE.Vector3|null,overhead=false):void {
    const active=origin!==null;
    if(active!==this.naraTrainView||overhead!==this.machineOverhead){this.naraTrainInitialized=false;this.isInitialized=false;}
    this.machineOverhead=overhead;
    this.naraTrainView=active;if(origin)this.naraTrainOrigin.copy(origin);
  }
  setMuseumChase(active:boolean,room?:InteriorCameraRoom):void {
    if(active!==this.museumChase) {this.museumChaseInitialized=false;this.isInitialized=false;}
    this.museumChase=active;
    this.museumRoom=active?room:undefined;
  }
  private containMuseumCamera(position:THREE.Vector3):void {
    if(!this.museumRoom)return;
    position.applyMatrix4(this.museumRoom.inverse);
    this.museumRoom.bounds.clampPoint(position,position);
    position.applyMatrix4(this.museumRoom.matrix);
  }

  setCannonScene(origin:THREE.Vector3|null,goal:THREE.Vector3|null):void {
    this.cannonScene=origin!==null && goal!==null;
    if(origin && goal) {this.cannonOrigin.copy(origin);this.cannonGoal.copy(goal);}
    else this.cannonSceneInitialized=false;
  }

  setCanoeHeading(heading:number|null,delta:number,cinematic=false,overhead=false):void {
    if(heading===null) {
      this.canoeCinematic=false;
      if(this.canoeFollowing) {this.distance=6.5;this.height=3.2;this.canoeFollowing=false;}
      return;
    }
    this.canoeFollowing=true;this.canoeCinematic=cinematic;
    this.distance=overhead ? 4.5:cinematic ? 17:9;this.height=overhead ? 24:cinematic ? 12.5:4.2;
    let angle=-heading-this.yaw;
    angle=Math.atan2(Math.sin(angle),Math.cos(angle));
    this.yaw+=angle*(1-Math.exp(-(overhead ? 1.6:cinematic ? 2.4:4)*delta));
    this.lastMovingAngle=this.yaw;this.stillTimer=0;
  }
  setFlightView(active:boolean):void {if(active) {this.distance=38;this.height=18;}}

  // Cinematic Tram Framing (M2-N2-E4 'Tranvia' and M2-N4-E1 'Tranvia2')
  private cinematicTramMode: CinematicTramMode = null;
  private isCinematicTram = false;

  // Camera SpringArm / Collision avoidance
  private currentArmFraction = 1.0;
  private armReleaseDelay = 0;
  private nominalArmLength = 1;
  private readonly predictedTarget = new THREE.Vector3();
  private readonly predictedCamera = new THREE.Vector3();
  private readonly predictionOffset = new THREE.Vector3();
  private readonly previousIntroCamera = new THREE.Vector3();
  private readonly raycaster = new THREE.Raycaster();
  private readonly playerCenter = new THREE.Vector3();
  private readonly camDir = new THREE.Vector3();
  private readonly probeOrigin = new THREE.Vector3();
  private readonly rightVec = new THREE.Vector3();
  private readonly upVec = new THREE.Vector3(0, 1, 0);
  private readonly tempCheckVec = new THREE.Vector3();
  private readonly tempNormal = new THREE.Vector3();
  private readonly normalMatrix = new THREE.Matrix3();
  private readonly hits:THREE.Intersection[]=[];
  private readonly candidates: THREE.Object3D[] = [];
  private readonly probeSphere = new THREE.Sphere();
  private readonly probeSegment = new THREE.Line3();
  private readonly nearestPoint = new THREE.Vector3();

  constructor() {
    this.object = new THREE.PerspectiveCamera(56, 1, 0.1, 800);
    this.object.position.set(0, 8, 10);
    this.object.lookAt(0, 0, 0);
  }

  /**
   * Sets or clears cinematic tram mode for stages 'Tranvia' and 'Tranvia2'.
   * In cinematic mode, the camera maintains a panoramic, elevated framing perspective
   * and never pulls in close against the tram cabin or character.
   */
  setCinematicTramMode(mode: CinematicTramMode): void {
    this.cinematicTramMode = mode;
    this.isCinematicTram = mode !== null;

    if (mode === "tranvia1") {
      // Tranvia (M2-N2-E4): 24x24m square track with 90 deg corners around plaza
      this.distance = 12.5;
      this.height = 6.0;
      this.yaw = 0;
      this.currentArmFraction = 1.0;
    } else if (mode === "tranvia2") {
      // Tranvia2 (M2-N4-E1): 144m long straight coastal railway journey
      // Horizontal side-scrolling cinematic view looking towards -X with Mediterranean sea in background!
      this.distance = 11.5;
      this.height = 3.6;
      this.yaw = -Math.PI / 2; // -90 deg: camera placed at +X looking across track to -X with water in background
      this.currentArmFraction = 1.0;
    } else if (mode === "bus35") {
      // EMT Bus 35 in Calle Piqueñas (M4-N1-E2)
      // Elevated, expansive cinematic perspective giving a grand view of the EMT bus, street, and Carabanchel city
      this.distance = 18.0;
      this.height = 8.5;
      this.yaw = 0; // Directly behind bus looking forward along Calle Piqueñas
      this.currentArmFraction = 1.0;
    } else if (mode === "bus34") {
      // EMT Bus 34 in Calle San Melitón (M4-N2-E1)
      // Elevated cinematic perspective on the narrower street between orange/yellow buildings
      this.distance = 17.5;
      this.height = 8.8;
      this.yaw = 0;
      this.currentArmFraction = 1.0;
    } else if (mode === "mina") {
      // La Mina (M4-N2-E4)
      // A small horizontal offset keeps the overhead view aligned with the controls.
      this.distance = 0.05;
      this.height = 26;
      this.yaw = 0;
      this.currentArmFraction = 1.0;
    } else if (mode === "fixed_padel") {
      // Padel3 (M4-N3-E4): Vertical padel court catapult launch
      // Fixed, still & pulled-back panoramic view framing the entire court from ground (Y=0, Z=14) to sky goal (Y=28, Z=-10)
      this.distance = 40.0;
      this.height = 16.5;
      this.yaw = 0;
      this.currentArmFraction = 1.0;
      this.object.position.set(0.0, 16.5, 40.0);
      this.currentLookAt.set(0.0, 13.0, 0.0);
      this.object.lookAt(this.currentLookAt);
    } else {
      // Standard gameplay camera
      this.distance = 6.5;
      this.height = 3.2;
      this.yaw = 0;
      this.currentArmFraction = 1.0;
    }
  }

  getCinematicTramMode(): CinematicTramMode {
    return this.cinematicTramMode;
  }

  /**
   * Computes the collision fraction along the camera arm to avoid clipping into vertical walls.
   * Floors and ramps below the player are ignored; raised decks and ceilings still block.
   * In cinematic tram mode, arm fraction is always 1.0 so the camera never pulls in close.
   */
  private computeArmFraction(
    target: THREE.Vector3,
    collidableMeshes?: THREE.Object3D[],
    desired?:THREE.Vector3,
    force=false,
    margin=.55,
    probes=4
  ): number {
    this.playerCenter.set(target.x, target.y + 0.65, target.z);
    if (this.isCinematicTram && !force) {
      return 1.0;
    }

    if (!collidableMeshes || collidableMeshes.length === 0) {
      return 1.0;
    }

    const behindX = desired?.x??target.x - Math.sin(this.yaw) * this.distance;
    const behindZ = desired?.z??target.z + Math.cos(this.yaw) * this.distance;
    const behindY = desired?.y??target.y + this.height;

    this.camDir.set(
      behindX - this.playerCenter.x,
      behindY - this.playerCenter.y,
      behindZ - this.playerCenter.z
    );
    const maxDist = this.camDir.length();
    if (maxDist < 0.1) return 1.0;
    this.camDir.divideScalar(maxDist);

    // Compute camera right vector perpendicular to camDir and up
    this.rightVec.crossVectors(this.camDir, this.upVec).normalize();
    if (this.rightVec.lengthSq() < 0.01) {
      this.rightVec.set(1, 0, 0);
    }

    // 4 Probe ray offsets to account for camera volume without probing down into the floor/ramp
    let minFraction = 1.0;
    let obstacles = collidableMeshes;
    if (collidableMeshes.length) {
      // One capsule encloses all four rays. Recompute bounds for moving walls.
      this.probeSegment.start.copy(this.playerCenter);
      this.probeSegment.end.set(behindX, behindY, behindZ);
      this.candidates.length = 0;
      for (const object of collidableMeshes) {
        if (probes > 1 && collidableMeshes.length >= 16 && object instanceof THREE.Mesh && object.raycast === THREE.Mesh.prototype.raycast &&
            object.geometry.boundingSphere) {
          const sphere = this.probeSphere.copy(object.geometry.boundingSphere).applyMatrix4(object.matrixWorld);
          this.probeSegment.closestPointToPoint(sphere.center, true, this.nearestPoint);
          const radius = sphere.radius + .281;
          if (sphere.center.distanceToSquared(this.nearestPoint) > radius * radius) continue;
        }
        this.candidates.push(object instanceof THREE.Mesh ? cameraObstacle(object) : object);
      }
      obstacles = this.candidates;
    }
    for (let probe=0;probe<probes;probe++) {
      const side=probe===1 ? .28 : probe===2 ? -.28 : 0;
      this.probeOrigin.set(
        this.playerCenter.x + this.rightVec.x*side,
        this.playerCenter.y + (probe===3 ? .25 : 0),
        this.playerCenter.z + this.rightVec.z*side
      );

      this.raycaster.set(this.probeOrigin, this.camDir);
      this.raycaster.near = 0.25;
      this.raycaster.far = maxDist;

      this.hits.length=0;
      this.raycaster.intersectObjects(obstacles,false,this.hits);
      for (const hit of this.hits) {
        const terrain = hit.object.userData.blocksCameraOnSlopes === true;
        // Inspect surface normal: filter out floors and ramps!
        if (hit.face && !terrain) {
          this.tempNormal.copy(hit.face.normal);
          this.tempNormal.applyNormalMatrix(this.normalMatrix.getNormalMatrix(hit.object.matrixWorld));
          // If normal points upward (Ny > 0.40), it is a ramp or floor underneath, NOT an obstruction wall!
          if (this.tempNormal.y > 0.40 && hit.point.y<=this.playerCenter.y+.15) {
            continue;
          }
        }

        const safeDist = Math.max(0.12, hit.distance - margin);
        const fraction = Math.min(1.0, safeDist / maxDist);
        if (fraction < minFraction) {
          minFraction = fraction;
        }
        break; // Only closest valid wall hit on this probe
      }
    }

    this.candidates.length = 0;
    return minFraction;
  }

  private smoothArm(fraction:number,delta:number,length:number):void {
    if(fraction<this.currentArmFraction) {
      this.armReleaseDelay=.18;
      this.currentArmFraction+=(fraction-this.currentArmFraction)*(1-Math.exp(-12*Math.max(0,delta)));
    } else {
      // Hold through small gaps between meshes instead of pumping in and out at seams.
      const releaseDelta=Math.max(0,delta-this.armReleaseDelay);
      this.armReleaseDelay=Math.max(0,this.armReleaseDelay-delta);
      if((fraction-this.currentArmFraction)*length>.045)
        this.currentArmFraction+=(fraction-this.currentArmFraction)*(1-Math.exp(-3.8*releaseDelta));
    }
  }

  private constrainFinalPosition(target:THREE.Vector3,meshes:THREE.Object3D[]|undefined,force=false):void {
    if(!meshes?.length || this.isCinematicTram&&!force)return;
    // One final safety ray; leave room for the smooth approach, only clamp when essential.
    const fraction=this.computeArmFraction(target,meshes,this.object.position,force,.18,1);
    if(fraction<1) {
      this.object.position.lerpVectors(this.playerCenter,this.object.position,fraction);
      const length=this.nominalArmLength;
      if(length>.1)this.currentArmFraction=Math.min(this.currentArmFraction,this.object.position.distanceTo(this.playerCenter)/length);
      this.armReleaseDelay=.18;
    }
  }

  /** Exact initial gameplay framing, also used to end authored interior fly-throughs. */
  stageEntryPose(target:THREE.Vector3,position:THREE.Vector3,lookAt:THREE.Vector3,meshes?:THREE.Object3D[]):void {
    if(this.sideView){this.sideViewPose(target,position,lookAt);return;}
    if(this.busView){this.busPose(position,lookAt);return;}
    if(this.cinematicTramMode==='fixed_padel'){
      position.set(0,16.5,40);lookAt.set(0,13,0);return;
    }
    if(this.cinematicTramMode){
      const side=this.cinematicTramMode==='tranvia2';
      position.set(target.x+(side?this.distance:0),target.y+this.height,target.z+(side?0:this.distance));
      lookAt.copy(target);lookAt.y+=side?1:this.cinematicTramMode==='bus35'?2.2:.8;
      return;
    }
    if(this.museumChase){position.set(target.x+10,target.y+8,target.z-24);lookAt.set(target.x,target.y+1,target.z+13);}
    else {position.set(target.x-Math.sin(this.stageYaw)*this.distance,target.y+this.height,target.z+Math.cos(this.stageYaw)*this.distance);lookAt.set(target.x,target.y+.5,target.z);}
    if(this.museumChase)this.containMuseumCamera(position);
    const fraction=this.computeArmFraction(target,this.museumChase&&this.museumRoom?this.museumRoom.obstacles:meshes,position);
    position.lerpVectors(this.museumChase?target:this.playerCenter,position,fraction);
  }

  /** The generic presentation orbit shares gameplay obstruction damping. */
  frameIntro(desired:THREE.Vector3,lookAt:THREE.Vector3,player:THREE.Vector3,delta:number,meshes?:THREE.Object3D[]):void {
    this.desiredPos.copy(desired);
    let anticipated=1;
    if(delta>0&&meshes?.length) {
      this.predictionOffset.subVectors(desired,this.previousIntroCamera).multiplyScalar(.24/Math.max(delta,1/240)).clampLength(0,2);
      this.predictedCamera.copy(desired).add(this.predictionOffset);
      anticipated=this.computeArmFraction(player,meshes,this.predictedCamera,true,.75,1);
    }
    this.previousIntroCamera.copy(desired);
    const fraction=Math.min(anticipated,this.computeArmFraction(player,meshes,this.desiredPos,true));
    this.nominalArmLength=this.playerCenter.distanceTo(this.desiredPos);
    if(delta===0){this.currentArmFraction=fraction;this.armReleaseDelay=0;}
    else this.smoothArm(fraction,delta,this.nominalArmLength);
    this.object.position.lerpVectors(this.playerCenter,this.desiredPos,this.currentArmFraction);
    this.constrainFinalPosition(player,meshes,true);
    // Once pulled close, frame the character rather than the distant stage centre.
    this.lookTarget.copy(lookAt).lerp(this.playerCenter,THREE.MathUtils.smoothstep(1-this.currentArmFraction,0,.35));
    this.currentLookAt.copy(this.lookTarget);
    this.object.lookAt(this.currentLookAt);
  }

  snapTo(target: THREE.Vector3, collidableMeshes?: THREE.Object3D[],preservePose=false): void {
    this.object.fov=this.baseFov;this.object.updateProjectionMatrix();
    if(this.sideView){this.sideViewInitialized=false;this.followSideView(target,0);return;}
    this.armReleaseDelay=preservePose ? .18 : 0;
    if(this.busView){this.busViewInitialized=false;this.followBus(0);return;}
    this.chaseYawVelocity=0;
    this.steerHeadingHold=0;
    if(this.naraTrainView){this.naraTrainInitialized=false;this.follow(target,this.lookAhead.set(0,0,0),0,collidableMeshes);return;}
    this.museumChaseInitialized=false;
    this.lookAhead.set(0,0,0);
    this.manualYawCooldown=0;
    if(this.museumChase&&this.museumRoom){
      this.stageEntryPose(target,this.desiredPos,this.lookTarget,collidableMeshes);
      this.smoothedTarget.copy(target);this.isInitialized=true;this.currentArmFraction=1;
      if(!preservePose){this.object.position.copy(this.desiredPos);this.currentLookAt.copy(this.lookTarget);}
      this.object.lookAt(this.currentLookAt);return;
    }
    if (this.cinematicTramMode === "fixed_padel") {
      this.yaw = 0;
      this.stillTimer = 0;
      this.lastMovingAngle = 0;
      this.smoothedTarget.copy(target);
      this.isInitialized = true;
      this.currentArmFraction = 1.0;
      this.object.position.set(0.0, 16.5, 40.0);
      this.currentLookAt.set(0.0, 13.0, 0.0);
      this.object.lookAt(this.currentLookAt);
      return;
    }

    this.yaw = this.cinematicTramMode === "tranvia2" ? -Math.PI / 2 : this.isCinematicTram?0:this.stageYaw;
    this.stillTimer = 0;
    this.lastMovingAngle = this.yaw;
    this.smoothedTarget.copy(target);
    this.isInitialized = true;

    const targetFraction = this.computeArmFraction(target, collidableMeshes);
    this.currentArmFraction = preservePose?Math.min(this.currentArmFraction,targetFraction):targetFraction;

    this.desiredPos.set(target.x-Math.sin(this.yaw)*this.distance,target.y+this.height,target.z+Math.cos(this.yaw)*this.distance);
    this.playerCenter.set(target.x,target.y+.65,target.z);
    this.desiredPos.lerpVectors(this.playerCenter,this.desiredPos,this.currentArmFraction);

    if(!preservePose)this.object.position.copy(this.desiredPos);
    this.lookTarget.set(target.x, target.y + (this.isCinematicTram ? 0.8 : 0.5), target.z);
    if(!preservePose)this.currentLookAt.copy(this.lookTarget);
    this.object.lookAt(this.currentLookAt);
  }

  follow(
    target: THREE.Vector3,
    velocity: THREE.Vector3,
    delta: number,
    collidableMeshes?: THREE.Object3D[],
    horizontalInput=0
  ): void {
    this.updateSpeedFov(velocity,delta);
    if(this.sideView){this.followSideView(target,delta);return;}
    if(this.busView){this.followBus(delta);return;}
    if(this.naraTrainView) {
      // Travel compensation follows the fast train exactly; easing only adjusts the framing.
      if(this.naraTrainInitialized){this.tempCheckVec.subVectors(this.naraTrainOrigin,this.naraTrainPrevious);this.object.position.add(this.tempCheckVec);this.currentLookAt.add(this.tempCheckVec);}
      if(this.machineOverhead){
        const height=Math.max(25,14/(Math.tan(this.object.fov*Math.PI/360)*Math.max(.4,this.object.aspect))-5);
        this.desiredPos.copy(this.naraTrainOrigin).add(this.tempCheckVec.set(0,height,16));
        this.lookTarget.copy(this.naraTrainOrigin).add(this.tempCheckVec.set(0,-1,0));
      }else {
        this.desiredPos.copy(this.naraTrainOrigin).add(this.tempCheckVec.set(22,27,29));
        this.lookTarget.copy(this.naraTrainOrigin).add(this.tempCheckVec.set(3,1,-2));
      }
      const blend=this.naraTrainInitialized?1-Math.exp(-5*delta):1;
      this.object.position.lerp(this.desiredPos,blend);this.currentLookAt.lerp(this.lookTarget,blend);this.object.lookAt(this.currentLookAt);
      this.naraTrainPrevious.copy(this.naraTrainOrigin);this.naraTrainInitialized=true;return;
    }
    if(this.cannonScene) {
      this.lookTarget.copy(this.cannonOrigin).lerp(this.cannonGoal,.5);
      const dx=this.cannonGoal.x-this.cannonOrigin.x,dz=this.cannonGoal.z-this.cannonOrigin.z,length=Math.hypot(dx,dz)||1;
      const distance=(length+55)/(2*Math.tan(this.object.fov*Math.PI/360)*Math.max(.4,this.object.aspect));
      this.desiredPos.set(this.lookTarget.x-dz/length*distance,this.lookTarget.y+8,this.lookTarget.z+dx/length*distance);
      const t=this.cannonSceneInitialized ? 1-Math.exp(-3*delta):1;
      this.object.position.lerp(this.desiredPos,t);this.currentLookAt.lerp(this.lookTarget,t);this.object.lookAt(this.currentLookAt);
      this.cannonSceneInitialized=true;return;
    }
    if(this.museumChase) {
      const t=this.museumChaseInitialized ? 1-Math.exp(-12*delta):1;
      this.smoothedTarget.lerp(target,t);this.desiredPos.set(this.smoothedTarget.x+10,this.smoothedTarget.y+8,this.smoothedTarget.z-24);
      this.containMuseumCamera(this.desiredPos);
      const fraction=this.computeArmFraction(this.smoothedTarget,this.museumRoom?.obstacles??collidableMeshes,this.desiredPos);
      this.desiredPos.lerpVectors(this.smoothedTarget,this.desiredPos,fraction);this.object.position.lerp(this.desiredPos,t);
      this.currentLookAt.set(this.smoothedTarget.x,this.smoothedTarget.y+1,this.smoothedTarget.z+13);this.object.lookAt(this.currentLookAt);
      this.museumChaseInitialized=true;return;
    }
    if (this.cinematicTramMode === "fixed_padel") {
      this.object.position.set(0.0, 16.5, 40.0);
      this.currentLookAt.set(0.0, 13.0, 0.0);
      this.object.lookAt(this.currentLookAt);
      return;
    }

    if (!this.isInitialized) {
      this.smoothedTarget.copy(target);
      this.isInitialized = true;
    }

    // Smooth target filtering:
    // X and Z are brisk and direct (factor 22.0 * delta) for immediate player steering feel
    // Y is smoothly critically-damped (factor 10.0 * delta) to absorb physics contact micro-steps on ramps
    const smoothXZ = 1 - Math.exp(-26.0 * delta);
    const smoothY = target.y < -12.0 ? 1 - Math.exp(-25.0 * delta) : 1 - Math.exp(-10.0 * delta);

    this.smoothedTarget.x += (target.x - this.smoothedTarget.x) * smoothXZ;
    this.smoothedTarget.z += (target.z - this.smoothedTarget.z) * smoothXZ;
    this.smoothedTarget.y += (target.y - this.smoothedTarget.y) * smoothY;

    const speed = Math.hypot(velocity.x, velocity.z);
    this.manualYawCooldown=Math.max(0,this.manualYawCooldown-delta);

    // Classic mode waits for a settled pause; chase mode follows meaningful movement continuously.
    if (!this.isCinematicTram && !this.canoeFollowing) {
      if(this.mode===3) {
        const speedBlend = THREE.MathUtils.smoothstep(speed, 1, 21);
        const ease = 1 - Math.exp(-3.5 * delta);
        const falling = THREE.MathUtils.smoothstep(-velocity.y, 1, 14);
        this.distance += (7.8 + speedBlend * 2.4 - this.distance) * ease;
        this.height += (5.6 + speedBlend + falling * 1.8 - this.height) * ease;
        if (speed > 1.5 && this.manualYawCooldown === 0) {
          const angle = Math.atan2(velocity.x, -velocity.z) - this.yaw;
          const turn = Math.atan2(Math.sin(angle), Math.cos(angle));
          this.chaseYawVelocity += (THREE.MathUtils.clamp(turn * 2, -1.6, 1.6) - this.chaseYawVelocity) * ease;
          this.yaw += this.chaseYawVelocity * delta;
        } else {
          this.chaseYawVelocity *= 1 - ease;
        }
      } else if(this.mode===1) {
        this.steerHeadingHold=Math.max(0,this.steerHeadingHold-delta);
        if(Math.abs(horizontalInput)>.12&&this.manualYawCooldown===0){this.lastMovingAngle+=THREE.MathUtils.clamp(horizontalInput,-1,1)*.85*Math.min(delta,.1);this.steerHeadingHold=.5;}
        else if(speed>1.1&&this.steerHeadingHold===0){const heading=Math.atan2(velocity.x,-velocity.z),change=Math.atan2(Math.sin(heading-this.lastMovingAngle),Math.cos(heading-this.lastMovingAngle));if(Math.abs(change)>.07)this.lastMovingAngle=heading;}
        // Critically damped turning, with a bounded angular speed: ignore small steering
        // corrections and ease into/out of larger turns instead of snapping after each contact.
        if(this.manualYawCooldown===0){let remaining=Math.min(delta,.1);while(remaining>0){const dt=Math.min(remaining,1/120),diff=Math.atan2(Math.sin(this.lastMovingAngle-this.yaw),Math.cos(this.lastMovingAngle-this.yaw));this.chaseYawVelocity=THREE.MathUtils.clamp(this.chaseYawVelocity+(5.76*diff-4.8*this.chaseYawVelocity)*dt,-1.1,1.1);this.yaw+=this.chaseYawVelocity*dt;remaining-=dt;}}
        const pullback=THREE.MathUtils.smoothstep(speed,2,28);
        this.distance+=(6.5+pullback*3-this.distance)*(1-Math.exp(-2.5*delta));
        this.height+=(3.2+pullback*.9-this.height)*(1-Math.exp(-2.5*delta));
      } else {
      if (speed > 0.45) {
        // Actively moving: reset still timer and record heading
        this.stillTimer = 0;
        // Ignore contact jitter, but retain even a deliberate slow turn before stopping.
        if(speed>.65) this.lastMovingAngle = Math.atan2(velocity.x, -velocity.z);
      } else {
        // Character is still: accumulate time
        this.stillTimer += delta;
        if (this.stillTimer >= .65 && this.manualYawCooldown===0) {
          // Smoothly rotate camera yaw to sit behind the character's last facing direction
          let diff = this.lastMovingAngle - this.yaw;
          diff=Math.atan2(Math.sin(diff),Math.cos(diff));
          this.yaw += diff * (1-Math.exp(-delta*2.2));
        }
      }
      }
    } else {
      // In cinematic tram mode: maintain stable, majestic framing
      this.stillTimer = 0;
      if (this.cinematicTramMode === "tranvia1") {
        // Tram in Tranvia1 loops around (0, 0)
        // Camera smoothly adjusts yaw to follow the tram cabin rotation
        if (speed > 0.3) {
          const moveAngle = Math.atan2(-velocity.x, -velocity.z);
          let diff = moveAngle - this.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.yaw += diff * (1-Math.exp(-delta*1.8));
        }
      } else if (this.cinematicTramMode === "tranvia2") {
        // Straight 144m railway track heading -Z
        // Maintain horizontal side angle: yaw = -Math.PI / 2 (placed at +X, looking across track to -X with sea in background)
        const targetYaw = -Math.PI / 2;
        let diff = targetYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * (1-Math.exp(-delta*5));
      } else if (this.cinematicTramMode === "bus35" || this.cinematicTramMode === "bus34") {
        // Bus travels along the street in -Z direction
        // Smoothly maintain forward cinematic perspective behind-above the bus
        const targetYaw = 0;
        let diff = targetYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * (1-Math.exp(-delta*4));
      } else if (this.cinematicTramMode === "mina") {
        const targetYaw = 0;
        let diff = targetYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * (1-Math.exp(-delta*3));
      }
    }

    this.desiredPos.set(this.smoothedTarget.x-Math.sin(this.yaw)*this.distance,this.smoothedTarget.y+this.height,this.smoothedTarget.z+Math.cos(this.yaw)*this.distance);
    let anticipatedFraction=1;
    if(!this.isCinematicTram&&collidableMeshes?.length&&speed>1) {
      // Start pulling in before rounding a corner; the safety correction then has
      // much less remaining travel when the wall actually crosses the view.
      this.predictionOffset.set(velocity.x*.24,0,velocity.z*.24).clampLength(0,2);
      this.predictedTarget.copy(this.smoothedTarget).add(this.predictionOffset);
      this.predictedCamera.copy(this.desiredPos).add(this.predictionOffset);
      anticipatedFraction=this.computeArmFraction(this.predictedTarget,collidableMeshes,this.predictedCamera,false,.75,1);
    }
    const targetFraction = Math.min(anticipatedFraction,this.computeArmFraction(this.smoothedTarget,collidableMeshes,this.desiredPos));
    this.playerCenter.set(this.smoothedTarget.x,this.smoothedTarget.y+.65,this.smoothedTarget.z);
    this.nominalArmLength=this.playerCenter.distanceTo(this.desiredPos);
    this.smoothArm(targetFraction,delta,this.nominalArmLength);
    // Retract along the exact tested ray: keeping an unrelated minimum height caused
    // repeated corrections against the final collision ray and visible camera shake.
    this.desiredPos.lerpVectors(this.playerCenter,this.desiredPos,this.currentArmFraction);
    this.object.position.lerp(this.desiredPos,1-Math.exp(-(this.isCinematicTram?6.5:18)*delta));
    this.constrainFinalPosition(target,collidableMeshes);

    // Smooth look target
    const lookElevation = this.isCinematicTram
      ? (this.cinematicTramMode === "bus35" ? 2.2 : this.cinematicTramMode === "tranvia2" ? 1.0 : 0.8)
      : 0.5;
    const anticipation=this.isCinematicTram ? 0 : this.canoeCinematic
      ? Math.min(.3,4/Math.max(speed,.001)) : this.mode===3 && !this.canoeFollowing
      ? Math.min(.24, 3.2/Math.max(speed,.001)) : Math.min(.075,1.1/Math.max(speed,.001));
    const leadT=1-Math.exp(-5*delta);
    this.lookAhead.x+=(velocity.x*anticipation-this.lookAhead.x)*leadT;
    this.lookAhead.z+=(velocity.z*anticipation-this.lookAhead.z)*leadT;
    this.lookTarget.set(this.smoothedTarget.x+this.lookAhead.x,this.smoothedTarget.y+lookElevation,this.smoothedTarget.z+this.lookAhead.z);
    const lookT = 1 - Math.exp(-(this.isCinematicTram ? 8.0 : 14.0) * delta);
    this.currentLookAt.lerp(this.lookTarget, lookT);
    this.object.lookAt(this.currentLookAt);
  }

  rotateYaw(deltaYaw: number): void {
    if(this.sideView)return;
    if (this.cinematicTramMode === "fixed_padel") return;
    this.yaw += deltaYaw;
    this.chaseYawVelocity=0;
    this.manualYawCooldown=2;
    this.stillTimer=0;
    this.lastMovingAngle=this.yaw;
  }
}
