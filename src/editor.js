/* Shortcut Cat: a tiny pretend text editor and its challenges. Pure logic: no DOM, clipboard or files. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.ShortcutCatEditor = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  // Skills of the curriculum that work here, in the order shown on the on-screen buttons.
  const SKILLS = ["word-right", "word-left", "line-start", "line-end", "doc-start", "doc-end",
    "select-char", "select-word", "select-line-start", "select-line-end", "select-doc-start", "select-doc-end", "select-all",
    "copy", "cut", "paste", "delete-word", "undo", "redo"];
  // Keys any editor has. They work too, but they are not skills of the curriculum.
  const PAGE = { win: "page", mac: "page" };
  const EXTRAS = [
    ["left", "左へ1文字", "ArrowLeft", "ArrowLeft"], ["right", "右へ1文字", "ArrowRight", "ArrowRight"],
    ["up", "上の行へ", "ArrowUp", "ArrowUp"], ["down", "下の行へ", "ArrowDown", "ArrowDown"],
    ["select-left", "手前を1文字選択", "Shift+ArrowLeft", "Shift+ArrowLeft"],
    ["select-up", "上の行まで選択", "Shift+ArrowUp", "Shift+ArrowUp"], ["select-down", "下の行まで選択", "Shift+ArrowDown", "Shift+ArrowDown"],
    ["select-word-left", "手前を単語ごとに選択", "Ctrl+Shift+ArrowLeft", "Option+Shift+ArrowLeft"],
    ["backspace", "手前の1文字を消す", "Backspace", "Delete"], ["delete", "後ろの1文字を消す", "Delete", "Fn+Delete"]
  ].map(([id, title, win, mac]) => ({ id, title, win, mac, capture: PAGE }));

  const lineStart = (t, i) => i ? t.lastIndexOf("\n", i - 1) + 1 : 0;
  const lineEnd = (t, i) => { const at = t.indexOf("\n", i); return at < 0 ? t.length : at; };
  const space = c => c === " ", blank = c => c === " " || c === "\n";
  // Windows stops at the start of the next word, Mac at the end of this one. Words are split by spaces only.
  function wordRight(t, i, os) {
    if (os === "mac") {
      while (i < t.length && blank(t[i])) i++;
      while (i < t.length && !blank(t[i])) i++;
      return i;
    }
    if (t[i] === "\n") return i + 1;
    while (i < t.length && !blank(t[i])) i++;
    while (i < t.length && space(t[i])) i++;
    return i;
  }
  function wordLeft(t, i) {
    while (i > 0 && blank(t[i - 1])) i--;
    while (i > 0 && !blank(t[i - 1])) i--;
    return i;
  }
  function vertical(t, i, step) {
    const from = lineStart(t, i), column = i - from;
    if (step < 0) { if (!from) return 0; const s = lineStart(t, from - 1); return Math.min(s + column, from - 1); }
    const end = lineEnd(t, i);
    return end === t.length ? t.length : Math.min(end + 1 + column, lineEnd(t, end + 1));
  }
  const MOVES = {
    left: (t, i) => Math.max(0, i - 1), right: (t, i) => Math.min(t.length, i + 1),
    up: (t, i) => vertical(t, i, -1), down: (t, i) => vertical(t, i, 1),
    "word-right": wordRight, "word-left": wordLeft,
    "line-start": lineStart, "line-end": lineEnd,
    "doc-start": () => 0, "doc-end": t => t.length
  };
  const SELECTS = {
    "select-char": MOVES.right, "select-left": MOVES.left, "select-up": MOVES.up, "select-down": MOVES.down,
    "select-word": wordRight, "select-word-left": wordLeft, "select-line-start": lineStart, "select-line-end": lineEnd,
    "select-doc-start": MOVES["doc-start"], "select-doc-end": MOVES["doc-end"]
  };
  // The on-screen buttons, by what they do.
  const ALL = [...EXTRAS.map(x => x.id), ...SKILLS];
  const GROUPS = [{ label: "動く", ids: ALL.filter(id => Object.hasOwn(MOVES, id)) },
    { label: "選ぶ", ids: ALL.filter(id => Object.hasOwn(SELECTS, id) || id === "select-all") }];
  GROUPS.push({ label: "編集する", ids: ALL.filter(id => !GROUPS.some(g => g.ids.includes(id))) });
  const range = s => [Math.min(s.anchor, s.caret), Math.max(s.anchor, s.caret)];
  const selection = s => s.text.slice(...range(s));
  const shot = s => ({ text: s.text, anchor: s.anchor, caret: s.caret });
  // "|" marks the caret.
  function parse(marked) {
    const caret = marked.indexOf("|");
    return { text: marked.replace("|", ""), anchor: caret, caret };
  }
  const create = c => ({ ...parse(c.start), clip: c.clip || "", past: (c.past || []).map(parse), future: [] });
  function change(s, from, to, insert, clip = s.clip) {
    const caret = from + insert.length;
    return { text: s.text.slice(0, from) + insert + s.text.slice(to), anchor: caret, caret, clip, past: [...s.past, shot(s)].slice(-100), future: [] };
  }
  // Returns the same object when the key does nothing, so callers can tell it apart.
  function apply(s, id, os) {
    const [from, to] = range(s), some = from !== to, t = s.text;
    const place = (anchor, caret) => anchor === s.anchor && caret === s.caret ? s : { ...s, anchor, caret };
    if (Object.hasOwn(SELECTS, id)) return place(s.anchor, SELECTS[id](t, s.caret, os));
    if (Object.hasOwn(MOVES, id)) {
      if (some && (id === "left" || id === "right")) { const at = id === "left" ? from : to; return place(at, at); }
      const at = MOVES[id](t, some && id === "up" ? from : some && id === "down" ? to : s.caret, os);
      return place(at, at);
    }
    if (id === "select-all") return place(0, t.length);
    if (id === "copy") return some && s.clip !== selection(s) ? { ...s, clip: selection(s) } : s;
    if (id === "cut") return some ? change(s, from, to, "", selection(s)) : s;
    if (id === "paste") return s.clip ? change(s, from, to, s.clip) : s;
    if (id === "backspace" || id === "delete" || id === "delete-word") {
      if (some) return change(s, from, to, "");
      const a = id === "delete" ? s.caret : id === "backspace" || t[s.caret - 1] === "\n" ? MOVES.left(t, s.caret) : wordLeft(t, s.caret); // a word never reaches over a line break
      const b = id === "delete" ? MOVES.right(t, s.caret) : s.caret;
      return a === b ? s : change(s, a, b, "");
    }
    if (id === "undo" && s.past.length) return { ...s, ...s.past[s.past.length - 1], past: s.past.slice(0, -1), future: [shot(s), ...s.future] };
    if (id === "redo" && s.future.length) return { ...s, ...s.future[0], past: [...s.past, shot(s)], future: s.future.slice(1) };
    return s;
  }
  // Extra spaces and empty lines never decide a challenge: Windows and Mac leave them in different places.
  const tidy = t => t.split("\n").map(line => line.trim().replace(/ +/g, " ")).filter(Boolean).join("\n");
  const reached = (s, c) => c.select ? s.text === parse(c.start).text && selection(s).trim() === c.select : tidy(s.text) === tidy(c.goal);

  const LEVELS = ["入門", "中級", "上級"];
  /*
   * id: saved in learners' browsers. Never rename or reuse one.
   * start: "|" is the caret. goal: the text to reach, or select: the words to leave selected.
   * clip: already copied. past: earlier states that undo returns to, oldest first.
   * steps: one shortest answer (checked by tests/editor.test.cjs). { win, mac } when they differ.
   */
  const CHALLENGES = [
    { id: "pick-word", level: 0, title: "まんなかの単語を選ぶ", text: "「りんご」だけを選択します。", start: "|みかん りんご ぶどう", select: "りんご", steps: ["word-right", "select-word"] },
    { id: "drop-repeat", level: 0, title: "重なった単語を消す", text: "2回書いた「会議」を1つにします。", start: "来週の 会議 会議 |について", goal: "来週の 会議 について", steps: ["delete-word"] },
    { id: "paste-end", level: 0, title: "行の終わりに貼り付ける", text: "コピー済みの「完了」を、1行目の終わりに貼り付けます。", start: "|資料の確認 \n部屋の予約", clip: "完了", goal: "資料の確認 完了\n部屋の予約", steps: ["line-end", "paste"] },
    { id: "clear-line", level: 0, title: "1行だけ消す", text: "「仮の予定」の行を消します。", start: "準備\n|仮の予定\n本番", goal: "準備\n本番", steps: ["select-line-end", "backspace"] },
    { id: "bring-back", level: 0, title: "消しすぎた行を戻す", text: "2行続けて消してしまいました。両方とも元に戻します。", start: "9時 受付\n|", past: ["9時 受付\n10時 開会\n12時 昼食|", "9時 受付\n10時 開会\n|"], goal: "9時 受付\n10時 開会\n12時 昼食", steps: ["undo", "undo"] },
    { id: "clear-after", level: 0, title: "ここから後ろを消す", text: "2行目から後ろを、まとめて消します。", start: "今日の予定\n|明日の予定\n来週の予定\n来月の予定", goal: "今日の予定", steps: ["select-doc-end", "backspace"] },
    { id: "swap-time", level: 1, title: "古い時刻を差し替える", text: "コピー済みの「11時 開始」で、2行目を置き換えます。", start: "会場 会議室\n10時 |開始\n持ち物 筆記用具", clip: "11時 開始", goal: "会場 会議室\n11時 開始\n持ち物 筆記用具", steps: ["line-start", "select-line-end", "paste"] },
    { id: "copy-line", level: 1, title: "1行目を最後にも写す", text: "1行目を残したまま、同じ文を最後の行にも入れます。", start: "|確認を お願いします\n資料は 3枚です\n", goal: "確認を お願いします\n資料は 3枚です\n確認を お願いします", steps: ["select-line-end", "copy", "doc-end", "paste"] },
    { id: "move-first", level: 1, title: "最初の行を最後へ移す", text: "「片付け」を最後の行に移します。", start: "|片付け\n準備\n本番\n", goal: "準備\n本番\n片付け", steps: ["select-line-end", "cut", "doc-end", "paste"] },
    { id: "title-top", level: 1, title: "題名をいちばん上へ移す", text: "最後に書いた「練習会のお知らせ」を、1行目に移します。", start: "\n日時 土曜の 10時\n場所 体育館\n練習会のお知らせ|", goal: "練習会のお知らせ\n日時 土曜の 10時\n場所 体育館", steps: ["select-line-start", "cut", "doc-start", "paste"] },
    { id: "keep-sign", level: 1, title: "署名だけを残す", text: "最後の行の署名を残して、その前の文章を消します。", start: "お世話に なっております\n資料を 送ります\n営業部 田中|", goal: "営業部 田中", steps: ["line-start", "select-doc-start", "backspace"] },
    { id: "double-all", level: 1, title: "全体をもう1組作る", text: "2行をまとめて写し、同じ2行を下に作ります。", start: "名前\n|連絡先\n", goal: "名前\n連絡先\n名前\n連絡先", steps: ["select-all", "copy", "doc-end", "paste"] },
    { id: "fix-mistake", level: 2, title: "消す行を間違えた", text: "間違えて「本番」を消しました。元に戻してから、「仮の予定」を消します。", start: "準備\n仮の予定\n|", past: ["準備\n仮の予定\n|本番"], goal: "準備\n本番", steps: ["undo", "select-up", "backspace"] },
    { id: "word-back", level: 2, title: "単語を行の終わりへ移す", text: "「至急」を1行目の終わりに移します。", start: "至急 |資料の 確認 \n部屋の 予約", goal: "資料の 確認 至急\n部屋の 予約", steps: ["select-word-left", "cut", "line-end", "paste"] },
    { id: "swap-lines", level: 2, title: "2つの行を入れ替える", text: "「2 本番」と「1 準備」の順番を直します。", start: "|2 本番\n1 準備\n3 片付け", goal: "1 準備\n2 本番\n3 片付け", steps: ["select-down", "cut", "down", "paste"] },
    { id: "share-title", level: 2, title: "敬称をほかの行にも付ける", text: "1行目の「さん」を、2行目と3行目の終わりにも付けます。", start: "田中 さん|\n佐藤 \n鈴木 ", goal: "田中 さん\n佐藤 さん\n鈴木 さん", steps: ["select-word-left", "copy", "down", "paste", "down", "paste"] }
  ];
  const BY_ID = Object.fromEntries(CHALLENGES.map(c => [c.id, c]));
  const stepsFor = (c, os) => Array.isArray(c.steps) ? c.steps : c.steps[os];
  const usesSkill = id => CHALLENGES.filter(c => ["win", "mac"].some(os => stepsFor(c, os).includes(id)));
  // Which editing key was pressed? `core` judges the combination exactly as in key practice.
  function opFor(event, os, core) {
    const bare = !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
    if (bare && event.key === "Delete") return "delete"; // Mac's delete key reports Backspace, so this is Fn+Delete
    const hit = [...SKILLS.map(id => core.BY_ID[id]), ...EXTRAS].find(item => core.matchesShortcut(event, item, os));
    return hit ? hit.id : "";
  }
  return { SKILLS, EXTRAS, GROUPS, LEVELS, CHALLENGES, BY_ID, stepsFor, usesSkill, create, apply, reached, selection, range, tidy, opFor };
});
