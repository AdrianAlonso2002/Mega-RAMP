import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import assert from 'node:assert/strict';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const profile=mkdtempSync(join(tmpdir(),'mega-ramp-startup-'));
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-first-run','--disable-extensions','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
let ws;
try{
  let port;for(let i=0;i<100;i++){try{port=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];break;}catch{await delay(100);}}
  if(!port)throw Error('Chrome startup failed');
  const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  ws=new WebSocket(pages.find(page=>page.type==='page').webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
  let sequence=0;const pending=new Map(),scripts=new Set(),errors=[],checks=[];
  ws.onmessage=event=>{const message=JSON.parse(event.data);
    if(message.method==='Network.requestWillBeSent'&&/\.js(?:\?|$)/.test(message.params.request.url))scripts.add(message.params.request.url.split('/').at(-1));
    if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.text);
    if(message.method==='Runtime.consoleAPICalled'&&message.params.type==='error')errors.push(JSON.stringify(message.params.args));
    if(message.id){const request=pending.get(message.id);pending.delete(message.id);message.error?request.reject(message.error):request.resolve(message.result);}
  };
  const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
  const evaluate=async expression=>{const result=await call('Runtime.evaluate',{expression,returnByValue:true});if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));return result.result.value;};
  async function waitFor(expression){for(let i=0;i<300;i++){if(await evaluate(expression))return;await delay(100);}throw Error('Timed out: '+expression);}
  const click=async selector=>{await waitFor('!document.querySelector(\'[aria-busy="true"]\') && document.querySelector("#startup-clouds")?.hidden');return evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);};
  function menuBoundary(name){const eager=[...scripts].filter(file=>/^(LevelBuilder-|world-\d|stages-|physics-|editor-)/.test(file));assert.deepEqual(eager,[],name);checks.push({name,pass:true});}
  await call('Network.enable');await call('Runtime.enable');await call('Page.enable');
  await call('Page.navigate',{url:'http://127.0.0.1:5180/'});
  await waitFor('!!document.querySelector("#btn-enter-menu")');await delay(400);menuBoundary('intro');
  await click('#btn-enter-menu');await waitFor('document.querySelector(".title-layout")?.dataset.phase==="menu" || document.querySelector("#btn-world-select")?.offsetWidth>0');await delay(800);menuBoundary('main menu');
  await click('#btn-options');await waitFor('!!document.querySelector("#btn-back")');menuBoundary('options');
  await click('#btn-back');await waitFor('!!document.querySelector("#btn-char-select")');
  await click('#btn-char-select');await waitFor('!!document.querySelector(".char-card")');await delay(800);menuBoundary('character preview');
  await click('#btn-back');await waitFor('!!document.querySelector("#btn-world-select")');
  await click('#btn-world-select');await waitFor('!!document.querySelector(".map-node.level-pin")');
  for(let i=0;i<100&&!([...scripts].some(file=>file.startsWith('LevelBuilder-'))&&[...scripts].some(file=>file.startsWith('physics-')));i++)await delay(100);
  assert.ok([...scripts].some(file=>file.startsWith('LevelBuilder-')));assert.ok([...scripts].some(file=>file.startsWith('physics-')));
  checks.push({name:'models and physics prepared on world map',pass:true});
  await click('.map-node.level-pin');await waitFor('!!document.querySelector("#btn-start-level")');await click('#btn-start-level');
  await waitFor('!!window.megaRampDiagnostics?.loading().length');
  assert.ok([...scripts].some(file=>file.startsWith('stages-01-01-')));assert.deepEqual(errors,[]);
  checks.push({name:'first level loaded from production bundle',pass:true});
  const result={checks,errors,scripts:[...scripts],loading:await evaluate('window.megaRampDiagnostics.loading()')};
  writeFileSync('reports/qa/startup-browser.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
  await Promise.race([call('Browser.close').catch(()=>{}),delay(700)]);
}finally{
  ws?.close();chrome.kill();await delay(400);const target=resolve(profile);
  if(!target.startsWith(resolve(tmpdir())+sep)||!target.includes('mega-ramp-startup-'))throw Error('Unexpected temporary profile');
  try{rmSync(target,{recursive:true,force:true});}catch{}
}
