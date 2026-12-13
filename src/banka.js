// Çip bakiyesi, hediye çarkı ve iflas koruması. Gerçek para yok.
// Başlangıç 5.000 çip. Hediye çarkı saatte bir (12 eşit dilim, 500–10.000).
// Bakiye en düşük bahsin altına düşerse 1.000 çip
// yeniden doldurma; iki doldurma arasında en az 10 dakika.
(function (kok) {
  'use strict';

  var AYAR = {
    baslangic: 5000, carkAraligi: 3600 * 1000,
    carkDilimleri: [500, 1000, 750, 2000, 500, 1500, 750, 5000, 500, 1000, 750, 10000],
    doldurma: 1000, doldurmaBekleme: 10 * 60 * 1000
  };

  function Banka(kayit, ayar) {
    this.ayar = ayar || AYAR;
    kayit = kayit || {};
    this.bakiye = typeof kayit.bakiye === 'number' && kayit.bakiye >= 0 ? Math.floor(kayit.bakiye) : this.ayar.baslangic;
    this.sonBonus = kayit.sonBonus || 0;
    this.sonDoldurma = kayit.sonDoldurma || 0;
  }

  Banka.prototype.harca = function (n) {
    if (!(n > 0) || n > this.bakiye) return false;
    this.bakiye -= n;
    return true;
  };
  Banka.prototype.ode = function (n) { if (n > 0) this.bakiye += n; };

  // Hediye çarkı: saatte bir çevrilir; dilimler eşit olasılıklı (görünen = gerçek olasılık).
  Banka.prototype.carkKalan = function (simdi) {
    if (!this.sonBonus) return 0;
    return Math.max(0, this.sonBonus + this.ayar.carkAraligi - simdi);
  };
  // rastgele(n): 0..n-1 tam sayı. Döner: { dilim, miktar } ya da süre dolmadıysa null.
  Banka.prototype.carkCevir = function (simdi, rastgele) {
    if (this.carkKalan(simdi) > 0) return null;
    var d = this.ayar.carkDilimleri, i = rastgele(d.length);
    this.sonBonus = simdi;
    this.bakiye += d[i];
    return { dilim: i, miktar: d[i] };
  };

  Banka.prototype.doldurmaKalan = function (simdi) {
    if (!this.sonDoldurma) return 0;
    return Math.max(0, this.sonDoldurma + this.ayar.doldurmaBekleme - simdi);
  };
  Banka.prototype.doldurmaGerekli = function (minBahis) { return this.bakiye < minBahis; };
  Banka.prototype.doldur = function (simdi, minBahis) {
    if (!this.doldurmaGerekli(minBahis) || this.doldurmaKalan(simdi) > 0) return 0;
    this.sonDoldurma = simdi;
    this.bakiye += this.ayar.doldurma;
    return this.ayar.doldurma;
  };

  Banka.prototype.kayit = function () {
    return { bakiye: this.bakiye, sonBonus: this.sonBonus, sonDoldurma: this.sonDoldurma };
  };

  var api = { Banka: Banka, BANKA_AYAR: AYAR };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { kok.BJ = kok.BJ || {}; for (var k in api) kok.BJ[k] = api[k]; }
})(typeof window !== 'undefined' ? window : this);
