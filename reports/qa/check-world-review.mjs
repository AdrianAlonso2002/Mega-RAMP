import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';

const label = process.argv[2]; const world=Number(process.argv[3]);if(![2,3,4].includes(world))throw Error('World 2, 3 or 4 required');
const repeat=label==='mobile-repeat';
if(!repeat&&!['before','after'].includes(label)) throw Error('Expected before, after or mobile-repeat');
const directory = 'reports/ui-review/world-'+world;
mkdirSync(directory,{recursive:true});
const profile = mkdtempSync(join(tmpdir(),'mega-graphics-'));
const delay = ms => new Promise(resolve=>setTimeout(resolve,ms));
const chrome = spawn(process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',[
  '--headless=new','--mute-audio','--no-first-run','--disable-extensions','--use-angle=swiftshader',
  '--enable-unsafe-swiftshader','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'
],{windowsHide:true,stdio:'ignore'});
let socket;
try {
  let port;
  for(let i=0;i<100&&!port;i++){
    try {port=readFileSync(join(profile,'DevToolsActivePort'),'utf8').trim().split(/\s/)[0];} catch {await delay(100);}
  }
  const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  socket=new WebSocket(pages.find(page=>page.type==='page').webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
  const pending=new Map(), errors=[], results=[];
  let sequence=0;
  socket.onmessage=({data})=>{
    const message=JSON.parse(data);
    if(message.method==='Runtime.consoleAPICalled'&&message.params.type==='error')errors.push(message.params.args);
    if(message.id){const request=pending.get(message.id);pending.delete(message.id);message.error?request.reject(message.error):request.resolve(message.result);}
  };
  const call=(method,params={})=>new Promise((resolve,reject)=>{
    const id=++sequence;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));
  });
  await call('Runtime.enable');
  for(const [width,height,quality] of repeat?[[780,360,'medium']]:[[960,540,'medium']]){
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1000});
    const stages=repeat?['1-1-1','7-3-1']:Array.from({length:40},(_,i)=>world+'-'+(1+Math.floor(i/10))+'-'+(i%10+1));
    // Alternate builds in the same browser to check warm-up and run-order effects.
    for(const stage of stages)for(const version of repeat?['before','after','after','before']:[label]){
      const port=repeat&&version==='before'?5179:5178;
      const {loaderId}=await call('Page.navigate',{url:'http://127.0.0.1:'+port+'/reports/qa/world-one-review.html?stage='+stage+'&quality='+quality});
      if(!loaderId)throw Error('Navigation failed');
      let ready=false;
      for(let i=0;i<600&&!ready;i++){await delay(100);ready=(await call('Runtime.evaluate',{expression:'Boolean(window.result) && document.readyState==="complete"'})).result?.value;}
      if(!ready)throw Error('Stage failed to initialize: '+stage);
      const response=await call('Runtime.evaluate',{expression:'window.result',awaitPromise:true,returnByValue:true,timeout:180000});
      if(response.exceptionDetails)throw Error(response.exceptionDetails.exception?.description??response.exceptionDetails.text);
      const {png,...metrics}=response.result.value;
      if(metrics.stage!==stage||metrics.width!==width)throw Error('Unexpected capture '+JSON.stringify(metrics));
      if(!repeat)writeFileSync(join(directory,[label,width,stage].join('-')+'.png'),Buffer.from(png,'base64'));
      results.push({...metrics,version});
      console.log(version,width,stage,metrics.name,metrics.calls);
    }
    if(repeat)continue;
    for(let level=1;level<=4;level++){
      const entries=results.filter(r=>r.stage.startsWith(world+'-'+level+'-')),panels=[];
      for(const [index,entry]of entries.entries())panels.push({input:await sharp(join(directory,[label,width,entry.stage].join('-')+'.png')).resize(480,270).png().toBuffer(),top:Math.floor(index/2)*270,left:index%2*480});
      await sharp({create:{width:960,height:1350,channels:3,background:'#131925'}}).composite(panels).png().toFile(join(directory,label+'-level-'+level+'.png'));
    }
  }
  writeFileSync('reports/qa/world-'+world+'-'+label+'.json',JSON.stringify({results,errors},null,2)+'\n');
  if(errors.length)throw Error(JSON.stringify(errors));
  await Promise.race([call('Browser.close').catch(()=>{}),delay(600)]);
} finally {
  socket?.close();chrome.kill();
  await delay(400);
  rmSync(profile,{recursive:true,force:true,maxRetries:3});
}
