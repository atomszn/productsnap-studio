/* =====================================================================
   ProductSnap Studio — shared reveal-on-scroll (phone-instant, zero blank)
   ---------------------------------------------------------------------
   Contract:
     - Everything paints visible at opacity: 1 by default.
     - On phones (<= 760px) and on Notes/Sketches, content NEVER hides at
       opacity: 0 so fast thumb scrolling never encounters a blank page.
     - On desktop (>= 761px), strictly below-the-fold items get a crisp,
       fast settle triggered 120px BEFORE entering view so they are already
       legible as they arrive.
   ===================================================================== */
(function () {
  "use strict";

  var SEL =
    ".section-head, .phone-real, .screen-thumb, .pair, .teardown, " +
    ".future-card, .hub-card, .conv-card, .idea-sketch";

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
      .filter(function (el) { return !el.closest(".zone"); });
    var zones = Array.prototype.slice.call(document.querySelectorAll(".zone"));
    var targets = primary.concat(discovery);

    /* Notes zones always stay immediately visible so tall columns never blank */
    zones.forEach(function (z) { z.classList.add("is-revealed"); });
    if (!targets.length) return;

    var isPhone = window.matchMedia && window.matchMedia("(max-width: 760px)").matches;
    var isNotebookPage = document.body && (document.body.classList.contains("page-notes") || document.body.classList.contains("page-sketches"));

    if (isPhone || isNotebookPage || !root.classList.contains("reveal-on") || !("IntersectionObserver" in window)) {
      targets.forEach(function (el) { show(el, 0); });
      return;
    }

    var foldY = window.innerHeight * 0.92;
    var belowFold = [];

    targets.forEach(function (el) {
      var rect = el.getBoundingClientRect();
      if (rect.top < foldY) {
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
          var delay = entering.length > 1 ? Math.min(i * 60, 180) : 0;
          show(e.target, delay);
          io.unobserve(e.target);
        });
      },
      /* Positive bottom margin: start settling slightly before entering view */
      { threshold: 0, rootMargin: "0px 0px 120px 0px" }
    );

    belowFold.forEach(function (el) { io.observe(el); });

    function sweepVisible() {
      var vh = window.innerHeight + 120;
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
