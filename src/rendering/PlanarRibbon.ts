import * as THREE from 'three';
import type {Vector3Data} from '../levels/LevelTypes';
import type {RiverFrame} from '../levels/world-05/SellaRiver';

/** Trim offset-edge loops where the path's bend radius is smaller than its half width. */
function trimLoops(points:THREE.Vector2[]):THREE.Vector2[]{
  const result:THREE.Vector2[]=[];
  for(const point of points){
    let retry=true;
    while(retry&&result.length>2){
      retry=false;const a=result.at(-1)!,rx=point.x-a.x,ry=point.y-a.y;
      for(let j=result.length-3;j>=0;j--){
        const c=result[j],d=result[j+1],sx=d.x-c.x,sy=d.y-c.y,det=rx*sy-ry*sx;
        if(Math.abs(det)<1e-10)continue;
        const dx=c.x-a.x,dy=c.y-a.y,t=(dx*sy-dy*sx)/det,u=(dx*ry-dy*rx)/det;
        if(t>1e-7&&t<1-1e-7&&u>1e-7&&u<1-1e-7){
          result.length=j+1;result.push(new THREE.Vector2(a.x+rx*t,a.y+ry*t));retry=true;break;
        }
      }
    }
    if(!result.length||point.distanceToSquared(result.at(-1)!)>1e-12)result.push(point);
  }
  return result;
}

/** One non-overlapping solid for a level, unbanked ribbon. Runs only while building a model. */
export function planarRibbon(points:Vector3Data[],widths:number[],frames:RiverFrame[],banks:number[]|undefined,
  surface:number,edge:number,side:number):THREE.BufferGeometry|null {
  if(points.length<3||points.some(p=>Math.abs(p.y-points[0].y)>1e-6)||banks?.some(b=>Math.abs(b)>1e-6))return null;
  const offset=(direction:number,inset:number)=>trimLoops(points.map((p,i)=>new THREE.Vector2(p.x+frames[i].x*direction*(widths[i]/2-inset),p.z+frames[i].z*direction*(widths[i]/2-inset))));
  const left=offset(-1,0),right=offset(1,0),innerLeft=offset(-1,.1),innerRight=offset(1,.1);
  if([left,right,innerLeft,innerRight].every(p=>p.length===points.length))return null;
  const outline=[...left,...right.slice().reverse()],centre=[...innerLeft,...innerRight.slice().reverse()];
  const positions:number[]=[],colors:number[]=[],color=new THREE.Color(),height=points[0].y;
  const vertex=(point:THREE.Vector2,y:number)=>{positions.push(point.x,y,point.y);colors.push(color.r,color.g,color.b);};
  const fill=(polygon:THREE.Vector2[],y:number,tone:number,up:boolean)=>{
    color.setHex(tone);
    for(const triangle of THREE.ShapeUtils.triangulateShape(polygon,[])){
      const [a,b,c]=triangle.map(i=>polygon[i]),area=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
      if(Math.abs(area)<1e-10)continue;
      vertex(a,y);vertex((area>0)===up?c:b,y);vertex((area>0)===up?b:c,y);
    }
  };
  fill(centre,height,surface,true);
  fill([...left,...innerLeft.slice().reverse()],height,edge,true);
  fill([...innerRight,...right.slice().reverse()],height,edge,true);
  fill(outline,height-.45,side,false);
  color.setHex(side);
  for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length];
    vertex(a,height);vertex(b,height);vertex(b,height-.45);
    vertex(a,height);vertex(b,height-.45);vertex(a,height-.45);
  }
  const geometry=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(positions,3)).setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();return geometry;
}
