(function () {
  "use strict";

  var D = window.Dict;
  var gridEl = document.getElementById("swatch-grid");
  var hoverNameEl = document.getElementById("hover-name");
  var hoverLeader = document.getElementById("hover-leader");
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  var overlayEl = document.getElementById("overlay");
  var overlayBody = document.getElementById("overlay-body");
  var overlayClose = document.getElementById("overlay-close");
  var hoveredId = null;
  var hoverFrozen = false;
  var ignoreFocus = false;
  var selectedId = null;
  var lastFocus = null;
  var filterSize = 0; /* 0 = all, else 2, 3, or 4 */

  var colorSizes = {};
  D.DATA.combinations.forEach(function (combo) {
    var n = combo.colors.length;
    combo.colors.forEach(function (id) {
      if (!colorSizes[id]) colorSizes[id] = {};
      colorSizes[id][n] = true;
    });
  });

  function sizeFromUrl() {
    var s = new URLSearchParams(location.search).get("size");
    if (s === "2" || s === "3" || s === "4") return Number(s);
    return 0;
  }

  function pageUrl(hash) {
    var q = filterSize ? "?size=" + filterSize : "";
    var h = hash ? "#" + String(hash).replace(/^#/, "") : "";
    return "index.html" + q + h;
  }

  function parseHash() {
    var raw = (location.hash || "").replace(/^#/, "");
    var colorMatch = /^color-(.+)$/i.exec(raw);
    if (colorMatch) {
      var token = decodeURIComponent(colorMatch[1]);
      var bySlug = D.colorBySlug(token);
      if (bySlug) return { type: "color", color: bySlug };
      var asId = Number(token);
      if (asId >= 1 && asId <= D.DATA.colors.length) {
        return { type: "color", color: D.colorById(asId) };
      }
      return { type: "none" };
    }
    var comboMatch = /^(?:combo-)?(\d+)$/i.exec(raw);
    if (comboMatch) {
      var id = Number(comboMatch[1]);
      var combo = D.comboById(id);
      if (combo) return { type: "combo", combo: combo };
    }
    return { type: "none" };
  }

  function colorMatches(id) {
    return !filterSize || (colorSizes[id] && colorSizes[id][filterSize]);
  }

  function combosForColor(color) {
    var list = color.combinations.map(D.comboById);
    if (!filterSize) return list;
    return list.filter(function (combo) {
      return combo.colors.length === filterSize;
    });
  }

  function visibleCount() {
    var chips = gridEl.querySelectorAll(".chip");
    var n = 0;
    for (var i = 0; i < chips.length; i++) {
      if (!chips[i].hidden) n++;
    }
    return n;
  }

  function layoutGrid() {
    var count = visibleCount() || 1;
    var w = gridEl.clientWidth;
    var styles = window.getComputedStyle(document.documentElement);
    var mobileMax = parseFloat(styles.getPropertyValue("--mobile-max")) || 599;
    var minChip = parseFloat(styles.getPropertyValue("--swatch-min-chip")) || 36;
    var mobile = window.matchMedia("(max-width: " + mobileMax + "px)").matches;
    if (mobile) {
      if (w < 2) return;
      var cols = Math.max(5, Math.min(count, Math.floor(w / minChip) || 5));
      gridEl.style.setProperty("--cols", String(cols));
      gridEl.style.setProperty("--rows", String(Math.ceil(count / cols)));
      return;
    }
    var h = gridEl.clientHeight;
    if (w < 2 || h < 2) return;
    var gap = parseFloat(styles.getPropertyValue("--swatch-grid-gap")) || 2;
    var bestCols = 1;
    var bestScore = -1;
    var cols;
    for (cols = 1; cols <= count; cols++) {
      var rows = Math.ceil(count / cols);
      var cellW = (w - gap * (cols - 1)) / cols;
      var cellH = (h - gap * (rows - 1)) / rows;
      if (cellW < 4 || cellH < 4) continue;
      var squareness = Math.min(cellW, cellH) / Math.max(cellW, cellH);
      var leftover = cols * rows - count;
      var score = cellW * cellH * (0.5 + 0.5 * squareness) - leftover * 10;
      if (score > bestScore) {
        bestScore = score;
        bestCols = cols;
      }
    }
    gridEl.style.setProperty("--cols", String(bestCols));
    gridEl.style.setProperty("--rows", String(Math.ceil(count / bestCols)));
  }

  function updateFilterButtons() {
    var buttons = document.querySelectorAll(".size-btn");
    for (var i = 0; i < buttons.length; i++) {
      var value = buttons[i].getAttribute("data-size");
      var active = filterSize ? value === String(filterSize) : value === "all";
      buttons[i].classList.toggle("is-active", active);
      buttons[i].setAttribute("aria-pressed", active ? "true" : "false");
    }
  }

  function applyFilter() {
    var chips = gridEl.querySelectorAll(".chip");
    for (var i = 0; i < chips.length; i++) {
      var id = Number(chips[i].getAttribute("data-color-id"));
      chips[i].hidden = !colorMatches(id);
    }
    updateFilterButtons();
    layoutGrid();
  }

  function renderGrid() {
    var html = "";
    D.DATA.colors.forEach(function (c) {
      html +=
        '<button type="button" class="chip js-open-color" role="listitem" data-color-id="' + c.id + '"' +
        ' style="background:' + c.hex + '"' +
        ' aria-label="' + D.escapeHtml(c.name) + ", " + D.formatHex(c.hex) +
        '. Click to copy hex and show plates."></button>';
    });
    gridEl.innerHTML = html;
    applyFilter();
  }

  function showLabel(color) {
    if (hoverNameEl) {
      hoverNameEl.textContent = (color && finePointer.matches) ? color.name : "";
    }
    placeHoverLabel();
    syncHoverChrome();
  }

  /* Keep the name optically centred, but never overlapping the
     size filters. --space is the gap between the two. If the name
     is too long for the remaining width, it is limited to that
     width (and may wrap) and recentred in the space to the right
     of the filters. The leader aims at the name's measured centre. */
  function placeHoverLabel() {
    var label = document.getElementById("hover-label");
    var filter = document.querySelector(".size-filter");
    var row = document.querySelector(".hover-row");
    if (!label) return;
    label.style.left = "50%";
    label.style.maxWidth = "";
    if (!hoverNameEl || !hoverNameEl.textContent || !filter || !row) return;

    var gap = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--space"));
    if (isNaN(gap)) gap = 0;
    var rowR = row.getBoundingClientRect();
    var padRight = parseFloat(getComputedStyle(row).paddingRight) || 0;
    var minLeft = filter.getBoundingClientRect().right + gap;
    var maxRight = rowR.right - padRight;
    var avail = maxRight - minLeft;
    if (avail < 1) return;

    var l = label.getBoundingClientRect();
    if (l.width > avail) {
      label.style.maxWidth = avail + "px";
      l = label.getBoundingClientRect();
    }
    var width = l.width;
    var center = rowR.left + rowR.width / 2;
    if (center - width / 2 < minLeft) {
      center = minLeft + width / 2;
      if (center + width / 2 > maxRight) center = minLeft + avail / 2;
      label.style.left = (center - rowR.left) + "px";
    }
  }

  function refreshLabel() {
    if (hoverFrozen) {
      showLabel(null);
      return;
    }
    if (hoveredId) showLabel(D.colorById(hoveredId));
    else showLabel(null);
  }

  /* Hide the hover name until the pointer moves onto a swatch again
     (or a chip receives focus from the keyboard). */
  function freezeHover() {
    hoverFrozen = true;
    hoveredId = null;
    showLabel(null);
  }

  function hoverEffectOn() {
    return finePointer.matches
      && !document.body.classList.contains("overlay-open")
      && !document.body.classList.contains("about-open")
      && !hoverFrozen
      && hoveredId
      && hoverNameEl
      && hoverNameEl.textContent;
  }

  function clearHoverChrome() {
    var chips = gridEl.querySelectorAll(".chip.is-hover");
    for (var i = 0; i < chips.length; i++) chips[i].classList.remove("is-hover");
    if (hoverLeader) {
      hoverLeader.setAttribute("hidden", "");
      while (hoverLeader.firstChild) hoverLeader.removeChild(hoverLeader.firstChild);
    }
  }

  /* Distance along the ray (ax, ay) + t*(ux, uy) at which it first
     enters the axis-aligned rectangle, or -1 if it misses. */
  function rayEnter(ax, ay, ux, uy, rect) {
    var tmin = 0;
    var tmax = Infinity;
    if (Math.abs(ux) < 1e-9) {
      if (ax < rect.left || ax > rect.right) return -1;
    } else {
      var tx1 = (rect.left - ax) / ux;
      var tx2 = (rect.right - ax) / ux;
      tmin = Math.max(tmin, Math.min(tx1, tx2));
      tmax = Math.min(tmax, Math.max(tx1, tx2));
    }
    if (Math.abs(uy) < 1e-9) {
      if (ay < rect.top || ay > rect.bottom) return -1;
    } else {
      var ty1 = (rect.top - ay) / uy;
      var ty2 = (rect.bottom - ay) / uy;
      tmin = Math.max(tmin, Math.min(ty1, ty2));
      tmax = Math.min(tmax, Math.max(ty1, ty2));
    }
    if (tmax < tmin) return -1;
    return tmin;
  }

  /* One straight leader from the swatch's top-center toward the
     centre of the hover name. The angle is only those two points.
     The line stops --hover-leader-gap short of the name box, measured
     along the line, so it does not run through the letters. */
  function syncHoverChrome() {
    if (!hoverEffectOn()) {
      clearHoverChrome();
      return;
    }
    var chip = gridEl.querySelector('.chip[data-color-id="' + hoveredId + '"]');
    if (!chip || chip.hidden) {
      clearHoverChrome();
      return;
    }
    var chips = gridEl.querySelectorAll(".chip");
    for (var i = 0; i < chips.length; i++) {
      chips[i].classList.toggle("is-hover", chips[i] === chip);
    }
    if (!hoverLeader) return;

    var chipR = chip.getBoundingClientRect();
    var nameR = hoverNameEl.getBoundingClientRect();
    if (chipR.width < 1 || nameR.width < 1) {
      clearHoverChrome();
      return;
    }

    var styles = getComputedStyle(document.documentElement);
    var gap = parseFloat(styles.getPropertyValue("--hover-leader-gap"));
    if (isNaN(gap)) gap = 4;

    var sx = chipR.left + chipR.width / 2;
    var sy = chipR.top;
    var lx = nameR.left + nameR.width / 2;
    var ly = nameR.top + nameR.height / 2;
    var dx = lx - sx;
    var dy = ly - sy;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len < 1) {
      hoverLeader.setAttribute("hidden", "");
      while (hoverLeader.firstChild) hoverLeader.removeChild(hoverLeader.firstChild);
      return;
    }
    var ux = dx / len;
    var uy = dy / len;
    var tEnter = rayEnter(sx, sy, ux, uy, nameR);
    var tEnd = (tEnter < 0 ? len : tEnter) - gap;
    if (tEnd < 1) {
      hoverLeader.setAttribute("hidden", "");
      while (hoverLeader.firstChild) hoverLeader.removeChild(hoverLeader.firstChild);
      return;
    }
    var ex = sx + ux * tEnd;
    var ey = sy + uy * tEnd;
    var d = "M " + sx + " " + sy + " L " + ex + " " + ey;

    var vw = window.innerWidth;
    var vh = window.innerHeight;
    hoverLeader.setAttribute("width", String(vw));
    hoverLeader.setAttribute("height", String(vh));
    hoverLeader.setAttribute("viewBox", "0 0 " + vw + " " + vh);
    var path = hoverLeader.querySelector("path");
    if (!path) {
      path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      hoverLeader.appendChild(path);
    }
    path.setAttribute("d", d);
    hoverLeader.removeAttribute("hidden");
  }

  function setSelectedChip(colorId) {
    selectedId = colorId || null;
    var chips = gridEl.querySelectorAll(".chip");
    for (var i = 0; i < chips.length; i++) {
      var id = Number(chips[i].getAttribute("data-color-id"));
      chips[i].classList.toggle("is-selected", colorId && id === colorId);
    }
    refreshLabel();
  }

  function openOverlay() {
    overlayEl.hidden = false;
    document.body.classList.add("overlay-open");
    if (overlayClose) overlayClose.focus();
  }

  function closeOverlay(fromUser) {
    overlayEl.hidden = true;
    overlayEl.classList.remove("is-combo", "is-color");
    overlayBody.innerHTML = "";
    document.body.classList.remove("overlay-open");
    setSelectedChip(null);
    freezeHover();
    document.title = "A Dictionary of Color Combinations";
    if (fromUser) {
      history.pushState({}, "", pageUrl());
    }
    if (lastFocus && lastFocus.focus) {
      ignoreFocus = true;
      lastFocus.focus();
      lastFocus = null;
      ignoreFocus = false;
    }
  }

  function renderColor(color) {
    overlayEl.classList.remove("is-combo");
    overlayEl.classList.add("is-color");
    var ink = D.contrastInk(color.hex);
    var combos = combosForColor(color);
    var heading = combos.length + " combination" + (combos.length === 1 ? "" : "s");
    if (filterSize) heading += " of " + filterSize;
    heading += " with " + D.escapeHtml(color.name);
    overlayBody.innerHTML =
      '<div class="color-select">' +
      '<div class="color-stage" style="background:' + color.hex + ";color:" + ink + '">' +
      '<div class="color-meta">' +
      '<span class="swatch-name" id="overlay-title">' + D.escapeHtml(color.name) + "</span>" +
      '<span class="swatch-hex">' + D.formatHex(color.hex) + "</span>" +
      '<span class="swatch-meta">RGB ' + D.formatRgb(color) + "<br>CMYK " + D.formatCmyk(color) +
      "<br>Lab " + color.lab[0].toFixed(1) + ", " + color.lab[1].toFixed(1) + ", " + color.lab[2].toFixed(1) + "</span>" +
      '<span class="swatch-actions">' +
      '<button type="button" class="text-btn js-copy-hex-btn" data-color-id="' + color.id + '">Copy hex</button>' +
      '<button type="button" class="text-btn js-copy-full" data-color-id="' + color.id + '">Copy values</button>' +
      "</span></div></div>" +
      '<div class="combo-strip">' +
      "<h2>" + heading + "</h2>" +
      '<div class="mini-grid">' + combos.map(function (c) { return D.renderMiniPlate(c, { compact: true }); }).join("") + "</div>" +
      "</div></div>";
    setSelectedChip(color.id);
    document.title = color.name + " — A Dictionary of Color Combinations";
    openOverlay();
  }

  function renderCombo(combo) {
    overlayEl.classList.remove("is-color");
    overlayEl.classList.add("is-combo");
    overlayBody.innerHTML =
      '<div id="stage-plate" class="plate"></div>' +
      '<span id="overlay-title" class="visually-hidden">' + D.escapeHtml(D.comboPhrase(combo)) + "</span>";
    D.renderPlate(document.getElementById("stage-plate"), combo, {
      more: false,
      details: true,
      gotoColors: true
    });
    setSelectedChip(null);
    document.title = D.comboPhrase(combo) + " — A Dictionary of Color Combinations";
    openOverlay();
  }

  function apply() {
    var state = parseHash();
    if (state.type === "color") {
      if (!colorMatches(state.color.id)) {
        closeOverlay(false);
        if (location.hash) history.replaceState({}, "", pageUrl());
        return;
      }
      renderColor(state.color);
    } else if (state.type === "combo") {
      if (filterSize && state.combo.colors.length !== filterSize) {
        closeOverlay(false);
        if (location.hash) history.replaceState({}, "", pageUrl());
        return;
      }
      renderCombo(state.combo);
    } else {
      closeOverlay(false);
    }
  }

  function syncFromUrl() {
    var next = sizeFromUrl();
    if (next !== filterSize) {
      filterSize = next;
      applyFilter();
    }
    apply();
  }

  function setFilter(size, push) {
    filterSize = size || 0;
    applyFilter();
    var state = parseHash();
    var hash = "";
    if (state.type === "color" && colorMatches(state.color.id)) hash = "color-" + state.color.slug;
    else if (state.type === "combo" && (!filterSize || state.combo.colors.length === filterSize)) {
      hash = "combo-" + state.combo.id;
    }
    if (push) history.pushState({}, "", pageUrl(hash));
    else history.replaceState({}, "", pageUrl(hash));
    apply();
  }

  function openCombo(id) {
    lastFocus = document.activeElement;
    history.pushState({}, "", pageUrl("combo-" + id));
    apply();
  }

  filterSize = sizeFromUrl();
  renderGrid();
  apply();
  function onLayout() {
    layoutGrid();
    placeHoverLabel();
    syncHoverChrome();
  }
  window.addEventListener("resize", onLayout);
  if (window.ResizeObserver) {
    new ResizeObserver(onLayout).observe(gridEl);
  }
  if (finePointer.addEventListener) {
    finePointer.addEventListener("change", syncHoverChrome);
  } else if (finePointer.addListener) {
    finePointer.addListener(syncHoverChrome);
  }

  gridEl.addEventListener("pointermove", function (ev) {
    var chip = ev.target.closest(".chip");
    if (!chip || !gridEl.contains(chip) || chip.hidden) return;
    hoverFrozen = false;
    hoveredId = Number(chip.getAttribute("data-color-id"));
    refreshLabel();
  });

  gridEl.addEventListener("pointerover", function (ev) {
    if (hoverFrozen) return;
    var chip = ev.target.closest(".chip");
    if (!chip || !gridEl.contains(chip) || chip.hidden) return;
    hoveredId = Number(chip.getAttribute("data-color-id"));
    refreshLabel();
  });

  gridEl.addEventListener("pointerout", function (ev) {
    var chip = ev.target.closest(".chip");
    if (!chip) return;
    var next = ev.relatedTarget && ev.relatedTarget.closest ? ev.relatedTarget.closest(".chip") : null;
    if (next && gridEl.contains(next) && !next.hidden) return;
    hoveredId = null;
    refreshLabel();
  });

  gridEl.addEventListener("focusin", function (ev) {
    if (ignoreFocus) return;
    var chip = ev.target.closest(".chip");
    if (!chip) return;
    hoverFrozen = false;
    hoveredId = Number(chip.getAttribute("data-color-id"));
    refreshLabel();
  });

  gridEl.addEventListener("focusout", function (ev) {
    var next = ev.relatedTarget && ev.relatedTarget.closest ? ev.relatedTarget.closest(".chip") : null;
    if (next && gridEl.contains(next)) return;
    hoveredId = null;
    refreshLabel();
  });

  document.addEventListener("click", function (ev) {
    var sizeBtn = ev.target.closest(".size-btn");
    if (sizeBtn) {
      ev.preventDefault();
      var raw = sizeBtn.getAttribute("data-size");
      setFilter(raw === "all" ? 0 : Number(raw), true);
      return;
    }
    var clear = ev.target.closest(".js-clear");
    if (clear) {
      ev.preventDefault();
      closeOverlay(true);
      return;
    }
    var mini = ev.target.closest(".js-open-combo");
    if (mini) {
      ev.preventDefault();
      openCombo(Number(mini.getAttribute("data-combo-id")));
      return;
    }
    var chip = ev.target.closest(".js-open-color");
    if (chip) {
      ev.preventDefault();
      ev.stopPropagation();
      var color = D.colorById(Number(chip.getAttribute("data-color-id")));
      if (!color) return;
      freezeHover();
      lastFocus = chip;
      D.copyColor(color, ev.shiftKey);
      history.pushState({}, "", pageUrl("color-" + color.slug));
      apply();
    }
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && !overlayEl.hidden) {
      ev.preventDefault();
      closeOverlay(true);
    }
  });

  window.addEventListener("popstate", syncFromUrl);
  window.addEventListener("hashchange", apply);
  D.bindCopies(document);
  D.bindGotoColors(overlayBody, function (slug) {
    return pageUrl("color-" + slug);
  });
  D.registerWorker();
})();
