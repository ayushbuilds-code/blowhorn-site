import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('./code-card.js', import.meta.url), 'utf8');

function makeClassList() {
  const set = new Set();
  return {
    add: (...cs) => cs.forEach((c) => set.add(c)),
    remove: (...cs) => cs.forEach((c) => set.delete(c)),
    contains: (c) => set.has(c),
  };
}

function makeNode(tag, opts = {}) {
  const attrs = { ...(opts.attrs || {}) };
  const listeners = {};
  const node = {
    tag,
    hidden: opts.hidden ?? false,
    textContent: opts.textContent ?? '',
    value: '',
    innerHTML: '',
    dataset: { ...(opts.dataset || {}) },
    style: {},
    focusCalls: [],
    children: [...(opts.children || [])],
    classList: makeClassList(),
    setAttribute(k, v) { attrs[k] = String(v); },
    hasAttribute(k) { return k in attrs; },
    getAttribute(k) { return k in attrs ? attrs[k] : null; },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    click() { (listeners.click || []).forEach((fn) => fn()); },
    focus(focusOpts) { node.focusCalls.push(focusOpts); },
    select() {},
    remove() { node.removed = true; },
    appendChild(child) { node.children.push(child); return child; },
    removeChild(child) {
      const idx = node.children.indexOf(child);
      if (idx >= 0) node.children.splice(idx, 1);
    },
    insertAdjacentElement(pos, el) {
      if (pos === 'afterend') node.afterNode = el;
      return el;
    },
    closest(sel) {
      if (!opts.closestMatch) return null;
      return sel.split(',').some((s) => s.trim() === opts.closestMatch) ? {} : null;
    },
    querySelector(sel) { return opts.q ? opts.q[sel] || null : null; },
    querySelectorAll(sel) { return opts.qa ? opts.qa[sel] || [] : []; },
    cloneNode() {
      const ps = opts.promptNodes || [];
      return makeNode(tag, {
        textContent: opts.cloneText ?? node.textContent,
        qa: { '.term-ps': ps },
      });
    },
  };
  return node;
}

function runCodeCard({ cards = [], inlineCodes = [], clipboard, execResult = true }) {
  const timers = [];
  const body = makeNode('body');
  const created = [];
  let execCalls = 0;

  const doc = {
    body,
    activeElement: null,
    createElement(tag) {
      const el = makeNode(tag);
      created.push(el);
      return el;
    },
    execCommand(cmd) {
      assert.equal(cmd, 'copy');
      execCalls += 1;
      doc.activeElement = created.findLast((el) => el.tag === 'textarea') || doc.activeElement;
      if (typeof execResult === 'function') return execResult();
      return execResult;
    },
    querySelectorAll(sel) {
      if (sel === '.term') return cards;
      if (sel.includes(':not(pre) > code')) return inlineCodes;
      return [];
    },
  };

  runInNewContext(source, {
    document: doc,
    navigator: clipboard === undefined ? {} : { clipboard },
    Promise,
    setTimeout(fn, ms) { timers.push({ fn, ms }); return timers.length; },
    clearTimeout() {},
  });

  return { doc, body, created, timers, getExecCalls: () => execCalls };
}

test('wires .term copy button, strips .term-ps prompts, and resets after timeout', async () => {
  const copied = [];
  const btn = makeNode('button', { hidden: true });
  const label = makeNode('span', { textContent: 'Copy' });
  const status = makeNode('span');
  const promptNode = makeNode('span');
  const code = makeNode('code', {
    textContent: '$ blowhorn status\n',
    cloneText: '$ blowhorn status  ',
    promptNodes: [promptNode],
  });
  Object.defineProperty(code, 'cloneNode', {
    value: () => ({
      textContent: 'blowhorn status  ',
      querySelectorAll: () => [promptNode],
    }),
  });
  const card = makeNode('div', {
    q: { '.term-copy': btn, 'pre code': code, '.term-copy-text': label, '.term-status': status },
  });
  // Make btn.querySelector('.term-copy-text') return label
  btn.querySelector = (sel) => (sel === '.term-copy-text' ? label : null);

  const env = runCodeCard({
    cards: [card],
    clipboard: { writeText: (t) => { copied.push(t); return Promise.resolve(); } },
  });

  assert.equal(btn.hidden, false);
  btn.click();
  await new Promise(setImmediate);

  assert.deepEqual(copied, ['blowhorn status\n']);
  assert.equal(promptNode.removed, true);
  assert.equal(btn.classList.contains('is-copied'), true);
  assert.equal(label.textContent, 'Copied');
  assert.equal(status.textContent, 'Copied');

  env.timers[0].fn();
  assert.equal(btn.classList.contains('is-copied'), false);
  assert.equal(label.textContent, 'Copy');
  assert.equal(status.textContent, '');
});

test('falls back to textarea + execCommand when navigator.clipboard is absent or writeText rejects', async () => {
  const inlineOk = makeNode('code', { textContent: 'blowhorn run --all' });
  const inlinePlaceholder = makeNode('code', { textContent: 'blowhorn run <target>' });
  const inlineHeading = makeNode('code', { textContent: 'blowhorn status', closestMatch: 'h2' });
  const marked = makeNode('code', { textContent: 'npx blowhorn-axi', attrs: { 'data-copy': '' } });

  // Case 1: navigator.clipboard absent
  const env1 = runCodeCard({
    inlineCodes: [inlineOk, inlinePlaceholder, inlineHeading, marked],
    clipboard: undefined,
    execResult: true,
  });

  assert.ok(inlineOk.afterNode, 'inline blowhorn command should get a copy button');
  assert.equal(inlinePlaceholder.afterNode, undefined, 'placeholder command should be skipped');
  assert.equal(inlineHeading.afterNode, undefined, 'heading code should be skipped');
  assert.ok(marked.afterNode, 'data-copy command should get a copy button');

  env1.doc.activeElement = inlineOk.afterNode;
  inlineOk.afterNode.click();
  await new Promise(setImmediate);
  assert.equal(env1.getExecCalls(), 1);
  const ta = env1.created.find((el) => el.tag === 'textarea');
  assert.equal(ta.value, 'blowhorn run --all');
  assert.equal(env1.body.children.includes(ta), false);
  assert.equal(inlineOk.afterNode.focusCalls.length, 1);
  assert.equal(inlineOk.afterNode.focusCalls[0].preventScroll, true);
  assert.equal(inlineOk.afterNode.classList.contains('is-copied'), true);

  // Case 2: writeText rejects and execCommand also fails -> shows failure notice and restores focus
  const btn = makeNode('button', { hidden: true });
  const label = makeNode('span', { textContent: 'Copy' });
  const status = makeNode('span');
  btn.querySelector = (sel) => (sel === '.term-copy-text' ? label : null);
  const code = makeNode('code', { textContent: 'blowhorn check' });
  const card = makeNode('div', {
    q: { '.term-copy': btn, 'pre code': code, '.term-status': status },
  });

  const env2 = runCodeCard({
    cards: [card],
    clipboard: { writeText: () => Promise.reject(new Error('denied')) },
    execResult: false,
  });

  env2.doc.activeElement = btn;
  btn.click();
  await new Promise(setImmediate);
  assert.equal(env2.getExecCalls(), 1);
  assert.equal(btn.focusCalls.length, 1);
  assert.equal(btn.focusCalls[0].preventScroll, true);
  assert.equal(btn.classList.contains('is-copy-failed'), true);
  assert.equal(label.textContent, 'Copy failed');
  assert.match(status.textContent, /Copy failed/);
});
