"use strict";
// SMOKE_BROWSER: chromium (default), firefox or webkit. SMOKE_CHANNEL: an installed Chrome or Edge.
const engine=process.env.SMOKE_BROWSER||"chromium",launcher=require("playwright")[engine];
const assert=require("node:assert/strict");
const {SHORTCUTS,CATEGORIES,SCENARIOS,comboFor,practiceMode}=require("../src/shortcuts.js");
const http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");
const types={".html":"text/html",".js":"text/javascript",".css":"text/css",".png":"image/png",".gif":"image/gif",".webmanifest":"application/manifest+json"};
const serve=(req,res)=>{
 const target=path.resolve(root,"."+new URL(req.url,"http://localhost").pathname);
 if(target!==root&&!target.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 const file=target===root?path.join(root,"index.html"):target;
 try{const data=fs.readFileSync(file);res.writeHead(200,{"Content-Type":types[path.extname(file)]||"application/octet-stream"});res.end(data);}catch{res.writeHead(404).end();}
};
const server=http.createServer(serve);
// Screens change in the next frame, so a count is awaited, not read once.
const count=async(locator,n)=>{for(let i=0;i<50&&await locator.count()!==n;i++)await new Promise(r=>setTimeout(r,40));assert.equal(await locator.count(),n);};
// Keys only count once the new screen is up and its input area has the focus.
const ready=(page,id="key-capture")=>page.locator("#"+id+":focus").waitFor();
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const url="http://127.0.0.1:"+server.address().port+"/";
 let browser;
 try{
  browser=await launcher.launch({headless:true,channel:process.env.SMOKE_CHANNEL||undefined});
  // Visitors who share nothing but the browser, so they can go at the same time.
  const errors=[];
  const desktop=async()=>{
  const page=await browser.newPage({viewport:{width:1120,height:800}});
  page.setDefaultTimeout(10000);page.on("pageerror",e=>errors.push(e.message));
  await page.goto(url+"#practice");
  await page.locator('[data-os-choice="win"]').click();
  await page.locator("#key-capture").waitFor();
  assert.equal(await page.evaluate(()=>document.fullscreenElement),null);
  // The happy pose lasts 850 ms, so start watching before the key press.
  await Promise.all([page.locator(".c08-happy").waitFor(),page.keyboard.press("Control+c")]);
  await page.locator(".feedback.success").waitFor();
  // The cat element is replaced when the pose ends. Measure the settled one, never a detached one.
  await page.locator(".practice-cat.c08-idle").waitFor();
  const cat=await page.locator(".practice-cat").evaluate(el=>({w:el.offsetWidth,h:el.offsetHeight,background:getComputedStyle(el).backgroundImage}));
  assert.equal(cat.w,cat.h);assert.match(cat.background,/cat-c08-atlas.png/);
  await page.keyboard.press("Enter");
  await page.locator('[data-hint="practice"]').waitFor();
  await count(page.locator('[data-next="practice"]'),0);
  const slot=page.locator("#key-slots .keycap.down");
  await page.keyboard.down("Control");await count(slot,1);assert.equal(await slot.innerText(),"Ctrl");
  await page.keyboard.up("Control");await count(slot,0);
  await page.keyboard.down("Control");await page.keyboard.press("j");await page.keyboard.up("Control");
  await count(page.locator("#key-slots .miss"),2);
  const hint=page.locator('[data-hint="practice"]'),box=await hint.boundingBox();
  const lift=()=>hint.evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).m42);
  await page.mouse.move(box.x+20,box.y+20);await page.mouse.down();
  // Wait for the end of each movement instead of a fixed time: a busy machine draws late.
  const settle=async(done,what)=>{for(const end=Date.now()+5000;!done(await lift());await page.waitForTimeout(30))assert.ok(Date.now()<end,what);};
  await settle(y=>y>=3.9,"a pressed button sinks by its edge");
  await page.mouse.move(2,2);await page.mouse.up();
  await settle(y=>y===0,"and springs back");
  await page.evaluate(()=>{window.moves=[];const go=document.startViewTransition;if(go)document.startViewTransition=function(fn){window.moves.push(document.documentElement.dataset.travel);return go.call(document,fn);};});
  await page.locator('.nav-btn[data-view="library"]').click();await page.locator(".list-table").waitFor();
  await page.locator('.nav-btn[data-view="home"]').click();await page.locator(".review-panel").waitFor();
  const slides=await page.evaluate(()=>Boolean(document.startViewTransition)&&!navigator.vendor.startsWith("Apple")); // WebKit must never start one: Safari crashes
  assert.deepEqual(await page.evaluate(()=>window.moves),slides?["forward","back"]:[]);
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.locator('.nav-btn[data-view="practice"]').click();await page.locator("#key-capture").waitFor();
  assert.equal(await page.evaluate(()=>window.moves.length),slides?2:0,"no slide with reduced motion");
  assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector(".btn")).transitionProperty),"none");
  await page.emulateMedia({reducedMotion:"no-preference"});
  const store=await page.evaluate(()=>JSON.parse(localStorage.getItem("shortcut-cat-v2")).win);
  assert.equal(store.items.copy.correct,1);
  await page.goto(url+"#library");
  await page.locator('[data-go-practice="new-tab"]').click();
  await page.locator('[data-vkey="Ctrl"]').click();
  await page.locator('[data-vkey="T"]').click();
  await page.locator('[data-vsubmit="true"]').click();
  await page.locator(".feedback.success").waitFor();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("shortcut-cat-v2")).win.items["new-tab"].virtual),1);
  await page.locator("#os-switch").selectOption("mac");
  await page.goto(url+"#home");
  await page.locator("h2",{hasText:"Mac の習得状況"}).waitFor();
  await page.goto(url+"#library");
  await page.locator('[data-go-practice="copy"]').click();await ready(page);
  await page.keyboard.press("Meta+c");
  await page.locator(".feedback.success").waitFor();
  const both=await page.evaluate(()=>JSON.parse(localStorage.getItem("shortcut-cat-v2")));
  assert.equal(both.win.items.copy.correct,1);
  assert.equal(both.mac.items.copy.correct,1);
  assert.equal(both.mac.items["new-tab"],undefined);
  assert.equal(errors.length,0,errors.join("\n"));
  await page.goto(url+"#home");
  await page.locator(".review-panel [data-daily]").click();
  for(let i=1;i<=5;i++){
    await page.locator(".daily-position",{hasText:i+" / 5"}).waitFor();
    await page.locator('[data-mark="practice"]').click();
    await page.keyboard.press("Enter");
  }
  await count(page.locator(".result-list li"),5);
  await page.keyboard.press("Enter");
  await page.locator(".review-panel").waitFor();
  await page.goto(url+"#tree");
  await page.locator(".skill-evidence").waitFor();
  await count(page.locator(".map-node"),SHORTCUTS.length+CATEGORIES.length+SCENARIOS.length);
  const onNode=id=>page.locator('.map-node[data-node="'+id+'"]');
  const inside=await onNode("copy").evaluate(el=>{const a=el.getBoundingClientRect(),b=el.closest(".map-view").getBoundingClientRect();return a.left>=b.left&&a.right<=b.right&&a.top>=b.top&&a.bottom<=b.bottom;});
  assert.ok(inside,"selected skill starts inside the visible map");
  await onNode("copy").focus();await page.keyboard.press("ArrowRight");
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.node),"undo");
  await onNode("paste").click();
  assert.match(await page.locator(".skill-detail h2").innerText(),/貼り付け/);
  await page.locator('.skill-view-switch [data-view="keyboard"]').click();
  await page.locator('[data-key="C"]').focus();await page.keyboard.press("ArrowRight");
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.key),"V");
  await page.keyboard.press("t");
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.key),"T");
  await count(page.locator("#key-panel .kb-skill"),SHORTCUTS.filter(x=>x.mac.split("+").includes("T")).length);
  await page.locator('[data-key-layout="us"]').click();
  assert.ok(await page.evaluate(()=>[...document.querySelectorAll(".kb-cap")].every(cap=>{const a=cap.getBoundingClientRect(),r=document.createRange();return [...cap.querySelectorAll("b,small")].every(el=>{r.selectNodeContents(el);const b=r.getBoundingClientRect();return b.left>=a.left&&b.right<=a.right&&b.top>=a.top&&b.bottom<=a.bottom;});})),"key labels fit");
  await page.locator('.skill-view-switch [data-view="skills"]').click();
  await count(page.locator(".skill-list-row"),SHORTCUTS.length);
  await page.locator("#skill-category").selectOption("browser");
  await count(page.locator(".skill-list-row"),SHORTCUTS.filter(x=>x.category==="browser").length);
  await page.locator("[data-skill-reset]").click();
  await page.locator("#skill-query").fill("⌘+C");
  await count(page.locator(".skill-list-row"),1);
  await page.locator('[data-skill-detail="copy"]').click();
  await page.locator(".skill-detail h2",{hasText:"コピー"}).waitFor();
  await page.locator('.skill-view-switch [data-view="skills"]').click();
  await page.locator("[data-skill-reset]").click();
  await page.locator('[data-favorite="copy"]').click();
  await page.locator("#skill-filter").selectOption("favorite");
  await count(page.locator(".skill-list-row"),1);
  await page.locator('[data-focused="start"]').click();
  await page.locator(".daily-position",{hasText:"集中練習 1 / 1"}).waitFor();
  await page.locator('[data-mark="practice"]').click();
  await page.keyboard.press("Enter");
  await page.locator(".result").waitFor();
  await page.keyboard.press("Enter");
  await page.locator(".focused-controls").waitFor();
  await count(page.locator(".skill-list-row"),1);
  await page.goto(url+"#scenarios");
  await page.locator('[data-scenario="duplicate-note"]').click();await ready(page);
  await page.keyboard.press("Meta+a");await page.locator(".scenario-selected").waitFor();
  await page.keyboard.press("Enter");await page.keyboard.press("Meta+c");await page.locator(".scenario-buffer").waitFor();
  await page.keyboard.press("Enter");await page.keyboard.press("Meta+v");
  await page.locator(".scenario-note").getByText("複製できました。元のメモも残っています。").waitFor();
  await page.keyboard.press("Enter");await page.locator(".result h1",{hasText:"ができました"}).waitFor();
  await page.keyboard.press("Enter");await page.locator(".scenario-grid").waitFor();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("shortcut-cat-v2")).mac.scenarioRuns["duplicate-note"].physical),1);
  await page.goto(url+"#edit");await page.locator('[data-edit="move-first"]').click();await ready(page,"edit-stage");
  for(const k of ["Meta+Shift+ArrowRight","Meta+x","Meta+ArrowDown","Meta+v"])await page.keyboard.press(k);
  await page.locator("#edit-status.success").waitFor();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("shortcut-cat-v2")).mac.editRuns["move-first"].best),4);
  await page.keyboard.press("Enter");await page.locator("h1",{hasText:"題名をいちばん上へ移す"}).waitFor();
  // The browser's own back button leaves the opened challenge, then the screen.
  await page.goto(url+"#library");await page.locator(".list-table").waitFor();
  await page.locator('.nav-btn[data-view="scenarios"]').click();await page.locator(".scenario-grid").waitFor();
  await page.goBack();await page.locator(".list-table").waitFor();
  // The key check: a key that arrives is ticked off, one that does not is answered on screen from then on.
  await page.goto(url+"#check");await ready(page,"check-stage");
  await page.keyboard.press("Meta+c");await page.locator(".check-chip.ok").waitFor();
  await page.locator('[data-check="no"]').click();await page.locator(".check-chip.no").waitFor();await ready(page,"check-stage");
  await page.reload();await count(page.locator(".check-chip.ok"),1);
  await page.goto(url+"#library");await page.locator('[data-go-practice="paste"]').click();await page.locator(".virtual-board").waitFor();
  };
  const phone=async()=>{
  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:engine!=="firefox",hasTouch:true});
  mobile.setDefaultTimeout(10000);mobile.on("pageerror",e=>errors.push(e.message));
  await mobile.goto(url+"#library");
  await mobile.locator('[data-os-choice="mac"]').click();
  await mobile.locator('[data-go-practice="new-tab"]').click();
  await mobile.locator('[data-vkey="⌘"]').click();
  await mobile.locator('[data-vkey="T"]').click();
  const key=await mobile.locator('[data-vkey="T"]').evaluate(el=>[el.offsetWidth,el.offsetHeight]);assert.ok(Math.min(...key)>=44,key.join()); // layout size: the press animation shrinks the drawn one
  const size=await mobile.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert.ok(size.scroll<=size.w+1,JSON.stringify(size));
  await mobile.locator('[data-vsubmit="true"]').click();
  await mobile.locator(".feedback.success").waitFor();
  await mobile.goto(url+"#tree");
  await mobile.locator(".skill-evidence").waitFor();
  const treeWidth=await mobile.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));
  assert.ok(treeWidth.s<=treeWidth.w+1,JSON.stringify(treeWidth));
  await mobile.locator('.skill-view-switch [data-view="skills"]').click();
  await count(mobile.locator(".skill-list-row"),SHORTCUTS.length);
  const listWidth=await mobile.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));
  assert.ok(listWidth.s<=listWidth.w+1,JSON.stringify(listWidth));
  await mobile.locator("#skill-filter").selectOption("new");
  await count(mobile.locator(".skill-list-row"),SHORTCUTS.length-1);
  await mobile.locator('[data-skill-id="copy"] [data-go-practice]').click();
  await mobile.locator(".training-panel").waitFor();
  await mobile.goto(url+"#keyboard");
  await mobile.locator('[data-key="A"]').click();
  const board=await mobile.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth,key:document.querySelector('[data-key="A"]').getBoundingClientRect().width}));
  assert.ok(board.s<=board.w+1&&board.key>=44,JSON.stringify(board));
  await mobile.goto(url+"#edit");await mobile.locator('[data-edit="clear-line"]').click();await ready(mobile,"edit-stage");
  if(!await mobile.locator(".edit-palette[open]").count())await mobile.locator(".edit-palette summary").click();
  await mobile.locator('[data-edit-op="select-line-end"]').click();await mobile.locator('[data-edit-op="backspace"]').click();
  await mobile.locator("#edit-status.success").waitFor();
  const play=await mobile.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth]);
  assert.ok(play[0]<=play[1]+1,play.join("/"));
  if(engine!=="firefox")for(const view of ["home","tree","skills","practice","scenarios","library","guide","check"]){
   await mobile.goto(url+"#"+view);await mobile.locator("main h1").first().waitFor();
   const small=await mobile.evaluate(()=>[...document.querySelectorAll("button,summary,select,input")].filter(el=>el.checkVisibility()&&!el.closest(".map-view")).map(el=>({r:el.getBoundingClientRect(),t:(el.textContent||el.id).trim().slice(0,20),f:parseFloat(getComputedStyle(el).fontSize),n:el.tagName})).filter(x=>x.r.height<43.5||(["INPUT","SELECT"].includes(x.n)&&x.f<16)).map(x=>x.n+" "+x.t+" "+Math.round(x.r.height)+"px "+x.f));
   assert.deepEqual([...new Set(small)],[],view);
   const wide=await mobile.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth]);assert.ok(wide[0]<=wide[1]+1,view+" "+wide);
  }
  };
  const offline=async()=>{
  // A server of its own, so that "offline" can mean that nobody answers any more.
  const own=http.createServer(serve);await new Promise(r=>own.listen(0,"127.0.0.1",r));
  const url="http://127.0.0.1:"+own.address().port+"/";
  const offlineContext=await browser.newContext();
  const offlinePage=await offlineContext.newPage();
  offlinePage.setDefaultTimeout(10000);offlinePage.on("pageerror",e=>errors.push(e.message));
  await offlinePage.goto(url+"#guide");
  await offlinePage.locator('[data-os-choice="win"]').click();
  await offlinePage.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await offlinePage.locator(".offline-panel").getByText("このページはオフライン用キャッシュの制御下にあります。").waitFor();
  await offlinePage.locator('.nav-btn[data-view="tree"]').click();
  await offlinePage.locator('.skill-view-switch [data-view="skills"]').click();
  await offlinePage.locator('[data-favorite="copy"]').click();
  own.close();own.closeAllConnections();
  await offlinePage.reload();
  await count(offlinePage.locator(".skill-list-row"),SHORTCUTS.length);
  await offlinePage.locator("#skill-filter").selectOption("favorite");
  await count(offlinePage.locator(".skill-list-row"),1);
  await offlinePage.locator('[data-focused="start"]').click();await ready(offlinePage);
  await offlinePage.keyboard.press("Control+c");
  await offlinePage.locator(".feedback.success").waitFor();
  await offlinePage.keyboard.press("Enter");
  await offlinePage.locator(".result").waitFor();
  await offlinePage.keyboard.press("Enter");
  await offlinePage.locator(".focused-controls").waitFor();
  const offlineProgress=await offlinePage.evaluate(()=>JSON.parse(localStorage.getItem("shortcut-cat-v2")).win);
  assert.equal(offlineProgress.items.copy.correct,1);
  assert.deepEqual(offlineProgress.favorites,["copy"]);
  await offlineContext.close();
  };
  // Every key the app expects, pressed for real and judged by the app's own key check.
  const keys=async()=>{
   const names={Ctrl:"Control","⌘":"Meta",Option:"Alt",Return:"Enter",Plus:"+"};
   for(const os of ["win","mac"]){
    const context=await browser.newContext({viewport:{width:1120,height:800}});
    await context.addInitScript(os=>localStorage.setItem("shortcut-cat-os",os),os);
    const page=await context.newPage();page.setDefaultTimeout(10000);page.on("pageerror",e=>errors.push(e.message));
    await page.goto(url+"#check");await ready(page,"check-stage");
    const wanted=[...new Set(SHORTCUTS.filter(x=>practiceMode(x,false,os)==="physical").map(x=>comboFor(x,os)))],missed=[];
    for(const combo of wanted){
     await page.evaluate(combo=>[...document.querySelectorAll("[data-check-at]")].find(x=>x.dataset.checkAt===combo).click(),combo);
     await page.keyboard.press(combo.split("+").map(k=>os==="mac"&&k==="Delete"?"Backspace":names[k]||(/^[A-Z]$/.test(k)?k.toLowerCase():k)).join("+"));
     if(await page.evaluate(([os,combo])=>JSON.parse(localStorage.getItem("shortcut-cat-keycheck")||"{}")[os]?.[combo],[os,combo])!=="ok")missed.push(combo+": "+await page.locator(".check-note").innerText());
    }
    assert.deepEqual(missed,[],os);await context.close();
   }
  };
  // SMOKE_PART=desktop,phone,offline,keys runs only the named ones.
  const parts={desktop,phone,offline,keys},chosen=(process.env.SMOKE_PART||"desktop,phone,offline,keys").split(",");
  const failed=(await Promise.allSettled(chosen.map(name=>parts[name]()))).flatMap((x,i)=>x.status==="rejected"?[[chosen[i],x.reason]]:[]);
  for(const [name,reason] of failed)console.error("FAIL "+name,reason);
  assert.equal(failed.length,0,"failed: "+failed.map(x=>x[0]).join(", "));
  assert.equal(errors.length,0,errors.join("\n"));
  console.log("Offline C08 shell + favorite + focused practice + history PASS");
  console.log(engine+" browser smoke: onboarding, normal Ctrl+C, Enter, single-shot C08, virtual input, 390px touch layout PASS");
 }finally{// Edge can take 15 s to shut down. Playwright ends the browser it started when this process exits.
  if(browser)await Promise.race([browser.close(),new Promise(r=>setTimeout(r,3000))]);
  server.close();server.closeAllConnections();
 }
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>process.exit());
