/* =====================================================================
   ProductSnap Studio v2 — interactions
   ===================================================================== */

(function () {
  "use strict";

  /* ---------- Macro-to-Micro Signal Explorer ----------
     Framework: Signal → Interpretation → Product implication →
     Real company example → PM question (surprising, not generic).
  ----------------------------------------------------- */

  const SIGNALS = {
    inflation: {
      label: "Inflation rises",
      accent: "pink",
      steps: [
        { title: "Signal", body: "Inflation rises." },
        {
          title: "Interpretation",
          body: "Customers become more price-sensitive. Every dollar gets compared.",
        },
        {
          title: "Product implication",
          body: "Bundles, tiers, and value messaging start carrying more weight than features.",
          variant: "is-impact",
        },
        {
          title: "Real company example",
          body:
            "Netflix ships an ad-supported tier. Costco wins. SaaS adds annual prepay discounts and pauses price increases.",
          variant: "is-example",
        },
        {
          title: "PM question",
          body:
            "If customers become more price-sensitive, what becomes <em>easier</em> to justify inside our product?",
          variant: "is-question",
        },
      ],
    },
    rates: {
      label: "Interest rates rise",
      accent: "teal",
      steps: [
        { title: "Signal", body: "Interest rates rise." },
        {
          title: "Interpretation",
          body: "Capital is expensive. Future cashflows are worth less today. Payback windows shrink.",
        },
        {
          title: "Product implication",
          body: "Roadmaps tilt toward retention, efficiency, and automation. Land-grab gets paused.",
          variant: "is-impact",
        },
        {
          title: "Real company example",
          body:
            "Stripe cuts headcount and re-prices. Salesforce pushes Einstein for cost-to-serve. Shopify trims its logistics arm.",
          variant: "is-example",
        },
        {
          title: "PM question",
          body:
            "Which roadmap items <em>protect revenue, reduce cost, or shorten payback</em>?",
          variant: "is-question",
        },
      ],
    },
    ai: {
      label: "AI agents improve",
      accent: "purple",
      steps: [
        { title: "Signal", body: "AI agents improve." },
        {
          title: "Interpretation",
          body: "Workflows can be delegated. The unit of work shrinks from clicks to outcomes.",
        },
        {
          title: "Product implication",
          body: "Products start asking <em>what do you want done?</em> instead of <em>which menu next?</em>",
          variant: "is-impact",
        },
        {
          title: "Real company example",
          body:
            "Notion AI drafts the page before you start. Linear triages. Gmail summarizes a 40-message thread into three lines.",
          variant: "is-example",
        },
        {
          title: "PM question",
          body:
            "What should the user <em>no longer have to do manually</em>?",
          variant: "is-question",
        },
      ],
    },
    tokenization: {
      label: "Tokenization expands",
      accent: "yellow",
      steps: [
        { title: "Signal", body: "Tokenization expands." },
        {
          title: "Interpretation",
          body: "Ownership, identity, and access become programmable. Assets get more liquid and portable.",
        },
        {
          title: "Product implication",
          body: "Loyalty, credentials, and marketplace mechanics get reshaped. New composability appears.",
          variant: "is-impact",
        },
        {
          title: "Real company example",
          body:
            "Starbucks experiments with on-chain rewards. BlackRock tokenizes treasuries. Stripe re-opens stablecoin payouts.",
          variant: "is-example",
        },
        {
          title: "PM question",
          body:
            "What part of <em>ownership, identity, loyalty, or access</em> could become programmable in our product?",
          variant: "is-question",
        },
      ],
    },
    attention: {
      label: "Attention fragments",
      accent: "cream",
      steps: [
        { title: "Signal", body: "Attention fragments." },
        {
          title: "Interpretation",
          body: "Sessions get shorter. Patience evaporates. Habits are harder to earn and easier to lose.",
        },
        {
          title: "Product implication",
          body: "Time-to-value has to compress. Daily reps replace long sessions. Notifications get earned, not assumed.",
          variant: "is-impact",
        },
        {
          title: "Real company example",
          body:
            "TikTok teaches the whole industry that the first 3 seconds are the product. Duolingo replaces lessons with one-minute reps.",
          variant: "is-example",
        },
        {
          title: "PM question",
          body:
            "Where are we asking users to <em>work too hard before they see value</em>?",
          variant: "is-question",
        },
      ],
    },
    markets: {
      label: "Markets shift",
      accent: "pink",
      steps: [
        { title: "Signal", body: "Markets shift — winners reshuffle." },
        {
          title: "Interpretation",
          body: "Demand migrates to new segments. Distribution channels reorder.",
        },
        {
          title: "Product implication",
          body: "Positioning, pricing, and partnerships need to be re-grounded in who is actually buying now.",
          variant: "is-impact",
        },
        {
          title: "Real company example",
          body:
            "Mid-market becomes the new enterprise. Consumer pricing shows up in B2B. PLG meets sales-led at the seam.",
          variant: "is-example",
        },
        {
          title: "PM question",
          body:
            "Are we still building for the customer we <em>thought</em> we had — or the one we have now?",
          variant: "is-question",
        },
      ],
    },
  };

  function renderChain(key) {
    const data = SIGNALS[key];
    const chain = document.getElementById("chain");
    if (!data || !chain) return;

    chain.innerHTML = "";
    data.steps.forEach((step, i) => {
      const el = document.createElement("article");
      el.className = "chain-step" + (step.variant ? " " + step.variant : "");
      el.style.setProperty("--i", i);
      el.innerHTML = `
        <span class="step-num">0${i + 1}</span>
        <h4>${step.title}</h4>
        <p>${step.body}</p>
      `;
      chain.appendChild(el);
    });
  }

  function initExplorer() {
    const tabs = document.querySelectorAll(".signal-tab");
    if (!tabs.length) return;

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        tabs.forEach((t) => {
          t.classList.remove("is-active");
          t.setAttribute("aria-selected", "false");
        });
        tab.classList.add("is-active");
        tab.setAttribute("aria-selected", "true");
        renderChain(tab.dataset.signal);
      });

      tab.addEventListener("keydown", (e) => {
        const arr = Array.from(tabs);
        const idx = arr.indexOf(tab);
        if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          e.preventDefault();
          arr[(idx + 1) % arr.length].focus();
          arr[(idx + 1) % arr.length].click();
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          e.preventDefault();
          arr[(idx - 1 + arr.length) % arr.length].focus();
          arr[(idx - 1 + arr.length) % arr.length].click();
        }
      });
    });

    renderChain("inflation");
  }

  /* ---------- Sticky note subtle parallax ---------- */
  function initSticky() {
    const canvas = document.querySelector(".sketch-canvas");
    if (!canvas) return;
    const stickies = canvas.querySelectorAll(".sticky");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    canvas.addEventListener("mousemove", (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      stickies.forEach((s, i) => {
        const depth = (i % 3) + 1;
        s.style.translate = `${x * depth * 4}px ${y * depth * 4}px`;
      });
    });
    canvas.addEventListener("mouseleave", () => {
      stickies.forEach((s) => (s.style.translate = "0 0"));
    });
  }

  /* ---------- Smooth-scroll ---------- */
  function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach((a) => {
      a.addEventListener("click", (e) => {
        const id = a.getAttribute("href").slice(1);
        if (!id) return;
        const target = document.getElementById(id);
        if (!target) return;
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      });
    });
  }

  /* ---------- Reveal-on-scroll ----------
     Moved to the shared js/reveal.js so EVERY page (not just index) runs the
     same reveal logic. Keeping it here too would double-observe on index. */

  /* ---------- Homepage Pulse insert ----------
     Shows the newest book from data/shelf.json (the Pulse sketch library's light book list). */
  function initHomePulse() {
    const titleEl = document.getElementById("home-pulse-title");
    const lineEl = document.getElementById("home-pulse-line");
    if (!titleEl || !lineEl) return;
    // the light shelf list (data/shelf.json, built by scripts/build_shelf.py) carries the shelves in order, so a new shelf shows up here on its own
    fetch("data/shelf.json", { cache: "no-cache" })
      .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then((data) => {
        const books = (data && data.books) || [];
        if (!books.length) throw new Error("no books");
        const b = books.slice().sort((x, y) => (y.updated || y.added).localeCompare(x.updated || x.added) || (y.added_at || "").localeCompare(x.added_at || ""))[0];
        titleEl.textContent = b.title;
        if (titleEl.tagName === "A") titleEl.href = "pulse.html#book/" + b.id + "/1";
        lineEl.textContent = b.blurb;
        const counts = {};
        books.forEach((x) => { counts[x.topic] = (counts[x.topic] || 0) + 1; });
        const stats = document.getElementById("home-pulse-stats");
        const shelves = (data.topics || []).map((t) => t.name);
        if (stats) stats.textContent = books.length + " books · " + shelves.filter((t) => counts[t]).map((t) => t + " " + counts[t]).join(" · ");
      })
      .catch((err) => {
        console.error("Home Pulse: failed to load library", err);
        titleEl.textContent = "New sketch books are on the Pulse shelf.";
        lineEl.textContent = "Open Pulse to browse the library.";
      });
  }

  /* ---------- Front Door V3: Five Miniature Worlds + Morphing Signature Stroke ---------- */
  function initStudioDoor() {
    const card = document.getElementById("door-card");
    if (!card) return;
    const prevBtn = document.getElementById("door-prev");
    const nextBtn = document.getElementById("door-next");
    const titleEl = document.getElementById("door-title");
    const promiseEl = document.getElementById("door-promise");
    const ctaTextEl = document.getElementById("door-cta-t");
    const arrExt = document.getElementById("door-arr-ext");
    const arrIn = document.getElementById("door-arr-in");
    const countEl = document.getElementById("door-count");
    const storyEl = document.getElementById("door-story");
    const storyTextEl = document.getElementById("door-story-t");
    const liveEl = document.getElementById("door-live");
    const morphPath = document.getElementById("door-morph-path");
    const atomSub = document.getElementById("door-atom-sub");
    const artPlates = Array.from(document.querySelectorAll("[data-art]"));
    const directs = Array.from(document.querySelectorAll("[data-direct]"));
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const STORE_KEY = "psnap-door-idx";
    const VISIT_KEY = "psnap-visits";

    /* Returning-visitor gentle Atom greeting */
    try {
      const visits = (parseInt(localStorage.getItem(VISIT_KEY), 10) || 0) + 1;
      localStorage.setItem(VISIT_KEY, String(visits));
      if (atomSub && visits >= 3 && visits % 2 === 1) {
        atomSub.textContent = "Welcome back. Atom still expects treats.";
      }
    } catch (e) {}

    /* 11-point shared coordinate geometry for smooth SVG line morphing */
    const X = [4, 40, 76, 112, 148, 184, 220, 256, 292, 328, 356];
    const ITEMS = [
      {
        id: "tt",
        name: "Ticker Terminal",
        promise: "A clear market posture in five seconds.",
        cta: "Open terminal",
        href: "https://ticker.productsnap.studio/",
        ext: true,
        story: "projects/ticker-terminal.html",
        storyLabel: "Read the story",
        ys: [17, 15, 13, 14, 9, 11, 7, 9, 5, 6, 3],
        dash: ""
      },
      {
        id: "fm",
        name: "FlickMango",
        promise: "Five languages. One great movie tonight.",
        cta: "Pick a film",
        href: "https://www.flickmango.com/",
        ext: true,
        story: "projects/flickmango.html",
        storyLabel: "Read the story",
        ys: [11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11],
        dash: "6 8"
      },
      {
        id: "pulse",
        name: "Pulse",
        promise: "Big ideas, explained in little picture books.",
        cta: "Browse 29 books",
        href: "pulse.html",
        ext: false,
        story: "stories/where-the-money-goes/",
        storyLabel: "Try Story Mode",
        ys: [9, 9, 9, 9, 9, 9, 9, 9, 18, 9, 9],
        dash: ""
      },
      {
        id: "rib",
        name: "Run It Back",
        promise: "Grade 7 math, no timer. Built for my son.",
        cta: "Try math",
        href: "https://runitback.me/",
        ext: true,
        story: "projects/runitback.html",
        storyLabel: "Read the story",
        ys: [13, 11, 10, 9.5, 9, 9, 9.5, 10, 11, 12, 13],
        dash: ""
      },
      {
        id: "ps",
        name: "ProductSnap",
        promise: "Sharpen your product judgment, one decision a day.",
        cta: "Get the app",
        href: "app.html",
        ext: false,
        story: "projects/productsnap.html",
        storyLabel: "Read the story",
        ys: [11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 4],
        dash: ""
      }
    ];

    function buildPath(ys) {
      let d = "M" + X[0] + " " + ys[0].toFixed(1);
      for (let k = 1; k < X.length; k++) d += " L" + X[k] + " " + ys[k].toFixed(1);
      return d;
    }

    let cur = 0;
    let curYs = ITEMS[0].ys.slice();
    let swapTimer = 0;
    let rafId = 0;

    try {
      const saved = parseInt(sessionStorage.getItem(STORE_KEY), 10);
      if (!Number.isNaN(saved) && saved >= 0 && saved < ITEMS.length) {
        cur = saved;
        curYs = ITEMS[cur].ys.slice();
      }
    } catch (e) {}

    function morphTo(targetYs, dash, instant) {
      if (!morphPath) return;
      cancelAnimationFrame(rafId);
      morphPath.style.strokeDasharray = dash || "none";
      if (instant || reduced) {
        curYs = targetYs.slice();
        morphPath.setAttribute("d", buildPath(curYs));
        return;
      }
      const startYs = curYs.slice();
      const t0 = performance.now();
      const dur = 340;
      function frame(now) {
        const p = Math.min(1, (now - t0) / dur);
        const e = 1 - Math.pow(1 - p, 3);
        for (let k = 0; k < X.length; k++) curYs[k] = startYs[k] + (targetYs[k] - startYs[k]) * e;
        morphPath.setAttribute("d", buildPath(curYs));
        if (p < 1) rafId = requestAnimationFrame(frame);
      }
      rafId = requestAnimationFrame(frame);
    }

    function applyState(i, announce) {
      const item = ITEMS[i];
      document.body.setAttribute("data-feature", item.id);
      card.setAttribute("data-item", item.id);
      card.setAttribute("href", item.href);
      if (item.ext) {
        card.setAttribute("target", "_blank");
        card.setAttribute("rel", "noopener noreferrer");
      } else {
        card.removeAttribute("target");
        card.removeAttribute("rel");
      }
      card.setAttribute(
        "aria-label",
        item.name + ": " + item.promise + " " + item.cta + (item.ext ? " (opens in a new tab)" : "")
      );
      if (titleEl) titleEl.textContent = item.name;
      if (promiseEl) promiseEl.textContent = item.promise;
      if (ctaTextEl) ctaTextEl.textContent = item.cta;
      if (arrExt) { if (item.ext) arrExt.removeAttribute("hidden"); else arrExt.setAttribute("hidden", ""); }
      if (arrIn) { if (item.ext) arrIn.setAttribute("hidden", ""); else arrIn.removeAttribute("hidden"); }
      if (countEl) countEl.textContent = (i + 1) + " of " + ITEMS.length;
      if (storyEl) storyEl.setAttribute("href", item.story);
      if (storyTextEl) storyTextEl.textContent = item.storyLabel;
      artPlates.forEach((p) => { p.hidden = p.getAttribute("data-art") !== item.id; });
      directs.forEach((d) => { d.classList.toggle("is-current", d.getAttribute("data-direct") === item.id); });
      morphTo(item.ys, item.dash, !announce);
      try { sessionStorage.setItem(STORE_KEY, String(i)); } catch (e) {}
      if (announce && liveEl) liveEl.textContent = (i + 1) + " of " + ITEMS.length + ": " + item.name + ". " + item.promise;
    }

    function show(nextIdx, announce) {
      const target = (nextIdx + ITEMS.length) % ITEMS.length;
      if (target === cur && announce) return;
      cur = target;
      clearTimeout(swapTimer);
      if (reduced || !announce) {
        card.classList.remove("is-swapping");
        applyState(cur, announce);
        return;
      }
      card.classList.add("is-swapping");
      swapTimer = setTimeout(() => {
        applyState(cur, announce);
        requestAnimationFrame(() => card.classList.remove("is-swapping"));
      }, 110);
    }

    if (prevBtn) prevBtn.addEventListener("click", () => show(cur - 1, true));
    if (nextBtn) nextBtn.addEventListener("click", () => show(cur + 1, true));

    /* Optional horizontal phone swipe on the spotlight card */
    let sx = 0, sy = 0, swiping = false;
    card.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; swiping = true;
    }, { passive: true });
    card.addEventListener("touchend", (e) => {
      if (!swiping) return;
      swiping = false;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        show(dx < 0 ? cur + 1 : cur - 1, true);
      }
    }, { passive: true });

    const navWrap = document.querySelector(".door-nav");
    if (navWrap) {
      navWrap.addEventListener("keydown", (e) => {
        if (e.key === "ArrowLeft") { e.preventDefault(); show(cur - 1, true); }
        else if (e.key === "ArrowRight") { e.preventDefault(); show(cur + 1, true); }
      });
    }

    window.addEventListener("pageshow", () => {
      try {
        const saved = parseInt(sessionStorage.getItem(STORE_KEY), 10);
        if (!Number.isNaN(saved) && saved >= 0 && saved < ITEMS.length && saved !== cur) {
          cur = saved;
          applyState(cur, false);
        }
      } catch (e) {}
    });

    applyState(cur, false);
  }

  document.addEventListener("DOMContentLoaded", () => {
    initExplorer();
    initSticky();
    initSmoothScroll();
    initHomePulse();
    initStudioDoor();
  });
})();
