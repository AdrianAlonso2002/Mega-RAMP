import { escapeHtml } from "../core/EscapeHtml";

export type CloudDirection = "forward" | "back";
/** Two cached vector layers, animated only during navigation. No canvas or frame loop. */
export class CloudTransition {
  private readonly overlay: HTMLElement;
  private readonly wings: HTMLElement[];
  private animations: Animation[] = [];
  private disposed = false;
  private busy = false;
  private failed = false;
  private stopRetry?:()=>void;
  private controller?: AbortController;
  constructor(container: HTMLElement) {
    this.overlay =
      document.getElementById("startup-clouds") ??
      document.createElement("div");
    this.overlay.id = "startup-clouds";
    this.overlay.className = "cloud-transition";
    this.overlay.setAttribute("aria-hidden", "true");
    this.overlay.innerHTML =
      '<span class="cloud-transition-wing"></span><span class="cloud-transition-wing"></span>';
    const host=document.body??container;
    if (this.overlay.parentElement!==host) host.appendChild(this.overlay);
    this.wings = Array.from(this.overlay.children) as HTMLElement[];
  }
  get active() {
    return this.busy;
  }
  // Start the reveal on a fresh document timeline. A long synchronous menu
  // build can otherwise consume the animation before its first painted frame.
  private coveredPaint(signal:AbortSignal):Promise<void> {
    if (!window.requestAnimationFrame || signal.aborted) return Promise.resolve();
    return new Promise(resolve=>{
      let frame=0;
      const finish=()=>{
        window.cancelAnimationFrame(frame);
        signal.removeEventListener('abort',finish);
        resolve();
      };
      signal.addEventListener('abort',finish,{once:true});
      frame=window.requestAnimationFrame(()=>{frame=window.requestAnimationFrame(finish);});
    });
  }
  private async move(from: number[], to: number[], signal: AbortSignal) {
    if (signal.aborted) return;
    const reduce =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const duration=reduce?100:to[0]===0?380:420;
    const fallbacks:Promise<void>[]=[];
    const fallback=(wing:HTMLElement,i:number)=>{
      if(!window.requestAnimationFrame||signal.aborted)return;
      fallbacks.push(new Promise<void>(resolve=>{
        let frame=0,elapsed=0,last:number|undefined;
        const finish=()=>{
          window.cancelAnimationFrame(frame);
          signal.removeEventListener('abort',finish);
          resolve();
        };
        const tick=(time:number)=>{
          if(last!==undefined)elapsed+=Math.min(50,time-last);
          last=time;
          const t=Math.min(1,elapsed/duration),u=t*t*(3-2*t);
          if(reduce)wing.style.opacity=String(to[i]===0?u:1-u);
          else wing.style.transform=`translateX(${from[i]+(to[i]-from[i])*u}vw)`;
          if(t<1)frame=window.requestAnimationFrame(tick);
          else finish();
        };
        signal.addEventListener('abort',finish,{once:true});
        frame=window.requestAnimationFrame(tick);
      }));
    };
    const owners=new Map<Animation,number>();
    const animations = this.wings
      .map((wing, i) => {
        // Reduced motion changes visibility without a sweeping full-screen movement.
        const frames = reduce
          ? [
              { opacity: from[i] === 0 ? 1 : 0 },
              { opacity: to[i] === 0 ? 1 : 0 },
            ]
          : [
              { transform: `translateX(${from[i]}vw)` },
              { transform: `translateX(${to[i]}vw)` },
            ];
        wing.style.transform=reduce?'translateX(0)':`translateX(${from[i]}vw)`;
        wing.style.opacity=reduce&&from[i]!==0?'0':'1';
        try{
          const animation=wing.animate(frames, {
          duration,
          easing: "cubic-bezier(.45,0,.2,1)",
          fill: "both",
          });
          owners.set(animation,i);
          return animation;
        }catch{
          fallback(wing,i);
          return undefined;
        }
      })
      .filter((a): a is Animation => Boolean(a));
    const previous = this.animations;
    this.animations = animations;
    previous.forEach((a) => a.cancel());
    // Some standalone WebKit windows fail to settle Animation.finished after suspension.
    // Bound only the animation; asset preparation below must still finish before revealing.
    await Promise.all(animations.map((animation)=>new Promise<void>(resolve=>{
      let done=false;
      const finish=()=>{done=true;clearTimeout(timer);signal.removeEventListener('abort',finish);resolve();};
      const recover=()=>{
        if(done)return;
        finish();
        const index=owners.get(animation);
        if(index!==undefined&&!signal.aborted&&this.animations===animations){
          animation.cancel();
          fallback(this.wings[index],index);
        }
      };
      // Do not tear down a pending/running animation on a suspended timeline.
      const check=()=>{
        if(document.hidden && (animation.pending || animation.playState==='running')){
          timer=setTimeout(check,250);
          return;
        }
        if(animation.pending||animation.playState==='running')recover();
        else finish();
      };
      let timer=setTimeout(check,duration+250);
      signal.addEventListener('abort',finish,{once:true});
      if(animation.finished?.then)void animation.finished.then(finish,recover);
    })));
    if(fallbacks.length)await Promise.all(fallbacks);
    if(!signal.aborted)this.wings.forEach((wing,i)=>{
      wing.style.transform=`translateX(${to[i]}vw)`;
      wing.style.opacity=reduce?(to[i]===0?'1':'0'):'1';
    });
  }
  async run(
    direction: CloudDirection,
    prepare: (signal: AbortSignal) => Promise<void>,
    initial = false,
  ): Promise<void> {
    if (this.busy || this.disposed) return;
    this.stopRetry?.();
    this.busy = true;
    const resumeCovered=this.failed;
    this.overlay.querySelector('.cloud-retry-panel')?.remove();
    this.overlay.classList.remove('is-waiting');
    this.overlay.setAttribute('aria-hidden','true');
    this.controller = new AbortController();
    const signal = this.controller.signal;
    this.overlay.hidden = false;
    if(initial||resumeCovered)this.wings.forEach(wing=>{
      wing.style.transform='translateX(0)';
      wing.style.opacity='1';
    });
    const sign = direction === "forward" ? 1 : -1;
    try {
      if (!initial&&!resumeCovered) await this.move([-145 * sign, -145 * sign], [0, 0], signal);
      if (signal.aborted) return;
      let abort: () => void = () => {};
      const cancelled = new Promise<void>((resolve) => {
        abort = resolve;
        signal.addEventListener("abort", abort, { once: true });
      });
      try {
        const status=setTimeout(()=>{
          this.overlay.classList.add('is-waiting');
          this.overlay.setAttribute('data-status','Preparando la pantalla…');
        },1500);
        const timeout=setTimeout(()=>this.overlay.setAttribute('data-status','Esperando recursos…'),4000);
        const offerExit=setTimeout(()=>{
          const exit=document.createElement('button');
          exit.type='button';
          exit.className='btn btn-menu cloud-stop';
          exit.textContent='Interrumpir carga';
          exit.onclick=()=>this.controller?.abort();
          this.overlay.setAttribute('aria-hidden','false');
          this.overlay.append(exit);
        },8000);
        let deadline:ReturnType<typeof setTimeout>|undefined;
        try {
          const stalled=new Promise<never>((_,reject)=>{
            deadline=setTimeout(()=>reject(new Error('La pantalla tarda demasiado en responder.')),15000);
          });
          await Promise.race([prepare(signal),cancelled,stalled]);
          if(signal.aborted && this.overlay.querySelector('.cloud-stop') && !this.disposed){
            throw new DOMException('Carga interrumpida','AbortError');
          }
        } finally {
          clearTimeout(offerExit);
          this.overlay.querySelector('.cloud-stop')?.remove();
          this.overlay.setAttribute('aria-hidden','true');
          clearTimeout(status);
          clearTimeout(timeout);
          clearTimeout(deadline);
          this.overlay.removeAttribute?.('data-status');
          this.overlay.classList.remove('is-waiting');
        }
      } finally {
        signal.removeEventListener("abort", abort);
      }
      if (signal.aborted) return;
      // The inline background covers the very first HTML paint, before SVG decoding.
      this.wings.forEach(wing=>{
        wing.style.transform='translateX(0)';
        wing.style.opacity='1';
      });
      await this.coveredPaint(signal);
      if(signal.aborted)return;
      this.overlay.style.background = "none";
      await this.move(
        [0, 0],
        initial ? [-145, 145] : [145 * sign, 145 * sign],
        signal,
      );
      this.failed=false;
    } catch(error) {
      this.controller?.abort();
      this.failed=true;
      throw error;
    } finally {
      this.animations.forEach((a) => a.cancel());
      this.animations = [];
      if(!this.failed)this.overlay.hidden = true;
      this.busy = false;
      this.controller = undefined;
    }
  }
  cancel():void {
    this.stopRetry?.();
    this.overlay.querySelector('.cloud-stop')?.remove();
    this.controller?.abort();
    this.animations.forEach((animation)=>animation.cancel());
    this.animations=[];
    this.overlay.querySelector('.cloud-retry-panel')?.remove();
    this.overlay.classList.remove('is-waiting');
    this.overlay.hidden=true;
  }
  showRetry(onRetry:()=>void,onBack?:()=>void):void {
    this.stopRetry?.();
    this.overlay.querySelector('.cloud-retry-panel')?.remove();
    this.overlay.setAttribute('aria-hidden','false');
    const panel=document.createElement('div');panel.className='cloud-retry-panel';panel.setAttribute('role','alert');
    panel.innerHTML='<strong>Esperando conexión…</strong><p>Cuando la conexión vuelva, se cargará automáticamente</p><button class="btn btn-main" type="button">Reintentar</button>';
    if(typeof navigator!=='undefined' && navigator.onLine){
      panel.querySelector('strong')!.textContent='La carga se ha interrumpido';
      panel.querySelector('p')!.textContent='Puedes volver a intentarlo.';
    }
    let retried=false;
    let waitTimer:ReturnType<typeof setTimeout>|undefined;
    const retry=()=>{
      if(retried)return;
      if(typeof navigator!=='undefined'&&navigator.onLine===false){
        const status=panel.querySelector('p')!;status.textContent='Esperando a que vuelva la conexión…';
        return;
      }
      retried=true;
      if(waitTimer)clearTimeout(waitTimer);
      window.removeEventListener('online',retry);
      waitTimer=setTimeout(onRetry,300);
    };
    this.stopRetry=()=>{
      window.removeEventListener('online',retry);
      clearTimeout(waitTimer);
      this.stopRetry=undefined;
    };
    if(onBack){
      const back=document.createElement('button');
      back.className='btn btn-menu';
      back.textContent='Volver al menú';
      back.onclick=()=>{this.stopRetry?.();onBack();};
      panel.append(back);
    }
    panel.querySelector('button')!.addEventListener('click',retry);
    window.addEventListener('online',retry,{once:true});
    this.overlay.append(panel);this.overlay.hidden=false;
    this.overlay.classList.add('is-waiting');
    panel.querySelector('button')!.focus({preventScroll:true});
  }
  showOfflineLevel(onBack:()=>void):void {
    this.showOfflineEditor(onBack,'No puedes cargar un nivel sin conexión','Los niveles deben descargarse con conexión. Vuelve a Mundos y reinténtalo al recuperar la red.','Volver a Mundos');
  }
  showOfflineEditor(onBack:()=>void,title='No puedes editar sin conexión',description='El editor 3D necesita descargar sus recursos. Vuelve al menú y vuelve a intentarlo con conexión.',button='Volver al menú'):void {
    this.overlay.querySelector('.cloud-retry-panel')?.remove();
    this.overlay.setAttribute('aria-hidden','false');
    this.overlay.hidden=false;
    this.overlay.classList.add('is-waiting');
    this.wings.forEach((wing)=>{wing.style.transform='translateX(0)';wing.style.opacity='1';});
    const panel=document.createElement('div');panel.className='cloud-retry-panel';panel.setAttribute('role','alert');
    panel.innerHTML=`<strong>${escapeHtml(title)}</strong><p>${escapeHtml(description)}</p><button class="btn btn-main" type="button">${escapeHtml(button)}</button>`;
    panel.querySelector('button')!.addEventListener('click',()=>{panel.remove();this.overlay.classList.remove('is-waiting');onBack();},{once:true});
    this.overlay.append(panel);panel.querySelector('button')!.focus({preventScroll:true});
  }
  destroy() {
    this.stopRetry?.();
    this.disposed = true;
    this.controller?.abort();
    this.animations.forEach((a) => a.cancel());
    this.overlay.remove();
  }
}
