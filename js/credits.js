/* About panel: open, close, and keyboard focus. The text lives in index.html. */
(function () {
  "use strict";

  var lastFocus = null;

  function overlay() {
    return document.getElementById("about-overlay");
  }

  function openAbout(ev) {
    if (ev) ev.preventDefault();
    var el = overlay();
    if (!el) return;
    lastFocus = document.activeElement;
    el.hidden = false;
    document.body.classList.add("about-open");
    var closeBtn = el.querySelector(".about-close");
    if (closeBtn) closeBtn.focus();
  }

  function closeAbout() {
    var el = overlay();
    if (!el || el.hidden) return;
    el.hidden = true;
    document.body.classList.remove("about-open");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
    lastFocus = null;
  }

  function init() {
    var links = document.querySelectorAll(".js-about");
    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener("click", openAbout);
    }
    document.addEventListener("click", function (ev) {
      if (ev.target.closest(".js-about-close")) {
        ev.preventDefault();
        closeAbout();
      }
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && overlay() && !overlay().hidden) {
        ev.preventDefault();
        ev.stopPropagation();
        closeAbout();
      }
    }, true);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
