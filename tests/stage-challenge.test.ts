import {afterEach,describe,expect,it,vi} from 'vitest';
import {StageClock,stageChallengeTime} from '../src/game/StageClock';
import type {LevelData} from '../src/levels/LevelTypes';
import limits from '../src/levels/StageTimeLimits.json';
import {AudioManager} from '../src/audio/AudioManager';
import {HUD} from '../src/ui/HUD';

afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});

describe('independent stage time challenge',()=>{
<<<<<<< Updated upstream
=======
  it('prepares both palettes once, cancels the preview on an early goal and reuses the layers',()=>{
    vi.useFakeTimers();
    try {
      const gradient={addColorStop:vi.fn()};
      const ctx=new Proxy({createRadialGradient:()=>gradient},{get:(target,key)=>Reflect.get(target,key)??(()=>{})});
      const element=()=>({style:{},classList:{add:vi.fn(),remove:vi.fn(),toggle:vi.fn()},
        setAttribute:vi.fn(),replaceChildren:vi.fn(),remove:vi.fn(),getContext:()=>ctx});
      const createElement=vi.fn(element), append=vi.fn(), cancel=vi.fn();
      vi.stubGlobal('document',{documentElement:{dataset:{quality:'high'}},createElement,body:{append}});
      vi.stubGlobal('window',{innerWidth:1920,innerHeight:1080,setTimeout});
      vi.stubGlobal('requestAnimationFrame',()=>71);
      vi.stubGlobal('cancelAnimationFrame',cancel);
      const teleportEl=element();
      const hud=Object.assign(Object.create(HUD.prototype),{teleportEl,confettiCanvas:{},teleportTimeout:null});
      hud.prepareGoalEffects(true);
      expect(append).toHaveBeenCalledOnce();
      const allocations=createElement.mock.calls.length;
      hud.triggerTeleport(2500,false);
      expect(cancel).toHaveBeenCalledWith(71);
      expect(append.mock.calls[0][0].remove).toHaveBeenCalledOnce();
      hud.triggerTeleport(2500,true);
      hud.triggerTeleport(2500,false);
      const [normal,rapid,repeated]=teleportEl.replaceChildren.mock.calls;
      expect(normal).toHaveLength(5);
      expect(normal[0]).not.toBe(rapid[0]);
      expect(normal[0]).toBe(repeated[0]);
      expect(createElement.mock.calls).toHaveLength(allocations);
      hud.clearTeleport();
    } finally { vi.useRealTimers(); }
  });
>>>>>>> Stashed changes
  it('defines editable challenges for all stages without the old estimate fields',()=>{
    expect(Object.keys(limits)).toHaveLength(320);
    for(const [key,entry]of Object.entries(limits)){
      const [world,level,stage]=key.split('_').map(Number);
      expect(entry).not.toHaveProperty('estimatedRoute');expect(entry).not.toHaveProperty('mechanismAllowance');
      expect(Number.isFinite(entry.challengeSeconds)).toBe(true);expect(entry.challengeSeconds).toBeGreaterThanOrEqual(0);
      expect(stageChallengeTime({world,level,stage} as LevelData)).toBe(entry.challengeSeconds);
    }
    expect(stageChallengeTime({world:99,level:99,stage:99} as LevelData)).toBe(0);
  });
  it('requires finishing strictly before the target and never awards an expired attempt',()=>{
    const clock=new StageClock(60);clock.tick(14.99);expect(clock.beatsChallenge(15)).toBe(true);
    clock.elapsed=15;expect(clock.beatsChallenge(15)).toBe(false);
    clock.elapsed=16;expect(clock.beatsChallenge(15)).toBe(false);
    expect(clock.beatsChallenge(0)).toBe(false);expect(clock.beatsChallenge(NaN)).toBe(false);
    clock.tick(60);expect(clock.beatsChallenge(100)).toBe(false);
  });
  it('uses the current attempt rather than time accumulated before losing a life',()=>{
    const clock=new StageClock(60);clock.tick(25);expect(clock.beatsChallenge(15)).toBe(false);
    clock.reset();clock.tick(12);expect(clock.beatsChallenge(15)).toBe(true);
  });
  it('uses warm rapid colours only for challenge wins and clears the theme afterwards',()=>{
    vi.useFakeTimers();
    try{
      const classes=new Set<string>(),teleportEl={style:{display:'none'},classList:{add:(name:string)=>classes.add(name),toggle:(name:string,on:boolean)=>on?classes.add(name):classes.delete(name),remove:(name:string)=>classes.delete(name)}};
      vi.stubGlobal('window',{setTimeout});
      const hud=Object.assign(Object.create(HUD.prototype),{teleportEl,teleportTimeout:null});
      hud.triggerTeleport(2500,true);expect(classes.has('is-rapid')).toBe(true);
      hud.triggerTeleport(2500,false);expect(classes.has('is-rapid')).toBe(false);
      hud.triggerTeleport(2500,true);vi.advanceTimersByTime(2500);expect(classes.has('is-rapid')).toBe(false);expect(teleportEl.style.display).toBe('none');
    }finally{vi.useRealTimers();}
  });
  it('holds the flash through the stage swap and fades it out only after the new stage is ready',()=>{
    vi.useFakeTimers();
    try{
      const classes=new Set<string>(),style={display:'none',setProperty:vi.fn()};
      const teleportEl={style,classList:{
        add:(name:string)=>classes.add(name),
        remove:(...names:string[])=>names.forEach(name=>classes.delete(name)),
        toggle:(name:string,on?:boolean)=>{if(on===undefined)classes.has(name)?classes.delete(name):classes.add(name);else on?classes.add(name):classes.delete(name);}
      }};
      vi.stubGlobal('window',{setTimeout});
      const hud=Object.assign(Object.create(HUD.prototype),{teleportEl,teleportTimeout:null});
      hud.triggerTeleport(2500,false);expect(style.display).toBe('flex');
      hud.holdTeleport();expect(classes.has('is-holding')).toBe(true);
      vi.advanceTimersByTime(2500);expect(style.display).toBe('flex');expect(classes.has('is-holding')).toBe(true);
      hud.releaseTeleport(480);expect(classes.has('is-releasing')).toBe(true);expect(classes.has('is-holding')).toBe(false);
      expect(style.setProperty).toHaveBeenCalledWith('--teleport-release','480ms');
      vi.advanceTimersByTime(560);expect(style.display).toBe('none');expect(classes.has('is-releasing')).toBe(false);
    }finally{vi.useRealTimers();}
  });
  it('plays a distinct bounded chime through the effects bus and respects mute and timeout',()=>{
    const audio=Object.assign(Object.create(AudioManager.prototype),{ctx:{state:'running',currentTime:10},sfxGain:{},isMuted:false,effectsBlocked:false,note:vi.fn()});
    audio.playGoal(true);expect(audio.note).toHaveBeenCalledTimes(6);
    expect(audio.note.mock.calls.every((call:unknown[])=>call[5]===audio.sfxGain)).toBe(true);
    audio.note.mockClear();audio.isMuted=true;audio.playGoal(true);expect(audio.note).not.toHaveBeenCalled();
    audio.isMuted=false;audio.effectsBlocked=true;audio.playGoal(true);expect(audio.note).not.toHaveBeenCalled();
  });
  it('suspends and resumes the goal flash with its remaining time',()=>{
    vi.useFakeTimers();
    try{
      const classes=new Set<string>(),style={display:'none',setProperty:vi.fn()};
      const classList={
        add:(...names:string[])=>names.forEach(name=>classes.add(name)),
        remove:(...names:string[])=>names.forEach(name=>classes.delete(name)),
        toggle:(name:string,on?:boolean)=>{if(on===undefined)classes.has(name)?classes.delete(name):classes.add(name);else if(on)classes.add(name);else classes.delete(name);},
      };
      vi.stubGlobal('window',{setTimeout,clearTimeout});
      const hud=Object.assign(Object.create(HUD.prototype),{
        teleportEl:{style,classList},teleportTimeout:null,teleportDeadline:null,teleportRemaining:0,teleportSuspended:false,
        root:{style:{display:'block'},classList:{remove:vi.fn()}},iconMotion:{setVisible:vi.fn()},
        confettiAnimId:null,confettiCtx:null,updateSpeed:vi.fn(),cannonPanel:{hidden:false},cannonFire:false,
      });
      hud.triggerTeleport(2500,false);vi.advanceTimersByTime(1000);
      hud.setVisible(false,true);
      expect(classes.has('is-effects-paused')).toBe(true);expect(style.display).toBe('flex');
      vi.advanceTimersByTime(5000);expect(style.display).toBe('flex');
      hud.setVisible(true);
      expect(classes.has('is-effects-paused')).toBe(false);
      vi.advanceTimersByTime(1499);expect(style.display).toBe('flex');
      vi.advanceTimersByTime(1);expect(style.display).toBe('none');
    }finally{vi.useRealTimers();}
  });
  it('clears the frozen confetti bitmap when hiding the HUD on pause',()=>{
    const clearRect=vi.fn(),setTransform=vi.fn(),cancel=vi.fn();
    vi.stubGlobal('cancelAnimationFrame',cancel);
    const hud=Object.assign(Object.create(HUD.prototype),{
      root:{style:{display:'block'}},iconMotion:{setVisible:vi.fn()},confettiAnimId:42,
      confettiCanvas:{width:800,height:450},confettiCtx:{clearRect,setTransform},
      clearTeleport:vi.fn(),updateSpeed:vi.fn(),cannonPanel:{hidden:false},cannonFire:true,
    });
    hud.setVisible(false);
    expect(cancel).toHaveBeenCalledWith(42);expect(hud.confettiAnimId).toBeNull();
    expect(setTransform).toHaveBeenCalledWith(1,0,0,1,0,0);
    expect(clearRect).toHaveBeenCalledWith(0,0,800,450);
  });
  it.each([30,60])('keeps one finite animation at %i FPS, with extra rockets and fewer effects in reduced mode',fps=>{
    vi.spyOn(performance,'now').mockReturnValue(0);
    const run=(challenge:boolean,reduced:boolean)=>{
      let next=0;const frames=new Map<number,FrameRequestCallback>();
      vi.stubGlobal('requestAnimationFrame',(callback:FrameRequestCallback)=>{frames.set(++next,callback);return next;});
      vi.stubGlobal('cancelAnimationFrame',(id:number)=>frames.delete(id));
      vi.stubGlobal('document',{documentElement:{dataset:{effects:reduced?'reduced':'normal'}}});
      vi.stubGlobal('window',{innerWidth:800,innerHeight:450,matchMedia:()=>({matches:false})});
      const colors=new Set<string>();
      const ctx=new Proxy({stroke:vi.fn(),fill:vi.fn(),fillRect:vi.fn()},{get:(target,key)=>key in target?target[key as keyof typeof target]:()=>{},set:(target,key,value)=>{if(key==='fillStyle'||key==='strokeStyle')colors.add(String(value));return Reflect.set(target,key,value);}});
      const hud=Object.assign(Object.create(HUD.prototype),{confettiAnimId:null,confettiCanvas:{},confettiCtx:ctx});
      hud.triggerConfetti(undefined,challenge);
      for(let i=1;i<=fps*4&&frames.size;i++){
        expect(frames.size).toBe(1);const callbacks=[...frames.values()];frames.clear();callbacks.forEach(callback=>callback(i*1000/fps));
      }
      expect(frames.size).toBe(0);expect(hud.confettiAnimId).toBeNull();
      return {rockets:ctx.stroke.mock.calls.length,draws:ctx.fill.mock.calls.length+ctx.fillRect.mock.calls.length,colors:[...colors]};
    };
    const normal=run(false,false),challenge=run(true,false),reduced=run(true,true);
    expect(normal.rockets).toBe(0);expect(challenge.rockets).toBeGreaterThan(0);expect(challenge.draws).toBeGreaterThan(normal.draws);
    expect(reduced.draws).toBeLessThan(challenge.draws);expect(reduced.rockets).toBeLessThan(challenge.rockets);
    expect(challenge.colors.every(hex=>{const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);return r>230&&r>=g&&g>=b;})).toBe(true);
  });
});
