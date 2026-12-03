/* Photo matcher — the panel, and the card that can be saved.
   The maths is in matcher.js. Nothing here touches the network: the
   photo is read, shrunk and measured inside the page, and never sent
   anywhere. The panel's HTML is in index.html (id="match-overlay"). */
(function () {
  "use strict";

  var D = window.Dict;
  var M = window.Matcher;

  /* Knobs for the saved card (a PNG, in pixels). Colours come from the
     site's CSS variables (--paper, --ink, --ink-soft), so the card
     follows the theme. */
  var CARD = {
    width: 1080,
    height: 1350,
    margin: 64,        /* edge of the card to its content */
    gap: 24,           /* between photo, swatches and text */
    photoHeight: 560,
    font: 'Courier, "Courier New", monospace',
    /* Printed at the foot of the card. The colour names and hex values
       come from colorcombinations.org (CC BY 4.0), which asks for credit.
       Set to "" only if you stop printing names. */
    credit: "Data: colorcombinations.org, CC BY 4.0. Sanzo Wada, 1933."
  };

  /* Longest side of the copy of the photo kept for the card. */
  var PHOTO_MAX = 1200;

  var overlay = document.getElementById("match-overlay");
  if (!overlay) return;
  var panel = overlay.querySelector(".match-panel");
  var closeBtn = document.getElementById("match-close");
  var statusEl = document.getElementById("match-status");
  var resultsEl = document.getElementById("match-results");
  var paletteEl = document.getElementById("match-palette");
  var groupsEl = document.getElementById("match-groups");
  var cardEl = document.getElementById("match-card");
  var saveBtn = document.getElementById("match-save");

  var state = {
    photo: null,      /* canvas holding the photo, for the card */
    palette: [],
    results: null,
    selectedId: null,
    cardBlob: null,
    opener: null
  };

  /* ---------- open and close ---------- */

  function open(ev) {
    if (ev) ev.preventDefault();
    state.opener = document.activeElement;
    overlay.hidden = false;
    document.body.classList.add("match-open");
    closeBtn.focus();
  }

  function close() {
    if (overlay.hidden) return;
    overlay.hidden = true;
    document.body.classList.remove("match-open");
    if (state.opener && state.opener.focus) state.opener.focus();
    state.opener = null;
  }

  function focusables() {
    return panel.querySelectorAll(
      'input:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
    );
  }

  document.addEventListener("keydown", function (ev) {
    if (overlay.hidden) return;
    if (ev.key === "Escape") {
      ev.preventDefault();
      ev.stopPropagation();
      close();
    } else if (ev.key === "Tab") {
      /* keep Tab inside the dialog */
      var list = Array.prototype.filter.call(focusables(), function (el) { return el.offsetParent !== null || el.classList.contains("visually-hidden"); });
      if (!list.length) return;
      var first = list[0], last = list[list.length - 1];
      if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
    }
  }, true);

  document.addEventListener("click", function (ev) {
    if (ev.target.closest(".js-match")) open(ev);
    else if (ev.target.closest(".js-match-close")) { ev.preventDefault(); close(); }
  });

  /* ---------- reading the photo ---------- */

  function say(text) {
    statusEl.textContent = text;
  }

  function scaled(img, max) {
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;
    var s = Math.min(1, max / Math.max(w, h));
    var c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * s));
    c.height = Math.max(1, Math.round(h * s));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("unreadable")); };
      img.src = url;
    });
  }

  function onFile(file) {
    if (!file) return;
    say("Reading photo…");
    loadImage(file).then(function (img) {
      state.photo = scaled(img, PHOTO_MAX);
      var small = scaled(state.photo, M.SETTINGS.sampleMax);
      var data = small.getContext("2d").getImageData(0, 0, small.width, small.height).data;
      state.palette = M.extractPalette(data);
      if (!state.palette.length) throw new Error("empty");
      state.results = M.matchPalette(state.palette);
      state.selectedId = firstResult(state.results);
      renderResults();
      say("Found " + state.palette.length + " dominant colours and " + countResults(state.results) +
        " matching combinations. Choose one to build a card.");
    }).catch(function () {
      resultsEl.hidden = true;
      say("That file could not be read as a picture, or it has no visible pixels. Try a JPEG, PNG or WebP.");
    });
  }

  function countResults(r) {
    return r[2].length + r[3].length + r[4].length;
  }

  function firstResult(r) {
    var sizes = [4, 3, 2];
    for (var i = 0; i < sizes.length; i++) {
      if (r[sizes[i]].length) return r[sizes[i]][0].combo.id;
    }
    return null;
  }

  /* ---------- showing results ---------- */

  function renderPalette() {
    paletteEl.innerHTML = state.palette.map(function (p) {
      var near = M.nearestColor(p.lab);
      var pct = Math.round(p.share * 100);
      return '<li class="match-chip" style="background:' + p.hex + ";color:" + D.contrastInk(p.hex) + '">' +
        '<span class="match-chip-hex">' + D.formatHex(p.hex) + "</span>" +
        '<span class="match-chip-note">' + pct + "% of photo<br>nearest: " + D.escapeHtml(near.name) + "</span></li>";
    }).join("");
  }

  function rowHtml(r) {
    var combo = r.combo;
    var bars = D.comboColors(combo).map(function (c) {
      return '<span style="background:' + c.hex + '"></span>';
    }).join("");
    var phrase = D.escapeHtml(D.comboPhrase(combo));
    return '<li class="match-item">' +
      '<label class="match-row">' +
      '<input type="radio" name="match-pick" class="visually-hidden" value="' + combo.id + '"' +
      (combo.id === state.selectedId ? " checked" : "") + ">" +
      '<span class="match-bars">' + bars + "</span>" +
      '<span class="match-text"><span class="match-num">Combination ' + combo.id + " · fit " + r.fit + "%</span>" +
      '<span class="match-names">' + phrase + "</span></span></label>" +
      '<button type="button" class="match-view" data-combo-id="' + combo.id + '"' +
      ' aria-label="Open combination ' + combo.id + ': ' + phrase + '">Open</button></li>';
  }

  function renderResults() {
    renderPalette();
    var html = "";
    [4, 3, 2].forEach(function (n) {
      var list = state.results[n];
      html += '<section class="match-group" aria-labelledby="match-h' + n + '">' +
        '<h3 id="match-h' + n + '">' + n + " colours</h3>";
      html += list.length
        ? '<ul class="match-list">' + list.map(rowHtml).join("") + "</ul>"
        : '<p class="match-none">' + (state.palette.length < n
          ? "This photo has fewer than " + n + " distinct colours."
          : "No close " + n + "-colour match for this photo.") + "</p>";
      html += "</section>";
    });
    groupsEl.innerHTML = html;
    resultsEl.hidden = false;
    drawCard();
  }

  groupsEl.addEventListener("change", function (ev) {
    if (ev.target.name !== "match-pick") return;
    state.selectedId = Number(ev.target.value);
    drawCard();
  });

  /* "Open" shows the usual combination popup. The panel closes first and
     can be reopened from the footer; the last results are kept. */
  groupsEl.addEventListener("click", function (ev) {
    var btn = ev.target.closest(".match-view");
    if (!btn) return;
    var id = Number(btn.getAttribute("data-combo-id"));
    var link = document.querySelector(".js-match");
    close();
    if (link) link.focus();
    if (D.openComboAnywhere) D.openComboAnywhere(id);
  });

  /* ---------- the card ---------- */

  function cssVar(name, fallback) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  }

  /* Wrap text to a pixel width; returns an array of lines. */
  function wrap(ctx, text, width) {
    var words = text.split(" ");
    var lines = [];
    var line = "";
    words.forEach(function (w) {
      var test = line ? line + " " + w : w;
      if (line && ctx.measureText(test).width > width) { lines.push(line); line = w; }
      else line = test;
    });
    if (line) lines.push(line);
    return lines;
  }

  /* Draw `img` into the box, filling it and cropping the overflow. */
  function drawCover(ctx, img, x, y, w, h) {
    var s = Math.max(w / img.width, h / img.height);
    var sw = w / s, sh = h / s;
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  }

  function drawCard() {
    var combo = D.comboById(state.selectedId);
    if (!combo || !state.photo) { cardEl.hidden = true; saveBtn.disabled = true; return; }
    var W = CARD.width, H = CARD.height, Mg = CARD.margin, G = CARD.gap;
    var paper = cssVar("--paper", "#3f4a55");
    var ink = cssVar("--ink", "#f4f6f7");
    var soft = cssVar("--ink-soft", "#c5c9ce");
    cardEl.width = W;
    cardEl.height = H;
    var ctx = cardEl.getContext("2d");
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = "top";
    var inner = W - Mg * 2;
    var y = Mg;

    /* title */
    ctx.fillStyle = ink;
    ctx.font = "italic 26px " + CARD.font;
    ctx.fillText("A Dictionary of Color Combinations", Mg, y);
    y += 26 + G;

    /* photo */
    drawCover(ctx, state.photo, Mg, y, inner, CARD.photoHeight);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1;
    ctx.strokeRect(Mg + 0.5, y + 0.5, inner - 1, CARD.photoHeight - 1);
    y += CARD.photoHeight + G;

    /* swatches, side by side, each with its name and hex */
    var footerH = 28 + 8 + 18;
    var swH = H - Mg - footerH - G - y;
    var colors = D.comboColors(combo);
    var n = colors.length;
    var swW = (inner - G * (n - 1)) / n;
    colors.forEach(function (c, i) {
      var x = Mg + i * (swW + G);
      ctx.fillStyle = c.hex;
      ctx.fillRect(x, y, swW, swH);
      var tone = D.contrastInk(c.hex);
      ctx.fillStyle = tone;
      ctx.font = "italic 24px " + CARD.font;
      var lines = wrap(ctx, c.name, swW - 32);
      var ty = y + swH - 16 - 20 - lines.length * 30;
      lines.forEach(function (ln, k) { ctx.fillText(ln, x + 16, ty + k * 30); });
      ctx.font = "18px " + CARD.font;
      ctx.fillText(D.formatHex(c.hex), x + 16, y + swH - 16 - 18);
    });
    y += swH + G;

    /* footer: combination number, credit */
    ctx.fillStyle = ink;
    ctx.font = "28px " + CARD.font;
    ctx.fillText("COMBINATION " + combo.id, Mg, y);
    if (CARD.credit) {
      ctx.fillStyle = soft;
      ctx.font = "18px " + CARD.font;
      ctx.fillText(CARD.credit, Mg, y + 28 + 8);
    }

    cardEl.setAttribute("aria-label", "Preview of the card: your photo above combination " + combo.id +
      ", " + D.comboPhrase(combo));
    cardEl.hidden = false;
    saveBtn.disabled = false;
    /* Make the file now, so Save can hand it to the share sheet at once. */
    state.cardBlob = null;
    var drawnFor = combo.id;
    cardEl.toBlob(function (blob) {
      if (state.selectedId === drawnFor) state.cardBlob = blob;
    }, "image/png");
  }

  /* ---------- saving ---------- */

  function download(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function save() {
    var id = state.selectedId;
    if (!id || !state.cardBlob) return;
    var name = "color-card-combination-" + id + ".png";
    var file = new File([state.cardBlob], name, { type: "image/png" });
    /* Phones: the share sheet offers "Save Image" (Photos).
       Elsewhere, or if sharing is unavailable, download the PNG. */
    if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
      navigator.share({ files: [file], title: "Combination " + id }).then(function () {
        say("Card shared.");
      }).catch(function (err) {
        if (err && err.name === "AbortError") return;
        download(state.cardBlob, name);
        say("Card downloaded as " + name + ".");
      });
      return;
    }
    download(state.cardBlob, name);
    say("Card downloaded as " + name + ".");
  }

  saveBtn.addEventListener("click", save);

  document.getElementById("match-file").addEventListener("change", function (ev) {
    onFile(ev.target.files && ev.target.files[0]);
    ev.target.value = "";
  });
  document.getElementById("match-camera").addEventListener("change", function (ev) {
    onFile(ev.target.files && ev.target.files[0]);
    ev.target.value = "";
  });
})();
