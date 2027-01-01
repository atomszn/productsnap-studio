(function () {
  function addr(el) {
    var u = el.getAttribute("data-u");
    var d = el.getAttribute("data-d");
    return u && d ? u + "@" + d : "";
  }

  document.querySelectorAll("[data-studio-mail]").forEach(function (a) {
    var e = addr(a);
    if (!e) return;
    a.setAttribute("href", "mailto:" + e);
    a.setAttribute("aria-label", "Email Jeevan at " + e);
    var label = a.querySelector("[data-mail-label]");
    var prefix = a.getAttribute("data-mail-prefix") || "";
    if (label) label.textContent = prefix + e;
  });

  document.querySelectorAll("[data-copy-mail]").forEach(function (btn) {
    var e = addr(btn);
    if (!e) return;
    var isIcon = btn.hasAttribute("data-copy-icon");
    var defaultText = btn.textContent.trim();
    var status = document.getElementById(btn.getAttribute("data-status-id") || "");
    var timer = null;

    function done() {
      btn.classList.add("is-copied");
      if (!isIcon) btn.textContent = "Copied ✓";
      if (status) status.textContent = e + " copied to clipboard.";
      clearTimeout(timer);
      timer = setTimeout(function () {
        btn.classList.remove("is-copied");
        if (!isIcon) btn.textContent = defaultText;
        if (status) status.textContent = "";
      }, 2200);
    }

    btn.addEventListener("click", function () {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(e).then(done, function () {
          fallbackCopy(e, done);
        });
      } else {
        fallbackCopy(e, done);
      }
    });
  });

  function fallbackCopy(text, cb) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      cb();
    } catch (err) {}
  }
})();
