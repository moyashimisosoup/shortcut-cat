/* APP-032 isolated consumer adapter; not included in production Pages. */
(function(root){
"use strict";
function attach(project,api=root.Puppet){
 const doc=root.document, main=doc.getElementById("app-content");
 if(!main||!api)throw Error("runtime or app unavailable");
 // Compile once for fail-fast: do not hide fallback when the asset is invalid.
 api.create(project).destroy();
 const mounts=new Map(), media=root.matchMedia("(prefers-reduced-motion: reduce)");
 let stopped=false, created=0,destroyed=0;
 const poses=["idle","blink","happy","confused","walk","jump"];
 function drop(el){
  const m=mounts.get(el);if(!m)return;
  mounts.delete(el);m.player.destroy();destroyed++;
  el.style.cssText=m.style;
  el.removeAttribute("data-pixel-pilot");
 }
 function sync(){
  if(stopped)return;
  for(const el of mounts.keys())if(!main.contains(el))drop(el);
  for(const el of main.querySelectorAll(".c08-sprite")){
   if(mounts.has(el))continue;
   const pose=poses.find(p=>el.classList.contains("c08-"+p))||"idle";
   const style=el.style.cssText;let player;
   try{
    player=api.create(project);
    const scale=Math.max(1,Math.min(32,Math.floor(el.offsetWidth/project.width)));
    player.mount(el,{scale});
    const canvas=el.querySelector("canvas");
    canvas.setAttribute("aria-hidden","true");
    // Keep original element footprint and accessible name.
    if(root.getComputedStyle(el).position==="static")el.style.position="relative";
    Object.assign(canvas.style,{position:"absolute",inset:"0",margin:"auto",width:"100%",height:"100%"});
    if(media.matches)player.stop();else player.play(pose,{loop:pose==="idle",restart:true});
    el.style.backgroundImage="none";el.style.animation="none";
    el.dataset.pixelPilot=pose;
    mounts.set(el,{player,style});created++;
   }catch(e){player?.destroy();el.style.cssText=style;el.removeAttribute("data-pixel-pilot");}
  }
 }
 function motion(){
  if(media.matches){for(const {player} of mounts.values())player.stop();}
  else{
   // Explicitly restore only idle motion, never replay a completed reaction.
   for(const [el,{player}] of mounts)if(el.dataset.pixelPilot==="idle")player.play("idle",{loop:true,restart:true});
  }
 }
 const observer=new MutationObserver(sync);observer.observe(main,{childList:true,subtree:true});
 media.addEventListener("change",motion);
 function dispose(){if(stopped)return;stopped=true;observer.disconnect();media.removeEventListener("change",motion);root.removeEventListener("pagehide",onPageHide);for(const el of [...mounts.keys()])drop(el);}
 function onPageHide(event){if(!event.persisted)dispose();}
 root.addEventListener("pagehide",onPageHide);
 sync();
 return {dispose,stats:()=>({active:mounts.size,created,destroyed}),snapshot:()=>[...mounts.values()].map(m=>m.player.snapshot())};
}
root.ShortcutCatPixelPilot=Object.freeze({attach});
})(globalThis);
