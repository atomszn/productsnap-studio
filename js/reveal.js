/* =====================================================================
   ProductSnap Studio — shared reveal-on-scroll (visible-by-default)
   ---------------------------------------------------------------------
   Contract with css/style.css:
     - Everything paints visible at opacity: 1 by default.
     - Only elements strictly BELOW the initial fold (rect.top >= 92% of
       viewport height) receive `.reveal-pending` and fade in as they enter.
     - Above-the-fold heroes, sketches, and notes NEVER start invisible,
       tall containers never stall on threshold:0.1, and single-column mobile
       scroll has zero artificial stagger lag.
   ===================================================================== */
(function () {
  "use strict";

  var SEL =
    ".section-head, .phone-real, .screen-thumb, .pair, .teardown, " +
    ".future-card, .hub-card, .conv-card, .idea-sketch, .zone";

  var DISCOVERY_SEL = ".sketches-note, .pencil-note, .chapter-turn";

  function show(el, delayMs) {
    if (delayMs) el.style.setProperty("--reveal-delay", delayMs + "ms");
    else el.style.removeProperty("--reveal-delay");
    el.classList.add("is-revealed");
  }

  function init() {
    var root = document.documentElement;
    var primary = Array.prototype.slice.call(document.querySelectorAll(SEL));
    var discovery = Array.prototype.slice
      .call(document.querySelectorAll(DISCOVERY_SEL))
      .filter(function (el) {
        /* Never double-nest notes that already live inside an observed .zone */
        return !el.closest(".zone");
      });
    var targets = primary.concat(discovery);
    if (!targets.length) return;

    if (!root.classList.contains("reveal-on") || !("IntersectionObserver" in window)) {
      targets.forEach(function (el) { show(el, 0); });
      return;
    }

    var foldY = window.innerHeight * 0.92;
    var belowFold = [];

    targets.forEach(function (el) {
      var rect = el.getBoundingClientRect();
      if (rect.top < foldY) {
        /* Already visible or right at the fold: keep visible, trigger hand-drawn marks */
        el.classList.add("is-revealed");
      } else {
        el.classList.add("reveal-pending");
        belowFold.push(el);
      }
    });

    if (!belowFold.length) return;

    var io = new IntersectionObserver(
      function (entries) {
        var entering = entries.filter(function (e) { return e.isIntersecting; });
        entering.forEach(function (e, i) {
          /* Per-batch stagger: desktop rows settle 1-2-3; mobile single-column is 0ms */
          var delay = entering.length > 1 ? Math.min(i * 80, 320) : 0;
          show(e.target, delay);
          io.unobserve(e.target);
        });
      },
      { threshold: 0, rootMargin: "0px 0px -24px 0px" }
    );

    belowFold.forEach(function (el) { io.observe(el); });

    /* Viewport-aware sweep: only forces elements that are actually in view,
       preserving scroll-reveal for items still below the fold. */
    function sweepVisible() {
      var vh = window.innerHeight;
      for (var i = 0; i < belowFold.length; i++) {
        var el = belowFold[i];
        if (el.classList.contains("is-revealed")) continue;
        var r = el.getBoundingClientRect();
        if (r.top < vh && r.bottom > 0) {
          show(el, 0);
          io.unobserve(el);
        }
      }
    }

    window.addEventListener("scroll", sweepVisible, { passive: true });
    window.addEventListener("pageshow", sweepVisible);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(sweepVisible);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
