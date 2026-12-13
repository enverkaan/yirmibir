// Tek el akışı: bahis → dağıtım → (sigorta) → koltuklar sırayla oynar → krupiye → sonuç.
// Masa 5 koltuk; oyuncu OYUNCU_KOLTUK'ta, diğer koltuklarda temel stratejiyle oynayan sanal komşular.
// Dağıtım ve oyun sırası koltuk 0'dan 4'e (krupiyenin solundan sağına).
// Kurallar: 6 deste, krupiye soft 17'de çeker (H17), blackjack 3:2, ilk iki kartta ikiye katlama,
// tek bölme (aynı değerli kartlar; As bölününce her ele tek kart), sigorta 2:1, teslim yok.
// Krupiye 10 ya da As açıkken gizli kartına bakar (blackjack varsa el hemen biter).
// "Krupiye batar" yan bahsi: krupiye batarsa kart sayısına göre öder (YAN_ODEME); krupiye blackjack'te kaybeder.
(function (kok) {
  'use strict';
  var K = (typeof module !== 'undefined' && module.exports) ? require('./kartlar.js') : kok.BJ;

  var KURALLAR = { minBahis: 10, maxBahis: 1000, blackjackOrani: 1.5, sigortaOrani: 2 };
  var KOLTUK_SAYISI = 5, OYUNCU_KOLTUK = 2;
  // krupiyenin battığı eldeki kart sayısı → X'e 1 ödeme (7 ve üstü aynı)
  // Olasılıklar (6 deste, H17, 3M el simülasyonu): 3 kart %17,26 · 4 kart %8,97 · 5 kart %2,05 · 6 kart %0,267 · 7+ %0,021.
  // 3-4 kart 1'e 2 (1:1); üst kademeler olasılıkla ters orantılı, her biri getiriye eşit pay katar. Kasa payı ≈ %5,8.
  var YAN_ODEME = { 3: 1, 4: 1, 5: 6, 6: 50, 7: 650 };

  function yanOrani(kartSayisi) { return YAN_ODEME[Math.min(kartSayisi, 7)] || 0; }

  // Komşu kararı: 6 deste, H17 temel strateji (bölme ve sigorta yok).
  function temelStrateji(kartlar, krupiyeAcik, ikiyeOlur) {
    var e = K.elDegeri(kartlar), t = e.toplam;
    var k = K.kartDegeri(krupiyeAcik); // As = 11
    var ikiye = function (yoksa) { return ikiyeOlur ? 'ikiye' : yoksa; };
    if (e.yumusak) {
      if (t >= 20) return 'dur';
      if (t === 19) return k === 6 ? ikiye('dur') : 'dur';
      if (t === 18) {
        if (k >= 2 && k <= 6) return ikiye('dur');
        return (k === 7 || k === 8) ? 'dur' : 'kart';
      }
      if (t === 17) return (k >= 3 && k <= 6) ? ikiye('kart') : 'kart';
      if (t >= 15) return (k >= 4 && k <= 6) ? ikiye('kart') : 'kart';
      return (k === 5 || k === 6) ? ikiye('kart') : 'kart';
    }
    if (t >= 17) return 'dur';
    if (t >= 13) return k <= 6 ? 'dur' : 'kart';
    if (t === 12) return (k >= 4 && k <= 6) ? 'dur' : 'kart';
    if (t === 11) return ikiye('kart');
    if (t === 10) return k <= 9 ? ikiye('kart') : 'kart';
    if (t === 9) return (k >= 3 && k <= 6) ? ikiye('kart') : 'kart';
    return 'kart';
  }

  // banka: { bakiye, harca(n) -> bool, ode(n) }
  function Masa(ayakkabi, banka, kurallar) {
    this.ayakkabi = ayakkabi;
    this.banka = banka;
    this.kurallar = kurallar || KURALLAR;
    this.durum = 'bahis';
    this.eller = [];        // oyuncunun elleri, koltuk sırasıyla (bölünen el hemen arkasında); her elde .koltuk
    this.krupiye = [];
    this.aktif = 0;
    this.sigorta = 0;
    this.yanlar = {};       // koltuk → "krupiye batar" yan bahsi
    this.yan = 0;           // yan bahis toplamı
    this.yanOdeme = 0;
    this.karistirildi = false;
    this.krupiyeOynadi = false;
    // koltuklar[i]: null (boş) ya da komşu { ad, bahis, el }; oyuncunun kutuları hep null kalır
    this.koltuklar = [];
    for (var i = 0; i < KOLTUK_SAYISI; i++) this.koltuklar.push(null);
    this.oyuncuKutulari = [OYUNCU_KOLTUK];
    this.sira = 0; // sırası gelen koltuk
  }

  Masa.prototype._yeniEl = function (kartlar, bahis, koltuk) {
    return { kartlar: kartlar, bahis: bahis, koltuk: koltuk == null ? OYUNCU_KOLTUK : koltuk,
      bitti: false, ikiyeKatlandi: false, bolundu: false, sonuc: null, odeme: 0 };
  };

  Masa.prototype.elArasi = function () { return this.durum === 'bahis' || this.durum === 'bitti'; };

  // Oyuncunun ek kutu açabileceği koltuklar: kendi kutusunun hemen iki yanı, boşsa.
  Masa.prototype.ekKutuOlur = function (i) {
    return (i === OYUNCU_KOLTUK - 1 || i === OYUNCU_KOLTUK + 1) && !this.koltuklar[i];
  };

  // Komşu oturt/kaldır (yalnız eller arasında).
  Masa.prototype.komsuOtur = function (i, ad, bahis) {
    if (!this.elArasi()) throw new Error('El sürüyor');
    if (i === OYUNCU_KOLTUK || i < 0 || i >= KOLTUK_SAYISI) throw new Error('Geçersiz koltuk');
    this.koltuklar[i] = { ad: ad, bahis: bahis, el: null };
  };
  Masa.prototype.komsuKalk = function (i) {
    if (!this.elArasi()) throw new Error('El sürüyor');
    if (i !== OYUNCU_KOLTUK) this.koltuklar[i] = null;
  };

  // baslat(bahis, yan) tek kutu; baslat([{ koltuk, bahis, yan }, ...]) çok kutu (ortadaki kutu şart).
  Masa.prototype.baslat = function (bahisler, yan) {
    if (!this.elArasi()) throw new Error('El sürüyor');
    if (!Array.isArray(bahisler)) bahisler = [{ koltuk: OYUNCU_KOLTUK, bahis: bahisler, yan: yan || 0 }];
    var kr = this.kurallar, self = this, toplam = 0, gorulen = {};
    bahisler = bahisler.slice().sort(function (a, b) { return a.koltuk - b.koltuk; });
    if (!bahisler.some(function (b) { return b.koltuk === OYUNCU_KOLTUK; })) throw new Error('Kendi kutunuza bahis koyun');
    bahisler.forEach(function (b) {
      var y = b.yan || 0;
      if (gorulen[b.koltuk] || (b.koltuk !== OYUNCU_KOLTUK && !self.ekKutuOlur(b.koltuk))) throw new Error('Bu kutu kullanılamaz');
      gorulen[b.koltuk] = true;
      if (!(b.bahis >= kr.minBahis && b.bahis <= kr.maxBahis) || b.bahis % 1 !== 0) throw new Error('Geçersiz bahis');
      if (y < 0 || y % 1 !== 0 || y > b.bahis) throw new Error('Geçersiz yan bahis');
      toplam += b.bahis + y;
    });
    if (!this.banka.harca(toplam)) throw new Error('Bakiye yetersiz');
    this.karistirildi = false;
    if (this.ayakkabi.karistirmaGerekli()) { this.ayakkabi.yenile(); this.karistirildi = true; }
    var a = this.ayakkabi;
    this.oyuncuKutulari = bahisler.map(function (b) { return b.koltuk; });
    this.eller = bahisler.map(function (b) { return self._yeniEl([], b.bahis, b.koltuk); });
    this.yanlar = {}; this.yan = 0;
    bahisler.forEach(function (b) { if (b.yan) { self.yanlar[b.koltuk] = b.yan; self.yan += b.yan; } });
    this.krupiye = [];
    this.koltuklar.forEach(function (k) { if (k) k.el = self._yeniEl([], k.bahis); });
    for (var tur = 0; tur < 2; tur++) {
      for (var i = 0; i < KOLTUK_SAYISI; i++) {
        var oe = this._koltukEli(i);
        if (oe) oe.kartlar.push(a.ver());
        else if (this.koltuklar[i]) this.koltuklar[i].el.kartlar.push(a.ver());
      }
      this.krupiye.push(a.ver());
    }
    this.aktif = 0;
    this.sigorta = 0;
    this.yanOdeme = 0;
    this.yanOdemeler = {};
    this.sigortaOdeme = 0;
    this.krupiyeOynadi = false;
    this.sira = 0;
    this.eller.forEach(function (e) { self._kontrolEt(e); });
    this.koltuklar.forEach(function (k) { if (k) self._kontrolEt(k.el); });

    if (this.krupiye[0].d === 'A') { this.durum = 'sigorta'; return this; }
    if (K.kartDegeri(this.krupiye[0]) === 10 && K.blackjackMi(this.krupiye)) return this._sonuclandir();
    return this._ilerle();
  };

  // i. koltuktaki oyuncu elinin ilki (yoksa null).
  Masa.prototype._koltukEli = function (i) {
    for (var j = 0; j < this.eller.length; j++) if (this.eller[j].koltuk === i) return this.eller[j];
    return null;
  };
  Masa.prototype.oyuncuKutusuMu = function (i) { return this.oyuncuKutulari.indexOf(i) >= 0; };

  Masa.prototype.sigortaUcreti = function () {
    return this.eller.reduce(function (t, e) { return t + Math.floor(e.bahis / 2); }, 0);
  };

  Masa.prototype.sigortaKarari = function (al) {
    if (this.durum !== 'sigorta') throw new Error('Sigorta sırası değil');
    if (al) {
      var u = this.sigortaUcreti();
      if (!this.banka.harca(u)) throw new Error('Bakiye yetersiz');
      this.sigorta = u;
    }
    if (K.blackjackMi(this.krupiye)) return this._sonuclandir();
    return this._ilerle();
  };

  // Sıradaki oynayacak koltuğu bul: komşu → 'komsu', oyuncu → 'oyuncu', kimse kalmadıysa sonuç.
  Masa.prototype._ilerle = function () {
    for (; this.sira < KOLTUK_SAYISI; this.sira++) {
      if (this.oyuncuKutusuMu(this.sira)) {
        for (var j = 0; j < this.eller.length; j++) {
          if (this.eller[j].koltuk === this.sira && !this.eller[j].bitti) { this.aktif = j; this.durum = 'oyuncu'; return this; }
        }
      } else {
        var k = this.koltuklar[this.sira];
        if (k && !k.el.bitti) { this.durum = 'komsu'; return this; }
      }
    }
    return this._sonuclandir();
  };

  // Sırası gelen komşu bir hamle yapar. Döner: { koltuk, karar }.
  Masa.prototype.komsuOyna = function () {
    if (this.durum !== 'komsu') throw new Error('Komşu sırası değil');
    var i = this.sira, el = this.koltuklar[i].el;
    var karar = temelStrateji(el.kartlar, this.krupiye[0], el.kartlar.length === 2);
    if (karar === 'ikiye') {
      el.bahis *= 2; el.ikiyeKatlandi = true;
      el.kartlar.push(this.ayakkabi.ver()); el.bitti = true;
    } else if (karar === 'kart') {
      el.kartlar.push(this.ayakkabi.ver()); this._kontrolEt(el);
    } else el.bitti = true;
    if (el.bitti) this.sira++;
    this._ilerle();
    return { koltuk: i, karar: karar };
  };

  Masa.prototype.aktifEl = function () { return this.eller[this.aktif]; };

  Masa.prototype.secenekler = function () {
    var s = { kart: false, dur: false, ikiye: false, bol: false };
    if (this.durum !== 'oyuncu') return s;
    var el = this.aktifEl();
    var iki = el.kartlar.length === 2;
    var bakiyeVar = this.banka.bakiye >= el.bahis;
    var kutudaTek = this.eller.filter(function (e) { return e.koltuk === el.koltuk; }).length === 1;
    s.kart = true; s.dur = true;
    s.ikiye = iki && bakiyeVar;
    s.bol = iki && kutudaTek && bakiyeVar &&
      K.kartDegeri(el.kartlar[0]) === K.kartDegeri(el.kartlar[1]);
    return s;
  };

  // Aktif el bittiyse aynı kutudaki sıradaki ele, o da yoksa sonraki koltuğa geç.
  Masa.prototype._sonrakiEl = function () {
    var el = this.eller[this.aktif];
    if (el && !el.bitti) { this.durum = 'oyuncu'; return this; }
    this.sira = el.koltuk;
    return this._ilerle();
  };

  Masa.prototype._kontrolEt = function (el) {
    var t = K.elDegeri(el.kartlar).toplam;
    if (t >= 21) el.bitti = true;
  };

  Masa.prototype.kart = function () {
    if (!this.secenekler().kart) throw new Error('Kart çekilemez');
    var el = this.aktifEl();
    el.kartlar.push(this.ayakkabi.ver());
    this._kontrolEt(el);
    return this._sonrakiEl();
  };

  Masa.prototype.dur = function () {
    if (!this.secenekler().dur) throw new Error('Şu an durulamaz');
    this.aktifEl().bitti = true;
    return this._sonrakiEl();
  };

  Masa.prototype.ikiyeKatla = function () {
    if (!this.secenekler().ikiye) throw new Error('İkiye katlanamaz');
    var el = this.aktifEl();
    this.banka.harca(el.bahis);
    el.bahis *= 2;
    el.ikiyeKatlandi = true;
    el.kartlar.push(this.ayakkabi.ver());
    el.bitti = true;
    return this._sonrakiEl();
  };

  Masa.prototype.bol = function () {
    if (!this.secenekler().bol) throw new Error('Bölünemez');
    var el = this.aktifEl();
    this.banka.harca(el.bahis);
    var asMi = el.kartlar[0].d === 'A';
    var e1 = this._yeniEl([el.kartlar[0], this.ayakkabi.ver()], el.bahis, el.koltuk);
    var e2 = this._yeniEl([el.kartlar[1], this.ayakkabi.ver()], el.bahis, el.koltuk);
    e1.bolundu = e2.bolundu = true;
    if (asMi) { e1.bitti = e2.bitti = true; }
    else { this._kontrolEt(e1); this._kontrolEt(e2); }
    this.eller.splice(this.aktif, 1, e1, e2);
    if (e1.bitti && !e2.bitti) this.aktif++;
    return this._sonrakiEl();
  };

  // Masadaki tüm eller (oyuncu + komşular).
  Masa.prototype._tumEller = function () {
    var r = this.eller.slice();
    this.koltuklar.forEach(function (k) { if (k && k.el) r.push(k.el); });
    return r;
  };

  Masa.prototype._krupiyeOyna = function () {
    var gerek = this.yan > 0 || this._tumEller().some(function (e) {
      return K.elDegeri(e.kartlar).toplam <= 21 && !(!e.bolundu && K.blackjackMi(e.kartlar));
    });
    if (!gerek) return;
    this.krupiyeOynadi = true;
    for (;;) {
      var d = K.elDegeri(this.krupiye);
      if (d.toplam < 17 || (d.toplam === 17 && d.yumusak)) this.krupiye.push(this.ayakkabi.ver());
      else break;
    }
  };

  function elSonucu(el, kBJ, kT, oran) {
    var t = K.elDegeri(el.kartlar).toplam;
    var dogal = !el.bolundu && K.blackjackMi(el.kartlar);
    if (dogal && kBJ) { el.sonuc = 'berabere'; el.odeme = el.bahis; }
    else if (dogal) { el.sonuc = 'blackjack'; el.odeme = el.bahis + Math.floor(el.bahis * oran); }
    else if (kBJ) { el.sonuc = 'kaybetti'; el.odeme = 0; }
    else if (t > 21) { el.sonuc = 'batti'; el.odeme = 0; }
    else if (kT > 21 || t > kT) { el.sonuc = 'kazandi'; el.odeme = el.bahis * 2; }
    else if (t === kT) { el.sonuc = 'berabere'; el.odeme = el.bahis; }
    else { el.sonuc = 'kaybetti'; el.odeme = 0; }
    el.bitti = true;
  }

  Masa.prototype._sonuclandir = function () {
    var kBJ = K.blackjackMi(this.krupiye);
    if (!kBJ) this._krupiyeOyna();
    var kT = K.elDegeri(this.krupiye).toplam;
    var oran = this.kurallar.blackjackOrani;
    var self = this;
    this.eller.forEach(function (el) {
      elSonucu(el, kBJ, kT, oran);
      if (el.odeme) self.banka.ode(el.odeme);
    });
    this.koltuklar.forEach(function (k) { if (k && k.el) elSonucu(k.el, kBJ, kT, oran); });
    this.sigortaOdeme = 0;
    if (this.sigorta && kBJ) {
      this.sigortaOdeme = this.sigorta * (1 + this.kurallar.sigortaOrani);
      this.banka.ode(this.sigortaOdeme);
    }
    this.yanOdeme = 0; this.yanOdemeler = {};
    if (this.yan && !kBJ && kT > 21) {
      var carpan = 1 + yanOrani(this.krupiye.length);
      for (var kol in this.yanlar) {
        this.yanOdemeler[kol] = this.yanlar[kol] * carpan;
        this.yanOdeme += this.yanOdemeler[kol];
      }
      this.banka.ode(this.yanOdeme);
    }
    this.sira = KOLTUK_SAYISI;
    this.durum = 'bitti';
    return this;
  };

  // Elin net kazancı/kaybı (sigorta ve yan bahis dahil).
  Masa.prototype.net = function () {
    var n = 0;
    this.eller.forEach(function (e) { n += e.odeme - e.bahis; });
    if (this.sigorta) n += (this.sigortaOdeme || 0) - this.sigorta;
    if (this.yan) n += this.yanOdeme - this.yan;
    return n;
  };

  // Masaya yatan toplam (el bahisleri + sigorta + yan bahis).
  Masa.prototype.yatan = function () {
    return this.eller.reduce(function (t, e) { return t + e.bahis; }, 0) + this.sigorta + this.yan;
  };

  function elKaydi(e) {
    return { kartlar: e.kartlar.map(K.kartYazi), bahis: e.bahis, koltuk: e.koltuk, bitti: e.bitti, ikiyeKatlandi: e.ikiyeKatlandi, bolundu: e.bolundu };
  }

  // Koltukların (komşuların) kaydı; el arası da saklanır.
  Masa.prototype.koltukKaydi = function () {
    return this.koltuklar.map(function (k) { return k ? { ad: k.ad, bahis: k.bahis } : null; });
  };
  Masa.prototype.koltukYukle = function (d) {
    if (!Array.isArray(d) || d.length !== KOLTUK_SAYISI) return false;
    var kr = this.kurallar, r = [];
    for (var i = 0; i < KOLTUK_SAYISI; i++) {
      var k = d[i];
      if (k == null || i === OYUNCU_KOLTUK) { r.push(null); continue; }
      if (typeof k.ad !== 'string' || !k.ad || k.ad.length > 20 || !Number.isInteger(k.bahis) ||
          k.bahis < kr.minBahis || k.bahis > kr.maxBahis) return false;
      r.push({ ad: k.ad, bahis: k.bahis, el: null });
    }
    this.koltuklar = r;
    return true;
  };

  // Süren elin kaydı (sayfa yenilenince kaldığı yerden sürmek için). El sürmüyorsa null.
  Masa.prototype.kayit = function () {
    if (this.elArasi()) return null;
    return {
      durum: this.durum, aktif: this.aktif, sira: this.sira, sigorta: this.sigorta, yan: this.yan, yanlar: this.yanlar,
      kutular: this.oyuncuKutulari.slice(), yatan: this.yatan(),
      krupiye: this.krupiye.map(K.kartYazi),
      eller: this.eller.map(elKaydi),
      komsular: this.koltuklar.map(function (k) { return k && k.el ? elKaydi(k.el) : null; })
    };
  };

  // Kayıt tutarlıysa eli kurar ve true döner; değilse masa değişmez, false döner.
  // Koltuklar (komşu ad/bahis) önce koltukYukle ile kurulmuş olmalı.
  Masa.prototype.geriYukle = function (k) {
    if (!k || ['sigorta', 'oyuncu', 'komsu'].indexOf(k.durum) < 0) return false;
    var kr = this.kurallar, self = this;
    function kartlar(d, en) {
      if (!Array.isArray(d) || d.length < en) return null;
      var r = d.map(K.yaziKart);
      return r.every(Boolean) ? r : null;
    }
    function el(e, enAz, enCok) {
      e = e || {};
      var kk = kartlar(e.kartlar, 2);
      if (!kk || !Number.isInteger(e.bahis) || e.bahis < enAz || e.bahis > enCok) return null;
      var r = self._yeniEl(kk, e.bahis, e.koltuk);
      r.bitti = !!e.bitti; r.ikiyeKatlandi = !!e.ikiyeKatlandi; r.bolundu = !!e.bolundu;
      return r;
    }
    var krupiye = kartlar(k.krupiye, 2);
    if (!krupiye || krupiye.length !== 2 || !Array.isArray(k.eller) || k.eller.length < 1 || k.eller.length > 6) return false;
    // eski kayıtlarda kutular yok: tek kutu (ortadaki)
    var kutular = Array.isArray(k.kutular) ? k.kutular : [OYUNCU_KOLTUK];
    if (kutular.indexOf(OYUNCU_KOLTUK) < 0 || kutular.some(function (x, n) {
      return !Number.isInteger(x) || Math.abs(x - OYUNCU_KOLTUK) > 1 || kutular.indexOf(x) !== n || (x !== OYUNCU_KOLTUK && self.koltuklar[x]);
    })) return false;
    kutular = kutular.slice().sort(function (a, b) { return a - b; });
    var eller = [];
    for (var i = 0; i < k.eller.length; i++) {
      var ek = k.eller[i] || {};
      if (ek.koltuk == null) ek.koltuk = OYUNCU_KOLTUK;
      if (kutular.indexOf(ek.koltuk) < 0) return false;
      var e = el(ek, kr.minBahis, kr.maxBahis * 2);
      if (!e) return false;
      if (eller.length && eller[eller.length - 1].koltuk > e.koltuk) return false;
      eller.push(e);
    }
    if (!kutular.every(function (x) {
      var n = eller.filter(function (e) { return e.koltuk === x; }).length; return n === 1 || n === 2;
    })) return false;
    var komsular = Array.isArray(k.komsular) ? k.komsular : [];
    var yeniEller = [];
    for (var j = 0; j < KOLTUK_SAYISI; j++) {
      var kol = this.koltuklar[j], ke = komsular[j];
      if (!kol) { if (ke) return false; yeniEller.push(null); continue; }
      if (!ke) return false;
      var ne = el(ke, kol.bahis, kol.bahis * 2);
      if (!ne) return false;
      yeniEller.push(ne);
    }
    var sira = k.sira;
    if (!Number.isInteger(sira) || sira < 0 || sira >= KOLTUK_SAYISI) return false;
    if (!Number.isInteger(k.aktif) || k.aktif < 0 || k.aktif >= eller.length) return false;
    if (k.durum === 'oyuncu' && (eller[k.aktif].koltuk !== sira || eller[k.aktif].bitti)) return false;
    if (k.durum === 'komsu' && (!yeniEller[sira] || yeniEller[sira].bitti)) return false;
    if (k.durum === 'sigorta' && (eller.length !== kutular.length || krupiye[0].d !== 'A' || sira !== 0)) return false;
    var yanlar = {}, yan = 0;
    if (k.yanlar && typeof k.yanlar === 'object') {
      for (var yk in k.yanlar) {
        var yv = k.yanlar[yk], yi = +yk;
        if (kutular.indexOf(yi) < 0 || !Number.isInteger(yv) || yv <= 0 || yv > kr.maxBahis) return false;
        yanlar[yi] = yv; yan += yv;
      }
    } else if (k.yan) { yanlar[OYUNCU_KOLTUK] = k.yan; yan = k.yan; }
    if (!Number.isInteger(k.sigorta) || k.sigorta < 0 || k.sigorta > kr.maxBahis) return false;
    if (!Number.isInteger(yan) || yan < 0 || yan > kr.maxBahis * 3) return false;
    this.oyuncuKutulari = kutular; this.yanlar = yanlar;
    this.eller = eller; this.krupiye = krupiye; this.aktif = k.aktif; this.sigorta = k.sigorta;
    this.yan = yan; this.yanOdeme = 0; this.sigortaOdeme = 0; this.sira = sira;
    yeniEller.forEach(function (ne, x) { if (ne) self.koltuklar[x].el = ne; });
    this.durum = k.durum; this.karistirildi = false; this.krupiyeOynadi = false;
    return true;
  };

  var api = {
    Masa: Masa, KURALLAR: KURALLAR, KOLTUK_SAYISI: KOLTUK_SAYISI, OYUNCU_KOLTUK: OYUNCU_KOLTUK,
    YAN_ODEME: YAN_ODEME, yanOrani: yanOrani, temelStrateji: temelStrateji
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { kok.BJ = kok.BJ || {}; for (var k in api) kok.BJ[k] = api[k]; }
})(typeof window !== 'undefined' ? window : this);
