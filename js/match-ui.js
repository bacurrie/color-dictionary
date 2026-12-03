/* Photo sampler — the upload step, the results panel, and the card
   that can be saved. The maths is in matcher.js. Nothing here touches
   the network: the photo is read, shrunk and measured inside the page,
   and never sent anywhere. The panel's HTML is in index.html
   (id="match-overlay"). */
(function () {
  "use strict";

  var D = window.Dict;
  var M = window.Matcher;

  /* Knobs for the saved card (a PNG, in pixels). The card is a 1×2
     stack with no padding, gaps, borders or text: a square photo on
     top, and a flush row of the extracted colours below.
       size      — width of the card, and the photo's side, in px
       rowRatio  — height of the colour row, as a fraction of `size`
     The card is then `size` wide and `size * (1 + rowRatio)` tall. */
  var CARD = {
    size: 1080,
    rowRatio: 0.25
  };

  /* Longest custom colour name, in characters. */
  var NAME_MAX = 24;

  /* Longest side of the copy of the photo kept for the card. */
  var PHOTO_MAX = 1200;

  var overlay = document.getElementById("match-overlay");
  if (!overlay) return;
  var panel = overlay.querySelector(".match-panel");
  var bodyEl = overlay.querySelector(".match-body");
  var closeBtn = document.getElementById("match-close");
  var uploadEl = document.getElementById("match-upload");
  var dropEl = document.getElementById("match-drop");
  var resultsEl = document.getElementById("match-results");
  var paletteEl = document.getElementById("match-palette");
  var groupsEl = document.getElementById("match-groups");
  var cardEl = document.getElementById("match-card");
  var saveBtn = document.getElementById("match-save");
  var newBtn = document.getElementById("match-new");
  var fileInput = document.getElementById("match-file");
  var cameraInput = document.getElementById("match-camera");

  var state = {
    photo: null,      /* canvas holding the photo, for the card */
    palette: [],
    defaults: [],     /* nearest dictionary name for each extracted colour */
    custom: [],       /* optional overrides; empty string means use default */
    results: null,
    cardBlob: null,
    opener: null
  };

  function displayName(i) {
    return state.custom[i] || state.defaults[i] || "";
  }

  function defaultNamesFor(palette) {
    return palette.map(function (c) {
      var near = c && c.lab ? M.nearestColor(c.lab) : null;
      return (near && near.name) || "";
    });
  }

  /* ---------- screens ---------- */

  function showUpload() {
    uploadEl.hidden = false;
    resultsEl.hidden = true;
    bodyEl.classList.remove("is-results");
  }

  function showResults() {
    uploadEl.hidden = true;
    resultsEl.hidden = false;
    bodyEl.classList.add("is-results");
  }

  /* ---------- open and close ---------- */

  function open(ev) {
    if (ev) ev.preventDefault();
    state.opener = document.activeElement;
    overlay.hidden = false;
    document.body.classList.add("match-open");
    if (state.results) showResults();
    else showUpload();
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
      if (ev.target && ev.target.closest && ev.target.closest(".match-name-input")) return;
      ev.preventDefault();
      ev.stopPropagation();
      close();
    } else if (ev.key === "Tab") {
      var list = Array.prototype.filter.call(focusables(), function (el) {
        return el.offsetParent !== null || el.classList.contains("visually-hidden");
      });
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
    var nodes = overlay.querySelectorAll(".match-status");
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = text;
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
      state.defaults = defaultNamesFor(state.palette);
      state.custom = state.palette.map(function () { return ""; });
      state.results = M.matchPalette(state.palette);
      renderResults();
      showResults();
      say("Found " + state.palette.length + " dominant colours and " +
        countResults(state.results) + " matching combinations.");
    }).catch(function () {
      showUpload();
      say("That file could not be read as a picture, or it has no visible pixels. Try a JPEG, PNG or WebP.");
    });
  }

  function countResults(r) {
    return r[2].length + r[3].length + r[4].length;
  }

  /* ---------- showing results ---------- */

  function nameButtonHtml(i) {
    var hex = D.formatHex(state.palette[i].hex);
    var name = displayName(i);
    var label = "Rename colour, currently " + name;
    return (
      '<button type="button" class="js-name-btn" data-index="' + i + '"' +
      ' aria-label="' + D.escapeHtml(label) + '">' + D.escapeHtml(name) + "</button>"
    );
  }

  function renderPalette() {
    if (state.defaults.length !== state.palette.length) {
      state.defaults = defaultNamesFor(state.palette);
      state.custom = state.palette.map(function () { return ""; });
    }
    paletteEl.innerHTML = state.palette.map(function (p, i) {
      var pct = Math.round(p.share * 100);
      return '<li class="match-chip" data-index="' + i + '" style="background:' + p.hex +
        ";color:" + D.contrastInk(p.hex) + '">' +
        '<span class="match-chip-hex">' + D.formatHex(p.hex) + "</span>" +
        '<span class="match-chip-note">' + pct + "% of photo</span>" +
        '<span class="match-chip-name">' + nameButtonHtml(i) + "</span></li>";
    }).join("");
  }

  function restoreNameButton(i) {
    var slot = paletteEl.querySelector('.match-chip[data-index="' + i + '"] .match-chip-name');
    if (!slot) return;
    slot.innerHTML = nameButtonHtml(i);
    var btn = slot.querySelector(".js-name-btn");
    if (btn) btn.focus();
  }

  function commitName(i, raw) {
    var next = String(raw || "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
    var def = state.defaults[i] || "";
    state.custom[i] = (!next || next === def) ? "" : next;
    restoreNameButton(i);
    drawCard();
  }

  function startNameEdit(i) {
    var chip = paletteEl.querySelector('.match-chip[data-index="' + i + '"]');
    if (!chip) return;
    var slot = chip.querySelector(".match-chip-name");
    var hex = D.formatHex(state.palette[i].hex);
    var current = displayName(i);
    var id = "match-name-" + i;
    slot.innerHTML =
      '<label class="visually-hidden" for="' + id + '">Name for colour ' + hex + "</label>" +
      '<input id="' + id + '" class="match-name-input" type="text" maxlength="' + NAME_MAX + '"' +
      ' value="' + D.escapeHtml(current) + '" autocomplete="off" spellcheck="false">';
    var input = slot.querySelector("input");
    var cancelled = false;
    input.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") {
        ev.preventDefault();
        ev.stopPropagation();
        input.blur();
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        cancelled = true;
        restoreNameButton(i);
      }
    });
    input.addEventListener("blur", function () {
      if (cancelled) return;
      commitName(i, input.value);
    });
    input.focus();
    input.select();
  }

  paletteEl.addEventListener("click", function (ev) {
    var btn = ev.target.closest(".js-name-btn");
    if (!btn || !paletteEl.contains(btn)) return;
    ev.preventDefault();
    startNameEdit(Number(btn.getAttribute("data-index")));
  });

  /* Same compact strip as the colour popup (mini-plate / mini-bars),
     with a small fit caption and an aria-label that names the plate. */
  function resultPlate(r) {
    var combo = r.combo;
    var bars = D.comboColors(combo).map(function (c) {
      return '<span style="background:' + c.hex + '"></span>';
    }).join("");
    var phrase = D.escapeHtml(D.comboPhrase(combo));
    var label = "Combination " + combo.id + ", " + phrase + ", fit " + r.fit + "%";
    return (
      '<button type="button" class="mini-plate is-compact js-match-combo" data-combo-id="' + combo.id + '"' +
      ' title="' + label + '"' +
      ' aria-label="' + label + '">' +
      '<span class="mini-bars">' + bars + "</span>" +
      '<span class="match-fit">Combination ' + combo.id + " · fit " + r.fit + "%</span>" +
      "</button>"
    );
  }

  function renderResults() {
    renderPalette();
    var html = "";
    [4, 3, 2].forEach(function (n) {
      var list = state.results[n];
      html += '<section class="match-group" aria-labelledby="match-h' + n + '">' +
        '<h3 id="match-h' + n + '">' + n + " colours</h3>";
      html += list.length
        ? '<div class="mini-grid" data-cols="1">' + list.map(resultPlate).join("") + "</div>"
        : '<p class="match-none">' + (state.palette.length < n
          ? "This photo has fewer than " + n + " distinct colours."
          : "No close " + n + "-colour match for this photo.") + "</p>";
      html += "</section>";
    });
    groupsEl.innerHTML = html;
    resultsEl.hidden = false;
    drawCard();
  }

  /* A result strip opens the usual combination popup. The panel closes
     first and can be reopened from the footer; the last results are kept. */
  groupsEl.addEventListener("click", function (ev) {
    var btn = ev.target.closest(".js-match-combo");
    if (!btn) return;
    ev.preventDefault();
    ev.stopPropagation();
    var id = Number(btn.getAttribute("data-combo-id"));
    var link = document.querySelector(".js-match");
    close();
    if (link) link.focus();
    if (D.openComboAnywhere) D.openComboAnywhere(id);
  });

  /* ---------- the card ---------- */

  /* Draw `img` into a square, filling it and cropping the overflow
     from the centre (cover, 1:1). */
  function drawCoverSquare(ctx, img, size) {
    var side = Math.min(img.width, img.height);
    var sx = (img.width - side) / 2;
    var sy = (img.height - side) / 2;
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  }

  /* Fit `text` into `maxWidth` pixels, adding an ellipsis if it overflows. */
  function fitText(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    var ell = "…";
    var i = text.length;
    while (i > 0 && ctx.measureText(text.slice(0, i) + ell).width > maxWidth) i--;
    return i > 0 ? text.slice(0, i) + ell : ell;
  }

  function drawCard() {
    if (!state.photo || !state.palette.length) {
      cardEl.hidden = true;
      saveBtn.disabled = true;
      return;
    }
    var side = CARD.size;
    var rowH = Math.round(side * CARD.rowRatio);
    var W = side;
    var H = side + rowH;
    cardEl.width = W;
    cardEl.height = H;
    var ctx = cardEl.getContext("2d");
    drawCoverSquare(ctx, state.photo, side);
    var colors = state.palette;
    var n = colors.length;
    var y = side;
    var cardFont = "22px Courier, \"Courier New\", monospace";
    colors.forEach(function (c, i) {
      var x = Math.round(i * W / n);
      var next = Math.round((i + 1) * W / n);
      ctx.fillStyle = c.hex;
      ctx.fillRect(x, y, next - x, rowH);
      var ink = D.contrastInk(c.hex);
      var hex = D.formatHex(c.hex);
      var name = displayName(i);
      ctx.fillStyle = ink;
      ctx.font = cardFont;
      ctx.textBaseline = "bottom";
      ctx.fillText(hex, x + 16, y + rowH - 16);
      if (name) {
        ctx.fillText(fitText(ctx, name, next - x - 32), x + 16, y + rowH - 16 - 28);
      }
    });

    var summary = colors.map(function (c, i) {
      var bit = D.formatHex(c.hex);
      var name = displayName(i);
      if (name) bit = name + " " + bit;
      return bit;
    }).join(", ");
    cardEl.setAttribute("aria-label",
      "Preview of the card: your photo, cropped to a square, above its " +
      colors.length + " dominant colours: " + summary);
    cardEl.hidden = false;
    saveBtn.disabled = false;
    state.cardBlob = null;
    var drawnFor = summary;
    cardEl.toBlob(function (blob) {
      var now = state.palette.map(function (c, i) {
        var bit = D.formatHex(c.hex);
        var name = displayName(i);
        if (name) bit = name + " " + bit;
        return bit;
      }).join(", ");
      if (now === drawnFor) state.cardBlob = blob;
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
    if (!state.cardBlob) return;
    var name = "color-card.png";
    var file = new File([state.cardBlob], name, { type: "image/png" });
    /* Phones: the share sheet offers "Save Image" (Photos).
       Elsewhere, or if sharing is unavailable, download the PNG. */
    if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
      navigator.share({ files: [file], title: "Color card" }).then(function () {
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

  fileInput.addEventListener("change", function (ev) {
    onFile(ev.target.files && ev.target.files[0]);
    ev.target.value = "";
  });
  cameraInput.addEventListener("change", function (ev) {
    onFile(ev.target.files && ev.target.files[0]);
    ev.target.value = "";
  });

  newBtn.addEventListener("click", function () {
    showUpload();
    say("");
    if (dropEl) dropEl.focus();
  });

  function isImageFile(file) {
    return file && (!file.type || file.type.indexOf("image/") === 0);
  }

  function fileFromDrop(ev) {
    var dt = ev.dataTransfer;
    if (!dt) return null;
    if (dt.files && dt.files.length) return dt.files[0];
    return null;
  }

  /* The drop zone is only on the upload step. A drag over the
     results screen is ignored so that screen stays upload-free. */
  if (dropEl) {
    dropEl.addEventListener("click", function (ev) {
      if (ev.target.closest("label, input, button, a")) return;
      fileInput.click();
    });
    dropEl.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        fileInput.click();
      }
    });
    dropEl.addEventListener("dragenter", function (ev) {
      ev.preventDefault();
      dropEl.classList.add("is-drag");
    });
    dropEl.addEventListener("dragover", function (ev) {
      ev.preventDefault();
      ev.dataTransfer.dropEffect = "copy";
      dropEl.classList.add("is-drag");
    });
    dropEl.addEventListener("dragleave", function (ev) {
      if (!dropEl.contains(ev.relatedTarget)) dropEl.classList.remove("is-drag");
    });
    dropEl.addEventListener("drop", function (ev) {
      ev.preventDefault();
      dropEl.classList.remove("is-drag");
      var file = fileFromDrop(ev);
      if (!isImageFile(file)) {
        say("That file could not be read as a picture, or it has no visible pixels. Try a JPEG, PNG or WebP.");
        return;
      }
      onFile(file);
    });
  }

  /* Stop a dropped file from navigating the tab away, even if it
     is not dropped on the zone. */
  overlay.addEventListener("dragover", function (ev) { ev.preventDefault(); });
  overlay.addEventListener("drop", function (ev) { ev.preventDefault(); });
})();
