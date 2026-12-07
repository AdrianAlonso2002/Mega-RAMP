import {spawn} from 'node:child_process';
import sharp from 'sharp';
import {mkdtempSync,rmSync,writeFileSync,mkdirSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve,sep} from 'node:path';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const profile=mkdtempSync(join(tmpdir(),'mega-ramp-ui-review-')),results=[];
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-extensions','--enable-unsafe-swiftshader','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
let ws;const warnings=[];
try {
 let port;for(let i=0;i<100;i++){try{port=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];break;}catch{await delay(100);}}
 if(!port)throw Error('Chrome startup failed');
 const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 let sequence=0;const pending=new Map();ws.onmessage=event=>{const m=JSON.parse(event.data);if(m.method==='Log.entryAdded'&&m.params.entry.level==='warning')warnings.push(m.params.entry.text);if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')console.error(JSON.stringify(m.params.args));if(m.method==='Runtime.exceptionThrown')console.error(JSON.stringify(m.params.exceptionDetails));if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}};
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 await call('Log.enable');await call('Runtime.enable');await call('Page.enable');mkdirSync('reports/ui-review',{recursive:true});
 for(const [screen,width,height] of ['1-1-1','3-1-1','5-2-1','7-3-1','8-4-10'].map(key=>[key,1366,726])) {
  await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1000});
  await call('Page.navigate',{url:'http://127.0.0.1:5178/reports/qa/ambient-samples.html?stage='+screen+(process.argv.includes('--harbor')?'&top=1':'')});
  let report;
  for(let i=0;i<600;i++){await delay(100);try{const r=await call('Runtime.evaluate',{expression:'document.querySelector("#runtime-result")?.textContent',returnByValue:true});if(r.result.value){report=JSON.parse(r.result.value);break;}}catch{}}
  if(!report){const debug=await call('Runtime.evaluate',{expression:'document.body.innerText',returnByValue:true});console.error(debug.result.value);throw Error('Missing UI result: '+screen);}if(width===1280){const pos=await call('Runtime.evaluate',{expression:'(()=>{const r=document.querySelector("#btn-back").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()',returnByValue:true});await call('Input.dispatchMouseEvent',{type:'mouseMoved',...pos.result.value});await delay(300);const hover=await call('Runtime.evaluate',{expression:'(()=>{const b=document.querySelector("#btn-back").getBoundingClientRect(),p=document.querySelector(".char-selection-pane").getBoundingClientRect();return b.top>=p.top;})()',returnByValue:true});if(!hover.result.value)report.errors.push('Back button hover clipped');}report.warnings=[...new Set(warnings)];results.push(report);console.log(JSON.stringify(report));
  for(const enabled of [false,true]){await call('Runtime.evaluate',{expression:'window.sample.draw('+enabled+',20)'});const image=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});writeFileSync(resolve('reports/ui-review/ambient-'+screen+'-'+(enabled?'on':'off')+'.png'),Buffer.from(image.data,'base64'));}

 }
 for(const report of results){const key=[report.world,report.level,report.stage].join('-');const off=await sharp('reports/ui-review/ambient-'+key+'-off.png').removeAlpha().raw().toBuffer(),on=await sharp('reports/ui-review/ambient-'+key+'-on.png').removeAlpha().raw().toBuffer();let changed=0,delta=0;for(let i=0;i<on.length;i+=3){const d=(Math.abs(off[i]-on[i])+Math.abs(off[i+1]-on[i+1])+Math.abs(off[i+2]-on[i+2]))/3;delta+=d;if(d>4)changed++;}report.changedPixelPercent=100*changed/(on.length/3);report.meanPixelDelta=delta/(on.length/3);if(changed===0)report.errors.push('Environment has no visible pixel change');}
 writeFileSync('reports/qa/ambient-samples.json',JSON.stringify(results,null,2)+'\n');
 if(results.some(r=>r.errors?.length||r.checks?.some(c=>!c.pass)||r.warnings?.some(w=>w.includes('INVALID_OPERATION'))))process.exitCode=1;
 await Promise.race([call('Browser.close').catch(()=>{}),delay(700)]);
}finally{ws?.close();chrome.kill();await delay(400);const target=resolve(profile),tempRoot=resolve(tmpdir())+sep;if(!target.startsWith(tempRoot)||!target.includes('mega-ramp-ui-review-'))throw Error('Unexpected review profile path');try{rmSync(target,{recursive:true,force:true});}catch{}}


