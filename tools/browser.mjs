// Small headless Chrome driver used by the picture tool and the browser tests.
import {spawn} from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
export async function launch({port=0,gpu=true,args=[]}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cdp-'));
 const wd=setTimeout(()=>{console.log('WATCHDOG');p.kill();process.exit(3)},+(process.env.WD||75000));
 const p=spawn(process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port='+port,'--user-data-dir='+dir,'--no-first-run','--no-default-browser-check','--hide-scrollbars','--force-color-profile=srgb','--disable-extensions','--disable-background-networking','--disable-component-update','--disable-sync','--disable-features=Translate,OptimizationHints,MediaRouter','--renderer-process-limit=1',...(gpu?['--use-angle='+(process.env.ANGLE||'d3d11'),'--enable-gpu','--ignore-gpu-blocklist']:[]),...args,'about:blank'],{stdio:['ignore','ignore','pipe']});
 const ws=await new Promise((ok,no)=>{let b='';p.stderr.on('data',d=>{b+=d;if(process.env.CDPLOG)process.stderr.write(d);const m=b.match(/ws:\/\/\S+/);if(m)ok(m[0])});setTimeout(()=>no(Error('no chrome '+b)),20000)});
 const s=new WebSocket(ws);await new Promise(r=>s.onopen=r);
 let id=0;const wait=new Map(),subs=[];
 s.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const w=wait.get(m.id);wait.delete(m.id);m.error?w[1](Error(JSON.stringify(m.error))):w[0](m.result)}else subs.forEach(f=>f(m))};
 const send=(method,params={},sessionId)=>new Promise((a,b)=>{const i=++id;wait.set(i,[a,b]);s.send(JSON.stringify({id:i,method,params,sessionId}))});
 async function page({w=1366,h=850,dpr=1,mobile=false}={}){
  const {targetId}=await send('Target.createTarget',{url:'about:blank'});
  const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
  const S=(m,q)=>send(m,q,sessionId);const logs=[],net=[];
  subs.push(m=>{if(m.sessionId!==sessionId)return;
   if(m.method==='Runtime.consoleAPICalled'&&['error','warning'].includes(m.params.type))logs.push(m.params.type+': '+m.params.args.map(a=>a.value||a.description).join(' '));
   if(m.method==='Runtime.exceptionThrown')logs.push('EXC: '+(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text));
   if(m.method==='Log.entryAdded'&&m.params.entry.level==='error')logs.push('LOG: '+m.params.entry.text+' '+(m.params.entry.url||''));
   if(m.method==='Network.loadingFinished')net.push(m.params.encodedDataLength);
  });
  await S('Page.enable');await S('Runtime.enable');await S('Log.enable');await S('Network.enable');
  const size=(w,h,dpr=1,mobile=false)=>S('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:dpr,mobile}).then(()=>S('Emulation.setTouchEmulationEnabled',{enabled:mobile}));
  await size(w,h,dpr,mobile);
  const sleep=t=>new Promise(r=>setTimeout(r,t));
  const js=async(expr)=>{const r=await S('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
  const until=async(expr,ms=20000)=>{const t=Date.now();while(Date.now()-t<ms){if(await js(expr).catch(()=>0))return true;await sleep(80)}throw Error('timeout '+expr)};
  const go=async(url,ms=600)=>{let done;const l=new Promise(r=>done=r);const f=m=>{if(m.sessionId===sessionId&&m.method==='Page.loadEventFired')done()};subs.push(f);await S('Page.navigate',{url});await Promise.race([l,sleep(20000)]);await sleep(ms)};
  const shot=async(file,o={})=>{const cap=q=>S("Page.captureScreenshot",q);let r;for(let i=0;;i++){try{r=await cap({format:file.endsWith(".png")?"png":"jpeg",quality:82,...o});break}catch(e){if(i>4)throw e;await sleep(500)}} fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,Buffer.from(r.data,'base64'))};
  const full=async f=>{const {cssContentSize:c}=await S('Page.getLayoutMetrics');await shot(f,{captureBeyondViewport:true,clip:{x:0,y:0,width:c.width,height:Math.min(c.height,12000),scale:1}})};
  return {S,js,go,shot,full,size,sleep,until,logs,net,close:()=>send('Target.closeTarget',{targetId})};
 }
 return {page,send,close:async()=>{clearTimeout(wd);try{await send('Browser.close')}catch{};p.kill();setTimeout(()=>{try{fs.rmSync(dir,{recursive:true,force:true})}catch{}},500)}};
}
