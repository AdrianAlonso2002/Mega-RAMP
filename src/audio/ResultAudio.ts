import { assetUrl } from "../core/AssetUrl";
export type ResultSound = "win" | "lose";
/** Persistent FIFO channel: navigation and BGM/SFX replacement never truncate a result. */
export class ResultAudio {
  private audio?: HTMLAudioElement;
  private source?: MediaElementAudioSourceNode;
  private gain?: GainNode;
  private context?: AudioContext;
  private readonly queue: ResultSound[] = [];
  private current?: ResultSound;
  private pending = false;
  private hidden = false;
  private muted = false;
  private volume = 0.6;
  setVolume(value: number): void {
    this.volume = value;
    this.applyVolume();
  }
  setMuted(value: boolean): void {
    this.muted = value;
    if (this.audio) this.audio.muted = value;
    this.applyVolume();
  }
  private applyVolume(): void {
    if (this.audio) this.audio.volume = this.gain ? 1 : this.volume;
    if (this.gain && this.context)
      this.gain.gain.setValueAtTime(
        this.muted ? 0 : this.volume,
        this.context.currentTime,
      );
  }
  connect(context?: AudioContext, destination?: AudioNode): void {
    if (
      !this.audio ||
      this.source ||
      !context?.createMediaElementSource ||
      !destination
    )
      return;
    this.context = context;
    this.source = context.createMediaElementSource(this.audio);
    this.gain = context.createGain();
    this.source.connect(this.gain);
    this.gain.connect(destination);
    this.applyVolume();
  }
  play(
    kind: ResultSound,
    context?: AudioContext,
    destination?: AudioNode,
  ): void {
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.loop = false;
      this.audio.preload = "auto";
      this.audio.addEventListener("ended", () => this.next());
      this.audio.addEventListener("error", () => this.next());
    }
    this.connect(context, destination);
    this.queue.push(kind);
    if (!this.current) this.next();
  }
  private next(): void {
    const audio = this.audio;
    if (!audio) return;
    this.current = this.queue.shift();
    this.pending = false;
    if (!this.current) {
      audio.removeAttribute("src");
      audio.load();
      return;
    }
    audio.src = assetUrl("/audio/" + this.current + ".mp3");
    audio.loop = false;
    audio.muted = this.muted;
    this.applyVolume();
    this.resume();
  }
  setHidden(value: boolean): void {
    this.hidden = value;
    if (value) this.audio?.pause();
    else this.resume();
  }
  resume(): void {
    const audio = this.audio;
    if (!audio || !this.current || this.hidden || this.pending || !audio.paused)
      return;
    this.pending = true;
    const source = audio.src;
    void audio
      .play()
      .catch(() => {
        /* Retry within the next trusted gesture. */
      })
      .finally(() => {
        if (this.audio?.src === source) this.pending = false;
      });
  }
}
