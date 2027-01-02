/* Pulse: "How it all connects" map (test site).
   One hand-drawn map of the books that point to each other. Reached from one small link under the shelf stats.
   Address: pulse.html#connects (so browser Back closes it). Tapping a book opens it; Back returns to the map.
   Every line below is backed by the books themselves: see CONNECTS.md in the repo for the source of each line. */
(function () {
  "use strict";
  var MAP_HASH = "#connects";
  var SVGNS = "http://www.w3.org/2000/svg";

  /* Books on the map. shelf = topic class used across Pulse. */
  var NODES = [
    { id: "ai-basics", title: "AI Basics", shelf: "AI" },
    { id: "ai-compute", title: "How AI Compute Works", shelf: "AI" },
    { id: "what-powers-ai", title: "What Powers AI", shelf: "AI" },
    { id: "nuclear-for-ai", title: "Nuclear for AI", shelf: "Frontier Tech" },
    { id: "how-starlink-works", title: "How Starlink Works", shelf: "Frontier Tech" },
    { id: "spacex-rockets", title: "How SpaceX Rockets Work", shelf: "Frontier Tech" },
    { id: "ai-agents", title: "AI Agents", shelf: "AI" },
    { id: "agent-built", title: "How an AI Agent Is Built", shelf: "AI" },
    { id: "ai-shopping", title: "When AI Does the Shopping", shelf: "AI" },
    { id: "stablecoins", title: "Stablecoins", shelf: "Fintech" },
    { id: "fintech-rails", title: "Fintech Rails", shelf: "Fintech" },
    { id: "robots", title: "Robots & Physical AI", shelf: "AI" },
    { id: "how-humanoid-robots-work", title: "How Humanoid Robots Work", shelf: "Frontier Tech" },
    { id: "using-ai", title: "Using AI Yourself", shelf: "AI" },
    { id: "privacy", title: "Your Data, Privacy & Copyright", shelf: "AI" },
    { id: "where-the-money-goes", title: "Where the Money Goes", shelf: "Money Talk" },
    { id: "priced-before-profit", title: "Priced Before Profit", shelf: "Money Talk" },
    { id: "same-price-different-story", title: "Same Price, Different Story", shelf: "Money Talk" }
  ];
  /* Lines. kind: "see" = a hand-picked "See also" pair, or a book that names the other book in its pages.
     why = short plain words shown when a book is picked. */
  var EDGES = [
    { a: "ai-basics", b: "ai-compute", kind: "about", why: "chips and power" },
    { a: "ai-compute", b: "what-powers-ai", kind: "see", why: "See also" },
    { a: "ai-compute", b: "nuclear-for-ai", kind: "see", why: "See also" },
    { a: "what-powers-ai", b: "nuclear-for-ai", kind: "about", why: "power for AI" },
    { a: "ai-compute", b: "how-starlink-works", kind: "about", why: "AI computers in orbit" },
    { a: "how-starlink-works", b: "spacex-rockets", kind: "about", why: "SpaceX rockets and Starship" },
    { a: "ai-agents", b: "agent-built", kind: "about", why: "how agents work" },
    { a: "ai-agents", b: "ai-shopping", kind: "about", why: "agents that shop" },
    { a: "ai-shopping", b: "stablecoins", kind: "see", why: "See also" },
    { a: "stablecoins", b: "fintech-rails", kind: "about", why: "ways to pay" },
    { a: "robots", b: "how-humanoid-robots-work", kind: "about", why: "robots" },
    { a: "using-ai", b: "privacy", kind: "about", why: "your chats and privacy" },
    { a: "where-the-money-goes", b: "priced-before-profit", kind: "see", why: "See also" },
    { a: "where-the-money-goes", b: "same-price-different-story", kind: "see", why: "See also" },
    { a: "priced-before-profit", b: "same-price-different-story", kind: "see", why: "See also" }
  ];
  /* Layout in a 360-wide sketch space. Phone: one tall page. Wide screens: two columns of groups. */
  var GROUPS = [
    { key: "power", label: "Powering AI", note: "chips, electricity, nuclear\u2026 and orbit?", ids: ["ai-basics", "ai-compute", "what-powers-ai", "nuclear-for-ai", "how-starlink-works", "spacex-rockets"] },
    { key: "agents", label: "Agents, shopping & money", note: "AI that does the job, and how it pays", ids: ["ai-agents", "agent-built", "ai-shopping", "stablecoins", "fintech-rails"] },
    { key: "robots", label: "Robots", note: "AI that moves real things", ids: ["robots", "how-humanoid-robots-work"] },
    { key: "trust", label: "Using AI safely", note: "your chats, your data", ids: ["using-ai", "privacy"] },
    { key: "money", label: "Money Talk", note: "profit, cash and price tags", ids: ["where-the-money-goes", "priced-before-profit", "same-price-different-story"] }
  ];
  var TCLS = { "AI": "t-ai", "Fintech": "t-fintech", "Macro": "t-macro", "Frontier Tech": "t-frontier-tech", "Money Talk": "t-money-talk" };

  var $ = function (id) { return document.getElementById(id); };
  var reduce = function () { return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; };
  var byId = {}; NODES.forEach(function (n) { byId[n.id] = n; });
  var view, entry, map, stage, svg, cards = {}, labels = {}, picked = null, lastFocus = null, opened = false, drawn = false;
  var shelfReturn = ""; /* the shelf address to go back to when the map was opened directly */

  function isMapHash() { return location.hash === MAP_HASH; }
  function bookOpen() { var r = $("reader"); return r && !r.hidden; }

  /* ---------- entry link on the shelf ---------- */
  function addEntry() {
    var stats = $("lib-stats"); if (!stats || $("cx-entry")) return;
    entry = document.createElement("a");
    entry.id = "cx-entry"; entry.className = "cx-entry"; entry.href = MAP_HASH;
    entry.setAttribute("aria-label", "How it all connects: a map of the books that link to each other");
    entry.innerHTML = '<svg viewBox="0 0 34 22" width="30" height="19" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 15.5c4-7 8.5-8.5 12-4.5s6.5 2.5 10-4"/><circle cx="6" cy="15.5" r="3"/><circle cx="18" cy="11" r="3"/><circle cx="28" cy="7" r="3"/></svg><span>How it all connects</span><span class="cx-arrow" aria-hidden="true">\u2192</span>';
    stats.insertAdjacentElement("afterend", entry);
    entry.addEventListener("click", function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      lastFocus = entry;
      shelfReturn = location.hash && location.hash !== MAP_HASH ? location.hash : "";
      history.pushState({ pulseMap: true }, "", MAP_HASH);
      sync();
    });
  }

  /* Fit the map to the library that is actually on this site.
     A book that was folded into another (library.json "moved") or is otherwise not on the shelf is left off,
     and so is any book left with no lines. If a folded book sat between two books that are still here,
     those two are joined instead, but only where this site's own "See also" pairs say so. */
  var libReady = null;
  function fitToLibrary() {
    if (libReady) return libReady;
    libReady = Promise.all([
      fetch("data/shelf.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }),
      fetch("data/library.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (res) {
      var shelf = res[0], full = res[1];
      if (!shelf || !shelf.books) return;
      var here = {}; shelf.books.forEach(function (b) { here[b.id] = b; });
      var moved = (full && full.moved) || {};
      function present(id) { return !!here[id]; }
      function heir(id) { var m = moved[id]; return m && m.to && here[m.to] ? m.to : null; }
      NODES.forEach(function (n) { if (here[n.id]) { n.title = here[n.id].title || n.title; n.shelf = here[n.id].topic || n.shelf; } });
      var pairs = {};
      shelf.books.forEach(function (b) { (b.pairs || []).forEach(function (o) { pairs[b.id + ">" + o] = pairs[o + ">" + b.id] = 1; }); });
      var gone = {};
      EDGES.forEach(function (e) {
        var a = present(e.a) ? e.a : heir(e.a), b = present(e.b) ? e.b : heir(e.b);
        if (!present(e.a)) gone[e.a] = 1;
        if (!present(e.b)) gone[e.b] = 1;
        if (a && b && a !== b && (a !== e.a || b !== e.b) && pairs[a + ">" + b]) {
          var dup = EDGES.some(function (x) { return (x.a === a && x.b === b) || (x.a === b && x.b === a); });
          if (!dup) EDGES.push({ a: a, b: b, kind: "see", why: "See also" });
        }
      });
      EDGES = EDGES.filter(function (e) { return present(e.a) && present(e.b); });
      function linked(id) { return EDGES.some(function (e) { return e.a === id || e.b === id; }); }
      NODES = NODES.filter(function (n) { return present(n.id) && linked(n.id); });
      byId = {}; NODES.forEach(function (n) { byId[n.id] = n; });
      GROUPS.forEach(function (g) { g.ids = g.ids.filter(function (id) { return !!byId[id]; }); });
      GROUPS = GROUPS.filter(function (g) { return g.ids.length > 1; });
      GROUPS.forEach(function (g) { if (g.key === "agents" && g.ids.indexOf("ai-shopping") < 0) { g.label = "Agents & money"; g.note = "AI that does the job, and how it pays"; } });
    }).catch(function () {});
    return libReady;
  }

  /* ---------- the map view ---------- */
  function build() {
    if (view) return;
    view = document.createElement("div");
    view.className = "cx-view"; view.id = "cx-view"; view.hidden = true;
    view.setAttribute("role", "dialog"); view.setAttribute("aria-modal", "true"); view.setAttribute("aria-labelledby", "cx-title");
    view.innerHTML =
      '<div class="cx-top">' +
        '<button type="button" class="cx-back" id="cx-back"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg><span>Back to the shelf</span></button>' +
      '</div>' +
      '<div class="cx-scroll" id="cx-scroll">' +
        '<div class="cx-head">' +
          '<p class="cx-kicker">Pulse \u00b7 the sketch map</p>' +
          '<h2 class="cx-title" id="cx-title">How it all connects</h2>' +
          '<p class="cx-sub">Some books pick up where others leave off. Follow the lines, then tap any book to open it.</p>' +
        '</div>' +
        '<div class="cx-stage" id="cx-stage"><svg class="cx-lines" id="cx-lines" aria-hidden="true" focusable="false"></svg></div>' +
        '<div class="cx-pick" id="cx-pick" aria-live="polite"></div>' +
        '<div class="cx-foot">' +
          '<ul class="cx-legend" aria-label="Shelf colors">' +
            '<li class="t-frontier-tech"><i></i>Frontier Tech</li><li class="t-ai"><i></i>AI</li><li class="t-fintech"><i></i>Fintech</li><li class="t-money-talk"><i></i>Money Talk</li>' +
          '</ul>' +
          '<p class="cx-key"><span><svg viewBox="0 0 34 8" width="30" height="8" aria-hidden="true"><path d="M1 4.5c8-2 22 2 32-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg> See also, or one book names the other</span>' +
          '<span><svg viewBox="0 0 34 8" width="30" height="8" aria-hidden="true"><path d="M1 4.5c8-2 22 2 32-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 5"/></svg> One book covers the other\u2019s topic</span></p>' +
          '<button type="button" class="cx-back cx-back-bottom" id="cx-back2"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg><span>Back to the shelf</span></button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(view);
    stage = $("cx-stage"); svg = $("cx-lines"); map = stage;

    GROUPS.forEach(function (g) {
      var lab = document.createElement("div");
      lab.className = "cx-group"; lab.setAttribute("aria-hidden", "true");
      lab.innerHTML = '<span class="cx-gl"></span><span class="cx-gn"></span>';
      lab.firstChild.textContent = g.label; lab.lastChild.textContent = g.note;
      stage.appendChild(lab); labels[g.key] = lab;
      g.ids.forEach(function (id) {
        var n = byId[id];
        var a = document.createElement("a");
        a.className = "cx-node " + (TCLS[n.shelf] || "t-ai"); a.href = "#book/" + id + "/1"; a.dataset.id = id;
        a.innerHTML = '<span class="cx-shelf"></span><span class="cx-name"></span><span class="cx-links" aria-hidden="true"></span>';
        a.children[0].textContent = n.shelf; a.children[1].textContent = n.title;
        stage.appendChild(a); cards[id] = a;
        a.addEventListener("click", function (e) {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
          e.preventDefault(); openFromMap(id);
        });
      });
    });
    $("cx-back").addEventListener("click", closeMap);
    $("cx-back2").addEventListener("click", closeMap);
    stage.addEventListener("click", function (e) { if (e.target === stage || e.target === svg) clearPick(); });

    view.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (picked) clearPick(); else closeMap(); }
      else if (e.key === "Tab") {
        var f = [].slice.call(view.querySelectorAll("button,a[href]")).filter(function (x) { return x.offsetParent; });
        if (!f.length) return; var a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      } else if (e.key === "/") { e.stopPropagation(); }
    });
    if (window.ResizeObserver) { new ResizeObserver(function () { if (!view.hidden) layout(); }).observe(stage); }
    addEventListener("resize", function () { if (!view.hidden) layout(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!view.hidden) layout(); });
  }

  function openFromMap(id) {
    /* a real history step, marked like the shelf's own book links, so the reader's close and Back both return here */
    history.pushState({ pulseShelf: true, pulseFromMap: true }, "", "#book/" + id + "/1");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }

  function closeMap() {
    if (history.state && history.state.pulseMap) { history.back(); return; }
    history.replaceState(null, "", location.pathname + location.search + shelfReturn);
    sync();
    if (entry) entry.focus({ preventScroll: true });
  }

  /* ---------- show / hide, driven by the address ---------- */
  function sync() {
    build();
    var want = isMapHash();
    if (want && !opened) show();
    else if (!want && opened) hide();
    if (opened) labelReaderBack();
  }
  function show() {
    opened = true;
    view.hidden = false;
    document.body.classList.add("cx-open");
    document.documentElement.classList.add("cx-lock");
    picked = null; renderPick();
    layout();
    $("cx-scroll").scrollTop = 0;
    if (!drawn) { drawn = true; if (!reduce()) view.classList.add("cx-draw"); }
    setTimeout(function () { $("cx-back").focus({ preventScroll: true }); }, 30);
  }
  function hide() {
    opened = false;
    view.hidden = true;
    view.classList.remove("cx-draw");
    document.body.classList.remove("cx-open");
    document.documentElement.classList.remove("cx-lock");
    if (!bookOpen() && lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }
  /* When a book was opened from the map, the reader's close button says so. */
  function labelReaderBack() {
    var c = $("rd-close"); if (!c || !bookOpen()) return;
    var fromMap = !!(history.state && history.state.pulseFromMap);
    var long = c.querySelector(".cl-long"), short = c.querySelector(".cl-short");
    if (fromMap) {
      if (long) long.textContent = "Back to the map"; if (short) short.textContent = "Map";
      c.setAttribute("aria-label", "Back to the map (Esc)"); c.title = "Back to the map";
    }
  }

  /* ---------- layout ---------- */
  function wide() { return stage.clientWidth >= 700; }
  function place(elm, x, y, w) { elm.style.left = x + "px"; elm.style.top = y + "px"; if (w) elm.style.width = w + "px"; }
  function layout() {
    var W = stage.clientWidth; if (!W) return;
    var two = wide();
    var pad = two ? 18 : 12;
    var cols = two ? 2 : 1;
    var gapX = 36;
    var gw = (W - pad * 2 - gapX * (cols - 1)) / cols;
    var y = [0, 0];
    GROUPS.forEach(function (g, gi) {
      var col = two ? (gi === 0 ? 0 : 1) : 0;
      if (two && gi === 0) col = 0;
      var x0 = pad + col * (gw + gapX);
      var top = y[col];
      var lab = labels[g.key];
      place(lab, x0 + 4, top, gw - 8);
      var ly = top + lab.offsetHeight + 10;
      var inner = two ? 2 : (gw >= 330 ? 2 : 2);
      var cg = 22; /* gap between cards, where lines run */
      var cw = (gw - cg) / inner;
      var rows = [];
      for (var i = 0; i < g.ids.length; i += inner) rows.push(g.ids.slice(i, i + inner));
      rows.forEach(function (row) {
        var h = 0;
        row.forEach(function (id) { cards[id].style.width = cw + "px"; cards[id].style.minHeight = ""; });
        row.forEach(function (id) { h = Math.max(h, cards[id].offsetHeight); });
        row.forEach(function (id, k) {
          var lone = row.length === 1 && inner === 2;
          var x = x0 + k * (cw + cg) + (lone ? (gw - cw) / 2 : 0);
          cards[id].style.minHeight = h + "px";
          place(cards[id], x, ly, cw);
        });
        ly += h + 26;
      });
      y[col] = ly + 18;
    });
    stage.style.height = Math.max(y[0], y[1]) + "px";
    drawLines();
    updateCounts();
  }
  function rect(id) { var c = cards[id]; return { x: c.offsetLeft, y: c.offsetTop, w: c.offsetWidth, h: c.offsetHeight, cx: c.offsetLeft + c.offsetWidth / 2, cy: c.offsetTop + c.offsetHeight / 2 }; }
  function anchor(r, tx, ty) {
    /* point where the line from the card centre toward (tx,ty) leaves the card */
    var dx = tx - r.cx, dy = ty - r.cy;
    var sx = dx ? (r.w / 2 + 3) / Math.abs(dx) : Infinity, sy = dy ? (r.h / 2 + 3) / Math.abs(dy) : Infinity;
    var s = Math.min(sx, sy);
    return { x: r.cx + dx * s, y: r.cy + dy * s };
  }
  function crossesOther(e, ra, rb) {
    var p = anchor(ra, rb.cx, rb.cy), q = anchor(rb, ra.cx, ra.cy);
    return NODES.some(function (n) {
      if (n.id === e.a || n.id === e.b) return false;
      var c = rect(n.id);
      for (var i = 1; i < 24; i++) {
        var t = i / 24, x = p.x + (q.x - p.x) * t, y = p.y + (q.y - p.y) * t;
        if (x > c.x - 1 && x < c.x + c.w + 1 && y > c.y - 1 && y < c.y + c.h + 1) return true;
      }
      return false;
    });
  }
  function wob(seed) { var x = Math.sin(seed * 12.9898) * 43758.5453; return (x - Math.floor(x)) - 0.5; }
  function drawLines() {
    var W = stage.clientWidth, H = stage.clientHeight;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("width", W); svg.setAttribute("height", H);
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    EDGES.forEach(function (e, i) {
      var ra = rect(e.a), rb = rect(e.b);
      var p, q, side = 0, d = null;
      if (crossesOther(e, ra, rb)) {
        /* a straight line would run through another book: loop around the outside of this group instead,
           down the outer margin and back along the gap under the bottom row, so it never runs beside another line */
        var top = ra.cy < rb.cy ? ra : rb, bot = ra.cy < rb.cy ? rb : ra;
        var grp = null; GROUPS.forEach(function (g) { if (g.ids.indexOf(e.a) >= 0) grp = g; });
        var ids = grp ? grp.ids : [e.a, e.b];
        var right = -Infinity, left = Infinity, bottom = -Infinity;
        ids.forEach(function (id) { var r = rect(id); right = Math.max(right, r.x + r.w); left = Math.min(left, r.x); bottom = Math.max(bottom, r.y + r.h); });
        var sideR = (top.cx + bot.cx) / 2 >= (left + right) / 2;
        var m = sideR ? Math.min(W - 3, right + 9) : Math.max(3, left - 9);
        var yb = bottom + 13;
        var s1 = sideR ? { x: top.x + top.w + 2, y: top.cy } : { x: top.x - 2, y: top.cy };
        var s2 = { x: bot.cx, y: bot.y + bot.h + 2 };
        var k = 8;
        function f(v) { return v.toFixed(1); }
        d = "M" + f(s1.x) + " " + f(s1.y) +
          " Q" + f(m) + " " + f(s1.y) + " " + f(m) + " " + f(s1.y + k) +
          " L" + f(m) + " " + f(yb - k) +
          " Q" + f(m) + " " + f(yb) + " " + f(m + (sideR ? -k : k)) + " " + f(yb) +
          " L" + f(s2.x + (sideR ? k : -k)) + " " + f(yb) +
          " Q" + f(s2.x) + " " + f(yb) + " " + f(s2.x) + " " + f(yb - k) +
          " L" + f(s2.x) + " " + f(s2.y);
        p = s1; q = s2;
            } else {
        p = anchor(ra, rb.cx, rb.cy); q = anchor(rb, ra.cx, ra.cy);
      }
      var mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
      var dx = q.x - p.x, dy = q.y - p.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
      var bend = Math.min(16, len * 0.12) * (wob(i + 1) > 0 ? 1 : -1) + wob(i + 7) * 6;
      var cx = mx + (-dy / len) * bend, cy = my + (dx / len) * bend;
      var path = document.createElementNS(SVGNS, "path");
      path.setAttribute("d", d || ("M" + p.x.toFixed(1) + " " + p.y.toFixed(1) + " Q" + cx.toFixed(1) + " " + cy.toFixed(1) + " " + q.x.toFixed(1) + " " + q.y.toFixed(1)));
      path.setAttribute("class", "cx-line cx-" + e.kind);
      path.dataset.a = e.a; path.dataset.b = e.b;
      path.style.setProperty("--i", i);
      svg.appendChild(path);
      [p, q].forEach(function (pt) {
        var d = document.createElementNS(SVGNS, "circle");
        d.setAttribute("cx", pt.x.toFixed(1)); d.setAttribute("cy", pt.y.toFixed(1)); d.setAttribute("r", "2.6");
        d.setAttribute("class", "cx-dot"); d.dataset.a = e.a; d.dataset.b = e.b;
        svg.appendChild(d);
      });
      e._len = path.getTotalLength ? path.getTotalLength() : len;
      path.style.setProperty("--len", Math.ceil(e._len));
    });
    paintPick();
  }
  function neighbours(id) {
    var out = [];
    EDGES.forEach(function (e) { if (e.a === id) out.push({ id: e.b, why: e.why }); else if (e.b === id) out.push({ id: e.a, why: e.why }); });
    return out;
  }
  function updateCounts() {
    NODES.forEach(function (n) {
      var k = neighbours(n.id).length, c = cards[n.id];
      c.querySelector(".cx-links").textContent = k + (k === 1 ? " link" : " links");
      c.setAttribute("aria-label", "Open " + n.title + ", " + n.shelf + " shelf, " + k + (k === 1 ? " link" : " links") + " on this map");
    });
  }

  /* ---------- pick a book: highlight its lines, list what it links to ---------- */
  function paintPick() {
    var on = !!picked;
    view.classList.toggle("cx-has-pick", on);
    NODES.forEach(function (n) {
      var c = cards[n.id];
      c.classList.remove("is-picked", "is-near", "is-far");
      if (!on) return;
      if (n.id === picked) c.classList.add("is-picked");
      else if (neighbours(picked).some(function (x) { return x.id === n.id; })) c.classList.add("is-near");
      else c.classList.add("is-far");
    });
    [].slice.call(svg.querySelectorAll("[data-a]")).forEach(function (p) {
      p.classList.toggle("is-hot", on && (p.dataset.a === picked || p.dataset.b === picked));
    });
  }
  function renderPick() {
    var box = $("cx-pick"); if (!box) return;
    box.innerHTML = "";
    if (!picked) { box.hidden = true; return; }
    box.hidden = false;
    var n = byId[picked];
    var t = document.createElement("p"); t.className = "cx-pick-t";
    t.innerHTML = "<b></b> links to"; t.firstChild.textContent = n.title;
    box.appendChild(t);
    var ul = document.createElement("ul"); ul.className = "cx-pick-l";
    neighbours(picked).forEach(function (x) {
      var li = document.createElement("li"), a = document.createElement("a"), m = byId[x.id];
      a.href = "#book/" + x.id + "/1"; a.className = "cx-pick-a " + (TCLS[m.shelf] || "t-ai");
      a.innerHTML = '<span class="cx-pick-n"></span><span class="cx-pick-w"></span>';
      a.children[0].textContent = m.title; a.children[1].textContent = x.why;
      a.setAttribute("aria-label", "Open " + m.title + " (" + x.why + ")");
      a.addEventListener("click", function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); openFromMap(x.id); });
      li.appendChild(a); ul.appendChild(li);
    });
    box.appendChild(ul);
    var row = document.createElement("div"); row.className = "cx-pick-row";
    var open = document.createElement("a"); open.className = "cx-open-btn"; open.href = "#book/" + picked + "/1"; open.textContent = "Open " + n.title;
    open.addEventListener("click", function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); openFromMap(picked); });
    var clr = document.createElement("button"); clr.type = "button"; clr.className = "cx-clear"; clr.textContent = "Show all lines";
    clr.addEventListener("click", function () { var p = picked; clearPick(); if (p && cards[p]) cards[p].focus({ preventScroll: true }); });
    row.appendChild(open); row.appendChild(clr); box.appendChild(row);
  }
  function clearPick() { picked = null; paintPick(); renderPick(); }

  /* A first tap on a book highlights its links; the pick panel has the Open button.
     Simpler and safer for "tap opens the book": tapping opens the book directly. */
  function start() {
    if (!$("lib")) return;
    fitToLibrary().then(function () {
    addEntry(); build();
    addEventListener("hashchange", function () { setTimeout(sync, 0); });
    addEventListener("popstate", function () { setTimeout(sync, 0); });
    /* the reader changes its own close label when it opens; relabel after it */
    var r = $("reader");
    if (r && window.MutationObserver) new MutationObserver(function () { if (opened) labelReaderBack(); }).observe(r, { attributes: true, attributeFilter: ["hidden", "class"] });
    sync();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
