"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const core = require("../src/shortcuts.js");
const editor = require("../src/editor.js");
const OSES = ["win", "mac"];
const at = (marked, clip = "") => editor.create({ start: marked, clip });
const run = (marked, ids, os = "win", clip = "") => ids.reduce((s, id) => editor.apply(s, id, os), at(marked, clip));
const show = s => { const [a, b] = editor.range(s); return a === b ? s.text.slice(0, a) + "|" + s.text.slice(a) : s.text.slice(0, a) + "[" + s.text.slice(a, b) + "]" + s.text.slice(b); };

// Shortest answer by breadth-first search over every key the editor knows.
function shortest(c, os, limit) {
  const ops = [...editor.SKILLS, ...editor.EXTRAS.map(x => x.id)].filter(id => c.past || !["undo", "redo"].includes(id));
  let front = [editor.create(c)];
  const key = s => [s.text, s.anchor, s.caret, s.clip, s.past.length * Boolean(c.past)].join("\u0001"), seen = new Set(front.map(key));
  for (let depth = 1; depth <= limit; depth++) {
    const next = [];
    for (const s of front) for (const id of ops) {
      const n = editor.apply(s, id, os);
      if (n === s) continue;
      if (editor.reached(n, c)) return depth;
      const k = key(n);
      if (!seen.has(k)) { seen.add(k); next.push(n); }
    }
    front = next;
  }
  return 0;
}

test("caret moves follow each system's word and line rules", () => {
  assert.equal(show(run("|aa bb\ncc", ["word-right"], "win")), "aa |bb\ncc");
  assert.equal(show(run("|aa bb\ncc", ["word-right"], "mac")), "aa| bb\ncc");
  assert.equal(show(run("aa bb|\ncc", ["word-right"], "win")), "aa bb\n|cc");
  assert.equal(show(run("aa bb |cc", ["word-left"])), "aa |bb cc");
  assert.equal(show(run("\n|ab", ["left", "line-start"])), "|\nab");
  assert.equal(show(run("ab\nc|d", ["line-end"])), "ab\ncd|");
  assert.equal(show(run("abcd\nef|", ["up"])), "ab|cd\nef");
  assert.equal(show(run("abc|d\nef\ngh", ["down"])), "abcd\nef|\ngh");
  assert.equal(show(run("ab|", ["down", "right"])), "ab|");
});
test("selecting, copying and replacing", () => {
  assert.equal(show(run("|aa bb", ["select-word"], "win")), "[aa ]bb");
  assert.equal(show(run("|aa bb", ["select-word"], "mac")), "[aa] bb");
  assert.equal(show(run("|aa bb", ["select-word", "right"], "win")), "aa |bb");
  assert.equal(show(run("|ab\ncd", ["select-line-end", "cut", "doc-end", "paste"])), "\ncdab|");
  assert.equal(show(run("|ab", ["select-all", "paste"], "win", "xyz")), "xyz|");
  assert.equal(show(run("aa bb|", ["delete-word"])), "aa |");
  assert.equal(show(run("aa\n|bb", ["delete-word"])), "aa|bb");
  const start = at("|ab");
  assert.equal(editor.apply(start, "copy", "win"), start); // nothing selected: nothing happens
  assert.equal(editor.apply(start, "paste", "win"), start);
  assert.equal(editor.apply(start, "undo", "win"), start);
});
test("undo and redo restore text and selection, and a new change drops redo", () => {
  assert.equal(show(run("|ab cd", ["select-word", "backspace", "undo"])), "[ab ]cd");
  assert.equal(show(run("|ab cd", ["select-word", "backspace", "undo", "redo"])), "|cd");
  const s = run("|ab cd", ["select-word", "backspace", "undo", "line-end", "backspace"]);
  assert.equal(editor.apply(s, "redo", "win"), s);
});
test("challenge ids are unique, saved safely and never already solved", () => {
  assert.equal(new Set(editor.CHALLENGES.map(c => c.id)).size, editor.CHALLENGES.length);
  for (const c of editor.CHALLENGES) {
    assert.match(c.id, /^[a-z0-9][a-z0-9-]{0,63}$/);
    assert.equal(c.start.split("|").length, 2, c.id);
    assert.ok(editor.LEVELS[c.level] && c.title && c.text, c.id);
    assert.equal(editor.reached(editor.create(c), c), false, c.id);
    for (const os of OSES) for (const id of editor.stepsFor(c, os)) assert.ok(editor.SKILLS.includes(id) || editor.EXTRAS.some(x => x.id === id), c.id + " " + id);
  }
});
for (const c of editor.CHALLENGES) for (const os of OSES) test("the sample answer is a shortest one: " + c.id + " / " + os, () => {
  const steps = editor.stepsFor(c, os);
  let s = editor.create(c);
  steps.forEach((id, i) => {
    const n = editor.apply(s, id, os);
    assert.notEqual(n, s, id + " does nothing");
    s = n;
    assert.equal(editor.reached(s, c), i === steps.length - 1, "after " + id + ": " + JSON.stringify(show(s)));
  });
  assert.equal(shortest(c, os, steps.length), steps.length);
});
test("every editing key is recognised from a real key event on both systems", () => {
  const FLAGS = { Ctrl: "ctrlKey", "⌘": "metaKey", Shift: "shiftKey", Alt: "altKey", Option: "altKey" };
  for (const os of OSES) for (const item of [...editor.SKILLS.map(id => core.BY_ID[id]), ...editor.EXTRAS]) {
    assert.ok(item, "unknown skill");
    const parts = item[os].split("+"), last = parts.pop();
    const event = { ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, code: "" };
    if (parts[0] === "Fn") parts.shift(), event.key = "Delete";
    else event.key = os === "mac" && last === "Delete" ? "Backspace" : last.length === 1 ? last.toLowerCase() : last;
    for (const p of parts) event[FLAGS[p]] = true;
    assert.equal(editor.opFor(event, os, core), item.id, os + " " + item.id);
  }
  assert.equal(editor.opFor({ key: "a", code: "KeyA" }, "win", core), "");
});
