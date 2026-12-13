// Kartlar, el değeri ve ayakkabı (çok desteli kart kutusu).
// Tarayıcıda window.BJ altına, Node'da module.exports'a bağlanır.
(function (kok) {
  'use strict';

  var RENKLER = ['♠', '♥', '♦', '♣'];
  var DEGERLER = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  function deste(sayi) {
    var kartlar = [];
    for (var n = 0; n < sayi; n++) {
      for (var r = 0; r < RENKLER.length; r++) {
        for (var d = 0; d < DEGERLER.length; d++) {
          kartlar.push({ d: DEGERLER[d], r: RENKLER[r] });
        }
      }
    }
    return kartlar;
  }

  // 0 <= x < n, sapmasız tamsayı. Varsayılan kaynak: crypto.getRandomValues.
  function guvenliRastgele(n) {
    var c = (typeof crypto !== 'undefined' && crypto.getRandomValues) ? crypto : null;
    if (!c) return Math.floor(Math.random() * n);
    var sinir = Math.floor(0x100000000 / n) * n;
    var buf = new Uint32Array(1);
    do { c.getRandomValues(buf); } while (buf[0] >= sinir);
    return buf[0] % n;
  }

  // Fisher-Yates; rastgele(n) 0..n-1 döndürür.
  function karistir(dizi, rastgele) {
    rastgele = rastgele || guvenliRastgele;
    for (var i = dizi.length - 1; i > 0; i--) {
      var j = rastgele(i + 1);
      var t = dizi[i]; dizi[i] = dizi[j]; dizi[j] = t;
    }
    return dizi;
  }

  function kartDegeri(k) {
    if (k.d === 'A') return 11;
    if (k.d === 'J' || k.d === 'Q' || k.d === 'K') return 10;
    return parseInt(k.d, 10);
  }

  function elDegeri(kartlar) {
    var toplam = 0, as = 0;
    for (var i = 0; i < kartlar.length; i++) {
      toplam += kartDegeri(kartlar[i]);
      if (kartlar[i].d === 'A') as++;
    }
    while (toplam > 21 && as > 0) { toplam -= 10; as--; }
    return { toplam: toplam, yumusak: as > 0 };
  }

  function blackjackMi(kartlar) {
    return kartlar.length === 2 && elDegeri(kartlar).toplam === 21;
  }

  // Ayakkabı: desteSayisi deste. Gerçek masadaki gibi iki kesme kartı:
  //  1) oyuncu kesmesi: karıştırılan deste rastgele bir yerden (%30-%70) kesilip iki parçanın yeri değişir (kesim);
  //  2) karıştırma kartı: krupiye sarı kartı kabaca esik oranına (±%3) sokar (kesme). Bu kart çıktıktan sonra
  //     el bitirilir ve yeni elden önce karıştırılır.
  // sabitKartlar verilirse karıştırmadan ve kesmeden o sırayla dağıtır (testler için).
  function Ayakkabi(secenek) {
    secenek = secenek || {};
    this.desteSayisi = secenek.desteSayisi || 6;
    this.esik = secenek.esik || 0.75;
    this.rastgele = secenek.rastgele || guvenliRastgele;
    this.sabit = secenek.sabitKartlar ? secenek.sabitKartlar.slice() : null;
    if (!this.geriYukle(secenek.kayit)) this.yenile();
  }
  // Kayıt: kart sırası "A♠" biçiminde metin dizisi + dağıtılan sayısı.
  Ayakkabi.prototype.kayit = function () {
    return { kartlar: this.kartlar.map(kartYazi), verilen: this.verilen, kesme: this.kesme };
  };
  // Kayıt tam ve tutarlı değilse (eksik/fazla kart, bozuk sayı) false döner, ayakkabı değişmez.
  Ayakkabi.prototype.geriYukle = function (k) {
    if (this.sabit || !k || !Array.isArray(k.kartlar)) return false;
    var kartlar = k.kartlar.map(yaziKart);
    var tam = deste(this.desteSayisi).map(kartYazi).sort().join();
    if (kartlar.some(function (x) { return !x; }) || kartlar.map(kartYazi).sort().join() !== tam) return false;
    if (!(Number.isInteger(k.verilen) && k.verilen >= 0 && k.verilen <= kartlar.length)) return false;
    this.kartlar = kartlar; this.toplam = kartlar.length; this.verilen = k.verilen;
    // eski kayıtta kesme yok: eşik oranına koy
    this.kesme = Number.isInteger(k.kesme) && k.kesme > 0 && k.kesme < this.toplam ? k.kesme : Math.round(this.toplam * this.esik);
    this.kesim = 0;
    return true;
  };
  Ayakkabi.prototype.yenile = function () {
    this.kartlar = this.sabit ? this.sabit.slice() : karistir(deste(this.desteSayisi), this.rastgele);
    this.toplam = this.kartlar.length;
    this.verilen = 0;
    this.kesim = 0;
    this.kesme = Math.round(this.toplam * this.esik);
    if (this.sabit) return;
    var n = this.toplam;
    var r = this.rastgele;
    this.kesim = Math.floor(n * 0.3) + r(Math.floor(n * 0.4));
    this.kartlar = this.kartlar.slice(this.kesim).concat(this.kartlar.slice(0, this.kesim));
    this.kesme = Math.round(n * (this.esik - 0.03)) + r(Math.round(n * 0.06) + 1);
  };
  Ayakkabi.prototype.ver = function () {
    if (this.verilen >= this.kartlar.length) throw new Error('Ayakkabıda kart kalmadı');
    return this.kartlar[this.verilen++];
  };
  Ayakkabi.prototype.kalan = function () { return this.kartlar.length - this.verilen; };
  // Karıştırma kartı, kesme'nci karttan sonra durur: (kesme+1)'inci kart çekilirken ortaya çıkar.
  Ayakkabi.prototype.kesmeCikti = function () { return !this.sabit && this.verilen > this.kesme; };
  Ayakkabi.prototype.karistirmaGerekli = function () { return this.kesmeCikti(); };

  function kartYazi(k) { return k.d + k.r; }
  function yaziKart(s) {
    if (typeof s !== 'string' || s.length < 2) return null;
    var k = { d: s.slice(0, -1), r: s.slice(-1) };
    return DEGERLER.indexOf(k.d) >= 0 && RENKLER.indexOf(k.r) >= 0 ? k : null;
  }

  var api = {
    RENKLER: RENKLER, DEGERLER: DEGERLER, deste: deste, karistir: karistir, kartYazi: kartYazi, yaziKart: yaziKart,
    guvenliRastgele: guvenliRastgele, kartDegeri: kartDegeri, elDegeri: elDegeri,
    blackjackMi: blackjackMi, Ayakkabi: Ayakkabi
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { kok.BJ = kok.BJ || {}; for (var k in api) kok.BJ[k] = api[k]; }
})(typeof window !== 'undefined' ? window : this);
