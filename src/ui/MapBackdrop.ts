/** Keeps the still underneath the video, including while decoding or resuming playback. */
export class MapBackdrop {
  private readonly events = new AbortController();
  private generation = 0;
  private animated = false;
  private failed = false;
  private destroyed = false;
  private source: string | null = null;
  private loadedSource: string | null = null;

  constructor(private readonly video: HTMLVideoElement, private readonly visibility: Document = document) {
    video.muted = true;
    video.playsInline = true;
    video.style.opacity = '0';
    const options = { signal: this.events.signal };
    video.addEventListener('playing', () => this.reveal(), options);
    video.addEventListener('loadeddata', () => this.reveal(), options);
    const fallback = () => { this.failed = true; this.sync(); };
    video.addEventListener('error', fallback, options);
    video.querySelector('source')?.addEventListener('error', fallback, options);
    visibility.addEventListener('visibilitychange', () => this.sync(), options);
  }

  setMode(animated: boolean): void {
    if (this.animated === animated) return;
    this.animated = animated;
    this.sync();
  }

  /** Selects the clip for the active quality; null keeps the still and releases the decoder. */
  setSource(source: string | null): void {
    if (this.source === source) return;
    this.source = source;
    this.failed = false;
    this.sync();
  }

  private wantsVideo(): boolean {
    return !this.destroyed && this.animated && !this.failed && this.source !== null && !this.visibility.hidden;
  }

  private reveal(): void {
    if (this.wantsVideo() && this.video.readyState >= 2 && !this.video.paused) this.video.style.opacity = '1';
  }

  private sync(): void {
    const generation = ++this.generation;
    if(typeof navigator!=='undefined'&&navigator.onLine===false){this.video.style.opacity='0';this.video.pause();return;}
    const source = this.source;
    if (!this.wantsVideo() || source === null) {
      this.video.style.opacity = '0';
      this.video.pause();
      if (source === null) this.releaseSource();
      return;
    }
    if (this.loadedSource !== source) {
      this.video.style.opacity = '0';
      this.loadSource(source);
    }
    this.reveal();
    // MAP pan/zoom gestures never touch playback: the background keeps running while the camera moves.
    // A rejection from a previous play request must never hide a newer successful frame.
    void this.video.play().then(() => {
      if (!this.wantsVideo()) this.video.pause();
      else if (generation === this.generation) this.reveal();
    }).catch(() => {
      if (generation === this.generation) this.video.style.opacity = '0';
    });
  }

  private loadSource(source: string): void {
    this.loadedSource = source;
    this.video.pause();
    this.video.src = source;
    this.video.preload = 'auto';
    this.video.load();
  }

  private releaseSource(): void {
    if (this.loadedSource === null) return;
    this.loadedSource = null;
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    ++this.generation;
    this.events.abort();
    this.video.style.opacity = '0';
    this.video.pause();
    this.releaseSource();
  }
}
