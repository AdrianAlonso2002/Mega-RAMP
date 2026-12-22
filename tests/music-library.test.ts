import { AUDIO_MIX } from "../src/audio/AudioMix";
vi.mock('virtual:music-files',()=>({default:['/audio/menu1.mp3','/audio/levels/Nueva%20canci%C3%B3n.mp3']}));
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("../src/config/music.json", () => ({
  default: {
    levels: { "M1-N1": "/audio/levels/example.mp3" },
    specialStages:{collectibles:'/audio/levels/E5.mp3'},
    minigames: {
      sota: "/audio/minigames/sota.mp3",
      bombas: null,
      buscados: null,
    },
  },
}));
import { availableMusicFiles,musicFileForId,musicIdForStage } from "../src/audio/MusicLibrary";
import { soundFromId } from "../src/audio/LevelSound";
import { AudioManager } from "../src/audio/AudioManager";
afterEach(() => vi.unstubAllGlobals());
describe("Assigned music", () => {
  it('uses the collectible theme only in E5 and preserves explicit editor choices and legacy fallback',()=>{
    for(let world=1;world<=8;world++)for(let level=1;level<=4;level++){
      expect(musicIdForStage({world,level,stage:5,musicTrack:'jungle_groove'})).toBe('stage_collectibles');
      for(const stage of [4,6])expect(musicIdForStage({world,level,stage})).toBe(`level_${world}_${level}`);
    }
    expect(musicFileForId('stage_collectibles')).toBe('/audio/levels/E5.mp3');
    expect(musicIdForStage({world:1,level:1,stage:5,musicTrack:'file:/audio/menu1.mp3'})).toBe('file:/audio/menu1.mp3');
    expect(musicIdForStage({world:1,level:1,stage:5,musicTrack:'sky_waltz',properties:{musicOverride:true}})).toBe('sky_waltz');
    expect(musicIdForStage({world:8,level:4,stage:6,musicTrack:'sky_waltz'})).toBe('sky_waltz');
  });
  it("resolves level and minigame assignments with synthesized fallback", () => {
    expect(musicFileForId("level_1_1")).toBe("/audio/levels/example.mp3");
    expect(musicFileForId("mini_sota")).toBe("/audio/minigames/sota.mp3");
    expect(musicFileForId("level_8_4")).toBeNull();
    expect(availableMusicFiles()).toContain('/audio/levels/Nueva%20canci%C3%B3n.mp3');
    expect(musicFileForId('file:/audio/levels/Nueva%20canci%C3%B3n.mp3')).toBe('/audio/levels/Nueva%20canci%C3%B3n.mp3');
    expect(musicFileForId('file:https://other.example/music.mp3')).toBeNull();
    const profiles = ["sota", "bombas", "buscados"].map((id) =>
      soundFromId("mini_" + id)!,
    );
    expect(profiles.every((p) => p.melody.length === 32)).toBe(true);
    expect(new Set(profiles.map((p) => p.bpm)).size).toBe(3);
  });
  it.each([0,17])('handles a late level download at playback position %i',async(position)=>{
    const audio = {
      src: '/audio/levels/example.mp3', currentTime: position, readyState: position ? 4 : 0,
      paused: false, volume: 0, play: vi.fn(async()=>{}),
    };
    vi.stubGlobal('navigator',{onLine:true});
    vi.stubGlobal('document',{hidden:false});
    vi.stubGlobal('fetch',vi.fn(async()=>new Response('audio')));
    vi.stubGlobal('URL',Object.assign(class extends URL {},{createObjectURL:()=> 'blob:ready'}));
    const manager=Object.assign(Object.create(AudioManager.prototype),{
      assignedAudio:audio,currentTrackId:'level_1_1',audioUnlocked:true,isMuted:false,
      bgmVolume:.5,cachedMusicSources:new Map(),musicPrecache:new Map(),
    }) as AudioManager;
    await manager.precacheLevelMusic(1,1);
    if(position===0){
      expect(audio.src).toBe('blob:ready');
      expect(audio.play).toHaveBeenCalledOnce();
      expect(audio.volume).toBeCloseTo(.5*AUDIO_MIX.levelMusic);
    }else{
      manager.startBGM('level_1_1',false,750);
      expect(audio.src).toBe('/audio/levels/example.mp3');
      expect(audio.currentTime).toBe(17);
      expect(audio.play).not.toHaveBeenCalled();
    }
  });

  it.each(['error','waiting'])('resumes cached music from the current position after %s',async(event)=>{
    const listeners=new Map<string,()=>void>();
    let active!: TestAudio;
    class TestAudio {
      currentTime=0; readyState=1; paused=false; volume=0; loop=false; preload='';
      play=vi.fn(async()=>{});
      constructor(public src:string){active=this;}
      addEventListener(name:string,handler:()=>void){listeners.set(name,handler);}
    }
    vi.useFakeTimers();
    try {
      vi.stubGlobal('Audio',TestAudio);
      vi.stubGlobal('navigator',{onLine:true});
      vi.stubGlobal('document',{hidden:false});
      const sources=new Map<string,string>();
      const manager=Object.assign(Object.create(AudioManager.prototype),{
        bgmIntervalId:null,audioUnlocked:true,isMuted:false,bgmVolume:.5,cachedMusicSources:sources,
      }) as AudioManager;
      manager.startBGM('level_1_1');
      await Promise.resolve();
      active.currentTime=37;
      sources.set('/audio/levels/example.mp3','blob:ready');
      listeners.get(event)!();
      await vi.advanceTimersByTimeAsync(3500);
      expect(active.src).toBe('blob:ready');
      expect(active.currentTime).toBe(37);
      expect(active.play).toHaveBeenCalledTimes(2);
    } finally {vi.useRealTimers();}
  });

  it('downloads the level and E5 streams into a reusable offline source',async()=>{
    const instances:FakeOfflineAudio[]=[];
    class FakeOfflineAudio {
      loop=false;preload='';volume=1;paused=true;readyState=0;currentTime=0;
      play=vi.fn(async()=>{this.paused=false;});pause=vi.fn(()=>{this.paused=true;});
      load=vi.fn();removeAttribute=vi.fn();addEventListener=vi.fn();
      constructor(readonly src:string){instances.push(this);}
    }
    vi.stubGlobal('Audio',FakeOfflineAudio);
    vi.stubGlobal('navigator',{onLine:true});
    vi.stubGlobal('document',{hidden:false});
    vi.stubGlobal('window',{setInterval:vi.fn(()=>1),clearInterval:vi.fn()});
    vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,blob:async()=>new Blob(['audio'])})));
    vi.stubGlobal('URL',{createObjectURL:vi.fn((blob:Blob)=>`blob:cached-${blob.size}`),revokeObjectURL:vi.fn()});
    const manager=Object.assign(Object.create(AudioManager.prototype),{
      currentTrackId:'level_1_1',bgmIntervalId:null,audioUnlocked:true,isMuted:false,bgmVolume:.5,
      cachedMusicSources:new Map(),musicPrecache:new Map(),menuRecoveryDelay:1000,menuRequested:false,
    }) as AudioManager;
    await manager.precacheLevelMusic(1,1);
    expect(fetch).toHaveBeenCalledTimes(2);
    manager.startBGM('level_1_1');
    expect(instances).toHaveLength(1);
    Object.assign(manager,{failedFileTrack:'stage_collectibles'});
    Object.assign(navigator,{onLine:false});
    manager.startBGM('stage_collectibles');
    expect(instances).toHaveLength(2);
    expect(instances.at(-1)?.src).toBe('blob:cached-5');
    expect(instances.at(-1)?.play).toHaveBeenCalledOnce();
    expect(manager.getCurrentBGMTrack()).toBe('stage_collectibles');
    manager.startBGM('level_1_1');
    expect(instances).toHaveLength(3);
    expect(instances.at(-1)?.src).toBe('blob:cached-5');
    expect(manager.getCurrentBGMTrack()).toBe('level_1_1');
  });

  it("loops one assigned stream, reuses it across stages and releases it on exit", async () => {
    const instances: FakeAudio[] = [];
    class FakeAudio {
      loop = false;
      preload = "";
      volume = 0;
      paused = true;
      readyState = 4;
      currentTime = 0;
      play = vi.fn(async () => {
        this.paused = false;
      });
      pause = vi.fn(() => {
        this.paused = true;
      });
      load = vi.fn();
      removeAttribute = vi.fn();
      addEventListener = vi.fn();
      constructor(readonly src: string) {
        instances.push(this);
      }
    }
    vi.stubGlobal("Audio", FakeAudio);
    vi.stubGlobal("document", { hidden: false });
    vi.stubGlobal("window", {
      setInterval: vi.fn(() => 1),
      clearInterval: vi.fn(),
    });
    vi.stubGlobal("localStorage", { setItem: vi.fn() });
    const a = Object.assign(Object.create(AudioManager.prototype), {
      currentTrackId: "jungle_groove",
      bgmIntervalId: null,
      audioUnlocked: true,
      isMuted: false,
      bgmVolume: 0.5,
    }) as AudioManager;
    a.startMinigame("sota");
    await Promise.resolve();
    expect(instances[0].src).toContain("audio/minigames/sota.mp3");
    expect(instances[0].loop).toBe(true);
    expect(instances[0].play).toHaveBeenCalledTimes(1);
    a.startMinigame("sota");
    expect(instances).toHaveLength(1);
    a.setBGMVolume(0.3);
    expect(instances[0].volume).toBeCloseTo(0.3*AUDIO_MIX.minigameMusic);
    a.startMenuBGM(true);
    expect(instances[0].pause).toHaveBeenCalled();
    expect(instances[0].removeAttribute).toHaveBeenCalledWith("src");
    expect(instances[0].load).toHaveBeenCalled();
    expect(instances[1].src).toContain("audio/menu1.mp3");
    expect(instances[1].volume).toBeCloseTo(0.3*AUDIO_MIX.menuMusic);
    a.stopBGM();
  });
});
