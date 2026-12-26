"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const core = require("../src/shortcuts.js");

// Learners' saved records point at these ids. Changing one silently orphans their progress.
const V012 = [
  ["copy","basic","Ctrl+C","⌘+C"],
  ["paste","basic","Ctrl+V","⌘+V"],
  ["cut","basic","Ctrl+X","⌘+X"],
  ["undo","basic","Ctrl+Z","⌘+Z"],
  ["redo","basic","Ctrl+Y","⌘+Shift+Z"],
  ["select-all","basic","Ctrl+A","⌘+A"],
  ["bold","editing","Ctrl+B","⌘+B"],
  ["italic","editing","Ctrl+I","⌘+I"],
  ["underline","editing","Ctrl+U","⌘+U"],
  ["find","editing","Ctrl+F","⌘+F"],
  ["save","editing","Ctrl+S","⌘+S"],
  ["print","editing","Ctrl+P","⌘+P"],
  ["new-tab","browser","Ctrl+T","⌘+T"],
  ["close-tab","browser","Ctrl+W","⌘+W"],
  ["restore-tab","browser","Ctrl+Shift+T","⌘+Shift+T"],
  ["next-tab","browser","Ctrl+Tab","Ctrl+Tab"],
  ["prev-tab","browser","Ctrl+Shift+Tab","Ctrl+Shift+Tab"],
  ["address","browser","Ctrl+L","⌘+L"],
  ["switch-app","window","Alt+Tab","⌘+Tab"],
  ["desktop","window","Win+D","Fn+F11"],
  ["screen-shot","window","Win+Shift+S","⌘+Shift+4"],
  ["lock","window","Win+L","Ctrl+⌘+Q"],
  ["minimize","window","Win+ArrowDown","⌘+M"],
  ["app-fullscreen","window","Win+ArrowUp","Ctrl+⌘+F"],
  ["new-folder","files","Ctrl+Shift+N","⌘+Shift+N"],
  ["rename","files","F2","Return"],
  ["file-search","files","Win+S","⌘+Space"],
  ["file-info","files","Alt+Enter","⌘+I"],
  ["trash","files","Delete","⌘+Delete"],
  ["new-file-window","files","Ctrl+N","⌘+N"]
];
test("the original 30 skills keep their id, field and keys", () => {
  for (const [id, category, win, mac] of V012) {
    const item = core.BY_ID[id];
    assert.deepEqual([id, item?.category, item?.win, item?.mac], [id, category, win, mac]);
  }
});
test("curriculum references are valid and every field has skills", () => {
  assert.equal(new Set(core.SHORTCUTS.map(x => x.id)).size, core.SHORTCUTS.length);
  for (const c of core.CATEGORIES) assert.ok(core.SHORTCUTS.some(x => x.category === c.id), c.id);
  for (const x of core.SHORTCUTS) {
    assert.ok(core.CATEGORIES.some(c => c.id === x.category), x.id);
    for (const id of x.requires) assert.equal(core.BY_ID[id]?.category, x.category, x.id + " requires " + id);
    for (const os of ["win", "mac"]) assert.ok(["page", "browser", "os"].includes(x.capture[os]), x.id);
  }
  for (const pair of core.LINKS) for (const id of pair) assert.ok(core.BY_ID[id], id);
});
test("every skill judged by real keys accepts its own keys on both OSes", () => {
  const flags = { Ctrl: "ctrlKey", "⌘": "metaKey", Shift: "shiftKey", Alt: "altKey", Option: "altKey" };
  for (const os of ["win", "mac"]) for (const item of core.SHORTCUTS) {
    if (core.practiceMode(item, false, os) !== "physical") continue;
    const parts = core.comboFor(item, os).split("+"), name = parts.pop(), event = {};
    for (const p of parts) event[flags[p]] = true;
    event.key = name === "Plus" ? "+" : name === "Space" ? " " : os === "mac" && name === "Return" ? "Enter" : os === "mac" && name === "Delete" ? "Backspace" : name;
    assert.equal(core.matchesShortcut(event, item, os), true, os + " " + item.id);
    assert.equal(core.matchesVirtual([...parts, name], item, os), true, os + " " + item.id);
  }
});
test("digits, zoom and Option letters survive JIS and Mac key names", () => {
  assert.ok(core.matchesShortcut({ key: "&", code: "Digit6", ctrlKey: true, shiftKey: true }, core.BY_ID["view-list"], "win"));
  assert.ok(core.matchesShortcut({ key: ";", code: "Semicolon", ctrlKey: true }, core.BY_ID["zoom-in"], "win"));
  assert.ok(core.matchesShortcut({ key: "+", code: "Semicolon", ctrlKey: true, shiftKey: true }, core.BY_ID["zoom-in"], "win"));
  assert.ok(core.matchesShortcut({ key: "◊", code: "KeyV", metaKey: true, shiftKey: true, altKey: true }, core.BY_ID["paste-plain"], "mac"));
  assert.ok(!core.matchesShortcut({ key: "ArrowRight", ctrlKey: true, shiftKey: true }, core.BY_ID["word-right"], "win"));
});
test("scrolling, tabbing, zooming and reloading with F5 are not wrong answers", () => {
  for (const e of [{ key: "ArrowDown" }, { key: "Tab" }, { key: " " }, { key: "Enter" }, { key: "F5" }, { key: "a" }, { key: "+", ctrlKey: true }, { key: "0", ctrlKey: true }, { key: "Control", ctrlKey: true }])
    assert.equal(core.isAnswerAttempt(e), false, JSON.stringify(e));
  for (const e of [{ key: "x", ctrlKey: true }, { key: "Home" }, { key: "F2" }, { key: "ArrowLeft", altKey: true }, { key: "End", shiftKey: true }])
    assert.equal(core.isAnswerAttempt(e), true, JSON.stringify(e));
  assert.equal(core.describeKeys({ key: "ArrowLeft", metaKey: true, shiftKey: true }, "mac"), "⌘ + Shift + ←");
});
test("records of skills unknown to this version are kept, not erased", () => {
  const later = { version: 1, items: { "excel-fill-down": { attempts: 4, correct: 4 } }, favorites: ["excel-fill-down"], scenarioRuns: { "excel-total": { runs: 2, physical: 1, lastDay: "2027-01-05" } } };
  const p = core.record(later, "copy", "correct", "2027-01-06");
  assert.equal(p.items["excel-fill-down"].correct, 4);
  assert.deepEqual(p.favorites, ["excel-fill-down"]);
  assert.equal(p.scenarioRuns["excel-total"].runs, 2);
  assert.equal(p.items.copy.correct, 1);
});
test("skills open after their groundwork is learned", () => {
  let p = core.initialProgress();
  assert.equal(core.isOpen(p, core.BY_ID.copy), true);
  assert.equal(core.isOpen(p, core.BY_ID.paste), false);
  for (let i = 0; i < 3; i++) p = core.record(p, "copy", "correct", "2026-12-24");
  assert.equal(core.isOpen(p, core.BY_ID.paste), true);
  assert.deepEqual(core.nextSkills("copy").map(x => x.id), ["paste", "cut"]);
});
test("all entries include Windows and macOS labels and descriptions", () => {
  for (const item of core.SHORTCUTS) {
    assert.ok(item.win && item.mac && item.title && item.description);
    assert.deepEqual(core.BY_ID[item.id], item);
  }
});
test("Ctrl+C succeeds on Windows, Command+C on Mac, not the opposite", () => {
  const item = core.BY_ID.copy;
  const ctrl = { key: "c", code: "KeyC", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false };
  const cmd = { ...ctrl, ctrlKey: false, metaKey: true };
  assert.equal(core.matchesShortcut(ctrl, item, "win"), true);
  assert.equal(core.matchesShortcut(ctrl, item, "mac"), false);
  assert.equal(core.matchesShortcut(cmd, item, "mac"), true);
  assert.equal(core.matchesShortcut(cmd, item, "win"), false);
});
test("shift or alt additions are not accepted accidentally", () => {
  const item = core.BY_ID.undo;
  const base = { key: "z", code: "KeyZ", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false };
  assert.equal(core.matchesShortcut(base, item, "win"), true);
  assert.equal(core.matchesShortcut({ ...base, shiftKey: true }, item, "win"), false);
  assert.equal(core.matchesShortcut({ ...base, altKey: true }, item, "win"), false);
});
test("reserved shortcuts are guide-only even when their event looks correct", () => {
  const item = core.BY_ID["close-tab"];
  assert.equal(core.practiceMode(item), "virtual");
  assert.equal(core.matchesShortcut({
    key: "w", code: "KeyW", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false
  }, item, "win"), false);
});
test("progress upgrade requires enough correct repetitions", () => {
  let p = core.initialProgress();
  assert.equal(core.level(p, "copy"), 0);
  p = core.record(p, "copy", "manual");
  assert.equal(core.level(p, "copy"), 1);
  p = core.record(p, "copy", "correct", "2026-12-10");
  p = core.record(p, "copy", "correct", "2026-12-10");
  p = core.record(p, "copy", "correct", "2026-12-10");
  assert.equal(core.level(p, "copy"), 2);
  p = core.record(p, "copy", "correct", "2026-12-11");
  assert.equal(core.level(p, "copy"), 2);
  p = core.record(p, "copy", "correct", "2026-12-12");
  assert.equal(core.level(p, "copy"), 3);
  p = core.record(p, "copy", "wrong");
  assert.equal(core.level(p, "copy"), 2);
});
test("hinted answers are practice, two unaided answers make a skill learned", () => {
  let p = core.initialProgress();
  for (let i = 0; i < 6; i++) p = core.record(p, "copy", "correct", "2026-12-2" + i, { assisted: true });
  assert.equal(core.level(p, "copy"), 1);
  assert.deepEqual(p.items.copy.days, []);
  p = core.record(p, "copy", "correct", "2026-12-26");
  assert.equal(core.level(p, "copy"), 1);
  p = core.record(p, "copy", "correct", "2026-12-26");
  assert.equal(core.level(p, "copy"), 2);
  let v = core.record(core.initialProgress(), "new-tab", "virtual", "2026-12-26", { assisted: true });
  v = core.record(v, "new-tab", "virtual", "2026-12-26");
  assert.equal(core.level(v, "new-tab"), 1);
  assert.equal(core.level(core.record(v, "new-tab", "virtual", "2026-12-26"), "new-tab"), 2);
});
test("older records use the hints still visible in their recent answers", () => {
  const recent = [true, true, false].map(assisted => ({ kind: "correct", day: "2026-12-15", assisted }));
  const p = core.safeProgress({ version: 1, items: { copy: { attempts: 3, correct: 3, streak: 3, days: ["2026-12-15"], recent } } });
  assert.equal(p.items.copy.assisted, 2);
  assert.equal(core.level(p, "copy"), 1);
  assert.equal(core.safeProgress(p).items.copy.assisted, 2);
});
test("symbols that move between JIS and US keyboards are judged by what they type", () => {
  const press = (id, os, e) => core.matchesShortcut({ ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...e }, core.BY_ID[id], os);
  assert.ok(press("xl-sum", "win", { altKey: true, shiftKey: true, key: "=", code: "Minus" }), "JIS =");
  assert.ok(press("xl-sum", "win", { altKey: true, key: "=", code: "Equal" }), "US =");
  assert.ok(!press("xl-sum", "win", { altKey: true, key: "-", code: "Minus" }));
  assert.ok(press("xl-insert", "win", { ctrlKey: true, shiftKey: true, key: "+", code: "Semicolon" }), "JIS +");
  assert.ok(press("xl-insert", "win", { ctrlKey: true, shiftKey: true, key: "+", code: "Equal" }), "US +");
  assert.ok(!press("xl-insert", "win", { ctrlKey: true, key: ";", code: "Semicolon" }), "Ctrl+; is today's date, not insert");
  assert.ok(press("xl-date", "win", { ctrlKey: true, key: ";", code: "Semicolon" }));
  assert.ok(press("xl-percent", "win", { ctrlKey: true, shiftKey: true, key: "%", code: "Digit5" }));
  assert.ok(press("wd-size-up", "win", { ctrlKey: true, shiftKey: true, key: ">", code: "Period" }));
  assert.ok(press("wd-comment", "mac", { metaKey: true, altKey: true, key: "å", code: "KeyA" }));
});
test("manual confirmations never count as automatic correct", () => {
  let p = core.initialProgress();
  for (let i = 0; i < 8; i++) p = core.record(p, "copy", "manual");
  assert.equal(p.items.copy.correct, 0);
  assert.equal(p.items.copy.manual, 8);
  assert.equal(core.level(p, "copy"), 1);
});
test("invalid items and corrupted storage are handled safely", () => {
  assert.deepEqual(core.safeProgress(null), core.initialProgress());
  assert.deepEqual(core.safeProgress({ version: 99, items: {} }), core.initialProgress());
  const p = core.record(core.initialProgress(), "__invalid__", "correct");
  assert.deepEqual(p, core.initialProgress());
});
test("suggestion favors least practiced shortcuts and excludes current", () => {
  let p = core.record(core.initialProgress(), "copy", "correct", "2026-12-10");
  const next = core.chooseNext([core.BY_ID.copy, core.BY_ID.paste], p, "copy");
  assert.equal(next.id, "paste");
});

test("self-check learning advances across separate days without fake key success", () => {
  let progress = core.initialProgress();
  for (const day of ["2026-12-09", "2026-12-10", "2026-12-10"]) {
    progress = core.record(progress, "close-tab", "manual", day);
  }
  assert.equal(progress.items["close-tab"].correct, 0);
  assert.equal(progress.items["close-tab"].manual, 3);
  assert.deepEqual(progress.items["close-tab"].manualDays, ["2026-12-09", "2026-12-10"]);
  assert.equal(core.level(progress, "close-tab"), 2);
  for (const day of ["2026-12-10", "2026-12-11"]) {
    progress = core.record(progress, "close-tab", "manual", day);
  }
  assert.equal(core.level(progress, "close-tab"), 3);
  assert.equal(progress.items["close-tab"].correct, 0);
});
test("legacy progress without manual-day tracking remains readable", () => {
  const previous = { version: 1, items: { "copy": { attempts: 4, correct: 3, streak: 3, manual: 1, days: ["2026-12-08"] } } };
  const clean = core.safeProgress(previous);
  assert.deepEqual(clean.items.copy.manualDays, []);
  assert.equal(core.level(clean, "copy"), 2);
});

test("redo accepts Ctrl+Y and Mac Command+Shift+Z", () => {
  const i=core.BY_ID.redo;
  assert.ok(core.matchesShortcut({key:"y",code:"KeyY",ctrlKey:true},i,"win"));
  assert.ok(core.matchesShortcut({key:"Z",code:"KeyZ",metaKey:true,shiftKey:true},i,"mac"));
});
test("browser shortcuts are virtual unless explicitly locked; OS shortcuts remain virtual", () => {
  const i=core.BY_ID["new-tab"];
  assert.equal(core.practiceMode(i,false),"virtual");
  assert.equal(core.practiceMode(i,true),"physical");
  assert.equal(core.practiceMode(core.BY_ID.lock,true),"virtual");
  assert.equal(core.matchesShortcut({key:"t",ctrlKey:true},i,"win"),false);
  assert.equal(core.matchesShortcut({key:"t",ctrlKey:true},i,"win",true),true);
  assert.equal(core.matchesVirtual(["T","Ctrl"],i,"win"),true);
  assert.equal(core.matchesVirtual(["Ctrl","Shift","T"],i,"win"),false);
});
test("virtual answers are recorded separately", () => {
  const p=core.record(core.initialProgress(),"new-tab","virtual","2026-12-10");
  assert.equal(p.items["new-tab"].virtual,1);
  assert.equal(p.items["new-tab"].correct,0);
  assert.equal(p.items["new-tab"].manual,0);
});

test("review prioritizes weak and overdue before new, excludes future",()=>{
 let p=core.initialProgress();
 p=core.record(p,"copy","wrong","2026-12-15");
 p=core.record(p,"paste","correct","2026-12-10");
 p=core.record(p,"cut","correct","2026-12-15");
 const plan=core.reviewPlan(core.SHORTCUTS,p,"2026-12-15");
 assert.deepEqual(plan.slice(0,2).map(x=>x.item.id),["copy","paste"]);
 assert.equal(plan.length,5);assert.ok(!plan.some(x=>x.item.id==="cut"));
 assert.equal(core.reviewInfo(p,"cut","2026-12-15").due,"2026-12-16");
});
test("review dates roll over year and hint-assisted answer stays due",()=>{
 let p=core.initialProgress();
 for(const d of ["2026-12-29","2026-12-30","2026-12-30","2026-12-31","2026-12-31"])p=core.record(p,"copy","correct",d);
 assert.equal(core.reviewInfo(p,"copy","2026-12-31").due,"2027-01-07");
 p=core.record(p,"copy","correct","2027-01-01",{assisted:true});
 assert.equal(core.reviewInfo(p,"copy","2027-01-01").state,"due");
});
test("recent history bounded and old progress remains readable",()=>{
 let p=core.initialProgress();for(let i=0;i<12;i++)p=core.record(p,"copy","wrong","2026-12-15");
 assert.equal(core.safeProgress(p).items.copy.recent.length,8);
 const old=core.safeProgress({version:1,items:{copy:{attempts:5,correct:5,days:["2026-12-15"]}}});
 assert.equal(core.reviewInfo(old,"copy","2026-12-15").state,"due");
 assert.equal(old.items.copy.correct,5);
});

test("mixed alternate mastery cannot masquerade as physical mastery",()=>{
 let p=core.initialProgress();
 for(const day of ["2026-12-10","2026-12-10","2026-12-11"])p=core.record(p,"copy","correct",day);
 for(const [kind,day] of [["virtual","2026-12-10"],["manual","2026-12-10"],["manual","2026-12-11"],["virtual","2026-12-11"],["manual","2026-12-12"]])p=core.record(p,"copy",kind,day);
 const e=core.skillEvidence(p,"copy");
 assert.equal(e.level,3);assert.equal(e.physical,2);assert.equal(e.alternative,3);assert.equal(e.kind,"mixed");
 assert.equal(e.correct,3);assert.equal(e.virtual,2);assert.equal(e.manual,3);
});
test("one screen answer and several manual answers are not screen-only mastery",()=>{
 let p=core.initialProgress();
 p=core.record(p,"copy","virtual","2026-12-10");
 p=core.record(p,"copy","manual","2026-12-11");
 p=core.record(p,"copy","manual","2026-12-11");
 const e=core.skillEvidence(p,"copy");assert.equal(e.kind,"mixed");assert.equal(e.physical,0);assert.equal(e.alternative,2);
});

test("skill list filters category, evidence and selected OS",()=>{
 let p=core.initialProgress();
 for(let i=0;i<3;i++)p=core.record(p,"copy","correct","2026-12-10");
 p=core.record(p,"paste","wrong","2026-12-15");
 const list=(options={},os="win")=>core.skillList(p,os,"2026-12-15",options).map(x=>x.id);
 assert.equal(list().length,core.SHORTCUTS.length);assert.equal(list({category:"basic"}).length,7);
 assert.deepEqual(list({filter:"physical"}),["copy"]);assert.deepEqual(list({filter:"weak"}),["paste"]);
 assert.deepEqual(list({filter:"due"}),["copy","paste"]);assert.equal(list({filter:"new"}).length,core.SHORTCUTS.length-2);
 assert.deepEqual(list({query:"Ｃｔｒｌ ＋ Ｃ"}),["copy"]);assert.deepEqual(list({query:"⌘+C"}),[]);
 assert.deepEqual(list({query:"⌘+C"},"mac"),["copy"]);assert.deepEqual(list({category:"browser",filter:"physical"}),[]);
});

test("favorites survive recording and cleaning without affecting mastery",()=>{
 let p=core.toggleFavorite(core.initialProgress(),"copy");
 assert.equal(core.level(p,"copy"),0);assert.deepEqual(p.favorites,["copy"]);
 p=core.record(p,"paste","correct","2026-12-15");
 assert.deepEqual(p.favorites,["copy"]);
 assert.deepEqual(core.skillList(p,"win","2026-12-15",{filter:"favorite"}).map(x=>x.id),["copy"]);
 assert.equal(core.toggleFavorite(p,"copy").favorites,undefined);
 assert.deepEqual(core.safeProgress({version:1,items:{},favorites:["copy","copy","__proto__","No Such",7]}).favorites,["copy"]);
});
test("focused practice follows sorted list, removes duplicates and bounds length",()=>{
 let p=core.record(core.initialProgress(),"paste","wrong","2026-12-14");
 const items=core.skillList(p,"win","2026-12-15",{sort:"weak"});
 assert.equal(items[0].id,"paste");
 assert.equal(core.focusedQueue(items,5).length,5);
 assert.equal(core.focusedQueue(items,Infinity).length,core.SHORTCUTS.length);
 assert.deepEqual(core.focusedQueue([items[0],items[0]],30),["paste"]);
});

test("simulated duplicate and move preserve or remove source as specified",()=>{
 const duplicate=core.scenarioSnapshot("duplicate-note",3),move=core.scenarioSnapshot("move-note",3);
 assert.equal(duplicate.left,duplicate.right);assert.equal(move.left,"");assert.ok(move.right);
 assert.equal(core.scenarioSnapshot("duplicate-note",1).selected,true);
 assert.equal(core.scenarioSnapshot("restore-browser-tab",1).right,"調べもの");
 assert.equal(core.scenarioSnapshot("restore-browser-tab",2).right,"");
 assert.equal(core.scenarioSnapshot("constructor",0),null);
});
test("scenario completion is separate from skill counts, validates exact steps and persists",()=>{
 let p=core.initialProgress();
 const answers=core.SCENARIO_BY_ID["duplicate-note"].steps.map(id=>({id,kind:"correct",assisted:false}));
 p=core.scenarioCompletion(p,"duplicate-note",answers,"2026-12-15");
 assert.deepEqual(p.items,{});assert.equal(p.scenarioRuns["duplicate-note"].physical,1);
 p=core.scenarioCompletion(p,"duplicate-note",answers.map(a=>({...a,kind:"manual"})),"2026-12-15");
 assert.equal(p.scenarioRuns["duplicate-note"].runs,2);assert.equal(p.scenarioRuns["duplicate-note"].physical,1);
 assert.deepEqual(core.scenarioCompletion(p,"duplicate-note",answers.slice(1),"2026-12-15"),p);
 p=core.record(p,"copy","correct","2026-12-15");assert.equal(p.scenarioRuns["duplicate-note"].runs,2);
});

test("editing challenge records are cleaned, kept apart and keep the best unaided result",()=>{
  let p=core.recordEdit(core.initialProgress(),"pick-word",{moves:4,keysOnly:true,hinted:false},"2026-12-26");
  p=core.recordEdit(p,"pick-word",{moves:2,keysOnly:true,hinted:true},"2026-12-26");
  assert.deepEqual(p.editRuns["pick-word"],{runs:2,physical:1,best:4,lastDay:"2026-12-26"});
  p=core.record(p,"copy","correct","2026-12-26");assert.equal(p.editRuns["pick-word"].runs,2);
  assert.equal(core.recordEdit(p,"pick-word",{moves:0},"2026-12-26").editRuns["pick-word"].runs,2);
  const q=core.safeProgress({version:1,items:{},editRuns:{"bad id":{runs:1},a:{runs:-1},b:{runs:2.9,physical:9,best:"x",lastDay:"zz"}}});
  assert.deepEqual(q.editRuns,{b:{runs:2,physical:2,best:0,lastDay:""}});
});

test("an arrow counts even when the browser reports a control character as its key", () => {
  const event = { key: "\u001d", code: "ArrowRight", altKey: true };
  const right = core.SHORTCUTS.find(x => core.comboFor(x, "mac") === "Option+ArrowRight");
  const left = core.SHORTCUTS.find(x => core.comboFor(x, "mac") === "Option+ArrowLeft");
  assert.ok(core.matchesShortcut(event, right, "mac"));
  assert.ok(!core.matchesShortcut(event, left, "mac"));
  assert.doesNotMatch(core.describeKeys(event, "mac"), /\u001d/);
});
