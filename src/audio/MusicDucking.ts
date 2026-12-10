/** A short-lived envelope, independent of track changes and the player's volume setting. */
export class MusicDucking {
  level=1;
  private target=1;
  private timer?:ReturnType<typeof setInterval>;
  constructor(private readonly apply:(level:number,previous:number)=>void){}
  setActive(active:boolean):void {
    const target=active?.72:1;
    if(target===this.target)return;
    this.target=target;clearInterval(this.timer);
    const from=this.level,start=performance.now(),duration=active?180:900;
    this.timer=setInterval(()=>{
      const progress=Math.min(1,(performance.now()-start)/duration),previous=this.level;
      this.level=from+(target-from)*progress*progress*(3-2*progress);
      this.apply(this.level,previous);
      if(progress===1){clearInterval(this.timer);this.timer=undefined;}
    },25);
  }
}
