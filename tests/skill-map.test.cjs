"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const core = require("../src/shortcuts.js");
const { layout, neighbour, BOX } = require("../src/skill-map.js");
const map = layout(core);

test("no two keys or names overlap on the map", () => {
  map.nodes.forEach((a, i) => map.nodes.slice(i + 1).forEach(b =>
    assert.ok(Math.abs(a.x - b.x) >= BOX.w - 2 || Math.abs(a.y - b.y) >= BOX.h - 2, a.id + " / " + b.id)));
});
test("every node sits inside the drawing area and is joined to the centre", () => {
  for (const n of map.nodes) {
    assert.ok(n.x > 0 && n.y > 0 && n.x < map.width && n.y < map.height, n.id);
    let at = n, steps = 0;
    while (at.id !== "start" && steps++ < 30) at = map.byId[at.parent];
    assert.equal(at.id, "start");
  }
});
test("arrow keys alone can reach every node", () => {
  const seen = new Set(["copy"]), queue = ["copy"];
  while (queue.length) {
    const id = queue.shift();
    for (const key of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]) {
      const next = neighbour(map, id, key);
      if (next && !seen.has(next)) { seen.add(next); queue.push(next); }
    }
  }
  assert.deepEqual(map.nodes.filter(n => n.kind !== "start" && !seen.has(n.id)).map(n => n.id), []);
});
test("a new field needs only data, and circular order is reported", () => {
  const skill = (id, requires) => ({ id, category: "excel", title: id, requires });
  const more = [...core.SHORTCUTS, skill("excel-a", []), skill("excel-b", ["excel-a"]), skill("excel-c", ["excel-a"])];
  const extended = { ...core, CATEGORIES: [...core.CATEGORIES, { id: "excel", label: "Excel" }], SHORTCUTS: more, BY_ID: Object.fromEntries(more.map(x => [x.id, x])) };
  assert.equal(layout(extended).byId["excel-c"].parent, "excel-a");
  assert.throws(() => layout({ ...core, SHORTCUTS: [...core.SHORTCUTS, skill("x", ["y"]), skill("y", ["x"])] }), /Circular/);
});
