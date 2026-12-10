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
