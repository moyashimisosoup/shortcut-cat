"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const core = require("../src/shortcuts.js");
const skillMap = require("../src/skill-map.js");
const keyboard = require("../src/keyboard-map.js");
const editor = require("../src/editor.js");
const uiKit = require("../src/ui.js");
const script = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");

function startApp(chosen = true, hash = "#home", seed = [], extra = {}) {
  const handlers = {};
  const storage = new Map([...(chosen ? [["shortcut-cat-os","win"]] : []), ...seed]);
  const navButtons = ["home", "tree", "practice", "library", "game"].map(view => ({
    dataset: { view },
    classList: { toggle() {} },
    setAttribute() {},
    removeAttribute() {}
  }));
  const main = {
    innerHTML: "",
    addEventListener: (name, fn) => { handlers["main:" + name] = fn; }
  };
  const osSelect = { value: "win", addEventListener: (name, fn) => { handlers["os:" + name] = fn; } };
  const toast = { textContent: "", classList: { add() {}, remove() {} } };
  const location = { hash };
  const context = {
    window: {
      ShortcutCatCore: core,
      ShortcutCatMap: skillMap,
      ShortcutCatKeyboard: keyboard,
      ShortcutCatEditor: editor,
      ShortcutCatUI: uiKit,
      confirm() { return true; },
      scrollTo() {},
      clearTimeout() {},
      setTimeout() { return 1; },
      addEventListener: (name, fn) => { handlers["window:" + name] = fn; }
    },
    document: {
      getElementById: id => ({ "app-content": main, "os-switch": osSelect, toast }[id]),
      querySelectorAll: () => navButtons,
      querySelector: () => ({ focus() {}, classList: { remove() {} } }),
      addEventListener: (name, fn) => { handlers["document:" + name] = fn; }
    },
    localStorage: {
      getItem: name => storage.get(name) ?? null,
      setItem: (name, value) => storage.set(name, value)
    },
    history: { steps: [], replaceState(_state, _title, hash) { location.hash = hash; }, pushState(_state, _title, hash) { this.steps.push(location.hash); location.hash = hash; } },
    location,
    Date,
    console
  };
  context.document.querySelector = selector => {
    if (selector === ".topbar") return { addEventListener: (name, fn) => { handlers["nav:" + name] = fn; } };
    if (selector === ".brand") return { addEventListener: (name, fn) => { handlers["brand:" + name] = fn; } };
    return { focus() {}, classList: { remove() {} } };
  };
  Object.assign(context, extra);
  vm.runInNewContext(script, context);
  const click = dataset => handlers["main:click"]({ target: { closest: () => ({ dataset, hasAttribute: name => name === "data-game-restart" && "gameRestart" in dataset }) } });
  const navigate = view => handlers["nav:click"]({ target: { closest: () => ({ dataset: { view } }) } });
  const key = (key, extras = {}) => {
    let prevented = false;
    handlers["document:keydown"]({
      key, code: "Key" + key.toUpperCase(), ctrlKey: true, metaKey: false,
      shiftKey: false, altKey: false, repeat: false, isComposing: false,
      target: { tagName: "DIV", isContentEditable: false },
      preventDefault() { prevented = true; }, ...extras
    });
    return prevented;
  };
  return { main, storage, handlers, click, navigate, key, osSelect, history: context.history, location };
}
// The set ends on a summary of what was practised; Enter goes back to where it was started.
function finishSet(ui, count) {
  assert.match(ui.main.innerHTML, new RegExp(count + "つの操作を練習しました"));
  assert.equal((ui.main.innerHTML.match(/--i:/g) || []).length, count);
  assert.equal(ui.key("Enter", { ctrlKey: false }), true);
}
test("home renders initial learning status and all category cards", () => {
  const ui = startApp();
  assert.match(ui.main.innerHTML, /今日の練習/);
  assert.match(ui.main.innerHTML, /基本操作/);
  assert.match(ui.main.innerHTML, /ファイル管理/);
});
test("skill tree and dictionary render from navigation", () => {
  const ui = startApp();
  ui.navigate("tree");
  assert.match(ui.main.innerHTML, /学びの地図/);
  assert.match(ui.main.innerHTML, /コピーする/);
  ui.navigate("library");
  assert.match(ui.main.innerHTML, /ショートカット辞典/);
  assert.match(ui.main.innerHTML, new RegExp(core.SHORTCUTS.length + " 件表示"));
});
test("keyboard view shows a key's skills, follows real presses and practices one key", () => {
  const ui = startApp(true, "#keyboard");
  assert.match(ui.main.innerHTML, /キーボードの地図/);
  assert.match(ui.main.innerHTML, /aria-label="Bキー、1個中0個を習得"/);
  ui.key("t", { ctrlKey: false, key: "Process" });
  assert.match(ui.main.innerHTML, /新しいタブ/);
  assert.match(ui.main.innerHTML, /閉じたタブを復元/);
  assert.match(ui.main.innerHTML, /kb-key pair" data-key="Ctrl"/);
  ui.click({ keyPractice: "T" });
  const n = Math.min(5, core.SHORTCUTS.filter(x => x.win.split("+").includes("T")).length);
  assert.ok(ui.main.innerHTML.includes("キー別の練習 1 / " + n));
  for (let i = 0; i < n; i++) { ui.click({ mark: "practice" }); ui.key("Enter", { ctrlKey: false }); }
  finishSet(ui, n);
  assert.match(ui.main.innerHTML, /キーボードの地図/);
});
test("a learned key turns full, and the key layout is remembered", () => {
  const ui = startApp(true, "#keyboard");
  for (let i = 0; i < 2; i++) { ui.click({ goPractice: "bold" }); ui.key("b"); }
  ui.navigate("keyboard");
  assert.match(ui.main.innerHTML, /kb-key full" data-key="B"/);
  ui.click({ keyLayout: "us" });
  assert.equal(ui.storage.get("shortcut-cat-layout"), "us");
  assert.match(ui.main.innerHTML, /= \+/);
  assert.match(startApp(true, "#keyboard", [["shortcut-cat-layout", "us"]]).main.innerHTML, /= \+/);
});
test("practice records a correct keyboard input and next button", () => {
  const ui = startApp();
  ui.click({ goPractice: "copy" });
  assert.match(ui.main.innerHTML, /コピーする/);
  assert.equal(ui.key("c"), true);
  assert.match(ui.main.innerHTML, /正解！/);
  assert.match(ui.main.innerHTML, /次の問題へ/);
  const saved = JSON.parse(ui.storage.get("shortcut-cat-v2")).win;
  assert.equal(saved.items.copy.correct, 1);
});
test("self-check is not counted as an automatic key success", () => {
  const ui = startApp();
  ui.click({ goPractice: "close-tab" });
  ui.click({ mark: "practice" });
  const saved = JSON.parse(ui.storage.get("shortcut-cat-v2")).win;
  assert.equal(saved.items["close-tab"].manual, 1);
  assert.equal(saved.items["close-tab"].correct, 0);
});
test("CAT RUN accepts a keyboard answer and advances", () => {
  const ui = startApp();
  ui.navigate("game");
  assert.match(ui.main.innerHTML, /CAT RUN/);
  assert.equal(ui.key("c"), true);
  assert.ok(ui.main.innerHTML.includes("1 <small>/ 5</small>"));
});
test("OS switch updates the displayed shortcut", () => {
  const ui = startApp();
  ui.click({ goPractice: "copy" });
  ui.osSelect.value = "mac";
  ui.handlers["os:change"]();
  ui.click({ hint: "practice" });
  assert.match(ui.main.innerHTML, /⌘/);
});

test("getting started guide provides simple sharing and device install instructions", () => {
  const ui = startApp();
  ui.navigate("guide");
  assert.match(ui.main.innerHTML, /使い方・インストール/);
  assert.match(ui.main.innerHTML, /moyashimisosoup\.github\.io\/shortcut-cat/);
  assert.match(ui.main.innerHTML, /ホーム画面に追加/);
});

test("map draws every skill, field and simulated task once, with lines and open entrances", () => {
  const view = startApp();
  view.navigate("tree");
  const html = view.main.innerHTML, count = pattern => (html.match(pattern) || []).length;
  assert.equal(count(/class="map-node skill/g), core.SHORTCUTS.length);
  assert.equal(count(/class="map-node hub/g), core.CATEGORIES.length);
  assert.equal(count(/class="map-node scenario/g), core.SCENARIOS.length);
  assert.equal(count(/class="map-node skill lv0 open/g), core.SHORTCUTS.filter(x => !x.requires.length).length);
  assert.match(html, /map-line path/);
  assert.match(html, /順番は自由/);
});
test("a field card opens its place on the map and starts a five-question set", () => {
  const ui = startApp();
  ui.click({ category: "cursor" });
  assert.match(ui.main.innerHTML, /<h2>カーソルと選択<\/h2>/);
  ui.click({ fieldPractice: "cursor" });
  assert.match(ui.main.innerHTML, /分野の練習 1 \/ 5/);
  for (let i = 0; i < 5; i++) { ui.click({ mark: "practice" }); ui.key("Enter", { ctrlKey: false }); }
  finishSet(ui, 5);
  assert.match(ui.main.innerHTML, /学びの地図/);
  assert.equal(Object.keys(JSON.parse(ui.storage.get("shortcut-cat-v2")).win.items).length, 5);
});
test("a wrong answer names the pressed keys, and learning a skill suggests what follows", () => {
  const ui = startApp();
  for (let i = 0; i < 2; i++) {
    ui.click({ goPractice: "copy" });
    if (!i) { ui.key("x"); assert.match(ui.main.innerHTML, /押したキーは Ctrl \+ X です/); }
    ui.key("c");
  }
  assert.match(ui.main.innerHTML, /スキルを習得しました/);
  assert.match(ui.main.innerHTML, /「貼り付ける」「切り取る」/);
});
test("a hinted question comes back once at the end of the set", () => {
  const ui = startApp();
  ui.click({ daily: "start" });
  ui.click({ hint: "practice" }); ui.key("c");
  assert.match(ui.main.innerHTML, /今日の練習 1 \/ 6/);
  assert.match(ui.main.innerHTML, /最後にもう一度出題します/);
  assert.match(ui.main.innerHTML, /答えを見ずにあと2回正解すると習得です/);
  ui.key("Enter", { ctrlKey: false });
  for (let i = 2; i <= 5; i++) { ui.click({ mark: "practice" }); ui.key("Enter", { ctrlKey: false }); }
  assert.match(ui.main.innerHTML, /今日の練習 6 \/ 6/);
  assert.match(ui.main.innerHTML, /コピーする/);
  ui.click({ hint: "practice" }); ui.key("c");
  assert.match(ui.main.innerHTML, /今日の練習 6 \/ 6/);
});
test("keys without Ctrl are judged too, on each OS's own keyboard", () => {
  const ui = startApp();
  ui.click({ goPractice: "rename" });
  ui.key("F2", { ctrlKey: false, code: "F2" });
  ui.osSelect.value = "mac"; ui.handlers["os:change"]();
  ui.click({ goPractice: "trash" });
  ui.key("Backspace", { ctrlKey: false, metaKey: true, code: "Backspace" });
  const saved = JSON.parse(ui.storage.get("shortcut-cat-v2"));
  assert.equal(saved.win.items.rename.correct, 1);
  assert.equal(saved.mac.items.trash.correct, 1);
});
test("onboarding includes local-only progress backup and import", () => {
  const view = startApp();
  view.navigate("guide");
  assert.match(view.main.innerHTML, /data-export/);
  assert.match(view.main.innerHTML, /id="import-file"/);
  assert.match(view.main.innerHTML, /現在の学習記録は置き換えられます/);
});

test("reserved question renders virtual keyboard and records virtual answer", () => {
  const ui=startApp();
  ui.click({goPractice:"new-tab"});
  assert.match(ui.main.innerHTML,/画面上のキーボード/);
  ui.click({vkey:"Ctrl"}); ui.click({vkey:"T"}); ui.click({vsubmit:"true"});
  const p=JSON.parse(ui.storage.get("shortcut-cat-v2")).win;
  assert.equal(p.items["new-tab"].virtual,1);
  assert.equal(p.items["new-tab"].correct,0);
});
test("delivered browser accelerator is prevented during training but not home", () => {
  const ui=startApp();
  ui.click({goPractice:"copy"});
  assert.equal(ui.key("t"),true);
  ui.navigate("home");
  assert.equal(ui.key("t"),false);
});
test("pause stops physical input", () => {
  const ui=startApp();
  ui.click({goPractice:"copy"}); ui.click({capture:"pause"});
  assert.equal(ui.key("c"),false);
});

test("home and practice use C08 sprite with static PNG fallback",()=>{
  const ui=startApp();
  assert.match(ui.main.innerHTML,/c08-idle/);
  assert.match(ui.main.innerHTML,/cat-c08.png/);
  ui.click({goPractice:"copy"});
  assert.match(ui.main.innerHTML,/practice-cat/);
  ui.key("c");
  assert.match(ui.main.innerHTML,/c08-happy/);
});

test("first visit asks for OS and preserves direct practice route",()=>{
  const ui=startApp(false,"#practice");
  assert.match(ui.main.innerHTML,/どちらを学びますか/);
  ui.click({osChoice:"mac"});
  assert.equal(ui.storage.get("shortcut-cat-os"),"mac");
  assert.match(ui.main.innerHTML,/キー練習/);
  ui.click({hint:"practice"});
  assert.match(ui.main.innerHTML,/⌘/);
});
test("Enter advances only after an answer and does not repeat",()=>{
  const ui=startApp();
  ui.click({goPractice:"copy"});
  assert.equal(ui.key("Enter",{ctrlKey:false}),false);
  assert.equal(ui.key("c"),true);
  assert.match(ui.main.innerHTML,/Enter ↵/);
  assert.equal(ui.key("Enter",{ctrlKey:false,repeat:true}),false);
  assert.equal(ui.key("Enter",{ctrlKey:false}),true);
  assert.doesNotMatch(ui.main.innerHTML,/正解！/);
  assert.equal(ui.key("Enter",{ctrlKey:false}),false);
});
test("virtual answer controls include modifiers, all letters and special keys",()=>{
  const ui=startApp();ui.click({goPractice:"new-tab"});
  assert.match(ui.main.innerHTML,/修飾キー/);
  assert.match(ui.main.innerHTML,/data-vkey="T"/);
  assert.match(ui.main.innerHTML,/data-vkey="Enter"/);
  assert.match(ui.main.innerHTML,/data-vsubmit="true" disabled/);
  ui.click({vkey:"Ctrl"});ui.click({vkey:"T"});
  assert.doesNotMatch(ui.main.innerHTML,/data-vsubmit="true" disabled/);
});
test("answer triggers a visible one-shot motion class",()=>{
  const ui=startApp();ui.click({goPractice:"copy"});
  ui.key("x");assert.match(ui.main.innerHTML,/c08-confused/);
  ui.key("c");assert.match(ui.main.innerHTML,/c08-happy/);
});

test("OS history is isolated, switching resets CAT RUN, and reload preserves each OS",()=>{
  const ui=startApp();
  ui.click({goPractice:"copy"}); ui.key("c");
  ui.osSelect.value="mac"; ui.handlers["os:change"]();
  ui.click({goPractice:"copy"}); ui.key("c",{ctrlKey:false,metaKey:true});
  ui.navigate("game"); ui.key("c",{ctrlKey:false,metaKey:true});
  ui.osSelect.value="win"; ui.handlers["os:change"]();
  assert.match(ui.main.innerHTML,/0 <small>\/ 5<\/small>/);
  const saved=JSON.parse(ui.storage.get("shortcut-cat-v2"));
  assert.equal(saved.win.items.copy.correct,1);
  assert.equal(saved.mac.items.copy.correct,2);
  assert.equal(saved.win.items.paste,undefined);
  const reopened=startApp(true,"#home",Array.from(ui.storage));
  assert.match(reopened.main.innerHTML,/Windows の習得状況/);
});
test("legacy data is retained verbatim and not credited to either OS",()=>{
  const old=JSON.stringify({version:1,items:{copy:{attempts:5,correct:5,streak:5,days:["2026-12-01","2026-12-02"]}}});
  const ui=startApp(true,"#home",[["shortcut-cat-v1",old]]);
  assert.match(ui.main.innerHTML,/旧版の学習記録/);
  ui.click({goPractice:"copy"}); ui.key("c");
  const saved=JSON.parse(ui.storage.get("shortcut-cat-v2"));
  assert.equal(saved.legacy.items.copy.correct,5);
  assert.equal(saved.win.items.copy.correct,1);
  assert.deepEqual(saved.mac.items,{});
  assert.equal(ui.storage.get("shortcut-cat-v1"),old);
});
test("invalid current storage is never overwritten",()=>{
  const ui=startApp(true,"#home",[["shortcut-cat-v2","broken"]]);
  assert.match(ui.main.innerHTML,/上書きを防止/);
  ui.click({goPractice:"copy"}); ui.key("c");
  assert.equal(ui.storage.get("shortcut-cat-v2"),"broken");
});
test("external change to saved profile is not overwritten by a stale tab",()=>{
  const ui=startApp();
  ui.storage.set("shortcut-cat-v2","external");
  ui.click({goPractice:"copy"}); ui.key("c");
  assert.equal(ui.storage.get("shortcut-cat-v2"),"external");
});
test("IME process events never create incorrect answers",()=>{
  const ui=startApp();ui.click({goPractice:"copy"});
  ui.key("x",{keyCode:229});ui.key("x",{isComposing:true});
  assert.equal(ui.storage.get("shortcut-cat-v2"),undefined);
});

test("v1 backup imports only into legacy without replacing OS history",async()=>{
  const ui=startApp();ui.click({goPractice:"copy"});ui.key("c");
  const backup={app:"shortcut-cat",version:1,os:"mac",progress:{version:1,items:{copy:{attempts:9,correct:9}}}};
  ui.handlers["main:change"]({target:{id:"import-file",files:[{size:100,text:async()=>JSON.stringify(backup)}]}});
  await new Promise(resolve=>setImmediate(resolve));
  const saved=JSON.parse(ui.storage.get("shortcut-cat-v2"));
  assert.equal(saved.win.items.copy.correct,1);
  assert.deepEqual(saved.mac.items,{});
  assert.equal(saved.legacy.items.copy.correct,9);
  assert.equal(ui.storage.get("shortcut-cat-os"),"win");
});
test("v2 backup restores both profiles and selection",async()=>{
  const ui=startApp();
  const backup={app:"shortcut-cat",version:2,os:"mac",profiles:{version:2,
    win:core.record(core.initialProgress(),"copy","correct","2026-12-15"),
    mac:core.record(core.initialProgress(),"paste","correct","2026-12-15"),
    legacy:core.initialProgress()}};
  ui.handlers["main:change"]({target:{id:"import-file",files:[{size:100,text:async()=>JSON.stringify(backup)}]}});
  await new Promise(resolve=>setImmediate(resolve));
  const saved=JSON.parse(ui.storage.get("shortcut-cat-v2"));
  assert.equal(saved.win.items.copy.correct,1);
  assert.equal(saved.mac.items.paste.correct,1);
  assert.equal(ui.storage.get("shortcut-cat-os"),"mac");
  assert.match(ui.main.innerHTML,/Mac の習得状況/);
});

test("the summary shows progress, ignores answers and can repeat the same set",()=>{
 const ui=startApp(true,"#skills");ui.click({favorite:"copy"});ui.handlers["main:change"]({target:{id:"skill-filter",value:"favorite"}});
 ui.click({focused:"start"});ui.key("x");ui.key("c");ui.key("Enter",{ctrlKey:false});
 assert.match(ui.main.innerHTML,/習得まで2回中1回/);assert.match(ui.main.innerHTML,/--i:0" class="up"/);
 const before=ui.storage.get("shortcut-cat-v2");
 assert.equal(ui.key("c"),false);assert.equal(ui.key("Enter",{ctrlKey:false,repeat:true}),false);
 assert.equal(ui.storage.get("shortcut-cat-v2"),before);
 ui.click({result:"again"});assert.match(ui.main.innerHTML,/集中練習 1 \/ 1/);
 ui.key("c");ui.key("Enter",{ctrlKey:false});
 assert.match(ui.main.innerHTML,/1つを新しく習得しました/);
 ui.click({result:"back"});assert.match(ui.main.innerHTML,/スキル一覧/);
});
test("leaving the summary or a set never carries it into free practice",()=>{
 const ui=startApp();ui.click({daily:"start"});
 for(let i=0;i<5;i++){ui.click({mark:"practice"});ui.key("Enter",{ctrlKey:false});}
 ui.navigate("practice");
 assert.doesNotMatch(ui.main.innerHTML,/つの操作を練習しました|今日の練習 /);
 assert.match(ui.main.innerHTML,/keycap ask/);assert.doesNotMatch(ui.main.innerHTML,/feedback success/);
 ui.click({practiceField:"files"});
 assert.match(ui.main.innerHTML,/data-practice-field="files" aria-pressed="true"/);
});
test("a missed answer shows the pressed keys, and the hint replaces them",()=>{
 const ui=startApp();ui.click({goPractice:"copy"});ui.key("x");
 assert.match(ui.main.innerHTML,/keycap miss" data-cap="X"/);
 ui.click({hint:"practice"});
 assert.doesNotMatch(ui.main.innerHTML,/keycap miss/);assert.match(ui.main.innerHTML,/data-cap="C"/);
});
test("daily session has five distinct questions and returns home",()=>{
 const ui=startApp();assert.match(ui.main.innerHTML,/5問を練習する/);ui.click({daily:"start"});
 for(let i=1;i<=5;i++){assert.match(ui.main.innerHTML,new RegExp("今日の練習 "+i+" / 5"));ui.click({mark:"practice"});if(i===5)assert.match(ui.main.innerHTML,/練習を終える/);ui.key("Enter",{ctrlKey:false});}
 finishSet(ui,5);
 assert.match(ui.main.innerHTML,/Windows の習得状況/);
 assert.equal(Object.keys(JSON.parse(ui.storage.get("shortcut-cat-v2")).win.items).length,5);
});
test("hint-assisted answers and CAT RUN errors inform reviews",()=>{
 const ui=startApp();ui.click({goPractice:"copy"});ui.click({hint:"practice"});ui.key("c");
 ui.navigate("game");ui.key("q");
 const items=JSON.parse(ui.storage.get("shortcut-cat-v2")).win.items;
 assert.equal(items.copy.recent[0].assisted,true);
 assert.equal(items.copy.recent[1].kind,"wrong");
 ui.navigate("home");assert.match(ui.main.innerHTML,/苦手候補を個別に練習/);
});
test("daily session exits when OS changes",()=>{
 const ui=startApp();ui.click({daily:"start"});ui.osSelect.value="mac";ui.handlers["os:change"]();
 assert.doesNotMatch(ui.main.innerHTML,/今日の練習 1 \/ 5/);
});

test("tree separates mixed evidence from physical and shows review cues",()=>{
 let p=core.initialProgress();
 for(const d of ["2026-12-10","2026-12-10","2026-12-11"])p=core.record(p,"copy","correct",d);
 for(const [k,d] of [["virtual","2026-12-10"],["manual","2026-12-10"],["manual","2026-12-11"],["virtual","2026-12-11"],["manual","2026-12-12"]])p=core.record(p,"copy",k,d);
 const ui=startApp(true,"#tree",[["shortcut-cat-v2",JSON.stringify({version:2,win:p,mac:core.initialProgress(),legacy:core.initialProgress()})]]);
 assert.match(ui.main.innerHTML,/画面・自己確認で熟達/);
 assert.match(ui.main.innerHTML,/✓ 実キーで|画面・自己確認の合計/);
 assert.match(ui.main.innerHTML,/回答方法別の記録/);
 assert.match(ui.main.innerHTML,/復習時期/);
 ui.osSelect.value="mac";ui.handlers["os:change"]();
 assert.doesNotMatch(ui.main.innerHTML,/画面・自己確認で熟達/);
});

test("skill list supports all operations, filters, reset and tree detail",()=>{
 const ui=startApp(true,"#skills");const count=()=> (ui.main.innerHTML.match(/data-skill-id=/g)||[]).length;
 assert.match(ui.main.innerHTML,/スキル一覧/);assert.equal(count(),core.SHORTCUTS.length);
 ui.handlers["main:change"]({target:{id:"skill-category",value:"browser"}});assert.equal(count(),core.SHORTCUTS.filter(x=>x.category==="browser").length);
 ui.handlers["main:change"]({target:{id:"skill-filter",value:"physical"}});assert.match(ui.main.innerHTML,/条件に合うスキルがありません/);
 ui.click({skillReset:"true"});assert.equal(count(),core.SHORTCUTS.length);
 ui.handlers["main:input"]({target:{id:"skill-query",value:"Ctrl+C",selectionStart:6}});assert.equal(count(),1);
 ui.click({skillDetail:"copy"});assert.match(ui.main.innerHTML,/学びの地図/);assert.match(ui.main.innerHTML,/回答方法別の記録/);
 ui.click({view:"skills"});assert.equal(count(),1);
 ui.osSelect.value="mac";ui.handlers["os:change"]();assert.match(ui.main.innerHTML,/条件に合うスキルがありません/);
 assert.equal(ui.storage.get("shortcut-cat-v2"),undefined);
});

test("favorites are OS isolated and survive reload; focused practice returns to filtered list",()=>{
 const ui=startApp(true,"#skills");ui.click({favorite:"copy"});
 assert.deepEqual(JSON.parse(ui.storage.get("shortcut-cat-v2")).win.favorites,["copy"]);
 ui.osSelect.value="mac";ui.handlers["os:change"]();
 ui.handlers["main:change"]({target:{id:"skill-filter",value:"favorite"}});
 assert.match(ui.main.innerHTML,/条件に合うスキルがありません/);
 ui.osSelect.value="win";ui.handlers["os:change"]();
 assert.equal((ui.main.innerHTML.match(/data-skill-id=/g)||[]).length,1);
 ui.click({focused:"start"});
 assert.match(ui.main.innerHTML,/集中練習 1 \/ 1/);
 ui.key("c");ui.key("Enter",{ctrlKey:false});
 finishSet(ui,1);
 assert.match(ui.main.innerHTML,/スキル一覧/);
 assert.equal((ui.main.innerHTML.match(/data-skill-id=/g)||[]).length,1);
 const saved=JSON.parse(ui.storage.get("shortcut-cat-v2"));
 assert.equal(saved.win.items.copy.correct,1);assert.deepEqual(saved.win.favorites,["copy"]);
 const reopened=startApp(true,"#skills",Array.from(ui.storage));
 assert.match(reopened.main.innerHTML,/data-favorite="copy" aria-pressed="true"/);
});
test("favorite write conflict does not overwrite or display unsaved change",()=>{
 const ui=startApp(true,"#skills");ui.storage.set("shortcut-cat-v2","external");
 ui.click({favorite:"copy"});
 assert.equal(ui.storage.get("shortcut-cat-v2"),"external");
 assert.match(ui.main.innerHTML,/data-favorite="copy" aria-pressed="false"/);
});

test("scenario practice applies mock snapshots and stores separate completion only at end",()=>{
 const ui=startApp(true,"#scenarios");
 ui.click({scenario:"duplicate-note"});
 assert.match(ui.main.innerHTML,/模擬作業 1 \/ 3/);
 ui.key("a");assert.match(ui.main.innerHTML,/scenario-selected/);ui.key("Enter",{ctrlKey:false});
 ui.key("c");assert.match(ui.main.innerHTML,/教材内のコピー内容/);ui.key("Enter",{ctrlKey:false});
 ui.key("v");assert.match(ui.main.innerHTML,/複製できました/);
 assert.equal(JSON.parse(ui.storage.get("shortcut-cat-v2")).win.scenarioRuns,undefined);
 ui.key("Enter",{ctrlKey:false});assert.match(ui.main.innerHTML,/模擬作業/);
 const p=JSON.parse(ui.storage.get("shortcut-cat-v2"));assert.equal(p.win.scenarioRuns["duplicate-note"].physical,1);
 assert.equal(p.win.items.copy.correct,1);assert.equal(p.mac.scenarioRuns,undefined);
});
test("leaving a scenario before completion retains answers but never counts completion",()=>{
 const ui=startApp(true,"#scenarios");ui.click({scenario:"move-note"});ui.click({mark:"practice"});
 ui.click({view:"scenarios"});const p=JSON.parse(ui.storage.get("shortcut-cat-v2")).win;
 assert.equal(p.items["select-all"].manual,1);assert.equal(p.scenarioRuns,undefined);
});

const plain={ctrlKey:false,code:""};
const saved=ui=>JSON.parse(ui.storage.get("shortcut-cat-v2"));
test("an editing challenge accepts free keys, counts moves and records apart from skills",()=>{
  const ui=startApp(true,"#edit");
  assert.equal((ui.main.innerHTML.match(/class="edit-card/g)||[]).length,editor.CHALLENGES.length);
  ui.click({edit:"pick-word"});
  assert.match(ui.main.innerHTML,/カーソル：1行目の先頭/);
  assert.equal(ui.key("s"),true);assert.match(ui.main.innerHTML,/ここでは使いません/);
  assert.equal(ui.key("ArrowLeft",plain),true);assert.match(ui.main.innerHTML,/何も変わりませんでした/);assert.match(ui.main.innerHTML,/<b>0手/);
  ui.key("ArrowRight",{code:""});ui.key("ArrowRight",{code:"",shiftKey:true});
  assert.match(ui.main.innerHTML,/できました/);assert.match(ui.main.innerHTML,/2手で仕上げました。目安どおり/);
  const p=saved(ui);
  assert.deepEqual({...p.win.editRuns["pick-word"],lastDay:""},{runs:1,physical:1,best:2,lastDay:""});
  assert.deepEqual(p.win.items,{});assert.equal(p.mac.editRuns,undefined);
  ui.key("Enter",plain);assert.match(ui.main.innerHTML,/重なった単語を消す/);
});
test("looking at the sample or using on-screen buttons is not a keyboard-only result",()=>{
  const ui=startApp(true,"#edit");
  ui.click({edit:"clear-line"});ui.click({editHint:"true"});assert.match(ui.main.innerHTML,/手順の例/);
  ui.key("End",{...plain,shiftKey:true});ui.key("Backspace",plain);
  let r=saved(ui).win.editRuns["clear-line"];assert.equal(r.physical,0);assert.equal(r.best,0);
  ui.click({editRestart:"true"});assert.doesNotMatch(ui.main.innerHTML,/手順の例<\/h2>/);
  ui.click({editOp:"select-line-end"});ui.click({editOp:"backspace"});
  r=saved(ui).win.editRuns["clear-line"];assert.equal(r.runs,2);assert.equal(r.physical,0);assert.equal(r.best,2);
});
test("changing the system restarts the challenge, and leaving it frees the keys",()=>{
  const ui=startApp(true,"#edit");
  ui.click({edit:"paste-end"});ui.key("End",plain);assert.match(ui.main.innerHTML,/<b>1手/);
  ui.osSelect.value="mac";ui.handlers["os:change"]();assert.match(ui.main.innerHTML,/<b>0手/);
  ui.key("ArrowRight",{...plain,metaKey:true});ui.key("v",{ctrlKey:false,metaKey:true});
  assert.equal(saved(ui).mac.editRuns["paste-end"].best,2);
  ui.navigate("home");assert.equal(ui.key("End",plain),false);
});
test("a skill on the map links to the challenges that use it",()=>{
  const ui=startApp(true,"#tree");ui.click({node:"copy"});
  assert.match(ui.main.innerHTML,/data-edit="copy-line"/);
});

const check=ui=>JSON.parse(ui.storage.get("shortcut-cat-keycheck")||"null");
test("the key check records what reaches the page and never touches learning records",()=>{
  const ui=startApp(true,"#check");
  assert.match(ui.main.innerHTML,/Ctrl \+ C を押してください/);
  assert.equal(ui.key("j"),true);assert.match(ui.main.innerHTML,/届いたのは Ctrl \+ J です/);assert.equal(check(ui),null);
  assert.equal(ui.key("c"),true);assert.equal(check(ui).win["Ctrl+C"],"ok");
  assert.match(ui.main.innerHTML,/Ctrl \+ C が届きました/);
  ui.click({check:"undo"});assert.equal(check(ui).win["Ctrl+C"],"no");
  assert.equal(ui.storage.has("shortcut-cat-v2"),false);
  ui.click({check:"reset"});assert.deepEqual(check(ui).win,{});
});
test("a key that did not react is answered on screen, on that system only",()=>{
  const ui=startApp(true,"#check");
  ui.click({check:"no"});assert.equal(check(ui).win["Ctrl+C"],"no");
  ui.navigate("library");ui.click({goPractice:"copy"});
  assert.match(ui.main.innerHTML,/この端末では反応しなかったキー/);assert.match(ui.main.innerHTML,/virtual-board/);
  ui.osSelect.value="mac";ui.handlers["os:change"]();assert.doesNotMatch(ui.main.innerHTML,/virtual-board/);
  const again=startApp(true,"#check",[["shortcut-cat-keycheck",JSON.stringify({win:{"Ctrl+C":"ok","Ctrl+V":"broken","x":"no"}})]]);
  assert.match(again.main.innerHTML,/<span>1 \/ \d+<\/span>/);assert.match(again.main.innerHTML,/Ctrl \+ V を押してください/);
  assert.doesNotThrow(()=>startApp(true,"#check",[["shortcut-cat-keycheck","{broken"]]));
});
test("keys Safari keeps on a Mac start on screen until the key check hears them",()=>{
  const safari={navigator:{vendor:"Apple Computer, Inc."}},mac=["shortcut-cat-os","mac"];
  const open=(id,seed,extra)=>{const ui=startApp(true,"#library",seed,extra);ui.click({goPractice:id});return ui.main.innerHTML;};
  assert.match(open("reload",[mac],safari),/Safari ではページに届かないことがあるキー/);assert.match(open("reload",[mac],safari),/virtual-board/);
  assert.doesNotMatch(open("copy",[mac],safari),/virtual-board/);
  assert.doesNotMatch(open("reload",[mac]),/virtual-board/);
  assert.doesNotMatch(open("reload",[],safari),/virtual-board/);
  assert.doesNotMatch(open("reload",[mac,["shortcut-cat-keycheck",JSON.stringify({mac:{"⌘+R":"ok"}})]],safari),/virtual-board/);
});
test("every key the page expects can be checked once",()=>{
  for(const os of ["win","mac"]){
    const ui=startApp(true,"#check",[["shortcut-cat-os",os]]);
    const wanted=new Set(core.SHORTCUTS.filter(x=>core.practiceMode(x,false,os)==="physical").map(x=>core.comboFor(x,os)));
    assert.equal(ui.main.innerHTML.match(/data-check-at=/g).length,wanted.size);
    for(let i=0;i<wanted.size;i++)ui.click({check:"no"});
    assert.match(ui.main.innerHTML,/すべて確かめました/);
  }
});
test("the back button returns to the previous screen and closes an opened challenge",()=>{
  const ui=startApp(true,"#home");
  ui.navigate("tree");ui.navigate("library");assert.deepEqual([...ui.history.steps],["#home","#tree"]);
  ui.location.hash="#tree";ui.handlers["window:popstate"]();assert.match(ui.main.innerHTML,/map-view/);
  assert.equal(ui.history.steps.length,2,"going back adds no step");
  ui.location.hash="";ui.handlers["window:popstate"]();assert.match(ui.main.innerHTML,/review-panel/);
  ui.location.hash="#edit";ui.handlers["window:popstate"]();ui.click({edit:"pick-word"});assert.match(ui.main.innerHTML,/edit-stage/);
  ui.handlers["window:popstate"]();assert.doesNotMatch(ui.main.innerHTML,/edit-stage/);
});
