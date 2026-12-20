import * as THREE from 'three';
export type InteractionEffect='collect'|'land'|'activate'|'goal';
/** One bounded pool, one draw call, no meshes or vectors allocated on interaction. */
export class InteractionEffects {
  readonly points:THREE.Points;
  private readonly positions=new Float32Array(48*3);
  private readonly colors=new Float32Array(48*3);
  private readonly velocities=new Float32Array(48*3);
  private readonly life=new Float32Array(48);
  private active=false;
  private cursor=0;
  private readonly color=new THREE.Color();
  constructor(texture:THREE.Texture){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(this.positions,3).setUsage(THREE.StreamDrawUsage));
    geometry.setAttribute('color',new THREE.BufferAttribute(this.colors,3).setUsage(THREE.StreamDrawUsage));
    this.positions.fill(-10000);
    this.points=new THREE.Points(geometry,new THREE.PointsMaterial({map:texture,size:.18,vertexColors:true,transparent:true,opacity:.75,depthWrite:false,blending:THREE.AdditiveBlending}));this.points.frustumCulled=false;this.points.renderOrder=5;
  }
  emit(position:THREE.Vector3,kind:InteractionEffect,intensity:number,groundColor=0xc9d9d8):void{
    const count=Math.round((kind==='goal'?32:kind==='land'?6:8)*intensity);
    if(count<=0)return;
    this.active=true;
    this.color.setHex(kind==='collect'?0xffdd75:kind==='land'?groundColor:kind==='activate'?0x9cdeed:0xffedb7);
    for(let n=0;n<count;n++){
      const i=this.cursor++%48,k=i*3,angle=n/Math.max(1,count)*Math.PI*2;
      const speed = kind === 'goal' ? 4.5 : 1.7;
      this.life[i]=.5;this.positions[k]=position.x;this.positions[k+1]=position.y-(kind==='land'?.65:0);this.positions[k+2]=position.z;
      this.velocities[k]=Math.cos(angle)*speed;this.velocities[k+1]=kind==='land' ? .75 : kind==='goal' ? 1 + n%4 : 1.3;this.velocities[k+2]=Math.sin(angle)*speed;
      this.colors[k]=this.color.r;this.colors[k+1]=this.color.g;this.colors[k+2]=this.color.b;
    }
  }
  update(delta:number,intensity:number):void{
    if(!this.active){this.points.visible=false;return;}
    let active=false;
    const fade=Math.max(0,1-delta*6);
    for(let i=0;i<48;i++){if(this.life[i]<=0)continue;const k=i*3;this.life[i]-=delta;
      if(this.life[i]<=0){this.positions[k+1]=-10000;continue;}active=true;
      this.positions[k]+=this.velocities[k]*delta;this.positions[k+1]+=this.velocities[k+1]*delta;this.positions[k+2]+=this.velocities[k+2]*delta;
      this.velocities[k+1]-=delta*2;this.colors[k]*=fade;this.colors[k+1]*=fade;this.colors[k+2]*=fade;
    }
    this.active=active;
    this.points.visible=active&&intensity>0;
    if(this.points.visible){
      this.points.geometry.getAttribute('position').needsUpdate=true;
      this.points.geometry.getAttribute('color').needsUpdate=true;
    }
  }
  clear():void{this.active=false;this.life.fill(0);this.positions.fill(-10000);this.points.visible=false;}
  /** One covered draw before gameplay creates the pipeline state the first burst needs. */
  prewarm():void{this.points.geometry.getAttribute('position').needsUpdate=true;this.points.visible=true;}
  dispose():void{this.points.geometry.dispose();(this.points.material as THREE.Material).dispose();}
}
