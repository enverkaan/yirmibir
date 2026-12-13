// Salon: masa türleri (limitler, fişler, giriş şartı) ve komşu koltukların doluluğu.
(function (kok) {
  'use strict';
  var nodeMu = typeof module !== 'undefined' && module.exports;
  var O = nodeMu ? require('./oyun.js') : kok.BJ;

  // giris: masaya oturmak için gereken en az bakiye
  // deste: düşük limitli masada çok deste, yüksek limitli masada az deste (sahip 2026-12-10; kumarhane alışkanlığı).
  var MASALAR = [
    { id: 'zumrut', deste: 8, ad: 'Zümrüt', min: 10, max: 500, fisler: [10, 50, 100, 500], giris: 0,
      krupiyeler: [{ ad: 'Ceren', kadin: true }, { ad: 'Ozan', kadin: false }, { ad: 'Esra', kadin: true }] },
    { id: 'safir', deste: 6, ad: 'Safir', min: 50, max: 2500, fisler: [50, 100, 500, 1000], giris: 1000,
      krupiyeler: [{ ad: 'Volkan', kadin: false }, { ad: 'Irmak', kadin: true }, { ad: 'Mert', kadin: false }] },
    { id: 'yakut', deste: 4, ad: 'Yakut', min: 100, max: 10000, fisler: [100, 500, 1000, 5000], giris: 5000,
      krupiyeler: [{ ad: 'Gizem', kadin: true }, { ad: 'Burak', kadin: false }, { ad: 'Melis', kadin: true }] },
    { id: 'oniks', deste: 2, ad: 'Oniks', min: 500, max: 50000, fisler: [500, 1000, 5000, 25000], giris: 25000,
      krupiyeler: [{ ad: 'Hakan', kadin: false }, { ad: 'Lale', kadin: true }, { ad: 'Serkan', kadin: false }] }
  ];
  // Krupiyeler ses ölçümüne göre dağıtıldı (sahip 2026-12-10: ciddi sesler yüksek limitli masaya):
  // düşük perde + koyu tını + yavaş konuşma = ciddi. Oniks en ciddi, Zümrüt en canlı.
  var NOBET_SAAT = 1; // krupiyeler her saat başı nöbet değiştirir
  var KADIN_ADLAR = ['Selin', 'Defne', 'Aslı', 'Zeynep', 'Elif', 'Ece', 'Nil', 'Derya', 'İpek', 'Pınar'];

  // Şu an masada olan krupiye (saat başı sırayla değişir; masalar farklı noktadan başlar).
  function krupiyeBul(m, simdi) {
    var n = MASALAR.indexOf(m);
    var dilim = Math.floor(simdi / (NOBET_SAAT * 3600 * 1000));
    var k = m.krupiyeler[(dilim + n) % m.krupiyeler.length];
    return { ad: k.ad, kadin: k.kadin, anahtar: 'krupiye:' + k.ad }; // portre kişiye bağlı, masaya değil
  }
  function kadinMi(ad) { return KADIN_ADLAR.indexOf(ad) >= 0; }
  var ADLAR = ['Selin', 'Murat', 'Defne', 'Kerem', 'Aslı', 'Emre', 'Zeynep', 'Cem', 'Elif', 'Barış',
    'Ece', 'Onur', 'Nil', 'Tolga', 'Derya', 'Sinan', 'İpek', 'Levent', 'Pınar', 'Arda'];

  function masaBul(id) {
    for (var i = 0; i < MASALAR.length; i++) if (MASALAR[i].id === id) return MASALAR[i];
    return null;
  }
  function kurallar(m) { return { minBahis: m.min, maxBahis: m.max, blackjackOrani: 1.5, sigortaOrani: 2 }; }
  function acikMi(m, bakiye) { return bakiye >= Math.max(m.giris, m.min); }

  function sec(dizi, r) { return dizi[Math.floor(r() * dizi.length)]; }
  function komsuBahsi(m, r) {
    var adaylar = [m.min, m.min * 2, m.min * 5, m.fisler[2], m.fisler[2] * 2, m.fisler[3]];
    return Math.min(sec(adaylar, r), m.max);
  }

  // Eller arasında komşuları güncelle: biri kalkar, boş koltuğa biri oturur, bahis değişir.
  // ilk: masaya yeni oturulduysa 2-3 koltuk doldurulur. r: 0..1 rastgele (Math.random).
  // ayrilmis: oyuncunun bahis koyduğu/son elde kullandığı kutular; oraya komşu oturmaz.
  function komsulariGuncelle(masa, m, r, ilk, ayrilmis) {
    ayrilmis = ayrilmis || [];
    r = r || Math.random;
    var kullanilan = masa.koltuklar.filter(Boolean).map(function (k) { return k.ad; });
    function yeniAd() {
      var bos = ADLAR.filter(function (a) { return kullanilan.indexOf(a) < 0; });
      var a = sec(bos, r); kullanilan.push(a); return a;
    }
    for (var i = 0; i < O.KOLTUK_SAYISI; i++) {
      if (i === O.OYUNCU_KOLTUK || (ayrilmis.indexOf(i) >= 0 && !masa.koltuklar[i])) continue;
      var k = masa.koltuklar[i];
      if (ilk) {
        if (r() < 0.62) masa.komsuOtur(i, yeniAd(), komsuBahsi(m, r));
        else masa.komsuKalk(i);
      } else if (k) {
        if (r() < 0.07) masa.komsuKalk(i);
        else if (r() < 0.15) k.bahis = komsuBahsi(m, r);
      } else if (r() < 0.1) masa.komsuOtur(i, yeniAd(), komsuBahsi(m, r));
    }
  }

  var api = { MASALAR: MASALAR, masaBul: masaBul, masaKurallari: kurallar, masaAcikMi: acikMi, komsulariGuncelle: komsulariGuncelle,
    krupiyeBul: krupiyeBul, kadinMi: kadinMi };
  if (nodeMu) module.exports = api;
  else { kok.BJ = kok.BJ || {}; for (var k in api) kok.BJ[k] = api[k]; }
})(typeof window !== 'undefined' ? window : this);
