import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('./offline-search.js', import.meta.url), 'utf8');

function createHarness() {
  const docHandlers = {};
  const inputHandlers = {};
  let resultsOpen = false;
  let focusInsideResults = false;
  let inputFocused = false;
  let inputSelected = false;
  let inputBlurred = false;
  let scheduledFn = null;

  const inputEl = {
    tagName: 'INPUT',
    select() {
      inputSelected = true;
    },
  };

  const resultsBox = {
    length: 1,
    0: {
      contains: () => focusInsideResults,
    },
    remove() {
      resultsOpen = false;
    },
  };

  const makeWrapper = (selector) => {
    if (selector === '.td-search input' || selector === inputEl) {
      return {
        length: 1,
        0: inputEl,
        val: (v) => (v === undefined ? 'mcp' : undefined),
        data: (k) => (k === 'offline-search-index-json-src' ? '/index.json' : k === 'offline-search-max-results' ? 10 : '/'),
        on: (ev, fn) => { inputHandlers[ev] = fn; },
        trigger: (ev) => {
          if (ev === 'focus') inputFocused = true;
          if (inputHandlers[ev]) inputHandlers[ev]({ target: inputEl });
        },
        blur: () => { inputBlurred = true; },
        closest: () => ({ on: () => {} }),
        offset: () => ({ top: 100 }),
        after: () => { resultsOpen = true; },
      };
    }
    if (selector === '.td-offline-search-results') {
      return resultsOpen ? resultsBox : { length: 0, remove() {} };
    }
    if (selector && selector.nodeType === 'document') {
      return {
        ready: (fn) => fn(),
        on: (ev, fn) => { docHandlers[ev] = fn; },
      };
    }
    if (selector && typeof selector.scrollTop === 'function') {
      return { scrollTop: () => 0 };
    }
    if (selector && selector.closestTag) {
      return {
        closest: (sel) => ({ length: sel === selector.closestTag ? 1 : 0 }),
      };
    }
    return {
      length: 0,
      addClass: () => makeWrapper(selector),
      css: () => makeWrapper(selector),
      attr: () => makeWrapper(selector),
      text: () => makeWrapper(selector),
      append: () => makeWrapper(selector),
      on: () => makeWrapper(selector),
      remove: () => {},
    };
  };

  const $ = (sel) => {
    if (typeof sel === 'function') {
      sel();
      return;
    }
    if (sel && sel.tagName && sel.nodeType !== 'document') {
      return makeWrapper(sel);
    }
    return makeWrapper(sel);
  };
  $.ajax = () => ({
    then: (cb) => {
      queueMicrotask(() => cb([{ ref: '/docs/mcp/', title: 'MCP', excerpt: 'MCP server' }]));
    },
  });

  const lunr = (fn) => {
    fn.call({ ref: () => {}, field: () => {}, add: () => {} });
    return {
      query: () => [{ ref: '/docs/mcp/' }],
    };
  };
  lunr.tokenizer = (s) => s.split(/\s+/).filter(Boolean);
  lunr.Query = { wildcard: { LEADING: 1, TRAILING: 2 } };

  const doc = { nodeType: 'document', activeElement: null };

  vm.runInNewContext(source, {
    jQuery: $,
    document: doc,
    window: { scrollTop: () => 0 },
    lunr,
    setTimeout: (fn) => { scheduledFn = fn; return 1; },
    clearTimeout: () => { scheduledFn = null; },
  });

  return {
    triggerInput: () => inputHandlers.input({ target: inputEl }),
    flushDebounce: () => { if (scheduledFn) scheduledFn(); },
    triggerKeydown: (opts) => {
      let prevented = false;
      docHandlers.keydown({
        preventDefault: () => { prevented = true; },
        ...opts,
      });
      return prevented;
    },
    triggerClick: (closestTag) => {
      docHandlers.click({ target: { closestTag } });
    },
    isResultsOpen: () => resultsOpen,
    setResultsOpen: (v) => { resultsOpen = v; },
    setFocusInsideResults: (v) => { focusInsideResults = v; },
    wasInputFocused: () => inputFocused,
    wasInputSelected: () => inputSelected,
    wasInputBlurred: () => inputBlurred,
    resetFocusFlags: () => { inputFocused = false; inputSelected = false; },
  };
}

test('debounced input triggers search without blurring input', async () => {
  const h = createHarness();
  await Promise.resolve();
  h.setResultsOpen(false);
  h.triggerInput();
  assert.equal(h.isResultsOpen(), false);
  h.flushDebounce();
  assert.equal(h.isResultsOpen(), true);
  assert.equal(h.wasInputBlurred(), false);
});

test('Escape closes results and restores focus when focus is inside results', () => {
  const h = createHarness();
  h.setResultsOpen(true);
  h.setFocusInsideResults(true);
  h.resetFocusFlags();
  h.triggerKeydown({ key: 'Escape' });
  assert.equal(h.isResultsOpen(), false);
  assert.equal(h.wasInputFocused(), true);
});

test('clicking outside closes results while clicking inside keeps them open', () => {
  const h = createHarness();
  h.setResultsOpen(true);
  h.triggerClick('.td-offline-search-results');
  assert.equal(h.isResultsOpen(), true);
  h.triggerClick('body');
  assert.equal(h.isResultsOpen(), false);
});

test('slash and Cmd/Ctrl+K focus and select search input, ignoring editable targets for slash', () => {
  const h = createHarness();
  const preventedInInput = h.triggerKeydown({ key: '/', target: { tagName: 'INPUT' } });
  assert.equal(preventedInInput, false);
  assert.equal(h.wasInputFocused(), false);

  const preventedSlash = h.triggerKeydown({ key: '/', target: { tagName: 'BODY' } });
  assert.equal(preventedSlash, true);
  assert.equal(h.wasInputFocused(), true);
  assert.equal(h.wasInputSelected(), true);

  h.resetFocusFlags();
  const preventedCmdK = h.triggerKeydown({ key: 'k', metaKey: true, target: { tagName: 'INPUT' } });
  assert.equal(preventedCmdK, true);
  assert.equal(h.wasInputFocused(), true);
});
