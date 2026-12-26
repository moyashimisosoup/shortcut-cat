"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const core = require("../src/shortcuts.js");
const keyboard = require("../src/keyboard-map.js");
const all = ["win", "mac"].flatMap(os => keyboard.LAYOUTS.map(kind => ({ os, kind, name: os + "/" + kind, ...keyboard.layout(os, kind) })));
const used = os => new Set(core.SHORTCUTS.flatMap(item => core.comboFor(item, os).split("+")));

test("every key of every shortcut is on every keyboard", () => {
  for (const b of all) {
    const tokens = new Set(b.keys.flatMap(k => k.tokens));
    for (const token of used(b.os)) assert.ok(tokens.has(token), b.name + " lacks " + token);
  }
});
test("keys stay on the board, never overlap, and have unique ids", () => {
  for (const b of all) {
    const ids = b.keys.map(k => k.id).filter(Boolean);
    assert.equal(new Set(ids).size, ids.length, b.name);
    b.keys.forEach((a, i) => {
      assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= b.width + 1e-9 && a.y + a.h <= b.height + 1e-9, b.name + " " + a.label);
      for (const c of b.keys.slice(i + 1)) assert.ok(a.x + a.w <= c.x + 1e-9 || c.x + c.w <= a.x + 1e-9 || a.y + a.h <= c.y + 1e-9 || c.y + c.h <= a.y + 1e-9, b.name + ": " + a.label + " / " + c.label);
    });
    for (const y of new Set(b.keys.map(k => k.y))) if (y >= 1) {
      const end = Math.max(...b.keys.filter(k => k.x < 15 && k.y <= y && k.y + k.h > y).map(k => k.x + k.w));
      assert.ok(Math.abs(end - 15) < 1e-9, b.name + " row at " + y + " ends at " + end);
    }
  }
});
test("arrow keys can reach every key that has a skill", () => {
  for (const b of all) {
    const tokens = used(b.os), keys = b.keys.filter(k => k.tokens.some(t => tokens.has(t))), seen = new Set(["C"]), todo = ["C"];
    while (todo.length) {
      const id = todo.pop();
      for (const dir of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]) {
        const next = keyboard.neighbour(keys, id, dir);
        if (next && !seen.has(next)) { seen.add(next); todo.push(next); }
      }
    }
    assert.deepEqual(keys.map(k => k.id).filter(id => !seen.has(id)), [], b.name);
  }
});
test("JIS and US put the zoom key where it is printed", () => {
  const at = (os, kind) => keyboard.layout(os, kind).keys.find(k => k.token === "Plus").label;
  assert.equal(at("win", "jis"), "; +"); assert.equal(at("mac", "us"), "= +");
});
test("a pressed key is read by position, also during Japanese input", () => {
  assert.equal(keyboard.pressedToken({ key: "Process", code: "KeyC" }), "C");
  assert.equal(keyboard.pressedToken({ key: "1", code: "Digit1" }), "1");
  assert.equal(keyboard.pressedToken({ key: "Enter", code: "Enter" }), "");
});
