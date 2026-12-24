/* Shortcut Cat: keyboard shapes for Windows / Mac in JIS / US. Pure data and geometry; the screen lives in app.js. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.ShortcutCatKeyboard = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const LAYOUTS = ["jis", "us"];
  const MAIN = 15, NAV = 15.5, FIRST_ROW = 1.2; // in key widths; the function row sits a little apart
  // tokens are the key names used in curriculum.js; a symbol key can carry two. Keys without one only keep the shape familiar.
  const key = (token, w = 1, label = token, also = []) => ({ token, tokens: [token, ...also], label, w });
  const blank = (label, w = 1) => ({ token: "", tokens: [], label, w });
  const letters = text => text.split("").map(c => key(c));
  const range = (n, make) => Array.from({ length: n }, (_, i) => make(i + 1));

  function rows(os, kind) {
    const mac = os === "mac", jis = kind === "jis";
    const erase = w => mac ? key("Delete", w, "delete") : key("Backspace", w, "Back space");
    const enter = (w, h) => ({ ...key(mac ? "Return" : "Enter", w), h });
    const space = w => key("Space", w), cmd = w => key("⌘", w), alt = w => key("Alt", w), win = w => key("Win", w);
    return [
      [key("Esc", 1.5), ...range(12, n => key("F" + n, 1.125))],
      jis ? [...(mac ? [key("1", 1.5)] : [blank("半/全"), key("1")]), ...letters("234567890"), key("-", 1, "- =", ["="]), blank("^"), blank("¥"), erase(mac ? 1.5 : 1)]
        : [blank("`"), ...letters("1234567890"), key("-"), key("Plus", 1, "= +", ["="]), erase(2)],
      jis ? [key("Tab", 1.75), ...letters("QWERTYUIOP"), blank("@"), key("["), enter(1.25, 2)]
        : [key("Tab", 1.5), ...letters("QWERTYUIOP"), key("["), key("]"), blank("＼", 1.5)],
      [jis && mac ? key("Ctrl", 1.75) : blank("Caps", 1.75), ...letters("ASDFGHJKL"),
        ...(jis ? [key("Plus", 1, "; +", [";"]), blank(":"), key("]")] : [key(";"), blank("'"), enter(2.25)])],
      [key("Shift", 2.25), ...letters("ZXCVBNM"), key(","), key("."), blank("/"), ...(jis ? [blank("_"), key("Shift", 1.75)] : [key("Shift", 2.75)])],
      mac ? (jis ? [blank("caps"), key("Option", 1.25), cmd(1.5), blank("英数", 1.25), space(3.5), blank("かな", 1.25), cmd(1.25), key("Fn")]
        : [key("Fn"), key("Ctrl"), key("Option", 1.25), cmd(1.5), space(4.75), cmd(1.25), key("Option", 1.25)])
        : jis ? [key("Ctrl", 1.25), win(1.25), alt(1.25), blank("無変換", 1.25), space(4), blank("変換", 1.25), blank("かな", 1.25), alt(1.25), blank("Menu"), key("Ctrl", 1.25)]
          : [key("Ctrl", 1.25), win(1.25), alt(1.25), space(6.25), alt(1.25), win(1.25), blank("Menu", 1.25), key("Ctrl", 1.25)]
    ];
  }
  function layout(os, kind) {
    const keys = [], seen = {};
    const put = (k, x, y) => {
      const n = k.token ? seen[k.token] = (seen[k.token] || 0) + 1 : 0;
      keys.push({ h: 1, ...k, h: k.h || 1, x, y, id: k.token && k.token + (n > 1 ? ":" + n : "") });
    };
    const top = row => row ? FIRST_ROW + row - 1 : 0;
    rows(os, kind).forEach((row, r) => { let x = 0; for (const k of row) { put(k, x, top(r)); x += k.w; } });
    const arrow = (dir, label, x, y, h) => put({ ...key("Arrow" + dir, 1, label), h }, x, y);
    if (os === "mac") {
      const y = top(5);
      arrow("Left", "←", 12, y); arrow("Up", "↑", 13, y, 0.5); arrow("Down", "↓", 13, y + 0.5, 0.5); arrow("Right", "→", 14, y);
    } else {
      [["PrtSc", "Scr", "Pause"], ["Ins", "Home", "PgUp"], ["Delete", "End", "PgDn"]].forEach((row, r) => row.forEach((name, i) =>
        put(["Pause", "Scr", "Ins"].includes(name) ? blank(name) : name.startsWith("Pg") ? key(name === "PgUp" ? "PageUp" : "PageDown", 1, name) : key(name), NAV + i, top(r))));
      arrow("Up", "↑", NAV + 1, top(4)); arrow("Left", "←", NAV, top(5)); arrow("Down", "↓", NAV + 1, top(5)); arrow("Right", "→", NAV + 2, top(5));
    }
    return { keys, width: os === "mac" ? MAIN : NAV + 3, height: FIRST_ROW + 5 };
  }
  // Sideways stays on the same row while it can; otherwise the nearest key in the pressed direction.
  function neighbour(keys, id, arrow) {
    const [ux, uy] = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[arrow] || [];
    const from = keys.find(k => k.id === id);
    if (!from || ux === undefined) return null;
    const cx = k => k.x + k.w / 2, cy = k => k.y + k.h / 2;
    let best = null, score = Infinity;
    for (const k of keys) {
      const dx = cx(k) - cx(from), dy = cy(k) - cy(from), ahead = dx * ux + dy * uy, side = Math.abs(dx * uy) + Math.abs(dy * ux);
      if (k === from || ahead < 0.3 || (uy && Math.abs(dy) < 0.3) || side > ahead * 6) continue;
      const cost = ahead + side * 3 + (ux && side > 0.6 ? 100 : 0);
      if (cost < score) { score = cost; best = k.id; }
    }
    return best;
  }
  // Letters and digits only, by position, so it also works while Japanese input is on.
  const pressedToken = event => /^(Key[A-Z]|Digit\d)$/.test(event?.code || "") ? event.code.slice(-1) : "";
  return { LAYOUTS, layout, neighbour, pressedToken };
});
