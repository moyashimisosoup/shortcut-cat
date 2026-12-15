"use strict";
const {chromium}=require("playwright");
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),cp=require("node:child_process");
const root=path.resolve(__dirname,"../.."),up=path.resolve(process.argv[2]||"");
assert.equal(cp.execFileSync("git",["-C",up,"rev-parse","HEAD"],{encoding:"utf8"}).trim(),"8d8ebdd7b8945aaf5567dfac187d7b2f653a604a");
const E=require(path.join(up,"src/core.js")),R=require(path.join(up,"src/runtime.js"));
const project=JSON.parse(fs.readFileSync(path.join(root,".pixel-c08-candidate/asset.puppet.json"),"utf8"));
const old=require(path.join(root,"tools/build-c08-assets.cjs"))();
const c=E.compile(project),p=R.create(project);let frames=0;
for(const name of old.poses){let t=0;p.play(name,{loop:false,restart:true});for(let i=0;i<6;i++){p.seek(t);assert.deepEqual(p.snapshot().pixels,old.frame(name,i));t+=c.clips[name].frames[i].ms;frames++;}}p.destroy();assert.equal(frames,36);
for(const a of old.assets)assert.deepEqual(fs.readFileSync(path.join(root,a.path)),Buffer.from(a.bytes));
const types={".html":"text/html",".js":"text/javascript",".css":"text/css",".png":"image/png",".gif":"image/gif",".webmanifest":"application/manifest+json"};
const server=http.createServer((req,res)=>{
 const rel=new URL(req.url,"http://localhost").pathname;
 const f=path.resolve(root,rel==="/"? "index.html":"."+rel);
 if(!f.startsWith(root+path.sep)||!["index.html","styles.css","app.webmanifest","sw.js"].includes(path.relative(root,f))&&!/^(src|assets|icons)\//.test(path.relative(root,f))){res.writeHead(404).end();return;}
 try{res.writeHead(200,{"Content-Type":types[path.extname(f)]||"application/octet-stream"});res.end(fs.readFileSync(f));}catch{res.end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const url="http://127.0.0.1:"+server.address().port+"/";let browser;
 try{
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:1120,height:800}}),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  async function install(page){
   await page.addScriptTag({path:path.join(up,"src/core.js")});await page.addScriptTag({path:path.join(up,"src/runtime.js")});
   await page.addScriptTag({path:path.join(__dirname,"adapter.js")});
   await page.evaluate(project=>{window.pilot=ShortcutCatPixelPilot.attach(project);},project);
  }
  await page.goto(url+"#practice");await page.locator('[data-os-choice="win"]').click();await install(page);
  const pose=async name=>{await page.locator('[data-pixel-pilot="'+name+'"]').waitFor();assert.equal(await page.locator(".c08-sprite canvas").count(),1);};
  await pose("idle");
  assert.equal(await page.locator(".c08-sprite").getAttribute("role"),"img");
  await page.keyboard.press("Control+x");await pose("confused");
  await page.keyboard.press("Control+x");await pose("confused");
  await page.keyboard.press("Control+c");await pose("happy");
  await pose("idle");
  await page.keyboard.press("Enter");await pose("walk");
  await page.locator('.nav-btn[data-view="library"]').click();
  await page.locator('[data-go-practice="new-tab"]').click();await pose("idle");
  await page.locator('[data-vkey="Ctrl"]').click();await page.locator('[data-vkey="T"]').click();await page.locator('[data-vsubmit="true"]').click();await pose("happy");
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("shortcut-cat-v2")).win);
  assert.equal(saved.items.copy.correct,1);assert.equal(saved.items["new-tab"].virtual,1);
  await page.locator('.nav-btn[data-view="tree"]').click();
  await page.locator('.skill-view-switch [data-view="skills"]').click();
  await page.locator('[data-favorite="copy"]').click();
  await page.locator("#skill-filter").selectOption("favorite");
  await page.locator('[data-focused="start"]').click();await pose("idle");
  await page.keyboard.press("Control+c");await pose("happy");
  await page.keyboard.press("Enter");
  await page.locator(".focused-controls").waitFor();
  assert.equal(await page.locator(".c08-sprite canvas").count(),0);
  await page.locator('.nav-btn[data-view="game"]').click();await pose("idle");
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.waitForFunction(()=>pilot.snapshot().every(p=>p.state==="stopped"));
  const stats=await page.evaluate(()=>pilot.stats());assert.equal(stats.created-stats.destroyed,stats.active);assert.equal(stats.active,1);
  await page.evaluate(()=>pilot.dispose());assert.equal(await page.locator(".c08-sprite canvas").count(),0);
  assert.equal(await page.evaluate(()=>pilot.stats().active),0);
  assert.equal(await page.locator(".c08-sprite img").evaluate(el=>getComputedStyle(el).opacity),"1");
  await page.emulateMedia({reducedMotion:"no-preference"});
  assert.match(await page.locator(".c08-sprite").evaluate(el=>getComputedStyle(el).backgroundImage),/cat-c08-atlas.png/);
  assert.equal(await page.evaluate(p=>{try{ShortcutCatPixelPilot.attach({...p,width:0});return false;}catch{return true;}},project),true);
  assert.equal(await page.locator(".c08-sprite canvas").count(),0);
  assert.deepEqual(errors,[]);
  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await mobile.goto(url+"#practice");await mobile.locator('[data-os-choice="mac"]').click();await install(mobile);
  await mobile.locator('[data-pixel-pilot="idle"]').waitFor();
  const size=await mobile.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert.ok(size.scroll<=size.w+1,JSON.stringify(size));
  console.log("APP-032 Pixel Puppet isolated browser pilot: 36/36 frames, repeated answers, Enter, virtual, game, cleanup, live reduced motion, fallback, 390px PASS");
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
