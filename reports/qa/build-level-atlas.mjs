import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';

const label='atlas';
const repeat=label==='mobile-repeat';

const directory='reports/ui-review';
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

  await call('Emulation.setDeviceMetricsOverride',{width:960,height:540,deviceScaleFactor:1,mobile:false});
  await call('Page.navigate',{url:'http://127.0.0.1:5178/reports/qa/level-atlas.html'});
  for(let i=0;i<600;i++){
    await delay(100);
    if((await call('Runtime.evaluate',{expression:'window.ready===true'})).result?.value)break;
    if(i===599)throw Error('Atlas did not initialize');
  }
  for(let world=1;world<=8;world++)for(let level=1;level<=4;level++){
    const destination=join(directory,'M'+world+'-N'+level+'.png');
    if(existsSync(destination)&&!process.argv.includes('--refresh')&&!(world>=5&&process.argv.includes('--last-worlds')))continue;
    const panels=[];
    for(let stage=1;stage<=10;stage++){
      const response=await call('Runtime.evaluate',{expression:'window.captureStage('+[world,level,stage].join(',')+')',awaitPromise:true,returnByValue:true,timeout:180000});
      if(response.exceptionDetails)throw Error(response.exceptionDetails.exception?.description??response.exceptionDetails.text);
      const {png,...metrics}=response.result.value;
      if(metrics.stage!==[world,level,stage].join('-'))throw Error('Wrong stage');
      results.push(metrics);
      panels.push({input:await sharp(Buffer.from(png,'base64')).resize(480,270).png().toBuffer(),top:Math.floor((stage-1)/2)*270,left:(stage-1)%2*480});
    }
    await sharp({create:{width:960,height:1350,channels:3,background:'#131925'}}).composite(panels).png().toFile(destination);
    writeFileSync('reports/qa/level-atlas.json',JSON.stringify({results,errors},null,2));
    console.log('Saved M'+world+'-N'+level+' (10 stages)');
  }
  if(errors.length)throw Error(JSON.stringify(errors));
  await Promise.race([call('Browser.close').catch(()=>{}),delay(600)]);
} finally {
  socket?.close();chrome.kill();
  await delay(400);
  rmSync(profile,{recursive:true,force:true,maxRetries:3});
}
