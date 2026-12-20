import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
beforeEach(()=>{vi.useFakeTimers();vi.resetModules();});
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});
async function setup() {
  class FakeImage {
    static instances:FakeImage[]=[];src='';naturalWidth=128;decoding='';onload:(()=>void)|null=null;onerror:(()=>void)|null=null;
    constructor(){FakeImage.instances.push(this);}
  }
  vi.stubGlobal('Image',FakeImage);
  return {...await import('../src/ui/UIAssets'),FakeImage};
}
describe('Screen image readiness',()=>{
  it('does not create image requests while the browser reports offline',async()=>{
    vi.stubGlobal('navigator',{onLine:false});
    const {loadUIImage,FakeImage}=await setup();
    await expect(loadUIImage('/offline.png')).resolves.toBeNull();
    expect(FakeImage.instances).toHaveLength(0);
  });

  it('lets the active cache serve images offline and reuses decoded images',async()=>{
    vi.stubGlobal('navigator',{onLine:false,serviceWorker:{controller:{}}});
    const {loadUIImage,FakeImage}=await setup();
    const pending=loadUIImage('/cached.png');
    const image=FakeImage.instances[0];
    image.onload?.();
    await expect(pending).resolves.toBe(image);
    await expect(loadUIImage('/cached.png')).resolves.toBe(image);
    expect(FakeImage.instances).toHaveLength(1);
  });

  it('keeps readiness pending until a loaded image has decoded',async()=>{
    const {loadUIImage,FakeImage}=await setup();
    let decoded:()=>void=()=>{};
    const pending=loadUIImage('/preview.webp');
    Object.assign(FakeImage.instances[0],{decode:()=>new Promise<void>(resolve=>{decoded=resolve;})});
    let ready=false;void pending.then(()=>{ready=true;});
    FakeImage.instances[0].onload!();await Promise.resolve();
    expect(ready).toBe(false);decoded();await pending;expect(ready).toBe(true);
  });
  it('coalesces concurrent map/menu/environment requests and retains only successful images',async()=>{
    const {loadUIImage,FakeImage}=await setup(),a=loadUIImage('/level.jpg'),b=loadUIImage('/level.jpg');
    expect(a).toBe(b);expect(FakeImage.instances).toHaveLength(1);FakeImage.instances[0].onload!();
    await expect(a).resolves.toBe(FakeImage.instances[0]);expect(loadUIImage('/level.jpg')).toBe(a);expect(vi.getTimerCount()).toBe(0);
  });
  it('falls back to the world image and allows retrying a missing image',async()=>{
    const {loadFirstUIImage,loadUIImage,FakeImage}=await setup();
    const pending=loadFirstUIImage(['/missing.jpg','/world.jpg']);FakeImage.instances[0].onerror!();
    await vi.advanceTimersByTimeAsync(900);FakeImage.instances[1].onerror!();
    await vi.advanceTimersByTimeAsync(0);
    expect(FakeImage.instances).toHaveLength(3);
    FakeImage.instances[2].onload!();await expect(pending).resolves.toBe(FakeImage.instances[2]);
    const retry=loadUIImage('/missing.jpg');expect(FakeImage.instances).toHaveLength(4);
    FakeImage.instances[3].onerror!();await vi.advanceTimersByTimeAsync(900);
    FakeImage.instances[4].onerror!();await vi.advanceTimersByTimeAsync(0);
    await expect(retry).rejects.toThrow('No se pudo cargar la imagen requerida');
    expect(vi.getTimerCount()).toBe(0);
  });
  it('keeps a missing decorative backdrop optional instead of blocking the menu',async()=>{
    const {revealUIBackdrop,FakeImage}=await setup();
    const element={isConnected:true,style:{backgroundImage:''},classList:{add:vi.fn()}} as unknown as HTMLElement;
    const pending=revealUIBackdrop(element,['/missing-world.jpg','/missing-fallback.jpg']);
    FakeImage.instances[0].onerror!();await vi.advanceTimersByTimeAsync(900);
    FakeImage.instances[1].onerror!();await vi.advanceTimersByTimeAsync(0);
    FakeImage.instances[2].onerror!();await vi.advanceTimersByTimeAsync(900);
    FakeImage.instances[3].onerror!();await vi.advanceTimersByTimeAsync(0);
    await expect(pending).resolves.toBeUndefined();
    expect(element.classList.add).not.toHaveBeenCalled();
  });

  it('times out a stuck image and never repaints a detached screen',async()=>{
    const {revealUIBackdrop,loadUIImage,FakeImage}=await setup();
    const element={isConnected:false,style:{backgroundImage:''},classList:{add:vi.fn()}} as unknown as HTMLElement;
    const pending=revealUIBackdrop(element,['/late.jpg']);FakeImage.instances[0].onload!();await pending;
    expect(element.style.backgroundImage).toBe('');expect(element.classList.add).not.toHaveBeenCalled();
    const stuck=loadUIImage('/stuck.jpg');
    await vi.advanceTimersByTimeAsync(8900);
    expect(FakeImage.instances).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(8000);
    await expect(stuck).rejects.toThrow('No se pudo cargar la imagen requerida');
    expect(vi.getTimerCount()).toBe(0);
  });
});
