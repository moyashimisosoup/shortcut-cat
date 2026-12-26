/* Shortcut Cat: icons, in-place updates and motion. Knows nothing about learning; safe to load without a DOM. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.ShortcutCatUI = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  // 24 x 24 line drawings. Never draw the cat here: it is a fixed raster original.
  const ICONS = {
    basic: '<rect x="4" y="4" width="16" height="14" rx="3"/><path d="M4 15v2a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-2M9 11h6"/>',
    cursor: '<path d="M9 4c2 0 3 1 3 2.5 0-1.5 1-2.5 3-2.5M9 20c2 0 3-1 3-2.5 0 1.5 1 2.5 3 2.5M12 6.5v11M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
    editing: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
    browser: '<rect x="3" y="5" width="18" height="15" rx="2.5"/><path d="M3 10h18M9 5v5M15 5v5"/>',
    window: '<rect x="3" y="8" width="12" height="11" rx="2"/><path d="M8 8V6.5A1.5 1.5 0 0 1 9.5 5h10A1.5 1.5 0 0 1 21 6.5v8a1.5 1.5 0 0 1-1.5 1.5H15"/>',
    files: '<path d="M3 18V7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    excel: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 9.5h16M4 14.5h16M10 4v16"/>',
    word: '<path d="M6 3h8l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 11h7M8 14.5h7M8 18h4"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    again: '<path d="M19 12a7 7 0 1 1-2-5M19 4v4h-4"/>',
    spark: '<path d="M12 4v4M12 16v4M4 12h4M16 12h4M7 7l2 2M15 15l2 2M17 7l-2 2M9 15l-2 2"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>'
  };
  const icon = name => Object.hasOwn(ICONS, name) ? '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[name] + "</svg>" : "";

  const calm = () => typeof window === "undefined" || Boolean(window.matchMedia?.("(prefers-reduced-motion:reduce)").matches);

  // Two nodes stand for the same thing when tag, id, first class and data-m agree.
  // Give data-m a new value to have an element replaced, so its entrance plays again.
  const name = el => el.nodeType !== 1 ? "" : [el.nodeName, el.id, el.classList[0] || "", el.getAttribute("data-m") || ""].join("|");
  const same = (a, b) => a.nodeType === b.nodeType && name(a) === name(b);
  function patch(old, next) {
    if (old.nodeType !== 1) { if (old.nodeValue !== next.nodeValue) old.nodeValue = next.nodeValue; return; }
    if (old.isEqualNode(next)) { syncValue(old, next); return; }
    for (const { name: key } of [...old.attributes]) if (!next.hasAttribute(key) && !(key === "open" && old.nodeName === "DETAILS")) old.removeAttribute(key);
    for (const { name: key, value } of next.attributes) if (old.getAttribute(key) !== value) old.setAttribute(key, value);
    children(old, next);
    syncValue(old, next);
  }
  // What a person typed or chose lives in the property, not in the attribute.
  function syncValue(old, next) {
    if (old.nodeName === "SELECT" || (old.nodeName === "INPUT" && old.type !== "file" && old !== document.activeElement)) { if (old.value !== next.value) old.value = next.value; }
    else if (old.nodeName !== "INPUT" && old.querySelector?.("select,input")) {
      const fields = next.querySelectorAll("select,input");
      old.querySelectorAll("select,input").forEach((el, i) => { if (fields[i]) syncValue(el, fields[i]); });
    }
  }
  function children(old, next) {
    let at = old.firstChild;
    for (const node of [...next.childNodes]) {
      let match = at;
      while (match && !same(match, node)) match = match.nextSibling;
      if (!match) { old.insertBefore(node, at); continue; }
      while (at !== match) { const gone = at; at = at.nextSibling; gone.remove(); }
      patch(match, node);
      at = match.nextSibling;
    }
    while (at) { const gone = at; at = at.nextSibling; gone.remove(); }
  }
  // Updates target to look like html but keeps the elements, so CSS transitions, focus and scroll survive.
  function morph(target, html) {
    if (typeof document === "undefined" || !target.childNodes) { target.innerHTML = html; return; }
    const next = document.createElement("template");
    next.innerHTML = html;
    children(target, next.content);
  }

  // Moves to another screen. update() always runs once: in the next frame with a view transition, at once without.
  function travel(update, direction) {
    if (calm() || typeof document === "undefined" || document.hidden) { update(); return; }
    // Safari 27.2 loses the whole page in the middle of a view transition here, so WebKit gets a plain entrance.
    if (!document.startViewTransition || /^Apple/.test(navigator.vendor || "")) { update(); play(document.querySelector("main"), "enter"); return; }
    document.documentElement.dataset.travel = direction;
    const move = document.startViewTransition(update);
    // A newer move may cut this one short. That is fine.
    move.ready.catch(() => {}); move.finished.catch(() => {});
  }

  const MOVES = {
    shake: [[{ transform: "translateX(0)" }, { transform: "translateX(-7px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-3px)" }, { transform: "translateX(0)" }], 280],
    enter: [[{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "translateY(0)" }], 200]
  };
  function play(el, move) {
    if (!el?.animate || calm()) return;
    el.animate(MOVES[move][0], { duration: MOVES[move][1], easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
  }
  // Moves an element that was just built anew from where its predecessor stood.
  function slide(el, from) {
    if (!el?.animate || calm() || from === el.style.transform) return;
    el.animate([{ transform: from }, { transform: el.style.transform }], { duration: 320, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" });
  }
  return { ICONS, icon, calm, morph, travel, play, slide };
});
