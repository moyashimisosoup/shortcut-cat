"use strict";
// Integer-scale the approved original; no redrawing or cross-repo asset.
const build=require("./build-c08-assets.cjs");
function iconPixels(base,size){
 const scale=size===192?5:13,offset=Math.floor((size-24*scale)/2),stride=size/4+1,raw=new Uint8Array(size*stride);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const sx=Math.floor((x-offset)/scale),sy=Math.floor((y-offset)/scale);
  const v=sx>=0&&sx<24&&sy>=0&&sy<24?base[sy*24+sx]:0;
  raw[y*stride+1+(x>>2)]|=v<<(6-2*(x%4));
 }
 const be=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];
 function crc(a){let c=0xffffffff;for(const v of a){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
 function chunk(t,b){const tag=[...t].map(x=>x.charCodeAt(0)),body=[...tag,...b];return [...be(b.length),...body,...be(crc(body))];}
 const z=[0x78,1];for(let n=0;n<raw.length;){const len=Math.min(65535,raw.length-n);z.push(n+len===raw.length?1:0,len&255,len>>8,(~len)&255,((~len)>>8)&255);for(let i=n;i<n+len;i++)z.push(raw[i]);n+=len;}
 let a=1,b=0;for(const v of raw){a=(a+v)%65521;b=(b+a)%65521;}z.push(...be((b<<16)|a));
 return [137,80,78,71,13,10,26,10,...chunk("IHDR",[...be(size),...be(size),2,3,0,0,0]),...chunk("PLTE",[247,247,244,20,20,20,255,255,255,0,0,0]),...chunk("IDAT",z),...chunk("IEND",[])];
}
function icons(){const original=build().frame("idle",0);return [192,512].map(size=>({path:"icons/icon-"+size+".png",bytes:iconPixels(original,size)}));}
module.exports=icons;
if(require.main===module){const fs=require("node:fs"),path=require("node:path");for(const icon of icons())fs.writeFileSync(path.join(__dirname,"..",icon.path),Buffer.from(icon.bytes));}
