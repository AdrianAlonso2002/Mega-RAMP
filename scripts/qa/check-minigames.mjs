import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve,sep} from 'node:path';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const profile=mkdtempSync(join(tmpdir(),'mega-ramp-minigames-'));
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-first-run','--disable-background-networking','--enable-unsafe-swiftshader','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
let ws;const results=[];
try{
 let port;for(let i=0;i<100;i++){try{port=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];break;}catch{await delay(100);}}
 if(!port)throw Error('Chrome startup failed');const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 let seq=0;const pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}};
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 await call('Page.enable');await call('Emulation.setFocusEmulationEnabled',{enabled:true});mkdirSync('reports/ui-review',{recursive:true});
 const filter=process.argv.find(a=>a.startsWith('--screens='))?.split('=')[1].split(',');
 const screens=['mini-sota-winner','mini-bombas-shadows','mini-music-sota','mini-music-bombas','mini-music-buscados','mini-menu-ready','mini-preview-ready','mini-map-pinch','mini-sota-suspense-player','mini-sota-suspense-rival','mini-buscados-happy','mini-buscados-scary','mini-sota-collect','mini-bombas-grow','mini-bombas-blast','mini-bombas-late','mini-buscados-late','mini-sota-reveal-good','mini-sota-reveal-bad','mini-sota-art','mini-hub-sota','mini-hub-bombas','mini-hub-buscados','mini-play-sota','mini-play-bombas','mini-play-buscados','mini-result-sota','mini-result-bombas','mini-result-buscados','mini-pause-buscados','mini-colors','mini-menu','mini-flow'].filter(s=>!filter||filter.includes(s));
 const viewportArg=process.argv.find(a=>a.startsWith('--viewports='))?.split('=')[1];const viewports=viewportArg?viewportArg.split(',').map(s=>s.split('x').map(Number)):[[1920,1080],[1366,726],[900,414],[780,360],[640,280],[844,390],[568,320]];
 let activeTarget=pages.find(p=>p.type==='page').id;
 for(const [width,height]of viewports)for(const screen of screens){
  // Isolate compositor/input routing between desktop and mobile fixtures.
  const created=await call('Target.createTarget',{url:'about:blank'}),old=ws,receive=ws.onmessage;
  const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  ws=new WebSocket(tabs.find(tab=>tab.id===created.targetId).webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});ws.onmessage=receive;old.close();
  await call('Target.closeTarget',{targetId:activeTarget});activeTarget=created.targetId;
  await call('Page.enable');await call('Emulation.setFocusEmulationEnabled',{enabled:true});
  await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1000});if(width<1000)await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});await call('Page.navigate',{url:`http://127.0.0.1:5178/reports/qa/${screen.startsWith('mini-music-')?'minigame-music':['mini-menu-ready','mini-preview-ready','mini-map-pinch'].includes(screen)?'menu-map-stability':'minigames'}.html?screen=${screen}${process.argv.includes('--safe')?'&safe=1':''}`});
  if(screen.startsWith('mini-music-')){
   let point;
   for(let i=0;i<180;i++){await delay(100);const r=await call('Runtime.evaluate',{expression:'window.musicPlayReady?(()=>{const r=document.querySelector("[data-mini-start]").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})():null',returnByValue:true});if(r.result.value){point=r.result.value;break;}}
   if(!point)throw Error('Music Play button not ready');
   await call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});
   await call('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1});
  }
  let report;for(let i=0;i<180;i++){await delay(100);const r=await call('Runtime.evaluate',{expression:'document.querySelector("#review-result")?.textContent',returnByValue:true});if(r.result.value){report=JSON.parse(r.result.value);break;}}
  if(!report){const debug=await call('Runtime.evaluate',{expression:'({ready:window.musicPlayReady,debug:window.musicDebug,button:document.querySelector("[data-mini-start]")?.outerHTML,cloud:document.querySelector(".cloud-transition")?.hidden})',returnByValue:true});throw Error('Missing result: '+screen+' '+JSON.stringify(debug.result.value));}
  if(screen==='mini-map-pinch'&&process.argv.some(a=>a.startsWith('--map-profile='))){
   await call('Performance.enable');await call('Emulation.setCPUThrottlingRate',{rate:4});
   const before=await call('Performance.getMetrics');
   const timing=await call('Runtime.evaluate',{expression:'(async()=>{const m=reviewMap,frames=[];m.stopCameraAnimation();let last=performance.now();for(let i=0;i<90;i++){await new Promise(r=>requestAnimationFrame(r));const now=performance.now();frames.push(now-last);last=now;m.zoom=m.getMinZoom()+.08+Math.sin(i/89*Math.PI)*.15;m.panX=(innerWidth-m.MAP_WIDTH*m.zoom)/2;m.panY=(innerHeight-m.MAP_HEIGHT*m.zoom)/2;m.clampPan();m.applyTransform();}frames.sort((a,b)=>a-b);return {median:frames[45],p95:frames[85]};})()',awaitPromise:true,returnByValue:true});
   const after=await call('Performance.getMetrics');await call('Emulation.setCPUThrottlingRate',{rate:1});
   const stats={frames:timing.result.value};for(const name of ['LayoutCount','RecalcStyleCount','LayoutDuration','RecalcStyleDuration','TaskDuration'])stats[name]=after.metrics.find(x=>x.name===name).value-before.metrics.find(x=>x.name===name).value;
   const label=process.argv.find(a=>a.startsWith('--map-profile=')).split('=')[1];writeFileSync('reports/qa/map-profile-'+label+'.json',JSON.stringify(stats,null,2));console.log(JSON.stringify({profile:label,...stats}));
  }
  if(screen==='mini-map-pinch'){
   await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
   const x=width*.5,y=height*.55,zooms=[];
   await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-50,y,id:1},{x:x+50,y,id:2}]});
   for(const d of [60,85,110,135,110,80,55]){
    await call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-d,y,id:1},{x:x+d,y,id:2}]});await delay(35);
    const r=await call('Runtime.evaluate',{expression:'({zoom:reviewMap.zoom,scale:visualViewport.scale,sync:(()=>{const m=reviewMap,r=document.querySelector(".map-viewport").getBoundingClientRect();return m.screenPins?m.pins.every(pin=>pin.nextHidden||(()=>{const b=pin.el.getBoundingClientRect(),x=r.left+m.panX+pin.x*m.zoom,y=r.top+m.panY+pin.y*m.zoom;return Math.abs(b.left+b.width/2-x)<1.5&&Math.abs(b.top+b.height/2-y)<1.5;})()):m.mapSurface.style.transform===m.mapScenery.style.transform;})()&&(()=>{const c=new DOMMatrix(reviewMap.mapScenery.style.transform);return Math.abs(c.a-reviewMap.zoom)<1e-5&&Math.abs(c.d-reviewMap.zoom)<1e-5&&Math.abs(c.e-reviewMap.panX)<.1&&Math.abs(c.f-reviewMap.panY)<.1;})(),mode:reviewMap.touchMode,hit:document.elementFromPoint(innerWidth*.5,innerHeight*.55)?.className})',returnByValue:true});
    zooms.push(r.result.value.zoom);if(r.result.value.scale!==1||!r.result.value.sync)report.errors.push('Native pinch affected page or map alignment '+JSON.stringify(r.result.value));
   }
   await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   if(new Set(zooms).size<2)report.errors.push('Real pinch did not change custom map zoom');
  }
  if(screen==='mini-play-bombas'){
   const setup=await call('Runtime.evaluate',{expression:`(()=>{session.paused=false;session.bombas.update(3);const t=session.bombas.tokens[0];session.bombas.tokens.push({...t,id:session.bombas.serial++,x:.4,y:.4},{...t,id:session.bombas.serial++,x:.6,y:.6});const survivors=session.bombas.tokens.filter(other=>other!==t).map(other=>other.id),r=session.canvas.getBoundingClientRect(),cw=Math.min(r.width*.21,130),ch=Math.min(r.height*.23,95);return {x:r.x+t.x*r.width,y:r.y+t.y*r.height,tx:r.x+(t.character%2?r.width-cw*.5:cw*.5),ty:r.y+(t.character>=2?r.height-ch*.5:ch*.5),score:session.bombas.score,survivors};})()`,returnByValue:true});const p=setup.result.value;
   if(width<1000){await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:p.x,y:p.y,id:1}]});await call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:p.tx,y:p.ty,id:1}]});await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await call('Emulation.setTouchEmulationEnabled',{enabled:false});}
   else{await call('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.tx,y:p.ty,buttons:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.tx,y:p.ty,button:'left',clickCount:1});}
   const state=await call('Runtime.evaluate',{expression:'(()=>{const active=!session.paused&&!session.finished;session.paused=true;session.paint();session.updateHUD();return {score:session.bombas.score,ids:session.bombas.tokens.map(t=>t.id),active};})()',returnByValue:true});if(state.result.value.score<=p.score)report.errors.push('Actual pointer/touch drag did not deliver character');if(!p.survivors.every(id=>state.result.value.ids.includes(id)))report.errors.push('Delivery removed other characters');if(!state.result.value.active)report.errors.push('Delivery stopped the game');
  }
  results.push(report);console.log(JSON.stringify(report));const img=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});writeFileSync(`reports/ui-review/${screen}-${width}x${height}.png`,Buffer.from(img.data,'base64'));
 }
 const output=process.argv.includes('--safe')?'reports/qa/minigames-safe-results.json':'reports/qa/minigames-results.json';let saved=results;
 if(filter){try{const key=r=>r.screen+':'+r.width+':'+r.height,merged=new Map(JSON.parse(readFileSync(output,'utf8')).map(r=>[key(r),r]));results.forEach(r=>merged.set(key(r),r));saved=[...merged.values()];}catch{}}
 writeFileSync(output,JSON.stringify(saved,null,2)+'\n');if(results.some(r=>r.errors.length||r.horizontalOverflow))process.exitCode=1;
 await Promise.race([call('Browser.close').catch(()=>{}),delay(700)]);
}finally{ws?.close();chrome.kill();await delay(400);const target=resolve(profile);if(!target.startsWith(resolve(tmpdir())+sep)||!target.includes('mega-ramp-minigames-'))throw Error('Unexpected temporary profile');try{rmSync(target,{recursive:true,force:true});}catch{}}
