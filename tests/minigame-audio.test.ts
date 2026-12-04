import { expect, it, vi } from "vitest";
import { AudioManager } from "../src/audio/AudioManager";
it("keeps palm impact neutral and plays the verdict only when requested", () => {
  const note = vi.fn();
  const audio = Object.assign(Object.create(AudioManager.prototype), {
    initContext: () => ({ currentTime: 0 }),
    sfxGain: {},
    effectsBlocked: false,
    note,
  }) as AudioManager;
  audio.playCardSlapImpact();
  expect(note).toHaveBeenCalledTimes(1);
  expect(note.mock.calls[0][0]).toBe(155);
  audio.playCardSlapResult(true);
  expect(note).toHaveBeenCalledTimes(3);
});
it("uses distinct slap cues and player/rival gathering cues on the effects bus", () => {
  const audio = Object.create(AudioManager.prototype) as any,
    note = vi.fn(),
    bus = {};
  Object.assign(audio, {
    initContext: () => ({ currentTime: 2 }),
    sfxGain: bus,
    note,
    effectsBlocked: false,
  });
  audio.playCardSlap(true);
  const good = note.mock.calls.map((c) => c[0]);
  expect(note).toHaveBeenCalledTimes(3);
  expect(note.mock.calls.every((c) => c[5] === bus)).toBe(true);
  note.mockClear();
  audio.playCardSlap(false);
  expect(note.mock.calls.map((c) => c[0])).not.toEqual(good);
  note.mockClear();
  audio.playCardGather(true);
  const player = note.mock.calls.map((c) => c[0]);
  note.mockClear();
  audio.playCardGather(false);
  expect(note.mock.calls.map((c) => c[0])).not.toEqual(player);
  note.mockClear();
  audio.effectsBlocked = true;
  audio.playCardSlap(true);
  audio.playCardGather(false);
  expect(note).not.toHaveBeenCalled();
});
it("reuses explosion noise, routes it to effects and disconnects the finished nodes", () => {
  const source = {
    buffer: null,
    connect: vi.fn(),
    disconnect: vi.fn(),
    start: vi.fn(),
    onended: null as null | (() => void),
  };
  const parameter = {
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  };
  const filter = {
    type: "",
    frequency: parameter,
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
  const gain = { gain: parameter, connect: vi.fn(), disconnect: vi.fn() };
  const createBuffer = vi.fn(() => ({
    getChannelData: () => new Float32Array(280),
  }));
  const bus = {},
    note = vi.fn();
  const ctx = {
    sampleRate: 1000,
    currentTime: 1,
    createBuffer,
    createBufferSource: () => source,
    createBiquadFilter: () => filter,
    createGain: () => gain,
  };
  const audio = Object.assign(Object.create(AudioManager.prototype), {
    initContext: () => ctx,
    sfxGain: bus,
    note,
    effectsBlocked: false,
    isMuted: false,
  }) as AudioManager;
  audio.playBombExplosion();
  audio.playBombExplosion();
  expect(createBuffer).toHaveBeenCalledTimes(1);
  expect(source.start).toHaveBeenCalledTimes(2);
  expect(gain.connect).toHaveBeenCalledWith(bus);
  source.onended!();
  expect(source.disconnect).toHaveBeenCalled();
  expect(filter.disconnect).toHaveBeenCalled();
  expect(gain.disconnect).toHaveBeenCalled();
  Object.assign(audio, { effectsBlocked: true });
  audio.playBombExplosion();
  expect(source.start).toHaveBeenCalledTimes(2);
});
