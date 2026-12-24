/* Shortcut Cat: curriculum data only. Add skills or whole fields here; UI, map and progress follow. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.ShortcutCatCurriculum = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const CATEGORIES = [
    { id: "basic", label: "基本操作", icon: "◉", description: "最初に覚えたい、毎日使うキー" },
    { id: "cursor", label: "カーソルと選択", icon: "⌶", description: "マウスなしで、文字の間をすばやく動く" },
    { id: "editing", label: "文章編集", icon: "✎", description: "文書・メールの操作を軽快に" },
    { id: "browser", label: "ブラウザ", icon: "▤", description: "タブの行き来をもっと素早く" },
    { id: "window", label: "ウィンドウ", icon: "▣", description: "画面・アプリを切り替える" },
    { id: "files", label: "ファイル管理", icon: "▧", description: "フォルダーを扱う基本動作" },
    { id: "excel", label: "Excel", icon: "▦", description: "表の入力・計算・整形を手早く" },
    { id: "word", label: "Word", icon: "¶", description: "読みやすい文書を手早く整える" }
  ];
  /*
   * id: saved in learners' browsers. Never rename or reuse one.
   * capture [Windows, Mac] = who receives the key first:
   *   page    the page can judge the real key
   *   browser reserved by the browser (real key only during full-screen capture)
   *   os      reserved by the OS (always answered on screen)
   * requires: skills that come just before this one. The first is its parent on the map. A guide, never a lock.
   */
  const PAGE = ["page", "page"], BROWSER = ["browser", "browser"], OS = ["os", "os"];
  const raw = [
    // 基本操作
    ["copy","basic","コピーする","選択した文字やファイルをコピーします。","Ctrl+C","⌘+C",PAGE,[]],
    ["paste","basic","貼り付ける","コピーした内容を貼り付けます。","Ctrl+V","⌘+V",PAGE,["copy"]],
    ["cut","basic","切り取る","選択したものを切り取り、別の場所に移します。","Ctrl+X","⌘+X",PAGE,["copy"]],
    ["undo","basic","元に戻す","直前の操作を取り消します。","Ctrl+Z","⌘+Z",PAGE,[]],
    ["redo","basic","やり直す","取り消した操作をやり直します。","Ctrl+Y","⌘+Shift+Z",PAGE,["undo"]],
    ["select-all","basic","すべて選択","表示中の文章などをまとめて選択します。","Ctrl+A","⌘+A",PAGE,[]],
    ["paste-plain","basic","文字だけ貼り付け","元の書式を付けずに貼り付けます。対応するアプリで使えます。","Ctrl+Shift+V","⌘+Shift+Option+V",PAGE,["paste"]],
    // カーソルと選択
    ["word-right","cursor","次の単語へ移動","カーソルを単語ひとつ分、先へ進めます。","Ctrl+ArrowRight","Option+ArrowRight",PAGE,[]],
    ["word-left","cursor","前の単語へ移動","カーソルを単語ひとつ分、手前へ戻します。","Ctrl+ArrowLeft","Option+ArrowLeft",PAGE,["word-right"]],
    ["select-char","cursor","1文字ずつ選択","カーソルの右側を1文字ずつ選びます。","Shift+ArrowRight","Shift+ArrowRight",PAGE,[]],
    ["line-end","cursor","行の終わりへ","カーソルを行の終わりへ移します。","End","⌘+ArrowRight",PAGE,[]],
    ["line-start","cursor","行の始めへ","カーソルを行の始めへ移します。","Home","⌘+ArrowLeft",PAGE,[]],
    ["doc-end","cursor","文書の終わりへ","カーソルを文書のいちばん後ろへ移します。","Ctrl+End","⌘+ArrowDown",PAGE,["line-end"]],
    ["doc-start","cursor","文書の始めへ","カーソルを文書のいちばん前へ移します。","Ctrl+Home","⌘+ArrowUp",PAGE,["line-start"]],
    ["select-word","cursor","単語ごとに選択","カーソルの右側を単語ごとに選びます。","Ctrl+Shift+ArrowRight","Option+Shift+ArrowRight",PAGE,["select-char","word-right"]],
    ["select-line-end","cursor","行末まで選択","カーソルから行の終わりまで選びます。","Shift+End","⌘+Shift+ArrowRight",PAGE,["line-end","select-char"]],
    ["select-line-start","cursor","行頭まで選択","カーソルから行の始めまで選びます。","Shift+Home","⌘+Shift+ArrowLeft",PAGE,["line-start","select-char"]],
    ["select-doc-end","cursor","文書末まで選択","カーソルから文書の終わりまで選びます。","Ctrl+Shift+End","⌘+Shift+ArrowDown",PAGE,["doc-end","select-line-end"]],
    ["select-doc-start","cursor","文書頭まで選択","カーソルから文書の始めまで選びます。","Ctrl+Shift+Home","⌘+Shift+ArrowUp",PAGE,["doc-start","select-line-start"]],
    ["delete-word","cursor","前の単語を消す","カーソルの手前を単語ごと消します。","Ctrl+Backspace","Option+Delete",PAGE,["word-left"]],
    // 文章編集
    ["bold","editing","太字にする","対応するエディターで太字を切り替えます。","Ctrl+B","⌘+B",PAGE,[]],
    ["italic","editing","斜体にする","対応するエディターで斜体を切り替えます。","Ctrl+I","⌘+I",PAGE,["bold"]],
    ["underline","editing","下線を付ける","対応するエディターで下線を切り替えます。","Ctrl+U","⌘+U",PAGE,["bold"]],
    ["find","editing","ページ内を検索","開いているページや文書の文字を探します。","Ctrl+F","⌘+F",PAGE,[]],
    ["save","editing","保存する","対応するアプリで現在の内容を保存します。","Ctrl+S","⌘+S",PAGE,[]],
    ["print","editing","印刷する","印刷画面を開きます。","Ctrl+P","⌘+P",PAGE,["save"]],
    ["open-file","editing","ファイルを開く","対応するアプリで、開くファイルを選びます。","Ctrl+O","⌘+O",PAGE,["save"]],
    ["find-next","editing","次の検索結果へ","検索で見つかった次の場所へ進みます。","Ctrl+G","⌘+G",PAGE,["find"]],
    ["insert-link","editing","リンクを付ける","対応するエディターで、選んだ文字にリンクを付けます。","Ctrl+K","⌘+K",PAGE,["bold"]],
    ["emoji","editing","絵文字を入力","絵文字や記号の一覧を開きます。","Win+.","Ctrl+⌘+Space",OS,[]],
    // ブラウザ
    ["new-tab","browser","新しいタブ","ブラウザで新しいタブを開きます。","Ctrl+T","⌘+T",BROWSER,[]],
    ["close-tab","browser","タブを閉じる","現在のタブを閉じます。","Ctrl+W","⌘+W",BROWSER,["new-tab"]],
    ["restore-tab","browser","閉じたタブを復元","直前に閉じたタブを復元します。","Ctrl+Shift+T","⌘+Shift+T",BROWSER,["close-tab"]],
    ["next-tab","browser","次のタブへ","右隣のブラウザタブに移動します。","Ctrl+Tab","Ctrl+Tab",BROWSER,["new-tab"]],
    ["prev-tab","browser","前のタブへ","左隣のブラウザタブに移動します。","Ctrl+Shift+Tab","Ctrl+Shift+Tab",BROWSER,["next-tab"]],
    ["address","browser","アドレスバーへ","ブラウザのアドレス入力欄を選択します。","Ctrl+L","⌘+L",PAGE,[]],
    ["reload","browser","再読み込み","表示中のページを読み込み直します。","Ctrl+R","⌘+R",PAGE,["address"]],
    ["go-back","browser","前のページへ戻る","ひとつ前に見ていたページへ戻ります。","Alt+ArrowLeft","⌘+[",PAGE,[]],
    ["go-forward","browser","次のページへ進む","戻る前に見ていたページへ進みます。","Alt+ArrowRight","⌘+]",PAGE,["go-back"]],
    ["history","browser","閲覧履歴を開く","これまでに見たページの一覧を開きます。Chrome / Edge で使えるキーです。","Ctrl+H","⌘+Y",PAGE,["go-back"]],
    ["downloads","browser","ダウンロードを開く","ダウンロードしたファイルの一覧を開きます。Chrome で使えるキーです。","Ctrl+J","⌘+Shift+J",PAGE,["history"]],
    ["bookmark","browser","ブックマークに追加","表示中のページをブックマークに登録します。","Ctrl+D","⌘+D",PAGE,["address"]],
    ["first-tab","browser","1番目のタブへ","左端のタブへ移動します。2〜8の数字で、その番号のタブへ移れます。","Ctrl+1","⌘+1",PAGE,["next-tab"]],
    ["last-tab","browser","最後のタブへ","右端のタブへ一気に移動します。","Ctrl+9","⌘+9",PAGE,["first-tab"]],
    ["private-window","browser","履歴を残さず開く","Chrome のシークレットウィンドウを開きます。","Ctrl+Shift+N","⌘+Shift+N",BROWSER,["new-tab"]],
    ["zoom-in","browser","表示を大きくする","ページの表示を拡大します。","Ctrl+Plus","⌘+Plus",PAGE,[]],
    ["zoom-out","browser","表示を小さくする","ページの表示を縮小します。","Ctrl+-","⌘+-",PAGE,["zoom-in"]],
    ["zoom-reset","browser","表示を元の大きさに","ページの拡大・縮小を元に戻します。","Ctrl+0","⌘+0",PAGE,["zoom-in"]],
    // ウィンドウ
    ["switch-app","window","アプリを切り替える","開いているアプリの切り替え画面を使います。","Alt+Tab","⌘+Tab",OS,[]],
    ["desktop","window","デスクトップを表示","開いているウィンドウをよけてデスクトップを見ます。","Win+D","Fn+F11",OS,["minimize"]],
    ["screen-shot","window","範囲スクリーンショット","画面の指定範囲を画像として取得します。","Win+Shift+S","⌘+Shift+4",OS,[]],
    ["lock","window","画面をロック","端末をロックします。","Win+L","Ctrl+⌘+Q",OS,[]],
    ["minimize","window","ウィンドウをしまう","Windowsは現在のウィンドウを縮小/最小化、Macは最小化します。","Win+ArrowDown","⌘+M",OS,[]],
    ["app-fullscreen","window","画面を広く使う","Windowsは最大化、Macは対応アプリをフルスクリーンにします。","Win+ArrowUp","Ctrl+⌘+F",OS,["minimize"]],
    ["snap-left","window","左半分に並べる","ウィンドウを画面の左半分に置きます。","Win+ArrowLeft","Fn+Ctrl+ArrowLeft",OS,["app-fullscreen"]],
    ["snap-right","window","右半分に並べる","ウィンドウを画面の右半分に置きます。","Win+ArrowRight","Fn+Ctrl+ArrowRight",OS,["snap-left"]],
    ["task-view","window","全ウィンドウを見渡す","開いているウィンドウを一覧で表示します。","Win+Tab","Ctrl+ArrowUp",OS,["switch-app"]],
    ["next-desktop","window","次のデスクトップへ","右隣の仮想デスクトップ（Macは操作スペース）へ移ります。","Ctrl+Win+ArrowRight","Ctrl+ArrowRight",OS,["task-view"]],
    ["prev-desktop","window","前のデスクトップへ","左隣の仮想デスクトップ（Macは操作スペース）へ移ります。","Ctrl+Win+ArrowLeft","Ctrl+ArrowLeft",OS,["next-desktop"]],
    ["quit-app","window","アプリを終了する","使用中のウィンドウを閉じます。Macはアプリ全体を終了します。","Alt+F4","⌘+Q",OS,["switch-app"]],
    ["task-manager","window","固まったアプリを止める","Windowsはタスクマネージャー、Macは強制終了の画面を開きます。","Ctrl+Shift+Esc","⌘+Option+Esc",OS,["quit-app"]],
    ["screen-full","window","画面全体を撮る","画面全体を画像として保存します。","Win+PrtSc","⌘+Shift+3",OS,["screen-shot"]],
    ["settings","window","設定を開く","Windowsは本体の設定、Macは使用中のアプリの設定を開きます。","Win+I","⌘+,",OS,["lock"]],
    // ファイル管理
    ["new-file-window","files","管理ウィンドウを開く","エクスプローラー / Finderで新しいウィンドウを開きます。","Ctrl+N","⌘+N",BROWSER,[]],
    ["new-folder","files","新しいフォルダー","エクスプローラー / Finderでフォルダーを作成します。","Ctrl+Shift+N","⌘+Shift+N",BROWSER,["new-file-window"]],
    ["rename","files","名前を変更","選択中のファイル名・フォルダー名を変更します。","F2","Return",PAGE,["new-folder"]],
    ["file-search","files","ファイルを探す","Windows検索 / MacのSpotlightを開きます。","Win+S","⌘+Space",OS,[]],
    ["file-info","files","ファイル情報を見る","Windowsのプロパティ / Macの情報を見る画面を開きます。","Alt+Enter","⌘+I",PAGE,["rename"]],
    ["trash","files","ごみ箱に移す","選択中のファイルをごみ箱へ移します。","Delete","⌘+Delete",PAGE,["rename"]],
    ["parent-folder","files","ひとつ上のフォルダーへ","今のフォルダーが入っている、ひとつ上の階層へ移ります。","Alt+ArrowUp","⌘+ArrowUp",PAGE,["new-file-window"]],
    ["go-folder","files","場所を入力して移動","Windowsはアドレスバー、Macは「フォルダへ移動」で場所を直接入力します。","Alt+D","⌘+Shift+G",PAGE,["parent-folder"]],
    ["view-list","files","一覧表示に切り替え","Windowsは詳細表示、Macはリスト表示に切り替えます。","Ctrl+Shift+6","⌘+2",PAGE,["new-file-window"]],
    ["preview","files","中身をのぞく","Windowsはプレビュー欄、Macはクイックルックで、開かずに中身を見ます。","Alt+P","Space",PAGE,["view-list"]],
    // Excel (keys: Microsoft Support, "Keyboard shortcuts in Excel")
    ["xl-edit","excel","セルの中を編集","選んだセルの中身を、消さずに書き直せる状態にします。","F2","Ctrl+U",PAGE,[]],
    ["xl-newline","excel","セルの中で改行","入力中のセルの中で、次の行に移ります。","Alt+Enter","Ctrl+Option+Return",PAGE,["xl-edit"]],
    ["xl-fill-all","excel","選んだセルに一度に入力","選んだすべてのセルに、入力中の内容を入れます。","Ctrl+Enter","Ctrl+Return",PAGE,["xl-edit"]],
    ["xl-fill-down","excel","上のセルを下へ写す","選んだ範囲のいちばん上の内容を、下のセルへ写します。","Ctrl+D","⌘+D",PAGE,["xl-fill-all"]],
    ["xl-date","excel","今日の日付を入れる","選んだセルに今日の日付を入力します。","Ctrl+;","Ctrl+;",PAGE,["xl-edit"]],
    ["xl-sum","excel","合計を出す","上や左に並んだ数値を合計する式を入れます。Windowsの日本語配列では、「=」はShiftを押しながら「-」です。","Alt+=","⌘+Shift+T",["page","browser"],[]],
    ["xl-absolute","excel","式の参照を固定する","式を写してもずれないように、$の付いた参照に切り替えます。","F4","⌘+T",["page","browser"],["xl-sum"]],
    ["xl-recalc","excel","計算し直す","開いているブックの式を計算し直します。","F9","F9",["page","os"],["xl-absolute"]],
    ["xl-edge","excel","データの端へ移動","データが続くところまで、一気に下へ移ります。ほかの矢印キーでも使えます。","Ctrl+ArrowDown","⌘+ArrowDown",PAGE,[]],
    ["xl-select-edge","excel","データの端まで選択","データが続くところまで、まとめて下へ選びます。","Ctrl+Shift+ArrowDown","⌘+Shift+ArrowDown",PAGE,["xl-edge"]],
    ["xl-region","excel","表全体を選択","今いるセルを囲む、ひと続きの表を選びます。","Ctrl+A","⌘+A",PAGE,["xl-select-edge"]],
    ["xl-table","excel","テーブルにする","選んだ範囲を、並べ替えや集計のしやすいテーブルにします。","Ctrl+T","Ctrl+T",["browser","page"],["xl-region"]],
    ["xl-filter","excel","表を絞り込む","見出しに、条件で行を絞り込むボタンを付けたり外したりします。","Ctrl+Shift+L","⌘+Shift+F",PAGE,["xl-table"]],
    ["xl-row","excel","行全体を選択","今いるセルの行を、端から端まで選びます。","Shift+Space","Shift+Space",PAGE,[]],
    ["xl-column","excel","列全体を選択","今いるセルの列を、上から下まで選びます。","Ctrl+Space","Ctrl+Space",["page","os"],["xl-row"]],
    ["xl-insert","excel","セルや行を挿入","選んだ場所に、空のセルや行、列を入れます。","Ctrl+Shift+Plus","Ctrl+Shift+Plus",PAGE,["xl-row"]],
    ["xl-delete","excel","セルや行を削除","選んだセルや行、列を取り除きます。","Ctrl+-","Ctrl+-",PAGE,["xl-insert"]],
    ["xl-hide-row","excel","行を隠す","選んだ行を、消さずに見えなくします。","Ctrl+9","Ctrl+9",PAGE,["xl-row"]],
    ["xl-hide-column","excel","列を隠す","選んだ列を、消さずに見えなくします。","Ctrl+0","Ctrl+0",PAGE,["xl-column"]],
    ["xl-format","excel","セルの書式設定を開く","表示形式や罫線などを決める画面を開きます。","Ctrl+1","⌘+1",PAGE,[]],
    ["xl-number","excel","桁区切りの数値にする","3桁ごとに区切った数値の表示にします。","Ctrl+Shift+1","Ctrl+Shift+1",PAGE,["xl-format"]],
    ["xl-currency","excel","通貨の表示にする","金額を表す記号の付いた表示にします。","Ctrl+Shift+4","Ctrl+Shift+4",PAGE,["xl-number"]],
    ["xl-percent","excel","パーセント表示にする","0.25を25%のように表示します。","Ctrl+Shift+5","Ctrl+Shift+5",PAGE,["xl-number"]],
    ["xl-paste-special","excel","形式を選んで貼り付け","値だけ、書式だけなど、貼り付け方を選ぶ画面を開きます。","Ctrl+Alt+V","Ctrl+⌘+V",PAGE,["xl-format"]],
    ["xl-next-sheet","excel","次のシートへ","右隣のシートに移ります。","Ctrl+PageDown","Option+ArrowRight",["browser","page"],[]],
    ["xl-prev-sheet","excel","前のシートへ","左隣のシートに移ります。","Ctrl+PageUp","Option+ArrowLeft",["browser","page"],["xl-next-sheet"]],
    ["xl-new-sheet","excel","シートを追加","新しいシートを入れます。","Shift+F11","Shift+F11",["page","os"],["xl-next-sheet"]],
    // Word (keys: Microsoft Support, "Keyboard shortcuts in Word")
    ["wd-heading1","word","見出し1にする","段落を、いちばん大きな見出しにします。","Ctrl+Alt+1","⌘+Option+1",PAGE,[]],
    ["wd-heading2","word","見出し2にする","段落を、2番目の大きさの見出しにします。","Ctrl+Alt+2","⌘+Option+2",PAGE,["wd-heading1"]],
    ["wd-heading3","word","見出し3にする","段落を、3番目の大きさの見出しにします。","Ctrl+Alt+3","⌘+Option+3",PAGE,["wd-heading2"]],
    ["wd-normal","word","標準の段落に戻す","見出しなどを、本文用の標準スタイルに戻します。","Ctrl+Shift+N","⌘+Shift+N",BROWSER,["wd-heading1"]],
    ["wd-center","word","中央にそろえる","段落を行の中央にそろえます。","Ctrl+E","⌘+E",PAGE,[]],
    ["wd-left","word","左にそろえる","段落を左にそろえます。","Ctrl+L","⌘+L",PAGE,["wd-center"]],
    ["wd-right","word","右にそろえる","段落を右にそろえます。","Ctrl+R","⌘+R",PAGE,["wd-center"]],
    ["wd-justify","word","両端にそろえる","段落の左右の端をそろえます。","Ctrl+J","⌘+J",PAGE,["wd-left"]],
    ["wd-indent","word","段落を字下げする","段落全体を右へずらします。","Ctrl+M","Ctrl+Shift+M",PAGE,["wd-left"]],
    ["wd-outdent","word","字下げを戻す","段落全体を左へ戻します。","Ctrl+Shift+M","⌘+Shift+M",PAGE,["wd-indent"]],
    ["wd-hanging","word","2行目から字下げする","1行目を残して、2行目より後ろをずらします。","Ctrl+T","⌘+T",BROWSER,["wd-indent"]],
    ["wd-space-single","word","行間を1行にする","段落の行間を1行分にします。","Ctrl+1","⌘+1",PAGE,[]],
    ["wd-space-half","word","行間を1.5行にする","段落の行間を1.5行分にします。","Ctrl+5","⌘+5",PAGE,["wd-space-single"]],
    ["wd-space-double","word","行間を2行にする","段落の行間を2行分にします。","Ctrl+2","⌘+2",PAGE,["wd-space-single"]],
    ["wd-size-up","word","文字を大きくする","選んだ文字のサイズを上げます。","Ctrl+Shift+.","⌘+Shift+.",PAGE,[]],
    ["wd-size-down","word","文字を小さくする","選んだ文字のサイズを下げます。","Ctrl+Shift+,","⌘+Shift+,",PAGE,["wd-size-up"]],
    ["wd-case","word","大文字と小文字を切り替え","選んだ英字の大文字と小文字を切り替えます。","Shift+F3","Shift+F3",["page","os"],["wd-size-up"]],
    ["wd-copy-format","word","書式をコピー","文字の内容ではなく、見た目だけをコピーします。","Ctrl+Alt+C","⌘+Option+C",PAGE,["wd-size-up"]],
    ["wd-paste-format","word","書式を貼り付け","コピーした見た目を、選んだ文字に付けます。","Ctrl+Alt+V","⌘+Option+V",PAGE,["wd-copy-format"]],
    ["wd-bullets","word","箇条書きにする","段落を箇条書きにします。","Ctrl+Shift+L","⌘+Shift+L",PAGE,[]],
    ["wd-line-break","word","段落を変えずに改行","同じ段落のまま、次の行に移ります。","Shift+Enter","Shift+Return",PAGE,["wd-bullets"]],
    ["wd-page-break","word","次のページから始める","カーソルの位置でページを区切ります。","Ctrl+Enter","⌘+Return",PAGE,["wd-line-break"]],
    ["wd-replace","word","文字を置き換える","探した文字を別の文字に置き換える画面を開きます。","Ctrl+H","Ctrl+H",PAGE,[]],
    ["wd-go-to","word","指定した場所へ移動","ページ番号などを指定して移る画面を開きます。","Ctrl+G","⌘+Option+G",PAGE,["wd-replace"]],
    ["wd-comment","word","コメントを付ける","選んだところにコメントを付けます。","Ctrl+Alt+M","⌘+Option+A",PAGE,["wd-replace"]],
    ["wd-track","word","変更履歴を記録","編集した内容を記録するかどうかを切り替えます。","Ctrl+Shift+E","⌘+Shift+E",PAGE,["wd-comment"]],
    ["wd-footnote","word","脚注を入れる","ページの下に説明を書く脚注を入れます。","Ctrl+Alt+F","⌘+Option+F",PAGE,["wd-comment"]]
  ];
  // Same idea in another field. Shown when either side is selected on the map.
  const LINKS = [
    ["undo", "restore-tab"], ["select-all", "select-doc-end"], ["cut", "trash"], ["paste-plain", "bold"],
    ["next-tab", "switch-app"], ["prev-tab", "prev-desktop"], ["new-tab", "new-file-window"], ["close-tab", "quit-app"],
    ["find", "file-search"], ["address", "go-folder"], ["go-back", "parent-folder"], ["select-word", "copy"],
    ["delete-word", "undo"], ["open-file", "new-file-window"], ["insert-link", "address"], ["zoom-in", "app-fullscreen"],
    ["select-all", "xl-region"], ["paste-plain", "xl-paste-special"], ["next-tab", "xl-next-sheet"], ["doc-end", "xl-edge"], ["rename", "xl-edit"],
    ["bold", "wd-heading1"], ["find", "wd-replace"], ["copy", "wd-copy-format"], ["zoom-in", "wd-size-up"], ["xl-newline", "wd-line-break"]
  ];
  const SHORTCUTS = raw.map(([id, category, title, description, win, mac, capture, requires]) => Object.freeze({
    id, category, title, description, win, mac,
    capture: Object.freeze({ win: capture[0], mac: capture[1] }), requires: Object.freeze(requires)
  }));
  return { CATEGORIES, SHORTCUTS, LINKS };
});
