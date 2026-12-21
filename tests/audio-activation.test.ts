import { AUDIO_MIX } from "../src/audio/AudioMix";
import {afterEach,describe,expect,it,vi} from 'vitest';

afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();vi.restoreAllMocks();});
async function setup(suspended=false) {
  vi.resetModules();
  const handlers=new Map<string,(event:{isTrusted:boolean})=>void>(),add=vi.fn((name:string,handler:(event:{isTrusted:boolean})=>void)=>handlers.set(name,handler));
  const gain=()=>({gain:{setValueAtTime:vi.fn(),setTargetAtTime:vi.fn(),exponentialRampToValueAtTime:vi.fn()},connect:vi.fn(),disconnect:vi.fn()});
  const instances:FakeContext[]=[];
  class FakeContext {
    state='running';currentTime=0;destination={};
    createGain=vi.fn(gain);
    createOscillator=vi.fn(()=>({frequency:{setValueAtTime:vi.fn(),exponentialRampToValueAtTime:vi.fn(),setTargetAtTime:vi.fn()},connect:vi.fn(),disconnect:vi.fn(),start:vi.fn(),stop:vi.fn()}));
    resume=vi.fn(()=>Promise.resolve());suspend=vi.fn(()=>Promise.resolve());
    constructor(){this.state=suspended?'suspended':'running';instances.push(this);}
  }
  const interval=vi.fn(()=>1),clearInterval=vi.fn();
  const media:FakeAudio[]=[];
  class FakeAudio {
    paused=true;ended=false;loop=false;preload='';volume=1;currentTime=0;error:MediaError|null=null;networkState=1;
    events=new Map<string,()=>void>();
    addEventListener=(name:string,callback:()=>void)=>{this.events.set(name,callback);};
    load=vi.fn();removeAttribute=vi.fn();
    play=vi.fn(()=>{this.paused=false;this.ended=false;return Promise.resolve();});
    pause=vi.fn(()=>{this.paused=true;});
    constructor(readonly src:string){media.push(this);}
  }
  vi.stubGlobal('Audio',FakeAudio);
  vi.stubGlobal('window',{AudioContext:FakeContext,addEventListener:add,setInterval:interval,clearInterval});
  const visibility={hidden:false,addEventListener:add};vi.stubGlobal('document',visibility);
  const activation={isActive:true};  vi.stubGlobal('navigator',{userActivation:activation,onLine:true});
  vi.stubGlobal('localStorage',{getItem:()=>null});
  const {AudioManager}=await import('../src/audio/AudioManager');
  return {audio:AudioManager.getInstance(),handlers,instances,add,interval,activation,media,visibility};
}
describe('Audio activation in the browser gesture',()=>{
  it('starts the Play-gated menu song inside its click even while Web Audio is resuming',async()=>{
    const {audio,handlers,media,instances}=await setup(true);
    handlers.get('pointerdown')!({isTrusted:true});expect(instances[0].state).toBe('suspended');
    audio.startMenuBGM(true);expect(media).toHaveLength(1);expect(media[0].play).toHaveBeenCalledOnce();
    audio.stopBGM();
  });
  it('loops the attached menu song after a gesture, keeps it across menu pages, and stops for a stage',async()=>{
    const {audio,handlers,media,interval}=await setup();
    audio.startMenuBGM();expect(media).toHaveLength(0);
    handlers.get('pointerdown')!({isTrusted:true});
    expect(media).toHaveLength(1);expect(media[0].src).toBe('/audio/menu1.mp3');expect(media[0].loop).toBe(true);
    await Promise.resolve();await Promise.resolve();
    media[0].currentTime=12;audio.startMenuBGM();
    expect(media[0].play).toHaveBeenCalledTimes(1);expect(media[0].currentTime).toBe(12);
    audio.setBGMVolume(.35);expect(media[0].volume).toBeCloseTo(.35*AUDIO_MIX.menuMusic);
    audio.setMuted(true);expect(media[0].paused).toBe(true);
    audio.setMuted(false);expect(media[0].paused).toBe(false);
    audio.startBGM('arcade_rush');expect(media[0].paused).toBe(true);expect(media[0].currentTime).toBe(0);expect(interval.mock.calls.filter(call=>(call as unknown[])[1]===25)).toHaveLength(1);
    audio.startMenuBGM();audio.stopBGM();expect(media[0].paused).toBe(true);
  });
  it('retries denied menu playback on a later gesture and never starts it after leaving the menu',async()=>{
    const {audio,handlers,media}=await setup();
    audio.startMenuBGM();handlers.get('pointerdown')!({isTrusted:true});
    await Promise.resolve();await Promise.resolve();
    media[0].paused=true;media[0].play.mockRejectedValueOnce(new Error('autoplay denied'));
    handlers.get('keydown')!({isTrusted:true});await Promise.resolve();await Promise.resolve();await Promise.resolve();
    handlers.get('pointerdown')!({isTrusted:true});expect(media[0].play).toHaveBeenCalledTimes(3);
    audio.stopMenuBGM();await Promise.resolve();await Promise.resolve();
    handlers.get('keydown')!({isTrusted:true});expect(media[0].play).toHaveBeenCalledTimes(3);expect(media[0].paused).toBe(true);
  });
  it('creates audio inside the first trusted gesture and remembers music requested before it',async()=>{
    const {audio,handlers,instances,add,activation}=await setup();
    audio.playClick();audio.startBGM('arcade_rush');audio.updateRoll(8);
    expect(instances).toHaveLength(0);
    handlers.get('keydown')!({isTrusted:false});expect(instances).toHaveLength(0);
    activation.isActive=false;handlers.get('keydown')!({isTrusted:true});expect(instances).toHaveLength(0);
    activation.isActive=true;
    handlers.get('pointerdown')!({isTrusted:true});
    expect(instances).toHaveLength(1);expect(instances[0].resume).not.toHaveBeenCalled();
    expect(add.mock.calls.filter(call=>['pointerdown','keydown'].includes((call as unknown[])[0] as string)).every(call=>(call as unknown[])[2]&&((call as unknown[])[2] as {capture:boolean}).capture)).toBe(true);
    const scheduled=instances[0].createOscillator.mock.calls.length;
    audio.playClick();expect(instances[0].createOscillator).toHaveBeenCalledTimes(scheduled+1);
    audio.stopBGM();
  });
  it('never resumes from rendering, delayed stage loading or a sound effect, and retries a denied resume on a later gesture',async()=>{
    const {audio,handlers,instances}=await setup(true);
    handlers.get('pointerdown')!({isTrusted:true});
    const ctx=instances[0];expect(ctx.resume).toHaveBeenCalledTimes(1);
    await Promise.resolve();await Promise.resolve();await Promise.resolve();
    ctx.resume.mockRejectedValueOnce(new Error('activation denied'));
    handlers.get('keydown')!({isTrusted:true});
    await Promise.resolve();await Promise.resolve();await Promise.resolve();
    const count=ctx.resume.mock.calls.length;
    audio.playClick();audio.startBGM();for(let i=0;i<20;i++)audio.updateRoll(12);
    expect(ctx.resume).toHaveBeenCalledTimes(count);expect(ctx.createOscillator).not.toHaveBeenCalled();
    ctx.resume.mockImplementationOnce(()=>{ctx.state='running';return Promise.resolve();});
    handlers.get('pointerdown')!({isTrusted:true});
    expect(ctx.resume).toHaveBeenCalledTimes(count+1);audio.stopBGM();
  });
});


describe('menu music recovery',()=>{
  it('resumes automatically when returning from a hidden tab after unlocking audio',async()=>{
    const {audio,handlers,media,visibility}=await setup();
    audio.startMenuBGM();handlers.get('pointerdown')!({isTrusted:true});
    await Promise.resolve();await Promise.resolve();
    media[0].currentTime=90;visibility.hidden=true;handlers.get('visibilitychange')!({isTrusted:false});
    expect(media[0].paused).toBe(true);
    visibility.hidden=false;handlers.get('visibilitychange')!({isTrusted:false});
    expect(media[0].paused).toBe(false);expect(media[0].currentTime).toBe(90);
    audio.stopBGM();
  });
  it.each(['main','minigames'] as const)('restarts and recovers the %s menu track, but stops retrying after leaving menus',async track=>{
    vi.useFakeTimers();
    const {audio,handlers,media}=await setup();
    audio.startMenuBGM(false,track);handlers.get('pointerdown')!({isTrusted:true});
    await Promise.resolve();await Promise.resolve();
    media[0].paused=true;media[0].ended=true;media[0].currentTime=360;
    media[0].events.get('ended')!();expect(media[0].currentTime).toBe(0);expect(media[0].paused).toBe(false);
    await Promise.resolve();await Promise.resolve();
    media[0].paused=true;
    await vi.advanceTimersByTimeAsync(2500);
    expect(media[0].play).toHaveBeenCalledTimes(3);expect(media[0].paused).toBe(false);
    audio.stopMenuBGM();const plays=media[0].play.mock.calls.length;
    await vi.advanceTimersByTimeAsync(60_000);media[0].events.get('ended')!();
    expect(media[0].play).toHaveBeenCalledTimes(plays);
  });
  it('removes the minigames track offline and restores the main menu source when back',async()=>{
    const {audio,handlers,media}=await setup();
    audio.startMenuBGM(false,'minigames');handlers.get('pointerdown')!({isTrusted:true});
    await Promise.resolve();await Promise.resolve();
    expect(media[0].src).toBe('/audio/minigames/menu2.mp3');
    Object.assign(navigator,{onLine:false});
    audio.startMenuBGM(false,'main');
    expect(media[0].paused).toBe(true);
    expect(media[0].removeAttribute).toHaveBeenCalledWith('src');
    expect(media[0].load).toHaveBeenCalled();
    Object.assign(navigator,{onLine:true});
    await audio.prepareMenuMusic('main');
    expect(media[0].removeAttribute).toHaveBeenCalledWith('src');
    audio.stopMenuBGM();
  });

  it('waits while offline and reloads a failed menu source when the browser comes back online',async()=>{
    vi.useFakeTimers();
    const {audio,handlers,media}=await setup();
    audio.startMenuBGM();handlers.get('pointerdown')!({isTrusted:true});
    await Promise.resolve();await Promise.resolve();
    Object.assign(navigator,{onLine:false});
    media[0].paused=true;media[0].error={code:2,message:'Network error'} as MediaError;
    await vi.advanceTimersByTimeAsync(2500);
    expect(media[0].play).toHaveBeenCalledOnce();
    Object.assign(navigator,{onLine:true});
    handlers.get('online')!({isTrusted:false});
    expect(media[0].removeAttribute).toHaveBeenCalledWith('src');
    expect(media[0].load).toHaveBeenCalled();
    expect(media[0].play).toHaveBeenCalledTimes(2);
    audio.stopMenuBGM();
  });
});

describe('menu button feedback',()=>{
 it('coalesces duplicate clicks, releases audio nodes and respects blocked effects',async()=>{
  const {audio,handlers,instances}=await setup();handlers.get('pointerdown')!({isTrusted:true});const ctx=instances[0],before=ctx.createOscillator.mock.calls.length;
  audio.playClick();audio.playClick();expect(ctx.createOscillator).toHaveBeenCalledTimes(before+1);
  const oscillator=ctx.createOscillator.mock.results.at(-1)!.value as any,gain=ctx.createGain.mock.results.at(-1)!.value;
  oscillator.onended();expect(oscillator.disconnect).toHaveBeenCalledOnce();expect(gain.disconnect).toHaveBeenCalledOnce();
  ctx.currentTime=.1;audio.playClick();expect(ctx.createOscillator).toHaveBeenCalledTimes(before+2);
  Object.assign(audio,{effectsBlocked:true});ctx.currentTime=.2;audio.playClick();expect(ctx.createOscillator).toHaveBeenCalledTimes(before+2);
 });
});

it('connects the menu mix on touch release and keeps it through repeated taps',async()=>{
  const {audio,activation,handlers,instances,media}=await setup();
  const connect=vi.fn();
  const source=vi.fn(()=>({connect}));
  Object.assign(window.AudioContext.prototype,{createMediaElementSource:source});
  activation.isActive=false;
  handlers.get('pointerdown')!({isTrusted:true});
  expect(instances).toHaveLength(0);
  activation.isActive=true;
  handlers.get('touchend')!({isTrusted:true});
  audio.setBGMVolume(.5);
  audio.startMenuBGM(true);
  await Promise.resolve();
  const gain=connect.mock.calls[0][0].gain;
  expect(gain.setValueAtTime).toHaveBeenLastCalledWith(.5*AUDIO_MIX.menuMusic,0);
  for(let i=0;i<5;i++)handlers.get('click')!({isTrusted:true});
  expect(source).toHaveBeenCalledOnce();
  expect(media[0].play).toHaveBeenCalledOnce();
  expect(gain.setValueAtTime).toHaveBeenCalledOnce();
  audio.stopBGM();
});
