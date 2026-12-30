/* WAI-ARIA tabs. Without this file every pane stays visible (stacked) and
   the tablist is in-page links. With it: one pane, arrow keys, and a shared
   localStorage key so picking CLI on one set switches every set in the group. */
(function () {
  var STORAGE_KEY = "blowhorn-tab-surface";

  function panelsOf(root) {
    return Array.prototype.slice.call(root.querySelectorAll("[data-tab-panel]"));
  }

  function tabsOf(root) {
    return Array.prototype.slice.call(root.querySelectorAll("[data-tab]"));
  }

  function select(root, id, persist) {
    var tabs = tabsOf(root);
    var panels = panelsOf(root);
    var match = false;
    panels.forEach(function (panel) {
      if (panel.getAttribute("data-tab-panel") === id) match = true;
    });
    if (!match) id = panels.length ? panels[0].getAttribute("data-tab-panel") : id;
    tabs.forEach(function (tab) {
      var on = tab.getAttribute("data-tab") === id;
      tab.classList.toggle("is-on", on);
      tab.setAttribute("aria-selected", on ? "true" : "false");
      tab.setAttribute("tabindex", on ? "0" : "-1");
    });
    panels.forEach(function (panel) {
      var on = panel.getAttribute("data-tab-panel") === id;
      panel.hidden = !on;
    });
    if (persist) {
      var group = root.getAttribute("data-tabs-group");
      if (group) {
        try {
          window.localStorage.setItem(STORAGE_KEY + ":" + group, id);
        } catch (err) {}
        document.querySelectorAll("[data-tabs-group]").forEach(function (other) {
          if (other !== root && other.getAttribute("data-tabs-group") === group) {
            select(other, id, false);
          }
        });
      }
    }
  }

  function decodeHash() {
    var raw = (window.location.hash || "").replace(/^#/, "");
    if (!raw) return "";
    try {
      return decodeURIComponent(raw);
    } catch (err) {
      return raw;
    }
  }

  function applyHash(root, hash) {
    if (!hash) return false;
    var prefix = root.getAttribute("data-tabs-id") || "";
    if (prefix && hash.indexOf(prefix + "-") === 0) {
      var direct = hash.slice(prefix.length + 1);
      var hasTab = tabsOf(root).some(function (t) { return t.getAttribute("data-tab") === direct; });
      if (hasTab) {
        select(root, direct, false);
        return true;
      }
    }
    var target = typeof document.getElementById === "function" ? document.getElementById(hash) : null;
    if (!target) return false;
    var panels = panelsOf(root);
    for (var i = 0; i < panels.length; i++) {
      if (panels[i].contains && panels[i].contains(target)) {
        var wasHidden = panels[i].hidden;
        select(root, panels[i].getAttribute("data-tab-panel"), false);
        if (wasHidden && typeof target.scrollIntoView === "function") {
          target.scrollIntoView();
        }
        return true;
      }
    }
    return false;
  }

  /* The tab layouts/_partials/tabs.html marked is-on: the first available
     surface, or the template's fallback when every surface is a placeholder. */
  function markedTab(tabs) {
    for (var i = 0; i < tabs.length; i++) {
      if (tabs[i].classList.contains("is-on")) return tabs[i].getAttribute("data-tab");
    }
    return tabs.length ? tabs[0].getAttribute("data-tab") : "";
  }

  function saved(group) {
    if (!group) return "";
    try {
      return window.localStorage.getItem(STORAGE_KEY + ":" + group) || "";
    } catch (err) {
      return "";
    }
  }

  function enhance(root) {
    var tabs = tabsOf(root);
    var panels = panelsOf(root);
    if (!tabs.length || !panels.length) return;
    root.classList.add("is-enhanced");
    var list = root.querySelector(".tabs-list");
    if (list) list.setAttribute("role", "tablist");
    tabs.forEach(function (tab, index) {
      var id = tab.getAttribute("data-tab");
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-controls", root.getAttribute("data-tabs-id") + "-" + id);
      tab.addEventListener("click", function (ev) {
        ev.preventDefault();
        select(root, id, true);
      });
      tab.addEventListener("keydown", function (ev) {
        var next = index;
        if (ev.key === "ArrowRight" || ev.key === "ArrowDown") next = (index + 1) % tabs.length;
        else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") next = (index - 1 + tabs.length) % tabs.length;
        else if (ev.key === "Home") next = 0;
        else if (ev.key === "End") next = tabs.length - 1;
        else return;
        ev.preventDefault();
        tabs[next].focus();
        select(root, tabs[next].getAttribute("data-tab"), true);
      });
    });
    panels.forEach(function (panel) {
      panel.setAttribute("role", "tabpanel");
      var id = panel.getAttribute("data-tab-panel");
      var tab = tabs.filter(function (t) { return t.getAttribute("data-tab") === id; })[0];
      if (tab && tab.id) panel.setAttribute("aria-labelledby", tab.id);
    });
    var group = root.getAttribute("data-tabs-group");
    var initial = saved(group);
    select(root, initial || markedTab(tabs), false);
    applyHash(root, decodeHash());
  }

  var roots = Array.prototype.slice.call(document.querySelectorAll("[data-tabs]"));
  roots.forEach(enhance);

  if (roots.length && typeof window.addEventListener === "function") {
    window.addEventListener("hashchange", function () {
      var hash = decodeHash();
      if (!hash) return;
      roots.forEach(function (root) { applyHash(root, hash); });
    });
    window.addEventListener("storage", function (event) {
      if (!event || !event.key || event.key.indexOf(STORAGE_KEY + ":") !== 0 || !event.newValue) return;
      var group = event.key.slice((STORAGE_KEY + ":").length);
      roots.forEach(function (root) {
        if (root.getAttribute("data-tabs-group") === group) {
          select(root, event.newValue, false);
        }
      });
    });
  }
})();
