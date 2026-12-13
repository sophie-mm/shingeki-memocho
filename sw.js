/* 進撃のメモ帳 service worker
   ページ（HTML）は network-first：オンラインなら常に最新版を取得し、
   オフラインのときだけ保存済みのコピーを表示します。
   更新のたびに CACHE のバージョンを上げると、古いキャッシュは
   activate のときに消えて、開き直した利用者に最新版が届きます。 */
var CACHE = "shingeki-memocho-v2";
var CORE = [
  "./",
  "./index.html",
  "./assets/manifest.webmanifest",
  "./assets/favicon.png",
  "./assets/apple-touch-icon.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-maskable-512.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(CORE); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; /* フォント等はそのまま */

  var isPage = req.mode === "navigate" || req.destination === "document";
  if (isPage) {
    /* network-first：更新がすぐ届くように、まずネットから取る */
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put("./index.html", copy); });
        return res;
      }).catch(function () {
        return caches.match("./index.html", { ignoreSearch: true });
      })
    );
    return;
  }

  /* 画像・アイコンなど：保存済みをすぐ出しつつ、裏で新しいものに更新 */
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (cached) {
      var network = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () { return cached; });
      return cached || network;
    })
  );
});
