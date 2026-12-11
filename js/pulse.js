/* Pulse — the sketch library.
   Loads data/shelf.json first (a light list: titles, covers, reading time, page titles, sub-topics; built by
   scripts/build_shelf.py) so the shelf paints fast, then data/library.json (the full books) in the background
   for the reader and deep page search.
   Page 1 of every book is the 60-second "Summary"; drawn pages follow ("page N of M"); then the end card.
   Routes: (none) home · #shelf/<slug> one shelf · #book/<id>/<n> (n is 1-based and counts the Summary). #topics → home. */
(function () {
  "use strict";
  var TOPICS = [], TOP = {}; // the shelves, in order, from shelf.json: {name, short, desc, slug, subs}
  var LS = { seen: "pulse_seen", opens: "pulse_opens", bm: "pulse_bm_", prog: "pulse_prog_", sound: "pulse_sound", saved: "pulse_saved", last: "pulse_last", lastX: "pulse_last_x", done: "pulse_done", hideRead: "pulse_hide_read", notes: "pulse_notes", warm: "pulse_warm" };
  /* related words. A synonym never stands in for a word silently: results found only through one are labelled "related". */
  var SYN = {
    gpu: ["chip", "compute", "nvidia"], chip: ["gpu", "compute"], chips: ["gpu", "compute"], compute: ["gpu", "chip"], nvidia: ["gpu", "chip"],
    power: ["energy", "electricity", "grid"], energy: ["power", "electricity", "grid"], electricity: ["power", "energy"],
    nuclear: ["energy", "power", "electricity"], fusion: ["energy", "power"], solar: ["energy", "power"], battery: ["energy", "power"],
    robot: ["robots", "physical", "warehouse"], humanoid: ["robot", "physical"], optimus: ["robot", "humanoid"],
    rocket: ["rockets", "spacex", "starship", "booster", "launch"], rockets: ["rocket", "spacex", "starship"], spacex: ["rocket", "starship", "starlink", "falcon"],
    starship: ["spacex", "rocket"], launch: ["rocket", "launches"], booster: ["rocket", "falcon"], space: ["rocket", "satellite", "orbit"], nasa: ["moon", "rocket"],
    starlink: ["satellite", "internet", "spacex"], satellite: ["starlink", "orbit"], satellites: ["starlink", "orbit"], internet: ["starlink", "satellite"], orbit: ["satellite", "starlink"],
    elon: ["musk", "spacex", "starlink"], musk: ["elon", "spacex", "starlink"], tesla: ["elon", "musk", "robot"], robotaxi: ["robot", "physical"], waymo: ["robot", "physical"],
    neuralink: ["brain", "elon"],
    money: ["payments", "rails", "dollar"], payment: ["payments", "stablecoin", "rails", "checkout", "pay"], payments: ["payment", "rails", "stablecoin", "pay"], pay: ["payments", "checkout"],
    crypto: ["stablecoin", "tokenization", "blockchain"], bitcoin: ["crypto", "stablecoin", "blockchain"], blockchain: ["tokenization", "stablecoin"],
    agent: ["agents", "assistant"], bot: ["agent", "chatbot"], assistant: ["agent"], chatgpt: ["chatbot", "llm"],
    word: ["vocabulary", "glossary"], jargon: ["vocabulary", "glossary"],
    asset: ["tokenization", "tokenized"], token: ["tokens", "tokenization"],
    simulate: ["world", "simulation"], security: ["permissions", "sandbox", "privacy"], safe: ["safely", "permissions", "sandbox"],
    price: ["prices", "cost", "inflation"], cost: ["price", "prices"], cheap: ["cheaper", "cost"], expensive: ["inflation", "prices"],
    groceries: ["inflation", "prices", "expensive"], grocery: ["inflation", "prices", "expensive"], bill: ["inflation", "prices", "expensive"],
    mortgage: ["mortgages", "yield", "home"], rate: ["rates", "mortgage", "yield", "fed"], fed: ["federal", "mortgage", "rates"],
    home: ["mortgage", "house", "housing"], house: ["mortgage", "home", "housing"], housing: ["mortgage", "home"],
    debt: ["deficit", "interest"], deficit: ["debt"], inflation: ["prices", "expensive", "cpi"],
    driving: ["robot", "physical"], car: ["robot", "physical"], cars: ["robot", "physical"],
    yen: ["japan"], japan: ["yen"], bank: ["banks", "deposits"], scam: ["deepfake", "fraud"], fake: ["deepfake", "scam"],
    profit: ["margin", "margins", "revenue", "cash"], revenue: ["profit", "margin", "margins"], margin: ["margins", "profit", "revenue"], margins: ["margin", "profit", "revenue"],
    valuation: ["multiple", "multiples", "ipo", "pe", "market cap"], earnings: ["profit", "pe", "margin"], stock: ["stocks", "market cap", "valuation", "pe"], stocks: ["stock", "market cap", "valuation"],
    ipo: ["valuation", "dilution", "runway"], ebitda: ["profit", "cash", "margin"], cashflow: ["cash", "profit"], burn: ["runway", "valuation"], runway: ["burn", "valuation"],
    dilution: ["valuation", "ipo"], multiple: ["multiples", "valuation", "pe"], multiples: ["multiple", "valuation", "pe"], pe: ["valuation", "earnings", "multiple"]
  };
  var HINTS = ["try \u201crockets\u201d", "try \u201cvaluation\u201d", "try \u201cinflation\u201d", "try \u201cmargins\u201d", "try \u201cdeepfakes\u201d", "try \u201cstablecoins\u201d", "try \u201cStarlink\u201d", "try \u201cmortgages\u201d"];
  var STOP = ["the", "and", "are", "why", "what", "how", "does", "for", "with", "who", "can", "this", "that", "your", "you", "about", "into", "from", "is", "a", "an", "of", "to", "in", "on", "so", "do", "my", "me", "it"];
  var $ = function (id) { return document.getElementById(id); };
  var lib = null, query = "", libSlug = "", tSub = "All", tSort = "suggested";
  var cur = null, idx = 0, turning = false, essMode = false, quizOpen = {}, quizPick = {};
  var ASSET_V = "20261211d";
  function ver(u) { if (!u) return u; return u + (u.indexOf("?") >= 0 ? "&" : "?") + "v=" + ASSET_V; }
  function sent(s) { s = String(s || "").trim(); if (!s) return ""; return /[.!?…]$/.test(s) ? s : s + "."; }
  var fromShelf = function () { return !!(history.state && history.state.pulseShelf); };
  var reduce = function () { return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; };
  var touch = !!(window.matchMedia && matchMedia("(hover: none) and (pointer: coarse)").matches);
  if (touch) document.documentElement.classList.add("touch");
  function emitPulse(name, data) {
    try { document.dispatchEvent(new CustomEvent("pulse:track", { detail: { name: name, data: data || {} } })); } catch (e) {}
  }
  /* class-safe topic names: "Frontier Tech" -> t-frontier-tech (the slug comes from shelf.json) */
  function tcls(name) { return "t-" + (TOP[name] ? TOP[name].slug : "none"); }
  function np(b) { return b.pages ? b.pages.length : b.n; } // drawn pages (the light list carries n before the full book loads)
  function titlesOf(b) { return b.pages ? b.pages.map(function (p) { return p.title; }) : (b.pt || []); }
  function booksOf(name) { return lib.books.filter(function (b) { return b.topic === name; }); }
  function mins(b) { return (b.minutes || Math.max(3, Math.round(np(b) * .5))) + " min"; }
  function ls(k, v) {
    try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); }
    catch (e) { return null; }
  }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  /* ---------- saved pages: [{id, p}] newest first; p is 1-based like deep links ---------- */
  function saved() {
    var s = ls(LS.saved);
    if (!Array.isArray(s)) { // migrate the old one-bookmark-per-book keys
      s = [];
      try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf(LS.bm) === 0) { var p = ls(k); if (p) s.push({ id: k.slice(LS.bm.length), p: p }); localStorage.removeItem(k); } }); } catch (e) {}
      ls(LS.saved, s);
    }
    var seenK = {};
    return s.map(function (x) { var mv = x && moved(x.id); return mv && mv.to ? { id: mv.to, p: 1, t: x.t } : x; }).filter(function (x) { var k = x && x.id + "/" + x.p; if (!x || !find(x.id) || seenK[k]) return false; seenK[k] = 1; return true; });
  }
  function isSaved(id, p) { return saved().some(function (x) { return x.id === id && x.p === p; }); }
  function setSaved(id, p, on) {
    var s = saved().filter(function (x) { return !(x.id === id && x.p === p); });
    if (on) s.unshift({ id: id, p: p });
    ls(LS.saved, s); savedBadge();
  }
  function savedFor(b) { return saved().filter(function (x) { return x.id === b.id; }).map(function (x) { return x.p; }).sort(function (a, c) { return a - c; }); }
  function pageLabel(b, p) { var t = titlesOf(b); return p === 1 ? "Summary" : t[p - 2] || "page " + (p - 1); }
  function pageNum(b, p) { return p === 1 ? "Summary" : "page " + (p - 1) + " of " + np(b); } // one numbering everywhere: Summary, then page N of M (drawn pages)
  function savedBadge() {
    var n = lib ? saved().length : 0, c = $("saved-count");
    if (!c) return;
    c.textContent = n; c.hidden = !n;
    $("saved-btn").setAttribute("aria-label", "Saved pages" + (n ? ", " + n : ", none yet"));
  }
  function renderSaved() {
    var list = $("saved-list"); list.innerHTML = "";
    var s = saved();
    $("saved-empty").hidden = !!s.length;
    if ($("saved-note")) $("saved-note").hidden = !s.length;
    s.forEach(function (x) {
      var b = find(x.id), li = el("li", "sv-item " + tcls(b.topic));
      var a = el("a", "sv-link"); a.href = "#book/" + b.id + "/" + x.p;
      var pg = x.p >= 2 && b.pages && b.pages[x.p - 2];
      if (pg) { var im = el("img", "sv-thumb"); im.src = pg.thumb || pg.file; im.alt = ""; im.loading = "lazy"; im.width = 56; im.height = Math.round(56 * pg.h / pg.w); a.appendChild(im); }
      else a.appendChild(el("span", "sv-thumb sv-gist", "Sum."));
      var tx = el("span", "sv-text");
      tx.appendChild(el("span", "sv-book", b.title + " · " + pageNum(b, x.p)));
      tx.appendChild(el("span", "sv-page", pageLabel(b, x.p)));
      a.appendChild(tx);
      a.onclick = function (e) { e.preventDefault(); closeSaved(true); history.pushState({ pulseShelf: true }, "", a.getAttribute("href")); route(); };
      li.appendChild(a);
      var rm = el("button", "sv-rm", "Remove"); rm.type = "button"; rm.setAttribute("aria-label", "Remove " + b.title + ", " + pageNum(b, x.p) + " from Saved");
      rm.onclick = function () { setSaved(x.id, x.p, false); renderSaved(); renderLib(); toast("Removed from Saved"); var f = $("saved-list").querySelector(".sv-rm") || $("saved-x"); f.focus(); };
      li.appendChild(rm);
      list.appendChild(li);
    });
  }
  function openSaved() { loadFull().then(renderSaved, function () {}); renderSaved(); $("saved").hidden = false; document.body.classList.add("reading"); onScrollTop(); $("saved-x").focus(); }
  function closeSaved(silent) { $("saved").hidden = true; document.body.classList.remove("reading"); onScrollTop(); if (!silent) $("saved-btn").focus(); }

  function toast(msg, ms) { var t = $("toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove("on"); }, ms || 2400); }

  /* ---------- deterministic variety (seeded from the book id, stable across loads) ---------- */
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rnd(s, k) { var x = hash(s + ":" + k); x = Math.imul(x ^ (x >>> 15), 2246822507); x = Math.imul(x ^ (x >>> 13), 3266489909); x ^= x >>> 16; return (x >>> 0) / 4294967296; }
  /* "New": the latest batch only. Books added within 2 days of the newest one, and no more than 10 days ago, at most 6.
     The stamp goes away once you've opened the book (the "New this week" row still lists it). */
  function freshSet() {
    if (lib._fresh) return lib._fresh;
    var B = lib.books.filter(function (b) { return b.added; }), set = {}, n = 0;
    var max = B.reduce(function (m, b) { return b.added > m ? b.added : m; }, "");
    if (max) {
      var md = new Date(max + "T12:00:00");
      B.slice().sort(function (a, c) { return (c.added_at || c.added).localeCompare(a.added_at || a.added); }).forEach(function (b) {
        var d = new Date(b.added + "T12:00:00");
        if (n < 6 && md - d <= 2 * 864e5 && Date.now() - d <= 10.5 * 864e5) { set[b.id] = 1; n++; }
      });
    }
    return (lib._fresh = set);
  }
  function isFresh(b) { return !!freshSet()[b.id] && !opens[b.id]; }
  function stamp(txt, cls) { var s = el("span", "stamp " + (cls || ""), txt); return s; }
  var kbdNav = false;
  addEventListener("keydown", function (e) { if (e.key === "Tab" || e.key === "Enter" || e.key === " " || e.key.indexOf("Arrow") === 0) { kbdNav = true; var c = document.getElementById("rd-close"); if (c) c.classList.remove("nofv"); } }, true);
  addEventListener("pointerdown", function () { kbdNav = false; }, true);
  var vtOK = function () { return typeof document.startViewTransition === "function" && !reduce(); };
  /* ---------- living shelf state ---------- */
  var opens = ls(LS.opens) || {};
  function progress(b) { var p = ls(LS.prog + b.id) || 0; return isDone(b) ? 1 : Math.min(1, p / (np(b) + 1)); }
  function doneMap() { var d = ls(LS.done); return d && typeof d === "object" ? d : {}; }
  function isDone(b) { return !!doneMap()[b.id]; }
  function markDone(b) { var d = doneMap(); if (!d[b.id]) { d[b.id] = new Date().toISOString().slice(0, 10); ls(LS.done, d); } }
  /* ---------- search ----------
     Words are matched on what the books actually say: titles, taglines, blurbs, summaries, page titles, takeaways,
     plus each book's reader words (taxonomy "aka", e.g. "elon", "rocket") and its sub-topic and shelf.
     Typos are fixed ONLY against that real vocabulary, and the fix is shown ("Did you mean rocket?").
     The OCR'd words on the drawn pages count only on an exact (or long-prefix) match, never fuzzily,
     so "rocket" can no longer find "pocket", or "elon" find a misread "clon". */
  function norm(s) { return (s || "").toLowerCase().replace(/\bp\s*\/\s*e\b/g, "pe").replace(/[’']/g, "").replace(/[^a-z0-9 -]+/g, " "); }
  function stem(w) { return w.length > 4 ? w.replace(/(ies)$/, "y").replace(/(ing|ers|ed|es|s)$/, "") : w; }
  function words(s) { return norm(s).split(/[\s-]+/).filter(function (w) { return w.length > 1 && STOP.indexOf(w) < 0; }); }
  function dist(a, b, max) { // optimal-string-alignment distance, gives up above max
    var la = a.length, lb = b.length; if (Math.abs(la - lb) > max) return max + 1;
    var d = [], i, j;
    for (i = 0; i <= la; i++) d[i] = [i];
    for (j = 0; j <= lb; j++) d[0][j] = j;
    for (i = 1; i <= la; i++) {
      var rowMin = Infinity;
      for (j = 1; j <= lb; j++) {
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        if (d[i][j] < rowMin) rowMin = d[i][j];
      }
      if (rowMin > max) return max + 1;
    }
    return d[la][lb];
  }
  function near(a, b) { if (a === b) return true; var m = Math.min(a.length, b.length); if (m < 4) return false; var max = m >= 7 ? 2 : 1; return dist(a, b, max) <= max; }
  var VOC = null;
  function vocab() {
    if (VOC) return VOC; VOC = {};
    var add = function (s) { words(s).forEach(function (w) { VOC[w] = (VOC[w] || 0) + 1; }); };
    lib.books.forEach(function (b) {
      [b.title, b.tagline, b.blurb, (b.gist || []).join(" "), (b.aka || []).join(" "), (b.tags || []).join(" "), b.sub, b.topic].forEach(add);
      titlesOf(b).forEach(add);
      if (b.pages) b.pages.forEach(function (p) { if (p.takeaway) add(p.takeaway); });
    });
    TOPICS.forEach(function (t) { add(t.name); add(t.short); (t.subs || []).forEach(add); });
    Object.keys(SYN).forEach(function (k) { VOC[k] = VOC[k] || 1; });
    return VOC;
  }
  function fixWord(w) {
    var V = vocab(); if (V[w] || V[stem(w)] || SYN[w] || w.length < 5) return w; // short words are too easy to "fix" into another word (self -> sell)
    var keys = Object.keys(V), i;
    for (i = 0; i < keys.length; i++) if (keys[i].indexOf(w) === 0) return w; // a prefix of a real word: still typing
    var best = null, bd = 9, bf = 0, max = w.length >= 9 ? 2 : 1;
    keys.forEach(function (k) { if (k.length < 4) return; var d = dist(k, w, max); if (d <= max && (d < bd || (d === bd && V[k] > bf))) { best = k; bd = d; bf = V[k]; } });
    return best || w;
  }
  function index(b) {
    if (b._ix) return b._ix;
    var bag = function (s) { var o = {}; words(s).forEach(function (w) { o[w] = 1; o[stem(w)] = 1; }); return Object.keys(o); };
    var P = b.pages || (b.pt || []).map(function (t) { return { title: t }; });
    b._ix = { title: bag(b.title), aka: bag((b.aka || []).join(" ")), phr: (b.aka || []).map(norm),
      tag: bag([b.tagline, b.blurb, b.topic, b.sub, (b.tags || []).join(" ")].join(" ")), gist: bag((b.gist || []).join(" ")),
      pages: P.map(function (p) { return { h: bag(p.title), t: bag(p.title + " " + (p.takeaway || "")), k: bag(p.kw || "") }; }),
      raw: norm([b.title, b.tagline, b.blurb, (b.gist || []).join(" "), (b.aka || []).join(" ")].concat(P.map(function (p) { return p.title + " " + (p.takeaway || ""); })).join(" ")) };
    return b._ix;
  }
  // 1 for an exact match, .8 for a prefix (4+ letters typed); OCR words only exact or a 5+ letter prefix
  function hits(list, t, ocr, exact) { var f = 0; for (var i = 0; i < list.length; i++) { var w = list[i]; if (w === t) return 1; if (!f && !exact && t.length >= (ocr ? 5 : 4) && w.indexOf(t) === 0) f = .8; } return f; } // exact: related words never prefix-match (power != powerful)
  function terms(q) {
    var out = [], fixed = [], any = false;
    words(q).forEach(function (w) {
      var f = fixWord(w); if (f !== w) any = true; fixed.push(f);
      var s = stem(f), g = [{ t: f, w: 1 }]; if (s !== f) g.push({ t: s, w: 1 });
      (SYN[f] || SYN[s] || []).forEach(function (x) { words(x).forEach(function (y) { if (y !== f && y !== s) g.push({ t: y, w: .6, syn: true }); }); });
      out.push(g);
    });
    return { groups: out, fixed: any ? fixed.join(" ") : null };
  }
  function scoreGroup(ix, g) {
    var best = 0, real = 0, pageS = ix.pages.map(function () { return 0; });
    g.forEach(function (x) {
      var e = !!x.syn, s = Math.max(8 * hits(ix.title, x.t, 0, e), 7 * hits(ix.aka, x.t, 0, e), 5 * hits(ix.tag, x.t, 0, e), 4 * hits(ix.gist, x.t, 0, e));
      ix.pages.forEach(function (p, i) { var ps = Math.max(5 * hits(p.h || [], x.t, 0, e), 3.6 * hits(p.t, x.t, 0, e), 1.5 * hits(p.k, x.t, true, e)); if (ps) { pageS[i] += ps * x.w; s = Math.max(s, ps); } });
      s *= x.w; if (s > best) best = s; if (s && !x.syn) real = Math.max(real, s);
    });
    return { s: best, real: real, pages: pageS };
  }
  /* returns {res:[{b, s, p, real}], fixed, related}: related = nothing matched the words themselves, only related words */
  function search(q) {
    var T = terms(q), G = T.groups; if (!G.length) return { res: [], fixed: null };
    var qn = norm(T.fixed || q).trim();
    var res = lib.books.map(function (b) {
      var ix = index(b), s = 0, real = 0, matched = 0, pages = ix.pages.map(function () { return 0; });
      G.forEach(function (g) { var r = scoreGroup(ix, g); if (r.s) { matched++; s += r.s; real += r.real; r.pages.forEach(function (v, i) { pages[i] += v; }); } });
      if (G.length > 1 && matched < Math.ceil(G.length * .6)) s = 0; // most words should match
      if (s && ix.phr.some(function (p) { return p === qn || (p.indexOf(" ") > 0 && qn.indexOf(p) >= 0) || (qn.indexOf(" ") > 0 && p.indexOf(qn) >= 0); })) { s += 14; real += 14; } // exact reader phrase like "why are prices high" or "elon musk"
      if (s && G.length > 1 && ix.raw.indexOf(qn) >= 0) s += 8;
      var p = -1, bp = 2.9; pages.forEach(function (v, i) { if (v > bp) { bp = v; p = i; } });
      return { b: b, s: s, p: p, real: real };
    }).filter(function (r) { return r.s > 0; }).sort(function (a, c) { return c.real - a.real || c.s - a.s || lib.books.indexOf(a.b) - lib.books.indexOf(c.b); });
    if (!res.length) return { res: res, fixed: T.fixed };
    var related = !res.some(function (r) { return r.real > 0; }), top = res[0].s;
    if (!related) res = res.filter(function (r) { return r.real > 0 || r.s >= top * .5; });
    return { res: res.filter(function (r) { return r.s >= top * (related ? .5 : .3); }), fixed: T.fixed, related: related };
  }
  function why(b, page, q) {
    if (page >= 0 && b.pages && b.pages[page] && b.pages[page].takeaway) {
      var tk = b.pages[page].takeaway;
      var first = tk.match(/^.{18,125}?[.!?](\s|$)/);
      return first ? first[0].trim() : snip(tk);
    }
    var ix = index(b), g = terms(q).groups, out = null;
    g.forEach(function (grp) { grp.forEach(function (x) {
      if (out) return;
      var pre = x.syn ? "related word \u201c" : "\u201c";
      if (hits(ix.title, x.t)) out = x.syn ? "Matches \u201c" + x.t + "\u201d in the title" : tagline(b);
      else if (hits(ix.aka, x.t) || hits(ix.tag, x.t)) out = tagline(b);
      else if (page >= 0 && hits(ix.pages[page].t, x.t)) out = "Page " + (page + 1) + " covers " + pre + x.t + "\u201d";
      else if (page >= 0 && hits(ix.pages[page].k, x.t, true)) out = "Page " + (page + 1) + " mentions " + pre + x.t + "\u201d";
      else if (hits(ix.gist, x.t)) out = "Summary covers " + pre + x.t + "\u201d";
    }); });
    return out || tagline(b);
  }
  /* ---------- covers and spines ---------- */
  function tagline(b) { return b.tagline || b.blurb; }
  function decorate(a, b) {
    a.href = "#book/" + b.id + "/1"; a.dataset.topic = b.topic; a.dataset.id = b.id;
    a.removeAttribute("aria-label"); var sr = a.querySelector(".sr-desc") || el("span", "sr-only sr-desc");
    sr.textContent = " \u2014 " + sent(tagline(b)) + " " + b.topic + ". " + np(b) + " pages, about " + mins(b) + ". " + sent(readText(b)) + (isFresh(b) ? " New." : "") + (b.story ? " Includes interactive story mode." : ""); a.appendChild(sr);
    a.addEventListener("click", pullOut);
    a.addEventListener("keydown", function (e) { if (e.key === " " && !e.repeat) { e.preventDefault(); a.click(); } });
  }
  /* Opening / closing a book. With View Transitions the clicked spine (or cover) morphs into the reader and
     back; without them (or with reduced motion) it's a short pull then a fade. Feature-detected, never UA-sniffed. */
  function withVT(src, dstFind, change) {
    if (!vtOK()) { change(); return; }
    var root = document.documentElement, ranges = 0;
    var tag = src && (src.classList.contains("sp") ? src.querySelector(".sp-body") : src.querySelector(".cv") || src);
    if (tag) tag.classList.add("vt-src");
    root.setAttribute("data-vt", "1");
    var t;
    try {
      t = document.startViewTransition(function () {
        if (tag) tag.classList.remove("vt-src");
        change();
        var d = dstFind && dstFind(); if (d) d.classList.add("vt-dst");
      });
    } catch (e) { if (tag) tag.classList.remove("vt-src"); root.removeAttribute("data-vt"); change(); return; }
    var done = function () { root.removeAttribute("data-vt"); [].forEach.call(document.querySelectorAll(".vt-dst,.vt-src"), function (n) { n.classList.remove("vt-dst"); n.classList.remove("vt-src"); }); };
    var quiet = function () {}; if (t.ready) t.ready.catch(quiet); if (t.updateCallbackDone) t.updateCallbackDone.catch(quiet); // a newer transition aborting this one is normal, not an error
    t.finished.then(done, done);
  }
  function pullOut(e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    var a = e.currentTarget; e.preventDefault();
    if (a.classList.contains("pulling")) return;
    // push a history entry marked "opened from the shelf", so Back (or the Put-it-back button) returns in one step
    var go = function () { withVT(a, function () { return $("book"); }, function () { history.pushState({ pulseShelf: true }, "", a.getAttribute("href")); route(); }); };
    loadFull().catch(function () {});
    if (reduce()) return go();
    var bt = window.PulseSig && a.dataset.topic ? PulseSig.burst(a.querySelector(".sp-body,.cv") || a, a.dataset.topic) : 0; // the shelf's quick flourish
    a.classList.add("pulling"); setTimeout(function () { a.classList.remove("pulling"); go(); }, bt ? 90 : vtOK() ? 65 : 90);
  }
  function bar(b, cls) { var pr = progress(b), w = el("span", cls); w.setAttribute("aria-hidden", "true"); var f = el("i"); f.style.width = Math.round(pr * 100) + "%"; w.appendChild(f); if (!pr || isDone(b)) w.hidden = true; return w; }
  /* a cover: the shelf's cloth (each shelf has its own weave, so colour is never the only cue), the book's own first page as art,
     the reading time, and its state: New, read, or a progress bar */
  function coverArt(b, opt) {
    opt = opt || {};
    var c = el("span", "cv cloth " + tcls(b.topic) + (opt.small ? " cv-sm" : ""));
    c.setAttribute("aria-hidden", "true");
    var top = el("span", "cv-top"), tk = el("span", "cv-topic", TOP[b.topic].short); if (opt.step) tk.insertBefore(el("span", "cv-step", String(opt.step)), tk.firstChild); top.appendChild(tk); top.appendChild(el("span", "cv-title", b.title)); if (b.vol) top.appendChild(el("span", "cv-vol", "Vol. " + b.vol)); c.appendChild(top);
    var art = el("span", "cv-art"); var im = el("img"); im.src = b.thumb + "?v=20261211c"; im.alt = ""; im.width = b.tw; im.height = b.th; im.loading = opt.eager ? "eager" : "lazy"; if (opt.eager) im.setAttribute("fetchpriority", "high"); im.decoding = "async"; art.appendChild(im);
    art.appendChild(el("span", "cv-min", mins(b)));
    if (b.story && b.story.href && !opt.small) art.appendChild(el("span", "cv-story", "\u25b6 Story"));
    c.appendChild(art);
    if (!opt.small) c.appendChild(el("span", "cv-tag", tagline(b)));
    if (isDone(b)) c.appendChild(el("span", "cv-state is-read", "\u2713 Read"));
    else if (isFresh(b)) c.appendChild(el("span", "cv-state is-new", "New"));
    c.appendChild(bar(b, "cv-prog"));
    return c;
  }
  function cover(b, opt) {
    var a = el("a", "bk " + tcls(b.topic)); decorate(a, b);
    a.appendChild(coverArt(b, opt));
    a.appendChild(a.querySelector(".sr-desc"));
    return a;
  }
  /* pencil ticks: one slanted tick per page, filled for pages already reached */
  function readOf(b) { var total = np(b) + 1; return Math.min(total, Math.round(progress(b) * total)); }
  function readText(b) { if (isDone(b)) return "Finished"; var n = readOf(b), t = np(b), d = Math.min(t, Math.max(0, n - 1)); return d ? "Read to page " + d + " of " + t : n ? "Read the summary" : "Not started"; }
  function ticks(b, cls) {
    var total = np(b) + 1, reached = readOf(b), w = el("span", cls);
    w.setAttribute("aria-hidden", "true");
    if (total > 8) { w.classList.add("bar"); var f = el("b", "pb-fill"); f.style.width = Math.round(reached / total * 100) + "%"; w.appendChild(f); }
    else for (var i = 0; i < total; i++) w.appendChild(el("i", i < reached ? "on" : ""));
    if (!reached || isDone(b)) w.hidden = true;
    return w;
  }
  function spine(b) {
    var a = el("a", "sp " + tcls(b.topic)); decorate(a, b);
    a.style.setProperty("--h", (200 + Math.min(np(b), 6) * 14) + "px");
    a.style.setProperty("--hv", (0.95 + rnd(b.id, "h") * 0.10).toFixed(3));
    var L = b.title.length; a.style.setProperty("--swb", ((L > 22 ? 1.16 : L > 13 ? 1.04 : .94) * (0.97 + rnd(b.id, "w") * 0.06)).toFixed(3));
    var body = el("span", "sp-body cloth");
    body.appendChild(el("span", "sp-topic", TOP[b.topic].short));
    body.appendChild(el("span", "sp-title", b.title));
    if (b.story && b.story.href) body.appendChild(el("span", "sp-story", "\u25b6"));
    body.appendChild(el("span", "sp-vol", b.vol ? ("Vol. " + b.vol) : mins(b)));
    body.appendChild(ticks(b, "sp-prog"));
    if (savedFor(b).length) { var mk = el("span", "sp-mark"); mk.setAttribute("aria-hidden", "true"); body.appendChild(mk); }
    if (isDone(b)) body.appendChild(el("span", "sp-ck", "\u2713"));
    if (isFresh(b)) body.appendChild(stamp("New", "sp-stamp"));
    a.appendChild(body); a.appendChild(a.querySelector(".sr-desc"));
    return a;
  }
  /* one paper tooltip for the whole shelf, positioned in JS: the shelf rows clip overflow, so a per-spine tip would be cut off */
  var tipEl = null, tipFor = null;
  function showTip(a) {
    var b = find((a.getAttribute("href").match(/^#book\/([a-z0-9-]+)/) || [])[1]); if (!b) return;
    if (!tipEl) { tipEl = el("div", "sp-tip"); tipEl.id = "sp-tip"; tipEl.setAttribute("aria-hidden", "true"); document.body.appendChild(tipEl); }
    tipEl.innerHTML = "";
    tipEl.appendChild(el("i", "tp-shadow"));
    var card = el("div", "tp-card");
    card.appendChild(el("b", null, b.title));
    card.appendChild(el("span", "tp-meta", TOP[b.topic].name + " · " + np(b) + " pages · " + mins(b)));
    card.appendChild(el("span", "tp-tag", tagline(b)));
    card.appendChild(el("span", "tp-read", readText(b)));
    if (b.story && b.story.href) card.appendChild(el("span", "tp-story", "\u25b6 Includes interactive story mode" + (b.story.sub ? " (" + b.story.sub + ")" : "")));
    var bm = savedFor(b); if (bm.length) card.appendChild(el("span", "bk-bm", "Saved · " + bm.map(function (p) { return p <= 1 ? "summary" : "p." + (p - 1); }).join(", ")));
    tipEl.appendChild(card); tipEl.appendChild(el("i", "tp-notch"));
    tipEl.className = "sp-tip " + tcls(b.topic);
    tipFor = a; var body = a.querySelector(".sp-body") || a, r = a.getBoundingClientRect(), br = body.getBoundingClientRect();
    tipEl.style.visibility = "hidden"; tipEl.classList.add("on");
    var w = tipEl.offsetWidth, h = tipEl.offsetHeight, x = r.left + r.width / 2 - w / 2, top = Math.min(r.top, br.top) - h - 12, flip = false;
    x = Math.max(8, Math.min(x, innerWidth - w - 8));
    var bar = $("lib-bar"), minTop = Math.max(8, bar ? bar.getBoundingClientRect().bottom + 10 : 8);
    var sec = a.closest && a.closest("section"), hd = sec && sec.querySelector(".rw-head");
    if (hd) minTop = Math.max(minTop, hd.getBoundingClientRect().bottom + 6);
    if (top < minTop) {
      var below = Math.max(r.bottom, br.bottom) + 10;
      if (below + h <= innerHeight - 8 || below + h - innerHeight < minTop - top) { top = Math.min(below, Math.max(8, innerHeight - h - 8)); flip = true; }
      else top = Math.max(8, top);
    }
    tipEl.style.left = Math.round(x) + "px"; tipEl.style.top = Math.round(top) + "px";
    tipEl.style.setProperty("--ax", Math.round(r.left + r.width / 2 - x) + "px");
    tipEl.classList.toggle("flip", flip); tipEl.style.visibility = "";
  }
  function hideTip(a) { if (tipEl && (!a || tipFor === a)) { tipEl.classList.remove("on"); tipFor = null; } }
  function wireTips() {
    var host = $("shelves"), canHover = window.matchMedia && matchMedia("(hover:hover) and (pointer:fine)");
    host.addEventListener("pointerover", function (e) {
      if (e.pointerType !== "mouse" || !canHover.matches) return;
      var a = e.target.closest && e.target.closest("a.sp"); if (a && a !== tipFor) showTip(a);
    });
    host.addEventListener("pointerout", function (e) {
      var a = e.target.closest && e.target.closest("a.sp"); if (!a) return;
      if (e.relatedTarget && a.contains(e.relatedTarget)) return; hideTip(a);
    });
    host.addEventListener("focusin", function (e) { var a = e.target.closest && e.target.closest("a.sp"); if (a && a.matches(":focus-visible")) showTip(a); });
    host.addEventListener("focusout", function (e) { var a = e.target.closest && e.target.closest("a.sp"); if (a) hideTip(a); });
    var tipRaf = 0; // keep the tip glued to its book while the page scrolls (a keyboard focus scrolls the book into view); hide it if the book leaves the screen
    window.addEventListener("scroll", function () {
      if (!tipFor || tipRaf) return;
      tipRaf = requestAnimationFrame(function () { tipRaf = 0; if (!tipFor) return; var r = tipFor.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) hideTip(); else showTip(tipFor); });
    }, { passive: true });
  }
  var ICO = {
    All: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    AI: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9.5 9.5h5v5h-5zM9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/>',
    Fintech: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 14.5h4"/>',
    Macro: '<path d="M3 20h18"/><path d="M4 16l5-5 4 3 7-8"/><path d="M15 6h5v5"/>',
    "Frontier Tech": '<path d="M14.5 4.5c3-1 5-1 5-1s0 2-1 5l-6.5 6.5-4-4z"/><path d="M8 11l-3 .5-2 2.5 4 .5M13 16l-.5 3-2.5 2-.5-4M15.5 8.5h.01"/><path d="M5 19c.5-1.5 1.5-2.5 3-3" stroke-dasharray="1.5 2"/>',
    "Money Talk": '<rect x="6" y="3" width="12" height="18" rx="1"/><path d="M6 6h12M9 10h6M9 13h6M9 16h4"/>'
  };
  function ico(k, cls) { return '<svg class="' + (cls || "ci") + '" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICO[k] || ICO.All) + '</svg>'; }
  /* page dots: each has a 44x44 hit area (::after) that overlaps its neighbours on long books, so a tap goes to the dot nearest the finger */
  function nearestDot(e, i) {
    if (!e || !e.detail || e.clientX == null) return i; // keyboard activation: the focused dot
    var best = i, bd = Infinity;
    [].forEach.call(document.querySelectorAll("#rd-dots .dot"), function (d) { var r = d.getBoundingClientRect(), dx = Math.abs(r.left + r.width / 2 - e.clientX); if (dx < bd) { bd = dx; best = +d.dataset.i; } });
    return best;
  }
  /* ---------- the library: sticky search + chips, home rows, one page per shelf ---------- */
  function go2(hash) { // move between library views (home, a shelf) as real history entries
    if (location.hash === hash || (!hash && !location.hash)) { route(); return; }
    history.pushState(null, "", hash || location.pathname + location.search); route();
  }
  function renderTabs() {
    var t = $("lib-tabs"); t.innerHTML = "";
    var g = el("div", "topictabs"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "Shelves");
    [{ name: "All", short: "All", slug: "" }].concat(TOPICS).forEach(function (k) {
      var n = k.slug ? booksOf(k.name).length : lib.books.length; if (!n) return;
      var btn = el("button", "chip" + (k.slug ? " c-" + k.slug : ""));
      btn.innerHTML = ico(k.name) + '<span class="ck">' + k.short + '</span>';
      btn.type = "button"; btn.setAttribute("aria-pressed", String(libSlug === k.slug)); btn.dataset.topic = k.name;
      btn.setAttribute("aria-label", k.slug ? k.name + " shelf, " + n + " books" : "All shelves, " + n + " books");
      btn.onclick = function () { if (query) clearQuery(); closeSearch(); go2(k.slug ? "#shelf/" + k.slug : ""); };
      g.appendChild(btn);
    });
    t.appendChild(g);
  }
  function heroMeta() {
    var B = lib.books;
    var mm = B.map(function (b) { return b.minutes || 5; }).sort(function (a, c) { return a - c; });
    var lo = mm[0] || 4, hi = mm[mm.length - 1] || 11;
    var st = $("lib-stats");
    if (st) st.textContent = B.length + " illustrated books on technology and money. Read in " + lo + "\u2013" + hi + " minutes.";
    $("ask-input").placeholder = "Search " + B.length + " books\u2026";
  }
  var introDone = false;
  function renderLib() {
    var host = $("shelves"); host.innerHTML = "";
    renderTabs();
    var t = libSlug && TOPICS.filter(function (x) { return x.slug === libSlug; })[0];
    $("lib-hero").hidden = !!t;
    document.title = t ? t.name + " \u2014 Pulse \u2014 ProductSnap Studio" : "Pulse \u2014 ProductSnap Studio";
    host.classList.remove("intro");
    if (!introDone && !reduce()) { introDone = true; host.classList.add("intro"); setTimeout(function () { host.classList.remove("intro"); }, 1500); }
    if (t) renderTopic(host, t); else renderHome(host);
    wireRows(host); fitPropsSoon();
    if (window.ResizeObserver && !host._propRO) { host._propRO = new ResizeObserver(fitPropsSoon); host._propRO.observe(host); }
    if (query || document.body.classList.contains("searching")) renderResults();
  }
  var featTab = "start", yearHandled = false;
  function renderHome(host) {
    var c = continueCard(); if (c) host.appendChild(c);
    var f = featuredRow(); if (f) {
      host.appendChild(f);
      if (location.hash === "#year" && !yearHandled) {
        yearHandled = true;
        history.replaceState(null, "", location.pathname + location.search);
        requestAnimationFrame(function () { f.scrollIntoView({ block: "start", behavior: reduce() ? "auto" : "smooth" }); });
      }
    }
    host.appendChild(el("h2", "lib-h", "The shelves"));
    TOPICS.forEach(function (t) { var bs = booksOf(t.name); if (bs.length) host.appendChild(shelfRow(t, bs)); });
  }
  function curiosityRow() {
    var Q = (lib.questions || []).slice(0, 3); if (!Q.length) return null;
    var w = el("div", "curiosity"); w.setAttribute("role", "group"); w.setAttribute("aria-label", "Popular questions");
    w.appendChild(el("span", "cur-k", "Curious?"));
    var sc = el("div", "cur-list");
    Q.forEach(function (q) {
      var b = el("button", "cur-q", q); b.type = "button";
      b.onclick = function (e) { e.stopPropagation(); $("ask-input").value = q; syncClear(); ask(q); };
      sc.appendChild(b);
    });
    w.appendChild(sc);
    return w;
  }
  function featuredRow() {
    var P = (lib.path || []).map(find).filter(Boolean);
    var latest = lib.books.slice().sort(function (a, c) { return (c.added_at || c.added || "").localeCompare(a.added_at || a.added || ""); }).slice(0, 5);
    var S = window.PSNAP_SEASON, best = S && S.active && S.best ? S.best.map(find).filter(Boolean) : [];
    var tabs = [];
    if (P.length >= 2) tabs.push({ id: "start", label: "Start here", sub: "One easy book from each shelf, in this order.", items: function () { return P.map(function (b, i) { return cover(b, { step: i + 1, eager: i < 3 }); }); }, cls: "covers path" });
    if (latest.length >= 3) tabs.push({ id: "latest", label: "Latest", sub: "Newest picture books off the pencil.", items: function () { return latest.map(function (b, i) { return cover(b, { eager: i < 3 }); }); }, cls: "covers" });
    if (best.length >= 3) tabs.push({ id: "best", label: "Best of 2026", sub: (S && S.bestSub) || "Our picks from this year\u2019s shelves, two per topic.", items: function () { return best.map(function (b, i) { return cover(b, { eager: i < 3 }); }); }, cls: "covers" });
    if (!tabs.length) return null;
    if (location.hash === "#year" && tabs.some(function (x) { return x.id === "best"; })) featTab = "best";
    if (!tabs.some(function (x) { return x.id === featTab; })) featTab = tabs[0].id;
    var s = el("section", "feat-sec"); s.id = "featured"; s.setAttribute("aria-label", "Featured books");
    var head = el("div", "feat-head");
    var bar = el("div", "feat-tabs"); bar.setAttribute("role", "tablist"); bar.setAttribute("aria-label", "Featured collections");
    var sub = el("p", "rw-sub feat-sub");
    var panel = el("div", "feat-panel"); panel.id = "feat-panel"; panel.setAttribute("role", "tabpanel");
    function paintTab(id, focusTab) {
      featTab = id;
      var curT = tabs.filter(function (x) { return x.id === id; })[0] || tabs[0];
      [].forEach.call(bar.querySelectorAll("[role=tab]"), function (bt) {
        var on = bt.dataset.tab === curT.id;
        bt.setAttribute("aria-selected", String(on));
        bt.tabIndex = on ? 0 : -1;
        if (on && focusTab) bt.focus();
      });
      sub.textContent = curT.sub;
      panel.setAttribute("aria-labelledby", "feat-tab-" + curT.id);
      panel.innerHTML = "";
      panel.appendChild(swipeRow(curT.label, curT.items(), curT.cls));
      wireRows(panel);
    }
    tabs.forEach(function (tb, ti) {
      var bt = el("button", "feat-tab", tb.label); bt.type = "button"; bt.id = "feat-tab-" + tb.id;
      bt.setAttribute("role", "tab"); bt.setAttribute("aria-controls", "feat-panel"); bt.dataset.tab = tb.id;
      bt.onclick = function () { paintTab(tb.id, false); };
      bt.addEventListener("keydown", function (e) {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "Home" && e.key !== "End") return;
        e.preventDefault();
        var next = e.key === "Home" ? tabs[0] : e.key === "End" ? tabs[tabs.length - 1] : tabs[(ti + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
        paintTab(next.id, true);
      });
      bar.appendChild(bt);
    });
    head.appendChild(bar); head.appendChild(sub);
    s.appendChild(head); s.appendChild(panel);
    paintTab(featTab, false);
    return s;
  }
  function rowHead(h, sub, extra) {
    var hd = el("header", "rw-head"), tx = el("div"); tx.appendChild(h); if (sub) tx.appendChild(el("p", "rw-sub", sub)); hd.appendChild(tx);
    if (extra) hd.appendChild(extra); return hd;
  }
  /* a sideways row: the next item always peeks in, snaps on swipe, and has arrow buttons (mouse) + arrow keys (keyboard) */
  function swipeRow(label, items, cls) {
    var r = el("div", "row " + (cls || "")); r.setAttribute("role", "group"); r.setAttribute("aria-label", label);
    var pv = el("button", "row-btn row-prev"), nx = el("button", "row-btn row-next");
    pv.type = nx.type = "button"; pv.setAttribute("aria-label", "Scroll " + label + " back"); nx.setAttribute("aria-label", "Scroll " + label + " forward");
    pv.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
    nx.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
    pv.tabIndex = nx.tabIndex = -1; // keyboard users move with the arrow keys inside the row; the buttons are for mice
    var sc = el("div", "row-scroll"); items.forEach(function (x) { sc.appendChild(x); });
    r.appendChild(pv); r.appendChild(sc); r.appendChild(nx);
    return r;
  }
  function wireRows(host) {
    [].forEach.call(host.querySelectorAll(".row"), function (r) {
      if (r._wired) return;
      r._wired = 1;
      var sc = r.querySelector(".row-scroll"), pv = r.querySelector(".row-prev"), nx = r.querySelector(".row-next");
      var upd = function () { var max = sc.scrollWidth - sc.clientWidth; r.classList.toggle("can-l", sc.scrollLeft > 4); r.classList.toggle("can-r", sc.scrollLeft < max - 4); };
      sc.addEventListener("scroll", function () { requestAnimationFrame(upd); }, { passive: true }); upd(); setTimeout(upd, 300);
      if (window.ResizeObserver) { var ro = new ResizeObserver(function () { requestAnimationFrame(upd); }); ro.observe(sc); if (sc.firstElementChild) ro.observe(sc.firstElementChild); }
      if (document.readyState !== "complete") addEventListener("load", upd, { once: true });
      var by = function (d) { sc.scrollBy({ left: d * Math.max(160, sc.clientWidth * .8), behavior: reduce() ? "auto" : "smooth" }); };
      pv.onclick = function () { by(-1); }; nx.onclick = function () { by(1); };
      sc.addEventListener("keydown", function (e) {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "Home" && e.key !== "End") return;
        var L = [].slice.call(sc.querySelectorAll("a")), i = L.indexOf(document.activeElement); if (i < 0) return;
        var j = e.key === "ArrowRight" ? Math.min(L.length - 1, i + 1) : e.key === "ArrowLeft" ? Math.max(0, i - 1) : e.key === "Home" ? 0 : L.length - 1;
        e.preventDefault(); e.stopPropagation(); L[j].focus({ preventScroll: true }); L[j].scrollIntoView({ inline: "nearest", block: "nearest", behavior: reduce() ? "auto" : "smooth" });
      });
    });
  }
  var ROW_MAX = 10;
  function shelfRow(t, bs) {
    var s = el("section", "shelf " + tcls(t.name)); s.setAttribute("aria-labelledby", "sh-" + t.slug);
    var h = el("h2", "sh-name"); h.id = "sh-" + t.slug; h.innerHTML = '<span class="sh-ico">' + ico(t.name) + "</span>"; h.appendChild(document.createTextNode(t.name));
    var read = bs.filter(isDone).length;
    var isSmallSeries = bs.length <= 4;
    var isVolSeries = isSmallSeries && bs.every(function (b) { return !!b.vol; });
    var all = el("a", "sh-all"); all.href = "#shelf/" + t.slug; all.innerHTML = "See all " + bs.length + '<span class="sr-only"> ' + t.name + " books</span> \u2192";
    all.onclick = function (e) { e.preventDefault(); go2("#shelf/" + t.slug); };
    var desc = (isVolSeries ? bs.length + "-part series · " : "") + (t.sub || t.desc) + (read ? " · ✓ " + read + " of " + bs.length + " read" : "");
    s.appendChild(rowHead(h, desc, all));
    // Large shelves (10+ books): compact sub-topic jump pills right under the shelf header
    if (bs.length >= 10 && t.subs && t.subs.length) {
      var subs = t.subs.filter(function (sb) { return bs.filter(function (b) { return b.sub === sb; }).length >= 2; });
      if (subs.length >= 2) {
        var jw = el("div", "sh-jumps"); jw.setAttribute("role", "group"); jw.setAttribute("aria-label", t.name + " quick jumps");
        subs.forEach(function (sb) {
          var cnt = bs.filter(function (b) { return b.sub === sb; }).length;
          var jb = el("button", "sh-jump", sb); jb.type = "button"; jb.appendChild(el("span", "cn", " " + cnt));
          jb.onclick = function () { pendingSub = sb; go2("#shelf/" + t.slug); };
          jw.appendChild(jb);
        });
        s.appendChild(jw);
      }
    }
    if (isSmallSeries) {
      // Adaptive shelf: <= 4 books display face-out as curated covers instead of lonely spines on an empty plank
      s.classList.add("is-covers");
      s.appendChild(swipeRow(t.name + " shelf", bs.map(function (b) { return cover(b); }), "covers shelf-covers"));
      return s;
    }
    var items = bs.slice(0, ROW_MAX).map(spine);
    if (bs.length > ROW_MAX) { var more = el("a", "row-more"); more.href = "#shelf/" + t.slug; more.innerHTML = "<b>+" + (bs.length - ROW_MAX) + " more</b><span>See all \u2192</span>"; more.onclick = all.onclick; items.push(more); }
    s.appendChild(swipeRow(t.name + " shelf", items, "spines"));
    s.appendChild(el("div", "plank"));
    return s;
  }
  /* ---------- shelf props: restraint — at most 1 bookend + 1 signature topic sketch in spare space after a spine shelf's last book ---------- */
  var PROP = {
    end: '<svg viewBox="0 0 26 120"><path class="dc-end" d="M4 118V60c0-7 5-12 12-12h6v70z"/><path d="M8 70h10" stroke-opacity=".4"/></svg>',
    rocket: '<svg viewBox="0 0 48 110"><path class="dc-fin" d="M15 44l-9 15 9-3zM33 44l9 15-9-3z"/><path class="dc-rk" d="M24 5c9 10 12 25 9 52H15C12 30 15 15 24 5z"/><circle cx="24" cy="31" r="5"/><path d="M19 57l-1 6h12l-1-6M24 63v34M12 107h24l-3-10H15z"/><path d="M21 67c1 3-1 5 0 8M27 67c-1 3 1 5 0 8" stroke-opacity=".45"/></svg>',
    piggy: '<svg viewBox="0 0 80 60"><path class="dc-pig" d="M12 32c0-13 13-22 29-22 13 0 23 6 27 14h5v12h-4c-2 4-5 7-9 9l-2 11h-8l-1-7H32l-1 7h-8l-3-11c-5-3-8-7-8-13z"/><path d="M50 13l5-8 4 10M34 15h12M12 30c-6 1-9-4-5-7"/><circle cx="60" cy="25" r="1.4" fill="currentColor"/><path d="M71 28v4" stroke-opacity=".6"/></svg>',
    coins: '<svg viewBox="0 0 74 60"><path class="dc-coin" d="M4 58V33h24v25zM32 58V17h24v41z"/><ellipse class="dc-coin" cx="16" cy="33" rx="12" ry="3.5"/><ellipse class="dc-coin" cx="44" cy="17" rx="12" ry="3.5"/><path d="M4 41h24M4 49h24M32 25h24M32 33h24M32 41h24M32 49h24" stroke-opacity=".5"/><ellipse class="dc-coin" cx="65" cy="55" rx="8" ry="3"/></svg>',
    robot: '<svg viewBox="0 0 60 84"><path d="M30 16V8"/><circle cx="30" cy="6" r="2.5"/><rect class="dc-bot" x="14" y="16" width="32" height="24" rx="6"/><circle cx="23" cy="28" r="2.4"/><circle cx="37" cy="28" r="2.4"/><path d="M25 35h10"/><rect class="dc-bot" x="18" y="44" width="24" height="26" rx="4"/><path d="M18 50l-8 10M42 50l8 10M24 70v12M36 70v12M20 82h8M32 82h8"/></svg>',
    receipt: '<svg viewBox="0 0 54 88"><path class="dc-rcpt" d="M8 6h38v76l-5-4-5 4-5-4-5 4-5-4-5 4-5-4-3 4z"/><path d="M15 20h24M15 30h18M15 40h24M15 50h14M15 62h24" stroke-opacity=".6"/><path d="M33 66l3 3 6-7" stroke-width="2"/></svg>'
  };
  var TOPIC_PROP = { "frontier-tech": "rocket", fintech: "piggy", macro: "coins", ai: "robot", "money-talk": "receipt" };

  function prop(k) { var d = el("span", "pr-" + k); d.innerHTML = PROP[k].replace("<svg ", '<svg fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" focusable="false" '); return d; }
  function fitProps() {
    var S = [].slice.call(document.querySelectorAll("#shelves > section.shelf:not(.is-covers)")); if (!S.length) return;
    var phone = matchMedia("(max-width:640px)").matches, vw = document.documentElement.clientWidth;
    var info = S.map(function (s, idx) {
      var r = s.querySelector(".row"), sc = r && r.querySelector(".row-scroll"); if (!sc) return null;
      [].forEach.call(r.querySelectorAll(".props"), function (n) { n.remove(); });
      [].forEach.call(sc.querySelectorAll(".is-lean-left,.is-lean-right"), function (n) { n.classList.remove("is-lean-left", "is-lean-right"); });
      var last = sc.lastElementChild; if (!last || !sc.clientWidth) return null;
      var sr = sc.getBoundingClientRect(), right = sr.right - (parseFloat(getComputedStyle(sc).paddingRight) || 0);
      if (phone) right = Math.min(right, vw - 56); /* keep clear of the back-to-top pill */
      var spare = sc.scrollWidth > sc.clientWidth + 1 ? 0 : Math.floor(right - last.getBoundingClientRect().right);
      return { s: s, r: r, sc: sc, last: last, idx: idx, right: right, spare: spare, slug: (s.className.match(/\bt-([\w-]+)/) || [])[1] };
    }).filter(Boolean);
    /* Restraint: at most 1 bookend + 1 signature topic sketch per spine shelf — clean and calm, never cluttered */
    info.forEach(function (x) {
      if (x.spare < 60) return;
      if (x.spare >= 100 && x.last.classList.contains("sp")) x.last.classList.add(x.idx % 2 ? "is-lean-left" : "is-lean-right");
      var lr = x.last.getBoundingClientRect(), rr = x.r.getBoundingClientRect(), lean = x.last.classList.contains("is-lean-right");
      var gap = lean ? (phone ? 8 : 10) : 4;
      var box = el("div", "props"); box.setAttribute("aria-hidden", "true");
      box.style.left = (lr.right - rr.left + gap) + "px"; box.style.width = Math.max(0, x.right - lr.right - gap) + "px";
      box.style.top = (x.sc.getBoundingClientRect().top - rr.top) + "px";
      box.appendChild(prop("end"));
      if (x.spare >= 130 && TOPIC_PROP[x.slug] && (x.slug !== "ai" || !phone)) box.appendChild(prop(TOPIC_PROP[x.slug]));
      x.r.appendChild(box);
      while (box.lastChild && box.scrollWidth > box.clientWidth + 1) box.removeChild(box.lastChild);
      if (!box.firstChild) { box.remove(); x.last.classList.remove("is-lean-left", "is-lean-right"); }
    });
  }
  var propT = 0; function fitPropsSoon() { cancelAnimationFrame(propT); propT = requestAnimationFrame(fitProps); }
  addEventListener("resize", fitPropsSoon); addEventListener("load", fitPropsSoon);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitPropsSoon);
  function continueCard() {
    var L = ls(LS.last); if (!L || !find(L.id) || ls(LS.lastX) === L.id + "/" + L.p) return null;
    var b = find(L.id); if (isDone(b) || L.p > np(b) + 1) return null;
    var w = el("div", "cont " + tcls(b.topic)); w.setAttribute("role", "group"); w.setAttribute("aria-label", "Continue reading");
    var a = el("a", "cont-a"); a.href = "#book/" + b.id + "/" + L.p;
    a.onclick = function (e) { e.preventDefault(); loadFull().then(function () { history.pushState({ pulseShelf: true }, "", a.getAttribute("href")); route(); }, function () {}); };
    a.appendChild(el("span", "cont-k", "Pick up where you left off"));
    a.appendChild(el("span", "cont-t", b.title));
    a.appendChild(el("span", "cont-p", (L.p === 1 ? "Summary" : "page " + (L.p - 1) + " of " + np(b))));
    var br = el("span", "cont-bar"); br.setAttribute("aria-hidden", "true"); var f = el("i"); f.style.width = Math.round(L.p / (np(b) + 1) * 100) + "%"; br.appendChild(f); a.appendChild(br);
    a.appendChild(el("span", "cont-go", "Resume \u2192"));
    var x = el("button", "rd-btn rd-ico cont-x"); x.type = "button"; x.setAttribute("aria-label", "Dismiss continue reading");
    x.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    x.onclick = function () { ls(LS.lastX, L.id + "/" + L.p); w.remove(); var f2 = document.querySelector("#shelves a"); if (f2) f2.focus(); };
    w.appendChild(a); w.appendChild(x); return w;
  }
  /* one shelf: header, sub-topic chips (shelves of 6+ books, sub-topics of 2+), order, and a hide-read switch */
  function renderTopic(host, t) {
    var all = booksOf(t.name), read = all.filter(isDone).length, total = all.reduce(function (s, b) { return s + (b.minutes || 5); }, 0);
    var hero = el("section", "tp-hero " + tcls(t.name));
    var back = el("a", "tp-back", "\u2190 All shelves"); back.href = location.pathname + location.search; back.onclick = function (e) { e.preventDefault(); go2(""); };
    hero.appendChild(back);
    var h = el("h1", "tp-name"); h.innerHTML = '<span class="tp-ico">' + ico(t.name) + "</span>"; h.appendChild(document.createTextNode(t.name)); h.appendChild(el("span", "tp-cnt", all.length + " books · " + total + " min")); hero.appendChild(h);
    hero.appendChild(el("p", "tp-desc", t.sub ? t.sub + (read ? " · ✓ " + read + " read" : "") : t.desc));
    if (read) {
      var pb = el("div", "tp-prog"); pb.setAttribute("role", "progressbar"); pb.setAttribute("aria-label", t.name + " shelf read"); pb.setAttribute("aria-valuemin", "0"); pb.setAttribute("aria-valuemax", String(all.length)); pb.setAttribute("aria-valuenow", String(read));
      var pf = el("i"); pf.style.width = Math.round(read / all.length * 100) + "%"; pb.appendChild(pf); hero.appendChild(pb);
    }
    host.appendChild(hero);
    var ctl = el("div", "tp-ctl");
    var subs = all.length >= 6 ? (t.subs || []).filter(function (s) { return all.filter(function (b) { return b.sub === s; }).length >= 2; }) : [];
    if (subs.indexOf(tSub) < 0) tSub = "All";
    if (subs.length >= 2) {
      var sc = el("div", "subchips"); sc.setAttribute("role", "group"); sc.setAttribute("aria-label", t.name + " sub-topics");
      ["All"].concat(subs).forEach(function (s) {
        var n = s === "All" ? all.length : all.filter(function (b) { return b.sub === s; }).length;
        var c = el("button", "chip sub", s); c.appendChild(el("span", "cn", " " + n)); c.type = "button"; c.setAttribute("aria-pressed", String(tSub === s));
        c.onclick = function () { tSub = s; renderLib(); var f = document.querySelector('.subchips [aria-pressed="true"]'); if (f) f.focus(); };
        sc.appendChild(c);
      });
      ctl.appendChild(sc);
    }
    var row = el("div", "tp-row2");
    var seg = el("div", "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Order");
    [["suggested", "Suggested"], ["newest", "Newest"], ["shortest", "Shortest"]].forEach(function (o) {
      var b = el("button", "seg-b", o[1]); b.type = "button"; b.setAttribute("aria-pressed", String(tSort === o[0]));
      b.onclick = function () { tSort = o[0]; renderLib(); var f = document.querySelector('.seg [aria-pressed="true"]'); if (f) f.focus(); };
      seg.appendChild(b);
    });
    row.appendChild(seg);
    var hide = !!ls(LS.hideRead);
    if (read > 0 || hide) {
      var sw = el("button", "switch"); sw.type = "button"; sw.setAttribute("role", "switch"); sw.setAttribute("aria-checked", String(hide));
      sw.innerHTML = '<span class="sw-t">Hide read</span><span class="sw-k" aria-hidden="true"><i></i></span>';
      sw.onclick = function () { ls(LS.hideRead, !hide); renderLib(); var f = document.querySelector(".tp-ctl .switch"); if (f) f.focus(); };
      row.appendChild(sw);
    }
    ctl.appendChild(row); host.appendChild(ctl);
    var list = all.filter(function (b) { return tSub === "All" || b.sub === tSub; });
    var hidden = hide ? list.filter(isDone).length : 0; if (hide) list = list.filter(function (b) { return !isDone(b); });
    var order = lib.books;
    if (tSort === "newest") list.sort(function (a, c) { return (c.added_at || c.added || "").localeCompare(a.added_at || a.added || "") || order.indexOf(a) - order.indexOf(c); });
    else if (tSort === "shortest") list.sort(function (a, c) { return (a.minutes || 5) - (c.minutes || 5) || order.indexOf(a) - order.indexOf(c); });
    else list.sort(function (a, c) { return (lib.path.indexOf(c.id) >= 0) - (lib.path.indexOf(a.id) >= 0) || order.indexOf(a) - order.indexOf(c); }); // the Start-here book first, then the shelf's own order
    var grid = el("div", "tp-grid"); grid.setAttribute("aria-label", t.name + " books");
    list.forEach(function (b, i) { grid.appendChild(cover(b, { eager: i < 4 })); });
    host.appendChild(grid);
    if (!list.length) {
      var em = el("div", "lib-empty"); em.appendChild(el("p", "em-h", "You\u2019ve read every book here"));
      em.appendChild(el("p", "em-p", hidden + " finished " + (hidden === 1 ? "book is" : "books are") + " hidden. New ones land every week."));
      var sb = el("button", "g-go em-btn", "Show read books"); sb.type = "button"; sb.onclick = function () { ls(LS.hideRead, false); renderLib(); }; em.appendChild(sb);
      host.appendChild(em);
    } else if (hidden) host.appendChild(el("p", "tp-note", hidden + " read " + (hidden === 1 ? "book" : "books") + " hidden."));
  }

  /* ---------- search results: a sheet right under the sticky bar, sized to stay above the phone keyboard ---------- */
  var SHOW = 8, showAll = false;
  function chipBtn(txt, cls, fn) { var b = el("button", cls, txt); b.type = "button"; b.onclick = fn; return b; }
  function setQuery(v) { $("ask-input").value = v; query = v; showAll = false; syncClear(); renderResults(); }
  function suggestions(R, lead) {
    if (lead) R.appendChild(el("p", "s-k", lead));
    var kw = el("div", "kw"); (lib.popular || []).forEach(function (w) { kw.appendChild(chipBtn(w, "kw-b", function () { setQuery(w); })); }); R.appendChild(kw);
    if ((lib.questions || []).length) {
      R.appendChild(el("p", "s-k", "Questions people ask"));
      var qs = el("div", "kw q"); lib.questions.forEach(function (w) { qs.appendChild(chipBtn(w, "kw-b", function () { setQuery(w); })); }); R.appendChild(qs);
    }
  }
  function openBook(href) { return function (e) { e.preventDefault(); loadFull().then(function () { history.pushState({ pulseShelf: true }, "", href); route(); }, function () { toast("The book didn\u2019t load. Check your connection."); }); }; }
  function renderResults() {
    if (!document.body.classList.contains("searching")) return;
    var R = $("lib-results"), H = $("ask-hint"); R.innerHTML = ""; H.innerHTML = ""; R.hidden = false;
    if (!query.trim()) { suggestions(R, "Popular searches"); fitResults(); return; }
    var r = search(query), res = r.res, q = r.fixed || query.trim();
    if (r.fixed) { // "Did you mean": only ever a word the books actually use
      H.appendChild(document.createTextNode("Did you mean "));
      H.appendChild(chipBtn(r.fixed, "linkbtn", function () { setQuery(r.fixed); }));
      H.appendChild(document.createTextNode("? Showing results for \u201c" + r.fixed + "\u201d. "));
    }
    if (!res.length) {
      H.appendChild(document.createTextNode("No books match \u201c" + query.trim() + "\u201d."));
      var em = el("div", "nores"); em.appendChild(el("p", "em-h", "Nothing on the shelves for that yet"));
      em.appendChild(el("p", "em-p", "Search reads titles, summaries and the words on every page. A shorter or more everyday word often works."));
      R.appendChild(em); suggestions(R, "Try one of these"); fitResults(); return;
    }
    var n = res.length, shown = showAll ? res : res.slice(0, SHOW);
    if (r.related) H.appendChild(document.createTextNode("No book mentions \u201c" + q + "\u201d yet. Related books: "));
    H.appendChild(document.createTextNode(n > shown.length ? "Showing " + shown.length + " of " + n + " books. " : n + (n === 1 ? " book." : " books.")));
    if (n > shown.length) { H.appendChild(document.createTextNode(" ")); H.appendChild(chipBtn("Show all " + n, "linkbtn", function () { showAll = true; renderResults(); })); }
    var top = shown[0], listShown = shown;
    if (!r.related && top.p >= 0) { // the best single page, one tap away (deduped from the list below!)
      var tp = titlesOf(top.b)[top.p], bestBox = el("div", "best-wrap " + tcls(top.b.topic));
      var best = el("a", "best " + tcls(top.b.topic)), href = "#book/" + top.b.id + "/" + (top.p + 2);
      best.href = href; best.onclick = openBook(href);
      var bi = el("img", "best-thumb"); bi.src = top.b.thumb + "?v=20261211c"; bi.alt = ""; bi.width = 52; bi.height = Math.round(52 * top.b.th / top.b.tw); best.appendChild(bi);
      var bt = el("span", "best-text"); bt.appendChild(el("span", "best-k", TOP[top.b.topic].name + " · " + mins(top.b) + " · best match"));
      bt.appendChild(el("span", "best-t", top.b.title + " · page " + (top.p + 1) + ": " + tp));
      bt.appendChild(el("span", "best-why", why(top.b, top.p, q))); best.appendChild(bt); best.appendChild(el("span", "best-go", "Open p. " + (top.p + 1) + " →"));
      bestBox.appendChild(best);
      var startA = el("a", "best-start", "Or start at the beginning (Summary) →");
      startA.href = "#book/" + top.b.id + "/1"; startA.onclick = openBook(startA.href);
      bestBox.appendChild(startA);
      R.appendChild(bestBox);
      listShown = shown.slice(1);
    }
    if (listShown.length) {
      var ul = el("ul", "res-list"); ul.setAttribute("aria-label", "Books matching " + q);
      listShown.forEach(function (x) {
        var li = el("li"), a = el("a", "res " + tcls(x.b.topic)), href = "#book/" + x.b.id + "/" + (x.p >= 0 ? x.p + 2 : 1); a.href = href; a.onclick = openBook(href);
        var im = el("img", "res-thumb"); im.src = x.b.thumb + "?v=20261211c"; im.alt = ""; im.loading = "lazy"; im.width = 48; im.height = Math.round(48 * x.b.th / x.b.tw); a.appendChild(im);
        var tx = el("span", "res-tx"); tx.appendChild(el("span", "res-t", x.b.title));
        tx.appendChild(el("span", "res-m", TOP[x.b.topic].name + " · " + mins(x.b) + (isDone(x.b) ? " · ✓ read" : "")));
        tx.appendChild(el("span", "res-why", x.p >= 0 ? "Page " + (x.p + 1) + ": " + titlesOf(x.b)[x.p] + " — " + why(x.b, x.p, q) : why(x.b, x.p, q)));
        a.appendChild(tx); li.appendChild(a); ul.appendChild(li);
      });
      R.appendChild(ul);
    }
    if (!lib._full) { R.appendChild(el("p", "s-note", "Searching titles and summaries\u2026 the words on every page are still loading.")); loadFull().then(function () { if (query) renderResults(); }, function () {}); }
    fitResults();
  }
  /* keep the results above the on-screen keyboard: the sheet never runs under it, it scrolls inside instead */
  function fitResults() {
    var R = $("lib-results"), vv = window.visualViewport; if (!R || R.hidden) return;
    var kbd = vv && vv.height < innerHeight * .8;
    if (!kbd) { R.style.maxHeight = ""; R.classList.remove("in-kbd"); return; }
    var top = R.getBoundingClientRect().top; R.style.maxHeight = Math.max(160, vv.height + vv.offsetTop - top - 8) + "px"; R.classList.add("in-kbd");
  }
  function syncClear() { $("ask-clear").hidden = !$("ask-input").value; }
  var searchClosedAt = 0;
  function openSearch() {
    if (document.body.classList.contains("searching")) return;
    document.body.classList.add("searching"); renderResults();
    // phones: bring the bar to the top of the screen so the results have the room above the keyboard
    if (touch) requestAnimationFrame(function () { var y = $("bar-anchor").getBoundingClientRect().top + (window.pageYOffset || 0); if (Math.abs((window.pageYOffset || 0) - y) > 2) window.scrollTo({ top: y, behavior: "instant" }); fitResults(); });
  }
  function closeSearch() { searchClosedAt = Date.now(); document.body.classList.remove("searching"); $("lib-results").hidden = true; $("lib-results").innerHTML = ""; $("ask-hint").textContent = ""; }
  /* the search field only takes focus when the reader taps it (or presses "/" on a keyboard device); never as a side effect, so no phone keyboard pops up */
  /* touch: drop the on-screen keyboard. readonly-then-blur is the reliable way on Android, where blur() alone can leave the keyboard up */
  function dismissKbd(inp) {
    if (!touch || !inp) return;
    var was = inp.readOnly; inp.readOnly = true; inp.blur(); if (document.activeElement && document.activeElement !== document.body && document.activeElement.tagName === "INPUT") document.activeElement.blur();
    setTimeout(function () { inp.readOnly = was; }, 150);
  }
  function wireKbdDismiss() { // tapping anywhere else, or scrolling the results, also closes the keyboard
    var isText = function (e) { return e && e.tagName === "INPUT" && /^(text|search)$/.test(e.type); };
    document.addEventListener("pointerdown", function (e) { var a = document.activeElement; if (touch && isText(a) && e.target !== a && !(e.target.closest && e.target.closest("label"))) dismissKbd(a); }, true);
    document.addEventListener("touchmove", function () { var a = document.activeElement; if (touch && isText(a)) dismissKbd(a); }, { passive: true });
  }
  var searchDeb = 0;
  function blurSearch() { var a = document.activeElement; if (a && (a === $("ask-input") || (a.closest && a.closest("#lib-bar")))) a.blur(); }
  function clearQuery() { clearTimeout(searchDeb); searchDeb = 0; query = ""; showAll = false; $("ask-input").value = ""; $("ask-hint").textContent = ""; syncClear(); }
  function ask(q) { query = q.trim(); showAll = false; openSearch(); renderResults(); if (query) emitPulse("pulse search", { q: query.slice(0, 60) }); }
  function rotateHints() {
    // Keep search placeholder concise and unclipped ("Search 29 books…") across narrow 320-375px phones.
    var inp = $("ask-input");
    if (inp && lib && lib.books) inp.placeholder = "Search " + lib.books.length + " books\u2026";
  }
  function initPulseReel() {
    var link = $("pulse-reel"), txt = $("pulse-reel-t");
    if (!link || !txt) return;
    var items = [
      { t: "where your Uber fare goes.", id: "where-the-money-goes", shelf: "money-talk" },
      { t: "how Starlink reaches space.", id: "how-starlink-works", shelf: "frontier" },
      { t: "why your mortgage rate moves.", id: "mortgage-rates", shelf: "macro" },
      { t: "how AI compute eats power.", id: "ai-compute", shelf: "ai" },
      { t: "how a $1 stablecoin stays $1.", id: "stablecoins", shelf: "fintech" }
    ];
    link.addEventListener("click", function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      openBook(link.getAttribute("href"))(e);
    });
    if (reduce()) return;
    var i = 0, n = items[0].t.length, phase = "hold", paused = false;
    var sync = function (k) {
      link.setAttribute("href", "#book/" + items[k].id + "/1");
      link.setAttribute("data-shelf", items[k].shelf);
      link.setAttribute("aria-label", "Open book: " + items[k].t);
    };
    function tick() {
      if (paused || document.hidden || cur || document.body.classList.contains("reading") || document.body.classList.contains("searching") || $("lib-hero").hidden) {
        setTimeout(tick, 400); return;
      }
      var curTxt = items[i].t;
      if (phase === "hold") { phase = "wipe"; link.classList.add("is-moving"); setTimeout(tick, 18); }
      else if (phase === "wipe") {
        n--; txt.textContent = curTxt.slice(0, Math.max(0, n));
        if (n > 0) setTimeout(tick, 18);
        else { i = (i + 1) % items.length; sync(i); phase = "type"; setTimeout(tick, 240); }
      } else {
        n++; txt.textContent = curTxt.slice(0, n);
        if (n < curTxt.length) setTimeout(tick, 34);
        else { phase = "hold"; link.classList.remove("is-moving"); setTimeout(tick, 2550); }
      }
    }
    link.addEventListener("mouseenter", function () { paused = true; });
    link.addEventListener("mouseleave", function () { paused = false; });
    link.addEventListener("focus", function () { paused = true; });
    link.addEventListener("blur", function () { paused = false; });
    setTimeout(tick, 2200);
  }

  /* ---------- delight: page-turn sound (off by default) + haptics ---------- */
  var actx = null;
  function soundOn() { return ls(LS.sound) === true; }
  function rustle() {
    if (!soundOn()) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var n = actx.sampleRate * 0.22, buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < n; i++) { var t = i / n; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.2) * (0.6 + 0.4 * Math.sin(t * 40)); }
      if (actx.state === "suspended" && actx.resume) actx.resume();
      var src = actx.createBufferSource(); src.buffer = buf;
      var f = actx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 2200; f.Q.value = 0.6;
      var g = actx.createGain(); g.gain.setValueAtTime(0.0001, actx.currentTime); g.gain.linearRampToValueAtTime(0.12, actx.currentTime + 0.025); // soft attack: a rustle, never a click
      src.connect(f); f.connect(g); g.connect(actx.destination); src.start();
    } catch (e) {}
  }
  function haptic() { if (touch && navigator.vibrate) { try { navigator.vibrate(8); } catch (e) {} } }

  /* ---------- reader ---------- */
  function pages(b) { return [{ gist: true }].concat(b.pages); }
  /* retired books: old links and saved pages land on the book that replaced them (library.json "moved") */
  function moved(id) { return lib && lib.moved && lib.moved[id]; }
  function find(id) { return lib.books.filter(function (b) { return b.id === id; })[0]; }
  /* a source with no title shows a clean site name ("sec.gov"), never the raw URL */
  function srcHost(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return "Source"; } }
  /* shelves after this one in shelf order (Frontier Tech, AI, Fintech, Macro, Money Talk), wrapping round */
  function shelvesAfter(topic) { var N = TOPICS.map(function (t) { return t.name; }), i = N.indexOf(topic); return i < 0 ? N : N.slice(i + 1).concat(N.slice(0, i)); }
  /* "Up next": next unread on same shelf (in shelf order), else unread earlier on same shelf, else first unread on next shelf */
  function nextBookInfo(b) {
    var unread = function (x) { return x !== b && !isDone(x); };
    var same = booksOf(b.topic), i = same.indexOf(b);
    var after = same.slice(i + 1).filter(unread)[0];
    if (after) return { book: after, why: "Next on " + b.topic };
    var earlier = same.slice(0, i).filter(unread)[0];
    if (earlier) return { book: earlier, why: "Unread on " + b.topic };
    var doors = shelvesAfter(b.topic);
    for (var k = 0; k < doors.length; k++) {
      var n = booksOf(doors[k]).filter(unread)[0];
      if (n) return { book: n, why: "Next shelf · " + doors[k] };
    }
    return null;
  }
  function nextBook(b) { var info = nextBookInfo(b); return info ? info.book : null; }
  /* "Pairs with": 2-3 related books by shared topic + rare shared words (document-frequency weighted) */
  function rawWords(b) {
    if (b._rw) return b._rw; var o = {};
    index(b).raw.split(/[\s-]+/).forEach(function (w) { if (w.length > 3 && STOP.indexOf(w) < 0) o[w] = 1; });
    return (b._rw = o);
  }
  /* "next door" for Pairs with = the shelves either side in shelf order (wrapping) */
  function nextDoor(topic) { var N = TOPICS.map(function (t) { return t.name; }), i = N.indexOf(topic); return i < 0 ? [] : [N[(i + 1) % N.length], N[(i + N.length - 1) % N.length]]; }
  function related(b, skip) {
    if (!lib._df) { lib._df = {}; lib.books.forEach(function (x) { Object.keys(rawWords(x)).forEach(function (w) { lib._df[w] = (lib._df[w] || 0) + 1; }); }); }
    var mine = rawWords(b), N = lib.books.length;
    var all = lib.books.filter(function (x) { return x !== b && x !== skip; }).map(function (x) {
      var th = rawWords(x), sc = 0;
      Object.keys(mine).forEach(function (w) { if (!th[w]) return; var df = lib._df[w]; if (df < 2 || df > N * 0.34) return; sc += 1 / df; });
      return { b: x, s: sc / Math.sqrt(Object.keys(th).length || 1) * 10, same: x.topic === b.topic };
    });
    var by = function (a, c) { return c.s - a.s || lib.books.indexOf(a.b) - lib.books.indexOf(c.b); };
    var pick = (b.pairs || []).map(find).filter(function (x) { return x && x !== b && x !== skip; }).map(function (x) { return { b: x, s: 0, same: x.topic === b.topic, pick: true }; }); // hand-picked "See also" (taxonomy pairs) come first
    all = all.filter(function (r) { return !pick.some(function (p) { return p.b === r.b; }); });
    var same = all.filter(function (r) { return r.same; }).sort(by).slice(0, 3 - pick.length);
    var door = nextDoor(b.topic);
    var cross = all.filter(function (r) { return !r.same && door.indexOf(r.b.topic) >= 0; }).sort(by);
    return pick.concat(same, cross.slice(0, Math.max(0, 3 - pick.length - same.length)));
  }
  function pairsNode(b, skip) {
    /* preserve {pulseShelf:true} when jumping to another book from inside the reader so < Shelf returns in 1 step */
    function wireInReaderLink(a) {
      a.addEventListener("click", function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        history.replaceState(history.state, "", a.getAttribute("href"));
        route();
      });
    }
    var rel = related(b, skip); if (rel.length < 2) return null;
    var w = el("div", "pairs"); w.appendChild(el("p", "pairs-k", "Pairs with"));
    var ul = el("ul", "pairs-list");
    rel.forEach(function (r) {
      var li = el("li"), a = el("a", "nbr cloth " + tcls(r.b.topic)); a.href = "#book/" + r.b.id + "/1"; wireInReaderLink(a);
      a.setAttribute("aria-label", "Open " + r.b.title + " — " + tagline(r.b));
      a.appendChild(el("span", "nbr-sp"));
      var t = el("span", "nbr-tx"); t.appendChild(el("span", "nbr-t", r.b.title));
      t.appendChild(el("span", "nbr-why", (r.pick ? "See also · " : r.same ? "Same shelf · " : "Next door · ") + r.b.topic));
      a.appendChild(t); li.appendChild(a); ul.appendChild(li);
    });
    w.appendChild(ul); return w;
  }
  function essIndices(b) {
    if (!b || !b.essentials || !b.essentials.length) return null;
    var P = pages(b);
    return [0].concat(b.essentials.filter(function (p) { return p >= 1 && p <= b.pages.length; })).concat([P.length]);
  }
  function copyTakeawayText(b, pgIdx, text) {
    var base = location.href.replace(/[#?].*$/, "").replace(/pulse(\.html)?$/, "");
    var t = text + " — " + b.title + ", Pulse: " + base + "share/" + b.id + ".html?p=" + (pgIdx + 1);
    var done = function () { toast("Takeaway + link copied", 1600); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, function () { fallbackCopy(t) ? done() : toast(t); });
    else fallbackCopy(t) ? done() : toast(t);
  }
  function syncQuizUI(b, pgIdx) {
    var key = b.id + "/" + pgIdx, now = !!quizOpen[key], picked = quizPick[key] || "";
    [].forEach.call(document.querySelectorAll('.pg-quiz[data-qkey="' + key + '"]'), function (box) {
      var b2 = box.querySelector(".pg-quiz-btn"), a2 = box.querySelector(".pg-quiz-ans"), pk = box.querySelector(".pg-q-picked");
      if (b2) { b2.setAttribute("aria-expanded", String(now)); b2.textContent = now ? "Hide answer" : "Show answer"; }
      if (a2) a2.hidden = !now;
      if (pk) { pk.hidden = !picked; pk.textContent = picked ? "Your guess: " + picked : ""; }
      [].forEach.call(box.querySelectorAll(".pg-q-opt"), function (o) { o.setAttribute("aria-pressed", String(o.dataset.choice === picked)); });
    });
    requestAnimationFrame(refreshMore);
  }
  function quizCardNode(b, pgIdx, qz, takeaway) {
    var key = b.id + "/" + pgIdx, opened = !!quizOpen[key], picked = quizPick[key] || "";
    var box = el("div", "pg-quiz"); box.dataset.qkey = key;
    box.appendChild(el("p", "pg-quiz-k", "Guess first"));
    box.appendChild(el("p", "pg-quiz-q", qz.prompt));
    if (qz.choices && qz.choices.length) {
      var opts = el("div", "pg-q-opts"); opts.setAttribute("role", "group"); opts.setAttribute("aria-label", "Pick your guess");
      qz.choices.forEach(function (ch) {
        var ob = el("button", "pg-q-opt", ch); ob.type = "button"; ob.dataset.choice = ch;
        ob.setAttribute("aria-pressed", String(picked === ch));
        ob.onclick = function (e) {
          e.stopPropagation();
          quizPick[key] = quizPick[key] === ch ? "" : ch;
          syncQuizUI(b, pgIdx);
        };
        opts.appendChild(ob);
      });
      box.appendChild(opts);
      var pk = el("p", "pg-q-picked", picked ? "Your guess: " + picked : ""); pk.hidden = !picked; pk.setAttribute("aria-live", "polite");
      box.appendChild(pk);
    }
    var btn = el("button", "rd-btn pg-quiz-btn", opened ? "Hide answer" : "Show answer");
    btn.type = "button"; btn.setAttribute("aria-expanded", String(opened));
    var ans = el("div", "pg-quiz-ans"); ans.hidden = !opened;
    ans.appendChild(el("p", "pg-quiz-a", qz.answer));
    if (qz.note) ans.appendChild(el("p", "pg-quiz-n", qz.note));
    if (takeaway) {
      var tkRow = el("div", "pg-quiz-tk");
      tkRow.appendChild(el("p", null, takeaway));
      var cpBtn = el("button", "rd-btn rd-ico pg-inline-cp"); cpBtn.type = "button"; cpBtn.setAttribute("aria-label", "Copy takeaway + link"); cpBtn.title = "Copy takeaway + link";
      cpBtn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>';
      cpBtn.onclick = function (e) { e.stopPropagation(); copyTakeawayText(b, pgIdx, takeaway); };
      tkRow.appendChild(cpBtn);
      ans.appendChild(tkRow);
    }
    btn.onclick = function (e) {
      e.stopPropagation();
      quizOpen[key] = !quizOpen[key];
      syncQuizUI(b, pgIdx);
      if (quizOpen[key]) {
        requestAnimationFrame(function () {
          var sc = box.closest(".pg-scroll");
          if (sc) {
            var sr = sc.getBoundingClientRect(), br = box.getBoundingClientRect();
            if (br.bottom > sr.bottom - 12) sc.scrollBy({ top: Math.min(br.bottom - sr.bottom + 24, br.top - sr.top - 10), behavior: reduce() ? "instant" : "smooth" });
          }
        });
      }
    };
    box.appendChild(btn); box.appendChild(ans);
    return box;
  }
  function bridgeText(b, n) {
    if (!b || !n) return "";
    var pdB = pedOf(b), pdN = pedOf(n);
    if (pdB && pdB.next_bridge && pdB.next_bridge[n.id]) return pdB.next_bridge[n.id];
    if (pdB && pdB.after_clause && pdN && pdN.discover_clause) return "Now that you know " + pdB.after_clause + ", discover " + pdN.discover_clause + ".";
    return "";
  }
  function endNode(b) {
    var ni = nextBookInfo(b), n = ni && ni.book, d = el("div", "pg pg-end");
    var st = el("span", "end-stamp", essMode && b.essentials ? "Essentials done!" : "Finished!"); st.setAttribute("aria-hidden", "true"); d.appendChild(st);
    var k = el("p", "g-kicker", "You finished "); k.appendChild(el("b", null, b.title)); d.appendChild(k);
    var metaTxt = essMode && b.essentials ? "Finished " + b.essentials.length + " essential pages of " + b.pages.length : "Finished all " + b.pages.length + " pages";
    d.appendChild(el("p", "end-count", metaTxt));
    if (b.recap && b.recap.length) d.appendChild(el("p", "end-res", b.recap[0]));
    if (essMode && b.essentials) {
      var skipped = [];
      for (var sk = 1; sk <= b.pages.length; sk++) if (b.essentials.indexOf(sk) < 0) skipped.push(sk);
      if (skipped.length) {
        var skBtn = el("button", "rd-btn end-skipped", "Read the " + skipped.length + " skipped pages →");
        skBtn.type = "button";
        skBtn.onclick = function () { essMode = false; go(skipped[0]); };
        d.appendChild(skBtn);
      }
    }
    var fy = feynmanNode(b); if (fy) d.appendChild(fy);
    var pw = playWidgetNode(b, "end"); if (pw) d.appendChild(pw);
    var nx = el("div", "end-next"), col = el("div", "end-col");
    if (n) {
      var a = el("a", "end-cover"); a.href = "#book/" + n.id + "/1"; a.setAttribute("aria-label", "Open next book: " + n.title + " — " + tagline(n));
      a.addEventListener("click", function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); essMode = false; history.replaceState(history.state, "", a.getAttribute("href")); route(); });
      a.appendChild(coverArt(n, { small: true, eager: true })); nx.appendChild(a);
      col.appendChild(el("p", "end-label", ni.why));
      var brTxt = bridgeText(b, n);
      var brEl = el("p", "end-bridge", brTxt); brEl.dataset.nextId = n.id; brEl.hidden = !brTxt; col.appendChild(brEl);
      col.appendChild(el("p", "end-nt", n.title));
      col.appendChild(el("p", "end-why", tagline(n) + " · " + mins(n)));
    } else {
      col.appendChild(el("p", "end-label", "You\u2019ve read every book"));
      col.appendChild(el("p", "end-nt", "The whole library, done."));
      col.appendChild(el("p", "end-why", "New books land as we sketch them."));
    }
    var row = el("div", "end-actions");
    if (n) { var open1 = el("a", "g-go", "Open book \u2192"); open1.href = "#book/" + n.id + "/1"; open1.setAttribute("aria-label", "Open " + n.title); open1.addEventListener("click", function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); essMode = false; history.replaceState(history.state, "", open1.getAttribute("href")); route(); }); row.appendChild(open1); }
    if (b.story && b.story.href) { var st2 = el("a", "linkbtn end-story", "\u25b6 " + (b.story.label || "Interactive, 8 steps")); st2.href = b.story.href; st2.addEventListener("click", function () { emitPulse("pulse story", { book: b.id, from: "end" }); }); row.appendChild(st2); }
    var back = el("button", "linkbtn end-shelf", backTo().long); back.type = "button"; back.onclick = close; row.appendChild(back);
    col.appendChild(row); nx.appendChild(col); d.appendChild(nx);
    var sh = booksOf(b.topic), rd = sh.filter(isDone).length, sp = el("div", "end-prog");
    sp.appendChild(el("span", "ep-t", TOP[b.topic].name + " shelf: " + rd + " of " + sh.length + " read"));
    var eb = el("span", "ep-bar"); eb.setAttribute("aria-hidden", "true"); var ef = el("i"); ef.style.width = Math.round(rd / sh.length * 100) + "%"; eb.appendChild(ef); sp.appendChild(eb);
    d.appendChild(sp);
    if (b.recap && b.recap.length > 1) {
      var rf = el("details", "end-sources end-recap-fold"); rf.appendChild(el("summary", null, "Full recap (" + b.recap.length + " takeaways)"));
      var rl = el("ul", "rc-list"); b.recap.forEach(function (x) { rl.appendChild(el("li", null, x)); }); rf.appendChild(rl); d.appendChild(rf);
    }
    var pr = pairsNode(b, n); if (pr) d.appendChild(pr);
    if (b.sources && b.sources.length) {
      var sd = el("details", "end-sources"); sd.appendChild(el("summary", null, "Sources for this book (" + b.sources.length + ")"));
      var ul = el("ul"); b.sources.forEach(function (x) { var li = el("li"), l = el("a", null, x.title || srcHost(x.url)); l.href = x.url; l.target = "_blank"; l.rel = "noopener"; l.appendChild(el("span", "sr-only", " (opens in a new tab)")); li.appendChild(l); ul.appendChild(li); });
      sd.appendChild(ul); d.appendChild(sd);
    }
    var upd = function () { d.classList.toggle("g-more", d.scrollHeight - d.scrollTop - d.clientHeight > 8); syncMore(d); };
    d.addEventListener("scroll", upd, { passive: true }); requestAnimationFrame(upd); setTimeout(upd, 500); setTimeout(upd, 1200);
    return d;
  }
  /* "Scroll for more" lives in the footer next to the counter, so it never covers a page's source line or takeaway */
  function syncMore(d) {
    var m = $("rd-more"), host = $("page");
    if (m && d && d.isConnected && (!host || host.contains(d))) m.hidden = !d.classList.contains("g-more");
  }
  /* Re-check after the takeaway box is resized, otherwise a stale pill can linger once the card already fits. */
  function refreshMore() {
    var d = document.querySelector("#page .pg"); if (!d) return;
    var sc = d.classList.contains("pg-end") ? d : (d.querySelector(".g-scroll, .pg-scroll, .pg-zoom") || d);
    var pad = d.classList.contains("pg-gist") ? 3 : 10;
    d.classList.toggle("g-more", sc.scrollHeight - sc.scrollTop - sc.clientHeight > pad);
    syncMore(d);
  }
  function pageNode(b, i) {
    var P = pages(b);
    if (i >= P.length) return endNode(b);
    var p = P[i], d = el("div", "pg");
    if (p.gist) {
      d.classList.add("pg-gist");
      var sc = el("div", "g-scroll");
      sc.appendChild(el("p", "g-kicker", "The 60-second version · " + b.pages.length + " pages · " + mins(b)));
      sc.appendChild(el("h3", "g-title", b.title));
      sc.appendChild(el("p", "g-blurb", tagline(b)));
      var ol = el("ol", "g-list"); b.gist.forEach(function (g, gi) {
        var li = el("li"), ld = b.gist_lead && b.gist_lead[gi];
        if (ld && g.indexOf(ld) === 0) { li.appendChild(el("strong", "g-lead", ld)); li.appendChild(document.createTextNode(g.slice(ld.length))); } else li.textContent = g;
        ol.appendChild(li);
      }); sc.appendChild(ol);
      d.appendChild(sc);
      var ft = el("div", "g-foot"), goBtn = el("button", "g-go", "Turn the page →"); goBtn.type = "button"; goBtn.onclick = function () { essMode = false; turn(1); };
      if (b.story && b.story.href) { var sb = el("a", "g-go g-story"); sb.href = b.story.href; sb.addEventListener("click", function () { emitPulse("pulse story", { book: b.id, from: "summary" }); }); sb.appendChild(el("span", "g-story-t", "\u25b6 " + (b.story.label || "Interactive, 8 steps"))); if (b.story.sub) sb.appendChild(el("span", "g-story-sub", b.story.sub)); ft.classList.add("g-foot-2"); ft.appendChild(sb); }
      if (b.essentials && b.essentials.length) {
        var es = el("button", "rd-btn g-ess", "Read the essentials (" + b.essentials.length + " pages)");
        es.type = "button";
        es.onclick = function () { essMode = true; go(b.essentials[0]); };
        ft.classList.add("g-foot-2"); ft.appendChild(es);
      }
      ft.appendChild(goBtn); d.appendChild(ft);
      var more = function () { d.classList.toggle("g-more", sc.scrollHeight - sc.scrollTop - sc.clientHeight > 3); syncMore(d); };
      sc.addEventListener("scroll", more, { passive: true }); requestAnimationFrame(more); setTimeout(more, 400);
    } else {
      d.classList.add("pg-art");
      var wrap = el("div", "pg-scroll");
      var artWrap = el("div", "pg-art-frame");
      var btn = el("button", "pg-zoom"); btn.type = "button"; btn.setAttribute("aria-label", "Zoom into page " + i + ": " + p.title);
      var img = el("img"); img.src = ver(p.file); img.alt = "Page " + i + " of " + b.title + ": " + sent(p.title) + " " + sent(p.quiz ? p.quiz.prompt : (p.takeaway || tagline(b))); img.width = p.w; img.height = p.h; img.decoding = "async"; if (Math.abs(i - idx) > 1) img.loading = "lazy";
      img.addEventListener("error", function () {
        if (artWrap.querySelector(".pg-img-err")) return;
        btn.hidden = true;
        var er = el("div", "pg-img-err"); er.setAttribute("role", "alert");
        er.appendChild(el("p", null, "This illustration didn\u2019t load yet. Check your connection and try again."));
        var rb = el("button", "rd-btn", "Try again"); rb.type = "button";
        rb.onclick = function (ev) {
          ev.stopPropagation();
          er.remove(); btn.hidden = false;
          img.src = p.file + (p.file.indexOf("?") >= 0 ? "&" : "?") + "v=" + ASSET_V + "&r=" + Date.now();
        };
        er.appendChild(rb);
        artWrap.appendChild(er);
        requestAnimationFrame(more2);
      });
      btn.appendChild(img); btn.onclick = function () { if (Date.now() - askBlurAt < 800) { if ($("askp-in").value.trim() && !$("askp-out").textContent) askPage($("askp-in").value); return; } zoom(p, b); };
      artWrap.appendChild(btn);
      wrap.appendChild(artWrap);
      if (p.quiz) {
        var qb = el("div", "pg-below pg-below-quiz");
        qb.appendChild(quizCardNode(b, i, p.quiz, p.takeaway));
        wrap.appendChild(qb);
      } else if (p.takeaway) {
        var tbInline = el("div", "pg-below pg-inline-take");
        tbInline.appendChild(el("p", "pg-inline-t", p.takeaway));
        var cpBtn = el("button", "rd-btn rd-ico pg-inline-cp"); cpBtn.type = "button"; cpBtn.setAttribute("aria-label", "Copy takeaway + link"); cpBtn.title = "Copy takeaway + link";
        cpBtn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>';
        cpBtn.onclick = function (e) { e.stopPropagation(); copyTakeawayText(b, i, p.takeaway); };
        tbInline.appendChild(cpBtn);
        wrap.appendChild(tbInline);
      }
      d.appendChild(wrap);
      var more2 = function () { d.classList.toggle("g-more", wrap.scrollHeight - wrap.scrollTop - wrap.clientHeight > 10); syncMore(d); };
      wrap.addEventListener("scroll", more2, { passive: true }); img.addEventListener("load", more2); requestAnimationFrame(more2); setTimeout(more2, 500);
      var curl = el("button", "pg-curl"); curl.type = "button"; curl.setAttribute("aria-label", i === P.length - 1 ? "Finish the book" : "Turn to next page");
      curl.title = i === P.length - 1 ? "Finish the book" : "Next page";
      curl.onclick = function (e) { e.stopPropagation(); turn(1); };
      d.appendChild(curl);
      var nx = P[i + 1]; if (nx) { var pre = new Image(); pre.src = ver(nx.file); }
    }
    var pn = el("span", "pg-num", p.gist ? "Summary" : "page " + i + " of " + b.pages.length); pn.setAttribute("aria-hidden", "true"); d.appendChild(pn);
    return d;
  }
  /* How tall the takeaway can be without shrinking a 1600×2400 card off the screen.
     Uses the reader chrome (not the book box) so it is correct even on the first layout frame.
     If the viewport is already too short (or the art is taller than 2:3), leave the box alone — the card scrolls, as designed. */
  function takeCap(mh) {
    var book = $("book"), stage = $("rd-stage"), take = $("rd-take");
    var reader = document.querySelector(".reader"), head = document.querySelector(".rd-top"), foot = document.querySelector(".rd-foot");
    if (!book || !stage || !take || !reader || !head || !foot) return mh;
    var ar = parseFloat(book.dataset.ar || "0.6667") || 0.6667;
    var bookW = book.offsetWidth; /* layout width; getBoundingClientRect shrinks during the open animation */
    if (bookW < 8) bookW = Math.max(0, stage.clientWidth - 16);
    if (bookW < 8) return mh;
    var nat = bookW / ar;
    var stagePad = (parseFloat(getComputedStyle(stage).paddingTop) || 0) + (parseFloat(getComputedStyle(stage).paddingBottom) || 0);
    var footChrome = foot.offsetHeight - take.offsetHeight;
    var raw = reader.clientHeight - head.offsetHeight - footChrome - stagePad - nat;
    var maxCap = Math.max(56, Math.floor(reader.clientHeight * 0.14));
    return raw >= 56 ? Math.min(raw, maxCap) : maxCap;
  }
  /* reserve the tallest caption once per book + screen size, so the card never moves between pages (re-measured once web fonts land).
     Long takeaways are capped to that budget so a standard 2:3 card still fits; leftover lines scroll inside the box. */
  function reserveTake(b, tk) {
    var tb = $("rd-take"), t = $("rd-take-t"), was = [tb.hidden, tb.className, t.textContent], mh = 0;
    tb.style.minHeight = ""; tb.style.maxHeight = ""; tb.style.height = ""; tb.removeAttribute("data-clip");
    tb.hidden = false; tb.classList.remove("rd-take-ghost");
    b.pages.forEach(function (q) { if (q.takeaway) { t.textContent = q.takeaway; mh = Math.max(mh, tb.offsetHeight); } });
    var used = Math.max(0, Math.floor(Math.min(mh, takeCap(mh))));
    tb.style.minHeight = used + "px";
    tb.style.height = used + "px";
    tb.style.maxHeight = used < mh ? used + "px" : "";
    if (used < mh) tb.setAttribute("data-clip", "");
    tb.hidden = was[0]; tb.className = was[1]; t.textContent = was[2];
    var fontsDone = !document.fonts || document.fonts.status === "loaded";
    var laidOut = $("book") && $("book").offsetWidth > 8;
    tb.dataset.book = fontsDone && laidOut ? b.id + "@" + innerWidth + "x" + innerHeight : "";
    if (!fontsDone) document.fonts.ready.then(function () { if (cur === b) reserveTake(b); });
    else if (!laidOut || !reserveTake._done) {
      reserveTake._done = true;
      requestAnimationFrame(function () { if (cur === b) reserveTake(b); });
    }
    requestAnimationFrame(refreshMore); setTimeout(refreshMore, 500); setTimeout(refreshMore, 1200);
  }
  function paint() {
    var P = pages(cur), end = idx >= P.length, host = $("page");
    if (end) {
      var wasDone = isDone(cur);
      markDone(cur); // the end card counts as finished (and drives "Up next", the shelf progress and the ✓ on the cover)
      if (!wasDone) emitPulse("pulse book finish", { book: cur.id, topic: cur.topic });
    }
    host.innerHTML = ""; host.appendChild(pageNode(cur, idx));
    paintChrome(idx);
    scheduleCurlHint();
  }
  var curlHinted = false, curlTimer = 0;
  function scheduleCurlHint() {
    clearTimeout(curlTimer); curlTimer = 0;
    if (curlHinted || !cur || reduce()) return;
    var P = pages(cur);
    if (idx <= 0 || idx >= P.length) return;
    var b = cur, at = idx;
    curlTimer = setTimeout(function () {
      if (curlHinted || cur !== b || idx !== at) return;
      var c = document.querySelector("#page .pg-curl");
      if (!c) return;
      curlHinted = true;
      c.classList.add("is-hint");
      setTimeout(function () { if (c.isConnected) c.classList.remove("is-hint"); }, 1850);
    }, 1200);
  }
  function notesOn() { return ls(LS.notes) !== false; }
  function warmOn() { return ls(LS.warm) === true; }
  function syncReaderPrefs() {
    var rd = $("reader"), side = $("rd-side"), nb = $("rd-notes"), wb = $("rd-paper");
    var wide = innerWidth >= 980;
    var showSide = wide && notesOn() && !!cur;
    if (rd) {
      rd.classList.toggle("has-side", showSide);
      rd.classList.toggle("is-warm", warmOn());
    }
    if (side) side.hidden = !showSide;
    if (nb) { nb.setAttribute("aria-pressed", String(notesOn())); nb.title = notesOn() ? "Hide reading notes" : "Show reading notes"; }
    if (wb) { wb.setAttribute("aria-pressed", String(warmOn())); wb.title = warmOn() ? "Switch to neutral paper" : "Warm paper tint"; }
  }
  function renderSide(b, i) {
    var side = $("rd-side"); if (!side) return;
    side.innerHTML = "";
    if (!b) return;
    var P = pages(b), end = i >= P.length, p = !end ? P[i] : null;
    var head = el("div", "side-head");
    head.appendChild(el("p", "side-k", end ? "Finished" : p.gist ? "Summary · 60-second version" : "Page " + i + " of " + b.pages.length));
    head.appendChild(el("h3", "side-t", end ? "Finished all " + b.pages.length + " pages" : p.gist ? b.title : p.title));
    side.appendChild(head);
    if (!end && p && !p.gist) {
      if (p.quiz) {
        side.appendChild(quizCardNode(b, i, p.quiz, p.takeaway));
      } else if (p.takeaway) {
        var tkBox = el("div", "side-take");
        tkBox.appendChild(el("p", "side-tk-p", p.takeaway));
        var cp = el("button", "linkbtn side-copy", "Copy takeaway + link"); cp.type = "button";
        cp.onclick = function () { copyTakeawayText(b, i, p.takeaway); };
        tkBox.appendChild(cp);
        side.appendChild(tkBox);
      }
    } else if (!end && p && p.gist) {
      side.appendChild(el("p", "side-blurb", b.blurb || tagline(b)));
    } else if (end && b.recap && b.recap.length) {
      side.appendChild(el("p", "side-blurb", b.recap[0]));
    }
    var pd = pedOf(b), wlist = pd && pd.words;
    if (wlist && wlist.length) {
      var wdSec = el("details", "side-det"); wdSec.open = true;
      wdSec.appendChild(el("summary", null, "Words in this book (" + wlist.length + ")"));
      var ul = el("ul", "side-words");
      wlist.forEach(function (w) {
        var li = el("li");
        li.appendChild(el("b", null, w.t));
        li.appendChild(el("span", null, w.a));
        ul.appendChild(li);
      });
      wdSec.appendChild(ul); side.appendChild(wdSec);
    }
    if (b.sources && b.sources.length) {
      var srSec = el("details", "side-det");
      srSec.appendChild(el("summary", null, "Sources (" + b.sources.length + ")"));
      var sul = el("ul", "side-srcs");
      b.sources.forEach(function (s) {
        var li = el("li"), a = el("a", null, s.title || srcHost(s.url));
        a.href = s.url; a.target = "_blank"; a.rel = "noopener";
        li.appendChild(a); sul.appendChild(li);
      });
      srSec.appendChild(sul); side.appendChild(srSec);
    }
  }
  function toggleToc(on) {
    var toc = $("rd-toc"), btn = $("rd-count"); if (!toc || !btn) return;
    on = on == null ? toc.hidden : on;
    toc.hidden = !on;
    btn.setAttribute("aria-expanded", String(on));
    if (on) {
      renderToc();
      var active = toc.querySelector(".toc-item.on") || toc.querySelector(".toc-item");
      if (active) setTimeout(function () { active.focus({ preventScroll: true }); }, 20);
    } else if (cur) btn.focus({ preventScroll: true });
  }
  function renderToc() {
    var list = $("toc-list"), h = $("toc-h"); if (!list || !cur) return;
    list.innerHTML = "";
    if (h) h.textContent = cur.title + " · " + cur.pages.length + " pages";
    var P = pages(cur), sv = savedFor(cur), ess = cur.essentials || [];
    P.concat([{ end: true }]).forEach(function (q, k) {
      var li = el("li"), bt = el("button", "toc-item" + (k === idx ? " on" : k < idx ? " seen" : ""));
      bt.type = "button";
      var num = q.gist ? "Summary" : q.end ? "End" : String(k);
      var lbl = q.gist ? "The 60-second version" : q.end ? "Finish & Explain it back" : q.title;
      bt.appendChild(el("span", "toc-n", num));
      bt.appendChild(el("span", "toc-t", lbl));
      if (!q.gist && !q.end && ess.indexOf(k) >= 0) bt.appendChild(el("span", "toc-tag", "Essential"));
      if (!q.end && sv.indexOf(k + 1) >= 0) bt.appendChild(el("span", "toc-bm", "Saved"));
      if (k === idx) bt.setAttribute("aria-current", "page");
      bt.onclick = function () { essMode = false; toggleToc(false); go(k); };
      li.appendChild(bt); list.appendChild(li);
    });
  }
  function paintChrome(i) {
    var P = pages(cur), end = i >= P.length;
    $("rd-progfill").style.width = Math.round((i + 1) / P.length * 100) + "%";
    $("rd-pagetitle").textContent = end ? "Finished all " + cur.pages.length + " pages" : P[i].gist ? "The 60-second version" : P[i].title;
    $("rd-prev").disabled = i === 0; $("rd-next").disabled = end;
    $("rd-next").setAttribute("aria-label", i === P.length - 1 ? "Finish the book" : "Next page");
    $("rd-more").hidden = true;
    var ess = essMode ? essIndices(cur) : null, ePos = ess ? ess.indexOf(i) : -1;
    var countLabel = end ? "Finished · " + cur.pages.length + " pages"
      : P[i].gist ? "Summary"
      : (ess && ePos > 0 && ePos < ess.length - 1) ? "Essential " + ePos + " of " + cur.essentials.length + " (p. " + i + ")"
      : "Page " + i + " of " + cur.pages.length;
    $("rd-count").innerHTML = countLabel + ' <span class="rd-chev" aria-hidden="true">\u25be</span>';
    $("rd-count").setAttribute("aria-label", countLabel + ". Open page list");
    var dots = $("rd-dots"); dots.innerHTML = ""; dots.classList.toggle("seg", P.length - 1 > 9);
    P.forEach(function (q, k) {
      var d = el("button", "dot" + (q.gist ? " dot-sum" : "") + (k === i ? " on" : k < i ? " seen" : ""));
      d.type = "button";
      d.setAttribute("aria-label", q.gist ? "Summary (60-second version)" : "Page " + k + " of " + cur.pages.length);
      if (k === i) d.setAttribute("aria-current", "page");
      d.dataset.i = k; d.onclick = function (e) { essMode = false; go(nearestDot(e, k)); };
      dots.appendChild(d);
    });
    var bk = $("book"), base = parseFloat(bk.dataset.ar || "0.58");
    var baseClamped = Math.max(0.54, Math.min(0.78, base));
    var pgObj = !end && i > 0 ? cur.pages[i - 1] : null;
    var pgAr = pgObj && pgObj.w && pgObj.h ? Math.max(0.54, Math.min(0.78, pgObj.w / pgObj.h)) : baseClamped;
    bk.style.setProperty("--ar", (end || (P[i] && P[i].gist)) && baseClamped > 0.75 ? "0.75" : pgAr.toFixed(4));
    var on = !end && isSaved(cur.id, i + 1);
    $("rd-bm").setAttribute("aria-pressed", String(on)); $("rd-bm-lbl").textContent = on ? "Saved" : "Save"; $("rd-bm").disabled = end;
    $("rd-bm").setAttribute("aria-label", on ? "Page saved. Remove from Saved" : "Save this page");
    $("ribbon").hidden = !on;
    ["rd-stamps", "rd-stamps2"].forEach(function (id, k) {
      var st = $(id); st.innerHTML = "";
      if (k === 0 && freshSet()[cur.id]) st.appendChild(stamp("New", "rd-stamp"));
      if (!end && i > 0 && cur.pages[i - 1].outlook) { var os = stamp("Outlook", "rd-stamp"); os.classList.add("is-ol"); st.appendChild(os); }
    });
    var anyOl = cur.pages.some(function (q) { return q.outlook; }), hasSt = !!$("rd-stamps2").childNodes.length;
    $("rd-pagerow").hidden = !hasSt && !anyOl; $("rd-pagerow").classList.toggle("rd-pagerow-ghost", !hasSt && anyOl);
    if (!end) ls(LS.last, { id: cur.id, p: i + 1 });
    // Takeaway now lives inside the unified single-scroll page (.pg-inline-take) on mobile & .rd-side on desktop — zero nested scroll!
    var tb = $("rd-take");
    if (tb) { tb.hidden = true; tb.setAttribute("aria-hidden", "true"); tb.style.minHeight = ""; tb.style.maxHeight = ""; tb.style.height = ""; }
    syncReaderPrefs();
    renderSide(cur, i);
    if ($("rd-toc") && !$("rd-toc").hidden) renderToc();
    askReset();
    var reached = Math.min(i + 1, P.length); if (reached > (ls(LS.prog + cur.id) || 0)) ls(LS.prog + cur.id, reached);
    var h = "#book/" + cur.id + "/" + Math.min(i + 1, P.length);
    if (location.hash !== h) history.replaceState(history.state, "", h);
  }
  /* where "back" goes: the library view the book was opened from (home, or one shelf) */
  function backTo() { var t = libSlug && TOPICS.filter(function (x) { return x.slug === libSlug; })[0]; return t ? { long: "Back to " + t.name, short: t.short } : { long: "Back to the shelf", short: "Shelf" }; }
  function setBackLabel() {
    var t = backTo(), c = $("rd-close");
    c.setAttribute("aria-label", t.long + " (Esc)"); c.title = t.long;
    c.querySelector(".cl-long").textContent = t.long; c.querySelector(".cl-short").textContent = t.short;
    var es = document.querySelector(".end-shelf"); if (es) es.textContent = t.long;
  }
  var libY = 0, restoreTimers = [], restoreGen = 0;
  function cancelRestore() { restoreGen++; restoreTimers.forEach(clearTimeout); restoreTimers = []; }
  ["wheel", "touchstart", "pointerdown", "keydown"].forEach(function (ev) { window.addEventListener(ev, cancelRestore, { passive: true, capture: true }); });
  function jump(y) { window.scrollTo({ top: y, left: 0, behavior: "instant" }); }
  function restoreY(y) {
    cancelRestore();
    var g = restoreGen;
    jump(y);
    [40, 140].forEach(function (ms) {
      restoreTimers.push(setTimeout(function () {
        if (g !== restoreGen || cur || document.body.classList.contains("reading")) return;
        if (Math.abs((window.pageYOffset || 0) - y) > 2) jump(y);
      }, ms));
    });
  }
  var sigSeen = {};
  function open(id, n) {
    var b = find(id); if (!b) return false;
    if (!b.pages) { // the light list is in, the full book isn't yet: wait for it (it's already on its way)
      var t = setTimeout(function () { toast("Opening the book\u2026", 1600); }, 250);
      loadFull().then(function () { clearTimeout(t); if (location.hash.indexOf("#book/" + id) === 0) route(); }, function () { clearTimeout(t); toast("The book didn\u2019t load. Check your connection and try again."); });
      return true;
    }
    cancelTurn();
    var first = !cur || cur.id !== id;
    if (first) essMode = false;
    cur = b; idx = Math.max(0, Math.min((n || 1) - 1, b.pages.length));
    $("rd-title").textContent = b.title; $("rd-topic").textContent = b.topic + (TOP[b.topic] && TOP[b.topic].sub ? " · " + TOP[b.topic].sub : "");
    var vtOn = document.documentElement.hasAttribute("data-vt");
    $("reader").className = "reader " + tcls(b.topic) + (first && !vtOn && !reduce() ? " rd-enter" : "");
    applySurround(b); // className above wipes the field; put this book's paper back
    $("book").dataset.ar = (b.pages[0].w / b.pages[0].h).toFixed(4); $("book").style.setProperty("--ar", $("book").dataset.ar); // the book takes its pages' shape
    $("reader").hidden = false; document.body.classList.add("reading");
    if (first) {
      emitPulse("pulse book open", { book: b.id, topic: b.topic });
      askReset(); if (!$("rd-askp").hidden) { $("rd-askp").hidden = true; $("rd-ask").setAttribute("aria-expanded", "false"); }
      loadPed().then(function () { if (cur === b) hydratePed(b); }, function () {});
      opens[id] = (opens[id] || 0) + 1; ls(LS.opens, opens);
      var bk = $("book"); bk.classList.remove("opening"); void bk.offsetWidth;
      /* the shelf's signature: plays once per shelf topic per session so book #1 feels magical (~1s) and subsequent books open fast (~0.34s). */
      var sig = idx === 0 && !sigSeen[b.topic] && window.PulseSig && PulseSig.has(b.topic) && !reduce() && PulseSig.cover(bk, b.topic, { title: b.title, cls: tcls(b.topic) });
      if (sig) { sigSeen[b.topic] = 1; setTimeout(function () { if (cur === b) PulseSig.play(); }, vtOn ? 220 : 80); }
      else if (!reduce() && !vtOn) bk.classList.add("opening");
      setTimeout(function () { if (cur) { var cb = $("rd-close"); cb.classList.toggle("nofv", !kbdNav); cb.focus({ preventScroll: true }); } }, 30);
    }
    setBackLabel(); onScrollTop();
    paint(); return true;
  }
  function applySurround(b) {
    var rd = $("reader");
    try {
      var c = window.PulseSurround && PulseSurround.forBook(b);
      if (!c) { clearSurround(); return; }
      rd.style.setProperty("--sur-paper", c.paper);
      rd.style.setProperty("--sur-paper-dark", c.paperDark);
      rd.style.setProperty("--sur-ink", c.ink);
      rd.style.setProperty("--sur-ink-lite", c.inkLite);
      rd.style.setProperty("--sur-wash", c.wash);
      rd.style.setProperty("--sur-wash-lite", c.washLite);
      rd.dataset.sur = c.kind || "fiber";
      rd.classList.add("is-sur");
    } catch (e) { clearSurround(); }
  }
  function clearSurround() {
    var rd = $("reader"); if (!rd) return;
    rd.classList.remove("is-sur");
    rd.removeAttribute("data-sur");
    ["--sur-paper", "--sur-paper-dark", "--sur-ink", "--sur-ink-lite", "--sur-wash", "--sur-wash-lite"].forEach(function (k) { rd.style.removeProperty(k); });
  }
  function hideReader(was) {
    cancelTurn();
    clearTimeout(curlTimer); curlTimer = 0;
    if (window.PulseSig) PulseSig.stop();
    clearSurround();
    $("reader").hidden = true; document.body.classList.remove("reading"); cur = null; essMode = false;
    $("rd-askp").hidden = true; $("rd-ask").setAttribute("aria-expanded", "false");
    if ($("rd-toc")) { $("rd-toc").hidden = true; $("rd-count").setAttribute("aria-expanded", "false"); }
    renderLib();
    restoreY(libY); /* same view, same scroll position as when the book was opened */
    var sp = document.querySelector('#shelves a[data-id="' + was.id + '"]'); if (sp) { sp.focus({ preventScroll: true }); var sc = sp.closest(".row-scroll"); if (sc) sp.scrollIntoView({ inline: "nearest", block: "nearest" }); }
    onScrollTop();
  }
  function dstOf(was) { return function () { var a = document.querySelector('#shelves a[data-id="' + was.id + '"]'); return a && (a.querySelector(".sp-body") || a.querySelector(".cv")); }; }
  function close() {
    var was = cur; if (!was) return;
    withVT($("book"), dstOf(was), function () {
      hideReader(was);
      if (fromShelf()) history.back();
      else history.replaceState(null, "", libSlug ? "#shelf/" + libSlug : location.pathname + location.search);
    });
  }
  var activeLeaf = null, turnTimer = 0, pendingBack = null;
  function cancelTurn() {
    clearTimeout(turnTimer); turnTimer = 0;
    if (activeLeaf) { activeLeaf.remove(); activeLeaf = null; }
    pendingBack = null; turning = false;
  }
  function finishTurn() {
    clearTimeout(turnTimer); turnTimer = 0;
    if (activeLeaf) { activeLeaf.remove(); activeLeaf = null; }
    var pb = pendingBack; pendingBack = null; turning = false;
    if (pb != null && cur) { idx = pb; paint(); }
  }
  function go(i) { if (turning) finishTurn(); if (i === idx) return; if (Math.abs(i - idx) === 1) return turn(i - idx); idx = i; paint(); }
  function turn(dir) {
    if (turning) finishTurn();
    var P = pages(cur), to = idx + dir;
    if (essMode) {
      var seq = essIndices(cur);
      if (seq) {
        var pos = seq.indexOf(idx);
        if (pos >= 0) to = seq[pos + dir];
        else {
          var nexts = dir > 0 ? seq.filter(function (k) { return k > idx; }) : seq.filter(function (k) { return k < idx; }).reverse();
          to = nexts.length ? nexts[0] : -1;
        }
      }
    }
    if (to == null || to < 0 || to > P.length) return;
    rustle(); haptic();
    if (reduce()) { idx = to; paint(); return; }
    turning = true;
    var book = $("book"), leaf = el("div", "leaf " + (dir > 0 ? "fwd" : "back"));
    var front = el("div", "leaf-face front"), back = el("div", "leaf-face back");
    if (dir > 0) { front.appendChild(pageNode(cur, idx)); idx = to; paint(); }
    else { front.appendChild(pageNode(cur, to)); pendingBack = to; paintChrome(to); }
    leaf.appendChild(front); leaf.appendChild(back); leaf.appendChild(el("div", "leaf-shade"));
    leaf.setAttribute("aria-hidden", "true"); leaf.inert = true;
    activeLeaf = leaf;
    book.appendChild(leaf);
    requestAnimationFrame(function () { requestAnimationFrame(function () { leaf.classList.add("go"); }); });
    turnTimer = setTimeout(finishTurn, 380);
  }
  /* ---------- Ask about this page: retrieval only, over this page's cleaned text + the gist ---------- */
  var TEXT = null, textLoading = null;
  function loadText() {
    if (TEXT) return Promise.resolve(TEXT);
    if (!textLoading) textLoading = fetch("data/page-text.json?v=20261208g", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) { TEXT = d.pages || d; return TEXT; });
    return textLoading;
  }
  function pageLines(b, i) { // i = reader index; 0 = gist page
    if (i === 0) return [];
    var t = TEXT && TEXT[b.id]; return (t && t[i - 1]) || [];
  }
  function expand(q) { // core words weigh 2, synonyms 1
    var out = [], seen = {};
    var add = function (t, wt) { if (t.length > 1 && !(t in seen)) { seen[t] = 1; out.push({ t: t, w: wt }); } };
    words(q).forEach(function (w) { add(stem(w), 2); });
    words(q).forEach(function (w) { var s = stem(w); (SYN[w] || SYN[s] || []).forEach(function (x) { add(stem(norm(x)), 1); }); });
    return out;
  }
  function isHeading(l) { return /,\s*part\s*\d/i.test(l) || (!/[.?!:”"]$/.test(l) && l.length < 44); }
  function lineMatch(line, qs) { // score (core words weigh 2, synonyms 1) and how many distinct core words matched
    var ws = words(line).map(stem), s = 0, m = 0, terms = [];
    qs.forEach(function (q) { var t = q.t; if (ws.some(function (w) { return w === t || (t.length >= 4 && w.indexOf(t) === 0) || (t.length >= 5 && near(w, t)); })) { s += q.w; if (q.w === 2) { m++; terms.push(t); } } });
    return { s: s, m: m, terms: terms };
  }
  function lineScore(line, qs) { return lineMatch(line, qs).s; }
  function askRender(head, lines, src, honest) {
    var o = $("askp-out"); o.innerHTML = "";
    if (head) o.appendChild(el("p", "askp-lead", head));
    if (lines.length) { var ul = el("ul", "askp-lines"); lines.forEach(function (l) { var li = el("li", null, typeof l === "string" ? l : l.l); if (l.g) li.appendChild(el("span", "askp-tag", " · Summary")); ul.appendChild(li); }); o.appendChild(ul); }
    if (src) o.appendChild(el("p", "askp-src", src));
    if (honest) o.appendChild(el("p", "askp-miss", honest));
  }
  function askReset() { $("askp-out").innerHTML = ""; $("askp-in").value = ""; }
  /* a short, honest snippet: the line itself when it is short, else its first sentence(s), else a clean cut */
  function snip(l) {
    if (l.length <= 230) return l;
    var s = l.match(/^.{40,230}?[.!?](\s|$)/); if (s) return s[0].trim();
    var c = l.slice(0, 215), k = c.lastIndexOf(" "); return c.slice(0, k > 120 ? k : 215).replace(/[,;:\s]+$/, "") + "…";
  }
  /* search every book: gist lines, page takeaways and the cleaned page text, whole library, client-side only */
  function libHits(qs) {
    var all = [], coreN = qs.filter(function (q) { return q.w === 2; }).length, minM = coreN >= 2 ? Math.max(2, Math.ceil(coreN * 0.6)) : 1; // a stray shared word is not an answer
    var sc = function (l) { var r = lineMatch(l, qs); return r.m >= minM ? r.s : 0; };
    lib.books.forEach(function (b) {
      b.gist.forEach(function (l) { var s = sc(l); if (s >= 2) all.push({ l: l, s: s + 0.3, b: b, i: 0 }); });
      b.pages.forEach(function (pg, k) {
        if (pg.takeaway) { var s = sc(pg.takeaway); if (s >= 2) all.push({ l: pg.takeaway, s: s + 0.2, b: b, i: k + 1 }); }
        pageLines(b, k + 1).forEach(function (l) { if (l.length < 28 || isHeading(l)) return; var s = sc(l); if (s >= 2) all.push({ l: l, s: s - (l.length > 230 ? 0.4 : 0), b: b, i: k + 1 }); });
      });
    });
    all.sort(function (a, c) { return c.s - a.s || a.l.length - c.l.length; });
    var need = qs.filter(function (q) { return q.w === 2; }).length > 1 ? 4 : 2;
    var top = all.length ? Math.min(need, all[0].s) : need, out = [], seen = {};
    all.filter(function (c) { return c.s >= top; }).forEach(function (c) {
      var key = c.b.id + "/" + c.i, tx = snip(c.l);
      if (out.length >= 2 || seen[key] || out.some(function (o) { return o.t === tx; })) return;
      seen[key] = 1; out.push({ t: tx, b: c.b, i: c.i });
    });
    return out;
  }
  /* ---------- Step 3 pedagogy: everyday Words, Explain-it-back Feynman card, & 1-thumb number sliders ---------- */
  var PED = null, pedLoading = null, pedFailed = false, askTab = "words";
  function loadPed() {
    if (PED) return Promise.resolve(PED);
    pedFailed = false;
    if (!pedLoading) pedLoading = fetch("data/pedagogy.json?v=" + ASSET_V, { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { PED = d.books || d; pedFailed = false; return PED; })
      .catch(function (e) { pedLoading = null; pedFailed = true; throw e; });
    return pedLoading;
  }
  function pedOf(b) { return b && PED && PED[b.id] ? PED[b.id] : null; }
  function moneyFmt(n, dec) {
    if (dec) return "$" + n.toFixed(2);
    return "$" + Math.round(n).toLocaleString("en-US");
  }
  function playWidgetNode(b, suffix) {
    var pd = pedOf(b), w = pd && pd.widget; if (!w) return null;
    var box = el("div", "play-box"); box.dataset.widget = w.type;
    box.appendChild(el("p", "play-k", "Play with the numbers"));
    box.appendChild(el("p", "play-h", w.title));
    if (w.sub) box.appendChild(el("p", "play-sub", w.sub));
    var rid = "play-rng-" + b.id + "-" + suffix;
    var row = el("div", "play-row");
    var lbl = el("label", "play-lbl"); lbl.setAttribute("for", rid);
    var val = el("output", "play-val"); val.setAttribute("for", rid);
    var rng = el("input", "play-rng"); rng.type = "range"; rng.id = rid;
    row.appendChild(lbl); row.appendChild(val); box.appendChild(row);
    box.appendChild(rng);
    var out = el("div", "play-out"); out.setAttribute("aria-live", "polite"); box.appendChild(out);
    var note = el("p", "play-note"); box.appendChild(note);

    var render = null;
    if (w.type === "ride-split") {
      lbl.textContent = "Your ride fare";
      rng.min = "10"; rng.max = "100"; rng.step = "5"; rng.value = "25";
      note.textContent = "Built from Uber\u2019s 2025 ratios ($52.0B revenue, $5.6B operating profit on $193.5B bookings).";
      render = function () {
        var fare = +rng.value;
        var revR = 52.0 / 193.5, opR = 5.6 / 193.5, drvR = 1 - revR;
        var drv = Math.round(fare * drvR * 100) / 100;
        var prof = Math.round(fare * opR * 100) / 100;
        var cost = Math.round((fare - drv - prof) * 100) / 100;
        val.textContent = "$" + fare;
        out.innerHTML = "";
        var bar = el("div", "play-bar"); bar.setAttribute("aria-hidden", "true");
        var profPct = Math.max(4, +(opR * 100).toFixed(1));
        var drvPct = +(drvR * 100).toFixed(1);
        var costPct = +(100 - drvPct - profPct).toFixed(1);
        var s1 = el("i", "pb-drv"); s1.style.width = drvPct + "%";
        var s2 = el("i", "pb-cost"); s2.style.width = costPct + "%";
        var s3 = el("i", "pb-prof"); s3.style.width = profPct + "%";
        bar.appendChild(s1); bar.appendChild(s2); bar.appendChild(s3); out.appendChild(bar);
        var st = el("div", "play-stats");
        [
          ["Drivers & partners", moneyFmt(drv, true), "73.1%", "pb-drv"],
          ["Uber\u2019s costs", moneyFmt(cost, true), "24.0%", "pb-cost"],
          ["Uber keeps", moneyFmt(prof, true), "2.9%", "pb-prof"]
        ].forEach(function (x) {
          var c = el("div", "play-stat");
          var h = el("span", "ps-k"); var dot = el("i", "ps-dot " + x[3]); dot.setAttribute("aria-hidden", "true"); h.appendChild(dot); h.appendChild(document.createTextNode(x[0]));
          c.appendChild(h); c.appendChild(el("b", "ps-v", x[1])); c.appendChild(el("span", "ps-s", x[2])); st.appendChild(c);
        });
        out.appendChild(st);
      };
    } else if (w.type === "pe-compare") {
      lbl.textContent = "Palantir yearly profit growth";
      rng.min = "0"; rng.max = "50"; rng.step = "5"; rng.value = "20";
      note.textContent = "Illustrative math assuming a flat share price; Nov 27, 2026 P/E (Coca-Cola \u224829\u00d7, Palantir \u2248121\u00d7).";
      render = function () {
        var g = +rng.value, pe3 = 121 / Math.pow(1 + g / 100, 3);
        var catchYrs = g > 0 ? Math.ceil(Math.log(121 / 29) / Math.log(1 + g / 100)) + " yrs" : "Never at 0%";
        val.textContent = g + "% / yr";
        out.innerHTML = "";
        var bars = el("div", "play-bars");
        [
          ["Coca-Cola today", 29, Math.round(29 / 121 * 100), "pb-drv"],
          ["Palantir in 3 yrs", Math.round(pe3), Math.min(100, Math.round(pe3 / 121 * 100)), "pb-prof"]
        ].forEach(function (x) {
          var br = el("div", "pbar-row");
          var bh = el("div", "pbar-top"); bh.appendChild(el("span", null, x[0])); bh.appendChild(el("b", null, "\u2248" + x[1] + "\u00d7 P/E"));
          var tr = el("div", "pbar-tr"); tr.setAttribute("aria-hidden", "true"); var fl = el("i", x[3]); fl.style.width = Math.max(8, x[2]) + "%"; tr.appendChild(fl);
          br.appendChild(bh); br.appendChild(tr); bars.appendChild(br);
        });
        out.appendChild(bars);
        var st = el("div", "play-stats play-stats-2");
        [["Palantir P/E in 3 yrs", "\u2248" + Math.round(pe3) + "\u00d7", g === 0 ? "unchanged from \u2248121\u00d7" : "down from \u2248121\u00d7"], ["Time to match Coke (29\u00d7)", catchYrs, "if share price stays flat"]].forEach(function (x) {
          var c = el("div", "play-stat"); c.appendChild(el("span", "ps-k", x[0])); c.appendChild(el("b", "ps-v", x[1])); c.appendChild(el("span", "ps-s", x[2])); st.appendChild(c);
        });
        out.appendChild(st);
      };
    } else if (w.type === "grocery-cart") {
      lbl.textContent = "Year of Sam\u2019s shop";
      rng.min = "2000"; rng.max = "2026"; rng.step = "1"; rng.value = "2026";
      note.textContent = "Anchored to Sam\u2019s $100 cart in early 2021 (\u2248$128 in Oct 2026; roughly 2\u00d7 since 2000).";
      var pts = [[2000,64],[2005,73],[2010,81],[2015,89],[2020,98],[2021,100],[2022,111],[2023,116],[2024,120],[2025,124],[2026,128]];
      var cartAt = function (yr) {
        for (var k = 0; k < pts.length - 1; k++) {
          if (yr >= pts[k][0] && yr <= pts[k + 1][0]) {
            var t = (yr - pts[k][0]) / (pts[k + 1][0] - pts[k][0]);
            return Math.round(pts[k][1] + t * (pts[k + 1][1] - pts[k][1]));
          }
        }
        return 128;
      };
      render = function () {
        var yr = +rng.value, cost = cartAt(yr), buys = Math.round(100 / cost * 100), delta = cost - 100;
        val.textContent = String(yr);
        out.innerHTML = "";
        var tr = el("div", "pbar-tr"); tr.setAttribute("aria-hidden", "true");
        var fl = el("i", "pb-prof"); fl.style.width = Math.min(100, Math.round(cost / 128 * 100)) + "%"; tr.appendChild(fl);
        out.appendChild(tr);
        var st = el("div", "play-stats play-stats-2");
        [["Same cart receipt", "$" + cost, yr === 2021 ? "early 2021 baseline" : (delta >= 0 ? "+" + delta + "% vs 2021" : "\u2212" + Math.abs(delta) + "% vs 2021")], ["What $100 buys", buys + "%", "of the 2021 cart"]].forEach(function (x) {
          var c = el("div", "play-stat"); c.appendChild(el("span", "ps-k", x[0])); c.appendChild(el("b", "ps-v", x[1])); c.appendChild(el("span", "ps-s", x[2])); st.appendChild(c);
        });
        out.appendChild(st);
      };
    } else if (w.type === "mortgage-slider") {
      lbl.textContent = "30-year fixed rate";
      rng.min = "3.0"; rng.max = "8.5"; rng.step = "0.1"; rng.value = "7.3";
      note.textContent = "Diego\u2019s $300,000 30-year fixed loan (principal & interest only).";
      var pmtOf = function (rate) { var r = (rate / 100) / 12, n = 360; return 300000 * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1); };
      var basePmt = pmtOf(6.2);
      render = function () {
        var rate = +rng.value, pmt = pmtOf(rate), totInt = pmt * 360 - 300000, diff = Math.round(pmt - basePmt);
        val.textContent = rate.toFixed(1) + "%";
        out.innerHTML = "";
        var st = el("div", "play-stats");
        [
          ["Monthly bill", moneyFmt(pmt, false), "per month (P&I)"],
          ["30-yr interest", "$" + Math.round(totInt / 1000) + "k", "on top of $300k"],
          ["vs 6.2% rate", diff === 0 ? "$0" : (diff > 0 ? "+" : "\u2212") + "$" + Math.abs(diff), diff === 0 ? "same as a year ago" : (diff > 0 ? "/mo more" : "/mo less")]
        ].forEach(function (x) {
          var c = el("div", "play-stat"); c.appendChild(el("span", "ps-k", x[0])); c.appendChild(el("b", "ps-v", x[1])); c.appendChild(el("span", "ps-s", x[2])); st.appendChild(c);
        });
        out.appendChild(st);
      };
    }
    if (!render) return null;
    var tracked = false;
    rng.addEventListener("input", function () { render(); if (!tracked) { tracked = true; emitPulse("pulse widget", { book: b.id, widget: w.type }); } });
    render();
    return box;
  }
  function feynmanNode(b) {
    var pd = pedOf(b), fy = pd && pd.feynman; if (!fy) return null;
    var box = el("div", "feyn");
    box.appendChild(el("p", "feyn-k", "Explain it back"));
    box.appendChild(el("p", "feyn-q", fy.q));
    var bar = el("div", "feyn-bar");
    var btn = el("button", "rd-btn feyn-btn", "Reveal plain answer"); btn.type = "button"; btn.setAttribute("aria-expanded", "false");
    bar.appendChild(btn); box.appendChild(bar);
    var ans = el("div", "feyn-ans"); ans.hidden = true;
    ans.appendChild(el("p", "feyn-a", fy.a));
    var cp = el("button", "linkbtn feyn-copy", "Copy Q&A to share"); cp.type = "button";
    cp.onclick = function () {
      var base = location.href.replace(/[#?].*$/, "").replace(/pulse(\.html)?$/, "");
      var txt = fy.q + "\n\n" + fy.a + "\n\u2014 " + b.title + " (Pulse): " + base + "share/" + b.id + ".html";
      var done = function () { toast("Copied \u2014 ready to text a friend", 1800); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done, function () { fallbackCopy(txt) ? done() : toast(txt); });
      else fallbackCopy(txt) ? done() : toast(txt);
    };
    ans.appendChild(cp); box.appendChild(ans);
    var seen = false;
    btn.onclick = function () {
      var open = ans.hidden; ans.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
      btn.textContent = open ? "Hide answer" : "Reveal plain answer";
      if (open && !seen) { seen = true; emitPulse("pulse feynman", { book: b.id }); }
      requestAnimationFrame(function () {
        refreshMore();
        if (open) {
          var sc = box.closest(".pg-end");
          if (sc) {
            var sr = sc.getBoundingClientRect(), br = box.getBoundingClientRect();
            if (br.bottom > sr.bottom - 14) sc.scrollBy({ top: Math.min(br.bottom - sr.bottom + 24, br.top - sr.top - 10), behavior: reduce() ? "instant" : "smooth" });
          }
        }
      });
    };
    return box;
  }
  function renderWordsPane(b) {
    var host = $("askp-pane-words"), tab = $("askp-tab-words"); if (!host || !tab) return;
    host.innerHTML = "";
    var pd = pedOf(b), list = pd && pd.words;
    tab.textContent = list && list.length ? "Words (" + list.length + ")" : "Words";
    if (!list || !list.length) {
      var msg = PED ? "No glossary cards for this book yet \u2014 switch to Ask this book to search every page."
        : pedFailed ? "Plain-English words didn\u2019t load. Check your connection or switch to Ask this book."
        : "Loading plain-English words\u2026";
      host.appendChild(el("p", "askp-miss", msg));
      return;
    }
    var ul = el("ul", "wd-list");
    list.forEach(function (w) {
      var li = el("li", "wd-card");
      li.appendChild(el("span", "wd-t", w.t));
      li.appendChild(el("p", "wd-a", w.a));
      ul.appendChild(li);
    });
    host.appendChild(ul);
  }
  function renderPlayPane(b) {
    var host = $("askp-pane-play"), tab = $("askp-tab-play"); if (!host || !tab) return;
    host.innerHTML = "";
    var pw = playWidgetNode(b, "askp");
    tab.hidden = !pw;
    if (pw) host.appendChild(pw);
    else if (askTab === "play") setAskTab("words");
  }
  function setAskTab(next, opts) {
    if (next === "play" && $("askp-tab-play") && $("askp-tab-play").hidden) next = "words";
    askTab = next;
    [["words", "askp-tab-words", "askp-pane-words"], ["ask", "askp-tab-ask", "askp-pane-ask"], ["play", "askp-tab-play", "askp-pane-play"]].forEach(function (x) {
      var tb = $(x[1]), pn = $(x[2]); if (!tb || !pn) return;
      var on = x[0] === next;
      tb.setAttribute("aria-selected", String(on));
      tb.tabIndex = on ? 0 : -1;
      pn.hidden = !on;
    });
    if (opts && opts.focusInput && next === "ask" && !$("rd-askp").hidden && !touch && window.matchMedia && matchMedia("(hover:hover) and (pointer:fine)").matches) {
      setTimeout(function () { $("askp-in").focus({ preventScroll: true }); }, 30);
    }
  }
  function hydratePed(b) {
    renderWordsPane(b);
    renderPlayPane(b);
    if (cur === b) renderSide(b, idx);
    var endPg = document.querySelector("#page .pg-end");
    if (endPg && cur === b) {
      var anchor = endPg.querySelector(".end-skipped") || endPg.querySelector(".end-res") || endPg.querySelector(".end-count") || endPg.querySelector(".g-kicker");
      if (anchor && !endPg.querySelector(".feyn")) {
        var fy = feynmanNode(b);
        if (fy) { anchor.insertAdjacentElement("afterend", fy); anchor = fy; }
      } else if (endPg.querySelector(".feyn")) {
        anchor = endPg.querySelector(".feyn");
      }
      if (anchor && !endPg.querySelector(".play-box")) {
        var pw = playWidgetNode(b, "end");
        if (pw) anchor.insertAdjacentElement("afterend", pw);
      }
      var brEl = endPg.querySelector(".end-bridge");
      if (brEl && brEl.dataset.nextId) {
        var nb = find(brEl.dataset.nextId), bt = bridgeText(b, nb);
        if (bt) { brEl.textContent = bt; brEl.hidden = false; }
      }
      requestAnimationFrame(refreshMore);
    }
  }
  function askLib(hits, heading, extraNote) {
    var o = $("askp-out"); o.innerHTML = "";
    o.appendChild(el("p", "askp-lead", heading || "From another book:"));
    var ul = el("ul", "askp-lines askp-lib");
    hits.forEach(function (h) {
      var li = el("li"); li.appendChild(el("span", "askp-q", h.t));
      if (h.b.id === "where-the-money-goes" && /\$14\.26|\$3\.83|\$0\.41|average|fare|trip/i.test(h.t)) {
        li.appendChild(el("span", "askp-ctx", "Historic 2025 company average, not a live fare estimate."));
      }
      var same = cur && h.b.id === cur.id;
      var a = el("a", "askp-from", (same ? "Jump to " : "From " + h.b.title + " · ") + (h.i === 0 ? "Summary" : "page " + h.i) + " →");
      a.href = "#book/" + h.b.id + "/" + (h.i + 1);
      a.addEventListener("click", function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); toggleAsk(false); if (same) { essMode = false; go(h.i); } else { history.replaceState(history.state, "", a.getAttribute("href")); route(); } });
      li.appendChild(a); ul.appendChild(li);
    });
    o.appendChild(ul);
    if (extraNote) o.appendChild(extraNote);
  }
  function bookHits(b, qs) {
    var all = [], coreN = qs.filter(function (q) { return q.w === 2; }).length, minM = coreN >= 2 ? Math.max(2, Math.ceil(coreN * 0.6)) : 1;
    var sc = function (l) { var r = lineMatch(l, qs); return r.m >= minM ? r.s : 0; };
    b.pages.forEach(function (pg, k) {
      if (pg.takeaway) { var s = sc(pg.takeaway); if (s >= 2) all.push({ t: snip(pg.takeaway), s: s + 0.4, b: b, i: k + 1 }); }
      pageLines(b, k + 1).forEach(function (l) { if (l.length < 24 || isHeading(l)) return; var s = sc(l); if (s >= 2) all.push({ t: snip(l), s: s, b: b, i: k + 1 }); });
    });
    b.gist.forEach(function (l) { var s = sc(l); if (s >= 2) all.push({ t: snip(l), s: s + 0.1, b: b, i: 0 }); });
    all.sort(function (a, c) { return c.s - a.s || a.t.length - c.t.length; });
    var out = [], seen = {};
    all.forEach(function (c) { var key = c.i; if (out.length >= 2 || seen[key]) return; seen[key] = 1; out.push(c); });
    return out;
  }
  function wordHits(b, qs) {
    var pd = pedOf(b), list = pd && pd.words; if (!list || !list.length) return [];
    var core = qs.filter(function (q) { return q.w === 2; }).map(function (q) { return q.t; });
    if (!core.length) return [];
    var scored = [];
    list.forEach(function (w) {
      var tw = words(w.t).map(stem), aw = words(w.a).map(stem);
      var titleHit = core.filter(function (c) { return tw.some(function (x) { return x === c || (c.length >= 4 && x.indexOf(c) === 0); }); }).length;
      var bodyHit = core.filter(function (c) { return aw.some(function (x) { return x === c; }); }).length;
      if (titleHit > 0) scored.push({ w: w, s: titleHit * 10 + bodyHit });
    });
    scored.sort(function (a, c) { return c.s - a.s; });
    return scored.slice(0, 2).map(function (x) { return x.w; });
  }
  function tokenDisambig(b, q) {
    if (!/\btoken/i.test(q)) return null;
    var otherId = b.id === "tokenization" ? "ai-basics" : "tokenization";
    var other = find(otherId); if (!other) return null;
    var box = el("div", "askp-dis");
    box.appendChild(el("span", "askp-dis-k", "Two meanings of “token”: "));
    var a = el("a", "askp-from", otherId === "ai-basics" ? "Text in AI (AI Basics) →" : "Ownership of a fund (Tokenized Funds) →");
    a.href = "#book/" + otherId + "/1";
    a.addEventListener("click", function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); toggleAsk(false); history.replaceState(history.state, "", a.getAttribute("href")); route(); });
    box.appendChild(a);
    return box;
  }
  /* nothing in the library: say so plainly and point back to plain-English words (never an invented answer or external detour) */
  function askOutside() {
    var o = $("askp-out"); o.innerHTML = "";
    o.appendChild(el("p", "askp-miss", "Nothing in the library answers that yet, and I won\u2019t guess."));
    var b = el("button", "rd-btn askp-trywd", "See plain-English words for this book");
    b.type = "button"; b.onclick = function () { setAskTab("words"); };
    o.appendChild(b);
  }
  function askPage(q) {
    q = (q || "").trim(); if (!q || !cur) return;
    var b = cur, i = idx;
    askRender("Looking…", []);
    Promise.all([loadText(), loadPed().catch(function () { return null; })]).then(function () {
      if (cur !== b || idx !== i) return;
      var qs = expand(q); if (!qs.length) { askRender("", [], "", "Try a few more words, like “who pays?” or “what is a token?”"); return; }
      var dis = tokenDisambig(b, q);
      // 1. Exact glossary match in CURRENT book first!
      var wh = wordHits(b, qs);
      if (wh.length) {
        var o = $("askp-out"); o.innerHTML = "";
        o.appendChild(el("p", "askp-lead", "In this book\u2019s Words (" + b.title + "):"));
        var ul = el("ul", "askp-lines");
        wh.forEach(function (w) { var li = el("li"); li.appendChild(el("b", null, w.t + ": ")); li.appendChild(document.createTextNode(w.a)); ul.appendChild(li); });
        o.appendChild(ul);
        var bh0 = bookHits(b, qs);
        if (bh0.length) {
          var jmp = el("a", "askp-from", "See it in " + b.title + " · " + (bh0[0].i === 0 ? "Summary" : "page " + bh0[0].i) + " →");
          jmp.href = "#book/" + b.id + "/" + (bh0[0].i + 1);
          jmp.addEventListener("click", function (e) { e.preventDefault(); toggleAsk(false); essMode = false; go(bh0[0].i); });
          o.appendChild(jmp);
        }
        if (dis) o.appendChild(dis);
        return;
      }
      // 2. Current page lines + takeaway
      var curPg = i > 0 && i <= b.pages.length ? b.pages[i - 1] : null;
      var cand = pageLines(b, i).filter(function (l) { return !isHeading(l); }).map(function (l) { return { l: l, s: lineScore(l, qs), g: false }; });
      if (curPg && curPg.takeaway) cand.push({ l: curPg.takeaway, s: lineScore(curPg.takeaway, qs) + 0.5, g: false });
      var best = cand.filter(function (c) { return c.s >= 2; }).sort(function (a, c) { return c.s - a.s; });
      var need = qs.filter(function (x) { return x.w === 2; }).length > 1 ? 4 : 2;
      var hit = best.filter(function (c) { return c.s >= Math.min(need, best.length ? best[0].s : need); }).slice(0, 3);
      if (hit.length) { askRender("From this page:", hit, ""); if (dis) $("askp-out").appendChild(dis); return; }
      // 3. Other pages in THIS book before searching other books!
      var bh = bookHits(b, qs);
      if (bh.length) { askLib(bh, "Elsewhere in " + b.title + ":", dis); return; }
      // 4. Other books in the library (clearly labeled)
      var lh = libHits(qs);
      if (lh.length) { askLib(lh, "From another book:", dis); return; }
      askOutside();
    }).catch(function () { askRender("", [], "", "The page text didn’t load. Check your connection and try again."); });
  }
  function explainSimply() {
    if (!cur) return; var b = cur, i = idx;
    loadText().then(function () {
      if (cur !== b || idx !== i) return;
      if (i === 0 || i >= pages(b).length) { askRender("In short:", [tagline(b)].concat(b.gist), ""); return; }
      var pg = b.pages[i - 1], tq = expand(pg.title + " " + (pg.takeaway || ""));
      var lines = pageLines(b, i).map(function (l, k) { return { l: l, s: lineScore(l, tq), k: k }; }).filter(function (c) { return c.s > 0 && c.l.length > 24 && !isHeading(c.l); })
        .sort(function (a, c) { return c.s - a.s || a.k - c.k; }).slice(0, 2).sort(function (a, c) { return a.k - c.k; }).map(function (c) { return c.l; });
      askRender("In short:", (pg.takeaway ? [pg.takeaway] : []).concat(lines), pg.takeaway ? "The first line is this page’s takeaway; the rest are quoted from the page." : "");
    }).catch(function () { askRender("", [], "", "The page text didn’t load. Check your connection and try again."); });
  }
  function toggleAsk(on) {
    var p = $("rd-askp"); on = on == null ? p.hidden : on;
    p.hidden = !on; $("rd-ask").setAttribute("aria-expanded", String(on));
    if (on) {
      var b = cur;
      loadText().catch(function () {});
      askReset();
      if (b) {
        renderWordsPane(b);
        renderPlayPane(b);
        setAskTab("words");
        if (kbdNav && $("askp-tab-words")) setTimeout(function () { if (!$("rd-askp").hidden) $("askp-tab-words").focus({ preventScroll: true }); }, 20);
        loadPed().then(function () { if (cur === b && !$("rd-askp").hidden) { renderWordsPane(b); renderPlayPane(b); } }, function () { if (cur === b && !$("rd-askp").hidden) renderWordsPane(b); });
      }
    } else $("rd-ask").focus({ preventScroll: true });
  }
  var zoomFrom = null, askBlurAt = 0;
  function zoom(p, b) {
    var z = $("zoom"), img = $("zoom-img"); img.src = ver(p.file); img.alt = "Sketch page from " + b.title + ": " + sent(p.title) + " " + sent(tagline(b));
    zoomFrom = document.activeElement;
    z.hidden = false; z.classList.remove("big"); z.scrollTop = 0; z.scrollLeft = 0; $("zoom-x").focus();
  }
  function unzoom() { $("zoom").hidden = true; if (zoomFrom && zoomFrom.focus) zoomFrom.focus(); }
  function share() {
    var n = Math.min(idx + 1, pages(cur).length);
    var base = location.href.replace(/[#?].*$/, "").replace(/pulse(\.html)?$/, "");
    var url = base + "share/" + cur.id + ".html" + (n > 1 ? "?p=" + n : "");
    var lbl = n <= 1 ? "the summary" : "page " + (n - 1);
    var done = function () { toast("Link copied — opens on " + lbl); };
    if (navigator.share && touch) { navigator.share({ title: cur.title + " — Pulse", text: tagline(cur), url: url }).catch(function () {}); return; }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(done, function () { fallbackCopy(url) ? done() : toast(url); });
    else fallbackCopy(url) ? done() : toast(url);
  }
  function fallbackCopy(t) { try { var ta = el("textarea"); ta.value = t; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); var ok = document.execCommand("copy"); ta.remove(); return ok; } catch (e) { return false; } }

  var pendingSub = "";
  function route() {
    var h = location.hash;
    if (document.body.classList.contains("searching") && (h || libSlug)) { clearQuery(); closeSearch(); }
    if (h === "#topics") { history.replaceState(null, "", location.pathname + location.search); h = ""; } // the old Topics view is now the home rows
    if (h === "#year") {
      featTab = "best"; yearHandled = false;
      if (libSlug) { libSlug = ""; tSub = "All"; }
      if (cur) { var wy = cur; hideReader(wy); } else renderLib();
      return;
    }
    var m = h.match(/^#book\/([a-z0-9-]+)(?:\/(\d+))?/);
    if (m && moved(m[1])) {
      var mv = moved(m[1]), to = mv.to && find(mv.to);
      if (to) { history.replaceState(history.state, "", "#book/" + to.id + "/1"); open(to.id, 1); toast("\u201c" + mv.was + "\u201d is now part of \u201c" + to.title + "\u201d", 3200); }
      else { history.replaceState(null, "", location.pathname + location.search); if (cur) close(); toast("\u201c" + mv.was + "\u201d has been retired for now. It will return in a new version.", 3600); }
      return;
    }
    if (m) {
      if (!find(m[1]) && !lib._full) { loadFull().then(route, function () {}); return; } // maybe a retired id: library.json knows
      if (!open(m[1], +m[2] || 1)) { history.replaceState(null, "", location.pathname + location.search); if (cur) close(); toast("That book isn\u2019t on the shelf"); }
      return;
    }
    var s = h.match(/^#shelf\/([a-z0-9-]+)/), want = s ? s[1] : "";
    if (want && !TOPICS.some(function (t) { return t.slug === want; })) { history.replaceState(null, "", location.pathname + location.search); want = ""; toast("That shelf isn\u2019t here"); }
    var changed = want !== libSlug;
    if (changed) { cancelRestore(); libSlug = want; tSub = pendingSub || "All"; pendingSub = ""; if (want) emitPulse("pulse shelf", { shelf: want }); }
    else if (pendingSub) { tSub = pendingSub; pendingSub = ""; renderLib(); }
    if (cur) { var was = cur; withVT($("book"), dstOf(was), function () { if (changed) libY = 0; hideReader(was); }); }
    else if (changed) { renderLib(); jump(0); }
  }

  /* back-to-top pill: library view only, after about 1.5 screens of scrolling */
  var topTick = false;
  function onScrollTop() {
    var b = $("totop"); if (!b) return;
    if (!cur && !document.body.classList.contains("reading")) libY = window.pageYOffset || 0; /* remember where the library is scrolled, for the way back */
    var show = !cur && !document.body.classList.contains("reading") && $("saved").hidden && (window.pageYOffset || 0) > innerHeight * 1.5;
    if (show !== !b.hidden) { if (show) { b.hidden = false; requestAnimationFrame(function () { b.classList.add("on"); }); } else { b.classList.remove("on"); b.hidden = true; } }
  }
  function wire() {
    addEventListener("scroll", function () { if (!topTick) { topTick = true; requestAnimationFrame(function () { topTick = false; onScrollTop(); }); } }, { passive: true });
    addEventListener("resize", onScrollTop);
    $("totop").onclick = function () { window.scrollTo({ top: 0, behavior: reduce() ? "instant" : "smooth" }); };
    $("rd-prev").onclick = function () { turn(-1); };
    $("rd-next").onclick = function () { turn(1); };
    (function () { // phones: arrows sit in the counter row under the card, never over card text; desktop keeps them beside the book
      var mq = matchMedia("(max-width: 640px)"), pv = $("rd-prev"), nx = $("rd-next"), wrap = $("rd-bookwrap") || $("rd-stage"), bk = $("book"), row = document.querySelector(".rd-foot");
      function place() { if (mq.matches) { row.appendChild(pv); row.appendChild(nx); row.classList.add("has-nav"); } else { wrap.insertBefore(pv, bk); wrap.appendChild(nx); row.classList.remove("has-nav"); } }
      place(); if (mq.addEventListener) mq.addEventListener("change", place); else mq.addListener(place);
    })();
    if ($("rd-count")) $("rd-count").onclick = function () { toggleToc(); };
    if ($("toc-x")) $("toc-x").onclick = function () { toggleToc(false); };
    if ($("rd-notes")) $("rd-notes").onclick = function () { ls(LS.notes, !notesOn()); syncReaderPrefs(); };
    if ($("rd-paper")) $("rd-paper").onclick = function () { ls(LS.warm, !warmOn()); syncReaderPrefs(); toast(warmOn() ? "Warm paper on" : "Neutral paper"); };
    $("rd-close").onclick = close;
    $("rd-stage").addEventListener("click", function (e) { if (e.target === $("rd-stage") || e.target === $("rd-bookwrap")) close(); });
    $("reader").addEventListener("click", function (e) { if (e.target === $("reader")) close(); });
    var syncSound = function () { $("rd-sound").setAttribute("aria-pressed", String(soundOn())); };
    syncSound();
    $("rd-sound").onclick = function () { ls(LS.sound, !soundOn()); syncSound(); toast(soundOn() ? "Page-turn sound on" : "Sound off"); if (soundOn()) rustle(); };
    $("rd-bm").onclick = function () {
      if (turning) finishTurn();
      if (!cur) return;
      var on = isSaved(cur.id, idx + 1);
      setSaved(cur.id, idx + 1, !on);
      if (on) toast("Removed from Saved"); else { emitPulse("pulse save", { book: cur.id, page: idx }); toast("Saved", 1400); haptic(); var bm = $("rd-bm"); bm.classList.remove("pop"); void bm.offsetWidth; bm.classList.add("pop"); }
      paint();
    };
    $("rd-share").onclick = function () { if (turning) finishTurn(); share(); };
    $("rd-ask").onclick = function () { toggleAsk(); };
    $("askp-x").onclick = function () { toggleAsk(false); };
    [["askp-tab-words", "words"], ["askp-tab-ask", "ask"], ["askp-tab-play", "play"]].forEach(function (x) {
      var b = $(x[0]); if (b) b.onclick = function () { setAskTab(x[1], { focusInput: x[1] === "ask" }); };
    });
    if ($("askp-tabs")) $("askp-tabs").addEventListener("keydown", function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "Home" && e.key !== "End") return;
      var vis = [].slice.call($("askp-tabs").querySelectorAll(".askp-tab")).filter(function (t) { return !t.hidden; });
      var i = vis.indexOf(document.activeElement); if (i < 0) return;
      e.preventDefault(); e.stopPropagation();
      var ni = e.key === "Home" ? 0 : e.key === "End" ? vis.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + vis.length) % vis.length;
      var idMap = { "askp-tab-words": "words", "askp-tab-ask": "ask", "askp-tab-play": "play" };
      setAskTab(idMap[vis[ni].id] || "words", { focusInput: false });
      vis[ni].focus();
    });
    $("askp-form").onsubmit = function (e) { e.preventDefault(); askPage($("askp-in").value); dismissKbd($("askp-in")); };
    /* phones: tapping Ask (or Explain simply) blurs the box first, the keyboard drops, the sheet slides down and the click
       used to land on the page image underneath (full-page zoom, question never asked). Keep focus on pointerdown so the
       click lands on the button, and remember the blur so a stray click on the page is ignored. */
    [].forEach.call(document.querySelectorAll("#askp-form button[type=submit], #askp-simple"), function (x) { x.addEventListener("pointerdown", function (e) { if (document.activeElement === $("askp-in")) e.preventDefault(); }); });
    $("askp-in").addEventListener("blur", function () { askBlurAt = Date.now(); });
    $("askp-simple").onclick = explainSimply;
    $("askp-in").addEventListener("keydown", function (e) { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); toggleAsk(false); } });
    $("rd-take-copy").onclick = function () {
      if (turning) finishTurn();
      if (!cur) return;
      var n = Math.min(idx + 1, pages(cur).length), base = location.href.replace(/[#?].*$/, "").replace(/pulse(\.html)?$/, "");
      var t = $("rd-take-t").textContent + " — " + cur.title + ", Pulse: " + base + "share/" + cur.id + ".html?p=" + n;
      var done = function () { toast("Takeaway + link copied", 1600); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, function () { fallbackCopy(t) ? done() : toast(t); });
      else fallbackCopy(t) ? done() : toast(t);
    };
    $("zoom-x").onclick = unzoom;
    $("zoom").onclick = function (e) {
      if (e.target.id === "zoom-img") {
        var z = $("zoom"), im = $("zoom-img"), r = im.getBoundingClientRect();
        var rx = r.width ? Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) : 0.5;
        var ry = r.height ? Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) : 0.5;
        var big = z.classList.toggle("big");
        if (big) requestAnimationFrame(function () {
          z.scrollLeft = Math.max(0, Math.round(im.offsetWidth * rx - z.clientWidth / 2));
          z.scrollTop = Math.max(0, Math.round(im.offsetHeight * ry - z.clientHeight / 2));
        });
      } else if (e.target.id === "zoom") unzoom();
    };
    $("saved-btn").onclick = openSaved;
    $("saved-x").onclick = function () { closeSaved(); };
    $("saved").onclick = function (e) { if (e.target.id === "saved") closeSaved(); };
    window.addEventListener("keydown", function (e) {
      if ((e.key === "Escape" || e.key === "Esc") && !cur && $("saved").hidden && $("zoom").hidden && document.body.classList.contains("searching")) {
        e.preventDefault(); e.stopImmediatePropagation();
        blurSearch(); clearQuery(); closeSearch();
      }
    }, true);
    document.addEventListener("keydown", function (e) {
      if (!$("saved").hidden) {
        if (e.key === "Escape") { e.preventDefault(); closeSaved(); }
        else if (e.key === "Tab") { var f = [].slice.call($("saved").querySelectorAll("button,a[href]")), a = f[0], z = f[f.length - 1];
          if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
        return;
      }
      if (cur && e.key === "Tab" && $("zoom").hidden) { // keep focus inside the reader (including summary, Ask input & sliders)
        var f = [].slice.call($("reader").querySelectorAll('button:not([disabled]):not([tabindex="-1"]),a[href]:not([tabindex="-1"]),summary,input:not([disabled]):not([tabindex="-1"])')).filter(function (x) { return x.offsetParent; });
        if (!f.length) return; var a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
        return;
      }
      if (cur && e.key === "Escape" && $("zoom").hidden) { e.preventDefault(); if ($("rd-toc") && !$("rd-toc").hidden) toggleToc(false); else if (!$("rd-askp").hidden) toggleAsk(false); else close(); return; }
      if (!cur && e.key === "Escape" && document.body.classList.contains("searching")) {
        e.preventDefault(); clearQuery(); closeSearch(); blurSearch(); return;
      }
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (!$("zoom").hidden) {
        if (e.key === "Escape" || e.key === "z" || e.key === "Z") { e.preventDefault(); unzoom(); }
        else if (e.key === "Tab") { e.preventDefault(); $("zoom-x").focus(); }
        return;
      }
      if (!cur) return;
      if (e.key === "ArrowRight") turn(1);
      else if (e.key === "ArrowLeft") turn(-1);
      else if (e.key === "Home") { e.preventDefault(); go(0); }
      else if (e.key === "End") { e.preventDefault(); go(pages(cur).length - 1); }
      else if (e.key === "Escape") { if (!$("rd-askp").hidden) toggleAsk(false); else close(); }
      else if ((e.key === "z" || e.key === "Z")) { if (turning) finishTurn(); if (cur && idx > 0 && idx < pages(cur).length) zoom(cur.pages[idx - 1], cur); }
      else if (e.key === "b" || e.key === "B") $("rd-bm").click();
      else if (e.key === "a" || e.key === "A") { e.preventDefault(); toggleAsk(); }
    });
    var sx = null, sy = null, sEl = null, sTop = 0, sAbort = false;
    $("rd-stage").addEventListener("touchstart", function (e) {
      if (e.touches.length > 1) { sx = null; sAbort = true; return; }
      if (e.target && e.target.closest && e.target.closest("input, .play-box, .feyn, .pg-quiz, .rd-toc")) { sx = null; sAbort = true; return; }
      var x = e.touches[0].clientX;
      if (x < 24 || x > innerWidth - 24) { sx = null; sAbort = true; return; }
      sx = x; sy = e.touches[0].clientY; sAbort = false;
      sEl = e.target && e.target.closest ? e.target.closest(".pg-scroll, .g-scroll, .pg-end") : null;
      sTop = sEl ? sEl.scrollTop : 0;
    }, { passive: true });
    $("rd-stage").addEventListener("touchcancel", function () { sx = null; sAbort = true; }, { passive: true });
    $("rd-stage").addEventListener("touchend", function (e) {
      if (sx == null || sAbort) { sx = null; return; }
      if (sEl && Math.abs(sEl.scrollTop - sTop) > 4) { sx = null; return; }
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 2.2 && Math.abs(dy) < 42) {
        var dir = dx < 0 ? 1 : -1;
        if (!(idx === 0 && dir < 0)) turn(dir);
      }
      sx = null;
    }, { passive: true });
    $("lib-ask").onsubmit = function (e) { e.preventDefault(); ask($("ask-input").value); dismissKbd($("ask-input")); };
    $("ask-input").addEventListener("pointerdown", function () { searchClosedAt = 0; }, { passive: true });
    $("ask-input").addEventListener("click", function () { searchClosedAt = 0; openSearch(); });
    $("ask-input").addEventListener("focus", function () { if (Date.now() - searchClosedAt < 80) { this.blur(); return; } openSearch(); });
    $("ask-clear").onclick = function () { clearQuery(); renderResults(); $("ask-input").focus(); };
    if ($("ask-cancel")) $("ask-cancel").onclick = function () { clearQuery(); closeSearch(); blurSearch(); };
    $("ask-input").addEventListener("input", function () {
      var v = this.value; clearTimeout(searchDeb); syncClear();
      if (!document.body.classList.contains("searching")) return;
      if (!v.trim()) { query = ""; renderResults(); return; }
      searchDeb = setTimeout(function () { if (document.body.classList.contains("searching") && v.trim().length >= 2) ask(v); }, 180);
    });
    // close the search sheet when tapping empty background or empty whitespace inside #lib-results (never during touch-scroll, #ask-hint / detached clicks, or a tap that began in #lib-bar before hero collapse)
    var sDown = null;
    document.addEventListener("pointerdown", function (e) {
      sDown = { x: e.clientX, y: e.clientY, inBar: !!(e.target && e.target.closest && e.target.closest("#lib-bar, #ask-hint, .cur-q")) };
    }, { passive: true, capture: true });
    document.addEventListener("click", function (e) {
      if (!document.body.classList.contains("searching") || !$("reader").hidden || !$("saved").hidden) return;
      if (!e.target || !e.target.isConnected) return;
      if (sDown && (sDown.inBar || Math.hypot(e.clientX - sDown.x, e.clientY - sDown.y) > 8)) return;
      if (e.target.closest && e.target.closest("#lib-bar, #ask-hint, .cur-q, #lib-results a, #lib-results button, #lib-results input, .res, .best, .nores")) return;
      blurSearch(); clearQuery(); closeSearch();
    });
    if (window.visualViewport) visualViewport.addEventListener("resize", fitResults);
    document.addEventListener("keydown", function (e) {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || !$("reader").hidden || !$("saved").hidden) return;
      var a = document.activeElement; if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.isContentEditable)) return;
      e.preventDefault();
      var inp = $("ask-input");
      inp.focus();
      setTimeout(function () { if (inp.value === "/") { inp.value = ""; syncClear(); } }, 0);
    });
    window.addEventListener("hashchange", route);
    window.addEventListener("popstate", function (e) { if (e.state && e.state.pulseShelf) route(); });
    var rt = 0;
    window.addEventListener("resize", function () {
      if (!cur) return;
      clearTimeout(rt);
      rt = setTimeout(function () {
        if (!cur) return;
        syncReaderPrefs();
        requestAnimationFrame(refreshMore);
      }, 120);
    }, { passive: true });
  }
  /* the full books (pages, recaps, sources, page words) load after the shelf has painted */
  var fullP = null;
  function loadFull() {
    if (!fullP) fullP = fetch("data/library.json?v=" + ASSET_V, { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (d) {
        var byId = {}; d.books.forEach(function (x) { byId[x.id] = x; });
        lib.books.forEach(function (b) { var x = byId[b.id]; if (!x) return; ["pages", "recap", "recap_pages", "sources", "gist_lead", "gist", "palette", "story", "essentials"].forEach(function (k) { if (x[k] != null) b[k] = x[k]; }); b._ix = null; b._rw = null; });
        lib.moved = d.moved; lib._full = true; lib._df = null; VOC = null;
        return lib;
      })
      .catch(function (e) { fullP = null; throw e; });
    return fullP;
  }
  fetch("data/shelf.json?v=" + ASSET_V, { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(function (d) {
      TOPICS = d.topics || []; TOPICS.forEach(function (t) { TOP[t.name] = t; });
      lib = { books: d.books.filter(function (b) { if (TOP[b.topic]) return true; console.error("Pulse: \u201c" + b.id + "\u201d is on an unknown shelf (" + b.topic + "), so it is not shown"); return false; }),
        path: d.path || [], popular: d.popular || [], questions: d.questions || [], updated: d.updated };
      wire(); wireTips(); wireKbdDismiss(); savedBadge(); heroMeta(); rotateHints(); initPulseReel();
      // on Pulse, the site nav scrolls naturally so .lib-bar pins cleanly at top:0 (reclaiming 60px on phones)
      document.documentElement.style.setProperty("--nav-h", "0px");
      var s = location.hash.match(/^#shelf\/([a-z0-9-]+)/); libSlug = s && TOPICS.some(function (t) { return t.slug === s[1]; }) ? s[1] : "";
      renderLib();
      if (location.hash && !/^#shelf\//.test(location.hash) || (s && !libSlug)) route();
      var idle = window.requestIdleCallback || function (f) { setTimeout(f, 400); };
      idle(function () { loadFull().catch(function (e) { console.error("Pulse: books failed to load", e); }); loadPed().catch(function () {}); }, { timeout: 1500 });
    })
    .catch(function (e) { console.error("Pulse: library failed to load", e); $("shelves").innerHTML = '<p class="lib-loading">The library didn\u2019t load. Refresh to try again.</p>'; });
})();
