/* About panel: fetches about.md and renders it with js/markdown.js. */
(function () {
  "use strict";

  var ABOUT_SRC = "about.md";

  /* Shown when about.md cannot be fetched (typical on file://). */
  var fallbackMd =
    "## About\n\n" +
    "The full About text is in [about.md](about.md). It loads when this site is served over the web " +
    "(for example, run `python3 -m http.server` in this folder). Opening the HTML file directly cannot fetch it.\n\n" +
    "Data: [The Dictionary of Color Combinations](https://colorcombinations.org/data/) (colorcombinations.org), CC BY 4.0. " +
    "CMYK, Lab, and volume order from [mattdesl/dictionary-of-colour-combinations](https://github.com/mattdesl/dictionary-of-colour-combinations) (MIT). " +
    "Copyright (c) 2020 Matt DesLauriers.\n";

  var overlayHtml =
    '<div id="about-overlay" class="about-overlay" hidden>' +
      '<div class="about-backdrop js-about-close" aria-hidden="true"></div>' +
      '<div class="about-panel" role="dialog" aria-modal="true" aria-labelledby="about-title" tabindex="-1">' +
        '<button type="button" class="about-close js-about-close" aria-label="Close">Close</button>' +
        '<div class="about-body"></div>' +
      '</div>' +
    '</div>';

  var lastFocus = null;

  function overlay() {
    return document.getElementById("about-overlay");
  }

  function aboutBody() {
    var el = overlay();
    return el ? el.querySelector(".about-body") : null;
  }

  function setAboutHtml(html) {
    var body = aboutBody();
    if (!body) return;
    body.innerHTML = html;
    var heading = body.querySelector("h1, h2, h3, h4, h5, h6");
    if (heading) {
      heading.id = "about-title";
    } else {
      var title = document.createElement("h2");
      title.id = "about-title";
      title.textContent = "About";
      body.insertBefore(title, body.firstChild);
    }
  }

  function renderMarkdown(md) {
    var parse = window.markdownToHtml;
    if (typeof parse === "function") {
      setAboutHtml(parse(md));
    } else {
      setAboutHtml("<p>About text could not be rendered.</p>");
    }
  }

  function loadAbout() {
    renderMarkdown(fallbackMd);
    if (location.protocol === "file:" || typeof fetch !== "function") return;
    fetch(ABOUT_SRC)
      .then(function (res) {
        if (!res.ok) throw new Error("about.md " + res.status);
        return res.text();
      })
      .then(function (text) {
        renderMarkdown(text);
      })
      .catch(function () {
        renderMarkdown(fallbackMd);
      });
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
    loadAbout();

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
