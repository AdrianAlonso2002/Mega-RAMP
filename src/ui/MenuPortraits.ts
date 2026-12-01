import {SpriteTextures} from '../rendering/SpriteTextures';

/** Local transforms animate the shell; the orbit's phase and speed never change. */
export function bindMenuPortraits(root:HTMLElement):()=>void {
  const controller=new AbortController(),cleanups:(()=>void)[]=[];
  const reduced=()=>document.documentElement.dataset.effects==='reduced'||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.querySelectorAll<HTMLElement>('[data-orbit-char],#title-char-avatar').forEach(ball=>{
    const orbit=ball.hasAttribute('data-orbit-char');
    const character=ball.dataset.orbitChar??ball.dataset.character!;
    const skin=ball.dataset.orbitSkin??ball.dataset.skin!;
    const face=ball.querySelector<HTMLElement>('.title-ball-face')!;
    const shell=orbit?ball.querySelector<HTMLElement>('.title-ball-shell')!:ball;
    const size=orbit?80:112;
    let timer:ReturnType<typeof setTimeout>|undefined,animation:Animation|undefined;
    const show=(state:'normal'|'happy')=>{
      face.replaceChildren(SpriteTextures.getCharacterAvatarCanvas(character,size,skin,state));
      ball.dataset.expression=state;
    };
    show('normal');
    if(orbit){
      ball.addEventListener('pointerenter',()=>{
        SpriteTextures.getCharacterAvatarCanvas(character,size,skin,'happy');
      },{signal:controller.signal});
      ball.addEventListener('click',()=>{
        clearTimeout(timer);animation?.cancel();show('happy');
        if(!reduced())animation=shell.animate([
          {transform:'translateY(0) scale(1)'},
          {transform:'translateY(-9px) scale(1.09)',offset:.22},
          {transform:'translateY(0) scale(1.03,.96)',offset:.45},
          {transform:'translateY(-4px) scale(1.04)',offset:.68},
          {transform:'translateY(0) scale(1)'}
        ],{duration:900,easing:'cubic-bezier(.25,.6,.35,1)'});
        timer=setTimeout(()=>show('normal'),1400);
      },{signal:controller.signal});
    }else{
      ball.addEventListener('pointerenter',event=>{if(event.pointerType!=='touch')show('happy');},{signal:controller.signal});
      ball.addEventListener('pointerleave',()=>show('normal'),{signal:controller.signal});
      ball.addEventListener('focus',()=>show('happy'),{signal:controller.signal});
      ball.addEventListener('blur',()=>show('normal'),{signal:controller.signal});
    }
    cleanups.push(()=>{clearTimeout(timer);animation?.cancel();});
  });
  return ()=>{controller.abort();for(const cleanup of cleanups)cleanup();};
}
