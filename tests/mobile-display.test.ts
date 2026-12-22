import {afterEach,expect,it,vi} from 'vitest';
import {enterMobileDisplay,watchPhoneRotation} from '../src/core/MobileDisplay';

afterEach(()=>vi.unstubAllGlobals());

it.each(['iPhone','Android','Macintosh'])('shows a dismissible rotation prompt for %s',agent=>{
  vi.stubGlobal('navigator',{userAgent:agent,maxTouchPoints:5});
  const button={onclick:()=>{}};
  const notice={hidden:true,className:'',innerHTML:'',setAttribute:vi.fn(),remove:vi.fn(),querySelector:()=>button};
  const portrait={matches:true,addEventListener:vi.fn(),removeEventListener:vi.fn()};
  vi.stubGlobal('window',{matchMedia:()=>portrait});
  vi.stubGlobal('document',{createElement:()=>notice,body:{append:vi.fn()}});
  const update=vi.fn();
  const dispose=watchPhoneRotation(update);
  expect(notice.hidden).toBe(false);
  expect(update).toHaveBeenLastCalledWith(true);
  button.onclick();
  expect(update).toHaveBeenLastCalledWith(false);
  dispose();
  expect(notice.remove).toHaveBeenCalledOnce();
  expect(portrait.removeEventListener).toHaveBeenCalledWith('change',portrait.addEventListener.mock.calls[0][1]);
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
