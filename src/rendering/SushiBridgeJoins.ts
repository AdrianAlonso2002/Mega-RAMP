import * as THREE from 'three';
import type {LevelObjectData} from '../levels/LevelTypes';

/** Subtract coplanar island caps from bridge tops once, including interpolated colours. */
export function trimSushiBridgeJoins(mesh:THREE.Mesh,islands:LevelObjectData[]):void{
  mesh.updateWorldMatrix(true,false);
  const source=mesh.geometry,attributes=Object.entries(source.attributes);
  const count=source.index?.count??source.getAttribute('position').count,output:number[][]=[];
  const world=new THREE.Vector3(),euler=new THREE.Euler();
  const caps=islands.filter(o=>Math.abs(o.rotation.x)<1e-6&&Math.abs(o.rotation.z)<1e-6&&(!o.properties?.shape||o.properties.shape==='cylinder')&&(!o.properties?.platformShape||o.properties.platformShape==='cylinder')).map(o=>{
    const radius=o.scale.x/2,polygon:THREE.Vector2[]=[];euler.set(0,o.rotation.y,0);
    for(let i=0;i<16;i++){const a=i/16*Math.PI*2;world.set(Math.sin(a)*radius,0,Math.cos(a)*radius).applyEuler(euler).add(new THREE.Vector3().copy(o.position));polygon.push(new THREE.Vector2(world.x,world.z));}
    return {polygon,y:o.position.y+o.scale.y/2};
  });
  const vertex=(index:number)=>{const values:number[]=[];for(const [,attribute] of attributes)for(let k=0;k<attribute.itemSize;k++)values.push(attribute.array[index*attribute.itemSize+k]);return values;};
  const positionOffset=attributes.slice(0,attributes.findIndex(([name])=>name==='position')).reduce((n,[,a])=>n+a.itemSize,0);
  const point=(v:number[])=>world.fromArray(v,positionOffset).applyMatrix4(mesh.matrixWorld);
  const split=(polygon:number[][],a:THREE.Vector2,b:THREE.Vector2)=>{
    const inside:number[][]=[],outside:number[][]=[];
    const distance=(v:number[])=>{const p=point(v);return (b.x-a.x)*(p.z-a.y)-(b.y-a.y)*(p.x-a.x);};
    for(let i=0;i<polygon.length;i++){
      const p=polygon[i],q=polygon[(i+1)%polygon.length],dp=distance(p),dq=distance(q);
      (dp<=0?inside:outside).push(p);
      if((dp<0&&dq>0)||(dp>0&&dq<0)){const t=dp/(dp-dq),cut=p.map((v,k)=>v+(q[k]-v)*t);inside.push(cut);outside.push(cut);}
    }
    return {inside,outside};
  };
  for(let i=0;i<count;i+=3){
    let pieces=[Array.from({length:3},(_,k)=>vertex(source.index?.getX(i+k)??i+k))];
    for(const cap of caps){
      const next:number[][][]=[];
      for(const polygon of pieces){
        if(!polygon.every(v=>Math.abs(point(v).y-cap.y)<1e-5)){next.push(polygon);continue;}
        let remaining=polygon;
        for(let edge=0;edge<cap.polygon.length&&remaining.length>=3;edge++){
          const parts=split(remaining,cap.polygon[edge],cap.polygon[(edge+1)%cap.polygon.length]);
          if(parts.outside.length>=3)next.push(parts.outside);remaining=parts.inside;
        }
      }
      pieces=next;
    }
    for(const polygon of pieces)for(let k=1;k+1<polygon.length;k++)output.push(polygon[0],polygon[k],polygon[k+1]);
  }
  const geometry=new THREE.BufferGeometry();let offset=0;
  for(const [name,attribute] of attributes){const values=new Float32Array(output.length*attribute.itemSize);output.forEach((v,i)=>{for(let k=0;k<attribute.itemSize;k++)values[i*attribute.itemSize+k]=v[offset+k];});geometry.setAttribute(name,new THREE.BufferAttribute(values,attribute.itemSize));offset+=attribute.itemSize;}
  geometry.computeBoundingBox();geometry.computeBoundingSphere();mesh.geometry=geometry;source.dispose();
}
