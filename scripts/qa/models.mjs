import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve,sep} from 'node:path';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
if(!['high','low'].includes(process.argv[2])||!['before','after','paired','parts'].includes(process.argv[3])){
  throw Error('Usage: node scripts/qa/models.mjs high|low before|after|paired|parts');
}
const profile=mkdtempSync(join(tmpdir(),'mega-ramp-ui-review-')),results=[];
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-extensions',process.argv[2]==='high'?'--force_high_performance_gpu':'--force_low_power_gpu','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
let ws;const warnings=[];
try {
 let port;for(let i=0;i<100;i++){try{port=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];break;}catch{await delay(100);}}
 if(!port)throw Error('Chrome startup failed');
 const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 let sequence=0;const pending=new Map();ws.onmessage=event=>{const m=JSON.parse(event.data);if(m.method==='Log.entryAdded'&&m.params.entry.level==='warning')warnings.push(m.params.entry.text);if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')console.error(JSON.stringify(m.params.args));if(m.method==='Runtime.exceptionThrown')console.error(JSON.stringify(m.params.exceptionDetails));if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}};
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 const evaluate=async expression=>{
   const result=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
   if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description??result.exceptionDetails.text);
   return result.result.value;
 };
 const preference=process.argv[2]==='high'?'high-performance':'low-power';
 const gpu=await evaluate(`(()=>{const gl=document.createElement('canvas').getContext('webgl2',{powerPreference:'${preference}'});return gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})()`);
 console.log(gpu);
 if(process.argv[3]){
   await call('Page.navigate',{url:'http://127.0.0.1:5189/reports/qa/models.html'});
   await delay(1500);
   await evaluate(`globalThis.qaBaseline=${process.argv[3]==='before'}`);
   await evaluate(`globalThis.qaParts=${process.argv[3]==='parts'}`);
   const output='reports/qa/models-'+process.argv[2]+'-'+process.argv[3]+'.json';
   // Recheck all builds, reusing only unaffected control views on a follow-up pass.
   const refresh=process.argv[4]==='--refresh-parts';
   if(refresh){
     const previous=JSON.parse(readFileSync(output,'utf8'));
     if(process.argv[3]!=='parts'||previous.gpu!==gpu||previous.results.length!==320)throw Error('Missing matching control run');
     await evaluate(`globalThis.qaControls=${JSON.stringify(previous.results)}`);
   }
   for(let world=1;world<=8;world++){
     const rows=await evaluate(`import('/scripts/qa/models${['paired','parts'].includes(process.argv[3])?'-paired':''}.js').then(m=>m.audit(${world},'${preference}'))`);
     results.push(...rows);
     console.log(world,rows.length);
     if(!refresh||world===8)writeFileSync(output,JSON.stringify({gpu,results}));
   }
 }
 await Promise.race([call('Browser.close').catch(()=>{}),delay(700)]);
}finally{ws?.close();chrome.kill();await delay(400);const target=resolve(profile),tempRoot=resolve(tmpdir())+sep;if(!target.startsWith(tempRoot)||!target.includes('mega-ramp-ui-review-'))throw Error('Unexpected review profile path');try{rmSync(target,{recursive:true,force:true});}catch{}}

