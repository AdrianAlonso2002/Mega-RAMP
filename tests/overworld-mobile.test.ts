import {afterEach,describe,expect,it,vi} from 'vitest';
import {readFileSync,statSync} from 'node:fs';
import {OverworldMap} from '../src/ui/OverworldMap';
import {GameState} from '../src/game/GameState';

afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});

function jpegSize(file:string){
  const buffer=readFileSync(file);
  expect(buffer[0]).toBe(0xff);expect(buffer[1]).toBe(0xd8);
  for(let index=2;index<buffer.length-9;index++){
    if(buffer[index]!==0xff)continue;
    const marker=buffer[index+1];
    if((marker>=0xc0&&marker<=0xc2)||(marker>=0xc5&&marker<=0xc7)||(marker>=0xc9&&marker<=0xcb)||(marker>=0xcd&&marker<=0xcf)){
      return {width:buffer.readUInt16BE(index+7),height:buffer.readUInt16BE(index+5),bytes:buffer.length};
    }
  }
  throw new Error('JPEG size marker not found');
}

describe('mobile map media',()=>{
  it('ships a downscaled, aspect-preserving mobile map background',()=>{
    const desktop=jpegSize('public/assets/maps/overworld_master.jpg');
    const mobile=jpegSize('public/assets/maps/overworld_master_mobile.jpg');
    expect(mobile.width).toBeLessThan(desktop.width);
    expect(mobile.height).toBeLessThan(desktop.height);
    expect(mobile.width/mobile.height).toBeCloseTo(desktop.width/desktop.height,2);
    expect(statSync('public/assets/maps/overworld_master_mobile.jpg').size).toBeLessThan(statSync('public/assets/maps/overworld_master.jpg').size/2);
  });

  it('uses the mobile background only on coarse-pointer devices',()=>{
    const proto=OverworldMap.prototype as any;
    for(const name of ['measureViewport','setupEvents','renderWorldHubs','expandWorld','setMapAnimatedMode','setSidebarOpen','startCloudAnimation','checkNewlyUnlockedAnimation','centerOnCoordinates']){
      vi.spyOn(proto,name).mockImplementation(()=>{});
    }
    vi.spyOn(proto,'getMinZoom').mockReturnValue(0.5);
    const makeNode=():any=>({
      style:{setProperty(){}},innerHTML:'',className:'',
      classList:{add:vi.fn(),remove:vi.fn()},setAttribute:vi.fn(),
      addEventListener:vi.fn(),appendChild:vi.fn(),
      querySelector:()=>null,querySelectorAll:()=>[],
      getContext:()=>({}),getBoundingClientRect:()=>({left:0,top:0}),
    });
    const created:any[]=[];
    vi.stubGlobal('document',{createElement:()=>{
      const node=makeNode();
      if(created.length===0)node.querySelector=(selector:string)=>selector==='#map-bg-video'?null:makeNode();
      created.push(node);return node;
    },addEventListener:vi.fn()});
    const state=new GameState(),progression={
      isLevelCompleted:()=>true,getMedalCount:()=>0,isMapAnimated:()=>false,
    } as any,callbacks={} as any;
    const build=(coarse:boolean)=>{
      created.length=0;
      vi.stubGlobal('window',{matchMedia:(query:string)=>({matches:coarse&&query.includes('coarse')}),addEventListener:vi.fn()});
      const root={appendChild:vi.fn(),parentElement:null};
      const map=new OverworldMap(root as any,state,progression,callbacks);
      const container=created[0];
      return {map,html:container.innerHTML,root};
    };
    const mobile=build(true);
    expect(mobile.html).toContain('overworld_master_mobile.jpg');
    expect(mobile.root.appendChild).toHaveBeenCalledWith(expect.anything());
    const desktop=build(false);
    expect(desktop.html).toContain('overworld_master.jpg');
    expect(desktop.html).not.toContain('overworld_master_mobile.jpg');
  });

  it('downsamples touch pin artwork once to 204px wide and reuses the cached blob',()=>{
    const context={drawImage:vi.fn()};
    let canvas:any;
    const blob={type:'image/jpeg'};
    canvas={width:0,height:0,getContext:()=>context,toBlob:(callback:(value:any)=>void,type:string,quality:number)=>{
      expect(type).toBe('image/jpeg');expect(quality).toBe(0.88);callback(blob);
    }};
    const createElement=vi.fn(()=>canvas);
    vi.stubGlobal('document',{createElement});
    vi.stubGlobal('URL',{createObjectURL:vi.fn(()=> 'blob:pin-1'),revokeObjectURL:vi.fn()});
    const map=Object.assign(Object.create(OverworldMap.prototype) as any,{
      isTouchDevice:true,pinBlobUrls:new Map<string,string>(),pinDownsamplePending:new Map(),
      isDestroyed:false,eventCleanup:new AbortController(),
    });
    const image=()=>({src:'',complete:true,naturalWidth:1376,naturalHeight:768,isConnected:true,getAttribute:(name:string)=>name==='src'?'/assets/maps/pin.jpg':null});
    const first=image();
    map.downsamplePinImage(first);
    expect(createElement).toHaveBeenCalledWith('canvas');
    expect(canvas.width).toBe(204);
    expect(canvas.height).toBe(114);
    expect(context.drawImage).toHaveBeenCalledWith(first,0,0,204,114);
    expect(first.src).toBe('blob:pin-1');
    expect(map.pinBlobUrls.get('/assets/maps/pin.jpg')).toBe('blob:pin-1');

    const second=image();
    map.downsamplePinImage(second);
    expect(createElement).toHaveBeenCalledTimes(1);
    expect(second.src).toBe('blob:pin-1');
  });

  it('leaves desktop, tiny, blob and destroyed pins untouched',()=>{
    const createElement=vi.fn();
    vi.stubGlobal('document',{createElement});
    vi.stubGlobal('URL',{createObjectURL:()=> 'blob:unused'});
    const base=()=>Object.assign(Object.create(OverworldMap.prototype) as any,{
      isTouchDevice:true,pinBlobUrls:new Map<string,string>(),pinDownsamplePending:new Map(),
      isDestroyed:false,eventCleanup:new AbortController(),
    });
    const image=(src='/assets/maps/pin.jpg',naturalWidth=1376)=>({src:'',complete:true,naturalWidth,naturalHeight:768,isConnected:true,getAttribute:()=>src});
    const cases:[any,any][]=[
      [Object.assign(base(),{isTouchDevice:false}),image()],
      [Object.assign(base(),{isDestroyed:true}),image()],
      [base(),image('blob:already')],
      [base(),image('data:image/png;base64,AA==')],
      [base(),image('/assets/maps/pin.jpg',128)],
    ];
    for(const [map,pin] of cases){map.downsamplePinImage(pin);expect(pin.src).toBe('');}
    expect(createElement).not.toHaveBeenCalled();
  });
});
