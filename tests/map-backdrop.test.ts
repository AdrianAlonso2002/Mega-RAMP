import { describe, expect, it, vi } from 'vitest';
import { MapBackdrop } from '../src/ui/MapBackdrop';

class Video extends EventTarget {
  style = { opacity: '' };
  muted = false;
  playsInline = false;
  readyState = 0;
  paused = true;
  requests: { resolve: () => void; reject: () => void }[] = [];
  src = '';
  preload = 'none';
  loads = 0;
  querySelector() { return null; }
  removeAttribute(name: string) { if (name === 'src') this.src = ''; }
  load() { this.loads++; }
  pause() { this.paused = true; }
  play() {
    return new Promise<void>((resolve, reject) => this.requests.push({
      resolve: () => { this.paused = false; resolve(); }, reject: () => reject(new Error('Interrupted')),
    }));
  }
}
function fixture(source: string | null = '/map.mp4') {
  const video = new Video();
  const visibility = Object.assign(new EventTarget(), { hidden: false });
  const backdrop = new MapBackdrop(video as unknown as HTMLVideoElement, visibility as unknown as Document);
  if (source !== null) backdrop.setSource(source);
  return { video, visibility, backdrop };
}
const tick = async () => { await Promise.resolve(); await Promise.resolve(); };

describe('World map video lifecycle', () => {
  it('keeps the video playing while the map is moved or zoomed, without reloading it',async()=>{
    const {video,backdrop}=fixture();video.readyState=2;
    backdrop.setMode(true);video.requests[0].resolve();await tick();
    expect(video.style.opacity).toBe('1');expect(video.paused).toBe(false);
    const pause=vi.spyOn(video,'pause');
    // OverworldMap gestures never reach the video element, so playback continues uninterrupted.
    backdrop.setMode(true);backdrop.setSource('/map.mp4');video.dispatchEvent(new Event('playing'));
    expect(video.requests).toHaveLength(1);expect(video.loads).toBe(1);
    expect(video.paused).toBe(false);expect(video.style.opacity).toBe('1');expect(pause).not.toHaveBeenCalled();
    backdrop.destroy();
  });
  it('does not attach or load the MP4 in static mode, and loads it only once when enabled',()=>{
    const {video,backdrop}=fixture();
    backdrop.setMode(false);
    expect(video.src).toBe('');expect(video.loads).toBe(0);expect(video.requests).toHaveLength(0);
    backdrop.setMode(true);
    expect(video.src).toBe('/map.mp4');expect(video.preload).toBe('auto');
    expect(video.loads).toBe(1);expect(video.requests).toHaveLength(1);
    backdrop.setMode(false);backdrop.setMode(true);expect(video.loads).toBe(1);
    backdrop.destroy();
  });
  it('never attaches a clip when no source is selected for low quality',()=>{
    const {video,backdrop}=fixture(null);
    backdrop.setMode(true);
    expect(video.src).toBe('');expect(video.loads).toBe(0);expect(video.requests).toHaveLength(0);
    expect(video.preload).toBe('none');
    backdrop.setSource('/720.mp4');
    expect(video.src).toBe('/720.mp4');expect(video.loads).toBe(1);expect(video.requests).toHaveLength(1);
    backdrop.setSource(null);
    expect(video.src).toBe('');expect(video.loads).toBe(2);expect(video.paused).toBe(true);
    expect(video.style.opacity).toBe('0');expect(video.requests).toHaveLength(1);
    backdrop.destroy();
  });
  it('switches quality clips on the same video element and hides the stale frame while loading',async()=>{
    const {video,backdrop}=fixture('/720.mp4');video.readyState=2;
    backdrop.setMode(true);video.requests[0].resolve();await tick();
    expect(video.style.opacity).toBe('1');
    backdrop.setSource('/1080.mp4');
    expect(video.src).toBe('/1080.mp4');expect(video.loads).toBe(2);
    expect(video.style.opacity).toBe('0');expect(video.requests).toHaveLength(2);
    video.requests[1].resolve();await tick();
    expect(video.style.opacity).toBe('1');
    backdrop.destroy();
    expect(video.src).toBe('');expect(video.loads).toBe(3);
  });
  it('keeps only the new clip when quality changes mid-request and ignores the old rejection',async()=>{
    const {video,backdrop}=fixture('/720.mp4');video.readyState=2;
    backdrop.setMode(true);
    backdrop.setSource('/1080.mp4');
    expect(video.src).toBe('/1080.mp4');expect(video.loads).toBe(2);expect(video.requests).toHaveLength(2);
    video.requests[1].resolve();await tick();
    video.requests[0].reject();await tick();
    expect(video.style.opacity).toBe('1');expect(video.src).toBe('/1080.mp4');expect(video.loads).toBe(2);
    backdrop.destroy();
  });
  it('retries when a different quality clip is selected after a decode error',()=>{
    const {video,backdrop}=fixture('/720.mp4');
    backdrop.setMode(true);video.dispatchEvent(new Event('error'));
    expect(video.paused).toBe(true);expect(video.style.opacity).toBe('0');
    backdrop.setSource('/1080.mp4');
    expect(video.src).toBe('/1080.mp4');expect(video.loads).toBe(2);expect(video.requests).toHaveLength(2);
    backdrop.destroy();
  });
  it('defers even the video source until a hidden tab becomes visible',()=>{
    const {video,visibility,backdrop}=fixture();visibility.hidden=true;
    backdrop.setMode(true);expect(video.src).toBe('');expect(video.loads).toBe(0);
    visibility.hidden=false;visibility.dispatchEvent(new Event('visibilitychange'));
    expect(video.src).toBe('/map.mp4');expect(video.loads).toBe(1);backdrop.destroy();
  });
  it('pauses again if a late playback request resolves after switching to the still',async()=>{
    const {video,backdrop}=fixture();backdrop.setMode(true);backdrop.setMode(false);
    video.requests[0].resolve();await tick();expect(video.paused).toBe(true);backdrop.destroy();
  });
  it('keeps the still visible until a decoded playing frame exists', async () => {
    const { video, backdrop } = fixture();
    backdrop.setMode(true);
    expect(video.style.opacity).toBe('0');
    video.requests[0].resolve(); await tick();
    expect(video.style.opacity).toBe('0');
    video.readyState = 2; video.dispatchEvent(new Event('loadeddata'));
    expect(video.style.opacity).toBe('1');
    expect(video.muted && video.playsInline).toBe(true);
    backdrop.destroy();
  });
  it('pauses when animation is disabled and ignores late playing events', async () => {
    const { video, backdrop } = fixture();
    video.readyState = 2;
    backdrop.setMode(true);
    video.requests[0].resolve(); await tick();
    expect(video.style.opacity).toBe('1');
    backdrop.setMode(false);
    video.dispatchEvent(new Event('playing'));
    expect(video.style.opacity).toBe('0'); expect(video.paused).toBe(true);
    backdrop.setMode(true); video.requests[1].resolve(); await tick();
    expect(video.style.opacity).toBe('1');
    backdrop.destroy();
  });
  it('ignores old playback rejections after a new request succeeds', async () => {
    const { video, backdrop } = fixture(); video.readyState = 2;
    backdrop.setMode(true); backdrop.setMode(false); backdrop.setMode(true);
    video.requests[1].resolve(); await tick();
    video.requests[0].reject(); await tick();
    expect(video.style.opacity).toBe('1'); backdrop.destroy();
  });
  it('suspends in a hidden tab and resumes on return, without revealing while animation is disabled', () => {
    const { video, visibility, backdrop } = fixture();
    backdrop.setMode(true);
    visibility.hidden = true; visibility.dispatchEvent(new Event('visibilitychange'));
    expect(video.paused).toBe(true); expect(video.style.opacity).toBe('0');
    visibility.hidden = false; visibility.dispatchEvent(new Event('visibilitychange'));
    expect(video.requests).toHaveLength(2);
    backdrop.setMode(false);
    visibility.dispatchEvent(new Event('visibilitychange'));
    expect(video.requests).toHaveLength(2); backdrop.destroy();
  });
  it('retains the still on decoding failure and stops listening when closed', () => {
    const { video, visibility, backdrop } = fixture();
    backdrop.setMode(true); video.dispatchEvent(new Event('error'));
    expect(video.paused).toBe(true); expect(video.style.opacity).toBe('0');
    backdrop.setMode(true); expect(video.requests).toHaveLength(1);
    backdrop.destroy(); visibility.dispatchEvent(new Event('visibilitychange'));
    video.readyState = 2; video.paused = false; video.dispatchEvent(new Event('playing'));
    expect(video.style.opacity).toBe('0'); expect(video.requests).toHaveLength(1);
  });
});
