import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('./offline-search.js', import.meta.url), 'utf8');

test('header shows total match count before max-results cap and per-result hit count', async () => {
  const texts = [];
  let changeHandler = null;

  const inputEl = { tagName: 'INPUT' };
  const makeNode = () => ({
    length: 1,
    0: inputEl,
    val: () => 'mcp',
    data: (k) => (k === 'offline-search-index-json-src' ? '/index.json' : k === 'offline-search-max-results' ? 1 : '/'),
    on: (ev, fn) => { if (ev === 'change') changeHandler = fn; },
    trigger: (ev) => { if (ev === 'change' && changeHandler) changeHandler({ target: inputEl }); },
    blur: () => {},
    closest: () => ({ on: () => {} }),
    offset: () => ({ top: 100 }),
    scrollTop: () => 0,
    after: () => {},
    addClass: () => makeNode(),
    css: () => makeNode(),
    attr: () => makeNode(),
    text: (t) => { if (t !== undefined) texts.push(t); return makeNode(); },
    append: () => makeNode(),
    remove: () => {},
    ready: (fn) => fn(),
  });

  const $ = (sel) => (typeof sel === 'function' ? sel() : makeNode());
  $.ajax = () => ({
    then: (cb) => {
      queueMicrotask(() => cb([
        { ref: '/docs/mcp/', title: 'MCP', excerpt: 'MCP server' },
        { ref: '/docs/cli/', title: 'CLI', excerpt: 'CLI ref' },
      ]));
    },
  });

  const lunr = (fn) => {
    fn.call({ ref: () => {}, field: () => {}, add: () => {} });
    return {
      query: () => [
        { ref: '/docs/mcp/', matchData: { metadata: { mcp: { title: { position: [[0, 3]] }, body: { position: [[10, 3], [40, 3]] } } } } },
        { ref: '/docs/cli/', matchData: { metadata: { mcp: { body: { position: [[5, 3]] } } } } },
      ],
    };
  };
  lunr.tokenizer = (s) => s.split(/\s+/).filter(Boolean);
  lunr.Query = { wildcard: { LEADING: 1, TRAILING: 2 } };

  vm.runInNewContext(source, {
    jQuery: $,
    document: { nodeType: 'document' },
    window: { scrollTop: () => 0 },
    lunr,
  });

  await Promise.resolve();
  assert.ok(texts.includes('Search results (2)'));
  assert.ok(texts.includes('/docs/mcp/ · 3 hits'));
  assert.equal(texts.some((t) => t.startsWith('/docs/cli/')), false);
});
