import {afterEach,expect,it,vi} from 'vitest';
import {FrameRateMeter} from '../src/core/FrameRateMeter';
import {FramePacer} from '../src/core/FramePacer';
import {watchReducedMotion} from '../src/core/MotionPreference';
import {UIManager} from '../src/ui/UIManager';
afterEach(()=>vi.unstubAllGlobals());
it('uses the active view measurement instead of the main menu cadence',()=>{
  const ui=Object.assign(Object.create(UIManager.prototype),{characterPreview:{getFrameFPS:()=>17},minigameHub:{getFrameFPS:()=>29}});
  expect(ui.getFrameFPS()).toBe(17);ui.characterPreview=null;expect(ui.getFrameFPS()).toBe(29);
  ui.minigameHub=null;expect(ui.getFrameFPS()).toBeNull();
});

it.each([[60,30],[90,60],[144,60],[120,30]])('measures %s Hz input limited to %s FPS without stale menu values',(refresh,cap)=>{
  const pacer=new FramePacer(),meter=new FrameRateMeter();
  for(let i=0;i<refresh*4;i++){const now=i*1000/refresh;if(pacer.shouldRender(now,cap))meter.sample(now);}
  expect(meter.getFPS()).toBeCloseTo(cap,0);
  meter.sample(60_000);expect(meter.getFPS()).toBeNull();
  for(let i=1;i<=30;i++)meter.sample(60_000+i*1000/30);
  expect(meter.getFPS()).toBeCloseTo(30,0);
  meter.sample(1);expect(meter.getFPS()).toBeNull();
});
it('updates the displayed cadence when the chosen limit changes',()=>{
  const meter=new FrameRateMeter();for(let i=0;i<120;i++)meter.sample(i*1000/60);
  expect(meter.getFPS()).toBeCloseTo(60,0);
  for(let i=0;i<90;i++)meter.sample(2000+i*1000/30);
  expect(meter.getFPS()).toBeCloseTo(30,0);
});
it('applies reduced motion immediately, follows OS changes and removes its listener',()=>{
  const media=Object.assign(new EventTarget(),{matches:false});
  vi.stubGlobal('window',{matchMedia:()=>media});const apply=vi.fn(),stop=watchReducedMotion(apply);
  expect(apply).toHaveBeenLastCalledWith(false);
  media.matches=true;media.dispatchEvent(new Event('change'));expect(apply).toHaveBeenLastCalledWith(true);
  stop();media.matches=false;media.dispatchEvent(new Event('change'));expect(apply).toHaveBeenCalledTimes(2);
});
it('supports legacy media listeners and releases them too',()=>{
  const media={matches:true,addListener:vi.fn(),removeListener:vi.fn()};
  vi.stubGlobal('window',{matchMedia:()=>media});const apply=vi.fn(),stop=watchReducedMotion(apply);
  expect(apply).toHaveBeenCalledWith(true);stop();
  expect(media.removeListener).toHaveBeenCalledWith(media.addListener.mock.calls[0][0]);
});
