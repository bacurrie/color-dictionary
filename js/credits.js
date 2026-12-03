/* About panel: credits for Wada, colorcombinations.org, and mattdesl. */
(function () {
  "use strict";

  var overlayHtml =
    '<div id="about-overlay" class="about-overlay" hidden>' +
      '<div class="about-backdrop js-about-close" aria-hidden="true"></div>' +
      '<div class="about-panel" role="dialog" aria-modal="true" aria-labelledby="about-title" tabindex="-1">' +
        '<button type="button" class="about-close js-about-close" aria-label="Close">Close</button>' +
        '<h2 id="about-title">About</h2>' +
        '<p>An offline companion to Sanzo Wada’s <cite>A Dictionary of Color Combinations</cite> (1933, six volumes). Modern reprint: Seigensha Art Publishing, 2010.</p>' +
        '<p>This site is an independent reference and is not affiliated with, endorsed by, or connected to Seigensha Art Publishing or the Wada estate.</p>' +
        '<p>Data: <a href="https://colorcombinations.org/data/">The Dictionary of Color Combinations</a> (colorcombinations.org), CC BY 4.0. CMYK, Lab, and volume order from <a href="https://github.com/mattdesl/dictionary-of-colour-combinations">mattdesl/dictionary-of-colour-combinations</a> (MIT). Copyright (c) 2020 Matt DesLauriers.</p>' +
      '</div>' +
    '</div>';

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
    if (!overlay()) {
      var wrap = document.createElement("div");
      wrap.innerHTML = overlayHtml;
      document.body.appendChild(wrap.firstChild);
    }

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
