/** Complete the non-simulating API used by geometry tests, preserving every supplied spy. */
export function completePhysicsDouble<T extends object>(physics:T):T {
  const collider={setEnabled:()=>{},setFriction:()=>{},setRestitution:()=>{},translation:()=>({x:0,y:0,z:0}),rotation:()=>({x:0,y:0,z:0,w:1})};
  const body={setNextKinematicTranslation:()=>{},setNextKinematicRotation:()=>{},setTranslation:()=>{},setRotation:()=>{},translation:()=>({x:0,y:0,z:0}),rotation:()=>({x:0,y:0,z:0,w:1}),setLinvel:()=>{},setAngvel:()=>{},isValid:()=>true};
  const defaults:Record<string,unknown>={getWorld:()=>undefined,beginColliderCapture:()=>[],endColliderCapture:()=>{},clearStageColliders:()=>{},removeRigidBody:()=>{},createKinematicTrimesh:()=>({body,collider}),createKinematicCylinder:()=>({body,collider}),createKinematicBox:()=>({body,collider}),createTrimeshCollider:()=>collider,createSphereCollider:()=>collider,createCylinderCollider:()=>collider,createBoxCollider:()=>collider};
  return new Proxy(physics,{get:(target,key,receiver)=>{
    const value=Reflect.has(target,key)?Reflect.get(target,key,receiver):defaults[String(key)];
    if(typeof value==='function'&&/^create(?:Box|Sphere|Cylinder|Trimesh)Collider$/.test(String(key)))return (...args:unknown[])=>{const result=value.apply(target,args)??{};return new Proxy(result,{get:(object,property)=>property in object?object[property]:collider[property as keyof typeof collider]});};
    return value;
  }});
}
