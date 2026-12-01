import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {exportSaveFile} from '../src/ui/SaveFile';

let link:{href:string;download:string;hidden:boolean;click:ReturnType<typeof vi.fn>;remove:ReturnType<typeof vi.fn>};
beforeEach(()=>{
  vi.useFakeTimers();
  link={href:'',download:'',hidden:false,click:vi.fn(),remove:vi.fn()};
  vi.stubGlobal('document',{createElement:()=>link,body:{append:vi.fn()}});
  vi.spyOn(URL,'createObjectURL').mockReturnValue('blob:save-test');
  vi.spyOn(URL,'revokeObjectURL').mockImplementation(()=>{});
});
afterEach(()=>{vi.useRealTimers();vi.restoreAllMocks();vi.unstubAllGlobals();});
it('sends an unchanged JSON file to the native sharing interface when supported',async()=>{
  const share=vi.fn<(data:ShareData)=>Promise<void>>(async()=>{});vi.stubGlobal('navigator',{canShare:()=>true,share});
  expect(await exportSaveFile('{"admin":false}','save.json')).toBe('shared');
  const file=share.mock.calls[0]![0].files![0];
  expect(file.name).toBe('save.json');expect(file.type).toBe('application/json');expect(await file.text()).toBe('{"admin":false}');
  expect(link.click).not.toHaveBeenCalled();
});
it('downloads with an attached link and gives Safari time to consume the blob',async()=>{
  vi.stubGlobal('navigator',{});
  expect(await exportSaveFile('{}','save.json')).toBe('downloaded');
  expect(document.body.append).toHaveBeenCalledWith(link);expect(link.download).toBe('save.json');
  expect(link.click).toHaveBeenCalledOnce();expect(link.remove).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(1000);expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  vi.advanceTimersByTime(59000);expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:save-test');
});
it('falls back to download if JSON file sharing is unsupported or fails',async()=>{
  for(const supported of [false,true]){
    vi.stubGlobal('navigator',{canShare:()=>supported,share:()=>Promise.reject(new Error('Unsupported file'))});
    expect(await exportSaveFile('{}','save.json')).toBe('downloaded');
  }
  expect(link.click).toHaveBeenCalledTimes(2);
});
it('does not download after cancelling the mobile sharing interface',async()=>{
  vi.stubGlobal('navigator',{canShare:()=>true,share:()=>Promise.reject(new DOMException('Cancelled','AbortError'))});
  expect(await exportSaveFile('{}','save.json')).toBe('cancelled');expect(link.click).not.toHaveBeenCalled();
});
it('downloads if the mobile sharing capability check itself throws',async()=>{
  vi.stubGlobal('navigator',{share:vi.fn(),canShare:()=>{throw new TypeError('Unavailable');}});
  expect(await exportSaveFile('{}','save.json')).toBe('downloaded');
});
