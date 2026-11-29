import * as THREE from 'three';
/** One smooth lower-hemisphere veil. No scenery silhouettes, collision or upper-sky overlay. */
export class BackgroundDepth {
  readonly group=new THREE.Group();
  private readonly geometry=new THREE.SphereGeometry(420,32,16);
  private readonly material=new THREE.ShaderMaterial({
    uniforms:{hazeColor:{value:new THREE.Color()},strength:{value:.3}},
    vertexShader:'varying vec3 backgroundDirection;void main(){backgroundDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:'uniform vec3 hazeColor;uniform float strength;varying vec3 backgroundDirection;void main(){vec3 d=normalize(backgroundDirection);float lower=1.0-smoothstep(-0.42,0.015,d.y);float cloud=0.96+0.04*sin(d.x*7.0+d.z*5.0);gl_FragColor=vec4(hazeColor,lower*strength*cloud);\n#include <colorspace_fragment>\n}',
    side:THREE.BackSide,transparent:true,depthWrite:false,toneMapped:false,
  });
  private enabled=false;
  constructor(){const mesh=new THREE.Mesh(this.geometry,this.material);mesh.renderOrder=-5;mesh.userData.graphicsOnly=true;mesh.userData.graphicsNoShadow=true;this.group.name='soft-background-depth';this.group.add(mesh);}
  configure(_world:number,_ground:number,horizon:number,interior:boolean):void {this.enabled=!interior;this.material.uniforms.hazeColor.value.setHex(horizon);}
  update(focus:THREE.Vector3,quality:string):void {this.group.visible=this.enabled;this.group.position.copy(focus);this.material.uniforms.strength.value=quality==='low'?.2:.32;}
  dispose():void {this.geometry.dispose();this.material.dispose();}
}
