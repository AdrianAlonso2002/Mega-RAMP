export interface MusicStream {
  audio:HTMLAudioElement;
  source?:MediaElementAudioSourceNode;
  gain?:GainNode;
}

/** At most two streams, and a short timer only while their mix is changing. */
export class MusicCrossfade {
  private closed=false;
  private startedAt=0;
  private timer?:ReturnType<typeof setInterval>;
  private deadline?:ReturnType<typeof setTimeout>;
  private progress=0;
  private readonly previousLevel:number;
  constructor(
    private readonly previous:MusicStream,
    private readonly current:MusicStream,
    private readonly volume:()=>number,
    private readonly context:AudioContext|undefined,
    private readonly duration:number,
    private readonly complete:()=>void,
  ){
    const level=previous.gain?.gain.value??previous.audio.volume;
    this.previousLevel=Math.min(1,Math.max(0,level/(volume()||1)));
    this.apply();
  }
  owns(audio:HTMLAudioElement):boolean{return this.current.audio===audio;}
  private write(stream:MusicStream,volume:number,smooth:boolean):void{
    if(stream.gain&&this.context){
      stream.audio.volume=1;const now=this.context.currentTime;
      stream.gain.gain.cancelScheduledValues(now);
      if(smooth)stream.gain.gain.setTargetAtTime(volume,now,.012);
      else stream.gain.gain.setValueAtTime(volume,now);
    }
    else stream.audio.volume=volume;
  }
  apply(smooth=false):void{
    if(this.closed)return;
    const mix=this.progress*this.progress*(3-2*this.progress),volume=this.volume();
    this.write(this.previous,volume*this.previousLevel*(1-mix),smooth);
    this.write(this.current,volume*mix,smooth);
  }
  start(ready:Promise<void>):void{
    // Keep the outgoing music audible while the incoming stream buffers.
    this.deadline=setTimeout(()=>this.finish(),10000);
    void ready.then(()=>{
      if(this.closed)return;
      clearTimeout(this.deadline);this.startedAt=performance.now();
      this.timer=setInterval(()=>{
        this.progress=Math.min(1,(performance.now()-this.startedAt)/this.duration);
        this.apply(true);if(this.progress===1)this.finish();
      },25);
    },()=>this.finish());
  }
  finish():void{
    if(this.closed)return;
    this.progress=1;this.apply();this.cancel();this.complete();
  }
  cancel():void{
    if(this.closed)return;this.closed=true;
    clearInterval(this.timer);clearTimeout(this.deadline);
    this.previous.audio.pause();this.previous.audio.removeAttribute('src');this.previous.audio.load();
    this.previous.source?.disconnect();this.previous.gain?.disconnect();
  }
}
