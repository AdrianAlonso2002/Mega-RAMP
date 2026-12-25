import {afterEach,expect,it,vi} from 'vitest';
import {enterMobileDisplay,watchPhoneRotation} from '../src/core/MobileDisplay';

afterEach(()=>vi.unstubAllGlobals());

function stubMobile(agent:string){
  vi.stubGlobal('navigator',{userAgent:agent,maxTouchPoints:5});
  const button={onclick:()=>{}};
  const notice={hidden:true,className:'',innerHTML:'',setAttribute:vi.fn(),remove:vi.fn(),querySelector:()=>button};
  const portrait={matches:true,addEventListener:vi.fn(),removeEventListener:vi.fn()};
  vi.stubGlobal('window',{matchMedia:()=>portrait});
  vi.stubGlobal('document',{createElement:()=>notice,body:{append:vi.fn()}});
  return {button,notice,portrait};
}

it.each(['iPhone','Android','Macintosh'])('shows a dismissible rotation prompt for %s and remembers the dismissal',agent=>{
  const {button,notice,portrait}=stubMobile(agent);
  const update=vi.fn();
  const watcher=watchPhoneRotation(update);
  expect(notice.hidden).toBe(false);
  expect(update).toHaveBeenCalledTimes(1);
  expect(update).toHaveBeenLastCalledWith(true);
  expect(document.body.append).toHaveBeenCalledWith(notice);
  const onChange=portrait.addEventListener.mock.calls[0][1] as ()=>void;
  button.onclick();
  expect(notice.hidden).toBe(true);
  expect(update).toHaveBeenLastCalledWith(false);
  expect(update).toHaveBeenCalledTimes(2);
  // Rotating away and back must not show the dismissed notice again.
  portrait.matches=false;onChange();
  expect(notice.hidden).toBe(true);
  portrait.matches=true;onChange();
  expect(notice.hidden).toBe(true);
  expect(update).toHaveBeenCalledTimes(2);
  watcher.sync();
  expect(notice.hidden).toBe(true);
  watcher.dispose();
  expect(notice.remove).toHaveBeenCalledOnce();
  expect(portrait.removeEventListener).toHaveBeenCalledWith('change',onChange);
});

it('only covers screens allowed by the caller and releases the cover when hiding',()=>{
  const {notice,portrait}=stubMobile('Android');
  let allowed=false;
  const update=vi.fn();
  const watcher=watchPhoneRotation(update,()=>allowed);
  expect(notice.hidden).toBe(true);
  expect(update).not.toHaveBeenCalled();
  allowed=true;watcher.sync();
  expect(notice.hidden).toBe(false);
  expect(update).toHaveBeenLastCalledWith(true);
  allowed=false;watcher.sync();
  expect(notice.hidden).toBe(true);
  expect(update).toHaveBeenLastCalledWith(false);
  allowed=true;watcher.sync();
  const onChange=portrait.addEventListener.mock.calls[0][1] as ()=>void;
  portrait.matches=false;onChange();
  expect(notice.hidden).toBe(true);
  expect(update).toHaveBeenLastCalledWith(false);
  portrait.matches=true;onChange();
  expect(notice.hidden).toBe(false);
  expect(update).toHaveBeenLastCalledWith(true);
  watcher.dispose();
  expect(update).toHaveBeenLastCalledWith(false);
  expect(notice.remove).toHaveBeenCalledOnce();
});

it('does nothing on desktop user agents',()=>{
  const createElement=vi.fn();
  vi.stubGlobal('navigator',{userAgent:'Mozilla/5.0 (Windows NT 10.0)',maxTouchPoints:0});
  vi.stubGlobal('document',{createElement});
  vi.stubGlobal('window',{});
  const update=vi.fn();
  const watcher=watchPhoneRotation(update,()=>true);
  watcher.sync();watcher.dispose();
  expect(createElement).not.toHaveBeenCalled();
  expect(update).not.toHaveBeenCalled();
});

it('keeps the title screen uncovered and syncs the notice when the game screen changes',async()=>{
  const {readFileSync}=await import('node:fs');
  const game=readFileSync('src/game/Game.ts','utf8').replace(/\s+/g,'');
  const has=(snippet:string)=>game.includes(snippet.replace(/\s+/g,''));
  expect(has('() => this.state.screen !== "title"')).toBe(true);
  expect(has('this.phoneRotation?.sync()')).toBe(true);
  expect(has('this.phoneRotation?.dispose()')).toBe(true);
  expect(has('this.rotationScreen !== this.state.screen')).toBe(true);
});

it('continues when Android rejects fullscreen and orientation lock',async()=>{
  const reject=vi.fn(async()=>{throw new Error('Rejected');});
  vi.stubGlobal('navigator',{userAgent:'Android'});
  vi.stubGlobal('window',{matchMedia:()=>({matches:false})});
  vi.stubGlobal('document',{fullscreenEnabled:true,documentElement:{requestFullscreen:reject}});
  vi.stubGlobal('screen',{orientation:{lock:reject}});
  await expect(enterMobileDisplay()).resolves.toBeUndefined();
  expect(reject).toHaveBeenCalledTimes(2);
});
