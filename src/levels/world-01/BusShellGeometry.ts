import * as THREE from 'three';
import type {LevelObjectData} from '../LevelTypes';

/** Exterior union of the bus boxes. Removes internal/coplanar faces before upload. */
export function busShellGeometry(parts:LevelObjectData[]):THREE.BufferGeometry {
  const axes=['x','y','z'] as const;
  const bounds=parts.map(part=>axes.map(axis=>[part.position[axis]-part.scale[axis]/2,part.position[axis]+part.scale[axis]/2]));
  const snap=(n:number)=>Math.round(n*1e6)/1e6;
  const cuts=axes.map((_,axis)=>[...new Set(bounds.flatMap(box=>box[axis].map(snap)))].sort((a,b)=>a-b));
  const [nx,ny,nz]=cuts.map(c=>c.length-1),cells=new Int16Array(nx*ny*nz).fill(-1);
  const index=(x:number,y:number,z:number)=>x+nx*(y+ny*z);
  for(let part=0;part<parts.length;part++){
    const ranges=bounds[part].map((pair,axis)=>pair.map(n=>cuts[axis].indexOf(snap(n))));
    for(let z=ranges[2][0];z<ranges[2][1];z++)for(let y=ranges[1][0];y<ranges[1][1];y++)for(let x=ranges[0][0];x<ranges[0][1];x++)cells[index(x,y,z)]=part;
  }
  const palette=parts.map(p=>String(p.properties?.customColor??'#2e7d32'));
  const colors=[...new Set(palette)].map(hex=>new THREE.Color(hex)),colorIds=palette.map(hex=>[...new Set(palette)].indexOf(hex));
  const positions:number[]=[],normals:number[]=[],rgb:number[]=[];
  const dims=[nx,ny,nz];
  const at=(p:number[])=>p.some((n,a)=>n<0||n>=dims[a])?-1:cells[index(p[0],p[1],p[2])];
  // Greedy rectangles preserve crisp normals while keeping the unified mesh small.
  for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
    const u=(axis+1)%3,v=(axis+2)%3,w=dims[u],h=dims[v];
    for(let plane=0;plane<=dims[axis];plane++){
      const mask=new Int16Array(w*h).fill(-1);
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const p=[0,0,0];p[axis]=sign===1?plane-1:plane;p[u]=i;p[v]=j;
        const inside=at(p);p[axis]+=sign;
        if(inside>=0&&at(p)<0)mask[i+w*j]=colorIds[inside];
      }
      for(let j=0;j<h;j++)for(let i=0;i<w;){
        const color=mask[i+w*j];if(color<0){i++;continue;}
        let width=1,height=1;
        while(i+width<w&&mask[i+width+w*j]===color)width++;
        outer:while(j+height<h){for(let k=0;k<width;k++)if(mask[i+k+w*(j+height)]!==color)break outer;height++;}
        const corners=[[i,j],[i+width,j],[i+width,j+height],[i,j+height]].map(([a,b])=>{
          const point=[0,0,0];point[axis]=cuts[axis][plane];point[u]=cuts[u][a];point[v]=cuts[v][b];return point;
        });
        for(const corner of sign===1?[0,1,2,0,2,3]:[0,2,1,0,3,2]){
          positions.push(...corners[corner]);const normal=[0,0,0];normal[axis]=sign;normals.push(...normal);
          const c=colors[color];rgb.push(c.r,c.g,c.b);
        }
        for(let b=0;b<height;b++)for(let a=0;a<width;a++)mask[i+a+w*(j+b)]=-1;
        i+=width;
      }
    }
  }
  return new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(positions,3)).setAttribute('normal',new THREE.Float32BufferAttribute(normals,3)).setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
}
