"use strict";
(() => {
  const core = window.ShortcutCatCore;
  const skillMap = window.ShortcutCatMap;
  const keyboard = window.ShortcutCatKeyboard;
  const editor = window.ShortcutCatEditor;
  const ui = window.ShortcutCatUI;
  if (!core || !skillMap || !keyboard || !editor || !ui) throw new Error("Shortcut Cat curriculum is unavailable");
  const { CATEGORIES, SHORTCUTS, BY_ID, matchesShortcut, matchesVirtual, practiceMode, initialProgress, safeProgress, record, level, chooseNext, reviewInfo, reviewPlan, skillEvidence, skillList, SKILL_FILTERS, SKILL_SORTS, toggleFavorite, focusedQueue, SCENARIOS, SCENARIO_BY_ID, scenarioSnapshot, scenarioCompletion, recordEdit, comboFor, keyLabel, isAnswerAttempt, describeKeys, isOpen, nextSkills, relatedSkills } = core;
  const VIEWS = ["home", "tree", "keyboard", "skills", "practice", "game", "scenarios", "edit", "library", "guide", "check"]; // left to right, so screens slide the right way
  const TAB = { keyboard: "tree", skills: "tree", game: "practice", edit: "scenarios", check: "guide" }; // which main tab a screen belongs to
  const LEGACY_STORAGE = "shortcut-cat-v1";
  const STORAGE = "shortcut-cat-v2";
  let progressReadError = false;
  let lastStoredProgress = null;
  let profiles = readProfiles();
  const SHARE_URL = "https://moyashimisosoup.github.io/shortcut-cat/";
  let installEvent = null;
  const OS_STORAGE = "shortcut-cat-os";
  const LAYOUT_STORAGE = "shortcut-cat-layout";
  const CHECK_STORAGE = "shortcut-cat-keycheck"; // which keys reach this browser; about the device, so not part of a backup
  const main = document.getElementById("app-content");
  const osSelect = document.getElementById("os-switch");
  const toast = document.getElementById("toast");
  const levels = ["未学習", "練習中", "習得", "熟達"];
  const state = {
    os: readOS() || "win",
    osChosen: Boolean(readOS()),
    offlineStatus:"checking",
    catMotion: "",
    catMotionToken: 0,
    view: VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "home",
    progress: profiles[readOS() || "win"],
    category: "basic",
    selected: "copy", mapView: {},
    keyLayout: readLayout(), keyId: "C",
    question: "copy",
    practiceCategory: "basic",
    dailyQueue: [], dailyIndex: 0, queueOrigin:"home", scenarioId:"", scenarioAnswers:[], edit: null,
    checkAt: "", checkNote: "", checkLast: "",
    setLog: [], startLevel: 0, result: null, missed: "", focusAfter: "",
    search: "",
    skillQuery: "", skillCategory: "all", skillFilter: "all", skillSort:"curriculum", skillLimit:5,
    hint: false,
    done: false,
    feedback: "",
    feedbackType: "",
    gameStep: 0,
    gameQuestion: "copy",
    gameHint: false,
    gameFeedback: "",
    gameJump: false,
    gameMotionToken: 0,
    keyboardLocked: false,
    keyboardPending: false,
    keyboardGeneration: 0,
    virtualKeys: [],
    captureEnabled: true
  };
  const map = skillMap.layout(core);
  let mountedMap = null;
  let moving = false, painted = "";
  const icon = ui.icon;
  const checks = readChecks();
  // How a skill is answered here. A key that did not react in the key check is answered on screen.
  // Safari 27.2 on a Mac never passed these to the page (tests/safari-smoke.cjs), so they start on screen until the key check hears them.
  const SAFARI_KEEPS = typeof navigator !== "undefined" && /^Apple/.test(navigator.vendor || "") ? ["⌘+O", "⌘+L", "⌘+R", "⌘+1", "⌘+2", "⌘+5", "⌘+9"] : [];
  const kept = item => state.os === "mac" && !checks.mac[keysFor(item)] && SAFARI_KEEPS.includes(keysFor(item));
  const unheard = item => checks[state.os][keysFor(item)] === "no" || kept(item);
  const modeOf = (item, locked = false) => !locked && unheard(item) ? "virtual" : practiceMode(item, locked, state.os);
  const gamePool = () => SHORTCUTS.filter(item => modeOf(item) === "physical");
  osSelect.value = state.os;

  function readOS() {
    try { const value = localStorage.getItem(OS_STORAGE); return ["win","mac"].includes(value) ? value : null; } catch { return null; }
  }
  function readLayout() {
    try { const value = localStorage.getItem(LAYOUT_STORAGE); return keyboard.LAYOUTS.includes(value) ? value : "jis"; } catch { return "jis"; }
  }
  function readChecks() {
    const result = { win: {}, mac: {} };
    try {
      const saved = JSON.parse(localStorage.getItem(CHECK_STORAGE) || "null");
      for (const os of ["win", "mac"]) for (const item of SHORTCUTS) {
        const combo = comboFor(item, os), value = saved?.[os]?.[combo];
        if (value === "ok" || value === "no") result[os][combo] = value;
      }
    } catch {}
    return result;
  }
  function selectOS(os) {
    if (!["win","mac"].includes(os)) return;
    const changed = state.os !== os, first = !state.osChosen;
    safeUnlock();
    state.os = os; state.osChosen = true; osSelect.value = os;
    state.captureEnabled = true; state.virtualKeys = []; state.missed = "";
    if (changed) {
      state.progress = profiles[os];
      state.dailyQueue = []; state.dailyIndex = 0; state.setLog = []; state.result = null;
      if (state.edit) state.edit = newEdit(state.edit.id);
      state.done = false; state.hint = false; state.feedback = ""; state.feedbackType = ""; state.catMotion = ""; state.catMotionToken++;
      state.gameStep = 0; state.gameHint = false; state.gameFeedback = ""; state.gameJump = false; state.gameMotionToken++;
      state.gameQuestion = chooseNext(gamePool(), state.progress)?.id || "copy";
    }
    try { localStorage.setItem(OS_STORAGE, os); } catch {}
    if (first) travel("forward"); else render();
  }
  function renderOSChoice() {
    const choice = (id, name, combo) => '<button class="btn secondary os-choice" data-os-choice="' + id + '"><strong>' + name + '</strong>' + keycaps(combo) + '</button>';
    return '<section class="panel os-onboarding">' + catImage("onboard-cat page-cat","idle") +
      '<h1>どちらを学びますか？</h1><p>いつも使うパソコンを選んでください。あとでいつでも変更できます。</p>' +
      '<div class="os-options">' + choice("win", "Windows", "Ctrl+C") + choice("mac", "Mac", "⌘+C") + '</div></section>';
  }
  function playPracticeMotion(pose) {
    state.catMotion = pose;
    const token = ++state.catMotionToken;
    window.setTimeout(() => {
      if (token !== state.catMotionToken) return;
      state.catMotion = "";
      if (state.view === "practice") {
        const cat = document.querySelector(".practice-cat");
        if (cat) cat.outerHTML = catImage("practice-cat page-cat","idle");
      }
    }, 850);
  }
  function validProgress(value) {
    return Boolean(value && value.version === 1 && value.items && typeof value.items === "object" && !Array.isArray(value.items));
  }
  function validProfiles(value) {
    return Boolean(value && value.version === 2 && ["win", "mac", "legacy"].every(key => validProgress(value[key])));
  }
  function cleanProfiles(value) {
    return { version: 2, win: safeProgress(value.win), mac: safeProgress(value.mac), legacy: safeProgress(value.legacy) };
  }
  function emptyProfiles() {
    return { version: 2, win: initialProgress(), mac: initialProgress(), legacy: initialProgress() };
  }
  function readProfiles() {
    try {
      lastStoredProgress = localStorage.getItem(STORAGE);
      if (lastStoredProgress !== null) {
        const saved = JSON.parse(lastStoredProgress);
        if (!validProfiles(saved)) throw new Error("invalid v2");
        return cleanProfiles(saved);
      }
      const result = emptyProfiles();
      const old = localStorage.getItem(LEGACY_STORAGE);
      if (old !== null) {
        const legacy = JSON.parse(old);
        if (!validProgress(legacy)) throw new Error("invalid v1");
        result.legacy = safeProgress(legacy);
      }
      return result;
    } catch {
      progressReadError = true;
      return emptyProfiles();
    }
  }
  function saveProfiles(candidate) {
    try {
      if (progressReadError || localStorage.getItem(STORAGE) !== lastStoredProgress) {
        flash("既存記録を保護するため保存を停止しました。JSON保存後にページを開き直してください。");
        return false;
      }
      const serialized = JSON.stringify(candidate);
      localStorage.setItem(STORAGE, serialized);
      lastStoredProgress = serialized;
      return true;
    } catch { flash("この端末では学習履歴を保存できません。"); return false; }
  }
  function persist() {
    profiles[state.os] = state.progress;
    return saveProfiles(profiles);
  }
  function legacySummary() {
    const items = Object.entries(profiles.legacy.items).filter(([id, s]) => Object.hasOwn(BY_ID, id) && s.attempts > 0);
    if (!items.length) return "";
    return '<details><summary>旧版の学習記録（OS不明・' + items.length + '操作）</summary><p>旧版はOSを区別していません。記録は保存・出力できますが、新しいOS別の習熟度には加えません。</p><ul>' +
      items.map(([id, s]) => '<li>' + escapeHtml(BY_ID[id].title) + '：' + s.attempts + '回（実キー正解 ' + s.correct + '、画面入力 ' + s.virtual + '、自己確認 ' + s.manual + '）</li>').join("") + '</ul></details>';
  }
  function localDay() {
    const date = new Date();
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" +
      String(date.getDate()).padStart(2, "0");
  }
  function progressFor(item) { return level(state.progress, item.id); }
  function statistics() {
    const counts = [0, 0, 0, 0];
    SHORTCUTS.forEach(item => { counts[progressFor(item)]++; });
    const physical = SHORTCUTS.filter(item => skillEvidence(state.progress,item.id).physical>=2).length;
    return { counts, started: counts[1] + counts[2] + counts[3], learned: counts[2] + counts[3], physical };
  }
  function flash(message) {
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(flash.timer);
    flash.timer = window.setTimeout(() => toast.classList.remove("show"), 2200);
  }
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }
  function keysFor(item) { return comboFor(item, state.os); }
  function keycaps(combo, extra = "") {
    return '<div class="key-group ' + extra + '" role="img" aria-label="' + escapeHtml(combo.split("+").map(keyLabel).join(" + ")) + '">' + caps(combo.split("+")) + "</div>";
  }
  const caps = (parts, extra = "") => parts.map((part, i) =>
    (i ? '<span class="key-plus" aria-hidden="true">+</span>' : "") +
    '<kbd class="keycap ' + extra + '" data-cap="' + escapeHtml(part) + '">' + escapeHtml(keyLabel(part)) + "</kbd>").join("");
  // Three lamps: practising, learned, mastered.
  const pips = lv => '<span class="pips" aria-hidden="true">' + [1, 2, 3].map(i => '<i' + (i <= lv ? ' class="on"' : '') + '></i>').join("") + '</span>';
  // How many correct answers are still needed, as stamps to fill. fresh = the last one was earned just now.
  function stamps(item, fresh = false) {
    const e = skillEvidence(state.progress, item.id), real = modeOf(item) === "physical";
    const lv = real ? e.physical : e.alternative, goal = lv < 2 ? 2 : 5;
    if (lv === 3) return "";
    const have = Math.min(goal, real ? e.own : lv < 2 ? e.ownVirtual : e.ownVirtual + e.manual);
    return '<span class="stamps" role="img" aria-label="' + (lv < 2 ? "習得" : "熟達") + 'まで' + goal + '回中' + have + '回"><small>' + (lv < 2 ? "習得" : "熟達") + 'まで</small>' +
      Array.from({ length: goal }, (_, i) => '<i class="' + (i < have ? "on" : "") + (fresh && i === have - 1 ? " fresh" : "") + '"></i>').join("") + '</span>';
  }
  function alternativeLabel(kind) {
    return kind==="mixed"?"画面・自己確認":kind==="virtual"?"画面入力":"自己確認";
  }
  function status(item) {
    const e=skillEvidence(state.progress,item.id), x=e.level;
    const method=x>=2?(e.physical>=x?"physical":"alternative"):"";
    const label=x<2?levels[x]:method==="physical"?"実キーで"+levels[x]:alternativeLabel(e.kind)+"で"+levels[x];
    return '<span class="badge skill-status '+(method==="physical"?"done evidence-physical":method==="alternative"?"evidence-alternative":x===1?"mid":"")+'">'+
      pips(x)+(method==="physical"?"✓ ":method==="alternative"?"◇ ":"")+label+"</span>";
  }
  function reviewBadge(item) {
    const info=reviewInfo(state.progress,item.id,localDay());
    if(info.state==="new")return "";
    if(info.state==="due")return '<span class="review-mark">'+(info.weak?"↻ 苦手候補":"↻ 復習時期")+'</span>';
    return info.weak?'<span class="review-mark">↻ 苦手候補</span>':"";
  }
  // What the learner still needs, counted the way this skill is normally answered.
  function nextStep(item) {
    const e=skillEvidence(state.progress,item.id),real=modeOf(item)==="physical";
    const own=real?e.own:e.ownVirtual,days=real?e.days:e.otherDays,lv=real?e.physical:e.alternative;
    if(lv<2)return "答えを見ずにあと"+Math.max(1,2-own)+"回正解すると習得です。";
    const done=real?own:own+e.manual;
    if(lv===2)return done<5?"答えを見ずにあと"+(5-done)+"回、合わせて3日以上に分けて正解すると熟達です。":days<3?"別の日にあと"+(3-days)+"日正解すると熟達です。":"続けて正解すると熟達です。";
    return "熟達しました。復習の時期に確かめましょう。";
  }
  function evidenceDetails(item) {
    const e=skillEvidence(state.progress,item.id), info=reviewInfo(state.progress,item.id,localDay());
    const s=state.progress.items[item.id];
    const recent=s?.recent||[];
    const assessed=recent.filter(x=>x.kind==="correct"||x.kind==="virtual");
    const assisted=assessed.filter(x=>x.assisted).length;
    const when=info.state==="new"?"まだ練習していません":info.state==="due"?"今日、復習できます":"次回の目安："+info.due;
    return '<section class="skill-evidence" aria-label="回答方法別の記録"><h3>どの方法で覚えた？</h3>'+
      '<div class="evidence-grid">'+[
        ["実キー正解",e.correct,e.physical?levels[e.physical]:"記録なし"],
        ["画面入力正解",e.virtual,""],
        ["自己確認",e.manual,""]
      ].map(([label,count,note])=>'<div><small>'+label+'</small><b>'+count+'<small> 回</small></b>'+(note?'<small>'+note+'</small>':'')+'</div>').join("")+'</div>'+
      (e.alternative?'<p class="evidence-note">'+alternativeLabel(e.kind)+'の合計：'+levels[e.alternative]+'</p>':'')+
      '<p class="evidence-note">'+nextStep(item)+'</p><p class="evidence-note">'+escapeHtml(when)+(info.weak?" · 苦手候補":"")+'</p>'+
      (assessed.length?'<p class="evidence-note">直近の判定正解 '+assessed.length+'回中、答えを見た回答 '+assisted+'回</p>':'')+
      '<details><summary>記録の読み方</summary><p>実キー正解はアプリがキーを検知した回数です。答えを見た正解も回数に含みますが、習得と熟達の判定には数えません。実際のアプリで操作できたことを保証しません。画面入力と自己確認は実キー正解に加えません。古い記録では、直近8回より前に答えを見たかどうかが分からないため、見ていないものとして数えます。</p></details></section>';
  }
  // Change key to replay a one-shot pose.
  function catImage(extraClass = "", pose = "idle", key = "") {
    const allowed = ["idle","blink","happy","confused","walk","jump"];
    const safe = allowed.includes(pose) ? pose : "idle";
    return '<span class="pixel-cat c08-sprite c08-' + safe + ' ' + extraClass + '" data-m="' + safe + key + '" role="img" aria-label="小さなドット絵のネコ">' +
      '<img src="./assets/cat-c08.png" width="24" height="24" alt=""></span>';
  }
  function heading(title, lead) {
    return '<div class="page-intro"><h1>' + title + "</h1><p>" + lead + "</p></div>";
  }
  const fieldOf = item => CATEGORIES.find(c => c.id === item.category);
  const fieldIcon = id => icon(id) || escapeHtml(CATEGORIES.find(c => c.id === id)?.icon || "");
  // One choice out of a few. The white key slides to the chosen one.
  function segmented(label, pairs, active, attr = "view") {
    const at = pairs.findIndex(pair => pair[0] === active);
    return '<div class="skill-view-switch seg' + (attr === "view" ? " seg-page" : "") + '" role="group" aria-label="' + label + '" style="--n:' + pairs.length + '">' +
      '<span class="seg-thumb" aria-hidden="true" style="transform:translateX(' + at * 100 + '%)"></span>' + pairs.map(([id, text]) =>
        '<button type="button" class="seg-btn" data-' + attr + '="' + id + '" aria-pressed="' + (id === active) + '">' + text + '</button>').join("") + '</div>';
  }
  // Today's set, shown as stepping stones: what comes, and why.
  function todayPanel(started) {
    const info=SHORTCUTS.map(item=>({item,...reviewInfo(state.progress,item.id,localDay())}));
    const due=info.filter(x=>x.state==="due"), weak=info.filter(x=>x.weak);
    const plan=reviewPlan(SHORTCUTS,state.progress,localDay());
    const next=info.filter(x=>x.state==="later").map(x=>x.due).sort()[0];
    const say=!started?"はじめまして。まずは、この"+plan.length+"つから始めましょう。":due.length?"復習の時期が"+due.length+"件あります。忘れないうちに押してみましょう。":
      plan.length?"復習は済んでいます。新しい操作に進みましょう。":"今日の復習は済みました。"+(next?"次回の目安は"+escapeHtml(next)+"です。":"");
    const stones=plan.map(x=>'<li class="stone '+(x.state==="new"?"new":x.weak?"weak":"due")+'"><span class="stone-top">'+icon(x.state==="new"?"spark":"again")+'</span><b>'+escapeHtml(x.item.title)+'</b><small>'+(x.state==="new"?"はじめて":x.weak?"苦手":"復習")+'</small></li>').join("");
    return '<section class="today review-panel" aria-label="今日の練習"><div class="today-say">'+catImage("today-cat page-cat","idle")+'<p class="bubble">'+say+'</p></div>'+
      '<h1>今日の練習</h1>'+
      (plan.length?'<ol class="stones">'+stones+'</ol><button class="btn big" data-daily="start">'+plan.length+'問を練習する <span aria-hidden="true">→</span></button>':
        '<button class="btn big" data-view="tree">地図から選んで練習する <span aria-hidden="true">→</span></button>')+
      (weak.length?'<div class="review-weak"><strong>苦手候補を個別に練習</strong>'+weak.slice(0,5).map(x=>'<button class="chip" data-go-practice="'+x.item.id+'">'+escapeHtml(x.item.title)+'</button>').join("")+'</div>':'')+
      (started?'<details><summary>出題の決め方</summary><p>復習の時期が来た操作を先に、分野をまたいで最大5問を出します。最近8回の回答を参考に、誤答・答えを見た回答・自己確認は早め、定着した操作は1・3・7日を目安に出題します。</p></details>':
        '<button class="text-link" data-view="guide">使い方を見る</button>')+'</section>';
  }
  // Small pictures of what happens on each screen, so a choice needs no reading.
  const ART = {
    tree: '<span class="art art-tree"><svg viewBox="0 0 120 64" aria-hidden="true"><path d="M60 54L28 34M60 54V30M60 54l32-20M28 34L16 12M28 34l14-22M92 34l12-22"/><g><rect x="51" y="45" width="18" height="16" rx="5" class="on"/><rect x="19" y="26" width="18" height="16" rx="5" class="on"/><rect x="51" y="22" width="18" height="16" rx="5" class="on"/><rect x="83" y="26" width="18" height="16" rx="5"/><rect x="8" y="4" width="16" height="14" rx="5"/><rect x="34" y="4" width="16" height="14" rx="5"/><rect x="96" y="4" width="16" height="14" rx="5"/></g></svg></span>',
    scenarios: '<span class="art art-chain"><i>1</i><i>2</i><i>3</i></span>',
    edit: '<span class="art art-edit"><span>みかん <em>りんご</em><i class="edit-caret"></i> ぶどう</span></span>'
  };
  function choices() {
    const card = (view, title, text, art) => '<button class="choice" data-view="' + view + '">' + art + '<b>' + title + '</b><small>' + text + '</small></button>';
    return '<div class="section-heading"><h2>ほかの練習を選ぶ</h2></div><div class="choices">' +
      card("tree", "スキルツリー", "地図から、覚えたい操作を選びます。", ART.tree) +
      card("scenarios", "模擬作業", "いくつかの操作を、順番につなげます。", ART.scenarios) +
      card("edit", "編集チャレンジ", "文章を、キーだけで直します。", ART.edit) +
      card("game", "CAT RUN", "5問正解すると、ネコがゴールします。", '<span class="art art-run">' + catImage("", "idle") + '<i class="flag"></i></span>') + '</div>';
  }
  function renderHome() {
    const s = statistics(), all = SHORTCUTS.length;
    return todayPanel(s.started > 0) + choices() +
      '<div class="section-heading"><h2>' + (state.os === "mac" ? "Mac" : "Windows") + ' の習得状況</h2><button class="text-link" data-view="skills">すべての操作を見る</button></div>' +
      '<section class="panel growth" aria-label="習得状況"><p class="growth-count"><b>' + s.learned + '</b> / ' + all + ' <small>習得した操作（うち実キーで習得 ' + s.physical + '）</small></p>' +
      '<div class="growth-bar" aria-hidden="true">' + [3, 2, 1].map(lv => s.counts[lv] ? '<i class="lv' + lv + '" style="width:' + s.counts[lv] / all * 100 + '%"></i>' : "").join("") + '</div>' +
      '<div class="growth-key">' + [3, 2, 1, 0].map(lv => '<span>' + pips(lv) + levels[lv] + ' <b>' + s.counts[lv] + '</b></span>').join("") + '</div></section>' +
      '<section class="fields" aria-label="分野">' + CATEGORIES.map(cat => {
        const group = SHORTCUTS.filter(x => x.category === cat.id), mastered = group.filter(x => progressFor(x) >= 2).length;
        return '<button class="field" data-category="' + cat.id + '"><span class="ring" style="--done:' + Math.round(mastered / group.length * 100) + '%">' + fieldIcon(cat.id) + '</span>' +
          '<span><b>' + cat.label + '</b><small>' + cat.description + '</small></span><span class="field-count">' + mastered + '<small> / ' + group.length + '</small></span></button>';
      }).join("") + "</section>" + legacySummary();
  }
  const skillViewSwitch = active => segmented("スキルの表示方法", [["tree","スキルツリー"],["keyboard","キーボード"],["skills","スキル一覧"]], active);
  function skillLimit() { return state.skillLimit==="all"?Infinity:Number(state.skillLimit); }
  function currentSkillList() {
    return skillList(state.progress,state.os,localDay(),{category:state.skillCategory,filter:state.skillFilter,query:state.skillQuery,sort:state.skillSort});
  }
  function favoriteButton(item) {
    const selected=(state.progress.favorites||[]).includes(item.id);
    return '<button class="btn secondary small favorite-btn" data-favorite="'+item.id+'" aria-pressed="'+selected+'" aria-label="'+escapeHtml(item.title)+(selected?'のお気に入りを解除':'をお気に入りに追加')+'">'+(selected?'★ 登録済み':'☆ 覚えたい')+'</button>';
  }
  function changeFavorite(id) {
    if(!Object.hasOwn(BY_ID,id))return;
    const candidate=toggleFavorite(state.progress,id);
    const next={...profiles,[state.os]:candidate};
    if(!saveProfiles(next))return;
    profiles=next;state.progress=candidate;
    render();document.querySelector('[data-favorite="'+id+'"]')?.focus({preventScroll:true});
  }
  function renderSkillList() {
    const today=localDay(),all=SHORTCUTS.length;
    const filters=[["all","すべて"],["new","未学習"],["learning","練習中"],["learned","習得・熟達"],["physical","実キー習得"],["alternate","画面・自己確認で習得"],["due","復習時期"],["weak","苦手候補"],["favorite","お気に入り"]];
    const categories=[["all","全分野"],...CATEGORIES.map(c=>[c.id,c.label])];
    const options=(pairs,current)=>pairs.map(([key,label])=>'<option value="'+key+'"'+(key===current?" selected":"")+'>'+escapeHtml(label)+'</option>').join("");
    const items=currentSkillList();
    const rows=items.map(item=>{
      const review=reviewInfo(state.progress,item.id,today);
      return '<article class="skill-list-row" data-skill-id="'+item.id+'"><div class="skill-list-name"><small>'+escapeHtml(CATEGORIES.find(c=>c.id===item.category)?.label)+'</small><h3>'+escapeHtml(item.title)+'</h3><span class="skill-tags">'+status(item)+reviewBadge(item)+'</span></div>'+
        '<div class="skill-list-keys">'+keycaps(keysFor(item))+'</div>'+
        '<div class="skill-list-review"><small>復習の目安</small><span>'+escapeHtml(review.state==="new"?"未学習":review.state==="due"?"今日":review.due||"未設定")+'</span></div>'+
        '<div class="skill-list-actions">'+favoriteButton(item)+'<button class="btn secondary small" data-skill-detail="'+item.id+'">ツリーで見る</button><button class="btn small" data-go-practice="'+item.id+'">練習</button></div></article>';
    }).join("");
    return '<div class="map-head">'+heading("スキル一覧","操作名・キー・習熟度から探して、まとめて練習できます。")+skillViewSwitch("skills")+'</div>'+
      '<section class="panel skill-list-controls" aria-label="スキル一覧の絞り込み">'+
      '<label for="skill-query">検索<input id="skill-query" type="text" class="search-bar" autocomplete="off" placeholder="コピー / '+(state.os==="mac"?"⌘+C":"Ctrl+C")+'" value="'+escapeHtml(state.skillQuery)+'"></label>'+
      '<label for="skill-category">分野<select id="skill-category">'+options(categories,state.skillCategory)+'</select></label>'+
      '<label for="skill-filter">学習状況<select id="skill-filter">'+options(filters,state.skillFilter)+'</select></label>'+
      '<label for="skill-sort">並べ替え<select id="skill-sort">'+options([["curriculum","学習順"],["level","未習得から"],["weak","苦手優先"],["due","復習日が近い順"]],state.skillSort)+'</select></label>'+
      '<button class="btn secondary small" data-skill-reset="true">絞り込み解除</button></section>'+
      '<section class="panel focused-controls" aria-label="一覧から連続練習"><div><h3>選んだ操作をまとめて練習</h3><p>表示順の先頭から、重複なしで出題。途中で終了しても回答済みの記録は残ります。</p></div>'+
      '<label for="skill-limit">問題数<select id="skill-limit">'+options([["5","5問"],["10","10問"],["all","すべて"]],String(state.skillLimit))+'</select></label>'+
      '<button class="btn" data-focused="start"'+(items.length?'':' disabled')+'>'+focusedQueue(items,skillLimit()).length+'問を連続練習 →</button></section>'+
      '<div class="section-heading"><h2>'+(state.os==="mac"?"Mac":"Windows")+' のスキル</h2><span role="status" aria-live="polite" class="badge">'+items.length+' / '+all+' 件表示</span></div>'+
      '<div class="tree-legend"><span>✓ 実キー</span><span>◇ 画面・自己確認</span><span>↻ 復習・苦手</span></div>'+
      '<section class="skill-list" aria-label="学習状況一覧">'+(rows||'<p class="panel empty">条件に合うスキルがありません。絞り込みを変更してください。</p>')+'</section>'+
      '<p class="notice">学習状況の条件は重複することがあります。操作を調べる場合は、<button class="text-link" data-view="library">ショートカット辞典</button>も使えます。</p>';
  }
  // Everything the map and the panel need to know about one node: skill, field, simulated task or the start.
  function nodeInfo(id) {
    const n = map.byId[id];
    if (!n) return null;
    if (n.kind === "skill") {
      const item = BY_ID[id], lv = progressFor(item);
      return { ...n, item, title: item.title, level: lv, open: isOpen(state.progress, item), review: reviewInfo(state.progress, id, localDay()), evidence: skillEvidence(state.progress, id) };
    }
    if (n.kind === "scenario") {
      const s = SCENARIO_BY_ID[id.slice(9)], run = state.progress.scenarioRuns?.[s.id];
      return { ...n, scenario: s, run, title: s.title, level: run ? (run.physical ? 3 : 2) : 0, open: s.steps.every(x => progressFor(BY_ID[x]) >= 2) };
    }
    const items = n.kind === "hub" ? SHORTCUTS.filter(x => x.category === n.category) : SHORTCUTS;
    const learned = items.filter(x => progressFor(x) >= 2).length;
    return { ...n, items, learned, field: CATEGORIES.find(c => c.id === n.category), level: learned === items.length ? 3 : 0, open: true };
  }
  function mapNode(n) {
    const x = nodeInfo(n.id), chosen = state.selected === n.id;
    const place = ' style="left:' + n.x + "px;top:" + n.y + 'px"';
    if (n.kind === "start") return '<div class="map-start"' + place + '><b>' + x.learned + '</b><small>/ ' + x.items.length + '</small></div>';
    const base = "map-node " + n.kind + " lv" + x.level + (x.open ? " open" : "") + (chosen ? " selected" : "");
    const attrs = ' data-node="' + n.id + '" aria-pressed="' + chosen + '" tabindex="' + (chosen ? 0 : -1) + '"' + place;
    if (n.kind === "hub") return '<button type="button" class="' + base + '"' + attrs + ' aria-label="' + x.field.label + '、' + x.items.length + '個中' + x.learned + '個を習得">' +
      '<span class="map-key" style="--done:' + Math.round(x.learned / x.items.length * 100) + '%"><b>' + fieldIcon(n.category) + '</b></span><span class="map-name">' + x.field.label + '<small>' + x.learned + ' / ' + x.items.length + '</small></span></button>';
    if (n.kind === "scenario") return '<button type="button" class="' + base + '"' + attrs + ' aria-label="模擬作業、' + escapeHtml(x.title) + (x.run ? '、完了' + x.run.runs + '回' : '、未実施') + '">' +
      '<span class="map-key"><b>' + (x.run ? "✓" : x.scenario.steps.length) + '</b></span><span class="map-name">' + escapeHtml(x.title) + '</span></button>';
    const parts = keysFor(x.item).split("+"), main = keyLabel(parts.pop());
    const mods = parts.map(p => ({ Shift: "⇧", Option: "⌥" })[p] || p).join(" ");
    const mark = x.review.state === "due" && x.level ? "↻" : x.level >= 2 && x.evidence.physical < x.level ? "◇" : x.level === 3 ? "★" : x.level === 2 ? "✓" : "";
    return '<button type="button" class="' + base + '"' + attrs + ' aria-label="' + x.title + '、' + escapeHtml(keysFor(x.item).split("+").map(keyLabel).join(" + ")) + '、' + levels[x.level] + (x.level < 2 && x.open ? '、おすすめ' : '') + (mark === "↻" ? '、復習時期' : '') + '">' +
      '<span class="map-key"><small>' + mods + '</small><b' + (main.length > 6 ? ' class="long xl"' : main.length > 1 ? ' class="long"' : '') + '>' + escapeHtml(main) + '</b>' + (mark ? '<i>' + mark + '</i>' : '') + '</span><span class="map-name">' + x.title + '</span></button>';
  }
  function mapEdge(e) {
    const a = nodeInfo(e.from), b = nodeInfo(e.to), near = state.selected === e.from || state.selected === e.to;
    const lit = a.kind !== "skill" || a.level >= 2;
    return (lit && b.level >= 2 ? "lit" : lit && b.kind !== "hub" ? "ready" : "") + (near ? " near" : "");
  }
  function skillLinks(title, items) {
    return items.length ? '<div class="map-links"><small>' + title + '</small>' + items.map(item =>
      '<button class="text-link" data-node="' + item.id + '" data-reveal>' + item.title + '</button>').join("") + '</div>' : "";
  }
  function mapPanel() {
    const x = nodeInfo(state.selected) || nodeInfo("copy");
    if (x.kind === "scenario") return '<div class="overline">模擬作業 · ' + x.scenario.steps.length + '手順</div><h2>' + escapeHtml(x.title) + '</h2><p>' + escapeHtml(x.scenario.goal) + '</p>' +
      '<p class="scenario-record">' + (x.run ? '完了 ' + x.run.runs + '回 · 全手順を実キー・ヒントなし ' + x.run.physical + '回' : '未実施') + '</p>' +
      '<button class="btn" data-scenario="' + x.scenario.id + '">練習する →</button>' + skillLinks("使うスキル", x.scenario.steps.map(id => BY_ID[id]));
    if (x.kind === "hub") {
      const physical = x.items.filter(i => skillEvidence(state.progress, i.id).physical >= 2).length;
      const due = x.items.filter(i => reviewInfo(state.progress, i.id, localDay()).state === "due").length;
      const next = x.items.filter(i => progressFor(i) < 2 && isOpen(state.progress, i)).slice(0, 5);
      return '<div class="overline">分野</div><h2>' + x.field.label + '</h2><p>' + x.field.description + '</p>' +
        '<div class="progress-track" role="progressbar" aria-valuenow="' + x.learned + '" aria-valuemin="0" aria-valuemax="' + x.items.length + '" aria-label="' + x.field.label + 'の習得数"><span style="width:' + Math.round(x.learned / x.items.length * 100) + '%"></span></div>' +
        '<div class="tree-summary"><span>習得 ' + x.learned + ' / ' + x.items.length + '</span><span>実キー習得 ' + physical + ' / ' + x.items.length + '</span><span>復習時期 ' + due + '件</span></div>' +
        '<button class="btn" data-field-practice="' + x.category + '">この分野を5問練習 →</button>' + skillLinks("次のおすすめ", next);
    }
    const item = x.item, mode = modeOf(item);
    return '<div class="overline">' + CATEGORIES.find(c => c.id === item.category).label + '</div><div class="detail-head"><h2>' + item.title + '</h2>' + status(item) + reviewBadge(item) + '</div><p>' + item.description + '</p>' +
      '<div class="detail-keys">' + keycaps(keysFor(item)) + stamps(item) + '</div>' +
      '<div class="map-actions"><button class="btn" data-go-practice="' + item.id + '">この操作を練習 →</button>' + favoriteButton(item) + '</div>' +
      '<p class="evidence-note">' + (mode === "physical" ? "実際にキーを押して練習できます。" : "OSやブラウザが先に受け取るキーなので、画面上のキーボードで練習します。") + '</p>' +
      skillLinks("この前に覚えると楽です", item.requires.map(id => BY_ID[id])) + skillLinks("この先につながるスキル", nextSkills(item.id)) + skillLinks("考え方が似ているスキル", relatedSkills(item.id)) + editLinks(item.id) +
      evidenceDetails(item);
  }
  function renderTree() {
    const legend = '<div class="map-legend"><span><i class="k open"></i>おすすめ</span><span><i class="k lv1"></i>練習中</span><span><i class="k lv2"></i>習得</span><span>◇ 画面・自己確認</span><span>↻ 復習時期</span><span>◆ 模擬作業</span></div>';
    return '<div class="map-head">' + heading("学びの地図", "線はおすすめの道すじです。順番は自由で、どこからでも練習できます。") + skillViewSwitch("tree") + '</div>' +
      '<div class="map-fields" role="group" aria-label="分野へ移動">' + CATEGORIES.map(c => {
        const x = nodeInfo("hub:" + c.id);
        return '<button class="chip" data-category="' + c.id + '">' + fieldIcon(c.id) + c.label + ' <small>' + x.learned + ' / ' + x.items.length + '</small></button>';
      }).join("") + '</div><div class="map-layout">' +
      skillMap.markup(map, { node: mapNode, edge: mapEdge, cat: catImage("", "idle"), legend }) +
      '<section class="panel skill-detail" id="map-panel" aria-label="選択中のスキル" aria-live="polite">' + mapPanel() + '</section></div>';
  }
  function mountTree() {
    const el = document.getElementById("skill-map");
    if (el) mountedMap = skillMap.mount(el, { map, view: state.mapView, selected: state.selected, onSelect: (id, focus) => selectNode(id, focus) });
  }
  // Changes only what the selection touches, so the map keeps its position and the cat can walk.
  function selectNode(id, focus = false, reveal = false) {
    if (!map.byId[id] || id === "start") return;
    state.selected = id; state.category = map.byId[id].category;
    if (!mountedMap) { render(); return; }
    const el = document.getElementById("skill-map");
    for (const btn of el.querySelectorAll("[data-node]")) {
      const chosen = btn.dataset.node === id;
      btn.classList.toggle("selected", chosen); btn.setAttribute("aria-pressed", chosen); btn.tabIndex = chosen ? 0 : -1;
    }
    for (const line of el.querySelectorAll(".map-line")) line.classList.toggle("near", line.dataset.from === id || line.dataset.to === id);
    const panel = document.getElementById("map-panel");
    panel.innerHTML = mapPanel(); panel.scrollTop = 0; ui.play(panel, "enter");
    mountedMap.select(id, { focus, reveal });
  }
  // Keyboard view: the same progress as the map, looked up by key.
  const skillsOn = tokens => SHORTCUTS.filter(item => keysFor(item).split("+").some(x => tokens.includes(x)));
  const board = () => keyboard.layout(state.os, state.keyLayout);
  const usableKeys = () => board().keys.filter(k => skillsOn(k.tokens).length);
  const currentKey = () => { const keys = usableKeys(); return keys.find(k => k.id === state.keyId) || keys.find(k => k.id === "C") || keys[0]; };
  function keyInfo(tokens) {
    const items = skillsOn(tokens), levelsOf = items.map(progressFor), learned = levelsOf.filter(x => x >= 2).length;
    return { items, learned, full: items.length > 0 && learned === items.length,
      done: Math.round(levelsOf.reduce((sum, x) => sum + Math.min(x, 2), 0) / 2 / (items.length || 1) * 100),
      due: items.some(item => progressFor(item) && reviewInfo(state.progress, item.id, localDay()).state === "due") };
  }
  // Keys pressed together with this one in some shortcut.
  const partners = tokens => new Set(skillsOn(tokens).flatMap(item => keysFor(item).split("+")).filter(x => !tokens.includes(x)));
  const keyName = k => k.tokens.map(keyLabel).join(" ");
  function keyMarkup(k, size, chosen, pairs) {
    const place = ' style="left:' + k.x / size.width * 100 + "%;top:" + k.y / size.height * 100 + "%;width:" + k.w / size.width * 100 + "%;height:" + k.h / size.height * 100 + '%';
    const info = k.token ? keyInfo(k.tokens) : null, small = k.label.length > 2 ? ' class="long"' : "";
    if (!info?.items.length) return '<span class="kb-key unused" aria-hidden="true"' + place + '"><span class="kb-cap"><b' + small + '>' + escapeHtml(k.label) + '</b></span></span>';
    return '<button type="button" class="kb-key' + (info.full ? " full" : "") + (k.h < 1 ? " half" : "") + (k.token === chosen.token ? " selected" : "") + (k.tokens.some(t => pairs.has(t)) ? " pair" : "") + '" data-key="' + k.id +
      '" aria-pressed="' + (k.token === chosen.token) + '" tabindex="' + (k.id === chosen.id ? 0 : -1) + '" aria-label="' + escapeHtml(keyName(k)) + 'キー、' + info.items.length + '個中' + info.learned + '個を習得' + (info.due ? '、復習時期の操作あり' : '') + '"' + place + ";--done:" + info.done + '%">' +
      '<span class="kb-cap"><b' + small + '>' + escapeHtml(k.label) + '</b><small>' + info.learned + '/' + info.items.length + '</small>' + (info.due ? '<i>↻</i>' : '') + '</span></button>';
  }
  function keySkillRow(item) {
    return '<li class="kb-skill"><div><button class="text-link" data-skill-detail="' + item.id + '" aria-label="' + escapeHtml(item.title) + 'をツリーで見る">' + escapeHtml(item.title) + '</button><span class="skill-tags">' + status(item) + reviewBadge(item) + '</span></div>' +
      '<div class="skill-list-keys">' + keycaps(keysFor(item)) + '</div><button class="btn secondary small" data-go-practice="' + item.id + '" aria-label="' + escapeHtml(item.title) + 'を練習">練習</button></li>';
  }
  function keyPanel() {
    const k = currentKey(), info = keyInfo(k.tokens), shown = 6;
    const items = info.items.slice().sort((a, b) => Number(progressFor(a) >= 2) - Number(progressFor(b) >= 2) || Number(isOpen(state.progress, b)) - Number(isOpen(state.progress, a)));
    return '<div class="kb-panel-head"><kbd class="keycap">' + escapeHtml(keyName(k)) + '</kbd><div><h2>このキーを使う操作</h2><p>' + info.items.length + '個中' + info.learned + '個を習得しています。</p></div>' +
      '<button class="btn" data-key-practice="' + k.id + '">このキーを練習（' + Math.min(5, items.length) + '問）→</button></div>' +
      '<ul class="kb-skills">' + items.slice(0, shown).map(keySkillRow).join("") + '</ul>' +
      (items.length > shown ? '<details><summary>残りの' + (items.length - shown) + '個を見る</summary><ul class="kb-skills">' + items.slice(shown).map(keySkillRow).join("") + '</ul></details>' : "");
  }
  function renderKeyboard() {
    const size = board(), chosen = currentKey(), pairs = partners(chosen.tokens);
    const keys = [...new Map(usableKeys().map(k => [k.token, k])).values()], full = keys.filter(k => keyInfo(k.tokens).full).length;
    state.keyId = chosen.id;
    return '<div class="map-head">' + heading("キーボードの地図", "操作を覚えるほど、キーが黒く満ちていきます。文字か数字のキーを押して選ぶこともできます。") + skillViewSwitch("keyboard") + '</div>' +
      '<div class="kb-tools"><span>使う操作をすべて習得したキー <b>' + full + ' / ' + keys.length + '</b></span>' + segmented("キーボードの配列", [["jis", "日本語（JIS）"], ["us", "英語（US）"]], state.keyLayout, "key-layout") + '</div>' +
      '<div class="kb-scroll" id="kb-scroll"><div class="kb-board ' + state.os + '" role="group" aria-label="キーボード。矢印キーで隣のキーへ移れます" style="--units:' + size.width + ";--rows:" + size.height + '">' +
      '<div class="kb-cat" id="kb-cat" aria-hidden="true" style="left:' + (chosen.x + chosen.w / 2) / size.width * 100 + '%">' + catImage("", "idle") + '</div>' +
      '<div class="kb-keys">' + size.keys.map(k => keyMarkup(k, size, chosen, pairs)).join("") + '</div></div></div>' +
      '<div class="map-legend kb-legend"><span><i class="k open"></i>これから</span><span><i class="k lv1"></i>練習中</span><span><i class="k lv2"></i>すべて習得</span><span><i class="k pair"></i>一緒に押すキー</span><span>↻ 復習時期</span></div>' +
      '<section class="panel" id="key-panel" aria-label="選択中のキー" aria-live="polite">' + keyPanel() + '</section>' +
      '<p class="notice">実物のキーボードとは、キーの大きさや位置が違うことがあります。</p>';
  }
  function revealKey() {
    const port = document.getElementById("kb-scroll"), key = port?.querySelector('[data-key="' + state.keyId + '"]');
    if (key) port.scrollLeft = key.offsetLeft + key.offsetWidth / 2 - port.clientWidth / 2;
  }
  function selectLayout(kind) {
    state.keyLayout = kind;
    try { localStorage.setItem(LAYOUT_STORAGE, kind); } catch {}
    render(); document.querySelector('[data-key-layout="' + kind + '"]')?.focus({ preventScroll: true });
  }
  // Changes only what the selection touches, so the board keeps its position and the cat can walk along it.
  function selectKey(id, focus = false) {
    const k = usableKeys().find(x => x.id === id);
    if (!k) return;
    state.keyId = id;
    const port = document.getElementById("kb-scroll");
    if (!port) { render(); return; }
    const pairs = partners(k.tokens), byId = Object.fromEntries(usableKeys().map(x => [x.id, x]));
    for (const btn of port.querySelectorAll("[data-key]")) {
      const x = byId[btn.dataset.key], chosen = x.token === k.token;
      btn.classList.toggle("selected", chosen); btn.classList.toggle("pair", x.tokens.some(t => pairs.has(t)));
      btn.setAttribute("aria-pressed", chosen); btn.tabIndex = btn.dataset.key === id ? 0 : -1;
      if (btn.dataset.key === id) {
        if (focus) btn.focus({ preventScroll: true });
        const left = btn.offsetLeft - port.scrollLeft;
        if (left < 0 || left + btn.offsetWidth > port.clientWidth) revealKey();
      }
    }
    const panel = document.getElementById("key-panel");
    panel.innerHTML = keyPanel(); ui.play(panel, "enter");
    const cat = document.getElementById("kb-cat"), sprite = cat.firstElementChild;
    cat.style.left = (k.x + k.w / 2) / board().width * 100 + "%";
    if (window.matchMedia?.("(prefers-reduced-motion:reduce)").matches) return;
    sprite.classList.replace("c08-idle", "c08-walk");
    clearTimeout(selectKey.walk); selectKey.walk = setTimeout(() => sprite.classList.replace("c08-walk", "c08-idle"), 620);
  }
  function keyboardKeydown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || ["INPUT", "SELECT", "TEXTAREA"].includes(event.target?.tagName)) return;
    const pressed = keyboard.pressedToken(event), at = event.target?.dataset?.key;
    if (pressed) {
      if (skillsOn([pressed]).length) selectKey(pressed, Boolean(at));
      else flash(pressed + "キーを使う操作は、まだありません。");
    } else if (at && String(event.key).startsWith("Arrow")) {
      event.preventDefault();
      const next = keyboard.neighbour(usableKeys(), at, event.key);
      if (next) selectKey(next, true);
    }
  }
  function activeTraining() { return state.osChosen && ["practice", "game"].includes(state.view); }
  function lockAvailable() {
    return typeof navigator !== "undefined" && navigator.keyboard &&
      typeof navigator.keyboard.lock === "function" && document.documentElement &&
      typeof document.documentElement.requestFullscreen === "function";
  }
  function safeUnlock(exitFullscreen = true) {
    state.keyboardGeneration++;
    state.keyboardLocked = false;
    state.keyboardPending = false;
    try { if (typeof navigator !== "undefined") navigator.keyboard?.unlock?.(); } catch {}
    if (exitFullscreen && document.fullscreenElement && document.exitFullscreen) {
      try { Promise.resolve(document.exitFullscreen()).catch(() => {}); } catch {}
    }
  }
  async function startLock() {
    if (!activeTraining() || state.keyboardPending || state.keyboardLocked || !lockAvailable()) return;
    const gen = ++state.keyboardGeneration;
    state.keyboardPending = true;
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      if (gen !== state.keyboardGeneration || !activeTraining() || !document.fullscreenElement) {
        safeUnlock(); return;
      }
      await navigator.keyboard.lock(["KeyA","KeyB","KeyC","KeyF","KeyI","KeyL","KeyN","KeyP","KeyS","KeyT","KeyU","KeyV","KeyW","KeyX","KeyY","KeyZ","Tab"]);
      if (gen !== state.keyboardGeneration || !activeTraining() || !document.fullscreenElement) {
        safeUnlock(); return;
      }
      state.keyboardLocked = true;
      state.captureEnabled = true;
      state.keyboardPending = false;
      state.virtualKeys = [];
      flash("全画面練習中。Escまたは終了ボタンで解除できます。");
      render();
    } catch {
      safeUnlock();
      flash("全画面捕捉できません。予約キーは画面上で練習してください。");
      if (activeTraining()) render();
    }
  }
  // How to answer. The choice only exists for keys the page may receive.
  function trainingControls(item) {
    const real = modeOf(item, state.keyboardLocked) === "physical";
    return '<div class="capture-controls">' + (real ? segmented("答え方", [["resume", "実際のキーで答える"], ["pause", "画面のキーで答える"]], state.captureEnabled ? "resume" : "pause", "capture") :
        kept(item) ? '<span>Safari ではページに届かないことがあるキーなので、画面のキーで答えます。</span>' :
        unheard(item) ? '<span>この端末では反応しなかったキーなので、画面のキーで答えます。</span>' : '<span>この操作は OS やブラウザが先に受け取るため、画面のキーで答えます。</span>') +
      '<details><summary>キーがうまく反応しないとき</summary><p>ブラウザの機能が先に動くことがあります。画面のキーで答えるか、「自分で確認した」を選んでください。</p><button class="btn secondary small" data-view="check">反応するキーを確かめる</button>' +
      (state.keyboardLocked ? '<button class="btn secondary small" data-capture="stop">全画面練習を終了</button>' :
        lockAvailable() ? '<p>対応しているブラウザでは、全画面にすると多くのキーを受け取れます。</p><button class="btn secondary small" data-capture="lock">全画面で練習する</button>' : "") + '</details></div>';
  }
  // The keys on stage: "?" until answered, the held keys while holding them, the answer afterwards.
  function slots(item, { hint, done, held = [], auto }) {
    if (hint) return caps(keysFor(item).split("+"), done ? "hit" : "");
    if (held.length) return caps(held, "down") + '<span class="key-plus" aria-hidden="true">+</span><kbd class="keycap ask">?</kbd>';
    if (state.missed) return caps(state.missed, "miss");
    if (!auto && state.virtualKeys.length) return caps(state.virtualKeys, "down");
    return '<kbd class="keycap ask">?</kbd><span class="key-plus" aria-hidden="true">+</span><kbd class="keycap ask">?</kbd>';
  }
  // Real modifier keys press the drawn ones, so it is clear that the page is listening.
  function showHeld(event) {
    if (state.view === "check") {
      const names = [event.ctrlKey && "Ctrl", event.metaKey && "⌘", event.altKey && (state.os === "mac" ? "Option" : "Alt"), event.shiftKey && "Shift"];
      for (const cap of document.getElementById("check-slots")?.querySelectorAll("[data-cap]") || []) cap.classList.toggle("down", names.includes(cap.dataset.cap));
      return;
    }
    const box = document.getElementById("key-slots");
    if (event.repeat || (state.missed && event.type === "keyup")) return; // a miss stays readable until the next press
    if (!box || !activeTraining() || state.result || !state.captureEnabled) return;
    const game = state.view === "game", item = BY_ID[game ? state.gameQuestion : state.question];
    if ((!game && state.done) || modeOf(item, state.keyboardLocked) !== "physical") return;
    const mac = state.os === "mac", hint = game ? state.gameHint : state.hint;
    const held = [event.ctrlKey && "Ctrl", event.metaKey && (mac ? "⌘" : "Win"), event.altKey && (mac ? "Option" : "Alt"), event.shiftKey && "Shift"].filter(Boolean);
    if (hint) { for (const cap of box.querySelectorAll("[data-cap]")) cap.classList.toggle("down", held.includes(cap.dataset.cap)); return; }
    if (held.length) state.missed = "";
    ui.morph(box, slots(item, { held, auto: true }));
  }
  function virtualKeyboard() {
    const groups = [
      ["修飾キー",state.os === "mac" ? ["Ctrl","Shift","Option","⌘","Fn"] : ["Ctrl","Shift","Alt","Win"]],
      ["アルファベット","ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")],
      ["矢印・移動",["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Home","End","Tab","Space",...(state.os === "mac" ? ["Return","Delete"] : ["Enter","Backspace","Delete"]),"Esc"]],
      ["数字・記号・その他",["0","1","2","3","4","5","6","7","8","9","Plus","-",",","."]]
    ];
    // Whatever else the curriculum uses on this OS.
    const listed = new Set(groups.flatMap(g => g[1]));
    groups[3][1].push(...[...new Set(SHORTCUTS.flatMap(item => keysFor(item).split("+")))].filter(k => !listed.has(k)).sort());
    const mods = groups[0][1];
    return '<section class="virtual-board" aria-label="画面上のキーボード"><p>一緒に押すキーをすべて選んで、「判定」を押してください。</p>' +
      '<div class="virtual-answer"><span aria-live="polite">' + (state.virtualKeys.length ? escapeHtml(state.virtualKeys.join(" + ")) : "キー未選択") +
      '</span><button class="btn secondary" data-vreset="true">消去</button><button class="btn" data-vsubmit="true"' +
      (state.virtualKeys.some(k=>!mods.includes(k)) ? "" : " disabled") + '>判定</button></div>' +
      groups.map(([label,keys],i) => '<div class="vkey-group"><h3>' + label + '</h3><div class="vkey-grid vkey-grid-' + i + '">' +
        keys.map(key => '<button type="button" class="virtual-key' +
          (state.virtualKeys.includes(key) ? " selected" : "") + '" data-vkey="' + key +
          '" aria-pressed="' + state.virtualKeys.includes(key) + '">' + keyLabel(key) + '</button>').join("") + '</div></div>').join("") + '</section>';
  }
  function submitVirtual() {
    if (state.view !== "practice" || state.done) return;
    const ok = matchesVirtual(state.virtualKeys, BY_ID[state.question], state.os);
    const picked = state.virtualKeys;
    state.virtualKeys = [];
    recordPractice(ok ? "virtual" : "wrong", "", picked);
  }
  function renderScenarios(){
    // Start and end; when both look the same, the step in between tells the story.
    const shots=s=>{const from=scenarioSnapshot(s.id,0),to=scenarioSnapshot(s.id,s.steps.length);return from.left===to.left&&from.right===to.right?[from,scenarioSnapshot(s.id,1),to]:[from,to];};
    const cells=v=>'<span class="mini">'+[v.left,v.right].map(t=>'<span'+(t?'':' class="none"')+'>'+escapeHtml(t||"")+'</span>').join("")+'</span>';
    return '<div class="map-head">'+heading("模擬作業","いくつかの操作を順番につなげて、左の状態から右の状態にします。")+workSwitch("scenarios")+'</div>'+
      '<div class="scenario-grid">'+SCENARIOS.map(s=>{
        const result=state.progress.scenarioRuns?.[s.id];
        return '<button class="work-card'+(result?' done':'')+'" data-scenario="'+s.id+'"><b>'+escapeHtml(s.title)+'</b>'+
          '<span class="change">'+shots(s).map(cells).join('<i aria-hidden="true">→</i>')+'</span>'+
          '<span class="chain">'+s.steps.map(id=>'<span>'+escapeHtml(BY_ID[id].title)+'</span>').join("")+'</span>'+
          '<small>'+(result?'✓ 完了 '+result.runs+'回 · 全手順を実キー・ヒントなし '+result.physical+'回':'未実施')+'</small></button>';
      }).join("")+'</div><p class="notice">実際のクリップボードやファイル、ブラウザのタブは変更しません。画面入力や自己確認でも完了できます。完了回数は、各操作の学習記録とは別に保存します。</p>';
  }
  const workSwitch = active => segmented("練習の種類", [["scenarios", "手順の練習"], ["edit", "編集チャレンジ"]], active);
  // Editing challenges: a pretend editor where any key may be used. src/editor.js owns the rules.
  const newEdit = id => ({ id, text: editor.create(editor.BY_ID[id]), moves: 0, keysOnly: true, hinted: false, done: false, palette: false, note: "" });
  const editItem = id => BY_ID[id] || editor.EXTRAS.find(x => x.id === id);
  const editRun = id => state.progress.editRuns?.[id];
  const editGoal = c => editor.stepsFor(c, state.os).length;
  function editRecord(id) {
    const run = editRun(id);
    return run ? "完了 " + run.runs + "回" + (run.best ? " · 最少 " + run.best + "手" : "") : "未実施";
  }
  function editLinks(id) {
    const items = editor.usesSkill(id);
    return items.length ? '<div class="map-links"><small>この操作を使う編集チャレンジ</small>' + items.map(c =>
      '<button class="text-link" data-edit="' + c.id + '">' + c.title + '</button>').join("") + '</div>' : "";
  }
  // Lines of pretend text. Spaces show as faint dots, because they matter to word keys.
  function editText(s, live) {
    const [from, to] = editor.range(s), caret = '<i class="edit-caret"></i>';
    let at = 0;
    return s.text.split("\n").map(line => {
      let html = "";
      for (let i = 0; i <= line.length; i++, at++) {
        const on = live && at >= from && at < to;
        if (live && at === s.caret) html += caret;
        if (i < line.length) html += '<span class="' + (on ? "on" : "") + (line[i] === " " ? " sp" : "") + '">' + escapeHtml(line[i]) + '</span>';
        else if (on) html += '<span class="on nl"> </span>';
      }
      return '<span class="edit-line">' + html + '</span>';
    }).join("");
  }
  function editWhere(s) {
    const picked = editor.selection(s).replace(/\n/g, "（改行）");
    if (picked) return "選択中：「" + picked + "」";
    const before = s.text.slice(0, s.caret).split("\n"), column = before[before.length - 1].length;
    return "カーソル：" + before.length + "行目の" + (column ? column + "文字目の後ろ" : "先頭");
  }
  // What the finished text looks like; for selection challenges the same text with the words selected.
  function editTarget(c, text) {
    const at = c.select ? text.indexOf(c.select) : 0;
    return c.select ? editText({ text, anchor: at, caret: at + c.select.length }, true).replace(/<i class="edit-caret"><\/i>/g, "") : editText({ text: c.goal, anchor: 0, caret: 0 }, false);
  }
  function renderEditList() {
    return '<div class="map-head">' + heading("編集チャレンジ", "練習用の文章を、キーだけで右の形に直します。使うキーと順番は自由です。") + workSwitch("edit") + '</div>' +
      editor.LEVELS.map((name, level) => '<h2 class="edit-level">' + pips(level + 1) + name + '</h2><div class="edit-grid">' + editor.CHALLENGES.filter(c => c.level === level).map(c => {
        const run = editRun(c.id), top = run?.best && run.best <= editGoal(c), s = editor.create(c);
        return '<button class="edit-card work-card' + (run ? " done" : "") + '" data-edit="' + c.id + '" aria-label="' + escapeHtml(c.title + "。" + c.text + editRecord(c.id)) + '"><b>' + c.title + '</b>' +
          '<span class="change"><span class="mini">' + editText(s, true) + '</span><i aria-hidden="true">→</i><span class="mini">' + editTarget(c, s.text) + '</span></span>' +
          '<small>' + (top ? "★ " : run ? "✓ " : "") + editRecord(c.id) + ' · 目安 ' + editGoal(c) + '手</small></button>';
      }).join("") + '</div>').join("") +
      '<p class="notice">★は、例を見ずに目安の手数で仕上げた印です。記録は各操作の習熟度とは別に保存します。実際のクリップボードやファイルは変更しません。</p>';
  }
  function renderEdit() {
    const e = state.edit, c = e && editor.BY_ID[e.id];
    if (!c) return renderEditList();
    const goal = editGoal(c), s = e.text, last = editor.CHALLENGES[editor.CHALLENGES.length - 1] === c;
    return '<section class="edit-play"><div class="edit-head"><div><div class="overline">' + pips(c.level + 1) + editor.LEVELS[c.level] + '</div><h1>' + c.title + '</h1><p>' + c.text + '</p></div>' +
        catImage("edit-cat page-cat", e.done ? "happy" : "idle") + '</div>' +
      '<div class="edit-board' + (e.done ? " done" : "") + '"><div class="edit-pane live" id="edit-stage" tabindex="0" role="group" aria-label="練習用の文章" aria-describedby="edit-status"><small>練習用の文章</small>' + editText(s, true) + '</div>' +
      '<i class="edit-arrow" aria-hidden="true">→</i><div class="edit-pane"><small>目標</small>' + editTarget(c, s.text) + '</div></div>' +
      '<div class="edit-info"><b>' + e.moves + '手</b><span>目安 ' + goal + '手</span>' + (s.clip ? '<span class="edit-clip">教材内のコピー：<q>' + escapeHtml(s.clip.replace(/\n/g, " ↵ ")) + '</q></span>' : "") + '</div>' +
      '<div class="feedback ' + (e.done ? "success" : "") + '" id="edit-status" role="status">' + (e.note ? e.note + "<br>" : "") + (e.done ? "" : '<small>' + escapeHtml(editWhere(s)) + '</small>') + '</div>' +
      '<div class="training-actions">' + (e.done ? '<button class="btn" data-edit-next="true" data-m="next">' + (last ? "一覧へ戻る" : "次のチャレンジへ") + ' <kbd class="enter-hint">Enter ↵</kbd></button><button class="btn secondary" data-edit-restart="true" data-m="again">もう一度</button>' :
        '<button class="btn secondary" data-edit-restart="true">最初からやり直す</button>' + (e.hinted ? "" : '<button class="btn secondary" data-edit-hint="true">手順の例を見る</button>')) +
        (last && e.done ? "" : '<button class="btn secondary" data-edit-list="true">一覧へ戻る</button>') + '</div>' +
      (e.hinted || e.done ? '<div class="edit-sample"><h2>手順の例</h2><ol>' + editor.stepsFor(c, state.os).map(id => '<li><span>' + editItem(id).title + '</span>' + keycaps(keysFor(editItem(id))) + '</li>').join("") + '</ol></div>' : "") +
      (e.done ? "" : '<details class="edit-palette"' + (e.palette ? " open" : "") + '><summary>画面のボタンで操作する</summary>' + editor.GROUPS.map(g => '<h3>' + g.label + '</h3><div>' + g.ids.map(id =>
        '<button class="btn secondary small" data-edit-op="' + id + '">' + editItem(id).title + '</button>').join("") + '</div>').join("") + '</details>') +
      '</section><p class="notice">単語の区切りは空白だけで判定します。空白の数と空の行は、仕上がりの判定に影響しません。実際のアプリでは、単語の区切り方が違うことがあります。</p>';
  }
  function startEdit(id) {
    if (!Object.hasOwn(editor.BY_ID, id)) return;
    setView("edit", { edit: { ...newEdit(id), palette: state.edit?.palette ?? Boolean(window.matchMedia?.("(pointer: coarse)").matches) } });
  }
  function nextEdit() {
    const next = editor.CHALLENGES[editor.CHALLENGES.findIndex(c => c.id === state.edit.id) + 1];
    if (next) startEdit(next.id);
    else setView("edit", { edit: null });
  }
  function applyEdit(id, byKey) {
    const e = state.edit, c = editor.BY_ID[e.id];
    if (e.done) return;
    const text = editor.apply(e.text, id, state.os), item = editItem(id);
    if (text === e.text) { e.note = "「" + item.title + "」では何も変わりませんでした。"; render(); return; }
    e.text = text; e.moves++; e.keysOnly = e.keysOnly && byKey; e.note = item.title;
    if (editor.reached(text, c)) {
      e.done = true;
      const goal = editGoal(c), before = state.progress;
      state.progress = recordEdit(before, e.id, e, localDay());
      if (!persist()) state.progress = profiles[state.os] = before;
      e.note = "<strong>できました。</strong> " + e.moves + "手で仕上げました。" + (e.moves <= goal ? "目安どおりの手数です。" : "例では" + goal + "手です。下の例と見比べてみましょう。");
    }
    render();
  }
  function editKeydown(event) {
    const e = state.edit, tag = event.target?.tagName?.toLowerCase();
    if (!e || event.isComposing || event.keyCode === 229 || ["input", "textarea", "select"].includes(tag)) return;
    if (typeof document.hasFocus === "function" && !document.hasFocus()) return;
    if (e.done) {
      if (event.key === "Enter" && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey && (tag !== "button" || event.target.dataset?.editNext)) { event.preventDefault(); nextEdit(); }
      return;
    }
    const id = editor.opFor(event, state.os, core);
    if (!id && !isAnswerAttempt(event)) return;
    if (event.cancelable !== false) event.preventDefault();
    if (id) applyEdit(id, true);
    else if (!event.repeat) { e.note = "押したキーは " + escapeHtml(describeKeys(event, state.os)) + " です。ここでは使いません。"; render(); }
  }
  function scenarioPanel(){
    if(state.queueOrigin!=="scenarios"||!state.dailyQueue.length)return "";
    const s=SCENARIO_BY_ID[state.scenarioId];if(!s)return "";
    const completed=state.dailyIndex+(state.done?1:0),v=scenarioSnapshot(s.id,completed);
    if(!v)return "";
    const cell=(label,value,selected)=>'<div class="scenario-cell"><small>'+escapeHtml(label)+'</small><div class="scenario-text'+(selected?' scenario-selected':'')+'">'+escapeHtml(value||"（空）")+'</div></div>';
    return '<section class="scenario-panel" aria-label="教材の作業状態"><h3>'+escapeHtml(s.title)+'</h3><p>'+escapeHtml(s.goal)+'</p>'+
      '<div class="scenario-workspace">'+cell(s.labels[0],v.left,v.selected)+cell(s.labels[1],v.right,false)+'</div>'+
      (v.buffer?'<small class="scenario-buffer">教材内のコピー内容：'+escapeHtml(v.buffer)+'</small>':'')+
      '<p class="scenario-note" role="status">'+escapeHtml(v.note)+'</p><small>手順 '+completed+' / '+s.steps.length+' 完了 · 実際のアプリ操作は行いません</small></section>';
  }
  const ORIGINS = { home: ["今日の練習", "ホームへ戻る"], skills: ["集中練習", "一覧へ戻る"], tree: ["分野の練習", "地図へ戻る"], keyboard: ["キー別の練習", "キーボードへ戻る"], scenarios: ["模擬作業", "模擬作業へ戻る"] };
  // Where we are in the set: finished, current and coming questions.
  function track(done, total) {
    return total > 12 ? '<div class="progress-track" aria-hidden="true"><span style="width:' + done / total * 100 + '%"></span></div>' :
      '<div class="track" aria-hidden="true">' + Array.from({ length: total }, (_, i) => '<i class="' + (i < done ? "on" : i === done ? "now" : "") + '"></i>').join("") + '</div>';
  }
  function practiceTop() {
    if (state.dailyQueue.length) return '<div class="set-top"><span class="daily-position">' + ORIGINS[state.queueOrigin][0] + ' ' + (state.dailyIndex + 1) + ' / ' + state.dailyQueue.length + '</span>' +
      track(state.dailyIndex + (state.done ? 1 : 0), state.dailyQueue.length) + '<button class="round" data-view="' + state.queueOrigin + '" aria-label="練習をやめて' + ORIGINS[state.queueOrigin][1].replace("戻る", "戻ります") + '">' + icon("close") + '</button></div>';
    return '<div class="free-top">' + segmented("練習の種類", [["practice", "キー練習"], ["game", "CAT RUN"]], "practice") +
      '<div class="map-fields" role="group" aria-label="練習する分野">' + CATEGORIES.map(c => '<button class="chip" data-practice-field="' + c.id + '" aria-pressed="' + (c.id === state.practiceCategory) + '">' + fieldIcon(c.id) + c.label + '</button>').join("") + '</div></div>';
  }
  function renderPractice() {
    if (state.result) return renderResult();
    const item = BY_ID[state.question] || SHORTCUTS[0];
    const auto = state.captureEnabled && modeOf(item, state.keyboardLocked) === "physical";
    const hint = state.hint || state.done, inSet = state.dailyQueue.length > 0;
    return '<h1 class="sr-only">キー練習</h1><div class="practice">' + practiceTop() + '<section class="training-panel">' + scenarioPanel() +
      '<div class="question" data-m="' + item.id + state.dailyIndex + '"><div class="training-meta"><span class="field-name">' + fieldIcon(item.category) + fieldOf(item).label + '</span>' + status(item) + '</div>' +
      catImage("practice-cat page-cat", state.catMotion || "idle", state.catMotion ? state.catMotionToken : "") +
      '<h2>' + item.title + '</h2><p>' + item.description + '</p>' +
      '<div class="capture' + (state.done ? " done" : auto ? " listening" : "") + '" id="key-capture" tabindex="0" role="group" aria-label="' + (state.done ? "答え" : "キーの入力欄") + '"><div class="key-group" id="key-slots">' + slots(item, { hint, done: state.done, auto }) + '</div>' +
      '<small class="capture-note">' + (state.done ? "回答済み" : auto ? "キーボードで押してください" : "下の画面のキーで選んでください") + '</small></div></div>' +
      '<div class="feedback ' + state.feedbackType + '" role="status" aria-live="polite">' + (state.feedback ? '<span class="mark" aria-hidden="true">' + icon(state.feedbackType === "success" ? "check" : "again") + '</span><span>' + state.feedback + '</span>' : "") +
        (state.done ? stamps(item, state.earned) : "") + '</div>' +
      (!auto && !state.done ? virtualKeyboard() : "") +
      '<div class="training-actions">' +
      (state.done ? '<button class="btn big" data-next="practice" data-m="next">' + (inSet && state.dailyIndex === state.dailyQueue.length - 1 ? "練習を終える" : "次の問題へ") + ' <kbd class="enter-hint">Enter ↵</kbd></button>' :
        (!hint ? '<button class="btn secondary" data-hint="practice" data-m="hint">答えを見る</button>' : "") + '<button class="btn secondary" data-mark="practice" data-m="self">自分で確認した</button>') +
      '</div>' + (state.done ? "" : trainingControls(item)) + '</section></div>';
  }
  // The end of a set: what was practised and what moved forward.
  function renderResult() {
    const { origin, saved, items, workTitle } = state.result, learned = items.filter(x => x.before < 2 && x.after >= 2).length;
    return '<section class="result">' + catImage("result-cat page-cat", "happy", "result") + '<h1>' + (workTitle ? "「" + escapeHtml(workTitle) + "」ができました" : items.length + "つの操作を練習しました") + '</h1>' +
      '<p>' + (!saved ? "記録は保存できませんでした。" : learned ? learned + "つを新しく習得しました。" : "続けるほど、丸が埋まっていきます。") + '</p>' +
      '<ul class="result-list">' + items.map((x, i) => '<li style="--i:' + i + '"' + (x.after > x.before ? ' class="up"' : "") + '><span class="field-mark">' + fieldIcon(BY_ID[x.id].category) + '</span><b>' + escapeHtml(BY_ID[x.id].title) + '</b>' +
        '<span class="result-level">' + pips(x.after) + levels[x.after] + '</span>' + stamps(BY_ID[x.id]) + '</li>').join("") + '</ul>' +
      '<div class="training-actions"><button class="btn big" data-result="back">' + ORIGINS[origin][1] + ' <kbd class="enter-hint">Enter ↵</kbd></button><button class="btn secondary" data-result="again">もう一度練習する</button></div></section>';
  }
  function renderLibrary() {
    const q = state.search.trim().toLocaleLowerCase();
    const items = SHORTCUTS.filter(x =>
      !q || [x.title, x.description, x.win, x.mac, CATEGORIES.find(c => c.id === x.category)?.label]
        .some(y => String(y || "").toLocaleLowerCase().includes(q)));
    return heading("ショートカット辞典", "操作名やキーの組み合わせから探せます。") +
      '<label for="shortcut-search" class="sr-only">ショートカットを検索</label>' +
      '<input id="shortcut-search" class="search-bar" type="search" placeholder="例：コピー / Ctrl+C / ブラウザ" autocomplete="off" value="' +
      escapeHtml(state.search) + '">' +
      '<div class="panel" style="padding:0;overflow:hidden"><table class="list-table"><thead><tr><th>操作</th><th>分野</th><th>' +
      (state.os === "mac" ? "Mac" : "Windows") + ' のキー</th><th>練習</th></tr></thead><tbody>' +
      items.map(item => '<tr><td><strong>' + item.title + '</strong><br>' + status(item) + '</td><td>' +
        CATEGORIES.find(c => c.id === item.category)?.label + '</td><td>' + keycaps(keysFor(item)) +
        '</td><td><button class="btn secondary small" data-go-practice="' + item.id + '">練習</button></td></tr>').join("") +
      '</tbody></table>' + (!items.length ? '<div class="empty">一致する操作が見つかりませんでした。</div>' : "") +
      '</div><p class="notice" style="margin-top:14px">' + items.length + ' / ' + SHORTCUTS.length +
      ' 件表示。ショートカットは利用するアプリ・OSの設定によって異なる場合があります。</p>';
  }
  function renderGame() {
    const item = BY_ID[state.gameQuestion] || BY_ID.copy, step = state.gameStep, complete = step >= 5;
    return '<h1 class="sr-only">CAT RUN</h1><div class="practice"><div class="free-top">' + segmented("練習の種類", [["practice", "キー練習"], ["game", "CAT RUN"]], "game") + '</div>' +
      '<section class="training-panel"><div class="game-score"><span>5問正解でゴールです。時間制限はありません。</span><b>' + step + ' <small>/ 5</small></b></div>' +
      '<div class="cat-stage" role="img" aria-label="ネコの進行状況 ' + step + ' / 5"><div class="cat-ground"></div>' +
      Array.from({ length: 5 }, (_, i) => '<i class="hurdle' + (i < step ? " past" : "") + '" style="left:' + (18.5 + i * 13) + '%"></i>').join("") +
      '<div class="cat-sprite' + (state.gameJump ? " jump" : "") + '" style="left:' + (5 + step * 13) + '%">' + catImage("", complete ? "happy" : state.gameJump ? "jump" : "idle", state.gameJump || complete ? step : "") + '</div>' +
      '<div class="cat-flag' + (complete ? " up" : "") + '"></div></div>' +
      (complete ? '<div class="game-prompt"><h2>ゴールしました。おつかれさまです。</h2><p>また明日、短い復習をしましょう。</p></div>' :
        '<div class="game-prompt" data-m="q' + step + '"><h2>' + item.title + '</h2><div class="capture listening"><div class="key-group" id="key-slots">' + slots(item, { hint: state.gameHint, auto: true }) + '</div><small class="capture-note">キーボードで押してください</small></div></div>' +
          '<div class="feedback ' + (state.gameFeedback.startsWith("正解") ? "success" : "") + '" role="status">' + state.gameFeedback + '</div>') +
      '<div class="training-actions">' +
      (complete ? '<button class="btn big" data-game-restart data-m="again">もう一度あそぶ</button><button class="btn secondary" data-view="home">ホームへ戻る</button>' :
        (!state.gameHint ? '<button class="btn secondary" data-hint="game" data-m="hint">答えを見る</button>' : "") +
        '<button class="btn secondary" data-mark="game" data-m="self">自分で確認して進む</button>') +
      '</div></section><p class="notice">ブラウザが受け取りやすい操作だけを出題します。反応しないときは「自分で確認して進む」を選んでください。</p></div>';
  }
  // Every combination this page expects to receive, once each, grouped by field.
  function checkKeys() {
    const seen = new Set();
    return CATEGORIES.map(cat => ({ cat, combos: SHORTCUTS.filter(item => item.category === cat.id && practiceMode(item, false, state.os) === "physical")
      .map(keysFor).filter(combo => !seen.has(combo) && seen.add(combo)) })).filter(group => group.combos.length);
  }
  const comboText = combo => combo.split("+").map(keyLabel).join(" + ");
  function checkTarget() {
    const all = checkKeys().flatMap(group => group.combos);
    return all.includes(state.checkAt) ? state.checkAt : all.find(combo => !checks[state.os][combo]) || "";
  }
  function renderCheck() {
    const groups = checkKeys(), all = groups.flatMap(group => group.combos), mine = checks[state.os], target = checkTarget();
    const ok = all.filter(combo => mine[combo] === "ok").length, no = all.filter(combo => mine[combo] === "no").length, done = ok + no;
    const last = state.checkLast && mine[state.checkLast] === "ok";
    return heading("キーの反応を確かめる", (state.os === "mac" ? "Mac" : "Windows") + "のキーを順番に押して、このブラウザに届くかを調べます。途中でやめても続きから始められます。学習記録には入りません。") +
      '<section class="panel check-panel" aria-label="キーの確認"><div class="check-progress"><span>' + done + ' / ' + all.length + '</span><div class="progress-track"><span style="width:' + done / all.length * 100 + '%"></span></div></div>' +
      (target ? '<div id="check-stage" class="check-stage" tabindex="0" role="group" aria-label="' + escapeHtml(comboText(target)) + ' を押してください"><div id="check-slots" class="key-slots" data-m="' + escapeHtml(target) + '">' + caps(target.split("+")) + '</div><p>このキーを押してください</p></div>' +
        '<div class="check-actions"><button class="btn secondary" data-check="no">反応しない</button></div>' :
        '<div class="check-done"><h2>すべて確かめました</h2><p>届いたキーは' + ok + '個、反応しなかったキーは' + no + '個です。' + (no ? '反応しなかったキーは、練習では画面のキーで答えます。' : '') + '</p></div>') +
      '<div class="check-note" role="status">' + (state.checkNote ? '<span>' + escapeHtml(state.checkNote) + '</span>' : '') + (last ? '<button class="text-link" data-check="undo">別の画面が開いた</button>' : '') + '</div></section>' +
      '<section class="panel check-list"><div class="check-key"><span><i class="ok"></i>届いた <b>' + ok + '</b></span><span><i class="no"></i>反応しない <b>' + no + '</b></span><span><i></i>まだ <b>' + (all.length - done) + '</b></span></div>' +
      groups.map(({ cat, combos }) => '<h2 class="overline">' + fieldIcon(cat.id) + cat.label + '</h2><div class="check-chips">' + combos.map(combo => '<button class="check-chip ' + (mine[combo] || "") + (combo === target ? " now" : "") + '" data-check-at="' + escapeHtml(combo) + '" aria-label="' + escapeHtml(comboText(combo)) + (mine[combo] === "ok" ? "、届いた" : mine[combo] === "no" ? "、反応しない" : "、まだ") + '">' + escapeHtml(comboText(combo)) + '</button>').join("") + '</div>').join("") +
      '<div class="check-actions"><button class="btn secondary" data-check="copy"' + (done ? "" : " disabled") + '>結果をコピーする</button><button class="btn secondary" data-check="reset"' + (done ? "" : " disabled") + '>はじめからやり直す</button></div></section>';
  }
  function saveCheck(combo, value) {
    if (value) checks[state.os][combo] = value; else delete checks[state.os][combo];
    try { localStorage.setItem(CHECK_STORAGE, JSON.stringify({ version: 1, ...checks })); } catch { flash("この端末では確認の結果を保存できません。"); }
  }
  function settleCheck(value) {
    const combo = checkTarget();
    if (!combo) return;
    saveCheck(combo, value); state.checkAt = ""; state.checkLast = value === "ok" ? combo : "";
    state.checkNote = comboText(combo) + (value === "ok" ? " が届きました。" : " は、画面のキーで答える問題にします。");
    render();
  }
  function checkKeydown(event) {
    const combo = checkTarget(), tag = event.target?.tagName?.toLowerCase();
    if (!combo || event.repeat || event.isComposing || event.keyCode === 229 || tag === "select" || tag === "input") return;
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (plain && ["button", "a"].includes(tag) && ["Enter", " "].includes(event.key)) return; // a focused button keeps its own keys
    showHeld(event);
    const item = SHORTCUTS.find(x => keysFor(x) === combo && practiceMode(x, false, state.os) === "physical");
    if (matchesShortcut(event, item, state.os)) {
      if (event.cancelable !== false) event.preventDefault();
      settleCheck(event.cancelable === false ? "no" : "ok");
    } else if (isAnswerAttempt(event)) {
      if (event.cancelable !== false) event.preventDefault();
      state.checkLast = ""; state.checkNote = "届いたのは " + describeKeys(event, state.os) + " です。";
      render(); ui.play(document.getElementById("check-slots"), "shake");
    }
  }
  function checkClick(action) {
    if (action === "no") settleCheck("no");
    else if (action === "undo" && state.checkLast) {
      saveCheck(state.checkLast, "no"); state.checkNote = comboText(state.checkLast) + " は、画面のキーで答える問題にします。"; state.checkLast = ""; render();
    } else if (action === "reset") {
      if (!window.confirm("このOSのキーの確認を、はじめからやり直しますか？ 学習記録は変わりません。")) return;
      checks[state.os] = {}; saveCheck("", ""); state.checkAt = state.checkLast = state.checkNote = ""; render();
    } else if (action === "copy") copyCheck();
  }
  async function copyCheck() {
    const all = checkKeys().flatMap(group => group.combos), pick = value => all.filter(combo => checks[state.os][combo] === value).map(comboText).join("、") || "なし";
    const text = ["Shortcut Cat キーの反応", "学ぶOS：" + (state.os === "mac" ? "Mac" : "Windows"), "ブラウザ：" + (typeof navigator !== "undefined" && navigator.userAgent || "不明"),
      "届いた：" + all.filter(combo => checks[state.os][combo] === "ok").length + " / " + all.length, "反応しない：" + pick("no"), "まだ：" + pick(undefined)].join("\n");
    try { await navigator.clipboard.writeText(text); flash("結果をコピーしました。"); } catch { window.prompt?.("次の内容をコピーしてください。", text); }
  }
  function renderGuide() {
    return heading("使い方・インストール", "リンクを開くだけで使えます。よく使うようになったら、端末に追加できます。") +
      '<section class="panel guide-intro"><div><h2>リンクを送って、すぐに始める。</h2>' +
      '<p>受け取った人は登録もダウンロードも不要です。学習記録はそれぞれの端末に保存されます。</p></div>' +
      '<div class="guide-share"><label for="share-url" class="sr-only">共有URL</label>' +
      '<input id="share-url" type="text" readonly value="' + SHARE_URL + '" aria-label="共有URL">' +
      '<button class="btn" data-share>リンクを共有する</button></div></section>' +
      '<div class="section-heading"><h2>はじめの3ステップ</h2></div>' +
      '<div class="grid guide-grid">' +
      '<div class="panel"><span class="field-mark">' + icon("browser") + '</span><h3>学ぶOSを選ぶ</h3><p>上部のWindows / Mac切替で、学びたいOSを選びます。</p></div>' +
      '<div class="panel"><span class="field-mark">' + icon("basic") + '</span><h3>キーを押して覚える</h3><p>「今日の練習」を選びます。ブラウザがキーを検知しない場合は、答えを見て自己確認できます。</p></div>' +
      '<div class="panel"><span class="field-mark">' + icon("spark") + '</span><h3>丸を埋めていく</h3><p>答えを見ずに2回正解すると習得です。日を分けて続けると熟達になります。</p></div>' +
      '</div><section class="panel guide-check"><div><h3>キーの反応を確かめる</h3><p>キーを順番に押して、このブラウザで練習に使えるキーを調べます。反応しないキーは、画面のキーで答える問題に切り替わります。</p></div><button class="btn secondary" data-view="check">確かめる</button></section>' +
      '<div class="section-heading"><h2>端末に追加する</h2></div>' +
      '<section class="panel guide-install"><div><h3>アプリとして使う</h3><p>インストールしなくても学習できます。対応ブラウザではホーム画面やデスクトップに追加できます。</p></div>' +
      (installEvent ? '<button class="btn" data-install>この端末にインストール</button>' : '') +
      '<div class="guide-devices">' +
      '<div><strong>Windows</strong><p>Chrome / Edgeで開き、アドレスバーやメニューの「アプリをインストール」を選びます。表示されない場合はブラウザの「ショートカットを作成」などをご利用ください。</p></div>' +
      '<div><strong>Mac</strong><p>Chrome / Edgeなどの「アプリをインストール」、または対応するSafariの「Dockに追加」を選びます。</p></div>' +
      '<div><strong>iPhone / iPad</strong><p>Safariでページを開き、共有メニュー →「ホーム画面に追加」。物理キーボードがない場合は「自分で確認」で練習できます。</p></div>' +
      '</div></section>' +
      '<section class="panel guide-backup" aria-label="学習履歴のバックアップ">' +
      '<div><h3>学習記録を持ち運ぶ</h3>' +
      '<p>WindowsとMacの記録は別々に、この端末だけに保存されます。バックアップには両OSと旧版記録を含みます。</p></div>' +
      '<button type="button" class="btn secondary" data-export>学習記録を保存（JSON）</button>' +
      '<label class="backup-import-label" for="import-file">バックアップを読み込む（現在の学習記録は置き換えられます）</label>' +
      '<input type="file" id="import-file" accept=".json,application/json">' + legacySummary() +
      '</section>' +
      '<section class="panel offline-panel" style="margin-top:18px"><h3>オフラインで使う</h3><p role="status">'+
      ({checking:"オフライン準備状況を確認しています。",ready:"このページはオフライン用キャッシュの制御下にあります。",unavailable:"この環境ではオフライン準備を確認できません。",error:"オフライン準備に失敗しました。オンラインで開き直してください。"})[state.offlineStatus]+
      '</p><p>初回はネット接続が必要です。ブラウザによるキャッシュ削除や端末設定によっては再接続が必要になります。</p></section>'+
      '<p class="notice" style="margin-top:18px">学習履歴は端末内に保存され、他の端末とは同期されません。バックアップファイルはご自身で管理してください。</p>';
  }
  async function shareLink() {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try { await navigator.share({ title: "Shortcut Cat", text: "ショートカットを、指で覚える。", url: SHARE_URL }); return; }
      catch (error) { if (error && error.name === "AbortError") return; }
    }
    if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
      try { await navigator.clipboard.writeText(SHARE_URL); flash("リンクをコピーしました。"); return; }
      catch {}
    }
    const input = document.getElementById("share-url");
    if (input && input.select) input.select();
    flash("URLを選択しました。コピーして共有してください。");
  }
  function requestInstall() {
    const event = installEvent;
    if (!event) return;
    installEvent = null;
    try {
      event.prompt();
      Promise.resolve(event.userChoice).then(choice => {
        if (choice && choice.outcome === "accepted") flash("インストールを受け付けました。");
        if (state.view === "guide") render();
      }).catch(() => { if (state.view === "guide") render(); });
    } catch { flash("ブラウザのメニューから追加してください。"); render(); }
  }
  function exportProgress() {
    if (typeof Blob === "undefined" || typeof URL === "undefined" ||
        !URL.createObjectURL || !document.createElement) {
      flash("この環境ではファイル出力に対応していません。");
      return;
    }
    const payload = {
      app: "shortcut-cat",
      version: 2,
      exportedAt: localDay(),
      os: state.os,
      profiles
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "shortcut-cat-backup-" + localDay() + ".json";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    flash("学習記録を保存しました。");
  }
  async function importProgress(file) {
    if (!file) return;
    if (file.size > 5000000) {
      flash("ファイルが大きすぎます。別のバックアップを選んでください。");
      return;
    }
    try {
      const payload = JSON.parse(await file.text());
      if (!payload || payload.app !== "shortcut-cat") throw new Error("invalid backup file");
      let candidate, message;
      if (payload.version === 1 && validProgress(payload.progress)) {
        candidate = { ...profiles, legacy: safeProgress(payload.progress) };
        message = "旧版のOS不明記録を置き換えますか？ Windows・Macの新しい学習記録は変更しません。";
      } else if (payload.version === 2 && validProfiles(payload.profiles)) {
        candidate = cleanProfiles(payload.profiles);
        message = "Windows・Mac・旧版の全学習記録をバックアップの内容に置き換えますか？";
      } else throw new Error("invalid backup file");
      if (!window.confirm(message)) return;
      if (!saveProfiles(candidate)) return;
      profiles = candidate;
      if (payload.version === 2 && ["win", "mac"].includes(payload.os)) selectOS(payload.os);
      state.progress = profiles[state.os];
      state.dailyQueue = []; state.dailyIndex = 0;
      state.done = false; state.hint = false; state.feedback = ""; state.feedbackType = "";
      state.gameStep = 0; state.gameQuestion = chooseNext(gamePool(), state.progress)?.id || "copy";
      state.gameHint = false; state.gameFeedback = ""; state.gameJump = false; state.gameMotionToken++;
      render();
      flash("学習記録を読み込みました。");
    } catch { flash("正しいShortcut Catのバックアップファイルを選んでください。"); }
  }
  const scene = () => state.view + (state.edit ? "+play" : state.result ? "+result" : "");
  // While a screen is about to move, painting waits: the move paints the latest state itself.
  function render() {
    if (moving) return;
    const tab = TAB[state.view] || state.view;
    for (const btn of document.querySelectorAll(".nav-btn")) {
      const active = btn.dataset.view === tab;
      btn.classList.toggle("active",active);
      if(active) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    }
    const at = ["home", "tree", "practice", "scenarios", "library"].indexOf(tab), glow = document.querySelector(".nav-glow");
    if (glow?.style) { glow.style.opacity = at < 0 ? 0 : 1; if (at >= 0) glow.style.transform = "translateX(" + at * 100 + "%)"; }
    if (!state.osChosen) { main.innerHTML = renderOSChoice(); painted = "os"; return; }
    const html = ({
      home: renderHome,
      tree: renderTree,
      keyboard: renderKeyboard,
      skills: renderSkillList,
      practice: renderPractice,
      scenarios: renderScenarios,
      edit: renderEdit,
      library: renderLibrary,
      game: renderGame,
      guide: renderGuide,
      check: renderCheck
    })[state.view]() + (progressReadError ? '<p class="notice" role="alert">既存の学習記録を読み込めませんでした。上書きを防止しています。</p>' : "");
    // The map and the keyboard hold listeners and positions of their own, so they are always built anew.
    if (painted === scene() && !["tree", "keyboard"].includes(state.view)) ui.morph(main, html); else {
      const group = () => main.querySelector?.(".seg-page"), before = group();
      main.innerHTML = html;
      const after = group();
      if (before && after?.getAttribute("aria-label") === before.getAttribute("aria-label")) ui.slide(after.firstElementChild, before.firstElementChild.style.transform);
    }
    painted = scene();
    mountedMap = null;
    if (state.view === "tree") mountTree();
    if (state.view === "keyboard") revealKey();
    if (state.view === "edit" && state.edit) (state.edit.done ? document.querySelector("[data-edit-next]") : document.getElementById("edit-stage"))?.focus({ preventScroll: true });
    if (state.view === "practice" && (state.done || state.result)) document.querySelector(state.result ? "[data-result]" : "[data-next]")?.focus({preventScroll:true});
    else if (state.view === "practice" && state.captureEnabled && modeOf(BY_ID[state.question], state.keyboardLocked) === "physical") document.getElementById("key-capture")?.focus({ preventScroll: true });
    if (state.view === "check" && !document.activeElement?.closest?.("[data-check-at]")) document.getElementById("check-stage")?.focus({ preventScroll: true });
    if (state.focusAfter) { document.querySelector(state.focusAfter)?.focus({ preventScroll: true }); state.focusAfter = ""; }
  }
  function travel(direction) {
    moving = true;
    ui.travel(() => { moving = false; render(); window.scrollTo({ top: 0, behavior: "instant" }); }, direction);
  }
  // next: state that belongs to the new screen (an opened challenge, a result).
  function setView(view, next = {}) {
    if (!VIEWS.includes(view)) return;
    const from = scene(), step = VIEWS.indexOf(view) - VIEWS.indexOf(state.view);
    if (view !== state.view) {
      state.edit = null;
      if (view !== "practice") {state.dailyQueue = []; state.dailyIndex = 0;}
      safeUnlock(); state.captureEnabled = true;
      state.catMotion = ""; state.catMotionToken++;
    }
    state.virtualKeys = []; state.missed = ""; state.result = null;
    state.checkAt = state.checkNote = state.checkLast = "";
    const opened = !state.edit && next.edit;
    Object.assign(state, next);
    state.view = view;
    // One step back in the browser or on the phone is one screen back. Browsers may refuse a burst of steps.
    try { history[location.hash !== "#" + view || opened ? "pushState" : "replaceState"](null, "", "#" + view); } catch {}
    if (scene() !== from) travel(step < 0 || (!step && !state.edit && !state.result) ? "back" : "forward");
    else { render(); window.scrollTo({ top: 0, behavior: "instant" }); }
  }
  function startScenario(id){
    if(!Object.hasOwn(SCENARIO_BY_ID,id))return;
    const s=SCENARIO_BY_ID[id];
    state.dailyQueue=[...s.steps];state.dailyIndex=0;state.queueOrigin="scenarios";state.scenarioId=id;state.scenarioAnswers=[];
    startPractice(s.steps[0],false,true);
  }
  function startDaily() {
    state.queueOrigin="home"; state.scenarioId="";state.scenarioAnswers=[];
    state.dailyQueue = reviewPlan(SHORTCUTS,state.progress,localDay()).map(x=>x.item.id);
    state.dailyIndex = 0;
    if (!state.dailyQueue.length) { flash("今日の復習はありません。スキルツリーから自由に練習できます。"); return; }
    startPractice(state.dailyQueue[0],false,true);
  }
  function startFocused() {
    const queue=focusedQueue(currentSkillList(),skillLimit());
    if(!queue.length)return;
    state.dailyQueue=queue;state.dailyIndex=0;state.queueOrigin="skills";state.scenarioId="";state.scenarioAnswers=[];
    startPractice(queue[0],false,true);
  }
  // One field or one key, five at a time: due reviews first, then skills whose groundwork is done.
  function startSet(items, origin) {
    const rank=item=>progressFor(item)*2+(isOpen(state.progress,item)?0:1);
    const queue=focusedQueue([...reviewPlan(items.filter(progressFor),state.progress,localDay()).map(x=>x.item),...items.slice().sort((a,b)=>rank(a)-rank(b))],5);
    if(!queue.length)return;
    state.dailyQueue=queue;state.dailyIndex=0;state.queueOrigin=origin;state.scenarioId="";state.scenarioAnswers=[];
    startPractice(queue[0],false,true);
  }
  function startPractice(id, motion = false, keepDaily = false) {
    if (!keepDaily) {state.dailyQueue = []; state.dailyIndex = 0;}
    if (!state.dailyIndex) state.setLog = [];
    const item = BY_ID[id] || SHORTCUTS[0];
    state.virtualKeys = [];
    state.question = item.id;
    state.selected = item.id; state.category = item.category; state.mapView = { zoom: state.mapView.zoom };
    state.practiceCategory = item.category;
    state.hint = false;
    state.done = false;
    state.feedback = "";
    state.feedbackType = ""; state.missed = ""; state.earned = false; state.startLevel = progressFor(item);
    state.catMotion = ""; state.catMotionToken++;
    if (motion && state.view === "practice") playPracticeMotion("walk");
    setView("practice");
  }
  function nextPractice() {
    if (!state.done) return;
    if (state.dailyQueue.length) {
      state.dailyIndex++;
      if (state.dailyIndex >= state.dailyQueue.length) {
        const origin=state.queueOrigin;
        let saved=true;
        if(origin==="scenarios"){
          const candidate=scenarioCompletion(state.progress,state.scenarioId,state.scenarioAnswers,localDay());
          const next={...profiles,[state.os]:candidate};
          saved=saveProfiles(next);if(saved){profiles=next;state.progress=candidate;}
        }
        const items=[...new Set(state.setLog.map(x=>x.id))].map(id=>({id,before:state.setLog.find(x=>x.id===id).before,after:progressFor(BY_ID[id])}));
        setView("practice",{dailyQueue:[],dailyIndex:0,done:false,hint:false,hintUsed:false,feedback:"",feedbackType:"",result:{origin,saved,items,scenarioId:state.scenarioId,workTitle:origin==="scenarios"?SCENARIO_BY_ID[state.scenarioId].title:""}});return;
      }
      startPractice(state.dailyQueue[state.dailyIndex],true,true);
      return;
    }
    const candidates = SHORTCUTS.filter(item => item.category === state.practiceCategory);
    const next = chooseNext(candidates, state.progress, state.question) || SHORTCUTS[0];
    startPractice(next.id, true);
  }
  function repeatSet() {
    const {origin,items,scenarioId}=state.result;
    if(origin==="scenarios"){startScenario(scenarioId);return;}
    state.dailyQueue=items.map(x=>x.id);state.dailyIndex=0;state.queueOrigin=origin;
    startPractice(state.dailyQueue[0],false,true);
  }
  // picked: the keys chosen or pressed, shown on stage when they miss.
  function recordPractice(kind, pressed = "", picked = []) {
    if (state.done) return;
    const before = progressFor(BY_ID[state.question]);
    state.progress = record(state.progress, state.question, kind, localDay(), {assisted:state.hint});
    persist();
    if (kind === "wrong") {
      state.feedback = (pressed ? "押したキーは " + escapeHtml(pressed) + " です。" : "惜しい！ 違うキーです。") + "もう一度試してみましょう。";
      state.feedbackType = "error"; state.missed = state.hint || !picked.length ? "" : picked;
    } else {
      state.setLog.push({ id: state.question, before: state.startLevel }); state.missed = "";
      state.earned = kind !== "manual" && !state.hint;
      if(state.queueOrigin==="scenarios"&&state.dailyQueue.length)state.scenarioAnswers.push({id:state.question,kind,assisted:state.hint===true});
      state.done = true;
      state.hintUsed = state.hint;
      state.hint = true;
      state.feedback = kind === "correct" ? "正解！" : kind === "virtual" ? "正解！ 画面入力として記録しました。" :
        "自己確認を記録しました。次は実際の操作でも試してみましょう。";
      state.feedbackType = "success";
      // A hinted question returns once at the end of the set, so it is answered from memory too.
      const again = kind !== "manual" && state.hintUsed && state.dailyQueue.length && state.queueOrigin !== "scenarios" && state.dailyQueue.indexOf(state.question) === state.dailyQueue.lastIndexOf(state.question);
      if (again) { state.dailyQueue.push(state.question); state.feedback += " 答えを見た操作は、最後にもう一度出題します。"; }
      const now = progressFor(BY_ID[state.question]);
      if (now < 2 && kind !== "manual") state.feedback += " " + nextStep(BY_ID[state.question]);
      if (before < 2 && now >= 2) {
        const next = nextSkills(state.question).filter(item => isOpen(state.progress, item) && progressFor(item) < 2);
        state.feedback += "<br><strong>スキルを習得しました。</strong>" + (next.length ? " 次のおすすめは「" + next.map(item => item.title).join("」「") + "」です。" : "");
      }
    }
    playPracticeMotion(kind === "wrong" ? "confused" : "happy");
    render();
    if (kind === "wrong") ui.play(document.getElementById("key-slots"), "shake");
  }
  function gameAdvance(isAuto) {
    if (state.gameStep >= 5) return;
    state.progress = record(state.progress, state.gameQuestion, isAuto ? "correct" : "manual", localDay(), {assisted:state.gameHint});
    persist();
    state.gameStep++;
    state.gameJump = true;
    const motion = ++state.gameMotionToken;
    state.gameFeedback = isAuto ? "正解！ ネコが進みました。" : "自分で確認して、ネコが進みました。";
    const next = chooseNext(gamePool(), state.progress, state.gameQuestion);
    if (next) state.gameQuestion = next.id;
    state.gameHint = false;
    render();
    window.setTimeout(() => {
      if (motion !== state.gameMotionToken) return;
      state.gameJump = false;
      if (state.view === "game") render();
    }, 900);
  }
  main.addEventListener("click", event => {
    const btn = event.target.closest("button");
    if (!btn) return;
    if (btn.dataset.osChoice) { selectOS(btn.dataset.osChoice); return; }
    if (!state.osChosen) return;
    if (btn.dataset.capture === "lock") startLock();
    else if (btn.dataset.capture === "stop" || btn.dataset.capture === "pause") {
      safeUnlock(); state.captureEnabled = btn.dataset.capture !== "pause"; state.virtualKeys = []; render();
    } else if (btn.dataset.capture === "resume") { state.captureEnabled = true; render(); }
    else if (btn.dataset.vkey) {
      state.missed = "";
      const key = btn.dataset.vkey, mods = ["Ctrl","Shift","Alt","Option","⌘","Win","Fn"];
      if (state.virtualKeys.includes(key)) state.virtualKeys = state.virtualKeys.filter(x => x !== key);
      else state.virtualKeys = mods.includes(key) ? [...state.virtualKeys,key] : [...state.virtualKeys.filter(x => mods.includes(x)),key];
      render();
      document.querySelector('[data-vkey="' + key + '"]')?.focus({preventScroll:true});
    } else if (btn.dataset.vreset) { state.virtualKeys = []; render(); }
    else if (btn.dataset.vsubmit) submitVirtual();
    else if (btn.dataset.view) setView(btn.dataset.view);
    else if (btn.dataset.check && state.view === "check") checkClick(btn.dataset.check);
    else if (btn.dataset.checkAt && state.view === "check") { state.checkAt = btn.dataset.checkAt; state.checkNote = state.checkLast = ""; render(); document.getElementById("check-stage")?.focus(); }
    else if (btn.hasAttribute("data-share")) shareLink();
    else if (btn.hasAttribute("data-export")) exportProgress();
    else if (btn.hasAttribute("data-install")) requestInstall();
    else if (btn.dataset.category) {
      if (state.view === "tree") selectNode("hub:" + btn.dataset.category, false, true);
      else { state.selected = "hub:" + btn.dataset.category; state.category = btn.dataset.category; state.mapView = { zoom: state.mapView.zoom }; setView("tree"); }
    } else if (btn.dataset.node) selectNode(btn.dataset.node, false, btn.dataset.reveal !== undefined);
    else if (btn.dataset.fieldPractice) startSet(SHORTCUTS.filter(item => item.category === btn.dataset.fieldPractice), "tree");
    else if (btn.dataset.keyPractice) startSet(skillsOn(board().keys.find(k => k.id === btn.dataset.keyPractice)?.tokens || []), "keyboard");
    else if (btn.dataset.key) selectKey(btn.dataset.key);
    else if (keyboard.LAYOUTS.includes(btn.dataset.keyLayout)) selectLayout(btn.dataset.keyLayout);
    else if (btn.dataset.mapTool) return;
     else if (btn.dataset.favorite) changeFavorite(btn.dataset.favorite);
    else if (btn.dataset.focused==="start"&&state.view==="skills") startFocused();
    else if (btn.dataset.scenario&&["scenarios","tree"].includes(state.view)) startScenario(btn.dataset.scenario);
    else if (btn.dataset.edit) startEdit(btn.dataset.edit);
    else if (btn.dataset.editRestart && state.edit) startEdit(state.edit.id);
    else if (btn.dataset.editNext && state.edit) nextEdit();
    else if (btn.dataset.editList) setView("edit", { edit: null });
    else if (btn.dataset.editHint && state.edit) { state.edit.hinted = true; render(); }
    else if (btn.dataset.editOp && state.edit) {
      state.edit.palette = true;
      applyEdit(btn.dataset.editOp, false);
      if (!state.edit.done) document.querySelector('[data-edit-op="' + btn.dataset.editOp + '"]')?.focus({ preventScroll: true });
    }
    else if (btn.dataset.skillReset) {
      state.skillQuery="";state.skillCategory="all";state.skillFilter="all";state.skillSort="curriculum";render();
      document.querySelector("[data-skill-reset]")?.focus({preventScroll:true});
    } else if (btn.dataset.skillDetail && Object.hasOwn(BY_ID,btn.dataset.skillDetail)) {
      const item=BY_ID[btn.dataset.skillDetail];state.category=item.category;state.selected=item.id;state.mapView={zoom:state.mapView.zoom};setView("tree",{focusAfter:'[data-node="'+item.id+'"]'});
    } else if (btn.dataset.daily === "start") startDaily();
    else if (btn.dataset.goPractice) startPractice(btn.dataset.goPractice);
    else if (btn.dataset.next) nextPractice();
    else if (btn.dataset.result && state.result) { if (btn.dataset.result === "again") repeatSet(); else setView(state.result.origin); }
    else if (btn.dataset.practiceField) {
      const next = chooseNext(SHORTCUTS.filter(item => item.category === btn.dataset.practiceField), state.progress);
      if (next) startPractice(next.id);
    }
    else if (btn.dataset.hint === "practice") { state.hint = true; render(); }
    else if (btn.dataset.hint === "game") { state.gameHint = true; render(); }
    else if (btn.dataset.mark === "practice") recordPractice("manual");
    else if (btn.dataset.mark === "game") gameAdvance(false);
    else if (btn.hasAttribute("data-game-restart")) {
      state.gameStep = 0;
      state.gameHint = false;
      state.gameFeedback = "";
      state.gameQuestion = chooseNext(gamePool(), state.progress)?.id || "copy";
      render();
    }
  });
  main.addEventListener("change", event => {
    const {id,value}=event.target;
    if(id==="import-file")importProgress(event.target.files?.[0]);
    else if(state.view==="skills"&&id==="skill-category"&&(value==="all"||CATEGORIES.some(c=>c.id===value))){
      state.skillCategory=value;render();document.getElementById(id)?.focus();
    }else if(state.view==="skills"&&id==="skill-filter"&&SKILL_FILTERS.includes(value)){
      state.skillFilter=value;render();document.getElementById(id)?.focus();
    }else if(state.view==="skills"&&id==="skill-sort"&&SKILL_SORTS.includes(value)){
      state.skillSort=value;render();document.getElementById(id)?.focus();
    }else if(state.view==="skills"&&id==="skill-limit"&&["5","10","all"].includes(value)){
      state.skillLimit=value;render();document.getElementById(id)?.focus();
    }
  });
  function updateSearch(event){
    const id=event.target.id;
    if(!["shortcut-search","skill-query"].includes(id)||event.isComposing)return;
    const key=id==="skill-query"?"skillQuery":"search";
    if(state[key]===event.target.value)return;
    state[key]=event.target.value;
    const at=event.target.selectionStart;render();
    const input=document.getElementById(id);input?.focus();
    try{input?.setSelectionRange(at,at);}catch{}
  }
  main.addEventListener("input",updateSearch);
  main.addEventListener("compositionend",updateSearch);
  document.querySelector(".topbar").addEventListener("click", event => {
    const button = event.target.closest("[data-view]");
    if (button) setView(button.dataset.view);
  });
  document.querySelector(".brand").addEventListener("click", event => {
    event.preventDefault();
    setView("home");
  });
  window.addEventListener("hashchange", () => {
    const view = location.hash.slice(1);
    if (view !== state.view && VIEWS.includes(view)) setView(view);
  });
  window.addEventListener("popstate", () => {
    const view = location.hash.slice(1) || "home";
    if (VIEWS.includes(view) && (view !== state.view || state.edit || state.result)) setView(view, { edit: null });
  });
  history.scrollRestoration = "manual"; // every screen starts at its top
  osSelect.addEventListener("change", () => selectOS(osSelect.value));
  function stopOnLoss() {
    if (!state.keyboardLocked && !state.keyboardPending) return;
    safeUnlock(); state.captureEnabled = false;
    if (activeTraining()) render();
  }
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) stopOnLoss(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) stopOnLoss(); });
  window.addEventListener("blur", () => { stopOnLoss(); showHeld({}); });
  document.addEventListener("keyup", showHeld);
  document.addEventListener("touchstart", () => {}, { passive: true }); // iOS shows :active only when someone listens
  window.addEventListener("pagehide", () => safeUnlock(false));
  document.addEventListener("keydown", event => {
    if (state.view === "keyboard" && state.osChosen) { keyboardKeydown(event); return; }
    if (state.view === "edit" && state.osChosen) { editKeydown(event); return; }
    if (state.view === "check" && state.osChosen) { checkKeydown(event); return; }
    if (!activeTraining()) return;
    if (state.result) {
      if (event.key === "Enter" && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey && event.target?.dataset?.result !== "again") { event.preventDefault(); setView(state.result.origin); }
      return;
    }
    showHeld(event);
    if (event.key === "Escape" && (state.keyboardLocked || state.keyboardPending)) {
      event.preventDefault(); safeUnlock(); state.captureEnabled = false; render(); return;
    }
    if (event.isComposing || event.keyCode === 229 || event.key === "Process") return;
    if (event.repeat) {
      if (state.view === "practice" && event.key === "Enter" && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
        const target = event.target;
        if (target?.dataset?.next) event.preventDefault();
      }
      return;
    }
    const tag = event.target?.tagName?.toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || event.target?.isContentEditable) return;
    if (state.view === "practice" && state.done && event.key === "Enter" && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey && (tag !== "button" || event.target?.dataset?.next)) {
      event.preventDefault(); nextPractice(); return;
    }
    if (!state.captureEnabled || (typeof document.hasFocus === "function" && !document.hasFocus())) return;
    if (tag === "button" || tag === "a") return;
    const item = state.view === "practice" ? BY_ID[state.question] : BY_ID[state.gameQuestion];
    const mode = modeOf(item, state.keyboardLocked);
    const key = String(event.key || "").toLowerCase();
    const modified = Boolean(event.ctrlKey || event.metaKey);
    const modifierOnly = ["control","meta","shift","alt","altgraph"].includes(key);
    const trainingKeys = ["a","b","c","f","i","l","n","p","s","t","u","v","w","x","y","z","tab"];
    if (modified && !modifierOnly && trainingKeys.includes(key) && event.cancelable !== false) event.preventDefault();
    if (mode !== "physical" || (state.view === "practice" && state.done) ||
      (state.view === "game" && state.gameStep >= 5)) return;
    if (matchesShortcut(event, item, state.os, state.keyboardLocked)) {
      if (event.cancelable === false) return;
      event.preventDefault();
      if (state.view === "practice") recordPractice("correct");
      else gameAdvance(true);
      return;
    }
    if (isAnswerAttempt(event)) {
      if (event.cancelable !== false) event.preventDefault();
      const pressed = describeKeys(event, state.os);
      if (state.view === "practice") recordPractice("wrong", pressed, pressed.split(" + "));
      else { state.progress=record(state.progress,state.gameQuestion,"wrong",localDay()); persist(); state.gameFeedback = "押したキーは " + escapeHtml(pressed) + " です。答えを見ても大丈夫です。"; render(); ui.play(document.getElementById("key-slots"), "shake"); }
    }
  }, true);
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installEvent = event;
    if (state.view === "guide") render();
  });
  window.addEventListener("appinstalled", () => {
    installEvent = null;
    flash("Shortcut Catを追加しました。");
    if (state.view === "guide") render();
  });
  function showUpdate(){
    const bar=document.getElementById("update-bar");
    if(!bar)return;
    bar.hidden=false;
    bar.onclick=event=>{const button=event.target.closest("button");if(button?.dataset.update==="now")location.reload();else if(button)bar.hidden=true;};
  }
  function offlineStatus(value){
    if(state.offlineStatus===value)return;
    state.offlineStatus=value;
    if(state.view==="guide")render();
  }
  if(typeof navigator!=="undefined" && navigator.serviceWorker && (location.protocol==="https:"||window.isSecureContext===true)){
    const worker=navigator.serviceWorker;
    const update=()=>offlineStatus(worker.controller?"ready":"checking");
    let running=Boolean(worker.controller),looked=Date.now();
    // A worker that replaces another one means that a newer version has just been stored.
    worker.addEventListener("controllerchange",()=>{if(running)showUpdate();running=true;update();});
    // An installed app can stay open for days, so look again when it comes back into view.
    document.addEventListener("visibilitychange",()=>{
      if(document.hidden||Date.now()-looked<3600000)return;
      looked=Date.now();worker.getRegistration().then(x=>x?.update()).catch(()=>{});
    });
    update();
    window.addEventListener("load",()=>{
      worker.register("./sw.js").then(()=>worker.ready).then(update).catch(()=>offlineStatus("error"));
    });
  }else offlineStatus("unavailable");
    state.gameQuestion = chooseNext(gamePool(), state.progress)?.id || "copy";
  render();
})();
