import {ResultAudio,type ResultSound} from './ResultAudio';
import { AUDIO_MIX } from './AudioMix';
import { assetUrl } from "../core/AssetUrl";
import { musicFileForId } from "./MusicLibrary";
import {MusicCrossfade,type MusicStream} from './MusicCrossfade';
import {MusicDucking} from './MusicDucking';
import {levelSound,soundFromId,type LevelSound} from './LevelSound';
const MENU_AUDIO_RECOVERY_DELAY=2500;
const MENU_AUDIO_RECOVERY_MAX_DELAY=30_000;
function parseStoredVolume(raw: string, fallback: number): number {
  const value = parseFloat(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}
/**
 * Retro Web Audio API sound synthesizer & BGM Sequencer.
 * Produces Nintendo DS style 8-bit / 16-bit sound effects and looped background music
 * with zero external dependencies.
 */

export interface BGMTrackInfo {
  id: string;
  name: string;
  bpm: number;
}

export class AudioManager {
  private static instance?: AudioManager;
  private ctx?: AudioContext;
  private isMuted = false;
  private resultAudio?:ResultAudio;
  private resultDucking?:MusicDucking;
  private musicDuckGain?:GainNode;
  private musicAttenuation():number{return this.musicDuckGain?1:(this.resultDucking?.level??1);}
  private setResultDucking(active:boolean):void {
    this.resultDucking??=new MusicDucking((level,previous)=>{
      if(this.musicDuckGain&&this.ctx)this.musicDuckGain.gain.setValueAtTime(level,this.ctx.currentTime);
      else {
        // Preserve any in-flight menu fade rather than resetting its volume.
        const ratio=level/previous;
        if(this.menuAudio)this.menuAudio.volume=Math.min(1,this.menuAudio.volume*ratio);
        if(this.crossfade)this.crossfade.apply();
        else if(this.assignedAudio)this.assignedAudio.volume=Math.min(1,this.assignedAudio.volume*ratio);
      }
    });
    this.resultDucking.setActive(active);
  }
  playResult(kind:ResultSound):void {
    if(typeof navigator!=='undefined'&&navigator.onLine===false)return;
    if(this.isMuted||typeof Audio==='undefined')return;
    this.resultAudio??=new ResultAudio(active=>this.setResultDucking(active));this.resultAudio.setVolume(this.sfxVolume*AUDIO_MIX.result);
    this.resultAudio.play(kind,this.ctx,this.masterGain);
  }
  private menuTrack:'main'|'minigames'='main';
  private menuSource?:MediaElementAudioSourceNode;private menuGain?:GainNode;
  private menuPlayback?:Promise<void>;
  private menuLevel=1;
  private menuRecoveryTimer?:ReturnType<typeof setTimeout>;
  private menuRecoveryDelay=MENU_AUDIO_RECOVERY_DELAY;
  private menuRetryNeedsGesture=false;
  private menuPlaybackStalled=false;
  private applyMenuVolume():void{
    const volume=this.bgmVolume*AUDIO_MIX.menuMusic*(this.menuLevel??1)*this.musicAttenuation();
    if(this.menuAudio)this.menuAudio.volume=this.menuGain?1:volume;
    if(this.menuGain&&this.ctx)this.menuGain.gain.setValueAtTime(volume,this.ctx.currentTime);
  }
  private connectMenuAudio():void{
    if(!this.menuAudio||this.menuSource||!this.ctx?.createMediaElementSource||!this.masterGain)return;
    this.menuSource=this.ctx.createMediaElementSource(this.menuAudio);this.menuGain=this.ctx.createGain();this.applyMenuVolume();
    this.menuGain.connect(this.musicDuckGain??this.masterGain);this.menuSource.connect(this.menuGain);
  }
  private rollOsc?: OscillatorNode;
  private rollGain?: GainNode;
  private snoreOsc?:OscillatorNode;
  private snoreGain?:GainNode;
  private snoreWait=0;
  stopSnoring():void {
    if(this.snoreOsc){try{this.snoreOsc.stop();}catch{/* Already finished. */}this.snoreOsc.disconnect();this.snoreOsc=undefined;}
    this.snoreGain?.disconnect();this.snoreGain=undefined;this.snoreWait=0;
  }
  updateSnoring(delta:number,sleeping:boolean):void {
    if(!sleeping||this.isMuted){this.stopSnoring();return;}
    this.snoreWait-=delta;if(this.snoreWait>0)return;this.snoreWait=3.4;
    const ctx=this.initContext();if(!ctx||!this.sfxGain)return;
    const oscillator=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;
    oscillator.type='triangle';oscillator.frequency.setValueAtTime(65,now);oscillator.frequency.linearRampToValueAtTime(85,now+.24);oscillator.frequency.linearRampToValueAtTime(48,now+.7);
    gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.018,now+.15);gain.gain.exponentialRampToValueAtTime(.0001,now+.75);
    oscillator.connect(gain);gain.connect(this.sfxGain);this.snoreOsc=oscillator;this.snoreGain=gain;
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();if(this.snoreOsc===oscillator){this.snoreOsc=undefined;this.snoreGain=undefined;}};
    oscillator.start();oscillator.stop(now+.8);
  }

  // Audio Node Hierarchy
  private masterGain?: GainNode;
  private bgmGain?: GainNode;
  private sfxGain?: GainNode;
  private minigameMix = false;
  private assignedSource?: MediaElementAudioSourceNode;
  private assignedGain?: GainNode;
  private effectsLevel():number{return this.sfxVolume*(this.minigameMix ? AUDIO_MIX.minigameEffects : AUDIO_MIX.gameEffects);}
  private assignedMusicLevel():number{return this.bgmVolume*(this.minigameMix ? AUDIO_MIX.minigameMusic : AUDIO_MIX.levelMusic)*this.musicAttenuation();}
  private applyAssignedVolume():void {
    if(!this.assignedAudio)return;
    if(this.crossfade?.owns(this.assignedAudio)){this.crossfade.apply();return;}
    this.assignedAudio.volume=this.assignedGain?1:this.assignedMusicLevel();
    if(this.assignedGain&&this.ctx)this.assignedGain.gain.setValueAtTime(this.assignedMusicLevel(),this.ctx.currentTime);
  }
  private connectAssignedAudio():void {
    if(!this.assignedAudio||this.assignedSource||!this.ctx?.createMediaElementSource||!this.masterGain)return;
    // Web Audio gain also works on iOS, where HTML media volume can be ignored.
    this.assignedGain=this.ctx.createGain();
    this.assignedSource=this.ctx.createMediaElementSource(this.assignedAudio);
    this.assignedSource.connect(this.assignedGain);this.assignedGain.connect(this.musicDuckGain??this.masterGain);
    this.applyAssignedVolume();
  }
  private effectsBlocked=false;

  /** Retire the whole SFX bus so long/scheduled effects can never return on retry. */
  private replaceEffectsBus(blocked:boolean):void {
    this.effectsBlocked=blocked;this.stopSnoring();
    if(this.rollOsc){try{this.rollOsc.stop();}catch{/* Already stopped. */}this.rollOsc.disconnect();this.rollOsc=undefined;}
    this.rollGain?.disconnect();this.rollGain=undefined;
    this.sfxGain?.disconnect();
    if(!this.ctx||!this.masterGain)return;
    this.sfxGain=this.ctx.createGain();
    this.sfxGain.gain.setValueAtTime(this.effectsLevel(),this.ctx.currentTime);
    if(!blocked)this.sfxGain.connect(this.masterGain);
  }
  playBombWarning(seconds:number):void {
    const ctx=this.initContext();if(!ctx||!this.sfxGain||this.effectsBlocked)return;
    const urgency=(10-Math.max(1,Math.min(10,seconds)))/9;
    this.note(660+urgency*800,ctx.currentTime,.09+urgency*.08,.06+urgency*.09,'triangle',this.sfxGain);
  }
  beginBombTimeout():void {
    if(this.effectsBlocked)return;
    this.replaceEffectsBus(true);this.ambientGain?.disconnect();
    const ctx=this.initContext();if(!ctx||!this.masterGain)return;
    // The final whistle alone bypasses the retired effects bus, at the user's SFX volume.
    this.note(2200,ctx.currentTime,.72,this.sfxVolume*.35*.19,'sine',this.masterGain);
  }
  endBombTimeout():void {
    if(!this.effectsBlocked)return;
    this.replaceEffectsBus(false);
    if(this.ambientGain&&this.bgmGain)this.ambientGain.connect(this.bgmGain);
  }

  // Volume levels (0.0 to 1.0)
  private bgmVolume = 0.8;
  private sfxVolume = 0.8;

  // BGM sequencer properties
  private currentTrackId = "jungle_groove";
  private bgmIntervalId: number | null = null;
  private bgmStep = 0;
  private profile?:LevelSound;private nextNoteTime=0;private ambientSource?:AudioBufferSourceNode;private ambientFilter?:BiquadFilterNode;private ambientGain?:GainNode;private noise?:AudioBuffer;
  startLevel(world:number,level:number):void{this.startBGM(levelSound(world,level).id);}
  hasLevelMusic(world:number,level:number):boolean{return !!musicFileForId(`level_${world}_${level}`);}
  startMinigame(game:"sota"|"bombas"|"buscados"):void{this.startBGM(`mini_${game}`);}
  private warningAt=-10;
  playWarning():void{const ctx=this.initContext();if(!ctx||ctx.currentTime-this.warningAt<.8)return;this.warningAt=ctx.currentTime;this.note(740,ctx.currentTime,.075,.06,'sine',this.sfxGain!);}
  playCardSlap(correct:boolean):void {this.playCardSlapImpact();this.playCardSlapResult(correct);}
  playCardSlapImpact():void {
    const ctx=this.initContext();if(!ctx||!this.sfxGain||this.effectsBlocked)return;
    this.note(155,ctx.currentTime,.055,.17,'triangle',this.sfxGain);
  }
  playCardSlapResult(correct:boolean):void {
    const ctx=this.initContext();if(!ctx||!this.sfxGain||this.effectsBlocked)return;
    for(let i=0;i<2;i++)this.note(correct?[740,988][i]:[260,165][i],ctx.currentTime+i*.055,.09,.10,correct?'sine':'triangle',this.sfxGain);
  }
  playCardGather(player:boolean):void {
    const ctx=this.initContext();if(!ctx||!this.sfxGain||this.effectsBlocked)return;
    const now=ctx.currentTime,notes=player?[420,560,740]:[620,470,350];
    notes.forEach((frequency,i)=>this.note(frequency,now+i*.035,.055,.065,'triangle',this.sfxGain!));
  }
  private explosionNoise?: AudioBuffer;
  playBombExplosion():void {
    const ctx=this.initContext();if(!ctx||!this.sfxGain||this.effectsBlocked||this.isMuted)return;
    if(!this.explosionNoise){
      this.explosionNoise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.42),ctx.sampleRate);
      const data=this.explosionNoise.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/data.length,2);
    }
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain(),now=ctx.currentTime;
    source.buffer=this.explosionNoise;filter.type='lowpass';filter.frequency.setValueAtTime(2500,now);filter.frequency.exponentialRampToValueAtTime(90,now+.42);
    gain.gain.setValueAtTime(.48,now);gain.gain.exponentialRampToValueAtTime(.0001,now+.42);
    source.connect(filter);filter.connect(gain);gain.connect(this.sfxGain);
    source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};source.start();
    this.note(55,now,.34,.23,'triangle',this.sfxGain);
  }
  private note(frequency:number,time:number,duration:number,volume:number,type:OscillatorType,destination:AudioNode):void{const ctx=this.ctx!;const oscillator=ctx.createOscillator(),gain=ctx.createGain();oscillator.type=type;oscillator.frequency.value=frequency;gain.gain.setValueAtTime(.0001,time);gain.gain.exponentialRampToValueAtTime(volume,time+.015);gain.gain.exponentialRampToValueAtTime(.0001,time+duration);oscillator.connect(gain);gain.connect(destination);oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};oscillator.start(time);oscillator.stop(time+duration+.02);}
  private startAmbience(kind:LevelSound['ambient']):void{const ctx=this.ctx;if(!ctx||!this.bgmGain)return;if(!this.noise){this.noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const data=this.noise.getChannelData(0);let seed=17;for(let i=0;i<data.length;i++){seed=(seed*16807)%2147483647;data[i]=seed/1073741824-1;}}const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();source.buffer=this.noise;source.loop=true;filter.type=kind==='wind'?'lowpass':'bandpass';filter.frequency.value=kind==='water'?900:kind==='city'?220:kind==='room'?120:450;filter.Q.value=.4;gain.gain.setValueAtTime(0,ctx.currentTime);gain.gain.linearRampToValueAtTime(kind==='room'?.035:.07,ctx.currentTime+1.5);source.connect(filter);filter.connect(gain);if(!this.effectsBlocked)gain.connect(this.bgmGain);source.start();this.ambientSource=source;this.ambientFilter=filter;this.ambientGain=gain;}

  static readonly TRACKS: BGMTrackInfo[] = [
    { id: "jungle_groove", name: "🌴 Calypso Island (Tropical)", bpm: 128 },
    { id: "arcade_rush", name: "⚡ Mega RAMP Rush (Arcade)", bpm: 140 },
    { id: "sky_waltz", name: "☁️ Sky Dreams (Relajante)", bpm: 115 },
    { id: "cyber_wave", name: "🌐 Neon Grid (Sintetizador)", bpm: 130 }
  ];

  static getInstance(): AudioManager {
    if (!this.instance) {
      this.instance = new AudioManager();
    }
    return this.instance;
  }

  private resumePending = false;
  private bgmRequested = false;
  private menuRequested = false;
  private menuAudio?: HTMLAudioElement;
  private assignedAudio?: HTMLAudioElement;
  private crossfade?:MusicCrossfade;
  private assignedPlayback?: Promise<void>;
  private assignedRecovery?: ReturnType<typeof setTimeout>;
  private failedFileTrack?: string;
  private menuPlayPending = false;
  private audioUnlocked = false;

  private constructor() {
    // Restore saved volume preferences
    try {
      const storedBGM = localStorage.getItem("megaramp_bgm_vol");
      if (storedBGM !== null) this.bgmVolume = parseStoredVolume(storedBGM, this.bgmVolume);

      const storedSFX = localStorage.getItem("megaramp_sfx_vol");
      if (storedSFX !== null) this.sfxVolume = parseStoredVolume(storedSFX, this.sfxVolume);
    } catch {
      // LocalStorage fallback
    }

    const unlock = (event:Event) => {
      if (!event.isTrusted || this.isMuted) return;
      if(typeof navigator!=='undefined'&&navigator.userActivation&&!navigator.userActivation.isActive)return;
      if(this.audioUnlocked && this.ctx?.state==='running' && !this.menuRetryNeedsGesture
        && (!this.menuRequested || (this.menuSource && !this.menuAudio?.paused))
        && !this.assignedAudio?.paused && !this.resultAudio)return;
      this.audioUnlocked = true;
      this.menuRetryNeedsGesture=false;
      this.menuRecoveryDelay=MENU_AUDIO_RECOVERY_DELAY;
      this.unlockContext();
      this.playMenuAudio();
      this.playAssignedAudio();this.resultAudio?.connect(this.ctx,this.masterGain);this.resultAudio?.resume();
    };

    if(typeof document!=='undefined')document.addEventListener?.('visibilitychange',()=>{
      if(document.hidden){this.clearMenuRecoveryTimer();this.crossfade?.finish();this.resultAudio?.setHidden(true);this.menuAudio?.pause();this.assignedAudio?.pause();void this.ctx?.suspend().catch(()=>{});}
      else if(this.audioUnlocked){this.resultAudio?.setHidden(false);this.playMenuAudio();this.playAssignedAudio();}
    });
    window.addEventListener("online",()=>{
      if(this.assignedAudio){
        void this.playAssignedAudio();
        return;
      }
      if(!this.menuRequested)return;
      this.menuRecoveryDelay=MENU_AUDIO_RECOVERY_DELAY;
      this.clearMenuRecoveryTimer();
      this.retryMenuAudio();
    });
    // Capture creates/resumes audio inside the gesture, before button handlers and async scene loads.
    window.addEventListener("pointerdown", unlock, { passive: true, capture: true });
    window.addEventListener("keydown", unlock, { passive: true, capture: true });
    // Touch activation can arrive on release, after pointerdown/touchstart.
    window.addEventListener("touchend", unlock, { passive: true, capture: true });
    window.addEventListener("click", unlock, { passive: true, capture: true });
  }

  private unlockContext(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();

        // Master Gain
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 1.0, this.ctx.currentTime);
        this.masterGain.connect(this.ctx.destination);

        // Only music passes through this bus; win/lose and other effects keep their level.
        this.musicDuckGain=this.ctx.createGain();
        this.musicDuckGain.gain.setValueAtTime(this.resultDucking?.level??1,this.ctx.currentTime);
        this.musicDuckGain.connect(this.masterGain);

        // BGM Gain
        this.bgmGain = this.ctx.createGain();
        this.bgmGain.gain.setValueAtTime(this.bgmVolume * 0.12, this.ctx.currentTime);
        this.bgmGain.connect(this.musicDuckGain);

        // SFX Gain
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.setValueAtTime(this.effectsLevel(), this.ctx.currentTime);
        if(!this.effectsBlocked)this.sfxGain.connect(this.masterGain);
      }
    }
    if (this.ctx && this.ctx.state === "suspended" && !this.resumePending) {
      this.resumePending=true;
      void this.ctx.resume().then(()=>{
        if(this.bgmRequested)this.startBGM();
      }).catch(()=>{
        // A later real gesture can retry; timers and rendering never call resume().
      }).finally(()=>{this.resumePending=false;});
    }
    if(this.ctx?.state==='running'&&this.bgmRequested)this.startBGM();
  }

  private initContext(): AudioContext | null {
    return !this.isMuted&&this.ctx?.state==='running' ? this.ctx:null;
  }

  // -------------------------------------------------------------
  // Volume Controls (0.0 to 1.0)
  // -------------------------------------------------------------

  setBGMVolume(volume: number): void {
    this.bgmVolume = Math.max(0, Math.min(1, volume));
    this.applyMenuVolume();
    this.applyAssignedVolume();
    try {
      localStorage.setItem("megaramp_bgm_vol", this.bgmVolume.toString());
    } catch {
      // Ignored
    }
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setValueAtTime(this.bgmVolume * 0.12, this.ctx.currentTime);
    }
  }

  getBGMVolume(): number {
    return this.bgmVolume;
  }

  setSFXVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    this.resultAudio?.setVolume(this.sfxVolume*AUDIO_MIX.result);
    try {
      localStorage.setItem("megaramp_sfx_vol", this.sfxVolume.toString());
    } catch {
      // Ignored
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setValueAtTime(this.effectsLevel(), this.ctx.currentTime);
    }
  }

  getSFXVolume(): number {
    return this.sfxVolume;
  }

  setMuted(muted: boolean): void {
    this.isMuted = muted;this.resultAudio?.setMuted(muted);
    if(!muted&&typeof navigator!=='undefined'&&navigator.userActivation?.isActive)this.unlockContext();
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 1.0, this.ctx.currentTime);
    }
    if (this.isMuted) {
      const menuRequested=this.menuRequested;
      this.stopBGM();
      this.menuRequested=menuRequested;
      if (this.rollGain && this.ctx) {
        this.rollGain.gain.setValueAtTime(0.0, this.ctx.currentTime);
      }
    } else {
      if(this.menuRequested)this.playMenuAudio();else this.startBGM();
    }
  }

  // -------------------------------------------------------------
  // SFX: Sound Effects
  // -------------------------------------------------------------

  playCollect(): void {
    const ctx = this.initContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, now); // D5
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.05); // A5
    osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.1); // D6

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(this.sfxGain ?? ctx.destination);

    osc.start(now);
    osc.stop(now + 0.22);
  }

  playLifeUp(): void {
    const ctx = this.initContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6

    notes.forEach((freq, index) => {
      const noteTime = now + index * 0.08;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, noteTime);

      gain.gain.setValueAtTime(0.22, noteTime);
      gain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.18);

      osc.connect(gain);
      gain.connect(this.sfxGain ?? ctx.destination);

      osc.start(noteTime);
      osc.stop(noteTime + 0.18);
    });
  }

  playBounce(): void {
    const ctx = this.initContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(80, now + 0.22);

    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(this.sfxGain ?? ctx.destination);

    osc.start(now);
    osc.stop(now + 0.22);
  }

  playGoal(challenge=false): void {
    const ctx = this.initContext();
    if (!ctx || this.effectsBlocked) return;

    const now = ctx.currentTime;
    if(challenge&&this.sfxGain){
      // A short, brighter ascending chime, independently controlled by the effects volume.
      for(const [frequency,offset,duration,volume]of [[784,0,.1,.12],[1046.5,.07,.1,.12],[1318.5,.14,.12,.12],[1568,.21,.14,.12],[2093,.32,.45,.13],[1046.5,.32,.45,.075]])
        this.note(frequency,now+offset,duration,volume,'triangle',this.sfxGain);
      return;
    }
    const fanfare = [
      { f: 392.0, d: 0.1 },
      { f: 523.25, d: 0.1 },
      { f: 659.25, d: 0.1 },
      { f: 783.99, d: 0.15 },
      { f: 1046.5, d: 0.45 }
    ];

    let t = now;
    fanfare.forEach(({ f, d }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "square";
      osc.frequency.setValueAtTime(f, t);

      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + d);

      osc.connect(gain);
      gain.connect(this.sfxGain ?? ctx.destination);

      osc.start(t);
      osc.stop(t + d);
      t += d * 0.85;
    });
  }

  playTeleport(): void {
    const ctx = this.initContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. Futuristic Sci-Fi Resonant Warp Frequency Sweep
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(1200, now + 0.6);
    osc.frequency.exponentialRampToValueAtTime(2200, now + 1.1);

    filter.type = "bandpass";
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.exponentialRampToValueAtTime(2800, now + 0.85);
    filter.Q.setValueAtTime(3.8, now);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain ?? ctx.destination);

    osc.start(now);
    osc.stop(now + 1.2);

    // 2. Cosmic shimmer / sparkle chord
    const shimmerNotes = [880, 1174.66, 1760, 2349.32];
    shimmerNotes.forEach((freq, idx) => {
      const sOsc = ctx.createOscillator();
      const sGain = ctx.createGain();
      const startTime = now + 0.12 + idx * 0.07;

      sOsc.type = "sine";
      sOsc.frequency.setValueAtTime(freq, startTime);
      sOsc.frequency.exponentialRampToValueAtTime(freq * 1.45, startTime + 0.38);

      sGain.gain.setValueAtTime(0.08, startTime);
      sGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.42);

      sOsc.connect(sGain);
      sGain.connect(this.sfxGain ?? ctx.destination);

      sOsc.start(startTime);
      sOsc.stop(startTime + 0.42);
    });
  }

  playFall(): void {
    const ctx = this.initContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.55);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    osc.connect(gain);
    gain.connect(this.sfxGain ?? ctx.destination);

    osc.start(now);
    osc.stop(now + 0.55);
  }

  private uiClickAt=-Infinity;
  playClick(): void {
    const ctx=this.initContext();
    if(!ctx||!this.sfxGain||this.effectsBlocked)return;
    const now=ctx.currentTime;
    if(now-(this.uiClickAt??-Infinity)<.045)return;
    this.uiClickAt=now;
    const osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type='triangle';
    osc.frequency.setValueAtTime(1320,now);
    osc.frequency.exponentialRampToValueAtTime(880,now+.055);
    gain.gain.setValueAtTime(.0001,now);
    gain.gain.exponentialRampToValueAtTime(AUDIO_MIX.clickPeak,now+.004);
    gain.gain.exponentialRampToValueAtTime(.0001,now+.075);
    osc.connect(gain);gain.connect(this.sfxGain);
    osc.onended=()=>{osc.disconnect();gain.disconnect();};
    osc.start(now);osc.stop(now+.08);
  }

  playWaterSplash(): void {
    const ctx = this.initContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Aquatic bubble pop & splash whoosh
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.22);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(this.sfxGain ?? ctx.destination);

    osc.start(now);
    osc.stop(now + 0.22);

    // Subtle high-pitch aquatic droplet
    const dropOsc = ctx.createOscillator();
    const dropGain = ctx.createGain();
    dropOsc.type = "triangle";
    dropOsc.frequency.setValueAtTime(680, now + 0.04);
    dropOsc.frequency.exponentialRampToValueAtTime(320, now + 0.16);

    dropGain.gain.setValueAtTime(0.14, now + 0.04);
    dropGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    dropOsc.connect(dropGain);
    dropGain.connect(this.sfxGain ?? ctx.destination);

    dropOsc.start(now + 0.04);
    dropOsc.stop(now + 0.16);
  }

  updateRoll(speed: number): void {
    const ctx = this.initContext();
    if (!ctx) return;

    if (speed < 0.3) {
      if (this.rollGain) {
        this.rollGain.gain.setValueAtTime(0.0, ctx.currentTime);
      }
      return;
    }

    if (!this.rollOsc) {
      this.rollOsc = ctx.createOscillator();
      this.rollGain = ctx.createGain();
      this.rollOsc.type = "triangle";
      this.rollOsc.frequency.setValueAtTime(60, ctx.currentTime);
      this.rollGain.gain.setValueAtTime(0.0, ctx.currentTime);
      this.rollOsc.connect(this.rollGain);
      this.rollGain.connect(this.sfxGain ?? ctx.destination);
      this.rollOsc.start();
    }

    const targetGain = Math.min(0.06, speed * 0.005);
    const targetFreq = 45 + Math.min(160, speed * 7);

    this.rollGain?.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.05);
    this.rollOsc?.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.05);
  }

  // -------------------------------------------------------------
  // BGM: Background Music Sequencer
  // -------------------------------------------------------------

  private menuAudioNeedsReload(audio:HTMLAudioElement):boolean {
    return Boolean(audio.error)||(typeof HTMLMediaElement!=='undefined'&&audio.networkState===HTMLMediaElement.NETWORK_NO_SOURCE);
  }
  private clearMenuRecoveryTimer():void {
    if(this.menuRecoveryTimer!==undefined){clearTimeout(this.menuRecoveryTimer);this.menuRecoveryTimer=undefined;}
  }
  private scheduleMenuRecovery(delay=this.menuRecoveryDelay):void {
    if(this.menuRecoveryTimer!==undefined||!this.menuRequested||this.menuRetryNeedsGesture)return;
    this.menuRecoveryTimer=setTimeout(()=>{
      this.menuRecoveryTimer=undefined;
      this.retryMenuAudio();
    },delay);
  }
  private scheduleMenuRetryAfterFailure():void {
    const delay=this.menuRecoveryDelay;
    this.menuRecoveryDelay=Math.min(this.menuRecoveryDelay*2,MENU_AUDIO_RECOVERY_MAX_DELAY);
    this.scheduleMenuRecovery(delay);
  }
  private retryMenuAudio():void {
    if(!this.menuRequested||this.isMuted||!this.audioUnlocked||this.menuRetryNeedsGesture||
      (typeof document!=='undefined'&&document.hidden))return;
    if(typeof navigator!=='undefined'&&navigator.onLine===false)return;
    const audio=this.menuAudio;
    if(audio&&!audio.paused&&!audio.ended&&!audio.error&&!this.menuPlaybackStalled) {
      this.menuRecoveryDelay=MENU_AUDIO_RECOVERY_DELAY;
      this.scheduleMenuRecovery();
      return;
    }
    if(this.menuPlayPending)return;
    if(audio&&(this.menuAudioNeedsReload(audio)||this.menuPlaybackStalled))this.reloadMenuAudio(this.menuTrack);
    this.playMenuAudio();
  }
  private handleMenuAudioFailure():void {
    if(!this.menuRequested)return;
    this.menuPlaybackStalled=true;
    this.menuPlayPending=false;
    this.menuPlayback=undefined;
    this.clearMenuRecoveryTimer();
    this.scheduleMenuRetryAfterFailure();
  }
  startMenuBGM(fromGesture = false,track:'main'|'minigames'='main'): void {
    if(typeof navigator!=='undefined'&&navigator.onLine===false){
      const changed=this.menuTrack!==track;
      this.menuTrack=track;this.menuRequested=true;this.clearMenuRecoveryTimer();this.menuPlayPending=false;
      if(changed&&this.menuAudio){this.menuAudio.pause();this.menuAudio.removeAttribute('src');this.menuAudio.load?.();}
      return;
    }
    const changed=this.menuTrack!==track;this.menuTrack=track;
    if(fromGesture){
      this.menuRetryNeedsGesture=false;
      if(!this.audioUnlocked && typeof navigator!=='undefined' && navigator.userActivation?.isActive){
        this.audioUnlocked=true;
        this.unlockContext();
      }
    }
    if(changed&&this.menuAudio){this.clearMenuRecoveryTimer();this.menuRecoveryDelay=MENU_AUDIO_RECOVERY_DELAY;this.menuPlaybackStalled=false;this.menuPlayPending=false;this.menuPlayback=undefined;this.menuAudio.pause();this.menuAudio.src=assetUrl(track==='minigames'?'/audio/minigames/menu2.mp3':'/audio/menu1.mp3');this.menuAudio.load?.();}
    else if(fromGesture&&this.menuAudio?.paused&&this.menuAudioNeedsReload(this.menuAudio))this.reloadMenuAudio(track);
    if(this.menuRequested){if(this.audioUnlocked)this.playMenuAudio();return;}
    this.stopBGM();
    this.menuRequested=true;
    // The first trusted gesture unlocks playback; page loading never calls resume().
    if(fromGesture||this.ctx?.state==='running')this.playMenuAudio();
  }

  private reloadMenuAudio(track:'main'|'minigames'):void {
    const audio=this.menuAudio;if(!audio)return;
    this.menuPlayPending=false;this.menuPlayback=undefined;this.menuPlaybackStalled=false;audio.pause();
    try{audio.currentTime=0;}catch{/* The failed source may not have metadata yet. */}
    audio.removeAttribute('src');audio.load();
    audio.src=assetUrl(track==='minigames'?'/audio/minigames/menu2.mp3':'/audio/menu1.mp3');
    audio.load();
  }

  private playMenuAudio(): void {
    if(typeof navigator!=='undefined'&&navigator.onLine===false)return;
    if(!this.menuRequested||this.isMuted||this.menuRetryNeedsGesture)return;
    if(this.menuPlayPending){this.connectMenuAudio();return;}
    if(typeof document!=='undefined'&&document.hidden)return;
    if(!this.menuAudio){
      this.menuAudio=new Audio(assetUrl(this.menuTrack==='minigames'?'/audio/minigames/menu2.mp3':'/audio/menu1.mp3'));
      this.menuAudio.loop=true;
      this.menuAudio.preload='auto';
      this.applyMenuVolume();
      this.menuAudio.addEventListener?.('playing',()=>{
        this.menuPlaybackStalled=false;
        this.menuRecoveryDelay=MENU_AUDIO_RECOVERY_DELAY;
        this.scheduleMenuRecovery();
      });
      this.menuAudio.addEventListener?.('stalled',()=>this.handleMenuAudioFailure());
      this.menuAudio.addEventListener?.('error',()=>this.handleMenuAudioFailure());
      this.menuAudio.addEventListener?.('ended',()=>{
        if(!this.menuRequested)return;
        this.menuAudio!.currentTime=0;
        this.playMenuAudio();
      });
    }
    this.connectMenuAudio();
    this.menuAudio.loop=true;
    if(this.menuAudio.ended)this.menuAudio.currentTime=0;
    if(!this.menuAudio.paused){this.scheduleMenuRecovery();return;}
    this.menuPlayPending=true;
    const playback=this.menuAudio.play();this.menuPlayback=playback;
    void playback.then(()=>{
      if(this.menuPlayback!==playback)return;
      this.menuPlaybackStalled=false;
      this.menuRecoveryDelay=MENU_AUDIO_RECOVERY_DELAY;
      this.clearMenuRecoveryTimer();
      this.scheduleMenuRecovery();
    },error=>{
      if(this.menuPlayback!==playback)return;
      if(error instanceof Error&&error.name==='NotAllowedError') {
        this.menuRetryNeedsGesture=true;
        this.clearMenuRecoveryTimer();
      } else this.scheduleMenuRetryAfterFailure();
    }).finally(()=>{if(this.menuPlayback===playback){this.menuPlayPending=false;this.menuPlayback=undefined;}});
  }

  private async fadeBackground(out:boolean,signal?:AbortSignal):Promise<void>{
    const audio=this.menuRequested?this.menuAudio:this.assignedAudio;
    const gain=this.menuRequested?this.menuGain:this.assignedGain;
    if(!audio||signal?.aborted)return;
    const target=out?0:(this.menuRequested?this.bgmVolume*AUDIO_MIX.menuMusic:this.assignedMusicLevel()/this.musicAttenuation());
    const context=this.ctx;
    if(gain&&context){gain.gain.cancelScheduledValues(context.currentTime);gain.gain.setValueAtTime(gain.gain.value,context.currentTime);gain.gain.linearRampToValueAtTime(target,context.currentTime+.25);}
    const initial=audio.volume/this.musicAttenuation(),start=performance.now();
    await new Promise<void>(resolve=>{
      const finish=()=>{clearInterval(timer);signal?.removeEventListener('abort',finish);resolve();};
      const timer=setInterval(()=>{const fraction=Math.min(1,(performance.now()-start)/250);if(!gain)audio.volume=(initial+(target-initial)*fraction)*this.musicAttenuation();if(fraction===1)finish();},25);
      signal?.addEventListener('abort',finish,{once:true});
    });
  }
  private async waitForMusic(playback:Promise<void>|undefined,signal?:AbortSignal):Promise<void>{
    if(!playback||signal?.aborted)return;
    await new Promise<void>((resolve,reject)=>{
      const finish=()=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);resolve();};
      const abort=()=>{clearTimeout(timer);reject(new DOMException('Carga cancelada','AbortError'));};
      const timer=setTimeout(()=>{signal?.removeEventListener('abort',abort);reject(new Error('La música todavía no se ha podido cargar.'));},10000);
      signal?.addEventListener('abort',abort,{once:true});void playback.then(finish,error=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);reject(error);});
    });
  }
  async prepareMenuMusic(track:'main'|'minigames',signal?:AbortSignal):Promise<void>{
    if(typeof navigator!=='undefined'&&navigator.onLine===false){throw new Error('Música no disponible sin conexión.');}
    if(signal?.aborted)return;
    if(this.isMuted)return;
    if(this.menuRequested&&this.menuTrack===track){
      if(this.menuAudio?.paused&&this.menuAudioNeedsReload(this.menuAudio))this.reloadMenuAudio(track);
      this.playMenuAudio();await this.waitForMusic(this.menuPlayback,signal);return;
    }
    if(!this.audioUnlocked){this.startMenuBGM(true,track);await this.waitForMusic(this.menuPlayback,signal);return;}
    await this.fadeBackground(true,signal);if(signal?.aborted)return;
    this.menuLevel=0;this.startMenuBGM(false,track);this.applyMenuVolume();
    await this.waitForMusic(this.menuPlayback,signal);if(signal?.aborted){this.menuLevel=1;this.applyMenuVolume();return;}
    await this.fadeBackground(false,signal);this.menuLevel=1;this.applyMenuVolume();
  }
  async prepareFinaleMusic(signal?:AbortSignal):Promise<void>{
    await this.fadeBackground(true,signal);if(signal?.aborted)return;
    this.startBGM('file:/audio/end.mp3');if(this.assignedAudio)this.assignedAudio.loop=false;
    await this.waitForMusic(this.assignedPlayback,signal);
  }
  stopMenuBGM(): void {
    this.menuRequested=false;
    this.clearMenuRecoveryTimer();
    this.menuRecoveryDelay=MENU_AUDIO_RECOVERY_DELAY;
    this.menuRetryNeedsGesture=false;
    this.menuPlaybackStalled=false;
    if(this.menuAudio){this.menuAudio.pause();this.menuAudio.currentTime=0;}
  }

  private readonly cachedMusicSources=new Map<string,string>();
  private readonly musicPrecache=new Map<string,Promise<void>>();
  async precacheLevelMusic(world:number,level:number):Promise<void> {
    const paths=new Set<string>();
    const levelFile=musicFileForId(`level_${world}_${level}`);if(levelFile)paths.add(levelFile);
    const e5=musicFileForId('stage_collectibles');if(e5)paths.add(e5);
    for(const [path,source] of this.cachedMusicSources){
      if(!paths.has(path)&&path!==e5&&path!==musicFileForId(this.currentTrackId)){
        URL.revokeObjectURL(source);this.cachedMusicSources.delete(path);
      }
    }
    if(typeof navigator!=='undefined'&&navigator.onLine===false&&!navigator.serviceWorker?.controller)return;
    await Promise.all([...paths].map(path=>{
      if(this.cachedMusicSources.has(path))return Promise.resolve();
      let pending=this.musicPrecache.get(path);
      if(!pending){
        pending=fetch(assetUrl(path),{priority:"low"}).then(async response=>{
          if(!response.ok)throw new Error(`No se pudo precargar la música ${path}.`);
          const blob=await response.blob();
          const source=URL.createObjectURL(blob);
          this.cachedMusicSources.set(path,source);
          // A complete download can rescue a stream still waiting for its first sample.
          const audio=this.assignedAudio;
          if(audio && musicFileForId(this.currentTrackId)===path &&
             audio.readyState<2 && !audio.src.startsWith('blob:')){
            if(audio.currentTime===0)this.useCachedStream(audio,source);
            else this.scheduleAssignedRecovery(audio,path);
          }
        }).catch(()=>{}).finally(()=>this.musicPrecache.delete(path));
        this.musicPrecache.set(path,pending);
      }
      return pending;
    }));
    // Keep only a small rolling set: current level tracks plus recent audio for
    // a seamless hand-off. E5 remains pinned because every level uses it.
    const pinned=new Set(paths);if(e5)pinned.add(e5);
    const playing=musicFileForId(this.currentTrackId);if(playing)pinned.add(playing);
    while(this.cachedMusicSources.size>6){
      const oldest=this.cachedMusicSources.keys().next().value as string|undefined;
      if(!oldest)break;
      if(pinned.has(oldest)){const source=this.cachedMusicSources.get(oldest)!;this.cachedMusicSources.delete(oldest);this.cachedMusicSources.set(oldest,source);continue;}
      const source=this.cachedMusicSources.get(oldest)!;this.cachedMusicSources.delete(oldest);URL.revokeObjectURL(source);
    }
  }
  private useCachedStream(audio:HTMLAudioElement,source:string):void {
    const position=audio.currentTime;
    this.assignedPlayback=undefined;
    audio.src=source;
    if(position>0)audio.currentTime=position;
    this.applyAssignedVolume();
    void this.playAssignedAudio();
  }

  startBGM(trackId?: string, forceRestart = false,fadeMs=0): void {
    const targetTrackId=trackId||this.currentTrackId;
    const file=musicFileForId(targetTrackId);
    const cachedSource=file?this.cachedMusicSources?.get(file):undefined;
    // A late cache hit must never replace a playing stream between stages.
    if(!forceRestart && this.assignedAudio && this.currentTrackId===targetTrackId){
      void this.playAssignedAudio();
      return;
    }
    if(typeof navigator!=='undefined'&&navigator.onLine===false&&!cachedSource){
      if(this.assignedAudio)this.stopBGM();
      this.currentTrackId=targetTrackId;
      this.bgmRequested=false;
      return;
    }

    // If already playing this exact track seamlessly, do not interrupt or restart between stages!
    if (!forceRestart && this.bgmIntervalId !== null && this.currentTrackId === targetTrackId) {
      return;
    }

    if(cachedSource&&!forceRestart)this.failedFileTrack=undefined;
    this.crossfade?.cancel();this.crossfade=undefined;
    const previous:MusicStream|undefined=fadeMs>0&&file&&this.failedFileTrack!==targetTrackId&&this.assignedAudio&&this.audioUnlocked&&!this.isMuted&&!document.hidden
      ?{audio:this.assignedAudio,source:this.assignedSource,gain:this.assignedGain}:undefined;
    if(previous){this.assignedAudio=undefined;this.assignedSource=undefined;this.assignedGain=undefined;}
    this.currentTrackId = targetTrackId;
    this.stopBGM();
    this.bgmRequested = true;
    this.minigameMix=targetTrackId.startsWith('mini_');
    if(this.sfxGain&&this.ctx)this.sfxGain.gain.setValueAtTime(this.effectsLevel(),this.ctx.currentTime);
    if(file&&this.failedFileTrack!==targetTrackId){
      const audio=new Audio(cachedSource??assetUrl(file));
      this.assignedAudio=audio;audio.loop=true;audio.preload='auto';this.applyAssignedVolume();
      audio.addEventListener('playing',()=>{
        if(this.assignedAudio!==audio)return;
        clearTimeout(this.assignedRecovery);
        this.assignedRecovery=undefined;
        if(!this.crossfade)this.applyAssignedVolume();
      });
      audio.addEventListener('waiting',()=>this.scheduleAssignedRecovery(audio,file));
      audio.addEventListener('stalled',()=>this.scheduleAssignedRecovery(audio,file));
      audio.addEventListener('error',()=>{
        if(this.assignedAudio!==audio)return;
        const fallback=this.cachedMusicSources?.get(file);
        if(fallback && audio.src!==fallback){
          this.useCachedStream(audio,fallback);
          return;
        }
        if(typeof navigator!=='undefined'&&navigator.onLine===false)return;
        this.failedFileTrack=targetTrackId;
        this.startBGM(targetTrackId,true);
      });
      if(previous){
        this.connectAssignedAudio();
        const fade=new MusicCrossfade(previous,{audio,source:this.assignedSource,gain:this.assignedGain},()=>this.assignedMusicLevel(),this.ctx,fadeMs,()=>{if(this.crossfade===fade)this.crossfade=undefined;});
        this.crossfade=fade;fade.start(this.playAssignedAudio());
      }else this.playAssignedAudio();
      return;
    }

    const ctx = this.initContext();
    if (!ctx) return;

    this.profile=soundFromId(targetTrackId);
    const track = this.profile??AudioManager.TRACKS.find(t => t.id === this.currentTrackId) ?? AudioManager.TRACKS[0];
    const stepIntervalMs = (60 / track.bpm / 4) * 1000; // 16th notes

    this.bgmStep=0;this.nextNoteTime=ctx.currentTime+.04;
    this.bgmGain?.gain.setValueAtTime(.001,ctx.currentTime);
    this.bgmGain?.gain.setTargetAtTime(this.bgmVolume*.12,ctx.currentTime,.25);
    if(this.profile)this.startAmbience(this.profile.ambient);
    const schedule=()=>{if(ctx.state!=='running')return;if(this.nextNoteTime<ctx.currentTime-.1)this.nextNoteTime=ctx.currentTime+.02;while(this.nextNoteTime<ctx.currentTime+.12){this.tickBGM(this.nextNoteTime);this.nextNoteTime+=stepIntervalMs/1000;}};
    schedule();this.bgmIntervalId=window.setInterval(schedule,25);
  }
  private scheduleAssignedRecovery(audio:HTMLAudioElement,file:string):void {
    if(this.assignedAudio!==audio || this.assignedRecovery!==undefined || audio.paused)return;
    const position=audio.currentTime;
    this.assignedRecovery=setTimeout(()=>{
      this.assignedRecovery=undefined;
      if(this.assignedAudio!==audio || audio.paused || this.isMuted || document.hidden ||
         audio.seeking || audio.readyState>=3 || Math.abs(audio.currentTime-position)>.15)return;
      const cached=this.cachedMusicSources?.get(file);
      if(cached && audio.src!==cached)this.useCachedStream(audio,cached);
    },3500);
  }

  private playAssignedAudio():Promise<void> {
    const audio=this.assignedAudio;
    this.connectAssignedAudio();
    if(this.assignedPlayback)return this.assignedPlayback;
    if(!audio||!this.audioUnlocked||this.isMuted||document.hidden)return Promise.resolve();
    if(!audio.paused&&audio.readyState>=2)return Promise.resolve();
    const file=musicFileForId(this.currentTrackId),offline=typeof navigator!=='undefined'&&navigator.onLine===false;
    if(offline&&(!file||!this.cachedMusicSources?.has(file))){
      audio.pause();
      return Promise.resolve();
    }
    if(offline&&file){
      const cached=this.cachedMusicSources.get(file)!;
      if(audio.src!==cached && audio.readyState<2){
        const position=audio.currentTime;
        audio.src=cached;
        if(position>0)audio.currentTime=position;
        this.applyAssignedVolume();
      }
    }
    const playback=audio.play();this.assignedPlayback=playback;
    void playback.catch(()=>{/* A later gesture can retry browser-blocked playback. */}).finally(()=>{
      if(this.assignedPlayback===playback)this.assignedPlayback=undefined;
    });
    return playback;
  }
  /** Called in the Play gesture, then awaited while clouds cover scene preparation. */
  async prepareMinigameMusic(game:"sota"|"bombas"|"buscados",signal?:AbortSignal):Promise<void>{
    if(typeof navigator!=='undefined'&&navigator.onLine===false)throw new Error('Música no disponible sin conexión.');
    if(signal?.aborted)return;
    this.startMinigame(game);
    const audio=this.assignedAudio,target=`mini_${game}`;
    if(!audio||this.isMuted)return;
    await new Promise<void>(resolve=>{
      let done=false;
      const finish=()=>{if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',finish);resolve();};
      const fallback=()=>{
        if(done)return;
        if(!signal?.aborted&&this.currentTrackId===target&&!this.isMuted&&this.bgmIntervalId===null){
          this.failedFileTrack=target;this.startBGM(target,true);
        }
        finish();
      };
      const timer=setTimeout(fallback,15000);
      signal?.addEventListener('abort',finish,{once:true});
      void this.playAssignedAudio().then(()=>{
        if(signal?.aborted||this.isMuted||this.currentTrackId!==target){finish();return;}
        if(this.assignedAudio===audio&&!audio.paused)finish();else fallback();
      }).catch(fallback);
    });
  }
  private tickBGM(scheduledTime?:number): void {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx || !this.bgmGain) return;

    const now=scheduledTime??ctx.currentTime;
    if(this.profile){const i=this.bgmStep++%32,melody=this.profile.melody[i],bass=this.profile.bass[i];if(melody)this.note(melody,now,.24,.045,this.profile.wave,this.bgmGain);if(bass)this.note(bass,now,.32,.035,'sine',this.bgmGain);return;}
    const step = this.bgmStep % 16;
    this.bgmStep++;

    // Notes for tracks (frequencies in Hz)
    const notesJungleMelody = [261.6, 0, 329.6, 0, 392.0, 440.0, 392.0, 0, 329.6, 0, 261.6, 293.7, 329.6, 0, 293.7, 0];
    const notesJungleBass = [130.8, 130.8, 0, 130.8, 164.8, 0, 196.0, 0, 146.8, 0, 146.8, 0, 196.0, 0, 130.8, 0];

    const notesArcadeMelody = [440.0, 493.9, 523.3, 587.3, 659.3, 587.3, 523.3, 493.9, 440.0, 392.0, 440.0, 523.3, 659.3, 0, 783.9, 0];
    const notesArcadeBass = [110.0, 0, 110.0, 0, 130.8, 0, 146.8, 0, 110.0, 0, 110.0, 0, 164.8, 0, 146.8, 0];

    const notesSkyMelody = [392.0, 0, 0, 440.0, 523.3, 0, 587.3, 0, 659.3, 0, 587.3, 0, 523.3, 0, 440.0, 0];
    const notesSkyBass = [98.0, 0, 0, 0, 130.8, 0, 0, 0, 146.8, 0, 0, 0, 164.8, 0, 0, 0];

    const notesCyberMelody = [293.7, 329.6, 349.2, 0, 440.0, 0, 523.3, 440.0, 349.2, 0, 293.7, 0, 329.6, 349.2, 392.0, 0];
    const notesCyberBass = [73.4, 73.4, 0, 73.4, 87.3, 87.3, 0, 87.3, 98.0, 98.0, 0, 98.0, 110.0, 0, 73.4, 0];

    let melodyFreq = 0;
    let bassFreq = 0;

    switch (this.currentTrackId) {
      case "arcade_rush":
        melodyFreq = notesArcadeMelody[step];
        bassFreq = notesArcadeBass[step];
        break;
      case "sky_waltz":
        melodyFreq = notesSkyMelody[step];
        bassFreq = notesSkyBass[step];
        break;
      case "cyber_wave":
        melodyFreq = notesCyberMelody[step];
        bassFreq = notesCyberBass[step];
        break;
      case "jungle_groove":
      default:
        melodyFreq = notesJungleMelody[step];
        bassFreq = notesJungleBass[step];
        break;
    }

    // Play melody note
    if (melodyFreq > 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = this.currentTrackId === "cyber_wave" ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(melodyFreq, now);

      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      osc.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(now);
      osc.stop(now + 0.14);
    }

    // Play bass note
    if (bassFreq > 0) {
      const bOsc = ctx.createOscillator();
      const bGain = ctx.createGain();
      bOsc.type = "square";
      bOsc.frequency.setValueAtTime(bassFreq, now);

      bGain.gain.setValueAtTime(0.04, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      bOsc.connect(bGain);
      bGain.connect(this.bgmGain);
      bOsc.start(now);
      bOsc.stop(now + 0.12);
    }
  }

  stopBGM(): void {
    clearTimeout(this.assignedRecovery);
    this.assignedRecovery=undefined;
    this.crossfade?.cancel();this.crossfade=undefined;
    this.assignedSource?.disconnect();this.assignedGain?.disconnect();this.assignedSource=undefined;this.assignedGain=undefined;
    this.minigameMix=false;
    if(this.sfxGain&&this.ctx)this.sfxGain.gain.setValueAtTime(this.effectsLevel(),this.ctx.currentTime);
    if(this.assignedAudio){this.assignedAudio.pause();this.assignedAudio.removeAttribute('src');this.assignedAudio.load();this.assignedAudio=undefined;}
    this.assignedPlayback=undefined;
    this.ambientSource?.stop();this.ambientSource?.disconnect();this.ambientFilter?.disconnect();this.ambientGain?.disconnect();this.ambientSource=undefined;this.ambientFilter=undefined;this.ambientGain=undefined;
    this.stopMenuBGM();
    this.bgmRequested = false;
    if (this.bgmIntervalId !== null) {
      clearInterval(this.bgmIntervalId);
      this.bgmIntervalId = null;
    }
  }

  setBGMTrack(trackId: string): void {
    if (this.bgmIntervalId !== null) {
      this.startBGM(trackId);
    }else this.currentTrackId = trackId;
  }

  getCurrentBGMTrack(): string {
    return this.currentTrackId;
  }

  toggleMute(): boolean {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  getMuted(): boolean {
    return this.isMuted;
  }
}




