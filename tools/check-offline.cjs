/* The real staged game, installed before launch via the Hub snapshot protocol.
 * No saved match is injected; all choices go through the actual scanner. */
'use strict';
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'../site'),manifest=JSON.parse(fs.readFileSync(path.join(root,'offline-manifest.json')));
const scope='/thornmoot/',profile='1'.repeat(32),other='2'.repeat(32),prefix='switch-hub-save-v1:'+profile+':thornmoot:',key=prefix+'run',career=prefix+'career',otherKey='switch-hub-save-v1:'+other+':thornmoot:run';
const fixture=`<!doctype html><html><body style="margin:0"><button id="download">Download</button><button id="launch">Launch</button><div id="holder"></div><script>
window.settings={autoScan:false,scanInterval:1000,parking:'off',waitForSpeech:true,spaceBrake:false,inputSensitivity:50};
window.voiceCalls=[];window.SwitchHubSpeech={version:1,speak(w,t,done){voiceCalls.push(t);setTimeout(done,0);return true;},cancel(){}};
window.launch=(version,entry='index.html')=>{const frame=document.createElement('iframe');frame.id='game';frame.title='Thornmoot';frame.style='width:100%;height:95vh;border:0';frame.sandbox='allow-scripts allow-same-origin allow-pointer-lock';frame.src='${scope}'+entry+'?hubProfile=${profile}&hubOffline=1&hubOfflineVersion='+version;document.getElementById('holder').replaceChildren(frame);};
addEventListener('message',e=>{const frame=document.querySelector('#game');if(e.origin!==location.origin||e.source!==frame?.contentWindow)return;
 if(e.data?.type==='narbe-scan-settings-request')frame.contentWindow.postMessage({type:'narbe-scan-settings-changed',settings},location.origin);
 if(e.data?.type==='narbe-voice-settings-request')frame.contentWindow.postMessage({type:'narbe-voice-settings-changed',settings:JSON.parse(localStorage.getItem('narbe-voice-settings'))},location.origin);
 if(e.data?.action==='focusBackButton'){frame.remove();document.getElementById('launch').focus();}});
</script></body></html>`;
const fixtureWorker="self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open('test-thornmoot-hub-shell');await c.add('/switch/');await self.skipWaiting()})()));self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',e=>{if(e.request.mode==='navigate')e.respondWith(caches.match('/switch/'))})";
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.txt':'text/plain','.ttf':'font/ttf','.glb':'model/gltf-binary','.md':'text/plain'},hits=[];
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');hits.push(u.pathname);const send=(code,type,body)=>{res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store'});res.end(body);};
 if(u.pathname==='/switch/')return send(200,'text/html',fixture);if(u.pathname==='/switch/worker.js')return send(200,'text/javascript',fixtureWorker);
 if(u.pathname===scope+'network-only.txt')return send(200,'text/plain','live network');if(!u.pathname.startsWith(scope))return send(404,'text/plain','Not found');
 const file=path.resolve(root,decodeURIComponent(u.pathname.slice(scope.length)||'index.html'));if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return send(404,'text/plain','Not found');
 return send(200,types[path.extname(file)]||'application/octet-stream',fs.readFileSync(file));});
async function play(browser,origin,auto,role,seed){
 const context=await browser.newContext({viewport:auto?{width:390,height:844}:{width:1280,height:720},reducedMotion:'reduce'});
 let page=await context.newPage(),errors=[];const observe=p=>p.on('pageerror',e=>errors.push(e.message));observe(page);
 await context.addInitScript(({auto,seed,scope})=>{if(!location.pathname.startsWith(scope))return;
 const real=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>a instanceof Uint32Array&&a.length===1?(a[0]=seed,a):real(a);
 const cloud={name:'Cloud',lang:'en-GB',localService:false},local={name:'Device',lang:'en-GB',localService:true};window.__spoken=[];
 Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:function(text){this.text=text;}});
 Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>auto?[cloud,local]:[cloud],cancel(){},speak(u){window.__spoken.push({voice:u.voice?.name||'default',text:u.text});setTimeout(()=>u.onend?.(),0);}}});
 const gc=HTMLCanvasElement.prototype.getContext;window.__webgl=false;HTMLCanvasElement.prototype.getContext=function(t,...a){const r=gc.call(this,t,...a);if(/^webgl/.test(t)&&r)window.__webgl=true;return r};
 },{auto,seed,scope});
 await page.goto(origin+'/switch/');await page.evaluate(({auto,otherKey})=>{settings.autoScan=auto;localStorage.setItem('narbe-scan-settings',JSON.stringify(settings));localStorage.setItem('narbe-voice-settings',JSON.stringify({ttsEnabled:true,voiceName:'Cloud',voiceIndex:0}));localStorage.setItem(otherKey,'{"sentinel":"other profile"}');localStorage.setItem('thornmoot-run','{"sentinel":"standalone"}');},{auto,otherKey});
 // Explicit download before the game has ever run. Validate each file as the Hub does.
 await page.locator('#download').click();
 const installed=await page.evaluate(async scope=>{const base=new URL(scope,location.origin),digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
 const m=await(await fetch(new URL('offline-manifest.json',base),{cache:'no-store'})).json();if(await digest(new TextEncoder().encode(JSON.stringify(m.files)))!==m.version)throw Error('Invalid manifest digest');
 const cacheName='switch-hub-offline-v1:'+m.gameId+':'+m.version,cache=await caches.open(cacheName);
 let next=0;await Promise.all(Array.from({length:4},async()=>{while(next<m.files.length){const f=m.files[next++],u=new URL(f.path,base),r=await fetch(u,{cache:'no-store'}),bytes=await r.clone().arrayBuffer();if(!r.ok||bytes.byteLength!==f.bytes||await digest(bytes)!==f.sha256)throw Error('Wrong '+f.path);await cache.put(u.href,r);}}));
 const game=await(await cache.match(new URL('hub.config.json',base))).json();await(await caches.open('switch-hub-offline-meta-v1')).put(new URL('offline-installed.json',base).href,new Response(JSON.stringify({...m,cacheName,game:{...game,path:base.pathname}}),{headers:{'Content-Type':'application/json'}}));
 const reg=await navigator.serviceWorker.register(new URL('offline-worker.js',base).href,{scope:base.pathname});const end=Date.now()+15000;while(!reg.active||reg.active.state!=='activated'){if(Date.now()>end)throw Error('Worker did not activate');await new Promise(r=>setTimeout(r,100));}
 await navigator.serviceWorker.register('/switch/worker.js',{scope:'/switch/'});await navigator.serviceWorker.ready;return {version:m.version,files:m.files.length,scope:reg.scope};},scope);
 assert.deepEqual(installed,{version:manifest.version,files:manifest.files.length,scope:origin+scope});
 const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);assert.equal(await raw(),null);assert.equal(await page.evaluate(k=>localStorage.getItem(k),career),null);
 await context.setOffline(true);const beforeHits=hits.length;
 const title=f=>f.locator('#title').innerText(),ids=f=>f.locator('#menu button').evaluateAll(bs=>bs.map(b=>b.dataset.id));
 async function launch(entry='index.html'){
  await page.evaluate(({entry,version})=>launch(version,entry),{entry,version:manifest.version});
  await page.frameLocator('#game').locator('#menu button').first().waitFor({timeout:45000});const f=page.frames().find(f=>f.url().includes(scope));
  await f.locator('#title').click();await f.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/thornmoot/offline-worker.js'));
  await f.waitForFunction(()=>['1','plain'].includes(document.body.dataset.ready),{},{timeout:60000});
  assert.match(await f.locator('#text').innerText(),auto?/Offline device voice/:/Offline speech unavailable/);
  if(auto)assert.equal(await f.evaluate(()=>document.body.dataset.ready),'plain');
  else console.log('Thornmoot WebGL:',await f.evaluate(()=>window.__webgl),await f.evaluate(()=>document.body.dataset.ready));
  assert.equal(await f.evaluate(()=>fetch('network-only.txt').then(r=>r.status)),503);
  return f;
 }
 async function choose(f,id){
  const btn=f.locator('#menu button[data-id="'+id+'"]');await btn.waitFor({timeout:30000});
  if(auto)await f.waitForFunction(i=>document.querySelector('#menu button.sel')?.dataset.id===i,id,{timeout:40000});
  else for(let i=0;!(await btn.evaluate(e=>e.classList.contains('sel')));i++){assert.ok(i<25,'Cannot scan '+id);await page.keyboard.press('Space',{delay:35});await page.waitForTimeout(160);}
  await page.keyboard.press('Enter',{delay:35});await page.waitForTimeout(300);
 }
 async function leave(f){
  for(let attempt=0;attempt<3;attempt++){
   await choose(f,'exit');await page.waitForTimeout(700);
   if(!(await page.locator('#game').count()))return;
  }
  throw Error('Exit did not return through the Hub protocol');
 }
 const fit=async f=>assert(await f.evaluate(()=>{const t=document.querySelector('#text');return t.scrollHeight<=t.clientHeight+3&&[...document.querySelectorAll('#menu button')].every(e=>e.getBoundingClientRect().bottom<=innerHeight+1)}),'Offline note or choices clipped');
 let f=await launch();await fit(f);await choose(f,'set');assert.match(await f.locator('#text').innerText(),/saved voice is unchanged/);await fit(f);await choose(f,'back');await choose(f,'new');await choose(f,'r'+role);await choose(f,'go');
 let asked=false,voted=false,saved,screen,steps=0;
 for(;steps<100;steps++){
  const list=await ids(f),t=await title(f);
  if(!asked&&list.includes('ask')){
   await choose(f,'ask');await choose(f,(await ids(f)).find(x=>/^f\d+$/.test(x)));
   await choose(f,(await ids(f)).find(x=>x!=='back'&&x!=='about'&&!x.startsWith('more')));
   if(/^What do you make/.test(await title(f)))await choose(f,(await ids(f)).find(x=>/^f\d+$/.test(x)));
   assert.match(await title(f),/answers$/);await choose(f,'back');asked=true;assert(JSON.parse(await raw()).moves.some(x=>x.k==='ask'));continue;
  }
  if(list.includes('yes')&&list.includes('no')&&/Do you vote/.test(await f.locator('#text').innerText())){
   await choose(f,'yes');voted=true;assert(JSON.parse(await raw()).moves.some(x=>x.k==='vote'));continue;
  }
  if(asked&&voted&&list.includes('book')){
   saved=await raw();screen=[t,await f.locator('#text').innerText()];assert.equal(JSON.parse(saved).role,role);
   for(const id of ['book','more','set','quit']){await choose(f,id);await page.waitForTimeout(250);}
   await leave(f);
   await page.locator('#game').waitFor({state:'detached'});assert.equal(await raw(),saved);console.log('Question/vote saved; switched out',auto,role,JSON.parse(saved).moves.length);break;
  }
  await choose(f,list[0]);
 }
 assert(saved,'No question/vote save reached');
 const cdp=await context.newCDPSession(page);await cdp.send('ServiceWorker.enable');await cdp.send('ServiceWorker.stopAllWorkers');await cdp.detach();
 await page.close();page=await context.newPage();observe(page);await page.goto(origin+'/switch/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/switch/worker.js'));
 // Restore fixture's shared scan settings after offline shell reopen.
 await page.evaluate(auto=>settings.autoScan=auto,auto);f=await launch('');await choose(f,'on');assert.equal(await raw(),saved);assert.deepEqual([await title(f),await f.locator('#text').innerText()],screen);
 for(let i=0;i<150;i++){const list=await ids(f);if(list.includes('again'))break;await choose(f,list[0]);steps++;}
 assert((await ids(f)).includes('again'),'Match did not finish');
 const result=await title(f),record=JSON.parse(await page.evaluate(k=>localStorage.getItem(k),career));
 assert.equal(record.games.length,1);assert.equal(record.games[0].role,role);assert.equal(record.games[0].id,JSON.parse(saved).runId);assert.equal(record.games[0].won,result==='Your side wins');assert.equal(await raw(),null);
 await choose(f,'review');await choose(f,'back');assert.equal(await title(f),result);await choose(f,'title');
 assert.deepEqual(await f.evaluate(()=>[...new Set(window.__spoken.map(x=>x.voice))]),auto?['Device']:[]);assert.equal(await page.evaluate(()=>voiceCalls.length),0);
 await leave(f);await page.locator('#game').waitFor({state:'detached'});
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),otherKey),'{"sentinel":"other profile"}');assert.equal(await page.evaluate(()=>localStorage.getItem('thornmoot-run')),'{"sentinel":"standalone"}');
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('narbe-voice-settings')).voiceName),'Cloud');
 assert(!hits.slice(beforeHits).some(p=>p.startsWith(scope)&&p!==scope+'offline-worker.js'),'Unexpected runtime network');assert.deepEqual(errors,[]);
 console.log(auto?'one switch':'two switches','completed genuine offline match',role,steps,result,'question/vote/exact resume/career/exit');await context.close();
}
(async()=>{let browser;try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 for(const [auto,role,seed] of [[false,0,39],[true,2,53]]){
  browser=await chromium.launch({args:['--no-sandbox','--disable-background-timer-throttling',...(auto?['--disable-webgl','--disable-gpu']:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])],...(process.env.PLAYWRIGHT_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_EXECUTABLE}:{})});
  await play(browser,origin,auto,role,seed);await browser.close();browser=null;
 }}finally{await browser?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1});
