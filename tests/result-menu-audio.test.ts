import { AUDIO_MIX } from "../src/audio/AudioMix";
import { afterEach, it, expect, vi } from "vitest";
import { ResultAudio } from "../src/audio/ResultAudio";
import { AudioManager } from "../src/audio/AudioManager";
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
function media() {
  const instances: FakeAudio[] = [];
  class FakeAudio extends EventTarget {
    src = "";
    paused = true;
    loop = false;
    volume = 1;
    muted = false;
    preload = "";
    currentTime = 0;
    readyState = 4;
    ended = false;
    constructor(src = "") {
      super();
      this.src = src;
      instances.push(this);
    }
    play = vi.fn(async () => {
      this.paused = false;
      this.dispatchEvent(new Event('playing'));
    });
    pause = vi.fn(() => {
      this.paused = true;
    });
    load = vi.fn();
    removeAttribute = vi.fn((name: string) => {
      if (name === "src") this.src = "";
    });
  }
  vi.stubGlobal("Audio", FakeAudio);
  return instances;
}
it("finishes every result across BGM changes and releases its stream before reusing the channel", async () => {
  const streams = media(),
    channel = new ResultAudio();
  channel.setVolume(0.6);
  channel.play("win");
  await Promise.resolve();
  expect(streams).toHaveLength(1);
  expect(streams[0].src).toContain("win.mp3");
  expect(streams[0].loop).toBe(false);
  channel.play("lose");
  expect(streams[0].src).toContain("win.mp3");
  expect(streams[0].pause).not.toHaveBeenCalled();
  streams[0].paused = true;
  streams[0].dispatchEvent(new Event("ended"));
  await Promise.resolve();
  expect(streams[0].src).toContain("lose.mp3");
  channel.setVolume(0.3);
  expect(streams[0].volume).toBe(0.3);
  channel.setMuted(true);
  expect(streams[0].muted).toBe(true);
  streams[0].dispatchEvent(new Event("ended"));
  expect(streams[0].removeAttribute).toHaveBeenCalledWith("src");
  expect(streams).toHaveLength(1);
});
it("uses menu2 only in the minigame hub and waits for both fades without interrupting result audio", async () => {
  vi.useFakeTimers({
    toFake: [
      "setTimeout",
      "clearTimeout",
      "setInterval",
      "clearInterval",
      "performance",
    ],
  });
  const streams = media();
  vi.stubGlobal("window", { setInterval, clearInterval });
  vi.stubGlobal("document", { hidden: false });
  const audio = Object.assign(Object.create(AudioManager.prototype), {
    audioUnlocked: true,
    isMuted: false,
    bgmVolume: 0.8,
    sfxVolume: 0.8,
    ctx: { state: "running" },
    menuTrack: "main",
    menuLevel: 1,
    bgmIntervalId: null,
    currentTrackId: "",
    menuRequested: false,
    menuPlayPending: false,
  }) as AudioManager;
  audio.startMenuBGM(true);
  await Promise.resolve();
  await Promise.resolve();
  audio.playResult("win");
  await Promise.resolve();
  const result = streams.find((a) => a.src.endsWith("win.mp3"))!,
    menu = streams.find((a) => a.src.endsWith("menu1.mp3"))!;
  const toHub = audio.prepareMenuMusic("minigames");
  let ready = false;
  void toHub.then(() => (ready = true));
  await vi.advanceTimersByTimeAsync(200);
  expect(ready).toBe(false);
  await vi.advanceTimersByTimeAsync(400);
  await toHub;
  expect(menu.src).toContain("minigames/menu2.mp3");
  expect(menu.paused).toBe(false);
  expect(menu.volume).toBeCloseTo(0.8*AUDIO_MIX.menuMusic*.72);
  expect(result.pause).not.toHaveBeenCalled();
  expect(result.src).toContain("win.mp3"); expect(result.volume).toBeCloseTo(0.8*AUDIO_MIX.result);
  const back = audio.prepareMenuMusic("main");
  await vi.advanceTimersByTimeAsync(600);
  await back;
  expect(menu.src).toContain("menu1.mp3");
  expect(menu.volume).toBeCloseTo(0.8*AUDIO_MIX.menuMusic*.72);
  audio.stopBGM();
  expect(result.pause).not.toHaveBeenCalled();
});

it('gently ducks a playing result, keeps the new volume preference, and restores after the queued results end',async()=>{
  vi.useFakeTimers({toFake:['setInterval','clearInterval','setTimeout','clearTimeout','performance']});
  const streams=media();vi.stubGlobal('document',{hidden:false});
  const audio=Object.assign(Object.create(AudioManager.prototype),{audioUnlocked:true,isMuted:false,bgmVolume:.8,sfxVolume:.8,menuLevel:1,minigameMix:false});
  const menu=new Audio(),assigned=new Audio();audio.menuAudio=menu;audio.assignedAudio=assigned;audio.applyMenuVolume();audio.applyAssignedVolume();
  audio.playResult('win');await vi.advanceTimersByTimeAsync(100);
  expect(menu.volume).toBeLessThan(.8*AUDIO_MIX.menuMusic);expect(menu.volume).toBeGreaterThan(.8*AUDIO_MIX.menuMusic*.72);
  await vi.advanceTimersByTimeAsync(100);expect(assigned.volume).toBeCloseTo(.8*AUDIO_MIX.levelMusic*.72);
  audio.setBGMVolume(.4);expect(menu.volume).toBeCloseTo(.4*AUDIO_MIX.menuMusic*.72);
  const result=streams.find(a=>a.src.endsWith('win.mp3'))!;
  audio.playResult('lose');result.dispatchEvent(new Event('ended'));await vi.advanceTimersByTimeAsync(1000);
  expect(menu.volume).toBeCloseTo(.4*AUDIO_MIX.menuMusic*.72);expect(result.src).toContain('lose.mp3');
  result.paused=true;result.dispatchEvent(new Event('ended'));await vi.advanceTimersByTimeAsync(450);
  expect(menu.volume).toBeGreaterThan(.4*AUDIO_MIX.menuMusic*.72);expect(menu.volume).toBeLessThan(.4*AUDIO_MIX.menuMusic);
  await vi.advanceTimersByTimeAsync(500);expect(menu.volume).toBeCloseTo(.4*AUDIO_MIX.menuMusic);expect(assigned.volume).toBeCloseTo(.4*AUDIO_MIX.levelMusic);
  expect(audio.getBGMVolume()).toBe(.4);expect(vi.getTimerCount()).toBe(0);
});

it('does not duck a blocked result and releases ducking on an audio error or silence',async()=>{
  const streams=media(),audible=vi.fn(),channel=new ResultAudio(audible);
  channel.play('win');expect(audible).toHaveBeenLastCalledWith(true);
  channel.setVolume(0);expect(audible).toHaveBeenLastCalledWith(false);
  channel.setVolume(.5);expect(audible).toHaveBeenLastCalledWith(true);
  channel.setHidden(true);expect(audible).toHaveBeenLastCalledWith(false);
  channel.setHidden(false);await Promise.resolve();await Promise.resolve();
  streams[0].dispatchEvent(new Event('error'));expect(audible).toHaveBeenLastCalledWith(false);
  const blocked=new ResultAudio(audible);audible.mockClear();
  const original=globalThis.Audio;
  vi.stubGlobal('Audio',class extends original {play=vi.fn(()=>Promise.reject(new Error('Autoplay blocked')));});
  blocked.play('lose');await Promise.resolve();await Promise.resolve();expect(audible).not.toHaveBeenCalledWith(true);
});

it('attenuates only the shared music bus when Web Audio is available',async()=>{
  vi.useFakeTimers({toFake:['setInterval','clearInterval','performance']});
  const streams=media(),setValueAtTime=vi.fn(),audio=Object.assign(Object.create(AudioManager.prototype),{
    isMuted:false,bgmVolume:.8,sfxVolume:.8,ctx:{currentTime:3},musicDuckGain:{gain:{setValueAtTime}},
  });
  audio.playResult('win');await vi.advanceTimersByTimeAsync(200);expect(setValueAtTime).toHaveBeenLastCalledWith(.72,3);
  expect(streams[0].volume).toBeCloseTo(.8*AUDIO_MIX.result);
  streams[0].dispatchEvent(new Event('ended'));await vi.advanceTimersByTimeAsync(900);expect(setValueAtTime).toHaveBeenLastCalledWith(1,3);
});
