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

test("mobile skill tree nodes allow labels to wrap without card overflow", () => {
  const css = text("styles.css");
  assert.match(css, /\.skill-tier-nodes \.skill-card\{[^}]*min-width:0/);
  assert.match(css, /\.skill-tier-nodes \.badge\{[^}]*max-width:100%/);
  assert.match(css, /\.skill-tier-nodes \.badge\{[^}]*overflow-wrap:anywhere/);
});
