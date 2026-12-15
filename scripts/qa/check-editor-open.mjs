import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve,sep} from 'node:path';

// Regression: opening the 3D editor must remove the title menu before the
// editor overlay mounts on the same root. Otherwise the menu stays on top of
// the editor (and its buttons can open Options over the 3D scene).
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const profile=mkdtempSync(join(tmpdir(),'mega-ramp-editor-'));
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-first-run','--disable-background-networking','--enable-unsafe-swiftshader','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
let ws;let passed=false;const errors=[];
try{
 let port;for(let i=0;i<120;i++){try{port=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];break;}catch{await delay(100);}}
 if(!port)throw Error('Chrome startup failed');
 const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 let seq=0;const pending=new Map();const consoleErrors=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);return;}
  if(m.method==='Runtime.exceptionThrown')consoleErrors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
  if(m.method==='Runtime.consoleAPICalled'&&['error','warning'].includes(m.params.type))consoleErrors.push(m.params.args.map(a=>a.value??a.description??a.type).join(' '));
 };
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 const evaluate=async expression=>{
  for(let attempt=0;attempt<20;attempt++){
   try{return (await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})).result.value;}
   catch(error){
    if(!/navigated or closed|Cannot find context|Inspected target/i.test(String(error)))throw error;
    await delay(250);
   }
  }
  throw Error('Evaluation kept failing after navigation');
 };
 const waitFor=async (expression,timeout=180000)=>{
  const end=Date.now()+timeout;
  while(Date.now()<end){if(await evaluate(expression))return true;await delay(150);}
  return false;
 };
 await call('Page.enable');
 await call('Runtime.enable');
 await call('Emulation.setFocusEmulationEnabled',{enabled:true});
 await call('Emulation.setDeviceMetricsOverride',{width:1366,height:726,deviceScaleFactor:1,mobile:false});
 await call('Page.navigate',{url:'http://127.0.0.1:5178/'});
 if(!await waitFor('!!document.querySelector("#btn-enter-menu")'))throw Error('Title screen did not load');
 console.log('title-ready');
 await evaluate(`localStorage.setItem('monkey-ball-progress-v1',JSON.stringify({admin:true,selectedCharacter:'rony',worlds:{}}));true`);
 await call('Page.reload');
 await delay(1000);
 if(!await waitFor('!!document.querySelector("#btn-enter-menu")'))throw Error('Title screen did not reload');
 console.log('title-reloaded');
 await evaluate('document.querySelector("#btn-enter-menu").click();true');
 if(!await waitFor('!!document.querySelector("#btn-open-editor")&&!document.querySelector(".title-menu-panel")?.inert'))throw Error('Admin editor button missing');
 await delay(900);
 const point=await evaluate('(()=>{const r=document.querySelector("#btn-open-editor").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()');
 console.log('menu-open',point);
 await call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});
 await call('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1});
 if(!await waitFor('!!document.querySelector(".editor-ui")',60000)){
  const state=await evaluate(`({title:!!document.querySelector('.title-screen'),loading:!!document.querySelector('.level-loading-screen'),root:document.querySelector('#app')?.innerHTML.slice(0,300),notice:document.querySelector('.game-notice')?.textContent})`);
  throw Error('Editor overlay never mounted '+JSON.stringify({state,consoleErrors:consoleErrors.slice(-8)}));
 }
 console.log('editor-open');
 await delay(1200);
 const opened=await evaluate(`({
   title:!!document.querySelector('.title-screen'),
   menuPanel:!!document.querySelector('.title-menu-panel'),
   editor:!!document.querySelector('.editor-ui'),
   exitButton:!!document.querySelector('.editor-ui #btn-exit'),
   overlays:[...document.querySelectorAll('.cloud-transition:not([hidden])')].length
 })`);
 if(opened.title||opened.menuPanel)errors.push('Title menu is still mounted under the editor');
 if(!opened.editor)errors.push('Editor overlay missing');
 if(!opened.exitButton)errors.push('Editor exit button missing');
 const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
 mkdirSync('reports/ui-review',{recursive:true});
 writeFileSync('reports/ui-review/editor-open-1366x726.png',Buffer.from(shot.data,'base64'));
 await evaluate('document.querySelector(".editor-ui #btn-exit").click();true');
 const back=await waitFor('!!document.querySelector(".title-screen")&&!document.querySelector(".editor-ui")',60000);
 if(!back)errors.push('Exiting the editor did not return to the title menu');
 passed=errors.length===0;
 console.log(JSON.stringify({screen:'editor-open',opened,backToMenu:back,errors}));
 if(!passed)process.exitCode=1;
}catch(error){
 errors.push(error.stack||error.message);
 console.log(JSON.stringify({screen:'editor-open',errors}));
 process.exitCode=1;
}finally{
 try{await Promise.race([ws?.close(),delay(300)]);}catch{}
 chrome.kill();
 await delay(400);
 const target=resolve(profile);
 if(!target.startsWith(resolve(tmpdir())+sep)||!target.includes('mega-ramp-editor-'))throw Error('Unexpected temporary profile');
 try{rmSync(target,{recursive:true,force:true});}catch{}
}
