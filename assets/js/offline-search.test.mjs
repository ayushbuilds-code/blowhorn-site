import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('./offline-search.js', import.meta.url), 'utf8');

function harness(value = '', opts = {}) {
  let requests = 0;
  let builds = 0;
  let open = false;
  let complete;
  let fail;
  const statuses = [];
  const errors = [];
  const queries = [];
  const handlers = {};
  const doc = {};
  const win = {};
  const field = {};
  const inputAttrs = {};
  let focused = false;
  let lastBox = null;
  let clickedHref = null;

  function makeNode(tag) {
    const node = {
      tag,
      attrs: {},
      classes: new Set(),
      styles: {},
      children: [],
      handlers: {},
      textContent: '',
      classList: {
        toggle(name, force) {
          if (force) node.classes.add(name);
          else node.classes.delete(name);
        },
      },
      setAttribute(k, v) {
        node.attrs[k] = String(v);
        if (k === 'id') node.id = String(v);
      },
      querySelector(sel) {
        if (sel === 'a[href]') {
          const anchor = node.children.find((c) => c.tag === '<a>' && c.attrs.href);
          if (anchor) {
            return {
              href: anchor.attrs.href,
              click() { clickedHref = anchor.attrs.href; },
            };
          }
        }
        return null;
      },
    };
    const wrapper = {
      length: 1,
      0: node,
      addClass(cls) {
        String(cls).split(/\s+/).filter(Boolean).forEach((c) => node.classes.add(c));
        return wrapper;
      },
      css(obj) {
        Object.assign(node.styles, obj);
        return wrapper;
      },
      append(child) {
        if (child && child[0]) node.children.push(child[0]);
        return wrapper;
      },
      text(message) {
        node.textContent = message;
        statuses.push(message);
        return wrapper;
      },
      attr(k, v) {
        if (typeof k === 'object') Object.entries(k).forEach(([key, val]) => node.setAttribute(key, val));
        else node.setAttribute(k, v);
        return wrapper;
      },
      on(type, fn) {
        node.handlers[type] = fn;
        return wrapper;
      },
      remove() {
        open = false;
        lastBox = null;
        return wrapper;
      },
      find(sel) {
        if (sel === '[role="option"]') {
          const found = [];
          const walk = (n) => {
            if (n.attrs.role === 'option') found.push(n);
            n.children.forEach(walk);
          };
          walk(node);
          return Object.assign(found, { length: found.length });
        }
        return { length: 0 };
      },
    };
    return wrapper;
  }

  const chain = {
    length: 0,
    addClass: () => chain, css: () => chain, append: () => chain,
    text: (message) => { statuses.push(message); return chain; },
    attr: () => chain, on: () => chain, remove: () => chain,
    find: () => chain,
  };
  const input = {
    length: 1,
    val: (next) => {
      if (next !== undefined) { value = next; return input; }
      return value;
    },
    data: (key) => (key === 'offline-search-max-results' ? (opts.maxResults ?? 10) : key === 'offline-search-base-href' ? '/' : '/index.json'),
    closest: () => chain,
    offset: () => ({ top: opts.offsetTop ?? 0 }),
    after(box) { open = true; lastBox = box; },
    attr(k, v) {
      if (typeof k === 'object') Object.assign(inputAttrs, k);
      else if (v !== undefined) inputAttrs[k] = String(v);
      return inputAttrs[k];
    },
    removeAttr(k) { delete inputAttrs[k]; },
    trigger(type) { if (type === 'focus') focused = true; },
    on(type, fn) { handlers[type] = fn; },
  };
  const $ = (target) => {
    if (target === doc) return { ready: (fn) => fn(), on() {} };
    if (target === win) return { scrollTop: () => opts.scrollTop ?? 0 };
    if (target === field || target === '.td-search input') return input;
    if (target === '.td-offline-search-results') return lastBox || { ...chain, length: open ? 1 : 0 };
    if (typeof target === 'string' && target.startsWith('<')) return makeNode(target);
    return chain;
  };
  $.ajax = () => { requests += 1; return new Promise((resolve, reject) => { complete = resolve; fail = reject; }); };
  const lunr = (builder) => {
    builds += 1;
    const docs = [];
    if (typeof builder === 'function') {
      builder.call({ ref() {}, field() {}, add(d) { docs.push(d); } });
    }
    return {
      query(fn) {
        fn({ term() {} });
        return opts.results ? opts.results(docs) : docs.map((d) => ({ ref: d.ref }));
      },
    };
  };
  lunr.tokenizer = (query) => { queries.push(query); return []; };
  runInNewContext(source, { document: doc, window: win, jQuery: $, lunr,
    console: { error: (...args) => errors.push(args) },
    setTimeout: (fn) => fn(), clearTimeout() {} });
  return {
    send: (type, next = value, extra = {}) => {
      value = next;
      handlers[type]({ target: field, preventDefault() {}, ...extra });
    },
    handles: (type) => type in handlers,
    setOpen: (v) => { open = v; if (!v) lastBox = null; },
    counts: () => [requests, builds], queries, statuses, errors,
    inputAttrs,
    getBox: () => (lastBox ? lastBox[0] : null),
    getClickedHref: () => clickedHref,
    isFocused: () => focused,
    getValue: () => value,
    resolve: async (data = []) => { complete(data); await new Promise(setImmediate); },
    reject: async (error) => { fail(error); await new Promise(setImmediate); },
  };
}

test('loads once on use and queries the latest input after a pending load', async () => {
  const search = harness();
  assert.deepEqual(search.counts(), [0, 0]);
  search.send('focus');
  search.send('input', 'first');
  search.send('input', 'second');
  assert.deepEqual(search.counts(), [1, 0]);
  await search.resolve();
  assert.deepEqual(search.counts(), [1, 1]);
  assert.deepEqual(search.queries, ['second']);
  search.send('input', 'third');
  assert.deepEqual(search.queries, ['second', 'third']);
});

test('leaving the field does not render again, so a pressed result still gets its click', () => {
  // A browser fires change when an edited field loses focus, between the
  // mousedown and the mouseup on a result. Rendering then replaces the link.
  const search = harness();
  assert.equal(search.handles('input'), true);
  assert.equal(search.handles('change'), false);
});

test('focus returning to the field keeps results that are already open', async () => {
  const search = harness();
  search.send('input', 'first');
  await search.resolve();
  assert.deepEqual(search.queries, ['first']);
  search.setOpen(true);
  search.send('focus');
  assert.deepEqual(search.queries, ['first']);
  search.setOpen(false);
  search.send('focus');
  assert.deepEqual(search.queries, ['first', 'first']);
});

test('a restored value is rendered after the first focus', async () => {
  const search = harness('restored');
  search.send('focus');
  await search.resolve();
  assert.deepEqual(search.queries, ['restored']);
});

test('shows a loading state, then an error state that retries on the next input', async () => {
  const search = harness();
  search.send('input', 'first');
  assert.deepEqual(search.statuses, ['Loading search...']);
  const failure = new Error('offline');
  await search.reject(failure);
  assert.deepEqual(search.errors, [['Offline search failed:', failure]]);
  assert.deepEqual(search.statuses, [
    'Loading search...',
    "Search couldn't load. Type again to retry.",
  ]);
  search.send('input', 'second');
  assert.deepEqual(search.counts(), [2, 0]);
  await search.resolve();
  assert.deepEqual(search.queries, ['second']);
});

test('wires ARIA combobox/listbox attributes and supports keyboard navigation', async () => {
  const search = harness('', { offsetTop: 900, scrollTop: 0 });
  assert.equal(search.inputAttrs.role, 'combobox');
  assert.equal(search.inputAttrs['aria-expanded'], 'false');

  search.send('input', 'cli');
  await search.resolve([
    { ref: '/docs/cli/', title: 'CLI', excerpt: 'Command line' },
    { ref: '/docs/api/', title: 'API', excerpt: 'HTTP API' },
  ]);

  const box = search.getBox();
  assert.equal(box.attrs.role, 'listbox');
  assert.equal(search.inputAttrs['aria-expanded'], 'true');
  assert.equal(search.inputAttrs['aria-controls'], box.attrs.id);

  const body = box.children[1];
  assert.equal(body.styles.maxHeight, 'max(160px, calc(100vh - 1080px))');

  search.send('keydown', 'cli', { key: 'ArrowDown' });
  assert.equal(search.inputAttrs['aria-activedescendant'], `${box.attrs.id}-opt-0`);
  assert.equal(body.children[0].attrs['aria-selected'], 'true');

  search.send('keydown', 'cli', { key: 'End' });
  assert.equal(search.inputAttrs['aria-activedescendant'], `${box.attrs.id}-opt-1`);
  assert.equal(body.children[1].attrs['aria-selected'], 'true');

  search.send('keydown', 'cli', { key: 'Enter' });
  assert.equal(search.getClickedHref(), '/docs/api/');
});

test('rejects non-array index payloads and ignores missing resultDetails entries', async () => {
  const search = harness('', {
    results: () => [{ ref: '/docs/missing/' }, { ref: '/docs/ok/' }],
  });
  search.send('input', 'first');
  await search.resolve({ unexpected: true });
  assert.equal(search.statuses.at(-1), "Search couldn't load. Type again to retry.");

  search.send('input', 'second');
  await search.resolve([{ ref: '/docs/ok/', title: 'OK', excerpt: 'Valid doc' }]);
  const box = search.getBox();
  assert.equal(box.children[1].children.length, 1);

  const closeBtn = box.children[0].children[1];
  closeBtn.handlers.click();
  assert.equal(search.getValue(), '');
  assert.equal(search.getBox(), null);
  assert.equal(search.inputAttrs['aria-expanded'], 'false');
  assert.equal(search.isFocused(), true);
});
