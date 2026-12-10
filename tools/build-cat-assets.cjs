"use strict";
// Original 48x48 indexed pixel assets. Rebuild: node tools/build-cat-assets.cjs
const generate = function(){
const W=48,H=48,palette=[[0,0,0],[37,38,36],[106,108,104],[187,190,183],[250,250,247],[0,0,0],[0,0,0],[0,0,0]];
const specs=[["idle",12,14],["blink",6,12],["tail",12,10],["walk",12,9],["run",12,6],["jump",12,7],["happy",8,10],["confused",8,15],["groom",12,12],["sleep",12,20]];
function draw(action="idle",frame=0,count=12){
 const p=new Uint8Array(W*H), wave=Math.sin(2*Math.PI*frame/count), cycle=2*Math.PI*frame/count;
 const moving=action==="walk"||action==="run", jump=action==="jump"||action==="happy", sleeping=action==="sleep";
 const lift=jump?Math.round(-Math.sin(Math.PI*frame/(count-1))*(action==="jump"?8:5)):moving?Math.round(-Math.abs(Math.sin(cycle))):0;
 const bodyY=lift+(sleeping?4:0), headY=bodyY+(action==="confused"?Math.round(wave):0);
 function dot(x,y,c){if(x>=0&&x<W&&y>=0&&y<H)p[y*W+x]=c;}
 function rect(x,y,w,h,c){for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)dot(xx,yy,c);}
 function poly(points,c,dy=0){for(let y=0;y<H;y++)for(let x=0;x<W;x++){let inP=false;for(let i=0,j=points.length-1;i<points.length;j=i++){let a=points[i],b=points[j];let ay=a[1]+dy,by=b[1]+dy;if(((ay>y+.5)!==(by>y+.5))&&(x+.5<(b[0]-a[0])*(y+.5-ay)/(by-ay)+a[0]))inP=!inP;}if(inP)dot(x,y,c);}}
 function line(x0,y0,x1,y1,c,w=1){let dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1,e=dx+dy;while(true){rect(x0,y0,w,w,c);if(x0===x1&&y0===y1)break;let q=2*e;if(q>=dy){e+=dy;x0+=sx}if(q<=dx){e+=dx;y0+=sy}}}
 // Tail and body, far-side paws behind.
 const tail=Math.round(wave*(action==="tail"?4:2));
 line(14,32+bodyY,7,31+bodyY,1,4);line(7,31+bodyY,4,25+tail+bodyY,1,4);line(4,25+tail+bodyY,5,19+tail+bodyY,1,4);
 line(7,30+bodyY,5,25+tail+bodyY,2,2);rect(5,19+tail+bodyY,2,3,3);
 let stride=moving?Math.round(3*Math.sin(cycle)):0;
 let pawY=sleeping?36+bodyY:37+bodyY;
 function paw(x,y,far=false){rect(x,y,5,5,1);rect(x+1,y+1,3,3,far?2:3);rect(x+1,y+3,3,1,4);}
 if(!sleeping){paw(17-stride,pawY-1,true);paw(30+stride,pawY-1,true);}
 poly([[11,28],[15,25],[26,24],[34,27],[37,32],[34,39],[28,40],[15,40],[11,36]],1,bodyY);
 poly([[13,29],[17,27],[27,26],[33,29],[35,33],[32,37],[17,38],[13,35]],2,bodyY);
 poly([[14,29],[17,27],[25,27],[29,30],[25,33],[14,33]],3,bodyY);
 poly([[23,29],[31,28],[34,32],[32,36],[27,37],[24,34]],4,bodyY);
 if(!sleeping){paw(13+stride,pawY+(moving&&wave>0?-2:0));paw(28-stride,pawY+(moving&&wave<0?-2:0));}
 // Head: two ears, stepped outline, recognizable two-eyed face.
 const oy=headY+(sleeping?1:0);
 poly([[19,12],[19,5],[21,3],[25,7],[28,10],[35,10],[39,5],[42,3],[44,5],[44,15],[47,19],[47,25],[43,29],[36,31],[26,30],[20,27],[17,23],[17,17]],1,oy);
 poly([[21,12],[21,7],[23,7],[27,12]],3,oy);
 poly([[37,12],[41,7],[42,7],[42,13]],3,oy);
 poly([[19,15],[23,12],[28,12],[31,14],[35,12],[41,13],[44,17],[45,23],[41,27],[34,29],[26,28],[21,25],[19,22]],2,oy);
 poly([[22,17],[26,15],[30,16],[33,14],[36,16],[40,15],[43,18],[44,23],[41,26],[34,28],[27,27],[23,24]],4,oy);
 poly([[19,16],[22,14],[25,14],[27,15],[25,18],[21,19]],3,oy);
 const shut=sleeping||(action==="blink"&&frame>=2&&frame<=3)||(action==="idle"&&frame===8)|| (action==="groom"&&frame%6<2);
 if(shut){rect(26,20+oy,4,1,1);rect(37,20+oy,4,1,1);}
 else {rect(27,18+oy,3,5,1);rect(38,18+oy,3,5,1);dot(28,19+oy,4);dot(39,19+oy,4);}
 rect(33,23+oy,3,2,1);dot(34,25+oy,1);dot(32,26+oy,1);dot(36,26+oy,1);rect(33,26+oy,3,1,1);
 rect(21,23+oy,4,1,2);rect(22,25+oy,3,1,2);rect(42,23+oy,3,1,2);dot(43,25+oy,2);
 if(action==="groom"&&frame%6<4){rect(35,32+bodyY,4,5,1);rect(36,33+bodyY,2,3,4);}
 if(action==="happy"&&frame>1&&frame<count-2){dot(12,11+bodyY,2);dot(13,10+bodyY,2);dot(14,11+bodyY,2);dot(13,12+bodyY,2);}
 if(sleeping){rect(9,9,4,1,2);dot(11,10,2);dot(10,11,2);rect(9,12,4,1,2);if(frame>5){rect(5,5,3,1,2);dot(6,6,2);rect(5,7,3,1,2);}}
 return p;
}
function be32(n){return [(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];}
function crc32(arr){let c=0xffffffff;for(const v of arr){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function chunk(type,bytes){const t=[...type].map(s=>s.charCodeAt(0));return [...be32(bytes.length),...t,...bytes,...be32(crc32([...t,...bytes]))];}
function zlib(data){const out=[0x78,0x01];for(let p=0;p<data.length;){const n=Math.min(65535,data.length-p);out.push(p+n===data.length?1:0,n&255,(n>>>8)&255,(~n)&255,((~n)>>>8)&255);for(let i=p;i<p+n;i++)out.push(data[i]);p+=n;}let a=1,b=0;for(const v of data){a=(a+v)%65521;b=(b+a)%65521;}out.push(...be32(((b<<16)|a)>>>0));return out;}
function png(p,w=W,h=H){const rows=[];for(let y=0;y<h;y++){rows.push(0);for(let x=0;x<w;x++)rows.push(p[y*w+x]);}return [137,80,78,71,13,10,26,10,...chunk("IHDR",[...be32(w),...be32(h),8,3,0,0,0]),...chunk("PLTE",palette.flat()),...chunk("tRNS",[0,255,255,255,255,255,255,255]),...chunk("IDAT",zlib(rows)),...chunk("IEND",[])];}
const le=n=>[n&255,(n>>8)&255];
function gif(action,count,delay){
 const out=[...Array.from("GIF89a",c=>c.charCodeAt(0)),...le(W),...le(H),0xf2,0,0,...palette.flat(),0x21,0xff,11,...Array.from("NETSCAPE2.0",c=>c.charCodeAt(0)),3,1,0,0,0];
 for(let f=0;f<count;f++){
  out.push(0x21,0xf9,4,9,...le(delay),0,0,0x2c,0,0,0,0,...le(W),...le(H),0,3);
  // Clear dictionary before code width expands; valid fixed-width 4-bit LZW.
  const pix=draw(action,f,count),codes=[];
  for(let j=0;j<pix.length;j+=5){codes.push(8);for(let k=j;k<Math.min(j+5,pix.length);k++)codes.push(pix[k]);}
  codes.push(9);
  const packed=[];for(let j=0;j<codes.length;j+=2)packed.push(codes[j]|((codes[j+1]||0)<<4));
  for(let j=0;j<packed.length;j+=255){let part=packed.slice(j,j+255);out.push(part.length,...part);}out.push(0);
 }
 out.push(0x3b);return out;
}
function b64(bytes){const abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";let out="";for(let i=0;i<bytes.length;i+=3){const a=bytes[i],b=bytes[i+1],c=bytes[i+2];out+=abc[a>>2]+abc[((a&3)<<4)|((b??0)>>4)]+(b===undefined?"=":abc[((b&15)<<2)|((c??0)>>6)])+(c===undefined?"=":abc[c&63]);}return out;}
function logo(){const full=draw(), p=new Uint8Array(48*48);for(let y=0;y<48;y++)for(let x=0;x<48;x++){const sx=16+Math.floor(x*32/48),sy=2+Math.floor(y*32/48);p[y*48+x]=full[sy*48+sx]||0;}return p;}
const assets=[{path:"assets/cat-still.png",bytes:png(draw())},{path:"assets/cat-logo.png",bytes:png(logo())},...specs.map(([name,n,d])=>({path:"assets/cat-"+name+".gif",bytes:gif(name,n,d)}))];
return {assets,specs,b64,png,draw};
};
const fs=require("node:fs"); const path=require("node:path");
for(const a of generate().assets){ const dest=path.join(__dirname,"..",a.path);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,Buffer.from(a.bytes));}
