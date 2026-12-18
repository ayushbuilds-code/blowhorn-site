import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(
  new URL('./pagefind-search.js', import.meta.url),
  'utf8',
);

function makeElement(id, { hidden = false, disabled = false, selectorMatches = [] } = {}) {
  const el = {
    id,
    hidden,
    disabled,
    style: {},
    innerHTML: '',
    children: [],
    focusCount: 0,
    selectCount: 0,
    _matches: new Set(selectorMatches),
    _queryAll: [],
    _queryOne: null,
    _contains: new Set(),
    hasAttribute(name) {
      return name === 'disabled' && Boolean(this.disabled);
    },
    closest(selector) {
      if (selector === '[hidden]') return null;
      return this._matches.has(selector) ? this : null;
    },
    contains(node) {
      return node === this || this._contains.has(node);
    },
    querySelector() {
      return this._queryOne;
    },
    querySelectorAll() {
      return this._queryAll;
    },
    focus() {
      this.focusCount += 1;
      if (this._ownerDoc) this._ownerDoc.activeElement = this;
    },
    select() {
      this.selectCount += 1;
    },
  };
  return el;
}

function loadPagefindSearch({ autoLoadScript = true } = {}) {
  const listeners = new Map();
  const headChildren = [];
  const createdScripts = [];
  const openerBtn = makeElement('open-btn', { selectorMatches: ['[data-pagefind-open]'] });
  const closeBtn = makeElement('close-btn', { selectorMatches: ['[data-pagefind-close]'] });
  const backdrop = makeElement('backdrop', { selectorMatches: ['[data-pagefind-close]'] });
  const searchInput = makeElement('search-input');
  const resultLink = makeElement('result-link');
  const modal = makeElement('pagefind-search-modal', { hidden: true });
  const container = makeElement('pagefind-search-container');
  container._queryOne = searchInput;

  const doc = {
    activeElement: openerBtn,
    body: { style: {} },
    head: {
      appendChild(node) {
        headChildren.push(node);
        if (node.tagName === 'SCRIPT') {
          createdScripts.push(node);
          if (autoLoadScript && typeof node.onload === 'function') {
            node.onload();
          }
        }
      },
    },
    createElement(tag) {
      return { tagName: tag.toUpperCase() };
    },
    getElementById(id) {
      if (id === 'pagefind-search-modal') return modal;
      if (id === 'pagefind-search-container') return container;
      return null;
    },
    addEventListener(type, fn) {
      listeners.set(type, fn);
    },
  };

  for (const node of [openerBtn, closeBtn, backdrop, searchInput, resultLink, modal, container]) {
    node._ownerDoc = doc;
  }
  modal._queryOne = closeBtn;
  modal._queryAll = [closeBtn, searchInput, resultLink];
  modal._contains = new Set([closeBtn, searchInput, resultLink, container]);

  const pagefindInstances = [];
  const timers = [];
  const context = {
    document: doc,
    window: {
      PagefindUI: function MockPagefindUI(opts) {
        pagefindInstances.push(opts);
      },
    },
    setTimeout(fn) {
      timers.push(fn);
      return timers.length;
    },
  };
  context.globalThis = context;
  vm.runInNewContext(source, context, { filename: 'pagefind-search.js' });

  return {
    doc,
    modal,
    container,
    openerBtn,
    closeBtn,
    backdrop,
    searchInput,
    resultLink,
    headChildren,
    createdScripts,
    pagefindInstances,
    flushTimers() {
      while (timers.length) timers.shift()();
    },
    dispatchClick(target) {
      let prevented = false;
      listeners.get('click')({
        target,
        preventDefault() {
          prevented = true;
        },
      });
      return prevented;
    },
    dispatchKeydown(props) {
      let prevented = false;
      listeners.get('keydown')({
        ...props,
        preventDefault() {
          prevented = true;
        },
      });
      return prevented;
    },
  };
}

test('[data-pagefind-open] opens hidden modal, locks scroll, and loads Pagefind once', () => {
  const env = loadPagefindSearch();
  const prevented = env.dispatchClick(env.openerBtn);

  assert.equal(prevented, true);
  assert.equal(env.modal.hidden, false);
  assert.equal(env.doc.body.style.overflow, 'hidden');
  assert.equal(env.createdScripts.length, 1);
  assert.equal(env.pagefindInstances.length, 1);

  env.flushTimers();
  assert.equal(env.doc.activeElement, env.searchInput);
  assert.equal(env.searchInput.selectCount, 1);
});

test('[data-pagefind-close] and Escape close modal, unlock scroll, and restore focus to opener', () => {
  const env = loadPagefindSearch();
  env.dispatchClick(env.openerBtn);
  env.flushTimers();
  assert.equal(env.doc.activeElement, env.searchInput);

  env.dispatchClick(env.backdrop);
  assert.equal(env.modal.hidden, true);
  assert.equal(env.doc.body.style.overflow, '');
  assert.equal(env.doc.activeElement, env.openerBtn);

  env.dispatchKeydown({ metaKey: true, key: 'k' });
  env.flushTimers();
  assert.equal(env.modal.hidden, false);

  const escPrevented = env.dispatchKeydown({ key: 'Escape' });
  assert.equal(escPrevented, true);
  assert.equal(env.modal.hidden, true);
  assert.equal(env.doc.activeElement, env.openerBtn);
});

test('Tab and Shift+Tab trap focus inside the open dialog', () => {
  const env = loadPagefindSearch();
  env.dispatchClick(env.openerBtn);
  env.flushTimers();

  // Wrap forward from last focusable -> first focusable
  env.resultLink.focus();
  const forwardWrapped = env.dispatchKeydown({ key: 'Tab', shiftKey: false });
  assert.equal(forwardWrapped, true);
  assert.equal(env.doc.activeElement, env.closeBtn);

  // Wrap backward from first focusable -> last focusable
  const backwardWrapped = env.dispatchKeydown({ key: 'Tab', shiftKey: true });
  assert.equal(backwardWrapped, true);
  assert.equal(env.doc.activeElement, env.resultLink);

  // Middle element tabs normally without preventDefault
  env.searchInput.focus();
  const middlePrevented = env.dispatchKeydown({ key: 'Tab', shiftKey: false });
  assert.equal(middlePrevented, false);

  // Focus outside dialog is pulled back in on Tab
  env.openerBtn.focus();
  const outsidePulledIn = env.dispatchKeydown({ key: 'Tab', shiftKey: false });
  assert.equal(outsidePulledIn, true);
  assert.equal(env.doc.activeElement, env.closeBtn);
});

test('closing and reopening while loading still focuses input after script onload', () => {
  const env = loadPagefindSearch({ autoLoadScript: false });
  env.dispatchClick(env.openerBtn);
  assert.equal(env.createdScripts.length, 1);

  env.dispatchKeydown({ key: 'Escape' });
  assert.equal(env.modal.hidden, true);

  env.dispatchClick(env.openerBtn);
  assert.equal(env.modal.hidden, false);
  assert.equal(env.createdScripts.length, 1);

  env.createdScripts[0].onload();
  env.flushTimers();
  assert.equal(env.doc.activeElement, env.searchInput);
});

test('focus moves inside the dialog on open, before Pagefind finishes loading', () => {
  const env = loadPagefindSearch({ autoLoadScript: false });
  env.dispatchClick(env.openerBtn);

  // The load callback has not run yet, but focus must already be inside
  // the dialog rather than on the opener behind it.
  assert.equal(env.modal.hidden, false);
  assert.equal(env.doc.activeElement, env.closeBtn);

  env.createdScripts[0].onload();
  env.flushTimers();
  assert.equal(env.doc.activeElement, env.searchInput);
});

test('script load error resets loading flag and renders error notice', () => {
  const env = loadPagefindSearch({ autoLoadScript: false });
  env.dispatchClick(env.openerBtn);
  env.createdScripts[0].onerror();

  assert.match(env.container.innerHTML, /Search index is not available yet/);
  assert.equal(env.doc.activeElement, env.closeBtn);

  env.dispatchKeydown({ key: 'Escape' });
  env.dispatchClick(env.openerBtn);
  assert.equal(env.createdScripts.length, 2);
});
