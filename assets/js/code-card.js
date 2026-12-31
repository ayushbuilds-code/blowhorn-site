// Copy to clipboard for anything a reader might run.
// 1. Terminal code cards (layouts/_partials/code-card.html): copies the code
//    only. "$" prompts (.term-ps) are dropped; sample-output cards have no
//    button at all.
// 2. Inline `blowhorn ...` commands in prose get a small copy button, and
//    so does any inline command a layout marks with data-copy (such as
//    `npx blowhorn-axi` on /download/), which this pattern cannot tell from
//    a name.
// Pattern after layer5io/docs click-to-copy.js (Apache-2.0).
(function () {
  var ICON = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/></svg>';

  function fallbackCopy(text) {
    if (!document.body || typeof document.execCommand !== 'function') {
      return Promise.reject(new Error('copy failed'));
    }
    var active = document.activeElement;
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.pointerEvents = 'none';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (_) {
      ok = false;
    }
    document.body.removeChild(ta);
    if (active && typeof active.focus === 'function') {
      active.focus({ preventScroll: true });
    }
    return ok ? Promise.resolve() : Promise.reject(new Error('copy failed'));
  }

  function copyText(text) {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        return Promise.resolve(navigator.clipboard.writeText(text)).catch(function () {
          return fallbackCopy(text);
        });
      } catch (_) {
        return fallbackCopy(text);
      }
    }
    return fallbackCopy(text);
  }

  function textOf(node) {
    var clone = node.cloneNode(true);
    clone.querySelectorAll('.term-ps').forEach(function (n) { n.remove(); });
    return clone.textContent.replace(/\s+$/, '') + '\n';
  }

  function wire(btn, getText, label, status, failureNotice) {
    var timer;
    btn.addEventListener('click', function () {
      clearTimeout(timer);
      copyText(getText()).then(function () {
        btn.classList.add('is-copied');
        btn.classList.remove('is-copy-failed');
        if (label) label.textContent = 'Copied';
        if (failureNotice) failureNotice.hidden = true;
        status.textContent = 'Copied';
      }, function () {
        btn.classList.remove('is-copied');
        btn.classList.add('is-copy-failed');
        if (label) label.textContent = 'Copy failed';
        if (failureNotice) failureNotice.hidden = false;
        status.textContent = 'Copy failed. Select the text and copy it manually.';
      }).then(function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          btn.classList.remove('is-copied', 'is-copy-failed');
          if (label) label.textContent = 'Copy';
          if (failureNotice) failureNotice.hidden = true;
          status.textContent = '';
        }, 2200);
      });
    });
  }

  document.querySelectorAll('.term').forEach(function (card) {
    var btn = card.querySelector('.term-copy');
    var code = card.querySelector('pre code') || card.querySelector('pre');
    var status = card.querySelector('.term-status');
    if (!btn || !code || !status) return;
    btn.hidden = false;
    wire(btn, function () { return textOf(code); }, btn.querySelector('.term-copy-text'), status);
  });

  document.querySelectorAll('main :not(pre) > code, .td-content :not(pre) > code').forEach(function (code) {
    if (code.dataset.copyWired) return;
    code.dataset.copyWired = '1';
    var cmd = code.textContent.trim();
    var marked = code.hasAttribute('data-copy');
    if ((!marked && !/^blowhorn [a-z]/.test(cmd)) || /[<>]|\.\.\./.test(cmd)) return;
    if (code.closest('a, h1, h2, h3, h4, h5, h6, button, summary, .term')) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'code-copy-inline';
    btn.setAttribute('aria-label', 'Copy command: ' + cmd);
    btn.innerHTML = ICON;
    var failureNotice = document.createElement('span');
    failureNotice.className = 'caption code-copy-feedback';
    failureNotice.textContent = ' Copy failed';
    failureNotice.hidden = true;
    failureNotice.setAttribute('aria-hidden', 'true');
    var status = document.createElement('span');
    status.className = 'visually-hidden';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    code.insertAdjacentElement('afterend', btn);
    btn.insertAdjacentElement('afterend', failureNotice);
    // Keep the absolute-positioned live region out of scrollable code tables.
    document.body.appendChild(status);
    wire(btn, function () { return cmd; }, null, status, failureNotice);
  });
})();
