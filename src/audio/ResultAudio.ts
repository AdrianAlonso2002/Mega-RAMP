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
  constructor(private readonly onAudibleChange?:(audible:boolean)=>void){}
  private audible=false;
  private updateAudible(playing:boolean):void {
    const audible=playing&&!!this.current&&!this.hidden&&!this.muted&&this.volume>0;
    if(audible===this.audible)return;
    this.audible=audible;this.onAudibleChange?.(audible);
  }
  setVolume(value: number): void {
    this.volume = value;
    this.applyVolume();
    this.updateAudible(!!this.audio&&!this.audio.paused);
  }
  setMuted(value: boolean): void {
    this.muted = value;
    if (this.audio) this.audio.muted = value;
    this.applyVolume();
    this.updateAudible(!!this.audio&&!this.audio.paused);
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
    if(typeof navigator!=='undefined'&&navigator.onLine===false)return;
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.loop = false;
      this.audio.preload = "auto";
      this.audio.addEventListener("ended", () => this.next());
      this.audio.addEventListener("error", () => this.next());
      this.audio.addEventListener('playing',()=>this.updateAudible(true));
      this.audio.addEventListener('pause',()=>this.updateAudible(false));
      this.audio.addEventListener('waiting',()=>this.updateAudible(false));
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
      this.updateAudible(false);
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
    if(value)this.updateAudible(false);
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
        this.updateAudible(false);
        /* Retry within the next trusted gesture. */
      })
      .finally(() => {
        if (this.audio?.src === source) this.pending = false;
      });
  }
}
