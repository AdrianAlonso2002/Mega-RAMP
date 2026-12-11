import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {LevelData,LevelObjectData} from '../LevelTypes';
import {busShellGeometry} from './BusShellGeometry';

/** Preserve the authored journey, replacing independently moving pieces with one assembly. */
export function upgradeBusAssembly(data:LevelData):void {
  if(data.world!==1||data.level!==2||data.stage!==1)return;
  const chassis=data.objects.find(o=>o.id==='bus-chassis');
  if(!chassis||chassis.properties?.variant==='villamanta_bus')return;
  const pieces=data.objects.filter(o=>o.id.startsWith('bus-'));
  const floor=chassis.position.y+chassis.scale.y/2;
  const parts=pieces.map(o=>{
    const part=structuredClone(o);
    if(part.id.startsWith('bus-seat-')){part.scale.y=.06;part.position.y=floor+.03;}
    part.position={x:part.position.x-chassis.position.x,y:part.position.y-chassis.position.y,z:part.position.z-chassis.position.z};
    return part;
  });
  chassis.properties={...chassis.properties,variant:'villamanta_bus',busParts:parts,busBaseScale:{...chassis.scale}};
  data.objects=data.objects.filter(o=>!o.id.startsWith('bus-')||o===chassis);
}

/** Shared by the game and editor; a single coloured mesh with matching box colliders. */
export function createBusAssembly(object:LevelObjectData){
  const base=(object.properties?.busBaseScale??object.scale) as LevelObjectData['scale'];
  const ratio={x:object.scale.x/base.x,y:object.scale.y/base.y,z:object.scale.z/base.z};
  const parts=(object.properties?.busParts as LevelObjectData[]).map(part=>({...part,
    position:{x:part.position.x*ratio.x,y:part.position.y*ratio.y,z:part.position.z*ratio.z},
    scale:{x:part.scale.x*ratio.x,y:part.scale.y*ratio.y,z:part.scale.z*ratio.z},
  }));
  const rotated=parts.some(part=>part.rotation.x||part.rotation.y||part.rotation.z);
  const geometries=rotated?parts.map(part=>{
    const geometry=new THREE.BoxGeometry(part.scale.x,part.scale.y,part.scale.z);
    geometry.rotateX(part.rotation.x);geometry.rotateY(part.rotation.y);geometry.rotateZ(part.rotation.z);
    geometry.translate(part.position.x,part.position.y,part.position.z);
    const color=new THREE.Color(String(part.properties?.customColor??'#2e7d32')),colors=new Float32Array(geometry.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3){colors[i]=color.r;colors[i+1]=color.g;colors[i+2]=color.b;}
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));return geometry;
  }):[];
  const geometry=rotated?mergeGeometries(geometries)!:busShellGeometry(parts);geometries.forEach(g=>g.dispose());
  const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.65,metalness:.08}));
  mesh.name='villamanta-bus';mesh.castShadow=mesh.receiveShadow=true;
  return {mesh,parts};
}
