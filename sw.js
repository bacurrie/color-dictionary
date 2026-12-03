/* Precaches the site so it can be installed and used offline when served over http(s).
   Service workers do not run on file:// — opening index.html directly still works without this. */
var CACHE = "color-dictionary-v27";
var ASSETS = [
  "./",
  "./index.html",
  "./swatches.html",
  "./css/base.css",
  "./css/nav.css",
  "./css/footer.css",
  "./css/body.css",
  "./css/popup.css",
  "./css/swatch.css",
  "./css/combo.css",
  "./css/matcher.css",
  "./js/data.js",
  "./js/common.js",
  "./js/swatches.js",
  "./js/credits.js",
  "./js/matcher.js",
  "./js/match-ui.js",
  "./fonts/eb-garamond-400.woff2",
  "./fonts/eb-garamond-400i.woff2",
  "./fonts/eb-garamond-600.woff2",
  "./fonts/OFL.txt",
  "./manifest.webmanifest",
  "./favicon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) {
        return caches.delete(k);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request).then(function (cached) {
      if (cached) return cached;
      return fetch(event.request).then(function (response) {
        return response;
      }).catch(function () {
        if (event.request.mode === "navigate") {
          return caches.match("./index.html");
        }
        return undefined;
      });
    })
  );
});
