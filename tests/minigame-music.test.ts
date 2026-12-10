import {readFileSync,existsSync} from 'node:fs';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {AudioManager} from '../src/audio/AudioManager';
import {musicFileForId} from '../src/audio/MusicLibrary';
import {AUDIO_MIX} from '../src/audio/AudioMix';

afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();vi.restoreAllMocks();});

function audioRig(){
  let resolvePlay!:()=>void,rejectPlay!:(reason:Error)=>void;
  const pending=new Promise<void>((resolve,reject)=>{resolvePlay=resolve;rejectPlay=reject;});
  const instances:Media[]=[];
  class Media {
    paused=true;readyState=0;loop=false;volume=0;preload='';
    play=vi.fn(()=>pending.then(()=>{this.paused=false;this.readyState=4;}));
    pause=vi.fn(()=>{this.paused=true;});removeAttribute=vi.fn();load=vi.fn();addEventListener=vi.fn();
    constructor(readonly src:string){instances.push(this);}
  }
  vi.stubGlobal('Audio',Media);vi.stubGlobal('document',{hidden:false});
  const audio=Object.assign(Object.create(AudioManager.prototype),{bgmIntervalId:null,audioUnlocked:true,isMuted:false,bgmVolume:.5}) as AudioManager;
  return {audio,instances,resolvePlay,rejectPlay};
}

describe('Minigame music readiness',()=>{
  it('balances all minigame streams and effects through Web Audio and restores the normal mix on exit',async()=>{
    for(const game of ['sota','bombas','buscados'] as const){
      const {audio,instances,resolvePlay}=audioRig(),source={connect:vi.fn(),disconnect:vi.fn()},
        musicGain={gain:{setValueAtTime:vi.fn()},connect:vi.fn(),disconnect:vi.fn()},
        effects={gain:{setValueAtTime:vi.fn()}},
        ctx={currentTime:1,createGain:()=>musicGain,createMediaElementSource:vi.fn(()=>source)};
      vi.stubGlobal('localStorage',{setItem:vi.fn()});
      Object.assign(audio,{ctx,masterGain:{},sfxGain:effects,sfxVolume:.8});
      const ready=audio.prepareMinigameMusic(game);resolvePlay();await ready;
      expect(instances[0].volume).toBe(1);
      expect(musicGain.gain.setValueAtTime).toHaveBeenLastCalledWith(.5*AUDIO_MIX.minigameMusic,1);
      expect(effects.gain.setValueAtTime).toHaveBeenLastCalledWith(.8*.9,1);
      await audio.prepareMinigameMusic(game);expect(ctx.createMediaElementSource).toHaveBeenCalledTimes(1);
      audio.setBGMVolume(.4);expect(musicGain.gain.setValueAtTime).toHaveBeenLastCalledWith(.4*AUDIO_MIX.minigameMusic,1);
      audio.setSFXVolume(.6);expect(effects.gain.setValueAtTime).toHaveBeenLastCalledWith(.6*.9,1);
      audio.stopBGM();expect(source.disconnect).toHaveBeenCalled();expect(musicGain.disconnect).toHaveBeenCalled();
      expect(effects.gain.setValueAtTime).toHaveBeenLastCalledWith(.6*AUDIO_MIX.gameEffects,1);
    }
  });
  it('assigns the three supplied files and verifies that they exist',()=>{
    const config=JSON.parse(readFileSync('src/config/music.json','utf8'));
    for(const [index,game]of ['sota','bombas','buscados'].entries()){
      const path=`/audio/minigames/minijuego${index+1}.mp3`;
      expect(config.minigames[game]).toBe(path);
      expect(musicFileForId(`mini_${game}`)).toBe(path);
      expect(existsSync(`public${path}`)).toBe(true);
    }
  });
  it('stops menu playback and waits for actual playback rather than file assignment',async()=>{
    const {audio,instances,resolvePlay}=audioRig(),menu={pause:vi.fn()};
    Object.assign(audio,{menuAudio:menu,menuRequested:true});
    let ready=false;const preparation=audio.prepareMinigameMusic('sota').then(()=>{ready=true;});
    await Promise.resolve();
    expect(menu.pause).toHaveBeenCalled();expect(ready).toBe(false);
    expect(instances).toHaveLength(1);expect(instances[0].loop).toBe(true);
    expect(instances[0].play).toHaveBeenCalledTimes(1);
    resolvePlay();await preparation;expect(ready).toBe(true);
    await audio.prepareMinigameMusic('sota');
    expect(instances).toHaveLength(1);expect(instances[0].play).toHaveBeenCalledTimes(1);
    audio.stopBGM();
  });
  it('cancels the readiness wait without reviving an obsolete track',async()=>{
    const {audio,rejectPlay}=audioRig(),controller=new AbortController();
    const ready=audio.prepareMinigameMusic('bombas',controller.signal);
    const start=vi.spyOn(audio,'startBGM');controller.abort();await ready;
    rejectPlay(new Error('aborted'));await Promise.resolve();await Promise.resolve();
    expect(start).not.toHaveBeenCalled();audio.stopBGM();
  });
  it('falls back after a failed stream instead of leaving clouds stuck',async()=>{
    const {audio,rejectPlay}=audioRig();
    const ready=audio.prepareMinigameMusic('buscados');
    const start=vi.spyOn(audio,'startBGM').mockImplementation(()=>{});
    rejectPlay(new Error('decode failed'));await ready;
    expect(start).toHaveBeenCalledWith('mini_buscados',true);audio.stopBGM();
  });
  it('respects muted audio without waiting for sound',async()=>{
    const {audio,instances}=audioRig();Object.assign(audio,{isMuted:true});
    await audio.prepareMinigameMusic('sota');
    expect(instances[0].play).not.toHaveBeenCalled();audio.stopBGM();
  });
  it('bounds a stalled stream and ignores its eventual late rejection',async()=>{
    vi.useFakeTimers();const {audio,rejectPlay}=audioRig();
    let done=false;const ready=audio.prepareMinigameMusic('sota').then(()=>{done=true;});
    const start=vi.spyOn(audio,'startBGM').mockImplementation(()=>{});
    await vi.advanceTimersByTimeAsync(14999);expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);await ready;expect(start).toHaveBeenCalledTimes(1);
    rejectPlay(new Error('late failure'));await vi.advanceTimersByTimeAsync(0);
    expect(start).toHaveBeenCalledTimes(1);audio.stopBGM();
  });
});
