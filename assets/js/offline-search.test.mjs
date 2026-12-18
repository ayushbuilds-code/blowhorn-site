import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('./offline-search.js', import.meta.url), 'utf8');

function harness(value = '') {
  let requests = 0;
  let builds = 0;
  let complete;
  let fail;
  const statuses = [];
  const errors = [];
  const queries = [];
  const handlers = {};
  const doc = {};
  const win = {};
  const field = {};
  const chain = { addClass: () => chain, css: () => chain, append: () => chain,
    text: (message) => { statuses.push(message); return chain; }, attr: () => chain, on: () => chain, remove: () => chain };
  const input = {
    length: 1, val: () => value, data: () => '/index.json', closest: () => chain,
    offset: () => ({ top: 0 }), after() {},
    on(type, fn) { handlers[type] = fn; },
  };
  const $ = (target) => {
    if (target === doc) return { ready: (fn) => fn(), on() {} };
    if (target === win) return { scrollTop: () => 0 };
    if (target === field || target === '.td-search input') return input;
    return chain;
  };
  $.ajax = () => { requests += 1; return new Promise((resolve, reject) => { complete = resolve; fail = reject; }); };
  const lunr = () => { builds += 1; return { query(fn) { fn({ term() {} }); return []; } }; };
  lunr.tokenizer = (query) => { queries.push(query); return []; };
  runInNewContext(source, { document: doc, window: win, jQuery: $, lunr,
    console: { error: (...args) => errors.push(args) },
    setTimeout: (fn) => fn(), clearTimeout() {} });
  return {
    send: (type, next = value) => { value = next; handlers[type]({ target: field }); },
    counts: () => [requests, builds], queries, statuses, errors,
    resolve: async () => { complete([]); await new Promise(setImmediate); },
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
  search.send('change', 'third');
  assert.deepEqual(search.queries, ['second', 'third']);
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
