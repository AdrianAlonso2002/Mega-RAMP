import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync,mkdirSync,readFileSync,unlinkSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve,sep} from 'node:path';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const profile=mkdtempSync(join(tmpdir(),'mega-ramp-ui-review-')),results=[];
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-extensions','--enable-unsafe-swiftshader','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
let ws;const warnings=[];const track='__qa-music-'+Date.now()+'.mp3',trackFile=resolve('public/audio',track);
try {
 let port;for(let i=0;i<100;i++){try{port=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];break;}catch{await delay(100);}}
 if(!port)throw Error('Chrome startup failed');
 const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 let sequence=0;const pending=new Map();ws.onmessage=event=>{const m=JSON.parse(event.data);if(m.method==='Log.entryAdded'&&m.params.entry.level==='warning')warnings.push(m.params.entry.text);if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')console.error(JSON.stringify(m.params.args));if(m.method==='Runtime.exceptionThrown')console.error(JSON.stringify(m.params.exceptionDetails));if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}};
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 await call('Log.enable');await call('Runtime.enable');await call('Page.enable');mkdirSync('reports/ui-review',{recursive:true});
 for(const [screen,width,height] of [['settings',1366,726],['load',1366,726],['settings',844,390],['load',667,320]]) {
  await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1000});
  await call('Page.navigate',{url:'http://127.0.0.1:5178/reports/qa/editor-settings.html?view='+screen});
  let report;
  for(let i=0;i<1800;i++){await delay(100);try{const r=await call('Runtime.evaluate',{expression:'document.querySelector("#runtime-result")?.textContent',returnByValue:true});if(r.result.value){report=JSON.parse(r.result.value);break;}}catch{}}
  if(!report){const debug=await call('Runtime.evaluate',{expression:'document.body.innerText',returnByValue:true});console.error(debug.result.value);throw Error('Missing UI result: '+screen);}if(width===1280){const pos=await call('Runtime.evaluate',{expression:'(()=>{const r=document.querySelector("#btn-back").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()',returnByValue:true});await call('Input.dispatchMouseEvent',{type:'mouseMoved',...pos.result.value});await delay(300);const hover=await call('Runtime.evaluate',{expression:'(()=>{const b=document.querySelector("#btn-back").getBoundingClientRect(),p=document.querySelector(".char-selection-pane").getBoundingClientRect();return b.top>=p.top;})()',returnByValue:true});if(!hover.result.value)report.errors.push('Back button hover clipped');}if(screen==='settings'&&width===1366){
    await call('Runtime.evaluate',{expression:'window.qaKeepAlive="catalog-test"'});
    writeFileSync(trackFile,Buffer.from([0]));let found=false;
    for(let i=0;i<60;i++){await delay(100);const value=await call('Runtime.evaluate',{expression:'window.qaMusicFiles?.().includes('+JSON.stringify('/audio/'+track)+')',returnByValue:true});if(value.result.value){found=true;break;}}
    const alive=await call('Runtime.evaluate',{expression:'window.qaKeepAlive',returnByValue:true});
    report.checks.push({name:'new audio appears without reloading the editor',pass:found&&alive.result.value==='catalog-test'});
    if(!found||alive.result.value!=='catalog-test')report.errors.push('Audio catalog hot update failed');
    await call('Runtime.evaluate',{expression:'document.querySelector("#btn-settings-cancel")?.click();document.querySelector("#btn-level-settings")?.click();'});
    const option=await call('Runtime.evaluate',{expression:'Array.from(document.querySelector("#setting-music-track").options).some(o=>o.value==='+JSON.stringify('file:/audio/'+track)+')',returnByValue:true});
    if(!option.result.value)report.errors.push('New audio missing in BGM selector');unlinkSync(trackFile);
  }
  report.warnings=[...new Set(warnings)];results.push(report);console.log(JSON.stringify({errors:report.errors,stages:report.checks?.length,objects:report.checks?.reduce((n,c)=>n+c.count,0),warnings:report.warnings}));
  const image=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});writeFileSync(resolve('reports/ui-review/editor-settings-'+screen+'-'+width+'.png'),Buffer.from(image.data,'base64'));
 }
 writeFileSync('reports/qa/editor-settings.json',JSON.stringify(results,null,2)+'\n');
 if(results.some(r=>r.errors?.length||r.checks?.some(c=>!c.pass)||r.warnings?.some(w=>w.includes('INVALID_OPERATION'))))process.exitCode=1;
 await Promise.race([call('Browser.close').catch(()=>{}),delay(700)]);
}finally{if(existsSync(trackFile))unlinkSync(trackFile);ws?.close();chrome.kill();await delay(400);const target=resolve(profile),tempRoot=resolve(tmpdir())+sep;if(!target.startsWith(tempRoot)||!target.includes('mega-ramp-ui-review-'))throw Error('Unexpected review profile path');try{rmSync(target,{recursive:true,force:true});}catch{}}
