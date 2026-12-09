/** One delegated listener survives menu rerenders and runs before navigation replaces a button. */
export function bindMenuSounds(root:HTMLElement,play:()=>void):()=>void {
 const click=(event:Event)=>{
  const target=event.target;
  if(!(target instanceof Element))return;
  const control=target.closest<HTMLElement>('button,.char-card');
  if(!control||!root.contains(control)||control.matches(':disabled,[aria-disabled="true"]')||control.closest('[inert],[data-ui-sound="off"]'))return;
  // Map pins and minigame canvases retain their own interaction sounds.
  if(control.id==='btn-test-clear-level')return;
  if(control.closest('.mini-session')&&!control.closest('.mini-play-header,.mini-overlay'))return;
  play();
 };
 root.addEventListener('click',click,true);
 return ()=>root.removeEventListener('click',click,true);
}
