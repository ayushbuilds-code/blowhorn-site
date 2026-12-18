import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync(new URL("./resources.js", import.meta.url), "utf8");
const videosHtml = fs.readFileSync(new URL("../../layouts/videos.html", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../../assets/css/resources.css", import.meta.url), "utf8");

function createMockElement(tag, attrs = {}) {
  const listeners = {};
  const el = {
    tagName: tag.toUpperCase(),
    type: attrs.type || (tag === "button" ? "button" : ""),
    hidden: false,
    textContent: "",
    attrs: { ...attrs },
    children: [],
    parentNode: null,
    listeners,
    addEventListener(evt, fn) {
      if (!listeners[evt]) listeners[evt] = [];
      listeners[evt].push(fn);
    },
    click() {
      if (listeners["click"]) {
        listeners["click"].forEach((fn) => fn({ target: el }));
      }
    },
    getAttribute(name) {
      return this.attrs[name] !== undefined ? this.attrs[name] : null;
    },
    setAttribute(name, val) {
      this.attrs[name] = String(val);
    },
    removeAttribute(name) {
      delete this.attrs[name];
    },
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    },
  };
  return el;
}

function createEnvironment(hash = "") {
  // Category buttons matching layouts/videos.html
  const allBtn = createMockElement("button", {
    type: "button",
    class: "category-tab",
    "data-category-tab": "all",
    "aria-pressed": "true",
  });
  const wtBtn = createMockElement("button", {
    type: "button",
    class: "category-tab",
    "data-category-tab": "walkthroughs",
    "aria-pressed": "false",
  });
  const ftBtn = createMockElement("button", {
    type: "button",
    class: "category-tab",
    "data-category-tab": "features",
    "aria-pressed": "false",
  });
  const categoryButtons = [allBtn, wtBtn, ftBtn];

  // Cards matching layouts/videos.html video cards
  const card1 = createMockElement("li", {
    "data-card": "",
    "data-category": "walkthroughs",
    "data-tags": "quickstart desktop",
    "data-search": "getting started walkthrough",
  });
  const card2 = createMockElement("li", {
    "data-card": "",
    "data-category": "features",
    "data-tags": "cloud sync",
    "data-search": "cloud sync feature overview",
  });
  const card3 = createMockElement("li", {
    "data-card": "",
    "data-category": "walkthroughs",
    "data-tags": "scheduling",
    "data-search": "how to schedule posts",
  });
  const cards = [card1, card2, card3];

  const grid = createMockElement("ul", {
    "data-collection-grid": "",
    "data-collection-noun": "videos",
  });
  grid.querySelectorAll = (sel) => {
    if (sel === "[data-card]") return cards;
    return [];
  };

  const status = createMockElement("p", {
    "data-collection-status": "",
  });

  let cardDealCalled = 0;
  const window = {
    location: { hash, pathname: "/resources/videos/" },
    history: {
      replaceState: () => {},
    },
    blowhornCardDeal: () => {
      cardDealCalled++;
    },
  };

  const document = {
    querySelector: (sel) => {
      if (sel === "[data-collection-grid]") return grid;
      if (sel === "[data-video-dialog]") return null;
      if (sel === "[data-collection-search]") return null;
      if (sel === "[data-collection-status]") return status;
      return null;
    },
    querySelectorAll: (sel) => {
      if (sel === "[data-category-tab]") return categoryButtons;
      if (sel === "[data-tag-chip]") return [];
      if (sel === "[data-play-video]") return [];
      return [];
    },
  };

  vm.runInNewContext(source, {
    window,
    document,
    location: window.location,
    history: window.history,
    Array,
    Object,
    JSON,
  });

  return {
    allBtn,
    wtBtn,
    ftBtn,
    categoryButtons,
    cards,
    card1,
    card2,
    card3,
    status,
    getCardDealCount: () => cardDealCalled,
  };
}

test("category buttons do not have tab roles and use aria-pressed for active state", () => {
  const env = createEnvironment();

  for (const btn of env.categoryButtons) {
    assert.equal(btn.getAttribute("role"), null, "Category button must not have role='tab'");
    assert.equal(btn.getAttribute("aria-selected"), null, "Category button must not use aria-selected");
    assert.equal(btn.type, "button", "Category control must be a native button");
  }

  assert.equal(env.allBtn.getAttribute("aria-pressed"), "true", "Initial active category 'all' must have aria-pressed='true'");
  assert.equal(env.wtBtn.getAttribute("aria-pressed"), "false", "Inactive category must have aria-pressed='false'");
  assert.equal(env.ftBtn.getAttribute("aria-pressed"), "false", "Inactive category must have aria-pressed='false'");
});

test("clicking another category updates aria-pressed so only the active category is pressed", () => {
  const env = createEnvironment();

  env.wtBtn.click();

  assert.equal(env.wtBtn.getAttribute("aria-pressed"), "true", "Clicked category must have aria-pressed='true'");
  assert.equal(env.allBtn.getAttribute("aria-pressed"), "false", "Previous category must now have aria-pressed='false'");
  assert.equal(env.ftBtn.getAttribute("aria-pressed"), "false", "Unselected category must have aria-pressed='false'");

  assert.equal(env.wtBtn.getAttribute("aria-selected"), null, "Must not set aria-selected");
  assert.equal(env.allBtn.getAttribute("aria-selected"), null, "Must not set aria-selected");

  env.ftBtn.click();

  assert.equal(env.ftBtn.getAttribute("aria-pressed"), "true", "Newly clicked category must have aria-pressed='true'");
  assert.equal(env.wtBtn.getAttribute("aria-pressed"), "false", "Previously active category must have aria-pressed='false'");
  assert.equal(env.allBtn.getAttribute("aria-pressed"), "false", "Other category must remain aria-pressed='false'");
});

test("video grid filtering works when switching categories", () => {
  const env = createEnvironment();

  assert.equal(env.card1.hidden, false);
  assert.equal(env.card2.hidden, false);
  assert.equal(env.card3.hidden, false);

  env.wtBtn.click();

  assert.equal(env.card1.hidden, false, "Walkthrough card 1 must be visible");
  assert.equal(env.card2.hidden, true, "Feature card 2 must be hidden");
  assert.equal(env.card3.hidden, false, "Walkthrough card 3 must be visible");
  assert.equal(env.status.textContent, "2 of 3 videos shown");

  env.allBtn.click();

  assert.equal(env.card1.hidden, false, "All cards must be visible again");
  assert.equal(env.card2.hidden, false, "All cards must be visible again");
  assert.equal(env.card3.hidden, false, "All cards must be visible again");
  assert.equal(env.status.textContent, "");
});

test("deep-linking via location hash activates category and sets aria-pressed", () => {
  const env = createEnvironment("#walkthroughs");

  assert.equal(env.wtBtn.getAttribute("aria-pressed"), "true", "Hash-selected category must have aria-pressed='true'");
  assert.equal(env.allBtn.getAttribute("aria-pressed"), "false", "'all' category must have aria-pressed='false'");
  assert.equal(env.card1.hidden, false);
  assert.equal(env.card2.hidden, true);
  assert.equal(env.card3.hidden, false);
});

test("layouts/videos.html does not use role='tablist', role='tab', or aria-selected", () => {
  assert.doesNotMatch(videosHtml, /role=["']tablist["']/, "layouts/videos.html must not use role='tablist'");
  assert.doesNotMatch(videosHtml, /role=["']tab["']/, "layouts/videos.html must not use role='tab'");
  assert.doesNotMatch(videosHtml, /aria-selected/, "layouts/videos.html must not use aria-selected");

  assert.match(videosHtml, /role=["']group["']\s+aria-label=["']Filter by category["']/,
    "Category filter must be wrapped in a group with aria-label='Filter by category'");
  assert.match(videosHtml, /data-category-tab=["']all["']\s+aria-pressed=["']true["']/,
    "'all' category button must have initial aria-pressed='true'");
  assert.match(videosHtml, /aria-pressed=["']false["']/,
    "Other category buttons must have initial aria-pressed='false'");
});

test("assets/css/resources.css styles .category-tab[aria-pressed='true']", () => {
  assert.match(css, /\.category-tab\[aria-pressed="true"\]/,
    "CSS must style .category-tab[aria-pressed='true']");
  assert.doesNotMatch(css, /\.category-tab\[aria-selected="true"\]/,
    "CSS must not retain obsolete .category-tab[aria-selected='true']");
});

function createSearchEnvironment(cardConfigs, chipSlugs = []) {
  const cards = cardConfigs.map((cfg) => createMockElement("li", { "data-card": "", ...cfg }));
  const chips = chipSlugs.map((slug) =>
    createMockElement("button", {
      type: "button",
      class: "tag-chip",
      "data-tag-chip": slug,
      "aria-pressed": "false",
    })
  );

  const search = createMockElement("input", {
    type: "search",
    "data-collection-search": "",
  });
  search.value = "";
  search.typeValue = (val) => {
    search.value = val;
    if (search.listeners["input"]) {
      search.listeners["input"].forEach((fn) => fn({ target: search }));
    }
  };

  const grid = createMockElement("ul", {
    "data-collection-grid": "",
    "data-collection-noun": "videos",
  });
  grid.querySelectorAll = (sel) => (sel === "[data-card]" ? cards : []);

  const status = createMockElement("p", { "data-collection-status": "" });

  const window = {
    location: { hash: "", pathname: "/resources/videos/" },
    history: { replaceState: () => {} },
    blowhornCardDeal: () => {},
  };

  const document = {
    querySelector: (sel) => {
      if (sel === "[data-collection-grid]") return grid;
      if (sel === "[data-video-dialog]") return null;
      if (sel === "[data-collection-search]") return search;
      if (sel === "[data-collection-status]") return status;
      return null;
    },
    querySelectorAll: (sel) => {
      if (sel === "[data-category-tab]") return [];
      if (sel === "[data-tag-chip]") return chips;
      if (sel === "[data-play-video]") return [];
      return [];
    },
  };

  vm.runInNewContext(source, {
    window,
    document,
    location: window.location,
    history: window.history,
    Array,
    Object,
    JSON,
  });

  return { cards, chips, search, status };
}

test("search normalizes spaces and hyphens interchangeably for tags and titles", () => {
  const env = createSearchEnvironment(
    [
      {
        "data-category": "features",
        "data-tags": "overview desktop-app",
        "data-search": "beyond the api platform apis overview desktop-app",
      },
      {
        "data-category": "comparisons",
        "data-tags": "compare",
        "data-search": "blowhorn vs buffer cloud sync compare",
      },
      {
        "data-category": "articles",
        "data-tags": "in-product-intelligence",
        "data-search": "reading your results in-product-intelligence",
      },
    ],
    ["desktop-app"]
  );

  // Space-separated display name matches hyphenated tag slug
  env.search.typeValue("Desktop app");
  assert.deepEqual(
    env.cards.map((c) => !c.hidden),
    [true, false, false]
  );
  assert.equal(env.status.textContent, "1 of 3 videos shown");

  // Hyphenated slug matches the same card
  env.search.typeValue("desktop-app");
  assert.deepEqual(
    env.cards.map((c) => !c.hidden),
    [true, false, false]
  );

  // Extra whitespace and mixed case/hyphens still match
  env.search.typeValue("  Desktop -  APP  ");
  assert.deepEqual(
    env.cards.map((c) => !c.hidden),
    [true, false, false]
  );

  // Hyphenated query matches space-separated words in copy
  env.search.typeValue("cloud-sync");
  assert.deepEqual(
    env.cards.map((c) => !c.hidden),
    [false, true, false]
  );

  // Space-separated custom tag label matches hyphenated slug
  env.search.typeValue("Product intelligence");
  assert.deepEqual(
    env.cards.map((c) => !c.hidden),
    [false, false, true]
  );

  // Non-matching query hides all cards
  env.search.typeValue("nonexistent-topic");
  assert.deepEqual(
    env.cards.map((c) => !c.hidden),
    [false, false, false]
  );
  assert.equal(env.status.textContent, "0 of 3 videos shown");

  // Clearing search restores all cards
  env.search.typeValue("   ");
  assert.deepEqual(
    env.cards.map((c) => !c.hidden),
    [true, true, true]
  );
  assert.equal(env.status.textContent, "");
});

test("published videos: 'Desktop app', 'desktop-app', and the Desktop app tag return the same four videos", () => {
  const videosDir = new URL("../../content/en/resources/videos/", import.meta.url);
  const videoFiles = [];

  function walk(dirUrl) {
    for (const entry of fs.readdirSync(dirUrl, { withFileTypes: true })) {
      const entryUrl = new URL(entry.name + (entry.isDirectory() ? "/" : ""), dirUrl);
      if (entry.isDirectory()) {
        walk(entryUrl);
      } else if (entry.name.endsWith(".md") && entry.name !== "_index.md") {
        videoFiles.push(entryUrl);
      }
    }
  }
  walk(videosDir);

  const published = [];
  for (const fileUrl of videoFiles) {
    const raw = fs.readFileSync(fileUrl, "utf8");
    const fmMatch = raw.match(/^---\n([\s\S]*?)\n---/);
    if (!fmMatch) continue;
    const fm = fmMatch[1];
    if (/^draft:\s*true\b/m.test(fm)) continue;

    const title = (fm.match(/^title:\s*(.+)$/m)?.[1] || "").replace(/^["']|["']$/g, "");
    const description = (fm.match(/^description:\s*(.+)$/m)?.[1] || "").replace(/^["']|["']$/g, "");
    const tagsRaw = fm.match(/^tags:\s*\[([^\]]*)\]/m)?.[1] || "";
    const tags = tagsRaw
      .split(",")
      .map((t) => t.trim().replace(/^["']|["']$/g, ""))
      .filter(Boolean);

    // Mirror layouts/_partials/video-card.html data-tags and data-search
    published.push({
      title,
      "data-category": "videos",
      "data-tags": tags.join(" "),
      "data-search": `${title} ${description} ${tags.join(" ")}`.toLowerCase(),
    });
  }

  const env = createSearchEnvironment(published, ["desktop-app"]);
  const visibleTitles = () =>
    env.cards
      .map((card, i) => (!card.hidden ? published[i].title : null))
      .filter(Boolean)
      .sort();

  // 1. Clicking the Desktop app tag chip
  env.chips[0].click();
  const byTag = visibleTitles();
  assert.equal(byTag.length, 4, `Expected 4 videos for Desktop app tag, got: ${JSON.stringify(byTag)}`);

  // Reset tag chip
  env.chips[0].click();

  // 2. Searching "desktop-app"
  env.search.typeValue("desktop-app");
  const byHyphen = visibleTitles();
  assert.deepEqual(byHyphen, byTag, '"desktop-app" search must match Desktop app tag');

  // 3. Searching "Desktop app"
  env.search.typeValue("Desktop app");
  const bySpace = visibleTitles();
  assert.deepEqual(bySpace, byTag, '"Desktop app" search must match Desktop app tag');
});


test("clicking the video dialog backdrop closes it while inner clicks keep it open", () => {
  let closeCount = 0;
  const closeBtn = createMockElement("button", { "data-dialog-close": "" });
  const dlgVideo = createMockElement("video");
  dlgVideo.pause = () => {};
  dlgVideo.load = () => {};
  const dlgTitle = createMockElement("h2");
  const dlgNote = createMockElement("p");
  const dlgYoutube = createMockElement("div");

  const dialog = createMockElement("dialog", { "data-video-dialog": "" });
  dialog.close = () => {
    closeCount++;
  };
  dialog.querySelector = (sel) => {
    if (sel === "[data-dialog-video]") return dlgVideo;
    if (sel === "[data-dialog-title]") return dlgTitle;
    if (sel === "[data-dialog-note]") return dlgNote;
    if (sel === "[data-dialog-youtube]") return dlgYoutube;
    if (sel === "[data-dialog-close]") return closeBtn;
    return null;
  };

  const document = {
    querySelector: (sel) => (sel === "[data-video-dialog]" ? dialog : null),
    querySelectorAll: () => [],
  };

  vm.runInNewContext(source, {
    window: { location: { hash: "", pathname: "/resources/" }, history: { replaceState: () => {} } },
    document,
    location: { hash: "", pathname: "/resources/" },
    history: { replaceState: () => {} },
    Array,
    Object,
    JSON,
  });

  // Clicking inside the dialog (target !== dialog) must not close it.
  for (const fn of dialog.listeners.click || []) fn({ target: dlgVideo });
  assert.equal(closeCount, 0);

  // Clicking the backdrop itself (target === dialog) must close it.
  for (const fn of dialog.listeners.click || []) fn({ target: dialog });
  assert.equal(closeCount, 1);

  // Clicking the explicit close button also closes it.
  closeBtn.click();
  assert.equal(closeCount, 2);
});
