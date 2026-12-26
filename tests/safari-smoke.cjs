"use strict";
// Drives the real Safari on a Mac through safaridriver. No packages needed. Run: node tests/safari-smoke.cjs
const assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs"),path=require("node:path"),{spawn}=require("node:child_process");
const {SHORTCUTS,comboFor,practiceMode}=require("../src/shortcuts.js");
const root=path.resolve(__dirname,".."),shots=process.env.SHOTS_DIR||"";
const types={".html":"text/html",".js":"text/javascript",".css":"text/css",".png":"image/png",".gif":"image/gif",".webmanifest":"application/manifest+json"};
const server=http.createServer((req,res)=>{
 const target=path.resolve(root,"."+new URL(req.url,"http://localhost").pathname);
 if(target!==root&&!target.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 const file=target===root?path.join(root,"index.html"):target;
 try{const data=fs.readFileSync(file);res.writeHead(200,{"Content-Type":types[path.extname(file)]||"application/octet-stream"});res.end(data);}catch{res.writeHead(404).end();}
});
const PORT=4567,sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function send(method,route,body){
 const res=await fetch("http://127.0.0.1:"+PORT+route,{method,headers:{"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(30000)});
 const {value}=await res.json();
 if(!res.ok)throw new Error(route.split("/").slice(3).join("/")+": "+value.error+" "+value.message);
 return value;
}
// WebDriver's names for keys that are not characters.
const KEY={Ctrl:"\uE009",Shift:"\uE008",Option:"\uE00A","⌘":"\uE03D",Return:"\uE006",Delete:"\uE003",Space:" ",Plus:"+",ArrowLeft:"\uE012",ArrowUp:"\uE013",ArrowRight:"\uE014",ArrowDown:"\uE015"};
const toKey=token=>KEY[token]||(token.length===1?token.toLowerCase():token);
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const url="http://127.0.0.1:"+server.address().port+"/",driver=spawn("safaridriver",["-p",String(PORT)],{stdio:"inherit"});
 let base="";
 try{
  for(let i=0;;i++){await sleep(500);try{await send("GET","/status");break;}catch(e){if(i>20)throw e;}}
  const session=await send("POST","/session",{capabilities:{alwaysMatch:{browserName:"safari"}}});
  base="/session/"+session.sessionId;console.log("Safari",session.capabilities.browserVersion);
  const js=(script,...args)=>send("POST",base+"/execute/sync",{script,args});
  const wait=async(selector,ms=8000)=>{for(const end=Date.now()+ms;Date.now()<end;await sleep(60))if(await js("return Boolean(document.querySelector(arguments[0]))",selector))return;throw new Error("not found: "+selector);};
  const click=async selector=>{await wait(selector);const el=await send("POST",base+"/element",{using:"css selector",value:selector});await send("POST",base+"/element/"+Object.values(el)[0]+"/click",{});};
  const press=async combo=>{const keys=combo.split("+").map(toKey);await send("POST",base+"/actions",{actions:[{type:"key",id:"k",actions:[...keys.map(value=>({type:"keyDown",value})),...keys.reverse().map(value=>({type:"keyUp",value}))]}]});};
  const shot=async name=>{if(shots){fs.mkdirSync(shots,{recursive:true});fs.writeFileSync(path.join(shots,name+".png"),Buffer.from(await send("GET",base+"/screenshot"),"base64"));}};
  await send("POST",base+"/window/rect",{width:1180,height:860});
  await send("POST",base+"/url",{url:url+"#practice"});
  await wait('[data-os-choice="mac"]');
  await js("window.failures=[];addEventListener('error',e=>failures.push(e.message));addEventListener('unhandledrejection',e=>failures.push(String(e.reason)))");
  // The hosted Mac asks for reduced motion. Turn motion back on, for the script and for the styles: that is where Safari crashed.
  await js(`const mm=matchMedia.bind(window);window.matchMedia=q=>/reduced-motion/.test(q)?{matches:!/reduce\\)/.test(q),addEventListener(){},addListener(){}}:mm(q);
   for(const sheet of document.styleSheets)for(let i=sheet.cssRules.length-1;i>=0;i--)if(/reduced-motion: ?reduce/.test(sheet.cssRules[i].media?.mediaText||""))sheet.deleteRule(i);
   window.transitions=0;const go=document.startViewTransition;if(go)document.startViewTransition=function(f){window.transitions++;return go.call(document,f);};
   window.events=[];addEventListener("keydown",e=>events.push([JSON.stringify(e.key),e.code,e.shiftKey?"shift":"",e.altKey?"option":"",e.metaKey?"cmd":""].filter(Boolean).join(" ")),true)`);
  await click('[data-os-choice="mac"]');await wait("#key-capture");await sleep(500);
  await press("⌘+C");await wait(".feedback.success");await shot("practice");
  await press("Return");await wait('[data-hint="practice"]');
  for(const view of ["home","tree","scenarios","library","guide","home"]){
   await click('.nav-btn[data-view="'+view+'"]');await wait('.nav-btn.active[data-view="'+view+'"]');await sleep(700);
   assert.ok(await js("return document.querySelector('main h1')?.getBoundingClientRect().height>0"),view);
   const wide=await js("return [document.documentElement.scrollWidth,document.documentElement.clientWidth]");assert.ok(wide[0]<=wide[1]+1,view+" "+wide);
   await shot(view);
  }
  for(const view of ["keyboard","skills","edit","game"]){await js("location.hash=arguments[0]",view);await sleep(700);assert.ok(await js("return document.querySelector('main h1')?.getBoundingClientRect().height>0"),view);await shot(view);}
  // Every key the app expects from a Mac, through the app's own key check.
  await js("location.hash='check'");await wait("#check-stage");
  const wanted=[...new Set(SHORTCUTS.filter(x=>practiceMode(x,false,"mac")==="physical").map(x=>comboFor(x,"mac")))],missed=[];
  for(const combo of wanted){
   await js("const b=document.querySelector('[data-check-at=\"'+CSS.escape(arguments[0])+'\"]')||[...document.querySelectorAll('[data-check-at]')].find(x=>x.dataset.checkAt===arguments[0]);b.click()",combo);
   await js("window.events.length=0");await press(combo);
   if(!await js("return JSON.parse(localStorage.getItem('shortcut-cat-keycheck')||'{}').mac?.[arguments[0]]==='ok'",combo))missed.push(combo+" ("+await js("return window.events.join(' / ')")+")");
  }
  await shot("check");
  console.log("keys received:",wanted.length-missed.length+"/"+wanted.length,missed.join(" | "));
  assert.deepEqual(await js("return window.failures"),[]);
  assert.equal(await js("return window.transitions"),0,"Safari must not start a view transition");
  // Safari never hands these to the page, and the app asks for them on screen instead. WebDriver's Shift+Space arrives as a dead key.
  const known=["⌘+O","⌘+L","⌘+R","⌘+1","⌘+2","⌘+5","⌘+9","Shift+Space"];
  assert.deepEqual(missed.filter(x=>!known.includes(x.split(" (")[0])),[]);
  await js("location.hash='library'");await click('[data-go-practice="reload"]');await wait(".virtual-board");
  await js("location.hash='library'");await click('[data-go-practice="copy"]');await wait("#key-capture");
  console.log("Safari smoke PASS");
 }finally{
  if(base)await send("DELETE",base).catch(()=>{});
  driver.kill();server.close();server.closeAllConnections();
 }
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>process.exit());
