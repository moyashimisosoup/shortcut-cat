/* Shortcut Cat: public, dependency-free curriculum and key-matching functions. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.ShortcutCatCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const CATEGORIES = [
    { id: "basic", label: "基本操作", icon: "◉", description: "最初に覚えたい、毎日使うキー" },
    { id: "editing", label: "文章編集", icon: "✎", description: "文書・メールの操作を軽快に" },
    { id: "browser", label: "ブラウザ", icon: "▤", description: "タブの行き来をもっと素早く" },
    { id: "window", label: "ウィンドウ", icon: "▣", description: "画面・アプリを切り替える" },
    { id: "files", label: "ファイル管理", icon: "▧", description: "フォルダーを扱う基本動作" }
  ];
  // Only safe-ish shortcuts are offered for Web key capture; OS/browser reserved ones use self-check.
  // Even auto entries can be intercepted by a browser. Every practice question has a fallback.
  const raw = [
    ["copy","basic","コピーする","選択した文字やファイルをコピーします。","Ctrl+C","⌘+C",1],
    ["paste","basic","貼り付ける","コピーした内容を貼り付けます。","Ctrl+V","⌘+V",1],
    ["cut","basic","切り取る","選択したものを切り取り、別の場所に移します。","Ctrl+X","⌘+X",1],
    ["undo","basic","元に戻す","直前の操作を取り消します。","Ctrl+Z","⌘+Z",1],
    ["redo","basic","やり直す","取り消した操作をやり直します。","Ctrl+Y","⌘+Shift+Z",1],
    ["select-all","basic","すべて選択","表示中の文章などをまとめて選択します。","Ctrl+A","⌘+A",1],
    ["bold","editing","太字にする","対応するエディターで太字を切り替えます。","Ctrl+B","⌘+B",1],
    ["italic","editing","斜体にする","対応するエディターで斜体を切り替えます。","Ctrl+I","⌘+I",0],
    ["underline","editing","下線を付ける","対応するエディターで下線を切り替えます。","Ctrl+U","⌘+U",0],
    ["find","editing","ページ内を検索","開いているページや文書の文字を探します。","Ctrl+F","⌘+F",0],
    ["save","editing","保存する","対応するアプリで現在の内容を保存します。","Ctrl+S","⌘+S",0],
    ["print","editing","印刷する","印刷画面を開きます。","Ctrl+P","⌘+P",0],
    ["new-tab","browser","新しいタブ","ブラウザで新しいタブを開きます。","Ctrl+T","⌘+T",0],
    ["close-tab","browser","タブを閉じる","現在のタブを閉じます。","Ctrl+W","⌘+W",0],
    ["restore-tab","browser","閉じたタブを復元","直前に閉じたタブを復元します。","Ctrl+Shift+T","⌘+Shift+T",0],
    ["next-tab","browser","次のタブへ","右隣のブラウザタブに移動します。","Ctrl+Tab","Ctrl+Tab",0],
    ["prev-tab","browser","前のタブへ","左隣のブラウザタブに移動します。","Ctrl+Shift+Tab","Ctrl+Shift+Tab",0],
    ["address","browser","アドレスバーへ","ブラウザのアドレス入力欄を選択します。","Ctrl+L","⌘+L",0],
    ["switch-app","window","アプリを切り替える","開いているアプリの切り替え画面を使います。","Alt+Tab","⌘+Tab",0],
    ["desktop","window","デスクトップを表示","開いているウィンドウをよけてデスクトップを見ます。","Win+D","Fn+F11",0],
    ["screen-shot","window","範囲スクリーンショット","画面の指定範囲を画像として取得します。","Win+Shift+S","⌘+Shift+4",0],
    ["lock","window","画面をロック","端末をロックします。","Win+L","Ctrl+⌘+Q",0],
    ["minimize","window","ウィンドウをしまう","Windowsは現在のウィンドウを縮小/最小化、Macは最小化します。","Win+ArrowDown","⌘+M",0],
    ["app-fullscreen","window","画面を広く使う","Windowsは最大化、Macは対応アプリをフルスクリーンにします。","Win+ArrowUp","Ctrl+⌘+F",0],
    ["new-folder","files","新しいフォルダー","エクスプローラー / Finderでフォルダーを作成します。","Ctrl+Shift+N","⌘+Shift+N",0],
    ["rename","files","名前を変更","選択中のファイル名・フォルダー名を変更します。","F2","Return",0],
    ["file-search","files","ファイルを探す","Windows検索 / MacのSpotlightを開きます。","Win+S","⌘+Space",0],
    ["file-info","files","ファイル情報を見る","Windowsのプロパティ / Macの情報を見る画面を開きます。","Alt+Enter","⌘+I",0],
    ["trash","files","ごみ箱に移す","選択中のファイルをごみ箱へ移します。","Delete","⌘+Delete",0],
    ["new-file-window","files","管理ウィンドウを開く","エクスプローラー / Finderで新しいウィンドウを開きます。","Ctrl+N","⌘+N",0]
  ];
  const SHORTCUTS = raw.map(([id, category, title, description, win, mac, auto]) =>
    Object.freeze({ id, category, title, description, win, mac, auto: Boolean(auto) }));
  const BY_ID = Object.fromEntries(SHORTCUTS.map(item => [item.id, item]));
  // Curated snapshots of fictitious tasks, not an actual editor/clipboard or browser.
  const SCENARIOS=[
    {id:"duplicate-note",title:"文章を複製する",goal:"左のメモを残したまま、右のメモにも同じ文章を作ります。コピー後は教材内の移動先へ自動で切り替えます。",labels:["元のメモ","複製先"],steps:["select-all","copy","paste"],
      snapshots:[
        {left:"明日の予定を確認する。",right:"",note:"最初に元のメモ全体を選択します。"},
        {left:"明日の予定を確認する。",right:"",note:"選択した文章をコピーします。",selected:true},
        {left:"明日の予定を確認する。",right:"",note:"教材内のコピー完了。右のメモへ移動しました。",buffer:"明日の予定を確認する。"},
        {left:"明日の予定を確認する。",right:"明日の予定を確認する。",note:"複製できました。元のメモも残っています。",buffer:"明日の予定を確認する。"}]},
    {id:"move-note",title:"文章を別の場所へ移す",goal:"元の文章を切り取り、右のメモへ移します。切り取り後は教材内の移動先へ自動で切り替えます。",labels:["元のメモ","移動先"],steps:["select-all","cut","paste"],
      snapshots:[
        {left:"来週の資料を準備する。",right:"",note:"移す文章全体を選択します。"},
        {left:"来週の資料を準備する。",right:"",note:"選択した文章を切り取ります。",selected:true},
        {left:"",right:"",note:"教材内の切り取り完了。右のメモへ移動しました。",buffer:"来週の資料を準備する。"},
        {left:"",right:"来週の資料を準備する。",note:"文章を移せました。",buffer:"来週の資料を準備する。"}]},
    {id:"undo-redo",title:"編集を取り消して復元する",goal:"時刻を変更した文章を元に戻し、もう一度変更後の状態に戻します。",labels:["編集中のメモ","編集履歴"],steps:["undo","redo"],
      snapshots:[
        {left:"会議は11時です。",right:"10時 → 11時",note:"直前の変更を取り消します。"},
        {left:"会議は10時です。",right:"取り消し済み",note:"取り消した変更をやり直します。"},
        {left:"会議は11時です。",right:"変更を復元済み",note:"変更を復元できました。"}]},
    {id:"restore-browser-tab",title:"閉じたタブを復元する",goal:"架空のタブを閉じ、復元します。実際のブラウザには影響しません。",labels:["開いているタブ","最近閉じたタブ"],steps:["close-tab","restore-tab"],
      snapshots:[
        {left:"ホーム ｜ 調べもの",right:"",note:"調べものタブを閉じる操作を画面上で選びます。"},
        {left:"ホーム",right:"調べもの",note:"閉じたタブを復元する操作を選びます。"},
        {left:"ホーム ｜ 調べもの",right:"",note:"教材内のタブが復元されました。"}]}
  ];
  const SCENARIO_BY_ID=Object.fromEntries(SCENARIOS.map(s=>[s.id,s]));
  function scenarioSnapshot(id,completed){
    if(!Object.hasOwn(SCENARIO_BY_ID,id)||!Number.isInteger(completed))return null;
    const s=SCENARIO_BY_ID[id];
    if(completed<0||completed>s.steps.length)return null;
    return {...s.snapshots[completed]};
  }
  function scenarioCompletion(progress,id,answers,day){
    const out=safeProgress(progress);
    if(!Object.hasOwn(SCENARIO_BY_ID,id)||!Array.isArray(answers)||answers.length!==SCENARIO_BY_ID[id].steps.length||!calendarDay(day))return out;
    if(!answers.every((a,i)=>a&&a.id===SCENARIO_BY_ID[id].steps[i]&&["correct","virtual","manual"].includes(a.kind)))return out;
    const runs=out.scenarioRuns||{},old=runs[id]||{runs:0,physical:0,lastDay:""};
    const physical=answers.every(a=>a.kind==="correct"&&a.assisted===false);
    runs[id]={runs:Math.min(100000,old.runs+1),physical:Math.min(100000,old.physical+(physical?1:0)),lastDay:day};
    out.scenarioRuns=runs;return out;
  }
  const modifierTokens = new Set(["ctrl","⌘","cmd","command","shift","alt","option","win","fn"]);
  function parseCombo(combo) {
    if (typeof combo !== "string" || !combo) return null;
    const tokens = combo.split("+").map(token => token.trim());
    const last = tokens[tokens.length - 1];
    return { modifiers: tokens.slice(0, -1).map(t => t.toLowerCase()), key: last };
  }
  const BROWSER_RESERVED = new Set(["new-tab","close-tab","restore-tab","next-tab","prev-tab","address","find","save","print","new-folder","new-file-window","italic","underline"]);
  function practiceMode(item, locked = false) {
    if (!item) return "virtual";
    if (item.auto) return "physical";
    return locked && BROWSER_RESERVED.has(item.id) ? "physical" : "virtual";
  }
  function matchesVirtual(selected, item, os) {
    if (!item || !Array.isArray(selected)) return false;
    const parts = (os === "mac" ? item.mac : item.win).split("+").map(x => x.toLowerCase());
    const actual = selected.map(x => x.toLowerCase());
    return parts.length === actual.length && parts.every(x => actual.includes(x)) && new Set(actual).size === actual.length;
  }
  function matchesShortcut(event, item, os, locked = false) {
    if (!event || !item || practiceMode(item, locked) !== "physical") return false;
    const combo = parseCombo(os === "mac" ? item.mac : item.win);
    if (!combo) return false;
    const m = combo.modifiers;
    if (m.some(mod => !modifierTokens.has(mod))) return false;
    if (m.includes("win") || m.includes("fn")) return false;
    const expected = combo.key.toLowerCase();
    const actual = String(event.key || "").toLowerCase();
    const code = String(event.code || "").toLowerCase();
    const keyMatch = actual === expected || code === "key" + expected || code === "digit" + expected;
    return keyMatch &&
      Boolean(event.ctrlKey) === m.includes("ctrl") &&
      Boolean(event.metaKey) === (m.includes("⌘") || m.includes("cmd") || m.includes("command")) &&
      Boolean(event.shiftKey) === m.includes("shift") &&
      Boolean(event.altKey) === (m.includes("alt") || m.includes("option"));
  }
  function calendarDay(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
    const d = new Date(value + "T00:00:00Z");
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === value ? value : "";
  }
  function addDays(day,n) {
    if (!calendarDay(day)) return "";
    const d=new Date(day+"T00:00:00Z"); d.setUTCDate(d.getUTCDate()+n);
    return d.toISOString().slice(0,10);
  }
  function initialProgress() { return { version: 1, items: {} }; }
  function safeProgress(value) {
    if (!value || value.version !== 1 || typeof value.items !== "object" || !value.items) return initialProgress();
    const items = {};
    for (const [id, stat] of Object.entries(value.items)) {
      if (!BY_ID[id] || !stat || typeof stat !== "object") continue;
      items[id] = {
        attempts: Math.max(0, Math.min(100000, Number(stat.attempts) || 0)),
        correct: Math.max(0, Math.min(100000, Number(stat.correct) || 0)),
        streak: Math.max(0, Math.min(1000, Number(stat.streak) || 0)),
        manual: Math.max(0, Math.min(100000, Number(stat.manual) || 0)),
        virtual: Math.max(0, Math.min(100000, Number(stat.virtual) || 0)),
        days: Array.isArray(stat.days) ? stat.days.filter(v => /^\d{4}-\d{2}-\d{2}$/.test(v)).slice(-15) : [],
        manualDays: Array.isArray(stat.manualDays) ? stat.manualDays.filter(v => /^\d{4}-\d{2}-\d{2}$/.test(v)).slice(-15) : [],
        recent: Array.isArray(stat.recent) ? stat.recent.filter(e=>e && ["correct","wrong","manual","virtual"].includes(e.kind) && calendarDay(e.day)).slice(-8).map(e=>({kind:e.kind,day:e.day,assisted:e.assisted===true})) : []
      };
    }
    const favorites=Array.isArray(value.favorites)?[...new Set(value.favorites.filter(id=>typeof id==="string"&&Object.hasOwn(BY_ID,id)))]:[];
    const scenarioRuns={};
    for(const s of SCENARIOS){
      const v=value.scenarioRuns?.[s.id];if(!v||typeof v!=="object")continue;
      const runs=Math.floor(Math.max(0,Math.min(100000,Number(v.runs)||0)));
      if(!runs)continue;
      scenarioRuns[s.id]={runs,physical:Math.floor(Math.max(0,Math.min(runs,Number(v.physical)||0))),lastDay:calendarDay(v.lastDay)};
    }
    return { version: 1, items, ...(favorites.length?{favorites}:{}), ...(Object.keys(scenarioRuns).length?{scenarioRuns}:{}) };
  }
  function record(progress, id, kind, date, options = {}) {
    if (!BY_ID[id] || !["correct","wrong","manual","virtual"].includes(kind)) return safeProgress(progress);
    const result = safeProgress(progress);
    const current = result.items[id] || { attempts: 0, correct: 0, streak: 0, manual: 0, virtual: 0, days: [], manualDays: [] };
    current.attempts += 1;
    if (kind === "correct") {
      current.correct += 1;
      current.streak += 1;
      const day = String(date || "").slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(day) && !current.days.includes(day)) current.days.push(day);
      current.days = current.days.slice(-15);
    } else if (kind === "wrong") current.streak = 0;
    else {
      if (kind === "virtual") current.virtual += 1;
      else current.manual += 1;
      const day = String(date || "").slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(day) && !current.manualDays.includes(day)) current.manualDays.push(day);
      current.manualDays = current.manualDays.slice(-15);
    }
    const day=calendarDay(date);
    if(day) current.recent=[...(current.recent||[]),{kind,day,assisted:options.assisted===true}].slice(-8);
    result.items[id] = current;
    return result;
  }
  function level(progress, id) {
    const stat = progress && progress.items && progress.items[id];
    if (!stat || !stat.attempts) return 0;
    if (stat.correct >= 5 && stat.streak >= 3 && stat.days && stat.days.length >= 2) return 3;
    // Manual reviews can also progress, but require multiple separate days. UI marks them as self-checked.
    if ((stat.manual + (stat.virtual || 0)) >= 5 && stat.manualDays && stat.manualDays.length >= 3) return 3;
    if (stat.correct >= 3 || ((stat.manual + (stat.virtual || 0)) >= 3 && stat.manualDays && stat.manualDays.length >= 2)) return 2;
    return 1;
  }
  // Keep historical level thresholds; describe the evidence supporting them separately.
  function skillEvidence(progress,id) {
    const s=progress?.items?.[id];
    if(!s?.attempts)return {level:0,physical:0,alternative:0,kind:"none",correct:0,virtual:0,manual:0};
    const correct=s.correct||0,virtual=s.virtual||0,manual=s.manual||0;
    const physical=correct>=5 && s.streak>=3 && (s.days||[]).length>=2 ? 3 : correct>=3 ? 2 : correct>0?1:0;
    const alternative=virtual+manual>=5 && (s.manualDays||[]).length>=3 ? 3 :
      virtual+manual>=3 && (s.manualDays||[]).length>=2 ? 2 : virtual+manual>0?1:0;
    const kind=virtual&&manual?"mixed":virtual?"virtual":manual?"manual":"none";
    return {level:level(progress,id),physical,alternative,kind,correct,virtual,manual};
  }
  function chooseNext(items, progress, excludeId) {
    const candidates = items.filter(item => item.id !== excludeId);
    if (!candidates.length) return items[0] || null;
    return candidates.slice().sort((a, b) => {
      const la = level(progress, a.id), lb = level(progress, b.id);
      if (la !== lb) return la - lb;
      const ca = progress?.items?.[a.id]?.attempts || 0;
      const cb = progress?.items?.[b.id]?.attempts || 0;
      return ca - cb;
    })[0];
  }
  function reviewInfo(progress,id,today) {
    const s=progress?.items?.[id];
    if(!s?.attempts)return {state:"new",due:"",weak:false};
    const recent=s.recent||[],last=recent[recent.length-1];
    const checked=recent.filter(e=>["correct","virtual","wrong"].includes(e.kind));
    const errors=checked.filter(e=>e.kind==="wrong").length;
    const oldErrors=Math.max(0,s.attempts-s.correct-s.manual-(s.virtual||0));
    const weak=last?.kind==="wrong" || (checked.length>=2 && errors/checked.length>=0.4) ||
      (!recent.length && oldErrors>=2 && oldErrors/s.attempts>=0.4);
    const day=last?.day || [...(s.days||[]),...(s.manualDays||[])].filter(calendarDay).sort().pop() || "";
    const mastery=level(progress,id);
    let interval=mastery===3?7:mastery===2?3:1;
    if(last?.kind!=="correct")interval=Math.min(interval,3);
    if(!last || last.kind==="manual" || last.kind==="wrong" || last.assisted)interval=0;
    if(weak)interval=Math.min(interval,1);
    const due=addDays(day,interval);
    return {state:!due||due<=today?"due":"later",due,weak};
  }
  function reviewPlan(items,progress,today,limit=5) {
    const priority=x=>x.state==="new"?2:x.weak?0:1;
    return items.map(item=>({item,...reviewInfo(progress,item.id,today)}))
      .filter(x=>x.state!=="later").sort((a,b)=>priority(a)-priority(b)||a.due.localeCompare(b.due)).slice(0,Math.max(0,limit));
  }
  const SKILL_FILTERS=["all","new","learning","learned","physical","alternate","due","weak","favorite"];
  const SKILL_SORTS=["curriculum","level","weak","due"];
  function toggleFavorite(progress,id) {
    const result=safeProgress(progress);
    if(!Object.hasOwn(BY_ID,id))return result;
    const favorites=new Set(result.favorites||[]);
    if(favorites.has(id))favorites.delete(id);else favorites.add(id);
    if(favorites.size)result.favorites=[...favorites];else delete result.favorites;
    return result;
  }
  function focusedQueue(items,limit=5) {
    return [...new Set(items.map(item=>item.id).filter(id=>Object.hasOwn(BY_ID,id)))].slice(0,Math.max(0,Math.min(30,limit)));
  }
  function skillList(progress,os,today,options={}) {
    const category=options.category||"all",filter=options.filter||"all";
    const normalize=v=>String(v||"").normalize("NFKC").toLocaleLowerCase().replace(/\s+/g,"");
    const q=normalize(options.query);
    const items=SHORTCUTS.filter(item=>{
      const e=skillEvidence(progress,item.id),review=reviewInfo(progress,item.id,today);
      if(category!=="all"&&item.category!==category)return false;
      if(!SKILL_FILTERS.includes(filter))return false;
      const matches={all:true,new:e.level===0,learning:e.level===1,learned:e.level>=2,physical:e.physical>=2,alternate:e.alternative>=2,due:review.state==="due",weak:review.weak,favorite:(progress?.favorites||[]).includes(item.id)};
      return matches[filter]&&(!q||[item.title,item.description,os==="mac"?item.mac:item.win,CATEGORIES.find(c=>c.id===item.category)?.label].some(v=>normalize(v).includes(q)));
    });
    const order=options.sort||"curriculum";
    const dueKey=item=>{const info=reviewInfo(progress,item.id,today);return info.state==="new"?"9999-99-99":info.due||"0000-00-00";};
    if(order==="level")items.sort((a,b)=>level(progress,a.id)-level(progress,b.id));
    else if(order==="weak")items.sort((a,b)=>Number(reviewInfo(progress,b.id,today).weak)-Number(reviewInfo(progress,a.id,today).weak)||dueKey(a).localeCompare(dueKey(b)));
    else if(order==="due")items.sort((a,b)=>dueKey(a).localeCompare(dueKey(b)));
    return items;
  }
  return { SCENARIOS, SCENARIO_BY_ID, scenarioSnapshot, scenarioCompletion, toggleFavorite, focusedQueue, SKILL_SORTS, skillList, SKILL_FILTERS, skillEvidence, reviewInfo, reviewPlan, CATEGORIES, SHORTCUTS, BY_ID, parseCombo, matchesShortcut, matchesVirtual, practiceMode, initialProgress, safeProgress, record, level, chooseNext };
});
