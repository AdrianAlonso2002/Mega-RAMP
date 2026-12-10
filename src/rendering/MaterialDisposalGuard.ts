import type {Material,Object3D} from 'three';

interface Lease {
  users:number;
  requested:boolean;
  dispose:Material['dispose'];
  descriptor?:PropertyDescriptor;
}
const leases=new WeakMap<Material,Lease>();

/** Three's asynchronous compiler polls material programs until they are ready.
 * A cancelled stage can disappear immediately, but its programs must survive that poll.
 * Only disposal is delayed; all original handlers run when the last compiler finishes.
 */
export function holdSceneMaterials(scene:Object3D):()=>void{
  const materials=new Set<Material>();
  const add=(material:Material|undefined)=>{if(material?.isMaterial)materials.add(material);};
  scene.traverse(object=>{
    const drawable=object as Object3D&{material?:Material|Material[];customDepthMaterial?:Material;customDistanceMaterial?:Material};
    if(Array.isArray(drawable.material))drawable.material.forEach(add);else add(drawable.material);
    add(drawable.customDepthMaterial);add(drawable.customDistanceMaterial);
  });
  for(const material of materials){
    const existing=leases.get(material);
    if(existing){existing.users++;continue;}
    const lease:Lease={users:1,requested:false,dispose:material.dispose,descriptor:Object.getOwnPropertyDescriptor(material,'dispose')};
    leases.set(material,lease);
    material.dispose=()=>{lease.requested=true;};
  }
  let released=false;
  return ()=>{
    if(released)return;released=true;
    for(const material of materials){
      const lease=leases.get(material)!;
      if(--lease.users>0)continue;
      leases.delete(material);
      if(lease.descriptor)Object.defineProperty(material,'dispose',lease.descriptor);
      else delete (material as {dispose?:Material['dispose']}).dispose;
      if(lease.requested)lease.dispose.call(material);
    }
    materials.clear();
  };
}
