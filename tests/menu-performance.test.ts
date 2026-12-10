import {afterEach,expect,it,vi} from 'vitest';
import {CharacterPreview} from '../src/ui/CharacterPreview';
import {FramePacer} from '../src/core/FramePacer';
import {FrameRateMeter} from '../src/core/FrameRateMeter';
import {OverworldMap} from '../src/ui/OverworldMap';

afterEach(()=>vi.unstubAllGlobals());

for(const refresh of [60,75,90,120,144,165,240])for(const cap of [30,60] as const)
it(`limits character preview physics and rendering to ${cap} FPS on a ${refresh} Hz display`,()=>{
  let next:FrameRequestCallback=()=>{};
  const schedule=vi.fn((callback:FrameRequestCallback)=>{next=callback;return 1;});
  vi.stubGlobal('requestAnimationFrame',schedule);
  const preview=Object.create(CharacterPreview.prototype) as any;
  const physics=vi.fn(),render=vi.fn(),collectibles=vi.fn(),sparkles=vi.fn();
  Object.assign(preview,{fpsLimit:cap,framePacer:new FramePacer(),frameRate:new FrameRateMeter(),lastTime:0,simTime:0,isDestroyed:false,
    updatePhysics:physics,updateCollectibles:collectibles,updateSparkles:sparkles,renderer:{render},scene:{},camera:{}});
  preview.startLoop();
  for(let frame=0;frame<refresh*4;frame++)next(frame*1000/refresh);
  expect(Math.abs(render.mock.calls.length/4-cap)).toBeLessThan(.3);
  expect(physics).toHaveBeenCalledTimes(render.mock.calls.length);
  expect(collectibles).toHaveBeenCalledTimes(render.mock.calls.length);
  expect(sparkles).toHaveBeenCalledTimes(render.mock.calls.length);
  expect(preview.simTime).toBeGreaterThan(3.9);expect(preview.simTime).toBeLessThanOrEqual(4);
  const scheduled=schedule.mock.calls.length,rendered=render.mock.calls.length;
  preview.isDestroyed=true;next(5000);
  expect(schedule).toHaveBeenCalledTimes(scheduled);expect(render).toHaveBeenCalledTimes(rendered);
});

for(const quality of ['low','medium','high'])for(const effects of ['normal','reduced'])for(const reduceMotion of [false,true])
it(`uses the still for ${quality}/${effects}/reduced-motion=${reduceMotion} when required`,()=>{
  vi.stubGlobal('window',{matchMedia:()=>({matches:reduceMotion})});
  const map=Object.create(OverworldMap.prototype) as any;
  const mode=vi.fn(),setPreference=vi.fn();
  Object.assign(map,{progression:{getGraphicsQuality:()=>quality,getVisualEffects:()=>effects,setMapAnimated:setPreference},
    backdrop:{setMode:mode},syncAmbientPlayback:vi.fn()});
  map.setMapAnimatedMode(true);
  expect(mode).toHaveBeenLastCalledWith(quality!=='low'&&!reduceMotion);
  // Automatic quality reduction must not overwrite the user's requested animation preference.
  expect(setPreference).toHaveBeenLastCalledWith(true);
  map.setMapAnimatedMode(false);expect(mode).toHaveBeenLastCalledWith(false);
});
