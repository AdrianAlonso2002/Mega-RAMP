import {afterEach,describe,it,expect,vi} from 'vitest';
import {pendingMapLevel} from '../src/ui/MapProgress';
import {OverworldMap} from '../src/ui/OverworldMap';
import {ProgressionManager} from '../src/progression/ProgressionManager';
import {WORLDS} from '../src/levels/WorldDefinitions';
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();});
function harness(width=400,height=800){
 const viewport=Object.assign(new EventTarget(),{style:{cursor:''},clientWidth:width,clientHeight:height,getBoundingClientRect:()=>({left:10,top:20})}),win=Object.assign(new EventTarget(),{innerWidth:width,innerHeight:height});
 vi.stubGlobal('window',win);vi.stubGlobal('document',new EventTarget());
 let now=0,nextId=1,rafRequests=0;const frames=new Map<number,FrameRequestCallback>();
 vi.stubGlobal('requestAnimationFrame',(f:FrameRequestCallback)=>{const id=nextId++;rafRequests++;frames.set(id,f);return id;});
 vi.stubGlobal('cancelAnimationFrame',(id:number)=>{frames.delete(id);});
 const flush=(count=1,stepMs=16.67)=>{for(let i=0;i<count;i++){now+=stepMs;const pending=[...frames.values()];frames.clear();for(const f of pending)f(now);}};
 const map=Object.assign(Object.create(OverworldMap.prototype),{
  mapCanvasWrapper:viewport,mapSurface:{style:{transform:'',setProperty(){}}},mapScenery:{style:{transform:''}},container:Object.assign(new EventTarget(),{querySelector:()=>null}),eventCleanup:new AbortController(),
  MAP_WIDTH:4128,MAP_HEIGHT:2304,zoom:.8,panX:-1000,panY:-500,targetZoom:.8,targetPanX:-1000,targetPanY:-500,
  panRafId:null,frameMode:'none',glideActive:false,glideLastTime:0,glideTau:68,animStartTime:null,animFromX:0,animFromY:0,animFromZoom:.8,animDuration:500,
  lastSceneryTransform:'',lastSurfaceTransform:'',lastSparklesTransform:'',lastFocusTransform:'',viewportRect:null,pins:[],
  isDragging:false,touchMode:'none',suppressMapTapUntil:0,isOverview:false,isDestroyed:false,
 });
 map.syncAmbientPlayback=()=>{};map.onWindowResize=()=>map.resizeMap();map.setupEvents();
 const touch=(target:EventTarget,type:string,points:number[][])=>{const event=new Event(type,{cancelable:true});Object.defineProperty(event,'touches',{value:points.map(([clientX,clientY])=>({clientX,clientY}))});target.dispatchEvent(event);return event;};
 const wheel=(target:EventTarget,deltaY:number,options:{deltaMode?:number;clientX?:number;clientY?:number;ctrlKey?:boolean}={})=>{const event=new Event('wheel',{cancelable:true});Object.defineProperties(event,{deltaY:{value:deltaY},deltaMode:{value:options.deltaMode??0},clientX:{value:options.clientX??210},clientY:{value:options.clientY??320},ctrlKey:{value:options.ctrlKey??false}});target.dispatchEvent(event);return event;};
 return {map,viewport,win,touch,wheel,frames,flush,rafRequests:()=>rafRequests};
}
function fakeMapDom(){
 class FakeElement extends EventTarget{
  id='';className='';tabIndex=-1;dataset:Record<string,string>={};children:FakeElement[]=[];parent:null|FakeElement=null;
  style:Record<string,unknown>={setProperty(){}};
  constructor(public readonly tag='div'){super();}
  set innerHTML(_value:string){}
  setAttribute(){}
  querySelector(){return null;}
  appendChild(child:FakeElement){child.remove();child.parent=this;this.children.push(child);return child;}
  prepend(child:FakeElement){child.remove();child.parent=this;this.children.unshift(child);}
  insertBefore(child:FakeElement,before:FakeElement|null){child.remove();child.parent=this;const at=before?this.children.indexOf(before):-1;if(at<0)this.children.push(child);else this.children.splice(at,0,child);return child;}
  remove(){if(this.parent){this.parent.children=this.parent.children.filter(child=>child!==this);this.parent=null;}}
 }
 vi.stubGlobal('HTMLElement',FakeElement);
 vi.stubGlobal('document',{createElement:()=>new FakeElement()});
 return {FakeElement,layer:new FakeElement()};
}
describe('map progress and mobile zoom',()=>{
 it.each([false,true])('updates atmosphere only when its zoom step changes (screen pins: %s)',screenPins=>{
  const {map}=harness();
  const setProperty=vi.fn();
  Object.assign(map,{screenPins,mapAtmosphere:{style:{setProperty}},pins:[],sparklesLayer:{childElementCount:0}});
  map.zoom=.55;
  map.applyTransform();
  map.panX-=15;
  map.applyTransform();
  map.zoom=.56;
  map.applyTransform();
  map.zoom=.61;
  map.applyTransform();
  expect(setProperty.mock.calls).toEqual([['--map-dof','0'],['--map-dof','0.05']]);
  map.eventCleanup.abort();
 });
 it('does not rewrite the inherited marker scale at low zoom and only reads the pinch origin once',()=>{
  const {map,viewport,win,touch}=harness(780,360),properties=vi.fn(),bounds=vi.spyOn(viewport,'getBoundingClientRect');
  map.mapSurface.style.setProperty=properties;map.measureViewport();
  map.zoom=.3;map.applyTransform();map.zoom=.4;map.applyTransform();map.zoom=.5;map.applyTransform();
  expect(properties).toHaveBeenCalledTimes(1);
  touch(viewport,'touchstart',[[150,200],[250,200]]);
  for(let n=0;n<20;n++)touch(win,'touchmove',[[150-n,200],[250+n,200]]);
  expect(bounds).toHaveBeenCalledTimes(1);
  map.eventCleanup.abort();
 });
 it('shows the world breadcrumb only while the level description is open',()=>{
  const makeClassList=()=>{const values=new Set<string>();return {toggle:(name:string,force?:boolean)=>{const on=force??!values.has(name);if(on)values.add(name);else values.delete(name);return on;},contains:(name:string)=>values.has(name)};};
  const sidebar={classList:makeClassList()},attrs=new Map<string,string>();
  const badge={classList:makeClassList(),setAttribute:(name:string,value:string)=>attrs.set(name,value)};
  const map=Object.assign(Object.create(OverworldMap.prototype),{sidebarEl:sidebar,container:{querySelector:(selector:string)=>selector==='#map-breadcrumb-badge'?badge:null}});
  const setSidebarOpen=(open:boolean)=>(map as unknown as {setSidebarOpen(open:boolean):void}).setSidebarOpen(open);
  setSidebarOpen(false);
  expect(sidebar.classList.contains('open')).toBe(false);expect(badge.classList.contains('is-visible')).toBe(false);expect(attrs.get('aria-hidden')).toBe('true');
  setSidebarOpen(true);
  expect(sidebar.classList.contains('open')).toBe(true);expect(badge.classList.contains('is-visible')).toBe(true);expect(attrs.get('aria-hidden')).toBe('false');
  setSidebarOpen(false);
  expect(sidebar.classList.contains('open')).toBe(false);expect(badge.classList.contains('is-visible')).toBe(false);expect(attrs.get('aria-hidden')).toBe('true');
 });
 it('blocks native Safari pinch without retaining handlers after leaving the map',()=>{
  const {map}=harness();const event=new Event('gesturestart',{cancelable:true});map.container.dispatchEvent(event);expect(event.defaultPrevented).toBe(true);
  map.eventCleanup.abort();const later=new Event('gesturechange',{cancelable:true});map.container.dispatchEvent(later);expect(later.defaultPrevented).toBe(false);
 });
 it('moves scenery and markers together without repainting the screen-space filter',()=>{
  const {map}=harness();const properties=vi.fn();
  map.mapSurface.style.setProperty=properties;map.mapScenery={style:{transform:''}};
  map.applyTransform();
  expect(map.mapScenery.style.transform).toBe(map.mapSurface.style.transform);
  expect(properties.mock.calls.every(([name])=>name==='--map-marker-scale')).toBe(true);
 });
 it.each(['test','normal'])('reveals M8 without leaving M7 after a %s completion',mode=>{
  vi.useFakeTimers();const memory=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>memory.set(k,v)});
  const progression=new ProgressionManager();for(let w=1;w<=7;w++)for(let l=1;l<=4;l++)if(w<7||l<4)progression.completeLevel(w,l);
  progression.markNodeSeen('w7');for(let l=1;l<=4;l++)progression.markNodeSeen(`w7-l${l}`);
  expect(progression.isWorldUnlocked(8)).toBe(false);
  if(mode==='test')progression.completeLevel(7,4);else{for(let s=1;s<=10;s++)progression.completeStage(7,4,s,10,0);progression.recordLevelCompletion(7,4,100,0,'rony',{fullRun:true,deaths:0});}
  const map=Object.assign(Object.create(OverworldMap.prototype),{progression,activeWorldId:7,isOverview:false,isDestroyed:false,playWorldCloudDissipation:vi.fn()});
  map.checkNewlyUnlockedAnimation();vi.advanceTimersByTime(400);
  expect(progression.isWorldUnlocked(8)).toBe(true);expect(map.playWorldCloudDissipation).toHaveBeenCalledWith(expect.objectContaining({id:8}));expect(progression.getSeenNodes()).toContain('w8');
 });
 it('finds the next pending level across world boundaries and returns an overview after all 32',()=>{
  expect(pendingMapLevel({isLevelCompleted:()=>false})).toEqual({world:1,level:1});
  expect(pendingMapLevel({isLevelCompleted:(w,l)=>w<5||w===5&&l<3})).toEqual({world:5,level:3});
  expect(pendingMapLevel({isLevelCompleted:w=>w<8})).toEqual({world:8,level:1});
  expect(pendingMapLevel({isLevelCompleted:()=>true})).toBeNull();
 });
 it('zooms around the fingers and pans with their midpoint, using one render per animation frame',()=>{
  const {map,viewport,win,touch,frames,flush}=harness();const x=(190-map.panX)/map.zoom,y=(280-map.panY)/map.zoom;
  touch(viewport,'touchstart',[[150,300],[250,300]]);
  const event=touch(win,'touchmove',[[130,310],[280,310]]);
  expect(event.defaultPrevented).toBe(true);
  expect(map.targetZoom).toBeCloseTo(1.2);
  expect((195-map.targetPanX)/map.targetZoom).toBeCloseTo(x);
  expect((290-map.targetPanY)/map.targetZoom).toBeCloseTo(y);
  expect(map.zoom).toBe(.8);
  touch(win,'touchmove',[[130,310],[280,310]]);expect(frames.size).toBe(1);expect(map.suppressMapTapUntil).toBeGreaterThan(performance.now());
  // The rendered camera glides toward the clamped target without jumping or overshooting.
  flush(1);
  expect(map.zoom).toBeGreaterThan(.8);expect(map.zoom).toBeLessThan(1.2);
  expect(map.panX).toBeLessThan(-1000);expect(map.panX).toBeGreaterThan(-1590);
  expect(frames.size).toBe(1);
  flush(40);
  expect(map.zoom).toBeCloseTo(1.2,5);expect(map.panX).toBeCloseTo(-1590,5);expect(map.panY).toBeCloseTo(-880,5);
  expect(frames.size).toBe(0);
  map.eventCleanup.abort();
 });
 it('stabilizes wheel and trackpad zoom around the cursor and settles without overshoot',()=>{
  const {map,viewport,wheel,frames,flush}=harness();
  const worldX=(200-map.panX)/map.zoom,worldY=(300-map.panY)/map.zoom;
  const event=wheel(viewport,-100);
  expect(event.defaultPrevented).toBe(true);
  const firstTarget=.8*Math.exp(100*.0012);
  expect(map.targetZoom).toBeCloseTo(firstTarget);
  expect(map.zoom).toBe(.8);expect(frames.size).toBe(1);
  expect((200-map.targetPanX)/map.targetZoom).toBeCloseTo(worldX);
  expect((300-map.targetPanY)/map.targetZoom).toBeCloseTo(worldY);
  // Rapid trackpad/wheel events accumulate in the target instead of stacking jumps.
  wheel(viewport,-100);
  expect(map.targetZoom).toBeCloseTo(firstTarget*Math.exp(.12));
  wheel(viewport,-3,{deltaMode:1});
  expect(map.targetZoom).toBeCloseTo(firstTarget*Math.exp(.12)*Math.exp(48*.0012));
  flush(1);
  expect(map.zoom).toBeGreaterThan(.8);expect(map.zoom).toBeLessThan(map.targetZoom);
  flush(50);
  expect(map.zoom).toBeCloseTo(map.targetZoom,6);expect(frames.size).toBe(0);
  expect((200-map.panX)/map.zoom).toBeCloseTo(worldX,4);
  expect((300-map.panY)/map.zoom).toBeCloseTo(worldY,4);
  // Both limits clamp the target and ease there smoothly.
  for(let i=0;i<40;i++)wheel(viewport,-1000);
  expect(map.targetZoom).toBe(1.6);expect(map.zoom).toBeLessThan(1.6);
  flush(60);expect(map.zoom).toBe(1.6);
  for(let i=0;i<40;i++)wheel(viewport,1000);
  expect(map.targetZoom).toBeCloseTo(801/2304);expect(map.zoom).toBeGreaterThan(801/2304);
  flush(60);expect(map.zoom).toBeCloseTo(801/2304,6);
  map.eventCleanup.abort();
 });
 it('keeps background playback independent from map gestures',()=>{
  const {map,viewport,win,touch,wheel,flush}=harness();
  const pause=vi.fn();map.backdrop={setMode:vi.fn(),setSource:vi.fn(),pause};
  touch(viewport,'touchstart',[[150,300],[250,300]]);
  touch(win,'touchmove',[[130,310],[280,310]]);
  wheel(viewport,-100);
  touch(win,'touchend',[]);
  flush(50);
  expect(pause).not.toHaveBeenCalled();
  expect(map.backdrop.setMode).not.toHaveBeenCalled();
  expect(map.backdrop.setSource).not.toHaveBeenCalled();
  map.eventCleanup.abort();
 });
 it('can zoom in and out to both limits and change from two fingers to one without a jump',()=>{
  const {map,viewport,win,touch,flush}=harness();touch(viewport,'touchstart',[[100,300],[200,300]]);
  touch(win,'touchmove',[[0,300],[1000,300]]);expect(map.targetZoom).toBe(1.6);
  flush(60);expect(map.zoom).toBe(1.6);
  touch(win,'touchmove',[[100,300],[101,300]]);expect(map.targetZoom).toBeCloseTo(801/2304);
  flush(60);expect(map.zoom).toBeCloseTo(801/2304,6);
  map.zoom=.8;map.panX=-1000;map.panY=-500;map.targetZoom=.8;map.targetPanX=-1000;map.targetPanY=-500;
  touch(win,'touchend',[[100,300]]);const old=map.panX;
  touch(win,'touchmove',[[110,300]]);expect(map.panX-old).toBe(10);
  touch(win,'touchcancel',[]);const before=map.panX;touch(win,'touchmove',[[150,300]]);expect(map.panX).toBe(before);
  map.eventCleanup.abort();
 });
 it('finishes a released pinch smoothly and commits before one finger keeps dragging',()=>{
  const {map,viewport,win,touch,frames,flush}=harness();
  touch(viewport,'touchstart',[[150,300],[250,300]]);
  touch(win,'touchmove',[[130,310],[280,310]]);
  expect(map.targetZoom).toBeCloseTo(1.2);expect(map.zoom).toBe(.8);
  touch(win,'touchend',[]);
  expect(frames.size).toBe(1);
  flush(60);
  expect(map.zoom).toBeCloseTo(1.2,5);
  touch(viewport,'touchstart',[[150,300],[250,300]]);
  touch(win,'touchmove',[[180,300],[320,300]]);
  const targetPanX=map.targetPanX;
  expect(map.zoom).toBeCloseTo(1.2,5);
  touch(win,'touchend',[[250,300]]);
  expect(map.zoom).toBe(1.6);expect(map.panX).toBeCloseTo(targetPanX,5);
  const before=map.panX;
  touch(win,'touchmove',[[260,300]]);
  expect(map.panX-before).toBe(10);
  map.eventCleanup.abort();
 });
 it('clamps drag position and target at the map edge before a later pinch',()=>{
  const {map,viewport,win,touch}=harness();
  touch(viewport,'touchstart',[[100,300]]);
  touch(win,'touchmove',[[5100,5300]]);
  expect(map.panX).toBe(0);expect(map.panY).toBe(0);
  expect(map.targetPanX).toBe(0);expect(map.targetPanY).toBe(0);
  touch(viewport,'touchstart',[[150,300],[250,300]]);
  touch(win,'touchmove',[[140,300],[260,300]]);
  expect(map.targetPanX).toBeLessThanOrEqual(0);expect(map.targetPanY).toBeLessThanOrEqual(0);
  expect(map.targetPanX).toBeCloseTo(-38,5);expect(map.targetPanY).toBeCloseTo(-56,5);
  map.eventCleanup.abort();
 });
 it('applies wheel and pinch zoom immediately when reduced motion is requested',()=>{
  const {map,viewport,win,touch,wheel,frames}=harness();
  (win as unknown as {matchMedia:(query:string)=>{matches:boolean}}).matchMedia=()=>({matches:true});
  wheel(viewport,-100);
  const afterWheel=.8*Math.exp(.12);
  expect(map.zoom).toBeCloseTo(afterWheel,6);
  expect(map.targetZoom).toBe(map.zoom);expect(frames.size).toBe(0);
  touch(viewport,'touchstart',[[150,300],[250,300]]);
  touch(win,'touchmove',[[130,310],[280,310]]);
  expect(map.zoom).toBeCloseTo(afterWheel*1.5,5);
  expect(map.targetZoom).toBe(map.zoom);expect(frames.size).toBe(0);
  map.eventCleanup.abort();
 });
 it('removes wheel zoom handling with the map',()=>{
  const {map,viewport,wheel,frames}=harness();
  map.eventCleanup.abort();
  const event=wheel(viewport,-100);
  expect(event.defaultPrevented).toBe(false);expect(map.zoom).toBe(.8);expect(frames.size).toBe(0);
 });
 it('centres the completed-game overview at maximum zoom-out on mobile and after resizing',()=>{
  const {map}=harness();map.isOverview=true;map.onWindowResize();
  expect(map.zoom).toBeCloseTo(801/2304);expect(map.panX).toBeCloseTo((400-4128*map.zoom)/2);
  expect(map.panY).toBeCloseTo((800-2304*map.zoom)/2);
  map.mapCanvasWrapper.clientWidth=1000;map.mapCanvasWrapper.clientHeight=500;map.onWindowResize();
  expect(map.zoom).toBeCloseTo(1001/4128);expect(map.panX).toBeCloseTo((1000-4128*map.zoom)/2);expect(map.panY).toBeCloseTo((500-2304*map.zoom)/2);
  expect(4128*map.zoom).toBeGreaterThanOrEqual(1000);expect(2304*map.zoom).toBeGreaterThanOrEqual(500);
  map.eventCleanup.abort();
 });
 it('removes the window gesture handlers when the map is destroyed',()=>{
  const {map,viewport,win,touch}=harness();touch(viewport,'touchstart',[[150,300],[250,300]]);map.eventCleanup.abort();const z=map.zoom;touch(win,'touchmove',[[100,300],[300,300]]);expect(map.zoom).toBe(z);
 });
 it('coalesces rapid wheel bursts into one pending camera frame with the latest target',()=>{
  const {map,viewport,wheel,frames,flush,rafRequests}=harness();
  for(let i=0;i<12;i++)wheel(viewport,-25);
  expect(rafRequests()).toBe(1);expect(frames.size).toBe(1);
  expect(map.targetZoom).toBeCloseTo(.8*Math.exp(12*25*.0012),8);
  flush(1);expect(rafRequests()).toBe(2);
  flush(80);expect(map.zoom).toBeCloseTo(map.targetZoom,6);expect(frames.size).toBe(0);
  map.eventCleanup.abort();
 });
 it('writes the focus light only when the camera or selected world changes',()=>{
  const {map}=harness();let writes=0,value='';
  Object.assign(map,{zoom:.8,panX:-1000,panY:-500,focusMapX:50,focusMapY:50,
    focusLight:{style:{get transform(){return value;},set transform(next:string){writes++;value=next;}}}});
  map.applyTransform();
  expect(writes).toBe(1);expect(value).toBe('translate(651px, 422px) scale(0.96)');
  map.applyTransform();expect(writes).toBe(1);
  map.setFocusTarget(60,40);
  expect(writes).toBe(2);expect(value).toBe('translate(981px, 237px) scale(0.96)');
  map.setFocusTarget(60,40);expect(writes).toBe(2);
  map.applyTransform();expect(writes).toBe(2);
  map.eventCleanup.abort();
 });
 it('writes only changed screen-pin transforms and hides offscreen pins once',()=>{
  const {map}=harness();const writes:{pin:number;property:string;value:string}[]=[];
  const makePin=(pin:number,x:number,y:number)=>{let transform='';return {x,y,el:{style:{
    get transform(){return transform;},set transform(next:string){transform=next;writes.push({pin,property:'transform',value:next});},
  }}};};
  const sparkles={childElementCount:1,style:{transform:''}};
  Object.assign(map,{screenPins:true,viewportWidth:400,viewportHeight:800,zoom:.8,panX:100,panY:100,
    pins:[makePin(0,0,0),makePin(1,5000,3000)],sparklesLayer:sparkles});
  map.applyTransform();
  expect(writes).toEqual([
    {pin:0,property:'transform',value:'translate(100px, 100px) scale(calc(0.9 * var(--pin-hover, 1))) translate(-50%, -50%)'},
    {pin:1,property:'transform',value:'translate(-500px, -500px) scale(calc(0.9 * var(--pin-hover, 1))) translate(-50%, -50%)'},
  ]);
  expect(sparkles.style.transform).toBe('translate(100px, 100px) scale(0.8)');
  const afterFirst=writes.length;
  map.applyTransform();expect(writes).toHaveLength(afterFirst);
  map.panX=101;map.applyTransform();
  expect(writes.slice(afterFirst)).toEqual([
    {pin:0,property:'transform',value:'translate(101px, 100px) scale(calc(0.9 * var(--pin-hover, 1))) translate(-50%, -50%)'},
  ]);
  map.eventCleanup.abort();
 });
 it('does not repaint the cloud blanket while its state key is unchanged',()=>{
  const clearRect=vi.fn(),add=vi.fn();
  const map=Object.assign(Object.create(OverworldMap.prototype),{
    MAP_WIDTH:4128,MAP_HEIGHT:2304,cloudRenderKey:'',cloudsCtx:{clearRect},cloudsCanvas:{classList:{add}},
    progression:{isAllUnlocked:()=>true},
  });
  map.renderClouds();map.renderClouds();map.renderClouds();
  expect(add).toHaveBeenCalledTimes(3);
  expect(clearRect).toHaveBeenCalledTimes(1);expect(clearRect).toHaveBeenCalledWith(0,0,2064,1152);
 });
 it('reconciles hubs and levels in place instead of rebuilding their DOM',()=>{
  const {FakeElement,layer}=fakeMapDom();void layer;
  const hubLayer=new FakeElement(),levelLayer=new FakeElement();
  let completed=false,levelCompleted=false;
  const map=Object.assign(Object.create(OverworldMap.prototype),{
    worldHubsLayer:hubLayer,levelNodesLayer:levelLayer,activeWorldId:1,screenPins:false,
    progression:{isAllUnlocked:()=>true,getSeenNodes:()=>[],isWorldUnlocked:()=>true,isWorldCompleted:()=>completed,
      isLevelUnlocked:()=>true,isLevelCompleted:()=>levelCompleted},
    syncScreenPins:vi.fn(),applyTransform:vi.fn(),renderClouds:vi.fn(),
  });
  map.renderWorldHubs();
  const hubs=[...hubLayer.children];
  expect(hubs).toHaveLength(WORLDS.length);expect(hubs[0].className).not.toContain('completed');
  completed=true;map.renderWorldHubs();
  expect(hubLayer.children).toHaveLength(WORLDS.length);expect(hubLayer.children[0]).toBe(hubs[0]);
  expect(hubs[0].className).toContain('completed');
  map.renderWorldLevels();
  const levels=[...levelLayer.children];expect(levels.length).toBeGreaterThan(0);
  expect(levels[0].className).not.toContain('completed');
  const before=levels.length;levelCompleted=true;map.renderWorldLevels();
  expect(levelLayer.children).toHaveLength(before);expect(levelLayer.children[0]).toBe(levels[0]);
  expect(levels[0].className).toContain('completed');expect(map.renderClouds).toHaveBeenCalledTimes(2);
 });
 it('restores hit-testing to the overworld map without exposing decorative layers',async()=>{
  const {readFileSync}=await import('node:fs');
  const main=readFileSync('src/styles/main.css','utf8');
  const map=readFileSync('src/styles/world-map.css','utf8');
  const mapSource=readFileSync('src/ui/OverworldMap.ts','utf8');
  expect(/\.ui-root\s*\{[^}]*\}/s.exec(main)?.[0]).toMatch(/pointer-events:\s*none/);
  expect(/\.overworld-container\s*\{[^}]*\}/s.exec(map)?.[0]).toMatch(/pointer-events:\s*auto/);
  expect(map).toMatch(/\.map-video-cinema-overlay\s*\{[^}]*pointer-events:\s*none/s);
  expect(map).toMatch(/\.map-scenery\s*\{[^}]*pointer-events:\s*none/s);
  expect(map).toMatch(/\.map-distant-birds\s*\{[^}]*pointer-events:\s*none/s);
  expect(map).toMatch(/\.map-fixed-hud\s*\{[^}]*pointer-events:\s*none/s);
  expect(map).toMatch(/\.map-bg-video\s*\{[^}]*filter:\s*saturate/s);
  expect(map).not.toMatch(/backdrop-filter:\s*blur|map-clouds-breathe|crown-bounce|hub-pulse-anim|translate3d/);
  expect(map).toMatch(/\.map-clouds-canvas\s*\{[^}]*animation:\s*map-clouds-drift\s+10s\s+ease-in-out\s+infinite;/s);
  expect(map).toMatch(/@keyframes map-clouds-drift\s*\{\s*0%, 100% \{ transform: translate\(-10px, 4px\) scale\(1\.016\); \}\s*50% \{ transform: translate\(10px, -4px\) scale\(1\.032\); \}\s*\}/);
  expect(map).toMatch(/\.map-ambient-paused \.map-clouds-canvas\s*\{\s*animation-play-state:\s*paused;\s*\}/);
  expect(map).toMatch(/\.map-ambient-static \.map-clouds-canvas\s*\{\s*animation:\s*none;\s*transform:\s*none;\s*\}/);
  expect(/@keyframes map-clouds-drift\s*\{[\s\S]*?\n\}/.exec(map)?.[0]).not.toMatch(/filter|opacity/);
  const mapBase=main.slice(main.indexOf('INTERACTIVE OVERWORLD MAP'),main.indexOf('Editor dialogs stay'));
  expect(mapBase).not.toMatch(/backdrop-filter\s*:|filter\s*:|will-change\s*:|translate3d|translateZ|drop-shadow|\binfinite\b/);
  expect(mapSource).toContain('data-map-layer="media"');
  expect(mapSource).toContain('data-map-layer="depth"');
  expect(mapSource).toContain('data-map-layer="markers"');
  expect(mapSource).toContain('data-map-layer="hud"');
  expect(mapSource).toContain('class="map-atlas-grain"');
  const grain=/\.map-atlas-grain\s*\{([^}]*)\}/s.exec(map)?.[1]??'';
  expect(grain).toMatch(/background:\s*url\("\/assets\/maps\/atlas-engraving-grain\.webp"\)\s+0 0\s*\/\s*256px 256px repeat/);
  expect(grain).toMatch(/opacity:\s*calc\(\.12 \+ \.14 \* var\(--map-dof, 0\)\)/);
  expect(grain).not.toMatch(/animation|filter|mix-blend-mode/);
  expect(map).not.toMatch(/mix-blend-mode/);
  expect(map).toMatch(/\.map-focus-light\s*\{[^}]*radial-gradient\(circle at center/s);
  expect(map).toMatch(/\.map-video-cinema-overlay::after\s*\{[^}]*opacity:\s*calc\(\.30 \+ \.44 \* var\(--map-dof, 0\)\)/s);
 });
});
