"use strict";
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");
const types={".html":"text/html",".js":"text/javascript",".css":"text/css",".png":"image/png",".gif":"image/gif",".webmanifest":"application/manifest+json"};
const server=http.createServer((req,res)=>{
 const target=path.resolve(root,"."+new URL(req.url,"http://localhost").pathname);
 if(target!==root&&!target.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 const file=target===root?path.join(root,"index.html"):target;
 try{const data=fs.readFileSync(file);res.writeHead(200,{"Content-Type":types[path.extname(file)]||"application/octet-stream"});res.end(data);}catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const url="http://127.0.0.1:"+server.address().port+"/";
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:1120,height:800}});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(url+"#practice");
  await page.locator('[data-os-choice="win"]').click();
  await page.locator("#key-capture").waitFor();
  assert.equal(await page.evaluate(()=>document.fullscreenElement),null);
  await page.keyboard.press("Control+c");
  await page.locator(".feedback.success").waitFor();
  await page.locator(".c08-happy").waitFor();
  const cat=await page.locator(".practice-cat").evaluate(el=>({w:el.offsetWidth,h:el.offsetHeight,background:getComputedStyle(el).backgroundImage}));
  assert.equal(cat.w,cat.h);assert.match(cat.background,/cat-c08-atlas.png/);
  await page.locator(".practice-cat.c08-idle").waitFor();
  await page.keyboard.press("Enter");
  await page.locator('[data-hint="practice"]').waitFor();
  assert.equal(await page.locator('[data-next="practice"]').count(),0);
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
  await page.locator('[data-go-practice="copy"]').click();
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
    assert.match(await page.locator(".daily-position").innerText(),new RegExp(i+" / 5"));
    await page.locator('[data-mark="practice"]').click();
    await page.keyboard.press("Enter");
  }
  await page.locator(".review-panel").waitFor();
  await page.goto(url+"#tree");
  await page.locator(".skill-evidence").waitFor();
  assert.equal(await page.locator(".skill-tree-node").count(),6);
  await page.locator('[data-node="paste"]').click();
  assert.match(await page.locator(".skill-detail h2").innerText(),/貼り付け/);
  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await mobile.goto(url+"#library");
  await mobile.locator('[data-os-choice="mac"]').click();
  await mobile.locator('[data-go-practice="new-tab"]').click();
  await mobile.locator('[data-vkey="⌘"]').click();
  await mobile.locator('[data-vkey="T"]').click();
  const key=await mobile.locator('[data-vkey="T"]').boundingBox();assert.ok(key.width>=44&&key.height>=44);
  const size=await mobile.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert.ok(size.scroll<=size.w+1,JSON.stringify(size));
  await mobile.locator('[data-vsubmit="true"]').click();
  await mobile.locator(".feedback.success").waitFor();
  await mobile.goto(url+"#tree");
  await mobile.locator(".skill-evidence").waitFor();
  const treeWidth=await mobile.evaluate(()=>({w:document.documentElement.clientWidth,s:document.documentElement.scrollWidth}));
  assert.ok(treeWidth.s<=treeWidth.w+1,JSON.stringify(treeWidth));
  console.log("Chromium browser smoke: onboarding, normal Ctrl+C, Enter, single-shot C08, virtual input, 390px touch layout PASS");
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
