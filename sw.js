// Çevrimdışı önbellek. Sürüm, kayıt adresindeki ?v= değeridir (index.html → data-sw); sürüm değişince eski önbellek silinir.
'use strict';
var SURUM = 'yirmibir-' + (new URL(self.location.href).searchParams.get('v') || '0');
var SABIT = ['./', 'manifest.json', 'manifest-en.json', 'ikonlar/ikon-192.png', 'ikonlar/apple-touch-icon.png',
  'fontlar/BarlowCondensed-Bold.ttf', 'fontlar/BarlowCondensed-SemiBold.ttf'].concat(
  ['Hakan', 'Lale', 'Serkan', 'Gizem', 'Burak', 'Melis', 'Volkan', 'Irmak', 'Mert', 'Ceren', 'Ozan', 'Esra'].map(function (a) { return 'gorseller/krupiye/' + a + '.webp'; })).concat(
  'selin murat defne kerem asli emre zeynep cem elif baris ece onur nil tolga derya sinan ipek levent pinar arda'.split(' ').map(function (a) { return 'gorseller/oyuncu/' + a + '.webp'; }));

// Kurulumda sayfanın kullandığı her dosyayı (sürümlü css/js, simgeler) indir: ilk açılış önbelleksiz geçse de
// uygulama sonraki açılışta ağsız tam çalışır.
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SURUM).then(function (c) {
    return fetch('./', { cache: 'reload' }).then(function (y) {
      if (!y.ok) throw new Error('sayfa ' + y.status);
      return y.clone().text().then(function (html) {
        var liste = SABIT.slice(1), re = /(?:src|href)="([^"#:]+)"/g, m;
        while ((m = re.exec(html))) if (liste.indexOf(m[1]) < 0) liste.push(m[1]);
        return c.put('./', y).then(function () {
          return c.addAll(liste.map(function (u) { return new Request(u, { cache: 'reload' }); }));
        });
      });
    });
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (adlar) {
    return Promise.all(adlar.filter(function (a) { return a.indexOf('yirmibir-') === 0 && a !== SURUM; }).map(function (a) { return caches.delete(a); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin || r.headers.has('range')) return;
  if (r.mode === 'navigate') {
    // sayfa: önce ağ (yeni sürüm hemen gelsin), ağ yoksa önbellek
    e.respondWith(fetch(r).then(function (y) {
      var k = y.clone(); caches.open(SURUM).then(function (c) { c.put('./', k); });
      return y;
    }).catch(function () { return caches.match('./'); }));
    return;
  }
  // dosyalar (?v= sürümlü js/css, sesler, fontlar): önbellekten hemen ver, arkada tazele
  e.respondWith(caches.open(SURUM).then(function (c) {
    return c.match(r).then(function (eski) {
      var yeni = fetch(r).then(function (y) { if (y.ok) c.put(r, y.clone()); return y; });
      if (eski) { yeni.catch(function () {}); return eski; }
      return yeni;
    });
  }));
});
