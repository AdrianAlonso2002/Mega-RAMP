import {afterEach,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {Game} from '../src/game/Game';
import {GameState} from '../src/game/GameState';
import {AudioManager} from '../src/audio/AudioManager';

afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();vi.restoreAllMocks();});

function setup({contextLost=false}={}){
  // Exercise the real lifecycle handlers without a GPU, a UI or a constructed Game.
  const game=Object.create(Game.prototype) as any,state=new GameState();
  state.screen='gameplay';
  vi.spyOn(AudioManager,'getInstance').mockReturnValue({stopSnoring:vi.fn()} as unknown as AudioManager);
  Object.assign(game,{
    state,destroyed:false,previousTime:0,animationFrame:7,stageLoading:false,pendingPause:false,
    editor:null,fpsBadgeTimer:0,speedBadgeTimer:0,
    input:{reset:vi.fn()},
    touchControls:{reset:vi.fn(),setVisible:vi.fn()},
    hud:{setVisible:vi.fn(),updateFPS:vi.fn(),updateSpeed:vi.fn()},
    ui:{showScreen:vi.fn((screen:string)=>{state.screen=screen as GameState['screen'];}),getFrameFPS:()=>60},
    frameRate:{reset:vi.fn(),sample:vi.fn(),getFPS:()=>60},
    framePacer:{shouldRender:()=>true},
    performance:{update:vi.fn()},
    progression:{getFPSLimit:()=>'60',isShowFPS:()=>false,isShowSpeed:()=>false},
    renderer:{refreshSurface:vi.fn(),isContextLost:()=>contextLost,render:vi.fn()},
    scenes:{scene:new THREE.Scene(),update:vi.fn(),updateVisuals:vi.fn(),isCinematicActive:()=>false},
    camera:{object:new THREE.PerspectiveCamera()},
    root:{append:vi.fn()},
    audio:{stopSnoring:vi.fn()},
  });
  return {game,state};
}

describe('Back/forward cache keeps the game alive',()=>{
  it('pauses a cached page instead of tearing the canvas down',()=>{
    const {game,state}=setup();
    game.handlePageHide({persisted:true});
    expect(state.screen).toBe('pause');
    expect(game.input.reset).toHaveBeenCalled();
    expect(game.destroyed).toBe(false);
  });

  it('leaves real unloads to the page-level cleanup',()=>{
    const {game,state}=setup();
    game.handlePageHide({persisted:false});
    expect(state.screen).toBe('gameplay');
  });

  it('rebuilds the frame, the clock and the loop when the page is restored',()=>{
    const {game,state}=setup();
    const frames:FrameRequestCallback[]=[];vi.stubGlobal('requestAnimationFrame',(callback:FrameRequestCallback)=>{frames.push(callback);return 42;});
    const cancel=vi.fn();vi.stubGlobal('cancelAnimationFrame',cancel);
    state.screen='pause';
    game.handlePageShow({persisted:true});
    expect(cancel).toHaveBeenCalledWith(7);
    expect(frames).toHaveLength(1);
    expect(game.animationFrame).toBe(42);
    expect(game.previousTime).toBeGreaterThan(0);
    expect(game.frameRate.reset).toHaveBeenCalledOnce();
    expect(game.renderer.refreshSurface).toHaveBeenCalledOnce();
    expect(game.renderer.render).toHaveBeenCalledOnce();
    expect(state.screen).toBe('pause');
  });

  it('does not repaint menus and ignores untrusted transitions',()=>{
    const {game,state}=setup();
    vi.stubGlobal('requestAnimationFrame',()=>1);
    vi.stubGlobal('cancelAnimationFrame',()=>{});
    state.screen='title';
    game.handlePageShow({persisted:true});
    expect(game.renderer.render).not.toHaveBeenCalled();
    expect(game.renderer.refreshSurface).toHaveBeenCalledOnce();
    game.renderer.refreshSurface.mockClear();
    game.handlePageShow({persisted:false});
    expect(game.renderer.refreshSurface).not.toHaveBeenCalled();
  });

  it('offers a game-styled reload action when the graphics context did not come back',()=>{
    const {game,state}=setup({contextLost:true});
    const created:any[]=[];const document={createElement:(tag:string)=>{
      const element:any={tag,className:'',textContent:'',type:'',children:[] as any[],
        setAttribute:vi.fn(),append:vi.fn((child:any)=>{element.children.push(child);}),remove:vi.fn()};
      created.push(element);return element;
    }};
    vi.stubGlobal('document',document);
    vi.stubGlobal('requestAnimationFrame',()=>1);
    vi.stubGlobal('cancelAnimationFrame',()=>{});
    game.handlePageShow({persisted:true});
    const notice=created.find(element=>element.className==='graphics-recovery');
    expect(notice).toBeTruthy();
    expect(game.renderer.render).not.toHaveBeenCalled();
    expect(state.screen).toBe('pause');
    const button=notice.children.find((child:any)=>child.tag==='button');
    expect(button?.className).toBe('btn btn-main');
    expect(button?.textContent).toBe('Recargar');
  });
});
