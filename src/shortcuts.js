/* Shortcut Cat: dependency-free key matching, progress and review logic. Data lives in curriculum.js. */
(function (root, factory) {
  const isNode = typeof module === "object" && module.exports;
  const api = factory(isNode ? require("./curriculum.js") : root.ShortcutCatCurriculum);
  if (isNode) module.exports = api;
  root.ShortcutCatCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (curriculum) {
  "use strict";
  const { CATEGORIES, SHORTCUTS, LINKS } = curriculum;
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
        {left:"ホーム ｜ 調べもの",right:"",note:"教材内のタブが復元されました。"}]},
    {id:"xl-total",title:"合計を出して見やすくする",goal:"売上の合計を出し、桁区切りを付けます。セルの選択と式の確定は、教材が自動で行います。",labels:["売上表","合計のセル"],steps:["xl-sum","xl-number"],
      snapshots:[
        {left:"4月 ｜ 1200\n5月 ｜ 1500\n合計 ｜ （空）",right:"",note:"合計のセルを選んでいます。合計を出す式を入れます。"},
        {left:"4月 ｜ 1200\n5月 ｜ 1500\n合計 ｜ 2700",right:"4月と5月の合計",note:"表の数値を選びました。桁区切りの表示にします。"},
        {left:"4月 ｜ 1,200\n5月 ｜ 1,500\n合計 ｜ 2,700",right:"4月と5月の合計",note:"合計を出し、読みやすい表示にできました。"}]},
    {id:"xl-copy-formula",title:"式を下の行へ写す",goal:"税率のセルを固定してから、同じ式を下の行へ写します。範囲は教材が自動で選びます。",labels:["価格表（税率は B1）","最初の行の式"],steps:["xl-absolute","xl-fill-down"],
      snapshots:[
        {left:"税率 ｜ 1.1\n100 ｜ 110\n200 ｜ （空）\n300 ｜ （空）",right:"=A2*B1",note:"このまま写すと、税率の参照がずれます。B1を固定します。"},
        {left:"税率 ｜ 1.1\n100 ｜ 110\n200 ｜ （空）\n300 ｜ （空）",right:"=A2*$B$1",note:"B1を固定できました。式を下の行へ写します。"},
        {left:"税率 ｜ 1.1\n100 ｜ 110\n200 ｜ 220\n300 ｜ 330",right:"=A2*$B$1",note:"どの行も同じ税率で計算できました。"}]},
    {id:"xl-add-row",title:"表の途中に行を足す",goal:"行を選んで空の行を入れ、今日の日付を記録します。",labels:["作業記録","選択中"],steps:["xl-row","xl-insert","xl-date"],
      snapshots:[
        {left:"資料の作成\n資料の確認",right:"「資料の確認」のセル",note:"「資料の確認」の行全体を選びます。"},
        {left:"資料の作成\n資料の確認",right:"「資料の確認」の行全体",note:"選んだ行の上に、空の行を入れます。"},
        {left:"資料の作成\n（空の行）\n資料の確認",right:"空の行の最初のセル",note:"空のセルに、今日の日付を入れます。"},
        {left:"資料の作成\n（今日の日付）\n資料の確認",right:"日付のセル",note:"行を足して、日付を記録できました。"}]},
    {id:"wd-title",title:"題名を整える",goal:"1行目を見出しにして、中央にそろえます。",labels:["お知らせ","1行目の書式"],steps:["wd-heading1","wd-center"],
      snapshots:[
        {left:"会議のお知らせ\n来週の会議についてお知らせします。",right:"標準 ・ 左ぞろえ",note:"1行目を見出し1にします。"},
        {left:"会議のお知らせ\n来週の会議についてお知らせします。",right:"見出し1 ・ 左ぞろえ",note:"見出しになりました。中央にそろえます。"},
        {left:"会議のお知らせ\n来週の会議についてお知らせします。",right:"見出し1 ・ 中央ぞろえ",note:"題名を整えられました。"}]},
    {id:"wd-copy-look",title:"見た目をそろえる",goal:"「締め切り」を太字にして、同じ見た目を「持ち物」にも付けます。文字の選択は教材が自動で行います。",labels:["締め切り","持ち物"],steps:["bold","wd-copy-format","wd-paste-format"],
      snapshots:[
        {left:"標準の文字",right:"標準の文字",note:"「締め切り」を太字にします。"},
        {left:"太字",right:"標準の文字",note:"「締め切り」の書式をコピーします。"},
        {left:"太字",right:"標準の文字",note:"「持ち物」を選びました。書式を貼り付けます。",buffer:"太字の書式"},
        {left:"太字",right:"太字",note:"2つの見た目がそろいました。",buffer:"太字の書式"}]},
    {id:"wd-review",title:"直したところを伝える",goal:"変更を記録しながら文字を置き換え、理由をコメントに残します。画面での入力は教材が自動で行います。",labels:["案内文","校閲の状態"],steps:["wd-track","wd-replace","wd-comment"],
      snapshots:[
        {left:"会場は第1会議室です。",right:"変更を記録していません",note:"変更履歴の記録を始めます。"},
        {left:"会場は第1会議室です。",right:"変更を記録中",note:"「第1」を「第2」に置き換える画面を開きます。"},
        {left:"会場は第2会議室です。",right:"変更1件",note:"置き換えました。理由をコメントに残します。"},
        {left:"会場は第2会議室です。",right:"変更1件 ・ コメント1件",note:"変更とその理由を残せました。"}]}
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
  // One finished editing challenge. best = fewest moves without looking at the sample answer (0: none yet).
  function recordEdit(progress,id,{moves,keysOnly,hinted}={},day){
    const out=safeProgress(progress);
    if(!validId(id)||!Number.isInteger(moves)||moves<1||!calendarDay(day))return out;
    const runs=out.editRuns||{},old=runs[id]||{runs:0,physical:0,best:0};
    const best=hinted?old.best:old.best?Math.min(old.best,moves):moves;
    runs[id]={runs:Math.min(100000,old.runs+1),physical:Math.min(100000,old.physical+(keysOnly&&!hinted?1:0)),best,lastDay:day};
    out.editRuns=runs;return out;
  }
  const MODIFIERS = { ctrl: "ctrlKey", "⌘": "metaKey", shift: "shiftKey", alt: "altKey", option: "altKey" };
  const KEY_LABELS = { ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", Plus: "+", PageUp: "PgUp", PageDown: "PgDn" };
  const keyLabel = key => KEY_LABELS[key] || key;
  function parseCombo(combo) {
    if (typeof combo !== "string" || !combo) return null;
    const tokens = combo.split("+").map(token => token.trim());
    return { modifiers: tokens.slice(0, -1).map(t => t.toLowerCase()), key: tokens[tokens.length - 1] };
  }
  const comboFor = (item, os) => os === "mac" ? item.mac : item.win;
  function practiceMode(item, locked = false, os = "win") {
    const owner = item?.capture?.[os === "mac" ? "mac" : "win"];
    return owner === "page" || (locked && owner === "browser") ? "physical" : "virtual";
  }
  function matchesVirtual(selected, item, os) {
    if (!item || !Array.isArray(selected)) return false;
    const parts = comboFor(item, os).split("+").map(x => x.toLowerCase());
    const actual = selected.map(x => x.toLowerCase());
    return parts.length === actual.length && parts.every(x => actual.includes(x)) && new Set(actual).size === actual.length;
  }
  // One name per physical key, using the words printed on each OS's keyboard.
  function eventKey(event, os) {
    const key = String(event.key || ""), code = String(event.code || "");
    if (key === " " || code === "Space") return "Space";
    if (key === "Escape") return "Esc";
    if (/^Arrow(Up|Down|Left|Right)$/.test(code)) return code; // some browsers send a control character as the key
    if (os === "mac" && key === "Enter") return "Return";
    if (os === "mac" && key === "Backspace") return "Delete";
    // Shift and Option change event.key, so read letters and digits from the key position.
    if ((event.altKey || event.shiftKey) && /^(Key[A-Z]|Digit\d)$/.test(code)) return code.slice(-1);
    if (event.shiftKey && (code === "Period" || code === "Comma")) return code === "Period" ? "." : ",";
    return key.length === 1 ? key.toUpperCase() : key;
  }
  // "+" is Shift+; on JIS, Shift+= on US and its own key on a number pad. All of them zoom in.
  // When the shortcut itself includes Shift, only a real "+" counts.
  const isPlus = (event, shifted) => (shifted ? ["+"] : ["+", "=", ";"]).includes(event.key) || event.code === "NumpadAdd";
  function matchesShortcut(event, item, os, locked = false) {
    if (!event || !item || practiceMode(item, locked, os) !== "physical") return false;
    const combo = parseCombo(comboFor(item, os));
    if (!combo || combo.modifiers.some(mod => !MODIFIERS[mod])) return false;
    const plus = combo.key === "Plus", equals = combo.key === "="; // "=" is Shift+- on JIS
    const wanted = new Set(combo.modifiers.map(mod => MODIFIERS[mod]));
    if (!["ctrlKey", "metaKey", "altKey", "shiftKey"].every(flag => ((plus || equals) && flag === "shiftKey") || Boolean(event[flag]) === wanted.has(flag))) return false;
    if (plus) return isPlus(event, wanted.has("shiftKey"));
    if (equals) return event.key === "=";
    const expected = combo.key.toLowerCase();
    return eventKey(event, os).toLowerCase() === expected || String(event.key || "").toLowerCase() === expected ||
      String(event.code || "").toLowerCase() === "key" + expected;
  }
  // Is this key press an answer, or just the learner scrolling, tabbing, zooming or reloading?
  function isAnswerAttempt(event) {
    const key = String(event?.key || "");
    if (/^(Control|Meta|Shift|Alt|AltGraph|CapsLock|Tab|Escape|Process|Dead|Unidentified|F5|F11|F12)$/.test(key)) return false;
    const move = /^(Home|End|Arrow(Up|Down|Left|Right)|Delete|Backspace)$/.test(key);
    if (event.ctrlKey || event.metaKey) return (key.length === 1 && !/^[-+=;0]$/.test(key)) || move;
    if (event.altKey) return key.length === 1 || move;
    if (event.shiftKey) return move;
    return /^(Home|End|Delete|F\d+)$/.test(key);
  }
  function describeKeys(event, os) {
    const mac = os === "mac";
    return [event.ctrlKey && "Ctrl", event.metaKey && (mac ? "⌘" : "Win"), event.altKey && (mac ? "Option" : "Alt"),
      event.shiftKey && "Shift", keyLabel(eventKey(event, os))].filter(Boolean).join(" + ");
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
  // A cached older version must not erase records of skills added later, so unknown ids are kept.
  const validId = id => typeof id === "string" && /^[a-z0-9][a-z0-9-]{0,63}$/.test(id);
  function safeProgress(value) {
    if (!value || value.version !== 1 || typeof value.items !== "object" || !value.items) return initialProgress();
    const items = {};
    for (const [id, stat] of Object.entries(value.items)) {
      if (!validId(id) || !stat || typeof stat !== "object") continue;
      // Older records lack hint totals; the last eight answers are the only evidence of them.
      const hinted = (field, kind) => Math.max(0, Math.min(100000, Number(stat[field] ?? (Array.isArray(stat.recent) ? stat.recent.filter(e => e?.kind === kind && e.assisted === true).length : 0)) || 0));
      items[id] = {
        assisted: hinted("assisted", "correct"), assistedVirtual: hinted("assistedVirtual", "virtual"),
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
    const favorites=Array.isArray(value.favorites)?[...new Set(value.favorites.filter(validId))]:[];
    const scenarioRuns={};
    for(const [id,v] of Object.entries(value.scenarioRuns||{})){
      if(!validId(id)||!v||typeof v!=="object")continue;
      const runs=Math.floor(Math.max(0,Math.min(100000,Number(v.runs)||0)));
      if(!runs)continue;
      scenarioRuns[id]={runs,physical:Math.floor(Math.max(0,Math.min(runs,Number(v.physical)||0))),lastDay:calendarDay(v.lastDay)};
    }
    const editRuns={};
    for(const [id,v] of Object.entries(value.editRuns||{})){
      if(!validId(id)||!v||typeof v!=="object")continue;
      const count=(n,max)=>Math.floor(Math.max(0,Math.min(max,Number(n)||0))),runs=count(v.runs,100000);
      if(runs)editRuns[id]={runs,physical:count(v.physical,runs),best:count(v.best,100000),lastDay:calendarDay(v.lastDay)};
    }
    return { version: 1, items, ...(favorites.length?{favorites}:{}), ...(Object.keys(scenarioRuns).length?{scenarioRuns}:{}), ...(Object.keys(editRuns).length?{editRuns}:{}) };
  }
  function record(progress, id, kind, date, options = {}) {
    if (!Object.hasOwn(BY_ID,id) || !["correct","wrong","manual","virtual"].includes(kind)) return safeProgress(progress);
    const result = safeProgress(progress);
    const current = result.items[id] || { attempts: 0, correct: 0, streak: 0, manual: 0, virtual: 0, assisted: 0, assistedVirtual: 0, days: [], manualDays: [] };
    const hinted = options.assisted === true && ["correct","virtual"].includes(kind);
    current.attempts += 1;
    if (hinted) current[kind === "correct" ? "assisted" : "assistedVirtual"] += 1;
    if (kind === "correct") {
      current.correct += 1;
      if (!hinted) current.streak += 1;
      const day = String(date || "").slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(day) && !hinted && !current.days.includes(day)) current.days.push(day);
      current.days = current.days.slice(-15);
    } else if (kind === "wrong") current.streak = 0;
    else {
      if (kind === "virtual") current.virtual += 1;
      else current.manual += 1;
      const day = String(date || "").slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(day) && !hinted && !current.manualDays.includes(day)) current.manualDays.push(day);
      current.manualDays = current.manualDays.slice(-15);
    }
    const day=calendarDay(date);
    if(day) current.recent=[...(current.recent||[]),{kind,day,assisted:options.assisted===true}].slice(-8);
    result.items[id] = current;
    return result;
  }
  function level(progress, id) { return skillEvidence(progress, id).level; }
  // Low entrance, slow finish: two answers without the hint make a skill "learned";
  // mastery takes five, spread over three days. Hinted answers count as practice only.
  // Self-checks prove less, so on their own they always need separate days.
  function skillEvidence(progress,id) {
    const s=progress?.items?.[id];
    if(!s?.attempts)return {level:0,physical:0,alternative:0,kind:"none",correct:0,virtual:0,manual:0,own:0,ownVirtual:0,days:0,otherDays:0};
    const correct=s.correct||0,virtual=s.virtual||0,manual=s.manual||0;
    const own=Math.max(0,correct-(s.assisted||0)),ownVirtual=Math.max(0,virtual-(s.assistedVirtual||0));
    const days=(s.days||[]).length,otherDays=(s.manualDays||[]).length,other=ownVirtual+manual;
    const physical=own>=5&&s.streak>=3&&days>=3?3:own>=2?2:correct?1:0;
    const alternative=other>=5&&otherDays>=3?3:ownVirtual>=2||(other>=3&&otherDays>=2)?2:virtual+manual?1:0;
    const kind=virtual&&manual?"mixed":virtual?"virtual":manual?"manual":"none";
    return {level:Math.max(1,physical,alternative),physical,alternative,kind,correct,virtual,manual,own,ownVirtual,days,otherDays};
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
  // "open" = everything just before it is learned. Used to suggest, never to lock.
  const isOpen=(progress,item)=>item.requires.every(id=>level(progress,id)>=2);
  const nextSkills=id=>SHORTCUTS.filter(item=>item.requires.includes(id));
  const relatedSkills=id=>LINKS.filter(pair=>pair.includes(id)).map(pair=>BY_ID[pair[0]===id?pair[1]:pair[0]]);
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
    return [...new Set(items.map(item=>item.id).filter(id=>Object.hasOwn(BY_ID,id)))].slice(0,Math.max(0,limit));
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
      return matches[filter]&&(!q||[item.title,item.description,comboFor(item,os),comboFor(item,os).split("+").map(keyLabel).join("+"),CATEGORIES.find(c=>c.id===item.category)?.label].some(v=>normalize(v).includes(q)));
    });
    const order=options.sort||"curriculum";
    const dueKey=item=>{const info=reviewInfo(progress,item.id,today);return info.state==="new"?"9999-99-99":info.due||"0000-00-00";};
    if(order==="level")items.sort((a,b)=>level(progress,a.id)-level(progress,b.id));
    else if(order==="weak")items.sort((a,b)=>Number(reviewInfo(progress,b.id,today).weak)-Number(reviewInfo(progress,a.id,today).weak)||dueKey(a).localeCompare(dueKey(b)));
    else if(order==="due")items.sort((a,b)=>dueKey(a).localeCompare(dueKey(b)));
    return items;
  }
  return { LINKS, comboFor, keyLabel, isAnswerAttempt, describeKeys, isOpen, nextSkills, relatedSkills, SCENARIOS, SCENARIO_BY_ID, scenarioSnapshot, scenarioCompletion, recordEdit, toggleFavorite, focusedQueue, SKILL_SORTS, skillList, SKILL_FILTERS, skillEvidence, reviewInfo, reviewPlan, CATEGORIES, SHORTCUTS, BY_ID, parseCombo, matchesShortcut, matchesVirtual, practiceMode, initialProgress, safeProgress, record, level, chooseNext };
});
