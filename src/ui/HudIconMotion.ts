/** One bounded envelope per icon, sampled by the existing HUD loop (no timers or extra RAF). */
class IconPulse {
  private from=1;
  private peak=1;
  private started=-Infinity;
  constructor(private readonly release=550,private readonly attack=90) {}
  trigger(peak:number,now:number):void {
    this.from=this.sample(now);this.peak=peak;this.started=now;
  }
  sample(now:number):number {
    const elapsed=Math.max(0,now-this.started);
    if(elapsed<this.attack)return this.from+(this.peak-this.from)*(1-(1-elapsed/this.attack)**3);
    const progress=Math.min(1,(elapsed-this.attack)/this.release);
    return 1+(this.peak-1)*(1-progress)**3;
  }
  reset():void {this.from=1;this.peak=1;this.started=-Infinity;}
}

export class HudIconMotion {
  private readonly lifePulse=new IconPulse(450);
  private readonly itemPulse=new IconPulse(650);
  private readonly bombPulse=new IconPulse(450);
  private lastLives?:number;
  private lastItems?:number;
  private lastBombElapsed?:number;
  private enabled=true;
  private visible=true;
  private readonly scales=[1,1,1];
  private readonly icons:readonly HTMLElement[];
  constructor(life:HTMLElement,item:HTMLElement,bomb:HTMLElement) {this.icons=[life,item,bomb];}
  private apply(index:number,scale:number):void {
    // Keep idle frames free of style writes; only composite scale, never dimensions/layout.
    const rounded=Math.round(scale*1000)/1000;
    if(this.scales[index]===rounded)return;
    this.scales[index]=rounded;this.icons[index].style.transform=rounded===1?'':`scale(${rounded})`;
  }
  setEnabled(enabled:boolean):void {this.enabled=enabled;if(!enabled)this.clear();}
  setVisible(visible:boolean):void {this.visible=visible;if(!visible)this.clear();}
  resetItems():void {this.lastItems=undefined;this.itemPulse.reset();this.apply(1,1);}
  resetBomb():void {this.lastBombElapsed=undefined;this.bombPulse.reset();this.apply(2,1);}
  private clear():void {
    this.lifePulse.reset();this.itemPulse.reset();this.bombPulse.reset();
    for(let i=0;i<3;i++)this.apply(i,1);
  }
  update(lives:number,items:number,bombElapsed:number,remaining:number,now=performance.now()):void {
    const active=this.enabled&&this.visible;
    if(active) {
      if(this.lastLives!==undefined&&lives!==this.lastLives)this.lifePulse.trigger(lives>this.lastLives?1.22:.78,now);
      if(this.lastItems!==undefined&&items>this.lastItems)this.itemPulse.trigger(1.28,now);
      if(remaining>10&&this.lastBombElapsed!==undefined&&bombElapsed>=this.lastBombElapsed&&
        Math.floor(bombElapsed/10)>Math.floor(this.lastBombElapsed/10))this.bombPulse.trigger(1.18,now);
      if(this.lastBombElapsed!==undefined&&bombElapsed<this.lastBombElapsed)this.bombPulse.reset();
      this.apply(0,this.lifePulse.sample(now));this.apply(1,this.itemPulse.sample(now));
      if(remaining>0&&remaining<=10) {
        // The countdown itself supplies the phase: pausing/finishing freezes the heartbeat.
        // Replace the ten-second pulse rather than adding a second animation on top.
        const elapsed=10-remaining,cycles=2.2*elapsed+.06*elapsed*elapsed;
        this.apply(2,1+.24*(.5-.5*Math.cos(cycles*Math.PI*2)));
      }else this.apply(2,remaining===0?1:this.bombPulse.sample(now));
    }
    this.lastLives=lives;this.lastItems=items;this.lastBombElapsed=bombElapsed;
  }
}
