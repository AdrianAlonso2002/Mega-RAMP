import * as T from 'three';
import {LevelLoader} from '../../src/levels/LevelLoader';
import {LevelBuilder} from '../../src/levels/LevelBuilder';
import {PhysicsWorld} from '../../src/physics/PhysicsWorld';
import {Renderer} from '../../src/rendering/Renderer';
import before from '../../reports/qa/models-high-before.json';
import after from '../../reports/qa/models-high-after.json';

const loader=new LevelLoader(), builder=new LevelBuilder();
const renderer=new Renderer(document.body);
renderer.setQuality('high');
renderer.object.setPixelRatio(1);
renderer.object.setSize(1280,720);
const gl=renderer.object.getContext(), pixel=new Uint8Array(4);
const gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
const physics=[new PhysicsWorld()];
await physics[0].waitForReady();
physics.push(new PhysicsWorld());
await physics[1].waitForReady();
export async function audit(world,preference){
  if(!gpu.includes(preference==='high-performance'?'NVIDIA':'Intel'))throw Error(gpu);
  const rows=[];
  for(let level=1;level<=4;level++)for(let stage=1;stage<=10;stage++){
    const index=(world-1)*40+(level-1)*10+stage-1;
    const a=before.results[index], b=after.results[index];
    if(!globalThis.qaParts && a.calls-b.calls<20 && a.triangles===b.triangles)continue;
    const data=await loader.loadStage(world,level,stage);
    const builds=physics.map((p,i)=>{
      globalThis.qaBaseline=i===0;
      return builder.build(structuredClone(data),p,'coin','high');
    });
    const savings=builds[1].group.userData.savedDecorationDraws-builds[0].group.userData.savedDecorationDraws;
    const previous=globalThis.qaControls?.[index];
    if(previous?.id===a.id && previous.savings===0 && savings===0){
      for(const built of builds)built.destroy();
      rows.push(previous);
      continue;
    }
    const scene=new T.Scene(), sun=new T.DirectionalLight();
    sun.position.set(30,60,30);
    sun.userData.graphicsSun=true;
    scene.add(...builds.map(x=>x.group),sun,new T.AmbientLight());
    const camera=new T.PerspectiveCamera(55,16/9,.1,3000);
    const box=new T.Box3();
    for(const o of data.objects)box.expandByPoint(new T.Vector3().copy(o.position));
    const center=box.getCenter(new T.Vector3());
    camera.position.copy(center).addScaledVector(new T.Vector3(.4,.8,.55).normalize(),Math.max(20,box.getSize(new T.Vector3()).length()*1.08));
    camera.lookAt(center);
    const times=[[],[]],calls=[],pixels=[],triangles=[];
    const rounds=globalThis.qaParts ? (savings ? 16 : 8) : 24;
    for(let i=0;i<rounds;i++)for(const j of (i%2?[1,0]:[0,1])){
      builds[0].group.visible=j===0;
      builds[1].group.visible=j===1;
      const t=performance.now();
      renderer.render(scene,camera);
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      if(i>=4)times[j].push(performance.now()-t);
      if(gl.isContextLost())throw Error('Context lost');
      calls[j]=renderer.object.info.render.calls;
      triangles[j]=renderer.object.info.render.triangles;
      if(i===rounds-1){
        pixels[j]=new Uint8Array(1280*720*4);
        gl.readPixels(0,0,1280,720,gl.RGBA,gl.UNSIGNED_BYTE,pixels[j]);
      }
    }
    let different=0;
    for(let i=0;i<pixels[0].length;i+=4){
      if([0,1,2].some(k=>Math.abs(pixels[0][i+k]-pixels[1][i+k])>8))different++;
    }
    const ms=times.map(list=>{list.sort((a,b)=>a-b);const mid=list.length/2;return +((list[mid-1]+list[mid])/2).toFixed(2)});
    rows.push({id:a.id,name:a.name,calls,ms,different,triangles,savings});
    for(const built of builds){scene.remove(built.group);built.destroy();}

  }
  return rows;
}

