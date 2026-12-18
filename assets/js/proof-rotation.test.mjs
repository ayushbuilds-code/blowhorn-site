import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("./proof-rotation.js", import.meta.url), "utf8");

function loadPage() {
  const timers = new Map();
  let nextTimer = 1;
  const rootListeners = {};
  const items = [0, 1].map(() => ({
    attrs: {},
    classList: { add() {}, remove() {} },
    setAttribute(name, value) { this.attrs[name] = value; },
    removeAttribute(name) { delete this.attrs[name]; },
  }));
  const buttons = {};
  for (const selector of ["[data-proof-prev]", "[data-proof-next]"]) {
    buttons[selector] = { addEventListener(type, fn) { this[type] = fn; } };
  }
  const root = {
    classList: { add() {} },
    querySelectorAll(selector) { return selector === ".proof-rotate-item" ? items : []; },
    querySelector(selector) { return buttons[selector] || null; },
    addEventListener(type, fn) { rootListeners[type] = fn; },
    contains(target) { return target === "inside"; },
  };
  const context = {
    document: { querySelectorAll() { return [root]; } },
    window: { matchMedia() { return { matches: false }; } },
    setInterval(fn) { const id = nextTimer++; timers.set(id, fn); return id; },
    clearInterval(id) { timers.delete(id); },
  };
  vm.runInNewContext(source, context);
  return { items, rootListeners, timers };
}

test("rotation stays paused until pointer and focus have both left", () => {
  const page = loadPage();
  assert.equal(page.timers.size, 1);

  page.rootListeners.mouseenter();
  assert.equal(page.timers.size, 0);
  page.rootListeners.focusin();
  page.rootListeners.mouseleave();
  assert.equal(page.timers.size, 0, "pointer leaving must not override focus pause");
  page.rootListeners.focusout({ relatedTarget: "outside" });
  assert.equal(page.timers.size, 1);
});

test("moving focus between controls does not resume rotation", () => {
  const page = loadPage();
  page.rootListeners.focusin();
  page.rootListeners.focusout({ relatedTarget: "inside" });
  assert.equal(page.timers.size, 0);
  page.rootListeners.focusout({ relatedTarget: "outside" });
  assert.equal(page.timers.size, 1);
});
