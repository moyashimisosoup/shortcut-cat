"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const root = path.join(__dirname, "..");
const get = file => fs.readFileSync(path.join(root, file));
const text = file => get(file).toString("utf8");
const manifest = JSON.parse(text("app.webmanifest"));

test("install manifest uses relative paths safe for a project Pages subdirectory", () => {
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.icons.length, 2);
  assert.deepEqual(manifest.icons.map(x => x.sizes), ["192x192", "512x512"]);
  assert.ok(manifest.icons.every(x => x.src.startsWith("./icons/") && x.type === "image/png"));
});
test("original PNG icons have valid dimensions and inflated pixel bytes", () => {
  for (const size of [192, 512]) {
    const png = get("icons/icon-" + size + ".png");
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
    assert.equal(png[24], 2); // 2-bit indexed pixel
    assert.equal(png[25], 3); // indexed color
    const blocks = [];
    for (let offset = 8; offset + 12 <= png.length;) {
      const n = png.readUInt32BE(offset);
      const type = png.toString("ascii", offset + 4, offset + 8);
      if (type === "IDAT") blocks.push(png.subarray(offset + 8, offset + 8 + n));
      offset += 12 + n;
    }
    const pixels = zlib.inflateSync(Buffer.concat(blocks));
    assert.equal(pixels.length, size * (1 + size / 4));
  }
});
test("static app shell references manifest and installation navigation", () => {
  const html = text("index.html");
  assert.match(html, /rel="manifest"/);
  assert.match(html, /data-view="guide"/);
  assert.match(html, /src\/app.js/);
  assert.match(html, /apple-touch-icon/);
});
test("offline cache keeps files scoped to the Web app", () => {
  const sw = text("sw.js");
  for (const file of ["index.html", "styles.css", "src/shortcuts.js", "src/app.js", "app.webmanifest", "icons/icon-192.png", "icons/icon-512.png"]) {
    assert.ok(sw.includes("./" + file), "missing cache entry " + file);
  }
  assert.match(sw, /url\.origin !== scope\.origin/);
  assert.match(sw, /cache\.match/);
});
test("GitHub Pages workflow stages only runtime assets", () => {
  const yml = text(".github/workflows/pages.yml");
  assert.match(yml, /actions\/deploy-pages@v4/);
  assert.match(yml, /actions\/upload-pages-artifact@v3/);
  assert.match(yml, /permissions:/);
  assert.match(yml, /pages: write/);
  assert.match(yml, /_site/);
});

test("every script the page loads is also cached offline and published", () => {
  const scripts = [...text("index.html").matchAll(/<script src="\.\/([^"]+)"/g)].map(m => m[1]);
  assert.ok(scripts.length >= 4);
  for (const file of scripts) {
    assert.ok(text("sw.js").includes('"./' + file + '"'), "not cached: " + file);
    assert.ok(text(".github/workflows/pages.yml").includes(file), "not published: " + file);
  }
});
test("cat raster assets: 48px PNGs and 106 correctly structured GIF frames", () => {
  for(const name of ["still","logo"]){
    const b=get("assets/cat-"+name+".png");
    assert.equal(b.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
    assert.equal(b.readUInt32BE(16),48); assert.equal(b.readUInt32BE(20),48);
  }
  const counts={idle:12,blink:6,tail:12,walk:12,run:12,jump:12,happy:8,confused:8,groom:12,sleep:12};
  let total=0;
  for(const [name,n] of Object.entries(counts)){
    const b=get("assets/cat-"+name+".gif");
    assert.equal(b.subarray(0,6).toString(),"GIF89a");
    assert.equal(b.readUInt16LE(6),48);assert.equal(b.readUInt16LE(8),48);
    let i=13+3*(2**((b[10]&7)+1)),frames=0;
    while(i<b.length){
      const marker=b[i++];
      if(marker===0x3b)break;
      if(marker===0x21){i++;while(b[i])i+=1+b[i];i++;continue;}
      assert.equal(marker,0x2c);
      assert.equal(b.readUInt16LE(i+4),48); assert.equal(b.readUInt16LE(i+6),48);
      assert.equal(b[i+8]&128,0);
      i+=9; assert.equal(b[i++],3);
      const bytes=[];
      while(b[i]){let len=b[i++];bytes.push(...b.subarray(i,i+len));i+=len;}i++;
      let pixels=0,ended=false;
      for(const v of bytes){for(const code of [v&15,v>>4]){if(code===9){ended=true;break;}if(code!==8){assert.ok(code<=4);pixels++;}}if(ended)break;}
      assert.equal(pixels,48*48);assert.ok(ended);
      frames++;
    }
    assert.equal(frames,n);total+=frames;
  }
  assert.equal(total,106);
  assert.ok(text("index.html").includes("assets/cat-c08.png"));
  assert.ok(!text("index.html").includes('<svg viewBox="0 0 40 40" class="brand-cat"'));
  assert.ok(text("sw.js").includes("./assets/cat-idle.gif"));
});

test("C08 fixed original, sprite atlas and delivery references",()=>{
 const base=get("assets/cat-c08.png"), atlas=get("assets/cat-c08-atlas.png");
 assert.equal(base.readUInt32BE(16),24);assert.equal(base.readUInt32BE(20),24);
 assert.equal(atlas.readUInt32BE(16),144);assert.equal(atlas.readUInt32BE(20),144);
 const builder=require("../tools/build-c08-assets.cjs");
 const generated=builder();
 for(const asset of generated.assets) assert.deepEqual(get(asset.path),Buffer.from(asset.bytes));
 for(const pose of generated.poses){
  assert.deepEqual(generated.frame(pose,5),generated.frame("idle",0));
  assert.ok([1,2,3,4].some(i=>!Buffer.from(generated.frame(pose,i)).equals(Buffer.from(generated.frame(pose,0)))));
 }
 assert.match(text("styles.css"),/steps\(5,end\)/);
 assert.ok(text("sw.js").includes("./assets/cat-c08-atlas.png"));
 assert.ok(text("index.html").includes("assets/cat-c08-atlas.png"));
});

test("PWA icons are exact integer-scale renderings of the C08 original",()=>{
 const icons=require("../tools/build-c08-icons.cjs")();
 for(const icon of icons)assert.deepEqual(get(icon.path),Buffer.from(icon.bytes));
 const sw=text("sw.js");
 assert.ok(sw.includes("./icons/icon-192.png")&&sw.includes("./icons/icon-512.png"));
});
