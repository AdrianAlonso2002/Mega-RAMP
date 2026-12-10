import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve,sep} from 'node:path';
import sharp from 'sharp';
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const profile=mkdtempSync(join(tmpdir(),'mega-ramp-e5-review-'));
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--mute-audio','--autoplay-policy=no-user-gesture-required','--no-first-run','--disable-extensions','--enable-unsafe-swiftshader','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
let ws;
try{
 let port;for(let i=0;i<100;i++){try{port=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];break;}catch{await delay(100);}}
 if(!port)throw Error('Chrome startup failed');
 const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(pages.find(page=>page.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 let sequence=0;const pending=new Map(),results=[],browserErrors=[];
 ws.onmessage=event=>{const message=JSON.parse(event.data);if(message.method==='Runtime.exceptionThrown')browserErrors.push(message.params.exceptionDetails.text);if(message.method==='Runtime.consoleAPICalled'&&message.params.type==='error')browserErrors.push(JSON.stringify(message.params.args));if(message.id){const request=pending.get(message.id);pending.delete(message.id);message.error?request.reject(message.error):request.resolve(message.result);}};
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 const evaluate=async expression=>{const result=await call('Runtime.evaluate',{expression,returnByValue:true});if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));return result.result.value;};
 await call('Runtime.enable');await call('Page.enable');await call('Emulation.setFocusEmulationEnabled',{enabled:true});mkdirSync('reports/ui-review',{recursive:true});
 for(const [width,height]of [[1366,726],[780,360]]){
  await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1000});
  await call('Page.navigate',{url:'http://127.0.0.1:5178/reports/qa/collectible-stage.html'});
  let captures=false,report;
  for(let i=0;i<900;i++){
   await delay(100);
   if(!captures&&await evaluate('window.qaCaptureReady===true')){
    const images=[];
    for(const enabled of [false,true]){await evaluate(`window.qaSnapshot.draw(${enabled})`);const screenshot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});const buffer=Buffer.from(screenshot.data,'base64');images.push(buffer);writeFileSync(`reports/ui-review/collectible-stage-${width}-${enabled?'on':'off'}.png`,buffer);}
    const pixels=await Promise.all(images.map(image=>sharp(image).removeAlpha().raw().toBuffer()));let changed=0;
    for(let n=0;n<pixels[0].length;n+=3)if(Math.abs(pixels[0][n]-pixels[1][n])+Math.abs(pixels[0][n+1]-pixels[1][n+1])+Math.abs(pixels[0][n+2]-pixels[1][n+2])>12)changed++;
    await evaluate(`window.qaPixelChange=${changed/(pixels[0].length/3)};window.qaCaptureDone=true`);captures=true;
   }
   const text=await evaluate('document.querySelector("#runtime-result")?.textContent');if(text){report=JSON.parse(text);break;}
  }
  if(!report)throw Error('Browser review timed out');
  const pixelChange=await evaluate('window.qaPixelChange');report.checks.push({name:'Festive backdrop is visibly different',pass:pixelChange>.05,pixelChange});
  results.push({width,height,...report});console.log(JSON.stringify({width,height,...report}));
 }
 writeFileSync('reports/qa/collectible-stage.json',JSON.stringify({results,browserErrors},null,2)+'\n');
 if(browserErrors.length||results.some(result=>result.errors.length||result.checks.some(check=>!check.pass)))process.exitCode=1;
 await Promise.race([call('Browser.close').catch(()=>{}),delay(700)]);
}finally{ws?.close();chrome.kill();await delay(400);const target=resolve(profile);if(!target.startsWith(resolve(tmpdir())+sep)||!target.includes('mega-ramp-e5-review-'))throw Error('Unexpected temporary profile');try{rmSync(target,{recursive:true,force:true});}catch{}}
