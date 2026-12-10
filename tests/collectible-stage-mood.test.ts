import {afterEach,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {AudioManager} from '../src/audio/AudioManager';
import {MusicCrossfade,type MusicStream} from '../src/audio/MusicCrossfade';
import {artDirection} from '../src/rendering/ArtDirection';
import {BackdropEffects} from '../src/rendering/BackdropEffects';
import {applyBackdropHaze} from '../src/rendering/BackdropHaze';

afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});
function stream(volume=.4):MusicStream{
  return {audio:{volume,pause:vi.fn(),removeAttribute:vi.fn(),load:vi.fn()} as unknown as HTMLAudioElement};
}
describe('Stage music crossfade',()=>{
  it('keeps outgoing audio while buffering, blends only when playback starts and releases retired audio',async()=>{
    vi.useFakeTimers();const old=stream(),current=stream(),complete=vi.fn();
    let ready!:()=>void;const playback=new Promise<void>(resolve=>{ready=resolve;});
    const fade=new MusicCrossfade(old,current,()=>.4,undefined,750,complete);
    fade.start(playback);await vi.advanceTimersByTimeAsync(2000);
    expect(old.audio.volume).toBe(.4);expect(current.audio.volume).toBe(0);expect(old.audio.pause).not.toHaveBeenCalled();
    ready();await vi.advanceTimersByTimeAsync(375);
    expect(old.audio.volume).toBeCloseTo(.2);expect(current.audio.volume).toBeCloseTo(.2);
    await vi.advanceTimersByTimeAsync(375);
    expect(current.audio.volume).toBe(.4);expect(old.audio.pause).toHaveBeenCalledTimes(1);expect(old.audio.removeAttribute).toHaveBeenCalledWith('src');
    expect(complete).toHaveBeenCalledTimes(1);expect(vi.getTimerCount()).toBe(0);
  });
  it('cancels pending fades without reviving old audio after late playback or rejection',async()=>{
    vi.useFakeTimers();const old=stream(),current=stream(),complete=vi.fn();
    let ready!:()=>void;const playback=new Promise<void>(resolve=>{ready=resolve;});
    const fade=new MusicCrossfade(old,current,()=>.4,undefined,750,complete);fade.start(playback);fade.cancel();ready();
    await vi.advanceTimersByTimeAsync(12000);
    expect(old.audio.pause).toHaveBeenCalledTimes(1);expect(complete).not.toHaveBeenCalled();expect(vi.getTimerCount()).toBe(0);
    const failed=new MusicCrossfade(stream(),stream(),()=>.4,undefined,750,complete);failed.start(Promise.reject(new Error('decode')));
    await vi.advanceTimersByTimeAsync(0);expect(complete).toHaveBeenCalledTimes(1);expect(vi.getTimerCount()).toBe(0);
  });
  it('bounds stalled playback and honours volume changes through Web Audio gain',async()=>{
    vi.useFakeTimers();let volume=.4;const old=stream(),current=stream(),complete=vi.fn();
    const gain=(value:number)=>({gain:{value,cancelScheduledValues:vi.fn(),setValueAtTime:vi.fn(function(this:{value:number},next:number){this.value=next;}),setTargetAtTime:vi.fn(function(this:{value:number},next:number){this.value=next;})},disconnect:vi.fn()}) as unknown as GainNode;
    old.gain=gain(.4);current.gain=gain(.4);
    const fade=new MusicCrossfade(old,current,()=>volume,{currentTime:3} as AudioContext,750,complete);fade.start(Promise.resolve());
    await vi.advanceTimersByTimeAsync(375);volume=.2;fade.apply();
    expect(old.gain.gain.value).toBeCloseTo(.1);expect(current.gain.gain.value).toBeCloseTo(.1);expect(current.audio.volume).toBe(1);
    expect(current.gain.gain.setTargetAtTime).toHaveBeenCalled();
    fade.finish();expect(old.gain.disconnect).toHaveBeenCalledTimes(1);expect(current.gain.gain.value).toBe(.2);
    const stalledOld=stream(),stalled=new MusicCrossfade(stalledOld,stream(),()=>.2,undefined,750,complete);
    stalled.start(new Promise(()=>{}));await vi.advanceTimersByTimeAsync(10000);
    expect(stalledOld.audio.pause).toHaveBeenCalledTimes(1);expect(vi.getTimerCount()).toBe(0);
  });
  it('integrates E4 → E5 → E6, reuses music on retries and cancels both streams on exit',async()=>{
    vi.useFakeTimers();const instances:FakeAudio[]=[];
    class FakeAudio{
      volume=0;loop=false;preload='';readyState=4;paused=true;currentTime=0;
      play=vi.fn(async()=>{this.paused=false;});pause=vi.fn(()=>{this.paused=true;});
      load=vi.fn();removeAttribute=vi.fn();addEventListener=vi.fn();
      constructor(readonly src:string){instances.push(this);}
    }
    vi.stubGlobal('Audio',FakeAudio);vi.stubGlobal('document',{hidden:false});vi.stubGlobal('localStorage',{setItem:vi.fn()});
    const audio=Object.assign(Object.create(AudioManager.prototype),{bgmIntervalId:null,currentTrackId:'',audioUnlocked:true,isMuted:false,bgmVolume:.8,sfxVolume:.8}) as AudioManager;
    audio.startBGM('level_1_1');instances[0].currentTime=21;
    audio.startBGM('level_1_1',false,750);expect(instances).toHaveLength(1);expect(instances[0].currentTime).toBe(21);
    audio.startBGM('stage_collectibles',false,750);await vi.advanceTimersByTimeAsync(375);
    expect(instances[0].paused).toBe(false);expect(instances[1].src).toContain('levels/E5.mp3');expect(instances[1].volume).toBeCloseTo(.2);
    audio.setBGMVolume(.4);expect(instances[1].volume).toBeCloseTo(.1);await vi.advanceTimersByTimeAsync(375);
    expect(instances[0].paused).toBe(true);audio.startBGM('stage_collectibles',false,750);expect(instances).toHaveLength(2);
    audio.startBGM('level_1_1',false,750);await vi.advanceTimersByTimeAsync(100);audio.stopBGM();
    await vi.advanceTimersByTimeAsync(12000);expect(instances.every(instance=>instance.paused)).toBe(true);expect(vi.getTimerCount()).toBe(0);
  });
});

describe('Collectible stage backdrop',()=>{
  it('keeps constant angular speed for multiple full turns at both 30 and 60 FPS',()=>{
    const thirty=new BackdropEffects(),sixty=new BackdropEffects();
    for(const effect of [thirty,sixty])effect.configure(artDirection(1,1),5);
    for(let second=1;second<=80;second++){
      for(let frame=0;frame<30;frame++)thirty.update(1/30);
      for(let frame=0;frame<60;frame++)sixty.update(1/60);
      const a=thirty.uniforms.collectibleSkyRotation.value,b=sixty.uniforms.collectibleSkyRotation.value;
      expect(a.x).toBeCloseTo(Math.cos(second*.18),10);expect(a.y).toBeCloseTo(Math.sin(second*.18),10);
      expect(a.distanceTo(b)).toBeLessThan(1e-10);
      expect(thirty.uniforms.collectibleSkyAmount.value).toBe(.3);
    }
  });
  it('applies E5 colour in all worlds including interiors, removing it in E6 and dark stages',()=>{
    const effects=new BackdropEffects();
    for(let world=1;world<=8;world++)for(let level=1;level<=4;level++){
      const art=artDirection(world,level);effects.configure(art,5);expect(effects.uniforms.collectibleSkyAmount.value).toBe(.3);
      effects.configure(art,6);expect(effects.uniforms.collectibleSkyAmount.value).toBe(0);
    }
    effects.configure({...artDirection(1,1),dark:true},5);expect(effects.uniforms.collectibleSkyAmount.value).toBe(0);
  });
  it('reuses uniforms, animates gently and leaves low quality and reduced motion stationary',()=>{
    const effects=new BackdropEffects(),rotation=effects.uniforms.collectibleSkyRotation.value;
    effects.configure(artDirection(1,1),5);for(let i=0;i<60;i++)effects.update(1/60);
    expect(rotation.y).toBeGreaterThan(.1);expect(rotation.length()).toBeCloseTo(1);
    const before=rotation.clone();effects.setQuality('low');effects.update(1);expect(rotation.equals(before)).toBe(true);
    expect(effects.uniforms.collectibleSkyAmount.value).toBe(.1);
    effects.setQuality('high');effects.setIntensity(.3);effects.update(1);expect(rotation.equals(before)).toBe(true);
    expect(effects.uniforms.collectibleSkyRotation.value).toBe(rotation);
  });
  it('uses the existing backdrop shader with no new textures, shader variants or mesh layers',()=>{
    const effects=new BackdropEffects(),material=new THREE.MeshBasicMaterial({fog:false});
    applyBackdropHaze(material,{value:new THREE.Color()},{value:.5},effects);
    const shader={uniforms:{},vertexShader:THREE.ShaderLib.basic.vertexShader,fragmentShader:THREE.ShaderLib.basic.fragmentShader} as Parameters<THREE.Material['onBeforeCompile']>[0];
    material.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
    expect(shader.uniforms.collectibleSkyAmount).toBe(effects.uniforms.collectibleSkyAmount);
    expect(shader.fragmentShader).toContain('festiveWeights');
    const version=material.version,key=material.customProgramCacheKey();
    for(const stage of [4,5,6]){effects.configure(artDirection(7,3),stage);expect(material.version).toBe(version);expect(material.customProgramCacheKey()).toBe(key);}
    expect(Object.values(effects.uniforms).some(uniform=>uniform.value instanceof THREE.Texture)).toBe(false);material.dispose();
  });
});
