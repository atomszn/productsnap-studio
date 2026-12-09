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

  /* ---------- Homepage Hero: clickable "What if…" typewriter-wipe reel ---------- */
  function initWhatIfReel() {
    const link = document.getElementById("pf-whatif-link");
    const txt = document.getElementById("pf-whatif-t");
    if (!link || !txt) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const items = [
      { t: "a market check took 5 seconds?", href: "#idea-ticker-terminal", name: "Ticker Terminal", pj: "tt" },
      { t: "big tech fit in a picture book?", href: "#idea-pulse", name: "Pulse", pj: "pulse" },
      { t: "PM skill trained like a rep?", href: "#idea-productsnap", name: "ProductSnap", pj: "ps" },
      { t: "movie night took one answer?", href: "#idea-flickmango", name: "FlickMango", pj: "fm" },
      { t: "7th-grade math had no timers?", href: "#idea-runitback", name: "Run It Back", pj: "rib" },
    ];
    let idx = 0, chars = items[0].t.length, phase = "hold", paused = false, timer = 0;
    const setItem = (i) => {
      link.setAttribute("href", items[i].href);
      link.setAttribute("data-pj", items[i].pj);
      link.setAttribute("aria-label", "Jump to " + items[i].name + ": What if " + items[i].t);
    };
    const tick = () => {
      if (paused || document.hidden) { timer = setTimeout(tick, 350); return; }
      const cur = items[idx].t;
      if (phase === "hold") {
        phase = "wipe";
        link.classList.add("is-moving");
        timer = setTimeout(tick, 18);
      } else if (phase === "wipe") {
        chars--;
        txt.textContent = cur.slice(0, Math.max(0, chars));
        if (chars > 0) { timer = setTimeout(tick, 18); }
        else {
          idx = (idx + 1) % items.length;
          setItem(idx);
          phase = "type";
          timer = setTimeout(tick, 240);
        }
      } else {
        chars++;
        txt.textContent = cur.slice(0, chars);
        if (chars < cur.length) { timer = setTimeout(tick, 34); }
        else {
          phase = "hold";
          link.classList.remove("is-moving");
          timer = setTimeout(tick, 2450);
        }
      }
    };
    link.addEventListener("mouseenter", () => { paused = true; });
    link.addEventListener("mouseleave", () => { paused = false; });
    link.addEventListener("focus", () => { paused = true; });
    link.addEventListener("blur", () => { paused = false; });
    timer = setTimeout(tick, 2100);
  }

  document.addEventListener("DOMContentLoaded", () => {
    initExplorer();
    initSticky();
    initSmoothScroll();
    initHomePulse();
    initWhatIfReel();
  });
})();
