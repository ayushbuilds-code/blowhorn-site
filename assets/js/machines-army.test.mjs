import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const machinesSrc = readFileSync(new URL('./machines.js', import.meta.url), 'utf8');
const armySrc = readFileSync(new URL('./army.js', import.meta.url), 'utf8');

function makeClassList(initial = []) {
  const set = new Set(initial);
  return {
    add: (...cs) => cs.forEach((c) => set.add(c)),
    remove: (...cs) => cs.forEach((c) => set.delete(c)),
    contains: (c) => set.has(c),
    toggle: (c, force) => {
      const on = force === undefined ? !set.has(c) : !!force;
      if (on) set.add(c); else set.delete(c);
      return on;
    },
  };
}

function makeNode(overrides = {}) {
  const listeners = {};
  const attrs = { ...(overrides.attrs || {}) };
  return {
    hidden: false,
    offsetParent: {},
    offsetWidth: 0,
    innerHTML: '',
    textContent: '',
    children: [],
    dataset: {},
    style: { setProperty() {}, removeProperty() {} },
    classList: makeClassList(overrides.classes || []),
    getAttribute: (k) => (k in attrs ? attrs[k] : null),
    setAttribute: (k, v) => { attrs[k] = String(v); },
    addEventListener: (t, fn) => { (listeners[t] ||= []).push(fn); },
    querySelector: (sel) => (overrides.q && overrides.q[sel]) || null,
    querySelectorAll: (sel) => (overrides.qa && overrides.qa[sel]) || [],
    insertBefore() {},
    removeChild() {},
    cloneNode() { return makeNode(); },
    ...overrides,
  };
}

test('machines.js pauses battalion interval on hidden tab and disarms on live reduced-motion', () => {
  const docListeners = {};
  let motionHandler = null;
  let reduced = false;
  let hidden = false;
  let ioCallback = null;
  let activeIntervals = 0;
  let clearedIntervals = 0;

  const feed = makeNode({
    firstChild: null,
    querySelectorAll: () => [],
    insertBefore() {},
  });
  const countNode = makeNode();
  const stage = makeNode({
    qa: { '.machines-node': [], '.machines-packets i': [], '.machines-node:not(.is-add)': [] },
  });
  const panel = makeNode({
    attrs: { 'data-machines-only': 'battalion-map' },
    q: {
      '.machines-map-stage': stage,
      '[data-battalion="feed"]': feed,
      '[data-battalion="count"]': countNode,
    },
  });

  const win = {
    innerHeight: 800,
    matchMedia: () => ({
      get matches() { return reduced; },
      addEventListener: (_t, fn) => { motionHandler = fn; },
    }),
    IntersectionObserver: class {
      constructor(cb) { ioCallback = cb; }
      observe() {}
    },
  };
  const doc = {
    get hidden() { return hidden; },
    querySelectorAll: (sel) => (sel === '.machines-panel' ? [panel] : []),
    addEventListener: (t, fn) => { (docListeners[t] ||= []).push(fn); },
  };

  runInNewContext(machinesSrc, {
    window: win,
    document: doc,
    IntersectionObserver: win.IntersectionObserver,
    setInterval: () => { activeIntervals += 1; return activeIntervals; },
    clearInterval: (id) => { if (id) clearedIntervals += 1; },
  });

  ioCallback([{ isIntersecting: true, intersectionRatio: 0.5, intersectionRect: { height: 400 } }]);
  assert.equal(panel.classList.contains('is-live'), true);
  assert.equal(activeIntervals, 1);

  // Tab becomes hidden -> pauses interval
  hidden = true;
  docListeners.visibilitychange.forEach((fn) => fn());
  assert.equal(panel.classList.contains('is-paused'), true);
  assert.equal(clearedIntervals, 1);

  // Tab becomes visible again -> resumes interval
  hidden = false;
  docListeners.visibilitychange.forEach((fn) => fn());
  assert.equal(panel.classList.contains('is-paused'), false);
  assert.equal(activeIntervals, 2);

  // Live reduced-motion -> disarms and clears interval
  reduced = true;
  motionHandler();
  assert.equal(panel.classList.contains('is-armed'), false);
  assert.equal(panel.classList.contains('is-live'), false);
  assert.equal(clearedIntervals, 2);
});

test('army.js pauses auto-rotation on hidden tab and stops on live reduced-motion', () => {
  const docListeners = {};
  let motionHandler = null;
  let reduced = false;
  let hidden = false;
  let ioCallback = null;
  let activeIntervals = 0;
  let clearedIntervals = 0;

  const haltText = makeNode();
  const haltBtn = makeNode({ q: { '.army-halt-text': haltText } });
  const macs = makeNode({ attrs: { 'data-soldiers': '/a.png' }, q: { '.army-mac .soldier': makeNode() } });
  const wires = makeNode({ q: { '.army-packet': makeNode() } });
  const yell = makeNode({ q: { '.bubble-text': makeNode() } });
  const board = makeNode({ getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 300 }) });
  const root = makeNode({
    q: {
      '.army-board': board,
      '.army-wires': wires,
      '.army-major img': makeNode({ getBoundingClientRect: () => ({ left: 100, top: 50, width: 40, height: 40 }) }),
      '.army-yell': yell,
      '.army-macs': macs,
      '.army-fleet-note': makeNode(),
      '[data-army="enlist"]': makeNode(),
      '[data-army="discharge"]': makeNode(),
      '[data-army="halt"]': haltBtn,
    },
    qa: { '.army-src': [], '.army-plats img': [] },
  });

  const win = {
    addEventListener() {},
    matchMedia: () => ({
      get matches() { return reduced; },
      addEventListener: (_t, fn) => { motionHandler = fn; },
    }),
    IntersectionObserver: class {
      constructor(cb) { ioCallback = cb; }
      observe() {}
    },
  };
  const doc = {
    get hidden() { return hidden; },
    querySelector: (sel) => (sel === '.army' ? root : null),
    addEventListener: (t, fn) => { (docListeners[t] ||= []).push(fn); },
  };

  runInNewContext(armySrc, {
    window: win,
    document: doc,
    IntersectionObserver: win.IntersectionObserver,
    setInterval: () => { activeIntervals += 1; return activeIntervals; },
    clearInterval: (id) => { if (id) clearedIntervals += 1; },
  });

  ioCallback([{ isIntersecting: true }]);
  assert.equal(activeIntervals, 1);

  hidden = true;
  docListeners.visibilitychange.forEach((fn) => fn());
  assert.equal(clearedIntervals, 1);

  hidden = false;
  docListeners.visibilitychange.forEach((fn) => fn());
  assert.equal(activeIntervals, 2);

  reduced = true;
  motionHandler();
  assert.equal(clearedIntervals, 2);
});
