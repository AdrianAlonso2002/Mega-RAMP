import * as THREE from 'three';

/** Strict opt-in: fixed scenery only. Original meshes remain available to collision rays. */
export function instanceStaticDecorations(root:THREE.Group, ids:ReadonlySet<string>,rigidAssembly=false):number {
  const buckets=new Map<string,THREE.Mesh[]>();
  const geometryKeys=new WeakMap<THREE.BufferGeometry,string>();
  const geometryKey=(geometry:THREE.BufferGeometry)=>{
    let key=geometryKeys.get(geometry);if(key)return key;
    let hash=2166136261;
    const attributes=[geometry.index,...Object.keys(geometry.attributes).sort().map(k=>geometry.getAttribute(k))];
    for(const attribute of attributes){if(!attribute)continue;const bytes=new Uint8Array(attribute.array.buffer,attribute.array.byteOffset,attribute.array.byteLength);for(const byte of bytes)hash=Math.imul(hash^byte,16777619);}
    key=`${geometry.type}:${geometry.getAttribute('position').count}:${hash>>>0}`;geometryKeys.set(geometry,key);return key;
  };
  root.updateMatrixWorld(true);
  for(const group of root.children){
    if(!rigidAssembly&&!ids.has(group.uuid)&&!ids.has(group.userData.levelObjectId))continue;
    if(rigidAssembly && !(group instanceof THREE.Mesh))continue;
    group.traverseVisible(node=>{
      if(rigidAssembly && node.parent!==root)return;
      if(!(node instanceof THREE.Mesh)||node instanceof THREE.InstancedMesh||!node.visible||node.children.length||node.morphTargetInfluences)return;
      const material=node.material;
      if(Array.isArray(material)){
        if(material.some(m=>m.transparent||m.clippingPlanes?.length||m.onBeforeCompile!==THREE.Material.prototype.onBeforeCompile))return;
        const key=geometryKey(node.geometry)+JSON.stringify([material.map(m=>m.uuid),node.geometry.groups,node.castShadow,node.receiveShadow,node.renderOrder]);
        const list=buckets.get(key)??[];list.push(node);buckets.set(key,list);
        return;
      }
      if(material.transparent||material.onBeforeCompile!==THREE.Material.prototype.onBeforeCompile)return;
      if(material.clippingPlanes?.length) return;
      const source=material as unknown as Record<string,unknown>;
      const signature=['type','color','specular','emissive','emissiveIntensity','shininess','roughness','metalness','side','flatShading','vertexColors','wireframe','opacity','alphaTest','depthTest','depthWrite','blending','polygonOffset','polygonOffsetFactor','polygonOffsetUnits','fog','toneMapped','map','alphaMap','normalMap','bumpMap','roughnessMap','metalnessMap','aoMap','emissiveMap','normalScale','bumpScale','aoMapIntensity','userData'].map(key=>{const value=source[key];return value instanceof THREE.Texture?value.uuid:value instanceof THREE.Color?value.getHex():value instanceof THREE.Vector2?value.toArray():value;});
      const key=geometryKey(node.geometry)+JSON.stringify(signature)+`:${node.castShadow}:${node.receiveShadow}:${node.renderOrder}`;
      const list=buckets.get(key)??[];list.push(node);buckets.set(key,list);
    });
  }
  const inverse=new THREE.Matrix4().copy(root.matrixWorld).invert(),matrix=new THREE.Matrix4();let saved=0;
  for(const meshes of buckets.values()){
    if(meshes.length<2)continue;
    if(meshes.some(mesh=>mesh.matrixWorld.determinant()<0||mesh.userData.graphicsDetail))continue;
    // Exact equality guards the hash and excludes custom geometry with differing attributes.
    const first=meshes[0],reference=first.geometry;
    const names=Object.keys(reference.attributes);
    const identical=meshes.every(({geometry})=>{
      if(geometry===reference)return true;
      if(names.length!==Object.keys(geometry.attributes).length)return false;
      const index=reference.index, other=geometry.index;
      if(index!==other && (!index || !other || index.count!==other.count ||
        !index.array.every((v,i)=>v===other.array[i])))return false;
      return names.every(key=>{
        const a=reference.getAttribute(key), b=geometry.getAttribute(key);
        return b && a.itemSize===b.itemSize && a.normalized===b.normalized &&
          a.array.constructor===b.array.constructor && a.array.length===b.array.length &&
          a.array.every((v,i)=>v===b.array[i]);
      });
    });
    if(!identical)continue;
    const batch=new THREE.InstancedMesh(reference,first.material,meshes.length);batch.name='static-decoration-batch';batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;batch.renderOrder=first.renderOrder;batch.userData={...first.userData,staticBatch:true};
    meshes.forEach((mesh,i)=>{matrix.multiplyMatrices(inverse,mesh.matrixWorld);batch.setMatrixAt(i,matrix);mesh.visible=false;mesh.userData.instanceSource=true;});
    batch.computeBoundingSphere();root.add(batch);saved+=meshes.length-1;
  }
  root.userData.savedDecorationDraws=saved;return saved;
}
