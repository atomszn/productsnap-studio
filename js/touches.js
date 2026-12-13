/* Small touches that remove friction, on every page:
   - a paper-plane "back to top" that shows up once you've scrolled a while
   - a reading-progress line on the case studies
   - a "you landed here" glow when a chip jumps you to a card
   - "Ask the studio" on the homepage: answers pulled from this site, nothing invented */
(function () {
  "use strict";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)");
  function still() { return reduce && reduce.matches; }
  function ready(fn) { if (document.readyState !== "loading") fn(); else document.addEventListener("DOMContentLoaded", fn); }

  ready(function () {
    /* ---------- back to top ---------- */
    var top = document.getElementById("totop") ? null : document.createElement("button"); /* Pulse has its own */
    if (top) { top.type = "button"; top.className = "ps-totop"; top.setAttribute("aria-label", "Back to top");
    top.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3 3 10.5l7 2.6L12.8 21z"/><path d="m21 3-11 10.1"/></svg><span class="ps-totop-l" aria-hidden="true">top</span>';
    document.body.appendChild(top); }
    var shown = false;
    function onScroll() {
      var want = scrollY > innerHeight * 1.2 && !document.body.classList.contains("reading");
      if (top && want !== shown) { shown = want; top.classList.toggle("is-on", want); }
      if (bar) {
        var h = document.documentElement.scrollHeight - innerHeight;
        bar.style.transform = "scaleX(" + (h > 0 ? Math.min(1, scrollY / h) : 0) + ")";
      }
    }
    if (top) top.addEventListener("click", function () {
      if (!still()) { top.classList.add("is-flying"); setTimeout(function () { top.classList.remove("is-flying"); }, 900); }
      scrollTo({ top: 0, behavior: still() ? "auto" : "smooth" });
      var skip = document.getElementById("main") || document.querySelector("main");
      if (skip) { skip.setAttribute("tabindex", "-1"); skip.focus({ preventScroll: true }); }
    });

    /* ---------- reading progress (case studies only, tinted to project accent) ---------- */
    var bar = null;
    var csMain = document.querySelector("main.build, main.cs");
    if (document.querySelector(".build-notes section, .cs-sec")) {
      bar = document.createElement("div"); bar.className = "read-bar"; bar.setAttribute("aria-hidden", "true");
      if (csMain) {
        var csStyle = getComputedStyle(csMain);
        var pjColor = csStyle.getPropertyValue("--tone").trim() || csStyle.getPropertyValue("--pj").trim();
        if (pjColor) bar.style.setProperty("--read-c", pjColor);
      }
      document.body.appendChild(bar);
    }
    addEventListener("scroll", onScroll, { passive: true }); onScroll();

    /* ---------- Ticker Terminal interactive regime inspector ---------- */
    var sim = document.querySelector(".tt-sim");
    if (sim) initRegimeSim(sim);

    /* ---------- "What I said no to" red-pen strike-through reveal ---------- */
    var cuts = document.querySelectorAll(".cs-cuts");
    if (cuts.length && !still() && "IntersectionObserver" in window) {
      cuts.forEach(function (sec) {
        if (sec.getBoundingClientRect().top < innerHeight * 0.9) {
          sec.classList.add("is-cut");
        } else {
          sec.classList.add("is-armed");
          var cio = new IntersectionObserver(function (es) {
            es.forEach(function (e) {
              if (e.isIntersecting) {
                sec.classList.add("is-cut");
                cio.unobserve(sec);
              }
            });
          }, { threshold: 0.12 });
          cio.observe(sec);
        }
      });
    } else if (cuts.length) {
      cuts.forEach(function (sec) { sec.classList.add("is-cut"); });
    }

    /* ---------- landed glow ---------- */
    function land() {
      var id = decodeURIComponent(location.hash.slice(1)); if (!id) return;
      var t = document.getElementById(id); if (!t || !/^idea-/.test(id)) return;
      t.classList.remove("is-landed"); void t.offsetWidth; t.classList.add("is-landed");
      setTimeout(function () { t.classList.remove("is-landed"); }, 1600);
    }
    addEventListener("hashchange", land); land();

    /* ---------- Ask the studio ---------- */
    var ask = document.getElementById("ask-form"); if (ask) initAsk(ask);

    /* ---------- 5-Second Native Micro-Demos on the Studio Wall ---------- */
    initStudioDemos();

    /* ---------- Start-Here Pulse Shelf Peek ---------- */
    initBookPeek();

    /* ---------- Interactive Atom Ink-Stamp Margin Notes ---------- */
    initAtomStamps();
  });

  function initStudioDemos() {
    /* 1) Ticker Terminal compact posture toggle */
    var tt = document.querySelector('[data-demo="tt"]');
    if (tt) {
      var TT_COPY = {
        deploy: { lead: "Health 64+ (3 closes)", text: "Full core risk allocation \u2014 constructive tape, calm credit & volatility." },
        hold: { lead: "Health 40\u201364", text: "Core stocks + cash buffer. 4-pt hysteresis stops daily whipsaw." },
        cash: { lead: "Health \u226440 or Hard Override", text: "Protect capital first \u2014 defensive posture on credit or fear-curve stress." }
      };
      var ttRead = tt.querySelector(".demo-tt-read");
      var ttBtns = tt.querySelectorAll("[data-tt-pick]");
      ttBtns.forEach(function (btn) {
        btn.addEventListener("click", function () {
          var key = btn.getAttribute("data-tt-pick"), d = TT_COPY[key];
          if (!d) return;
          tt.setAttribute("data-regime", key);
          ttBtns.forEach(function (b) { b.setAttribute("aria-pressed", b === btn ? "true" : "false"); });
          if (ttRead) {
            ttRead.innerHTML = "";
            var b = document.createElement("b"); b.textContent = d.lead;
            ttRead.appendChild(b);
            ttRead.appendChild(document.createTextNode(" \u00b7 " + d.text));
          }
        });
      });
    }

    /* 2) ProductSnap tappable mini flashcard flip */
    var ps = document.querySelector('[data-demo="ps"]');
    if (ps) {
      var card = ps.querySelector(".demo-ps-card");
      var front = ps.querySelector("[data-ps-front]");
      var back = ps.querySelector("[data-ps-back]");
      var cue = ps.querySelector("[data-ps-cue]");
      if (card && front && back) {
        card.addEventListener("click", function () {
          var flipped = card.getAttribute("aria-pressed") !== "true";
          if (!still()) {
            card.classList.add("is-flipping");
            setTimeout(function () { card.classList.remove("is-flipping"); }, 150);
          }
          card.setAttribute("aria-pressed", String(flipped));
          front.hidden = flipped;
          back.hidden = !flipped;
          if (cue) cue.textContent = flipped ? "Tap to flip back \u21ba" : "Tap to flip \u21bb";
        });
      }
    }

    /* 3) Pulse mini 5-spine bookshelf */
    var pu = document.querySelector('[data-demo="pulse"]');
    if (pu) {
      var spines = pu.querySelectorAll(".demo-spine");
      var outT = pu.querySelector("[data-sp-out-title]");
      var outH = pu.querySelector("[data-sp-out-hook]");
      var outA = pu.querySelector("[data-sp-out-href]");
      var outM = pu.querySelector("[data-sp-out-min]");
      function selectSpine(sp) {
        spines.forEach(function (s) {
          var on = s === sp;
          s.classList.toggle("is-pulled", on);
          s.setAttribute("aria-pressed", String(on));
        });
        if (outT) outT.textContent = sp.getAttribute("data-sp-title") || "";
        if (outH) outH.textContent = sp.getAttribute("data-sp-hook") || "";
        if (outA) outA.setAttribute("href", sp.getAttribute("data-sp-href") || "pulse.html");
        if (outM) outM.textContent = sp.getAttribute("data-sp-min") || "5 min";
      }
      spines.forEach(function (sp) {
        sp.addEventListener("click", function () { selectSpine(sp); });
      });
    }

    /* 4) FlickMango 3-mood movie night picker */
    var fm = document.querySelector('[data-demo="fm"]');
    if (fm) {
      var PICKS = {
        telugu: { title: "Ninne Pelladata", meta: "1996 \u00b7 Telugu original", note: "Warm family romance, peak Nagarjuna & Tabu. Original language labeled \u2014 no guessing." },
        hindi: { title: "Hera Pheri", meta: "2000 \u00b7 Hindi original", note: "One wrong phone call, three broke roommates, timeless chaos. Filtered to the services you own." },
        malayalam: { title: "Drishyam", meta: "2013 \u00b7 Malayalam original", note: "One quiet father outsmarts an entire investigation. Original audio clearly tagged." }
      };
      var fmChips = fm.querySelectorAll("[data-fm-pick]");
      var fmT = fm.querySelector("[data-fm-title]");
      var fmM = fm.querySelector("[data-fm-meta]");
      var fmN = fm.querySelector("[data-fm-note]");
      fmChips.forEach(function (chip) {
        chip.addEventListener("click", function () {
          var key = chip.getAttribute("data-fm-pick"), d = PICKS[key];
          if (!d) return;
          fmChips.forEach(function (c) { c.setAttribute("aria-pressed", c === chip ? "true" : "false"); });
          if (fmT) fmT.textContent = d.title;
          if (fmM) fmM.textContent = d.meta;
          if (fmN) fmN.textContent = d.note;
        });
      });
    }

    /* 5) Run It Back opt-in step-by-step math hint */
    var rib = document.querySelector('[data-demo="rib"]');
    if (rib) {
      var PROBLEMS = [
        {
          q: "47 \u00d7 6 = ?",
          steps: [
            { lead: "", text: "Try it in your head first \u2014 hints only open when you ask.", btn: "Show a friendly hint" },
            { lead: "Step 1: ", text: "Split 47 into easy parts: 40 + 7.", btn: "Show step 2" },
            { lead: "Step 2: ", text: "(40 \u00d7 6) + (7 \u00d7 6) = 240 + 42 = 282 \u2713", btn: "Run it back \u21bb" }
          ]
        },
        {
          q: "15% off a $60 jacket = ?",
          steps: [
            { lead: "", text: "No timer, no stress \u2014 ask for a hint only if you want one.", btn: "Show a friendly hint" },
            { lead: "Step 1: ", text: "Find 10% first ($6), then half of that for 5% ($3).", btn: "Show step 2" },
            { lead: "Step 2: ", text: "$6 + $3 = $9 off, so $60 \u2212 $9 = $51 \u2713", btn: "Run it back \u21bb" }
          ]
        }
      ];
      var pIdx = 0, sIdx = 0;
      var qEl = rib.querySelector("[data-rib-q]");
      var stepEl = rib.querySelector("[data-rib-step]");
      var nextBtn = rib.querySelector("[data-rib-next]");
      var swapBtn = rib.querySelector("[data-rib-swap]");
      function renderRib() {
        var p = PROBLEMS[pIdx], s = p.steps[sIdx];
        if (qEl) qEl.textContent = p.q;
        if (stepEl) {
          stepEl.innerHTML = "";
          if (s.lead) { var b = document.createElement("b"); b.textContent = s.lead; stepEl.appendChild(b); }
          stepEl.appendChild(document.createTextNode(s.text));
        }
        if (nextBtn) nextBtn.textContent = s.btn;
      }
      if (nextBtn) nextBtn.addEventListener("click", function () {
        sIdx = (sIdx + 1) % PROBLEMS[pIdx].steps.length;
        renderRib();
      });
      if (swapBtn) swapBtn.addEventListener("click", function () {
        pIdx = (pIdx + 1) % PROBLEMS.length;
        sIdx = 0;
        renderRib();
      });
    }
  }

  function initBookPeek() {
    var list = document.querySelector(".pf-books");
    var bar = document.getElementById("pf-book-peek");
    if (!list || !bar) return;
    var links = list.querySelectorAll("a[data-hook]");
    if (!links.length) return;
    var titleEl = document.getElementById("pbp-title");
    var hookEl = document.getElementById("pbp-hook");
    var goEl = document.getElementById("pbp-go");
    var minEl = document.getElementById("pbp-min");
    var isTouch = window.matchMedia && matchMedia("(hover: none)").matches;
    var active = links[0];

    function showBook(a) {
      active = a;
      links.forEach(function (l) { l.classList.toggle("is-peeking", l === a); });
      var t = a.querySelector(".pb-title");
      var tc = a.style.getPropertyValue("--tc") || "#7d5309";
      bar.style.setProperty("--peek-c", tc);
      if (titleEl && t) titleEl.textContent = t.textContent;
      if (hookEl) hookEl.textContent = a.getAttribute("data-hook") || "";
      if (goEl) goEl.setAttribute("href", a.getAttribute("href") || "pulse.html");
      if (minEl) minEl.textContent = a.getAttribute("data-min") || "5 min";
    }

    links.forEach(function (a) {
      a.addEventListener("mouseenter", function () { showBook(a); });
      a.addEventListener("focus", function () { showBook(a); });
      a.addEventListener("click", function (ev) {
        if (isTouch && active !== a) {
          ev.preventDefault();
          showBook(a);
        }
      });
    });
    showBook(links[0]);
  }

  function initAtomStamps() {
    var QUIPS = [
      "Checked the phone layout. Needs more treats.",
      "Approved after two belly rubs and a walk.",
      "Supervising the 1 AM deploy from my nap.",
      "Human tweaked this button four times. Looks good.",
      "Zero bugs spotted. One squirrel outside."
    ];
    var qIndex = 0;
    function nextQuip() {
      var line = QUIPS[qIndex % QUIPS.length];
      qIndex += 1;
      return "\u201c" + line + "\u201d \u2014 Atom";
    }
    function popStamp(el) {
      el.textContent = nextQuip();
      el.hidden = false;
      el.classList.remove("is-stamping");
      void el.offsetWidth;
      el.classList.add("is-stamping");
    }

    document.querySelectorAll("[data-atom-interactive]").forEach(function (fig) {
      var btn = fig.querySelector(".atom-tap");
      var stamp = fig.querySelector(".atom-stamp");
      if (!btn || !stamp) return;
      btn.addEventListener("click", function () { popStamp(stamp); });
    });

    /* Auto-enhance every footer paw emoji across the entire site into an interactive ink-stamp button */
    document.querySelectorAll(".foot-paw").forEach(function (paw) {
      if (paw.dataset.atomWired) return;
      paw.dataset.atomWired = "1";
      var wrap = document.createElement("span");
      wrap.className = "foot-paw-wrap";
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "foot-paw-btn";
      btn.setAttribute("aria-label", "Tap Atom's paw for a handwritten studio note");
      btn.title = "Tap Atom for a studio note";
      btn.textContent = paw.textContent || "\ud83d\udc3e";
      var stamp = document.createElement("span");
      stamp.className = "atom-stamp foot-paw-stamp";
      stamp.setAttribute("role", "status");
      stamp.setAttribute("aria-live", "polite");
      stamp.hidden = true;
      var hideTimer = 0, openY = 0;
      function hidePaw() { stamp.hidden = true; clearTimeout(hideTimer); }
      addEventListener("scroll", function () {
        if (!stamp.hidden && Math.abs(scrollY - openY) > 72) hidePaw();
      }, { passive: true });
      btn.addEventListener("click", function () {
        openY = scrollY;
        popStamp(stamp);
        clearTimeout(hideTimer);
        hideTimer = setTimeout(hidePaw, 4800);
      });
      wrap.appendChild(btn);
      wrap.appendChild(stamp);
      paw.replaceWith(wrap);
    });
  }

  function initAsk(form) {
    var input = document.getElementById("ask-in"), out = document.getElementById("ask-out");
    /* every answer is a line already on this site, with the page it came from */
    var KB = [
      { k: "build built make making ideas projects products studio jeevan work portfolio five", a: "Five live products: Ticker Terminal (a 5-second macro decision terminal), ProductSnap (iOS and Android), Pulse (five shelves of picture books), FlickMango, and Run It Back. I start in the user's shoes, sweat the UX details and QA, and use AI as the build crew.", href: "#work", src: "The studio wall" },
      { k: "ticker terminal macro market markets posture deploy hold cash liquidity credit backtest finance stocks tradingview verdict", a: "Ticker Terminal is a deterministic 4-pillar macro and technical decision terminal. One 5-second verdict (Deploy, Hold or Cash), exact flip triggers, 17 free-tier feeds with $0 runtime API dependency, and a glass-box 2007\u20132026 backtest that publishes both wins and misses. Informational only, not financial advice.", href: "projects/ticker-terminal.html", src: "Ticker Terminal case study" },
      { k: "no cut cuts kill killed tradeoffs trade-offs scope restraint discipline refuse", a: "Every case study publishes what I deliberately killed and why \u2014 from refusing LLM buy/sell takes and paid APIs in Ticker Terminal, to cutting card scroll in ProductSnap, login walls in FlickMango, and countdown timers in Run It Back.", href: "projects/ticker-terminal.html#tt-cuts-h", src: "What I said no to" },
      { k: "lead leader leadership operate principles strategy philosophy pm product management empathy ux user", a: "Start in the user's shoes, think from first principles, say no to protect a calm experience, and keep empathy, taste and QA human while AI helps build fast. Day-job track record lives on LinkedIn.", href: "#operate", src: "How I think about product" },
      { k: "ai artificial intelligence grok llm agent code coding tools crew future", a: "AI is my build crew. It brings speed, options and code. I bring taste, the product calls, the eval bar and the \u201cnope, that feels wrong.\u201d Pulse books even have their own Ask button.", href: "#process", src: "Scribble. Argue. Ship." },
      { k: "measure metric metrics north star data success kpi numbers growth signal", a: "Each product has one honest North Star. Ticker Terminal: morning checks that end in a clear posture in under 10 seconds. ProductSnap: practice reps finished each week. FlickMango: searches that end in \u201cpress play.\u201d Run It Back: practice sessions finished without tears. Pulse: books read to the last page.", href: "#work", src: "North Star on each card" },
      { k: "productsnap snap pm product managers judgment app ios android flashcards gym", a: "ProductSnap trains product judgment like a muscle: a concept, a real story, a quick practice set. Live on the App Store and Google Play. Free, no paywall.", href: "projects/productsnap.html", src: "ProductSnap case study" },
      { k: "flickmango movie movies film films watch streaming indian telugu hindi tamil ott", a: "FlickMango answers \u201cwhere can I watch this?\u201d for Indian films. Pick your language, region and the services you already pay for. Live in Hindi, Telugu, Tamil, Malayalam and Kannada.", href: "projects/flickmango.html", src: "FlickMango case study" },
      { k: "run it back runitback math kids school seventh grade homework learning education", a: "Run It Back makes seventh grade math feel more like play than a test: pictures, plain words, hints only when you ask. No timer, no account.", href: "projects/runitback.html", src: "Run It Back case study" },
      { k: "pulse books book picture shelf macro fintech tech economy money talk valuation profit margins story read reading", a: "Pulse turns big shifts in frontier tech, AI, fintech, macro and Money Talk into five-minute picture books \u2014 including interactive story mode on Where the Money Goes. One idea per page. A story, not a lecture.", href: "pulse.html", src: "Pulse shelf" },
      { k: "design sketch sketches ux ui pencil wireframe process simple simplicity friction", a: "Pencil first. Every screen here started as a scribble, usually with coffee nearby.", href: "sketches.html", src: "The sketchbook" },
      { k: "contact hire hiring reach talk connect linkedin email chat role job track record history", a: "Day-job track record and career history live on LinkedIn. Door's open, kettle's on.", href: "https://www.linkedin.com/in/jeevan99", src: "LinkedIn", ext: true }
    ];
    var STOP = ["how","what","who","why","do","does","did","you","your","is","are","the","an","to","of","in","on","for","and","me","tell","about","can","with"];
    function words(s) { return s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(function (w) { return w.length > 1 && STOP.indexOf(w) < 0; }); }
    function best(q) {
      var qs = words(q), top = null, score = 0;
      KB.forEach(function (e) {
        var ks = e.k.split(" "), n = 0;
        qs.forEach(function (w) { ks.forEach(function (k) { if (k === w || (w.length > 3 && k.indexOf(w) === 0) || (k.length > 3 && w.indexOf(k) === 0)) n++; }); });
        if (n > score) { score = n; top = e; }
      });
      return top;
    }
    var typing = 0;
    function show(q) {
      var e = best(q);
      out.hidden = false; out.innerHTML = "";
      var p = document.createElement("p"); p.className = "ask-a"; out.appendChild(p);
      var text = e ? e.a : "Ha, that one's not on the site yet. Try the products, AI or design, or just say hi on LinkedIn.";
      var foot = document.createElement("p"); foot.className = "ask-src";
      if (e) {
        var a = document.createElement("a"); a.href = e.href; a.textContent = e.src + (e.ext ? " \u2197" : " \u2192");
        if (e.ext) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
        foot.appendChild(document.createTextNode("From: ")); foot.appendChild(a);
      }
      clearInterval(typing);
      if (still()) { p.textContent = text; out.appendChild(foot); return; }
      var i = 0; p.classList.add("is-typing");
      typing = setInterval(function () {
        i += 3; p.textContent = text.slice(0, i);
        if (i >= text.length) { clearInterval(typing); p.classList.remove("is-typing"); out.appendChild(foot); }
      }, 16);
    }
    form.addEventListener("submit", function (ev) { ev.preventDefault(); if (input.value.trim()) show(input.value); });
    (form.closest(".ask-card") || document).querySelectorAll("[data-q]").forEach(function (b) {
      b.addEventListener("click", function () { input.value = b.getAttribute("data-q"); show(input.value); });
    });
  }

  function initRegimeSim(sim) {
    var REGIMES = {
      deploy: {
        badge: "Deploy",
        sub: "Constructive Tape \u00b7 Full Core Risk Allocation",
        rule: "Triggered when Market Health holds 64+ for 3 consecutive closes with healthy credit spreads and a calm fear curve. Stays in Deploy until Health breaks below 60 (4-pt hysteresis buffer)."
      },
      hold: {
        badge: "Hold",
        sub: "Balanced Posture \u00b7 Core Stocks + Cash Buffer",
        rule: "Active between 40 and 64. Four-point hysteresis bands (64/60 and 44/40) plus a 3-day confirmation window keep noisy sessions from whipsawing the call."
      },
      cash: {
        badge: "Cash",
        sub: "Defensive Posture \u00b7 Protect Capital First",
        rule: "Triggered when Market Health holds 40 or below for 3 days, OR immediately via Hard Risk Override if corporate bond stress tops 5.00% or the fear curve inverts into panic for 2 closes."
      }
    };
    var badge = document.getElementById("tt-sim-badge"), sub = document.getElementById("tt-sim-sub"), rule = document.getElementById("tt-sim-rule");
    var btns = sim.querySelectorAll("[data-set-regime]");
    btns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var r = btn.getAttribute("data-set-regime"), d = REGIMES[r];
        if (!d) return;
        sim.setAttribute("data-regime", r);
        btns.forEach(function (b) { b.setAttribute("aria-pressed", b === btn ? "true" : "false"); });
        if (badge) badge.textContent = d.badge;
        if (sub) sub.textContent = d.sub;
        if (rule) rule.textContent = d.rule;
      });
    });
  }
})();
