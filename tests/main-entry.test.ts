import {afterEach,describe,expect,it,vi} from 'vitest';

const mocked=vi.hoisted(()=>({instances:[] as any[]}));
vi.mock('../src/game/Game',()=>({
  Game:class{
    start=vi.fn();
    destroy=vi.fn();
    constructor(public root:unknown){mocked.instances.push(this);}
  },
}));

function stubEntry(querySelector:()=>unknown){
  const listeners:Record<string,Array<(event?:any)=>void>>={};
  const record=(target:string)=>(type:string,handler:(event?:any)=>void)=>{
    (listeners[`${target} ${type}`]??=[]).push(handler);
  };
  const doc={title:'Mega RAMP',hidden:false,hasFocus:()=>true,addEventListener:record('doc'),querySelector};
  const win={addEventListener:record('win')};
  vi.stubGlobal('document',doc);
  vi.stubGlobal('window',win);
  vi.stubGlobal('navigator',{});
  vi.stubGlobal('location',{origin:'http://localhost'});
  const fire=(key:string,event?:any)=>{for(const handler of listeners[key]??[])handler(event);};
  return {doc,fire};
}

afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();mocked.instances.length=0;});

describe('application entry',()=>{
  it('starts the game on #app, updates the tab title and keeps bfcache pages alive',async()=>{
    vi.resetModules();
    const {doc,fire}=stubEntry(()=>({id:'app'}));
    await import('../src/main');
    expect(mocked.instances).toHaveLength(1);
    const game=mocked.instances[0];
    expect(game.root).toEqual({id:'app'});
    expect(game.start).toHaveBeenCalledOnce();

    fire('doc visibilitychange'); // still visible and focused
    expect(doc.title).toBe('Mega RAMP');
    doc.hidden=true;
    fire('doc visibilitychange');
    expect(doc.title).toBe('¡Mega RAMP te espera!');
    doc.hidden=false;
    fire('win focus');
    expect(doc.title).toBe('Mega RAMP');

    fire('win pagehide',{persisted:true});
    expect(game.destroy).not.toHaveBeenCalled();
    fire('win pagehide',{persisted:false});
    expect(game.destroy).toHaveBeenCalledOnce();
  });

  it('refuses to boot without the application root',async()=>{
    vi.resetModules();
    stubEntry(()=>null);
    await expect(import('../src/main')).rejects.toThrow('Application root was not found.');
    expect(mocked.instances).toHaveLength(0);
  });
});
