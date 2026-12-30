import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('./tabs.js', import.meta.url), 'utf8');

function makeClassList(initial = []) {
  const set = new Set(initial);
  return {
    add: (...cs) => cs.forEach((c) => set.add(c)),
    contains: (c) => set.has(c),
    toggle: (c, force) => {
      const on = force === undefined ? !set.has(c) : !!force;
      if (on) set.add(c);
      else set.delete(c);
      return on;
    },
  };
}

function makeNode(opts = {}) {
  const attrs = { ...(opts.attrs || {}) };
  const listeners = {};
  const children = opts.children || [];
  return {
    id: opts.id || '',
    hidden: opts.hidden ?? false,
    focused: false,
    scrolled: false,
    classList: makeClassList(opts.classes || []),
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    dispatch(type, event = {}) {
      let prevented = false;
      (listeners[type] || []).forEach((fn) => fn({ preventDefault() { prevented = true; }, ...event }));
      return prevented;
    },
    focus() { this.focused = true; },
    scrollIntoView() { this.scrolled = true; },
    contains(node) { return node === this || children.some((c) => c === node || (c.contains && c.contains(node))); },
    querySelector(sel) { return opts.q ? opts.q[sel] || null : null; },
    querySelectorAll(sel) { return opts.qa ? opts.qa[sel] || [] : []; },
  };
}

function createTabsWidget(id, group, names, nestedByTab = {}) {
  const tabs = names.map((name, idx) => makeNode({
    id: `${id}-tab-${name}`,
    attrs: { 'data-tab': name },
    classes: idx === 0 ? ['is-on'] : [],
  }));
  const panels = names.map((name) => makeNode({
    attrs: { 'data-tab-panel': name },
    children: nestedByTab[name] || [],
  }));
  const list = makeNode();
  const root = makeNode({
    attrs: { 'data-tabs': '', 'data-tabs-id': id, ...(group ? { 'data-tabs-group': group } : {}) },
    q: { '.tabs-list': list },
    qa: { '[data-tab]': tabs, '[data-tab-panel]': panels },
  });
  return { root, tabs, panels, list };
}

function boot({ widgets, hash = '', storage = [] }) {
  const winListeners = {};
  const store = new Map(storage);
  const byId = new Map();
  widgets.forEach((w) => {
    w.panels.forEach((p) => {
      if (p.contains) {
        // index nested targets passed in
      }
    });
  });

  const win = {
    location: { hash },
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    },
    addEventListener(type, fn) { (winListeners[type] ||= []).push(fn); },
  };

  const doc = {
    querySelectorAll(sel) {
      if (sel === '[data-tabs]') return widgets.map((w) => w.root);
      if (sel === '[data-tabs-group]') return widgets.filter((w) => w.root.getAttribute('data-tabs-group')).map((w) => w.root);
      return [];
    },
    getElementById(id) { return byId.get(id) || null; },
  };

  return {
    byId,
    store,
    run() {
      runInNewContext(source, { window: win, document: doc });
    },
    setHash(nextHash) {
      win.location.hash = nextHash;
      (winListeners.hashchange || []).forEach((fn) => fn());
    },
    emitStorage(key, newValue) {
      (winListeners.storage || []).forEach((fn) => fn({ key, newValue }));
    },
  };
}

test('wires ARIA roles, keyboard navigation, and group localStorage sync', () => {
  const w1 = createTabsWidget('install', 'surface', ['cli', 'desktop', 'mcp']);
  const w2 = createTabsWidget('usage', 'surface', ['cli', 'desktop', 'mcp']);
  const env = boot({ widgets: [w1, w2] });
  env.run();

  assert.equal(w1.list.getAttribute('role'), 'tablist');
  assert.equal(w1.tabs[0].getAttribute('aria-selected'), 'true');
  assert.equal(w1.panels[0].hidden, false);
  assert.equal(w1.panels[1].hidden, true);

  // ArrowRight selects next tab and syncs sibling widget in the same group
  const prevented = w1.tabs[0].dispatch('keydown', { key: 'ArrowRight' });
  assert.equal(prevented, true);
  assert.equal(w1.tabs[1].focused, true);
  assert.equal(w1.tabs[1].getAttribute('aria-selected'), 'true');
  assert.equal(w1.panels[1].hidden, false);
  assert.equal(w2.tabs[1].getAttribute('aria-selected'), 'true');
  assert.equal(w2.panels[1].hidden, false);
  assert.equal(env.store.get('blowhorn-tab-surface:surface'), 'desktop');

  // End jumps to last tab
  w1.tabs[1].dispatch('keydown', { key: 'End' });
  assert.equal(w1.tabs[2].getAttribute('aria-selected'), 'true');
  assert.equal(env.store.get('blowhorn-tab-surface:surface'), 'mcp');
});

test('responds to hashchange, reveals nested panel targets, and syncs on cross-tab storage events', () => {
  const nestedTarget = makeNode({ id: 'deep-anchor' });
  const w1 = createTabsWidget('guide', 'surface', ['cli', 'mcp'], { mcp: [nestedTarget] });
  const env = boot({ widgets: [w1] });
  env.byId.set('deep-anchor', nestedTarget);
  env.run();

  assert.equal(w1.panels[0].hidden, false);
  assert.equal(w1.panels[1].hidden, true);

  // Hash pointing to an element inside a hidden tab panel reveals the panel and scrolls
  env.setHash('#deep-anchor');
  assert.equal(w1.tabs[1].getAttribute('aria-selected'), 'true');
  assert.equal(w1.panels[1].hidden, false);
  assert.equal(nestedTarget.scrolled, true);

  // Hash pointing directly to #<tabs-id>-<tab> switches tab
  env.setHash('#guide-cli');
  assert.equal(w1.tabs[0].getAttribute('aria-selected'), 'true');
  assert.equal(w1.panels[0].hidden, false);

  // Cross-tab storage event updates the matching group
  env.emitStorage('blowhorn-tab-surface:surface', 'mcp');
  assert.equal(w1.tabs[1].getAttribute('aria-selected'), 'true');
  assert.equal(w1.panels[1].hidden, false);
});
