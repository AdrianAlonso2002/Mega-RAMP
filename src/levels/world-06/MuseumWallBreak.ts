import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type {PhysicsWorld} from '../../physics/PhysicsWorld';

const COLUMNS=16,ROWS=10,WIDTH=29,HEIGHT=17,DEPTH=.6,Z=30;
const CELL_W=WIDTH/COLUMNS,CELL_H=HEIGHT/ROWS,COUNT=COLUMNS*ROWS,MAX_FRAGMENTS=48;
const cell=(index:number,out:THREE.Vector3)=>out.set(-WIDTH/2+(index%COLUMNS+.5)*CELL_W,(Math.floor(index/COLUMNS)+.5)*CELL_H,Z);
const noise=(index:number)=>{const n=Math.sin(index*127.1+31.7)*43758.5453;return n-Math.floor(n);};

export function createMuseumBreakWall(group:THREE.Group,color:number):THREE.Mesh {
  const material=new THREE.MeshStandardMaterial({color,roughness:.92});
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(WIDTH,HEIGHT,DEPTH).translate(0,HEIGHT/2,Z),material);
  mesh.name='museum-rex-break-wall';mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();group.add(mesh);
  // Only the tight, ordinary wall mesh participates in camera probes. Never the debris.
  group.userData.museumCameraMeshes=[...(group.userData.museumCameraMeshes??[]),mesh];
  const debris=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),material,MAX_FRAGMENTS);
  debris.name='museum-rex-wall-debris';debris.count=0;debris.userData.graphicsNoShadow=true;
  debris.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  debris.boundingBox=mesh.geometry.boundingBox!.clone().expandByScalar(24);
  debris.boundingSphere=debris.boundingBox.getBoundingSphere(new THREE.Sphere());
  const tint=new THREE.Color();for(let i=0;i<MAX_FRAGMENTS;i++)debris.setColorAt(i,tint.setScalar(.98+noise(i)*.04));
  group.add(debris);return mesh;
}

interface Fragment {origin:THREE.Vector3;velocity:THREE.Vector3;spin:THREE.Vector3}

/** One persistent collider and wall draw; at most 48 visual fragments for 1.8 seconds. */
export class MuseumWallBreak {
  broken=false;
  brokenCount=0;
  private age=0;
  private duration=1.8;
  private readonly fragments:Fragment[]=[];
  private readonly collider:RAPIER.Collider|null;
  private readonly originalShape?:RAPIER.Shape;
  private readonly intactGeometry:THREE.BufferGeometry;
  private brokenGeometry?:THREE.BufferGeometry;
  private readonly debris:THREE.InstancedMesh;
  private readonly inverse=new THREE.Matrix4();
  private readonly impact=new THREE.Box3();
  private readonly matrix=new THREE.Matrix4();
  private readonly point=new THREE.Vector3();
  private readonly scale=new THREE.Vector3();
  private readonly worldScale=new THREE.Vector3();
  private readonly rotation=new THREE.Quaternion();
  private readonly euler=new THREE.Euler();
  constructor(group:THREE.Group,private readonly mesh:THREE.Mesh,private readonly physics:PhysicsWorld,collision:boolean){
    this.debris=group.getObjectByName('museum-rex-wall-debris') as THREE.InstancedMesh;
    this.intactGeometry=mesh.geometry;
    group.updateWorldMatrix(true,true);this.inverse.copy(group.matrixWorld).invert();
    group.getWorldScale(this.worldScale);group.getWorldQuaternion(this.rotation);
    this.point.set(0,HEIGHT/2,Z).applyMatrix4(group.matrixWorld);
    this.collider=collision?physics.createBoxCollider(this.point,this.rotation,{x:WIDTH*Math.abs(this.worldScale.x)/2,y:HEIGHT*Math.abs(this.worldScale.y)/2,z:DEPTH*Math.abs(this.worldScale.z)/2},.65,.02):null;
    this.originalShape=this.collider?.shape;
  }
  tryImpact(worldBounds:THREE.Box3,intensity=1):boolean {
    if(this.broken)return false;
    this.impact.copy(worldBounds).applyMatrix4(this.inverse);
    const box=this.impact;
    if(box.min.z>Z+DEPTH/2||box.max.z<Z-DEPTH/2||box.min.x>WIDTH/2||box.max.x<-WIDTH/2||box.max.y<0)return false;
    const left=box.min.x-.35,right=box.max.x+.35,top=Math.min(HEIGHT,box.max.y+.35),centre=(left+right)/2;
    const removed:number[]=[],remaining:number[]=[];
    for(let i=0;i<COUNT;i++){
      cell(i,this.point);const bottom=this.point.y-CELL_H/2;
      const core=this.point.x+CELL_W/2>left&&this.point.x-CELL_W/2<right&&bottom<top;
      const chipped=this.point.x+CELL_W/2>left-CELL_W&&this.point.x-CELL_W/2<right+CELL_W&&bottom<top&&noise(i+90)>.7;
      (core||chipped?removed:remaining).push(i);
    }
    if(!removed.length)return false;
    this.broken=true;this.brokenCount=removed.length;this.age=0;this.duration=intensity<.5?.7:1.8;
    this.brokenGeometry?.dispose();this.brokenGeometry=this.makeRemainingGeometry(remaining);this.mesh.geometry=this.brokenGeometry;
    if(this.collider){
      const positions=this.brokenGeometry.getAttribute('position'),vertices=new Float32Array(positions.count*3);
      for(let i=0;i<positions.count;i++){
        vertices[i*3]=positions.getX(i)*this.worldScale.x;
        vertices[i*3+1]=(positions.getY(i)-HEIGHT/2)*this.worldScale.y;
        vertices[i*3+2]=(positions.getZ(i)-Z)*this.worldScale.z;
      }
      const indices=new Uint32Array(this.brokenGeometry.index!.array);
      if(this.worldScale.x*this.worldScale.y*this.worldScale.z<0)for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
      if(vertices.length)this.physics.replaceTrimeshShape(this.collider,vertices,indices);
      else this.collider.setEnabled(false);
    }
    const count=Math.min(removed.length,intensity<.5?12:MAX_FRAGMENTS);
    for(let n=0;n<count;n++){
      const i=removed[Math.floor(n*removed.length/count)],r=noise(i);cell(i,this.point);
      this.fragments.push({origin:this.point.clone(),velocity:new THREE.Vector3((this.point.x-centre)*1.3+(r-.5)*2,2+r*3,-5-r*4),spin:new THREE.Vector3(r*4-2,noise(i+300)*3,noise(i+700)*4-2)});
    }
    this.debris.count=count;this.update(0);return true;
  }
  private makeRemainingGeometry(cells:number[]):THREE.BufferGeometry {
    const cube=new THREE.BoxGeometry(CELL_W,CELL_H,DEPTH),source=cube.getAttribute('position'),normal=cube.getAttribute('normal');
    const vertices=new Float32Array(cells.length*source.count*3),normals=new Float32Array(vertices.length),indices=new Uint16Array(cells.length*cube.index!.count);
    cells.forEach((index,n)=>{
      cell(index,this.point);const offset=n*source.count;
      for(let i=0;i<source.count;i++){
        const k=(offset+i)*3;
        vertices[k]=source.getX(i)+this.point.x;vertices[k+1]=source.getY(i)+this.point.y;vertices[k+2]=source.getZ(i)+this.point.z;
        normals[k]=normal.getX(i);normals[k+1]=normal.getY(i);normals[k+2]=normal.getZ(i);
      }
      for(let i=0;i<cube.index!.count;i++)indices[n*cube.index!.count+i]=offset+cube.index!.getX(i);
    });
    cube.dispose();const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(vertices,3));geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3));geometry.setIndex(new THREE.BufferAttribute(indices,1));
    geometry.computeBoundingBox();geometry.computeBoundingSphere();return geometry;
  }
  update(delta:number):void {
    if(!this.fragments.length)return;
    this.age+=delta;const t=Math.min(this.age,this.duration),shrink=1-THREE.MathUtils.smootherstep(t,this.duration*.55,this.duration);
    for(let i=0;i<this.fragments.length;i++){
      const fragment=this.fragments[i];this.point.copy(fragment.origin).addScaledVector(fragment.velocity,t);
      this.point.y=Math.max(CELL_H*.25,this.point.y-4.9*t*t);
      this.rotation.setFromEuler(this.euler.set(fragment.spin.x*t,fragment.spin.y*t,fragment.spin.z*t));this.scale.set(CELL_W*shrink,CELL_H*shrink,DEPTH*shrink);
      this.matrix.compose(this.point,this.rotation,this.scale);this.debris.setMatrixAt(i,this.matrix);
    }
    this.debris.instanceMatrix.needsUpdate=true;
    if(this.age>=this.duration){this.fragments.length=0;this.debris.count=0;}
  }
  reset():void {
    if(!this.broken)return;
    this.mesh.geometry=this.intactGeometry;
    if(this.collider&&this.originalShape){this.collider.setShape(this.originalShape);this.collider.setEnabled(true);}
    this.fragments.length=0;this.debris.count=0;this.age=0;this.broken=false;this.brokenCount=0;
  }
  destroy():void {
    if(this.mesh.geometry!==this.intactGeometry)this.intactGeometry.dispose();
    if(this.brokenGeometry&&this.mesh.geometry!==this.brokenGeometry)this.brokenGeometry.dispose();
    this.debris.dispose();this.fragments.length=0;
  }
}
