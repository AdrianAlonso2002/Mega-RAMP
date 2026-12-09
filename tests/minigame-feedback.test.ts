import {afterEach,expect,it,vi} from 'vitest';
import {BombasGame,BOMB_BLAST_AT,type Token} from '../src/features/minigames/ArcadeGames';
import {MinigameSession} from '../src/features/minigames/MinigameSession';
import {MinigameArt} from '../src/features/minigames/MinigameArt';
afterEach(()=>vi.unstubAllGlobals());
const token=(id:number,character:number):Token=>({id,character,x:.5,y:.5,vx:0,vy:0,life:10,duration:10});

it('paints every pen resident scared, then bursts for the entire crowd and wrong entrant',()=>{
  const game=new BombasGame(()=>.5);
  for(let id=0;id<3;id++){game.tokens.push(token(id,1));game.deliver(id,1);}
  game.tokens.push(token(4,0));game.deliver(4,1);
  const drawBody=vi.fn(),paintBombBurst=vi.fn();
  const session=Object.assign(Object.create(MinigameSession.prototype),{
    width:800,height:500,bombas:game,art:{drawBody},text:vi.fn(),paintBombBurst,
    ctx:{save:vi.fn(),restore:vi.fn()},canvas:{matches:()=>false},
  });
  game.update(BOMB_BLAST_AT-.01);session.paintBombas();
  expect(drawBody).toHaveBeenCalledTimes(4);
  expect(drawBody.mock.calls.every(call=>call[2]===3)).toBe(true);
  drawBody.mockClear();game.update(.02);session.paintBombas();
  expect(drawBody).not.toHaveBeenCalled();expect(paintBombBurst).toHaveBeenCalledTimes(4);
  expect(game.blastSerial).toBe(1);
});

it('centers Adri’s shadow on his opaque feet, below his body and inside its width',()=>{
  const ellipse=vi.fn(),art=new MinigameArt();
  Object.assign(art,{body:{}});
  const context={beginPath:vi.fn(),ellipse,fill:vi.fn(),drawImage:vi.fn()} as unknown as CanvasRenderingContext2D;
  art.drawBody(context,1,0,400,250,86,'#030c1955');
  const [x,y,rx,ry]=ellipse.mock.calls[0];
  expect(x).toBeCloseTo(396.34,1);expect(y).toBeCloseTo(291.05,1);
  expect(rx).toBeLessThan(18);expect(ry).toBeLessThan(5);
  expect(y).toBeGreaterThan(250+86*.45);
});

it.each([[1366,600],[780,300],[568,220]])('keeps wanted bonuses inside the top header at %s×%s',(width,height)=>{
  const fillText=vi.fn();
  const session=Object.assign(Object.create(MinigameSession.prototype),{
    width,height,announcement:'+30 s · +300 puntos',faces:[{id:'rony',name:'Rony · Normal'}],
    buscados:{target:0,tokens:[],reactions:new Map()},progress:{isAdmin:()=>false},
    ctx:{fillText},bubble:vi.fn(),
  });
  session.paintWanted();
  const notices=fillText.mock.calls.filter(call=>String(call[0]).startsWith('+'));
  expect(notices).toHaveLength(2);
  for(const [,x,y,maxWidth]of notices){expect(x).toBeLessThan(width-10);expect(y).toBeLessThan(94);expect(x-maxWidth).toBeGreaterThan(width*.65);}
});

it('shows actual cards played in the result rather than the remaining hand',()=>{
  vi.stubGlobal('cancelAnimationFrame',vi.fn());
  const recordMinigame=vi.fn(()=>[]),dialog=vi.fn();
  const session=Object.assign(Object.create(MinigameSession.prototype),{
    game:'sota',difficulty:'easy',sota:{cardsPlayed:57,time:42,hands:[[],[]]},cancelDrag:vi.fn(),
    progress:{recordMinigame},audio:{playClick:vi.fn(),playResult:vi.fn()},dialog,
    root:{querySelector:()=>({addEventListener:vi.fn()})},controller:new AbortController(),
  });
  session.finish(false);
  expect(session.audio.playResult).toHaveBeenCalledWith('lose');
  expect(recordMinigame.mock.calls[0]).toEqual([{game:'sota',difficulty:'easy',won:false,score:57,duration:42}]);
  expect(dialog.mock.calls[0][1]).toContain('Cartas jugadas');
  expect(dialog.mock.calls[0][1]).toContain('57');
});
