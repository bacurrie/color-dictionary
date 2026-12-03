(function (global) {
  "use strict";

  var DATA = global.COLOR_DICTIONARY;
  if (!DATA) {
    throw new Error("COLOR_DICTIONARY failed to load");
  }

  var colorsById = {};
  var colorsBySlug = {};
  var combosById = {};
  var i;
  for (i = 0; i < DATA.colors.length; i++) {
    colorsById[DATA.colors[i].id] = DATA.colors[i];
    colorsBySlug[DATA.colors[i].slug] = DATA.colors[i];
  }
  for (i = 0; i < DATA.combinations.length; i++) {
    combosById[DATA.combinations[i].id] = DATA.combinations[i];
  }

  var ROMAN = ["I", "II", "III", "IV", "V", "VI"];
  var MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  var WEEKDAYS = [
    "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"
  ];

  function colorById(id) {
    return colorsById[id];
  }

  function colorBySlug(slug) {
    return colorsBySlug[slug];
  }

  function comboById(id) {
    return combosById[id];
  }

  function comboColors(combo) {
    return combo.colors.map(colorById);
  }

  function comboPhrase(combo) {
    var names = comboColors(combo).map(function (c) { return c.name; });
    if (names.length <= 2) return names.join(" & ");
    return names.slice(0, -1).join(", ") + " & " + names[names.length - 1];
  }

  function volumeLabel(n) {
    return "Volume " + (ROMAN[n - 1] || n);
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function isoDate(d) {
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function parseIsoDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || "");
    if (!m) return null;
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (isoDate(d) !== s) return null;
    return d;
  }

  function formatLongDate(d) {
    return WEEKDAYS[d.getDay()] + ", " + d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear();
  }

  function addDays(d, n) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  }

  /* Local calendar day count since 1 January 1970, then cycle 1..348. */
  function comboIdForDate(d) {
    var days = Math.round(
      (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(1970, 0, 1)) / 86400000
    );
    var count = DATA.meta.combinationCount;
    return ((days % count) + count) % count + 1;
  }

  function hexToRgb(hex) {
    var h = hex.replace("#", "");
    if (h.length === 3) {
      h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    }
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16)
    };
  }

  function channel(c) {
    c = c / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  function contrastInk(hex) {
    var rgb = hexToRgb(hex);
    var L = 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
    return L > 0.45 ? "#1c1814" : "#f4f6f7";
  }

  function formatHex(hex) {
    return hex.toUpperCase();
  }

  function formatRgb(color) {
    return color.rgb[0] + ", " + color.rgb[1] + ", " + color.rgb[2];
  }

  function formatCmyk(color) {
    return color.cmyk[0] + ", " + color.cmyk[1] + ", " + color.cmyk[2] + ", " + color.cmyk[3];
  }

  function formatLab(color) {
    return color.lab[0].toFixed(1) + ", " + color.lab[1].toFixed(1) + ", " + color.lab[2].toFixed(1);
  }

  function fullValues(color) {
    return (
      color.name +
      " — " + formatHex(color.hex) +
      " — RGB " + formatRgb(color) +
      " — CMYK " + formatCmyk(color) +
      " — Lab " + formatLab(color)
    );
  }

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.setAttribute("aria-hidden", "true");
    ta.style.position = "fixed";
    ta.style.top = "0";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    var ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (e) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () {
        if (!fallbackCopy(text)) throw new Error("copy failed");
      });
    }
    return new Promise(function (resolve, reject) {
      if (fallbackCopy(text)) resolve();
      else reject(new Error("copy failed"));
    });
  }

  var toastTimer = null;

  function toast(message) {
    var el = document.getElementById("toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove("is-on");
    }, 1800);
  }

  function copyColor(color, full) {
    var text = full ? fullValues(color) : formatHex(color.hex);
    return copyText(text).then(function () {
      toast(full ? "Copied full values" : "Copied " + formatHex(color.hex));
    }).catch(function () {
      toast("Could not copy");
    });
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function swatchInnerHtml(color, opts) {
    opts = opts || {};
    var html =
      '<span class="swatch-name">' + escapeHtml(color.name) + "</span>" +
      '<span class="swatch-hex">' + formatHex(color.hex) + "</span>";
    if (opts.details !== false) {
      html +=
        '<span class="swatch-meta">RGB ' + formatRgb(color) + "<br>CMYK " + formatCmyk(color) + "</span>";
    }
    html += '<span class="swatch-actions">';
    html += '<button type="button" class="text-btn js-copy-hex-btn" data-color-id="' + color.id + '">Copy hex</button>';
    html += '<button type="button" class="text-btn js-copy-full" data-color-id="' + color.id + '">Copy values</button>';
    if (opts.more === true) {
      var moreBase = opts.moreBase || "index.html";
      html +=
        '<a class="more-link" href="' + moreBase + "#color-" + encodeURIComponent(color.slug) + '">All plates</a>';
    }
    html += "</span>";
    return html;
  }

  function renderPlate(container, combo, opts) {
    opts = opts || {};
    var colors = comboColors(combo);
    var html = '<div class="plate-swatches" data-count="' + colors.length + '">';
    colors.forEach(function (color) {
      var ink = contrastInk(color.hex);
      var goto = opts.gotoColors !== false;
      var cls = "swatch" + (goto ? " js-goto-color" : " js-copy-hex");
      var role = goto ? "link" : "button";
      var label = goto
        ? escapeHtml(color.name) + ", " + formatHex(color.hex) + ". Click to see combinations."
        : escapeHtml(color.name) + ", " + formatHex(color.hex) + ". Click to copy hex.";
      html +=
        '<div class="' + cls + '" tabindex="0" role="' + role + '" data-color-id="' + color.id + '"' +
        ' data-color-slug="' + escapeHtml(color.slug) + '"' +
        ' style="background:' + color.hex + ";color:" + ink + ';"' +
        ' aria-label="' + label + '">' +
        swatchInnerHtml(color, opts) +
        "</div>";
    });
    html += "</div>";
    container.innerHTML = html;
  }

  function renderMiniPlate(combo, opts) {
    var colors = comboColors(combo);
    var bars = colors.map(function (c) {
      return '<span style="background:' + c.hex + '"></span>';
    }).join("");
    var compact = opts && opts.compact;
    var phrase = escapeHtml(comboPhrase(combo));
    var label = compact
      ? ""
      : '<span class="mini-label"><span class="mini-num">Combination ' + combo.id + "</span>" + phrase + "</span>";
    return (
      '<button type="button" class="mini-plate js-open-combo' + (compact ? " is-compact" : "") +
      '" data-combo-id="' + combo.id + '"' +
      ' title="' + phrase + '"' +
      ' aria-label="Combination ' + combo.id + ", " + phrase + '">' +
      '<span class="mini-bars" data-count="' + colors.length + '">' + bars + "</span>" +
      label + "</button>"
    );
  }

  function bindCopies(root) {
    function fromEvent(ev, forceFull) {
      var hexBtn = ev.target.closest(".js-copy-hex-btn");
      if (hexBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        var hexColor = colorById(Number(hexBtn.getAttribute("data-color-id")));
        if (hexColor) copyColor(hexColor, false);
        return "copy";
      }
      var fullBtn = ev.target.closest(".js-copy-full");
      if (fullBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        var fullColor = colorById(Number(fullBtn.getAttribute("data-color-id")));
        if (fullColor) copyColor(fullColor, true);
        return "copy";
      }
      if (ev.target.closest("a, button, .js-open-color, .js-open-combo, .js-goto-color")) return;
      var hexSrc = ev.target.closest(".js-copy-hex");
      if (hexSrc) {
        var color = colorById(Number(hexSrc.getAttribute("data-color-id")));
        if (color) copyColor(color, forceFull || ev.shiftKey);
        return "copy";
      }
    }
    root.addEventListener("click", function (ev) { fromEvent(ev, false); });
    root.addEventListener("keydown", function (ev) {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      if (!ev.target.closest(".js-copy-hex")) return;
      ev.preventDefault();
      fromEvent(ev, ev.shiftKey);
    });
  }

  function bindGotoColors(root, hrefFor) {
    function go(swatch) {
      var slug = swatch && swatch.getAttribute("data-color-slug");
      if (slug) location.assign(hrefFor(slug));
    }
    root.addEventListener("click", function (ev) {
      if (ev.target.closest("button, a, .js-copy-hex-btn, .js-copy-full")) return;
      var swatch = ev.target.closest(".js-goto-color");
      if (!swatch || (root !== document && !root.contains(swatch))) return;
      ev.preventDefault();
      go(swatch);
    });
    root.addEventListener("keydown", function (ev) {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      if (ev.target.closest("button, a")) return;
      var swatch = ev.target.closest(".js-goto-color");
      if (!swatch || ev.target !== swatch) return;
      ev.preventDefault();
      go(swatch);
    });
  }

  function registerWorker() {
    if (!("serviceWorker" in navigator)) return;
    if (location.protocol === "file:") return;
    navigator.serviceWorker.register("./sw.js").catch(function () {});
  }

  global.Dict = {
    DATA: DATA,
    colorById: colorById,
    colorBySlug: colorBySlug,
    comboById: comboById,
    comboColors: comboColors,
    comboPhrase: comboPhrase,
    volumeLabel: volumeLabel,
    isoDate: isoDate,
    parseIsoDate: parseIsoDate,
    formatLongDate: formatLongDate,
    addDays: addDays,
    comboIdForDate: comboIdForDate,
    contrastInk: contrastInk,
    formatHex: formatHex,
    formatRgb: formatRgb,
    formatCmyk: formatCmyk,
    fullValues: fullValues,
    copyText: copyText,
    copyColor: copyColor,
    toast: toast,
    escapeHtml: escapeHtml,
    renderPlate: renderPlate,
    renderMiniPlate: renderMiniPlate,
    bindCopies: bindCopies,
    bindGotoColors: bindGotoColors,
    registerWorker: registerWorker,
    syncHeaderOffset: syncChromeOffsets,
    syncChromeOffsets: syncChromeOffsets
  };

  function px(n) {
    return Math.round(n) + "px";
  }

  function syncChromeOffsets() {
    var header = document.querySelector(".site-header");
    var footer = document.querySelector(".site-footer");
    var headerBottom = header ? header.getBoundingClientRect().bottom : 0;
    var footerTop = footer ? footer.getBoundingClientRect().top : window.innerHeight;
    var padLeft = header ? parseFloat(getComputedStyle(header).paddingLeft) : 0;
    var padRight = header ? parseFloat(getComputedStyle(header).paddingRight) : 0;
    var root = document.documentElement;
    /* Vertical edges snap to whole pixels to meet the header and footer.
       Horizontal insets floor, rather than round, so a fractional
       --page-left (0.85rem is 13.6px) cannot leave a sliver of the
       swatch grid visible on the left of the panel. */
    root.style.setProperty("--header-bottom", px(headerBottom));
    root.style.setProperty("--footer-top", px(footerTop));
    root.style.setProperty("--popup-bottom", px(window.innerHeight - footerTop));
    root.style.setProperty("--popup-span", px(Math.max(0, footerTop - headerBottom)));
    root.style.setProperty("--popup-left", Math.floor(padLeft) + "px");
    root.style.setProperty("--popup-right", Math.floor(padRight) + "px");
  }

  function bindChromeOffsets() {
    syncChromeOffsets();
    window.addEventListener("resize", syncChromeOffsets);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindChromeOffsets);
  } else {
    bindChromeOffsets();
  }
})(window);
