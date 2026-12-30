import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('./docs-toggle.js', import.meta.url), 'utf8');

function makeClassList(initial = []) {
  const set = new Set(initial);
  return {
    contains: (c) => set.has(c),
    toggle: (c, force) => {
      if (force === undefined) {
        if (set.has(c)) { set.delete(c); return false; }
        set.add(c); return true;
      }
      if (force) set.add(c);
      else set.delete(c);
      return !!force;
    },
  };
}

function makeElement(opts = {}) {
  const attrs = { ...(opts.attrs || {}) };
  const listeners = {};
  const children = opts.children || [];
  const el = {
    attrs,
    children,
    hidden: opts.hidden ?? false,
    open: opts.open ?? false,
    scrollTop: 0,
    clientHeight: opts.clientHeight ?? 300,
    textContent: opts.textContent ?? '',
    focused: false,
    classList: makeClassList(opts.classes || []),
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    dispatch(type, event = {}) {
      let prevented = false;
      const ev = { target: el, preventDefault() { prevented = true; }, ...event };
      (listeners[type] || []).forEach((fn) => fn(ev));
      return prevented;
    },
    focus() { el.focused = true; },
    contains(node) { return node === el || children.some((c) => c === node || (c.contains && c.contains(node))); },
    closest(sel) { return opts.closestMap && opts.closestMap[sel] ? opts.closestMap[sel] : null; },
    querySelector(sel) { return opts.queryMap ? opts.queryMap[sel] || null : null; },
    getBoundingClientRect() { return opts.rect || { top: 0 }; },
  };
  return el;
}

function setupHarness(opts = {}) {
  const docListeners = {};
  const winListeners = {};
  const storage = new Map(opts.storage || []);

  const currentLink = makeElement({ rect: { top: 240 } });
  const navLink = makeElement({ closestMap: { 'a[href]': { href: '#sec' } } });
  const nav = makeElement({
    children: [currentLink, navLink],
    clientHeight: 300,
    rect: { top: 40 },
    queryMap: { 'a.td-sidebar-link.active, a[aria-current="page"]': currentLink },
  });
  const toggleBtn = makeElement({ attrs: { 'aria-expanded': 'false' } });
  const outsideNode = makeElement();

  const inlineLink = makeElement({ closestMap: { 'a[href^="#"]': { href: '#top' } } });
  const inlineToc = makeElement({ open: true, children: [inlineLink] });

  const tocLabel = makeElement();
  const tocBtn = makeElement({ queryMap: { '.td-toc-toggle__label': tocLabel } });
  const docsWrap = makeElement();
  const docsToc = makeElement();

  const foldList = makeElement({ hidden: true });
  const foldBtn = makeElement({ attrs: { 'aria-controls': 'sec-1', 'aria-expanded': 'false' } });

  let wideMatches = false;
  let wideHandler = null;
  const mediaQuery = {
    get matches() { return wideMatches; },
    addEventListener(_type, fn) { wideHandler = fn; },
  };

  const doc = {
    readyState: 'complete',
    querySelector(sel) {
      if (sel === '.td-sidebar__toggle') return toggleBtn;
      if (sel === '.docs-toc-inline') return inlineToc;
      if (sel === '.docs-wrap') return docsWrap;
      if (sel === '[data-toc-toggle]') return tocBtn;
      if (sel === '.docs-toc') return docsToc;
      if (sel === '.td-toc-title__link') return null;
      return null;
    },
    querySelectorAll(sel) {
      if (sel === '.td-sidebar-fold') return [foldBtn];
      return [];
    },
    getElementById(id) {
      if (id === 'td-section-nav') return nav;
      if (id === 'sec-1') return foldList;
      return null;
    },
    addEventListener(type, fn) { (docListeners[type] ||= []).push(fn); },
  };

  const win = {
    pageYOffset: 0,
    matchMedia: () => mediaQuery,
    requestAnimationFrame: (fn) => fn(),
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
    },
    addEventListener(type, fn) { (winListeners[type] ||= []).push(fn); },
  };

  runInNewContext(source, { document: doc, window: win });

  return {
    toggleBtn,
    nav,
    navLink,
    outsideNode,
    inlineToc,
    inlineLink,
    tocBtn,
    tocLabel,
    docsWrap,
    foldBtn,
    foldList,
    storage,
    emitDoc(type, event) { (docListeners[type] || []).forEach((fn) => fn(event)); },
    emitWin(type, event) { (winListeners[type] || []).forEach((fn) => fn(event)); },
    setWide(matches) {
      wideMatches = matches;
      if (wideHandler) wideHandler();
    },
  };
}

test('mobile Docs menu opens, reveals active link, and closes on outside click, link click, focusout, Escape, and desktop resize', () => {
  const h = setupHarness();

  h.toggleBtn.dispatch('click');
  assert.equal(h.nav.classList.contains('show'), true);
  assert.equal(h.toggleBtn.getAttribute('aria-expanded'), 'true');
  assert.equal(h.nav.scrollTop, 100);

  // Outside click closes menu
  h.emitDoc('click', { target: h.outsideNode });
  assert.equal(h.nav.classList.contains('show'), false);
  assert.equal(h.toggleBtn.getAttribute('aria-expanded'), 'false');

  // Reopen and click an in-nav link -> closes menu
  h.toggleBtn.dispatch('click');
  assert.equal(h.nav.classList.contains('show'), true);
  h.emitDoc('click', { target: h.navLink });
  assert.equal(h.nav.classList.contains('show'), false);

  // Reopen and move focus outside -> closes menu
  h.toggleBtn.dispatch('click');
  assert.equal(h.nav.classList.contains('show'), true);
  h.emitDoc('focusin', { target: h.outsideNode });
  assert.equal(h.nav.classList.contains('show'), false);

  // Reopen and press Escape -> closes menu and returns focus to toggle button
  h.toggleBtn.dispatch('click');
  const prevented = h.nav.dispatch('keydown', { key: 'Escape' });
  assert.equal(prevented, true);
  assert.equal(h.nav.classList.contains('show'), false);
  assert.equal(h.toggleBtn.focused, true);

  // Reopen and widen viewport past 992px -> closes menu
  h.toggleBtn.dispatch('click');
  h.setWide(true);
  assert.equal(h.nav.classList.contains('show'), false);
  assert.equal(h.toggleBtn.getAttribute('aria-expanded'), 'false');
});

test('inline TOC disclosure closes on anchor click and sidebar fold toggles section visibility', () => {
  const h = setupHarness();

  h.inlineToc.dispatch('click', { target: h.inlineLink });
  assert.equal(h.inlineToc.open, false);

  h.foldBtn.dispatch('click');
  assert.equal(h.foldBtn.getAttribute('aria-expanded'), 'true');
  assert.equal(h.foldList.hidden, false);

  h.foldBtn.dispatch('click');
  assert.equal(h.foldBtn.getAttribute('aria-expanded'), 'false');
  assert.equal(h.foldList.hidden, true);
});

test('TOC collapse persists in localStorage and syncs across tabs via storage events', () => {
  const h = setupHarness({ storage: [['blowhorn-toc-collapsed', '1']] });

  assert.equal(h.docsWrap.classList.contains('toc-collapsed'), true);
  assert.equal(h.tocBtn.getAttribute('aria-expanded'), 'false');
  assert.equal(h.tocLabel.textContent, 'Show table of contents');

  h.tocBtn.dispatch('click');
  assert.equal(h.docsWrap.classList.contains('toc-collapsed'), false);
  assert.equal(h.tocBtn.getAttribute('aria-expanded'), 'true');
  assert.equal(h.tocLabel.textContent, 'Hide table of contents');
  assert.equal(h.storage.get('blowhorn-toc-collapsed'), '0');

  h.emitWin('storage', { key: 'blowhorn-toc-collapsed', newValue: '1' });
  assert.equal(h.docsWrap.classList.contains('toc-collapsed'), true);
  assert.equal(h.tocBtn.getAttribute('aria-expanded'), 'false');
});
