import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve,sep} from 'node:path';
const wait=ms=>new Promise(r=>setTimeout(r,ms)),profile=mkdtempSync(join(tmpdir(),'mega-ramp-final-flow-'));
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-first-run','--disable-extensions','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
let ws;const results=[];
try{
 let port;for(let i=0;i<100;i++){try{port=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];break;}catch{await wait(100);}}
 if(!port)throw Error('Chrome startup failed');
 const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 let sequence=0;const pending=new Map(),errors=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')errors.push(JSON.stringify(m.params.args));if(m.method==='Log.entryAdded'&&m.params.entry.level==='warning'&&/aria-hidden|INVALID_OPERATION|deprecated parameters/i.test(m.params.entry.text))errors.push(m.params.entry.text);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}};
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 await call('Runtime.enable');await call('Log.enable');await call('Page.enable');
 for(const [width,height] of [[1366,726],[780,360]]){
  errors.length=0;await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1000});await call('Emulation.setTouchEmulationEnabled',{enabled:width<1000});
  await call('Storage.clearDataForOrigin',{origin:'http://127.0.0.1:5178',storageTypes:'local_storage'});
  await call('Page.navigate',{url:'http://127.0.0.1:5178/reports/qa/final-flow.html'});
  let result;for(let i=0;i<2400;i++){await wait(100);const r=await call('Runtime.evaluate',{expression:'window.qaResult',returnByValue:true});if(r.result.value){result=r.result.value;break;}}
  if(!result){const state=await call('Runtime.evaluate',{expression:'document.body.innerText',returnByValue:true});throw Error('Timeout '+width+': '+state.result.value);}
  result.consoleErrors=[...errors];results.push(result);writeFileSync('reports/qa/final-flow-browser.json',JSON.stringify(results,null,2)+'\n');
  console.log(JSON.stringify({width,checks:result.checks.length,failed:result.checks.filter(c=>!c.pass),errors:result.errors,consoleErrors:errors,resources:result.resources}));
 }
 if(results.some(r=>r.errors.length||r.consoleErrors.length||r.checks.some(c=>!c.pass)))process.exitCode=1;
 await Promise.race([call('Browser.close').catch(()=>{}),wait(700)]);
}finally{ws?.close();chrome.kill();await wait(400);const target=resolve(profile);if(!target.startsWith(resolve(tmpdir())+sep)||!target.includes('mega-ramp-final-flow-'))throw Error('Unexpected temporary profile');try{rmSync(target,{recursive:true,force:true});}catch{}}
