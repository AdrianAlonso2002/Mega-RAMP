import {afterEach,describe,expect,it,vi} from 'vitest';

function fakeElement(){
  const element:any={
    id:'',textContent:'',className:'',dataset:{},style:{cssText:''},children:[] as any[],
    setAttribute:vi.fn(),appendChild:vi.fn(function(this:any,child:any){element.children.push(child);return child;}),
    remove:vi.fn(()=>{element.removed=true;}),
  };
  return element;
}

function setup(hostname:string,stored:Record<string,string>,fetchImpl:any){
  const documentElement=fakeElement();
  const body=fakeElement();
  const document={
    documentElement,body,
    getElementById:vi.fn(()=>documentElement.notice??null),
    createElement:vi.fn(()=>fakeElement()),
  };
  const listeners:Record<string,Array<()=>void>>={};
  const window={addEventListener:vi.fn((type:string,handler:()=>void)=>{(listeners[type]??=[]).push(handler);})};
  // Browser Storage exposes saved keys as enumerable properties (Object.keys).
  const localStorage:any={
    get length(){return Object.keys(stored).length;},
    key:(index:number)=>Object.keys(stored)[index]??null,
    getItem:(key:string)=>key in stored?stored[key]:null,
    setItem:(key:string,value:string)=>{stored[key]=value;localStorage[key]=value;},
  };
  for(const [key,value] of Object.entries(stored)) localStorage[key]=value;
  vi.stubGlobal('document',document);
  vi.stubGlobal('window',window);
  vi.stubGlobal('localStorage',localStorage);
  vi.stubGlobal('location',{hostname});
  vi.stubGlobal('fetch',fetchImpl);
  vi.spyOn(console,'info').mockImplementation(()=>{});
  vi.spyOn(console,'error').mockImplementation(()=>{});
  return {documentElement,document,listeners,stored};
}

afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();vi.resetModules();});

describe('development editor stage sync',()=>{
  it('posts only user-authored stages and reports the absorbed count',async()=>{
    const saved=JSON.stringify({customSaved:true,objects:[{id:'obj-custom-1'}]});
    const stored:Record<string,string>={custom_stage_1_1_1:saved,custom_stage_2_1_1:JSON.stringify({objects:[]})};
    vi.resetModules();
    const fetchMock=vi.fn(async(_url:string,_options?:RequestInit)=>({ok:true,status:200,text:async()=>'',json:async()=>({stages:1})}));
    const ctx=setup('localhost',stored,fetchMock);
    await import('../src/editor/ProjectStageSync');
    await vi.waitFor(()=>expect(ctx.documentElement.dataset.projectStageSync).toBe('ok'));
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url,options]=fetchMock.mock.calls[0];
    expect(url).toBe('/__editor-stage-sync');
    expect(options!.method).toBe('POST');
    const body=JSON.parse(String(options!.body));
    expect(body.stages).toHaveLength(1);
    expect(body.stages[0].objects[0].id).toBe('obj-custom-1');
    expect(ctx.documentElement.dataset.projectStages).toBe('1');
    expect(ctx.document.getElementById).toHaveBeenCalledWith('project-sync-error');
  });

  it('shows an actionable alert and keeps local saves when the server rejects the export',async()=>{
    vi.resetModules();
    const fetchMock=vi.fn(async()=>({ok:false,status:500,text:async()=> 'boom',json:async()=>({})}));
    const ctx=setup('127.0.0.1',{custom_stage_1_1_1:JSON.stringify({customSaved:true})},fetchMock);
    await import('../src/editor/ProjectStageSync');
    await vi.waitFor(()=>expect(ctx.documentElement.dataset.projectStageSync).toBe('error'));
    expect(ctx.document.body.appendChild).toHaveBeenCalledOnce();
    const notice=(ctx.document.body.appendChild.mock.calls[0] as any[])[0];
    expect(notice.id).toBe('project-sync-error');
    expect(notice.textContent).toContain('Tus cambios siguen guardados en este navegador.');
    expect(notice.getAttribute?.('role') ?? notice.setAttribute.mock.calls.find(([name]:any[])=>name==='role')?.[1]).toBe('alert');
    expect(notice.style.cssText).toContain('z-index:20000');
    expect(ctx.document.createElement).toHaveBeenCalledWith('div');
  });

  it('does nothing outside local development hosts and re-syncs on saved-stage events',async()=>{
    vi.resetModules();
    const fetchMock=vi.fn(async()=>({ok:true,status:200,text:async()=>'',json:async()=>({stages:0})}));
    setup('megaramp.example',{custom_stage_1_1_1:JSON.stringify({customSaved:true})},fetchMock);
    await import('../src/editor/ProjectStageSync');
    expect(fetchMock).not.toHaveBeenCalled();

    vi.resetModules();
    const localFetch=vi.fn(async()=>({ok:true,status:200,text:async()=>'',json:async()=>({stages:0})}));
    const localCtx=setup('localhost',{custom_stage_1_1_1:JSON.stringify({customSaved:true})},localFetch);
    await import('../src/editor/ProjectStageSync');
    await vi.waitFor(()=>expect(localFetch).toHaveBeenCalledTimes(1));
    localCtx.listeners['mega-ramp:stage-saved']?.forEach(handler=>handler());
    await vi.waitFor(()=>expect(localFetch).toHaveBeenCalledTimes(2));
  });
});
