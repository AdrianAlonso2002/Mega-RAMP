import * as THREE from 'three';

/** One indexed crown. Each cross-section has a raised midrib and two folded edges. */
export function palmCrownGeometry(): THREE.BufferGeometry {
  const positions:number[]=[], indices:number[]=[], colors:number[]=[];
  // Distance from the trunk, elevation, half-width, ridge height (world units).
  const sections=[
    [0,0,.035,.02], [.48,.30,.23,.09], [1.12,.46,.39,.14],
    [1.78,.40,.35,.13], [2.26,.19,.22,.07], [2.60,-.12,.018,.01],
  ];
  const shade=new THREE.Color(0x398246), rib=new THREE.Color(0x6da952);
  for(let leaf=0;leaf<7;leaf++){
    const angle=leaf*2*Math.PI/7, sin=Math.sin(angle), cos=Math.cos(angle);
    const base=positions.length/3;
    for(let i=0;i<sections.length;i++){
      const [radius,height,width,ridge]=sections[i];
      for(const side of [-1,0,1]){
        positions.push(sin*radius+cos*side*width,height+(side===0?ridge:0),cos*radius-sin*side*width);
        const tint=side===0?rib:shade;
        colors.push(tint.r,tint.g,tint.b);
      }
      if(i===0)continue;
      const prev=base+3*(i-1);
      for(let edge=prev;edge<prev+2;edge++)indices.push(edge,edge+3,edge+1,edge+3,edge+4,edge+1);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** The outer profile replaces three intersecting ellipsoids, including their hidden faces. */
export function orchardCrownGeometry(): THREE.LatheGeometry {
  const profile=[
    [0,.80],[.51,.91],[.88,1.14],[1.05,1.51],[1.01,1.74],[.85,1.95],
    [.73,2.06],[.75,2.23],[.65,2.48],[.44,2.64],[.44,2.77],[.33,2.98],[0,3.15],
  ];
  const geometry=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),12);
  const points=geometry.getAttribute('position'), colors=new Float32Array(points.count*3);
  const base=new THREE.Color(0x38773e), top=new THREE.Color(0x80b75b), tint=new THREE.Color();
  for(let i=0;i<points.count;i++){
    tint.copy(base).lerp(top,(points.getY(i)-.8)/2.35).toArray(colors,i*3);
  }
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  return geometry;
}
