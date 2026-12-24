/* Shortcut Cat: skill map. layout() is pure; mount() adds panning, zoom, arrow keys and the walking cat. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.ShortcutCatMap = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const FIRST = 165, STEP = 140, STRETCH = 1.2, MARGIN = 240;
  const BOX = { w: 122, h: 108 }; // room for one key and its two-line name
  const ZOOMS = [0.4, 0.55, 0.7, 0.85, 1, 1.25];

  // Fields share the circle by number of branch tips, then nodes push apart until no labels overlap.
  // Everything follows from the curriculum, so new skills or fields need no coordinates.
  function layout({ CATEGORIES, SHORTCUTS, BY_ID, LINKS, SCENARIOS }) {
    const hubRadius = Math.max(235, CATEGORIES.length * 38); // more fields need a wider first ring
    const nodes = [{ id: "start", kind: "start", depth: 0, x: 0, y: 0 }], byId = { start: nodes[0] }, edges = [];
    const add = (node, parent) => {
      node.parent = parent; node.children = []; byId[node.id] = node; nodes.push(node);
      if (byId[parent]) (byId[parent].children ||= []).push(node);
      edges.push({ from: parent, to: node.id, kind: "path" });
    };
    for (const cat of CATEGORIES) add({ id: "hub:" + cat.id, kind: "hub", category: cat.id }, "start");
    const pending = SHORTCUTS.slice();
    while (pending.length) {
      const i = pending.findIndex(item => !item.requires.length || byId[item.requires[0]]);
      if (i < 0) throw new Error("Circular requires: " + pending.map(x => x.id).join(", "));
      const [item] = pending.splice(i, 1);
      add({ id: item.id, kind: "skill", category: item.category }, item.requires[0] || "hub:" + item.category);
      byId[item.id].depth = item.requires.length ? byId[item.requires[0]].depth + 1 : 1;
    }
    for (const item of SHORTCUTS) for (const id of item.requires.slice(1)) edges.push({ from: id, to: item.id, kind: "cross" });
    for (const s of SCENARIOS) {
      const parent = s.steps.reduce((best, id) => byId[id].depth > byId[best].depth ? id : best);
      add({ id: "scenario:" + s.id, kind: "scenario", category: BY_ID[parent].category, depth: byId[parent].depth + 1 }, parent);
      for (const id of s.steps) if (id !== parent) edges.push({ from: id, to: "scenario:" + s.id, kind: "link" });
    }
    for (const [from, to] of LINKS) edges.push({ from, to, kind: "link" });

    const tips = node => node.children?.length ? node.children.reduce((sum, child) => sum + tips(child), 0) : 1;
    const place = (node, from, to) => {
      if (node.kind !== "start") {
        const angle = (from + to) / 2, r = node.kind === "hub" ? hubRadius : hubRadius + FIRST + STEP * (node.depth - 1);
        node.x = Math.cos(angle) * r * STRETCH; node.y = Math.sin(angle) * r;
      }
      let at = from;
      const unit = (to - from) / tips(node);
      for (const child of node.children || []) { const size = unit * tips(child); place(child, at, at + size); at += size; }
    };
    const firstSpan = Math.PI * 2 * tips(byId["hub:" + CATEGORIES[0].id]) / tips(nodes[0]);
    place(nodes[0], -Math.PI / 2 - firstSpan / 2, Math.PI * 1.5 - firstSpan / 2); // first field at the top
    for (let round = 0; round < 600; round++) {
      let moved = false;
      for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j], dx = b.x - a.x, dy = b.y - a.y;
        const ox = BOX.w - Math.abs(dx), oy = BOX.h - Math.abs(dy);
        if (ox <= 0.5 || oy <= 0.5) continue;
        moved = true;
        const axis = ox < oy ? "x" : "y", gap = Math.min(ox, oy) / 2, sign = (axis === "x" ? dx : dy) < 0 ? -1 : 1;
        if (a.kind === "start") b[axis] += sign * gap * 2;
        else { a[axis] -= sign * gap; b[axis] += sign * gap; }
      }
      if (!moved) break;
    }
    const minX = Math.min(...nodes.map(n => n.x)) - MARGIN, minY = Math.min(...nodes.map(n => n.y)) - MARGIN;
    for (const n of nodes) { n.x = Math.round(n.x - minX); n.y = Math.round(n.y - minY); }
    return { nodes, byId, edges, hubRadius, width: Math.max(...nodes.map(n => n.x)) + MARGIN, height: Math.max(...nodes.map(n => n.y)) + MARGIN };
  }

  // node(n) returns the button for one node, edge(e) the class names for one line.
  function markup(map, { node, edge, cat, legend }) {
    const lines = map.edges.map(e => {
      const a = map.byId[e.from], b = map.byId[e.to];
      return '<line class="map-line ' + e.kind + " " + edge(e) + '" data-from="' + e.from + '" data-to="' + e.to +
        '" x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '"/>';
    }).join("");
    const c = map.byId.start;
    const rings = [0, 1, 2, 3].map(i => map.hubRadius + FIRST + STEP * i)
      .map(r => '<ellipse class="map-ring" cx="' + c.x + '" cy="' + c.y + '" rx="' + r * STRETCH + '" ry="' + r + '"/>').join("");
    return '<div class="skill-map" id="skill-map"><div class="map-view" role="group" aria-label="スキルの地図。矢印キーで隣のスキルへ移れます">' +
      '<div class="map-size"><div class="map-world" style="width:' + map.width + "px;height:" + map.height + 'px">' +
      '<svg width="' + map.width + '" height="' + map.height + '" aria-hidden="true">' + rings + lines + "</svg>" +
      map.nodes.map(node).join("") + '<div class="map-cat" aria-hidden="true">' + cat + "</div></div></div></div>" +
      '<div class="map-tools" role="group" aria-label="地図の表示">' +
      [["out", "−", "縮小"], ["in", "＋", "拡大"], ["fit", "全体", "全体を表示"], ["here", "選択中", "選択中のスキルへ戻る"]]
        .map(([id, text, label]) => '<button type="button" class="btn secondary small" data-map-tool="' + id + '" aria-label="' + label + '">' + text + "</button>").join("") +
      "</div>" + legend + "</div>";
  }

  // Nearest node in the pressed direction; sideways distance costs more than forward distance.
  function neighbour(map, id, key) {
    const [ux, uy] = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[key] || [];
    const from = map.byId[id];
    if (!from || ux === undefined) return null;
    let best = null, score = Infinity;
    for (const n of map.nodes) {
      if (n === from || n.kind === "start") continue;
      const dx = n.x - from.x, dy = n.y - from.y, ahead = dx * ux + dy * uy, side = Math.abs(dx * uy) + Math.abs(dy * ux);
      if (ahead <= 20 || side > ahead * 1.6) continue;
      if (ahead + side * 2 < score) { score = ahead + side * 2; best = n.id; }
    }
    return best;
  }

  // view = { zoom, x, y }: owned by the app, so the position survives re-rendering.
  function mount(el, { map, view, selected, onSelect }) {
    const port = el.querySelector(".map-view"), size = el.querySelector(".map-size"), world = el.querySelector(".map-world");
    const cat = el.querySelector(".map-cat"), sprite = cat.firstElementChild;
    const calm = window.matchMedia?.("(prefers-reduced-motion:reduce)").matches;
    let current = selected, dragged = false, walk = 0;
    const remember = () => {
      view.x = (port.scrollLeft + port.clientWidth / 2) / view.zoom;
      view.y = (port.scrollTop + port.clientHeight / 2) / view.zoom;
    };
    const center = (x, y, smooth) => port.scrollTo({ left: x * view.zoom - port.clientWidth / 2, top: y * view.zoom - port.clientHeight / 2, behavior: smooth && !calm ? "smooth" : "instant" });
    const zoomTo = zoom => {
      const { x, y } = view;
      view.zoom = zoom;
      size.style.width = map.width * zoom + "px"; size.style.height = map.height * zoom + "px";
      world.style.transform = "scale(" + zoom + ")";
      el.classList.toggle("far", zoom < 0.55);
      if (x !== undefined) { center(x, y); view.x = x; view.y = y; }
    };
    const fit = () => Math.min(port.clientWidth / (map.width - MARGIN), port.clientHeight / (map.height - MARGIN));
    const putCat = (id, move) => {
      const n = map.byId[id];
      if (!n) return;
      cat.style.left = n.x + "px"; cat.style.top = n.y - (n.kind === "skill" ? 28 : 36) + "px";
      if (!move || calm) return;
      sprite.classList.replace("c08-idle", "c08-walk");
      clearTimeout(walk); walk = setTimeout(() => sprite.classList.replace("c08-walk", "c08-idle"), 620);
    };
    const select = (id, { reveal = false, focus = false } = {}) => {
      current = id; putCat(id, true);
      const n = map.byId[id];
      const x = n.x * view.zoom - port.scrollLeft, y = n.y * view.zoom - port.scrollTop, pad = 90;
      if (reveal || x < pad || y < pad || x > port.clientWidth - pad || y > port.clientHeight - pad) center(n.x, n.y, true);
      if (focus) el.querySelector('[data-node="' + id + '"]')?.focus({ preventScroll: true });
    };
    zoomTo(view.zoom || (port.clientWidth < 520 ? 0.7 : 0.85));
    const start = view.x === undefined ? map.byId[selected] : view;
    center(start.x, start.y); remember(); putCat(selected);

    port.addEventListener("scroll", remember, { passive: true });
    port.addEventListener("wheel", event => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      zoomTo(Math.min(1.25, Math.max(0.3, view.zoom * Math.exp(-event.deltaY / 400))));
    }, { passive: false });
    port.addEventListener("keydown", event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const next = neighbour(map, event.target.dataset?.node, event.key);
      if (next) { event.preventDefault(); onSelect(next, true); }
      else if (event.key.startsWith("Arrow")) event.preventDefault();
    });
    // Touch scrolls natively. A mouse has no such gesture, so dragging moves the map.
    port.addEventListener("pointerdown", event => {
      if (event.pointerType !== "mouse" || event.button) return;
      const x = event.clientX, y = event.clientY, left = port.scrollLeft, top = port.scrollTop;
      dragged = false;
      const move = e => {
        if (!dragged && Math.hypot(e.clientX - x, e.clientY - y) < 5) return;
        dragged = true; el.classList.add("dragging");
        port.scrollLeft = left - (e.clientX - x); port.scrollTop = top - (e.clientY - y);
      };
      const end = () => {
        window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end);
        el.classList.remove("dragging"); setTimeout(() => { dragged = false; }, 0);
      };
      window.addEventListener("pointermove", move); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
    });
    port.addEventListener("click", event => { if (dragged) { event.stopPropagation(); event.preventDefault(); } }, true);
    el.querySelector(".map-tools").addEventListener("click", event => {
      const tool = event.target.closest("[data-map-tool]")?.dataset.mapTool;
      if (tool === "in") zoomTo(ZOOMS.find(z => z > view.zoom + 0.01) || 1.25);
      else if (tool === "out") zoomTo(ZOOMS.slice().reverse().find(z => z < view.zoom - 0.01) || Math.min(0.4, fit()));
      else if (tool === "fit") { zoomTo(fit()); center(map.width / 2, map.height / 2); }
      else if (tool === "here") { if (view.zoom < 0.7) zoomTo(0.85); center(map.byId[current].x, map.byId[current].y, true); }
    });
    return { select };
  }
  return { layout, markup, neighbour, mount, BOX };
});
