import * as T from 'three';
import {LevelLoader} from '../../src/levels/LevelLoader';
import {LevelBuilder} from '../../src/levels/LevelBuilder';
import {PhysicsWorld} from '../../src/physics/PhysicsWorld';
import {Renderer} from '../../src/rendering/Renderer';

const loader=new LevelLoader(), builder=new LevelBuilder(), physics=new PhysicsWorld();
const renderer=new Renderer(document.body);
renderer.setQuality('high');
renderer.object.setPixelRatio(1);
renderer.object.setSize(1280,720);
const gl=renderer.object.getContext(), pixel=new Uint8Array(4);
const gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
export async function audit(world,preference){
  if(!gpu.includes(preference==='high-performance'?'NVIDIA':'Intel'))throw Error(gpu);
  await physics.waitForReady();
  const rows=[];
  for(let level=1;level<=4;level++)for(let stage=1;stage<=10;stage++){
    const data=await loader.loadStage(world,level,stage);
    const built=builder.build(data,physics,'coin','high');
    const scene=new T.Scene(), sun=new T.DirectionalLight();
    sun.position.set(30,60,30);
    sun.userData.graphicsSun=true;
    scene.add(built.group,sun,new T.AmbientLight());
    const camera=new T.PerspectiveCamera(55,16/9,.1,3000);
    const box=new T.Box3();
    for(const o of data.objects)box.expandByPoint(new T.Vector3().copy(o.position));
    const center=box.getCenter(new T.Vector3());
    camera.position.copy(center).addScaledVector(new T.Vector3(.4,.8,.55).normalize(),Math.max(20,box.getSize(new T.Vector3()).length()*1.08));
    camera.lookAt(center);
    const draw=()=>{
      renderer.render(scene,camera);
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      if(gl.isContextLost())throw Error('Context lost');
    };
    draw();
    const times=[];
    for(let i=0;i<5;i++){
      const t=performance.now();
      draw();
      times.push(performance.now()-t);
    }
    const {calls,triangles}=renderer.object.info.render;
    rows.push({id:[world,level,stage].join('-'),name:data.name,calls,triangles,ms:times.sort((a,b)=>a-b)[2],saved:built.group.userData.savedDecorationDraws});
    scene.remove(built.group);
    built.destroy();
  }
  return rows;
}
