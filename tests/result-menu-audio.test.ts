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
  expect(menu.volume).toBeCloseTo(0.8*AUDIO_MIX.menuMusic);
  expect(result.pause).not.toHaveBeenCalled();
  expect(result.src).toContain("win.mp3"); expect(result.volume).toBeCloseTo(0.8*AUDIO_MIX.result);
  const back = audio.prepareMenuMusic("main");
  await vi.advanceTimersByTimeAsync(600);
  await back;
  expect(menu.src).toContain("menu1.mp3");
  expect(menu.volume).toBeCloseTo(0.8*AUDIO_MIX.menuMusic);
  audio.stopBGM();
  expect(result.pause).not.toHaveBeenCalled();
});
