import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("./docs-toc-scrollspy.js", import.meta.url), "utf8");

test("keeps the rail and inline copy current only after crossing a heading", () => {
  let offsets = [180, 360];
  const link = (id) => ({
    current: undefined,
    getAttribute: () => "#" + id,
    removeAttribute() { this.current = undefined; },
    setAttribute(_key, value) { this.current = value; },
  });
  const [a, b, inline] = [link("first"), link("caf%C3%A9"), link("caf%C3%A9")];
  const headings = [0, 1].map((i) => ({ getBoundingClientRect: () => ({ top: offsets[i] }) }));
  let next;
  const events = {};
  runInNewContext(source, {
    document: { querySelectorAll: () => [a, b, inline], getElementById: (id) => ({ first: headings[0], "café": headings[1] })[id] },
    window: { innerHeight: 720, requestAnimationFrame(f) { next = f; }, addEventListener(type, f) { events[type] = f; } },
  });
  next();
  assert.deepEqual([a.current, b.current, inline.current], [undefined, undefined, undefined]);
  offsets = [90, 220]; events.scroll(); next();
  assert.deepEqual([a.current, b.current, inline.current], ["location", undefined, undefined]);
  offsets = [-200, 80]; events.scroll(); next();
  assert.deepEqual([a.current, b.current, inline.current], [undefined, "location", "location"]);
});
