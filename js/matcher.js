/* Photo matcher — the maths. No DOM, no network. Works on plain pixel
   data, so it can be tested in isolation.

   1. extractPalette(): the k most dominant colours of an image
      (weighted k-means in CIELAB).
   2. matchPalette():   the dictionary combinations closest to that
      palette (CIEDE2000 colour difference, best one-to-one pairing).

   Edit the knobs below. README “Match a photo” explains each one. */
(function (global) {
  "use strict";

  var D = global.Dict;

  var SETTINGS = {
    /* Longest side, in pixels, the photo is shrunk to before counting
       colours. Smaller is faster; 200 is plenty. */
    sampleMax: 200,

    /* Pixels with less opacity than this (0–255) are ignored. */
    alphaMin: 128,

    /* How many dominant colours to pull out of the photo. */
    paletteSize: 4,

    /* Colours are first counted in buckets of 2^(8 - binBits) levels per
       channel. 5 means 32 levels each, 32 768 buckets in all. */
    binBits: 5,

    /* Safety cap on k-means rounds. It normally settles in under ten. */
    maxIterations: 16,

    /* How many results to keep for each combination size. */
    resultsPerSize: 3,

    /* 2- and 3-colour combinations only appear when their average colour
       difference (CIEDE2000) from the colours they match is at most this.
       4-colour combinations are always listed. Lower = pickier. */
    maxDeltaESmall: 25,

    /* A 2- or 3-colour combination uses only some of the photo's four
       colours. Each unused colour costs this much, in proportion to its
       share of the photo, so the pairs still favour the big colours. */
    dropPenalty: 20,

    /* Colour difference that counts as 0% fit. 0 ΔE is 100%. */
    zeroFitDeltaE: 50
  };

  /* ---------- colour maths ---------- */

  /* sRGB (0–255) → CIELAB, D65 white. The dictionary's own Lab in
     data.js is D50 print data, so both sides are converted here with
     the same formula instead; photos are sRGB. */
  function toLab(r, g, b) {
    function lin(c) {
      c /= 255;
      return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    }
    function f(t) {
      return t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116;
    }
    var R = lin(r), G = lin(g), B = lin(b);
    var x = f((0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047);
    var y = f(0.2126729 * R + 0.7151522 * G + 0.0721750 * B);
    var z = f((0.0193339 * R + 0.1191920 * G + 0.9503041 * B) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }

  /* CIEDE2000 colour difference between two [L, a, b] colours.
     Standard formula (Sharma, Wu & Dalal, 2005). About 2 is barely
     noticeable side by side; 10+ is clearly a different colour. */
  function deltaE(p, q) {
    var rad = Math.PI / 180;
    function hue(b, a) {
      if (a === 0 && b === 0) return 0;
      var h = Math.atan2(b, a) / rad;
      return h < 0 ? h + 360 : h;
    }
    var c1 = Math.hypot(p[1], p[2]);
    var c2 = Math.hypot(q[1], q[2]);
    var cMean7 = Math.pow((c1 + c2) / 2, 7);
    var gFix = 0.5 * (1 - Math.sqrt(cMean7 / (cMean7 + 6103515625))); /* 25^7 */
    var a1 = (1 + gFix) * p[1];
    var a2 = (1 + gFix) * q[1];
    var cp1 = Math.hypot(a1, p[2]);
    var cp2 = Math.hypot(a2, q[2]);
    var hp1 = hue(p[2], a1);
    var hp2 = hue(q[2], a2);

    var dL = q[0] - p[0];
    var dC = cp2 - cp1;
    var both = cp1 * cp2 !== 0;
    var dh = 0;
    if (both) {
      dh = hp2 - hp1;
      if (dh > 180) dh -= 360;
      else if (dh < -180) dh += 360;
    }
    var dH = 2 * Math.sqrt(cp1 * cp2) * Math.sin(dh * rad / 2);

    var lMean = (p[0] + q[0]) / 2;
    var cMean = (cp1 + cp2) / 2;
    var hMean = hp1 + hp2;
    if (both) {
      if (Math.abs(hp1 - hp2) > 180) hMean += hMean < 360 ? 360 : -360;
      hMean /= 2;
    }
    var T = 1 - 0.17 * Math.cos((hMean - 30) * rad) + 0.24 * Math.cos(2 * hMean * rad) +
      0.32 * Math.cos((3 * hMean + 6) * rad) - 0.20 * Math.cos((4 * hMean - 63) * rad);
    var dTheta = 30 * Math.exp(-Math.pow((hMean - 275) / 25, 2));
    var cMean7p = Math.pow(cMean, 7);
    var rC = 2 * Math.sqrt(cMean7p / (cMean7p + 6103515625));
    var lSq = (lMean - 50) * (lMean - 50);
    var sL = 1 + 0.015 * lSq / Math.sqrt(20 + lSq);
    var sC = 1 + 0.045 * cMean;
    var sH = 1 + 0.015 * cMean * T;
    var rT = -Math.sin(2 * dTheta * rad) * rC;
    var tL = dL / sL, tC = dC / sC, tH = dH / sH;
    return Math.sqrt(tL * tL + tC * tC + tH * tH + rT * tC * tH);
  }

  function hex2(n) {
    var s = Math.round(n).toString(16);
    return s.length < 2 ? "0" + s : s;
  }

  function rgbToHex(rgb) {
    return "#" + hex2(rgb[0]) + hex2(rgb[1]) + hex2(rgb[2]);
  }

  /* ---------- 1. dominant colours ---------- */

  /* pixels: RGBA bytes, as from canvas getImageData().data.
     Returns up to `paletteSize` colours, biggest share first:
       { rgb: [r, g, b], hex, lab, share }   (share adds up to 1)

     How it works:
       a. Count pixels into coarse RGB buckets (fast, and it smooths noise).
       b. Treat each bucket as one point, weighted by its pixel count,
          positioned in CIELAB so "close" means "looks similar".
       c. Run k-means on those points. Starting centres are picked one at
          a time: the heaviest point first, then whichever point is both
          heavy and far from the centres chosen so far. No randomness, so
          the same photo always gives the same palette.
       d. Each cluster's colour is the average of its pixels. */
  function extractPalette(pixels, size) {
    var k = size || SETTINGS.paletteSize;
    var shift = 8 - SETTINGS.binBits;
    var levels = 1 << SETTINGS.binBits;
    var total = levels * levels * levels;
    var count = new Float64Array(total);
    var sumR = new Float64Array(total);
    var sumG = new Float64Array(total);
    var sumB = new Float64Array(total);
    var i;

    for (i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < SETTINGS.alphaMin) continue;
      var key = (((pixels[i] >> shift) << SETTINGS.binBits) | (pixels[i + 1] >> shift)) <<
        SETTINGS.binBits | (pixels[i + 2] >> shift);
      count[key]++;
      sumR[key] += pixels[i];
      sumG[key] += pixels[i + 1];
      sumB[key] += pixels[i + 2];
    }

    var pts = [];
    for (i = 0; i < total; i++) {
      if (!count[i]) continue;
      var r = sumR[i] / count[i], g = sumG[i] / count[i], b = sumB[i] / count[i];
      pts.push({ w: count[i], rgb: [r, g, b], lab: toLab(r, g, b) });
    }
    if (!pts.length) return [];
    k = Math.min(k, pts.length);

    function dist2(p, q) {
      var x = p[0] - q[0], y = p[1] - q[1], z = p[2] - q[2];
      return x * x + y * y + z * z;
    }

    /* c. starting centres */
    var centres = [];
    var heaviest = 0;
    for (i = 1; i < pts.length; i++) if (pts[i].w > pts[heaviest].w) heaviest = i;
    centres.push(pts[heaviest].lab.slice());
    while (centres.length < k) {
      var best = -1, bestScore = -1;
      for (i = 0; i < pts.length; i++) {
        var near = Infinity;
        for (var c = 0; c < centres.length; c++) {
          near = Math.min(near, dist2(pts[i].lab, centres[c]));
        }
        var score = pts[i].w * near;
        if (score > bestScore) { bestScore = score; best = i; }
      }
      if (bestScore <= 0) break; /* every remaining point is already a centre */
      centres.push(pts[best].lab.slice());
    }
    k = centres.length;

    /* c. k-means: assign points to the nearest centre, move each centre
       to the weighted average of its points, repeat until nothing moves. */
    var owner = new Array(pts.length);
    for (var round = 0; round < SETTINGS.maxIterations; round++) {
      var moved = false;
      for (i = 0; i < pts.length; i++) {
        var nearest = 0, nearestD = Infinity;
        for (var j = 0; j < k; j++) {
          var d = dist2(pts[i].lab, centres[j]);
          if (d < nearestD) { nearestD = d; nearest = j; }
        }
        if (owner[i] !== nearest) { owner[i] = nearest; moved = true; }
      }
      if (!moved) break;
      var acc = [];
      for (j = 0; j < k; j++) acc.push([0, 0, 0, 0]);
      for (i = 0; i < pts.length; i++) {
        var a = acc[owner[i]];
        a[0] += pts[i].lab[0] * pts[i].w;
        a[1] += pts[i].lab[1] * pts[i].w;
        a[2] += pts[i].lab[2] * pts[i].w;
        a[3] += pts[i].w;
      }
      for (j = 0; j < k; j++) {
        if (acc[j][3]) centres[j] = [acc[j][0] / acc[j][3], acc[j][1] / acc[j][3], acc[j][2] / acc[j][3]];
      }
    }

    /* d. average RGB and pixel share of each cluster */
    var groups = [];
    for (var m = 0; m < k; m++) groups.push({ r: 0, g: 0, b: 0, w: 0 });
    var sum = 0;
    for (i = 0; i < pts.length; i++) {
      var grp = groups[owner[i]];
      grp.r += pts[i].rgb[0] * pts[i].w;
      grp.g += pts[i].rgb[1] * pts[i].w;
      grp.b += pts[i].rgb[2] * pts[i].w;
      grp.w += pts[i].w;
      sum += pts[i].w;
    }
    return groups
      .filter(function (g) { return g.w > 0; })
      .map(function (g) {
        var rgb = [Math.round(g.r / g.w), Math.round(g.g / g.w), Math.round(g.b / g.w)];
        return { rgb: rgb, hex: rgbToHex(rgb), lab: toLab(rgb[0], rgb[1], rgb[2]), share: g.w / sum };
      })
      .sort(function (p, q) { return q.share - p.share; });
  }

  /* ---------- 2. matching ---------- */

  /* All orderings of 0..n-1, for n = 2, 3, 4 (2, 6, 24 of them). */
  var ORDERS = {};
  function orderings(n) {
    if (ORDERS[n]) return ORDERS[n];
    var out = [];
    (function build(prefix, rest) {
      if (!rest.length) { out.push(prefix); return; }
      rest.forEach(function (v, idx) {
        build(prefix.concat(v), rest.slice(0, idx).concat(rest.slice(idx + 1)));
      });
    })([], Array.apply(null, Array(n)).map(function (_, i) { return i; }));
    ORDERS[n] = out;
    return out;
  }

  /* Every way to choose n of m items (as index lists). */
  function subsets(m, n) {
    var out = [];
    (function pick(start, chosen) {
      if (chosen.length === n) { out.push(chosen); return; }
      for (var i = start; i < m; i++) pick(i + 1, chosen.concat(i));
    })(0, []);
    return out;
  }

  var dictLab = null; /* colour id → Lab, built on first use */
  function dictionaryLab() {
    if (dictLab) return dictLab;
    dictLab = {};
    D.DATA.colors.forEach(function (c) {
      dictLab[c.id] = toLab(c.rgb[0], c.rgb[1], c.rgb[2]);
    });
    return dictLab;
  }

  /* palette: output of extractPalette(). Returns
       { 2: [...], 3: [...], 4: [...] }
     each list best first, at most `resultsPerSize` long. An entry:
       { combo, deltaE, fit, score, pairs: [{ paletteIndex, colorId, deltaE }] }

     For a combination of n colours the photo's palette colours are paired
     one-to-one with the combination's colours. Every pairing is tried
     (n! of them: 24 for four colours) and the cheapest kept:
         deltaE = Σ share × CIEDE2000(photo colour, dictionary colour),
                  using only the paired photo colours, shares re-scaled to 1
     A combination with fewer colours than the palette may choose which
     palette colours to use; each one left out adds
     `dropPenalty × its share` to the ranking score. So:
         score = deltaE + dropPenalty × (share of the photo not used)
     Results are sorted by score. `fit` is just deltaE as a percentage. */
  function matchPalette(palette) {
    var out = { 2: [], 3: [], 4: [] };
    if (!palette.length) return out;
    var labs = dictionaryLab();

    /* colour differences, computed once: de[paletteIndex][colourId] */
    var de = palette.map(function (p) {
      var row = {};
      D.DATA.colors.forEach(function (c) { row[c.id] = deltaE(p.lab, labs[c.id]); });
      return row;
    });

    D.DATA.combinations.forEach(function (combo) {
      var n = combo.colors.length;
      if (n > palette.length) return;
      var orders = orderings(n);
      var best = null;
      subsets(palette.length, n).forEach(function (use) {
        var used = 0;
        use.forEach(function (pi) { used += palette[pi].share; });
        orders.forEach(function (order) {
          var cost = 0;
          for (var s = 0; s < n; s++) {
            cost += palette[use[s]].share * de[use[s]][combo.colors[order[s]]];
          }
          cost /= used;
          var score = cost + SETTINGS.dropPenalty * (1 - used);
          if (!best || score < best.score) {
            best = { score: score, deltaE: cost, use: use, order: order };
          }
        });
      });
      out[n].push({
        combo: combo,
        score: best.score,
        deltaE: best.deltaE,
        fit: Math.max(0, Math.round(100 * (1 - best.deltaE / SETTINGS.zeroFitDeltaE))),
        pairs: best.use.map(function (pi, s) {
          var id = combo.colors[best.order[s]];
          return { paletteIndex: pi, colorId: id, deltaE: de[pi][id] };
        })
      });
    });

    [2, 3, 4].forEach(function (n) {
      out[n].sort(function (p, q) { return p.score - q.score; });
      if (n < 4) {
        out[n] = out[n].filter(function (r) { return r.deltaE <= SETTINGS.maxDeltaESmall; });
      }
      out[n] = out[n].slice(0, SETTINGS.resultsPerSize);
    });
    return out;
  }

  /* Closest single dictionary colour to a palette colour (for labels). */
  function nearestColor(lab) {
    var labs = dictionaryLab();
    var best = null, bestD = Infinity;
    D.DATA.colors.forEach(function (c) {
      var d = deltaE(lab, labs[c.id]);
      if (d < bestD) { bestD = d; best = c; }
    });
    return best;
  }

  global.Matcher = {
    SETTINGS: SETTINGS,
    toLab: toLab,
    deltaE: deltaE,
    rgbToHex: rgbToHex,
    extractPalette: extractPalette,
    matchPalette: matchPalette,
    nearestColor: nearestColor
  };
})(window);
