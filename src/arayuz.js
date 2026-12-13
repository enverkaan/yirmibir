// Tarayıcı arayüzü: masa ve koltuk çizimi (artımlı DOM), animasyonlar, sesler, lobi, çark, kayıt (localStorage).
(function () {
  'use strict';
  var BJ = window.BJ, SES = window.BJSes;
  var KAYIT = 'yirmibir.v1';
  var FISLER = [25000, 5000, 1000, 500, 100, 50, 10];
  var GLOBAL_MIN = BJ.MASALAR[0].min;
  var KART_ARALIK = 240;     // dağıtımda kartlar arası ms
  var KRUPIYE_ARALIK = 620;  // krupiye kart çekişleri arası ms
  var KOMSU_DUSUN = 420;     // komşunun karar öncesi beklemesi
  var SONUC_BEKLE = 1900;    // sonuç gösterildikten sonra kartlar toplanana kadar
  var P = BJ.OYUNCU_KOLTUK;

  var $ = function (id) { return document.getElementById(id); };
  var t = BJ.t;
  function sayi(n) { return Math.round(n).toLocaleString(BJ.yerel()); }
  function masaAdi(m) { return t('masa')[m.id] || m.ad; }
  function fisYazi(f) { return f >= 1000 ? (f / 1000) + 'K' : String(f); }
  var HIZ = Math.max(1, +(new URLSearchParams(location.search).get('hiz')) || 1); // yalnız test için
  function bekle(ms) { return new Promise(function (r) { setTimeout(r, ms / HIZ); }); }
  function sure(ms) {
    var dk = Math.ceil(ms / 60000);
    if (dk < 60) return dk + ' ' + t('dk');
    return Math.floor(dk / 60) + ' ' + t('sa') + (dk % 60 ? ' ' + (dk % 60) + ' ' + t('dk') : '');
  }

  function yukle() { try { return JSON.parse(localStorage.getItem(KAYIT)) || {}; } catch (e) { return {}; } }
  var kayitli = yukle();
  var banka = new BJ.Banka(kayitli);
  var masaTanim, KR, masa, ayakkabi;
  var bekleyen = {};               // koltuk → { ana, yan }: dağıtılmamış bahisler
  var hedef = { k: BJ.OYUNCU_KOLTUK, tur: 'ana' };   // fişlerin gideceği kutu ve yer
  var sonBahisler = kayitli.sonBahisler && typeof kayitli.sonBahisler === 'object' ? kayitli.sonBahisler
    : (kayitli.sonBahis ? { 2: { ana: kayitli.sonBahis, yan: kayitli.sonYan || 0 } } : {});
  var ist = BJ.istatistikDuzelt(kayitli.ist, Date.now());
  var mesgul = false;
  var oturmuyor = false;     // masadan kalkıldı: lobiden masa seçilene kadar
  var masadaKart = false;    // önceki elin kartları masada mı

  function kaydet() {
    var k = banka.kayit();
    k.sonBahisler = sonBahisler;
    k.masa = oturmuyor ? null : masaTanim.id;
    k.ayakkabi = ayakkabi.kayit();
    k.koltuklar = masa.koltukKaydi();
    var el = masa.kayit(); if (el) k.el = el;
    k.ist = ist;
    try { localStorage.setItem(KAYIT, JSON.stringify(k)); } catch (e) { /* özel mod */ }
  }

  // ---------------- kart yüzleri ----------------
  var PIPLER = {
    2: [[50, 20], [50, 80]],
    3: [[50, 20], [50, 50], [50, 80]],
    4: [[31, 20], [69, 20], [31, 80], [69, 80]],
    5: [[31, 20], [69, 20], [50, 50], [31, 80], [69, 80]],
    6: [[31, 20], [69, 20], [31, 50], [69, 50], [31, 80], [69, 80]],
    7: [[31, 20], [69, 20], [50, 35], [31, 50], [69, 50], [31, 80], [69, 80]],
    8: [[31, 20], [69, 20], [50, 35], [31, 50], [69, 50], [50, 65], [31, 80], [69, 80]],
    9: [[31, 20], [69, 20], [31, 40], [69, 40], [50, 50], [31, 60], [69, 60], [31, 80], [69, 80]],
    10: [[31, 20], [69, 20], [50, 30], [31, 40], [69, 40], [31, 60], [69, 60], [50, 70], [31, 80], [69, 80]]
  };
  var RESIM = { J: 'J', Q: 'Q', K: 'K' };

  function onYuz(k) {
    var ind = '<b>' + (RESIM[k.d] || k.d) + '</b><i>' + k.r + '</i>';
    var h = '<div class="indeks sol">' + ind + '</div><div class="indeks sag">' + ind + '</div>';
    if (k.d === 'A') h += '<div class="as-buyuk">' + k.r + '</div>';
    else if (RESIM[k.d]) h += '<div class="resim"><span class="tac"></span><span class="harf">' + RESIM[k.d] + '</span><span class="rs">' + k.r + '</span></div>';
    else {
      h += '<div class="pipler">';
      PIPLER[k.d].forEach(function (p) {
        h += '<span class="pip' + (p[1] > 55 ? ' ters' : '') + '" style="left:' + p[0] + '%;top:' + p[1] + '%">' + k.r + '</span>';
      });
      h += '</div>';
    }
    return h;
  }
  function kartAnahtar(k, i) { return i + ':' + k.d + k.r; }
  function kartDom(k, i) {
    var d = document.createElement('div');
    d.className = 'kart' + (k.r === '♥' || k.r === '♦' ? ' kirmizi' : '');
    d.dataset.a = kartAnahtar(k, i);
    d.innerHTML = '<div class="yuz on">' + onYuz(k) + '</div><div class="yuz arka"></div>';
    d.setAttribute('aria-label', (RESIM[k.d] || k.d) + k.r);
    return d;
  }

  // Kutudaki kartları verilen diziyle eşitle; yeni kartları uçuş listesine ekle.
  // ofs: dağıtım sırası (koltuk 0-4, krupiye 5) — ilk iki tur gerçek sırayla uçsun.
  function kutuEsitle(kutu, kartlar, kapaliIdx, ofs, ucus, kaydirIlk) {
    var mevcut = kutu.children, i = 0;
    while (i < mevcut.length && i < kartlar.length && mevcut[i].dataset.a === kartAnahtar(kartlar[i], i)) i++;
    while (mevcut.length > i) kutu.removeChild(mevcut[mevcut.length - 1]);
    var acildi = false;
    for (var j = 0; j < i; j++) {
      var kapali = j === kapaliIdx;
      if (kapali !== mevcut[j].classList.contains('kapali')) {
        // uçuş animasyonu sınıfı kalırsa animation-name değişir ve kart ayakkabıdan yeniden uçar; önce temizle
        mevcut[j].classList.remove('uc'); mevcut[j].style.animationDelay = '';
        void mevcut[j].offsetWidth;
      }
      if (!kapali && mevcut[j].classList.contains('kapali')) acildi = true;
      mevcut[j].classList.toggle('kapali', kapali);
      mevcut[j].setAttribute('aria-label', kapali ? t('kapaliKart') : mevcut[j].dataset.a.split(':')[1]);
    }
    for (; i < kartlar.length; i++) {
      var el = kartDom(kartlar[i], i);
      if (i === kapaliIdx) { el.classList.add('kapali'); el.setAttribute('aria-label', t('kapaliKart')); }
      kutu.appendChild(el);
      if (kaydirIlk && i === 0) el.classList.add('kay');
      else ucus.push({ el: el, sira: i * 6 + ofs });
    }
    kutu.classList.toggle('cok', kartlar.length > 3);
    return acildi;
  }

  function ucur(ucus, ilkGecikme) {
    if (!ucus.length) return 0;
    ucus.sort(function (a, b) { return a.sira - b.sira; });
    var ay = $('ayakkabi').getBoundingClientRect();
    var ax = ay.left + ay.width / 2, ayy = ay.top + ay.height / 2;
    ucus.forEach(function (u, n) {
      var r = u.el.getBoundingClientRect();
      u.el.style.setProperty('--dx', (ax - (r.left + r.width / 2)) + 'px');
      u.el.style.setProperty('--dy', (ayy - (r.top + r.height / 2)) + 'px');
      var g = (ilkGecikme || 0) + n * KART_ARALIK;
      u.el.style.animationDelay = g + 'ms';
      u.el.classList.add('uc');
      u.el.addEventListener('animationend', function () { u.el.classList.remove('uc'); u.el.style.animationDelay = ''; }, { once: true });
      if (u.indi) setTimeout(u.indi, g + 440);
      setTimeout(function () { desteYaz(kalanGoster - 1); }, g);
      SES.cal('kart', g);
    });
    return (ilkGecikme || 0) + (ucus.length - 1) * KART_ARALIK + 480;
  }

  // ---------------- fiş yığınları ----------------
  function fisBol(n) {
    var r = [];
    FISLER.forEach(function (f) { while (n >= f) { r.push(f); n -= f; } });
    return r.reverse(); // küçükler üste
  }
  function yiginDom(tutar, sinif, etiket) {
    var y = document.createElement('div');
    y.className = 'yigin ' + (sinif || '');
    var fs = fisBol(tutar).reverse(); // büyükler altta
    var gor = fs.slice(0, 14);
    gor.forEach(function (f, i) {
      var c = document.createElement('span');
      c.className = 'fis f' + f;
      c.style.bottom = (i * 3.2) + 'px';
      c.style.zIndex = i;
      if (i === gor.length - 1) c.innerHTML = '<b>' + fisYazi(f) + '</b>';
      y.appendChild(c);
    });
    if (etiket) {
      var e = document.createElement('span');
      e.className = 'yigin-etiket'; e.textContent = sayi(tutar);
      e.style.bottom = 'calc(100% + ' + (gor.length * 3.2) + 'px)';
      y.appendChild(e);
    }
    return y;
  }
  // Bahis yerindeki yığını tutara eşitle (değişmediyse dokunma).
  function yerYigini(yer, tutar, dus, etiket) {
    var y = yer.querySelector('.yigin-yer');
    var anahtar = tutar + (etiket ? 'e' : '');
    if (y.dataset.tutar === anahtar && (tutar === 0 || y.firstChild)) return;
    y.dataset.tutar = anahtar;
    y.replaceChildren();
    if (tutar > 0) {
      var d = yiginDom(tutar, 'ana-yigin', etiket);
      if (dus) { var fs = d.querySelectorAll('.fis'); fs[fs.length - 1].classList.add('dus'); }
      y.appendChild(d);
    }
    yer.classList.toggle('dolu', tutar > 0);
  }

  // ---------------- toplam rozetleri ----------------
  // bitti: el kapandıysa yumuşak toplam tek sayı yazılır ("7 / 17" yerine "17")
  function toplamYazi(kartlar, bitti) {
    if (!kartlar.length) return '';
    if (BJ.blackjackMi(kartlar)) return 'BJ';
    var e = BJ.elDegeri(kartlar);
    return e.yumusak && e.toplam < 21 && !bitti ? (e.toplam - 10) + ' / ' + e.toplam : String(e.toplam);
  }
  function rozet(el, kartlar, gizliBir, bitti) {
    var y = gizliBir ? toplamYazi(kartlar.slice(0, 1)) : toplamYazi(kartlar, bitti);
    el.textContent = y === 'BJ' ? 'Blackjack' : y;
    var t = BJ.elDegeri(kartlar).toplam;
    el.classList.toggle('bj', y === 'BJ' && !gizliBir);
    el.classList.toggle('batti', !gizliBir && t > 21);
  }

  // ---------------- kutular (5 koltuk) ----------------
  function koltukDom(i) { return document.querySelector('.koltuk[data-i="' + i + '"]'); }
  function bos() { return { ana: 0, yan: 0 }; }
  function bekleyenToplam() {
    var t = 0; for (var k in bekleyen) t += bekleyen[k].ana + bekleyen[k].yan; return t;
  }
  function serbest() { return banka.bakiye - bekleyenToplam(); }
  function kutuKullanilir(i) { return i === P || masa.ekKutuOlur(i); }
  function bahisZamani() { return masa.elArasi() && !masadaKart; }
  // Oyuncunun bu kutudaki elleri (masadaki el sürerken ya da sonuç gösterilirken).
  function oyuncuElleri(i) {
    if (masa.elArasi() && !masadaKart) return [];
    return masa.eller.filter(function (e) { return e.koltuk === i; });
  }
  function oyuncuKutusu(i) {
    if (bahisZamani()) return i === P || !!(bekleyen[i] && (bekleyen[i].ana || bekleyen[i].yan));
    return masa.oyuncuKutusuMu(i);
  }

  function koltuklariKur() {
    for (var i = 0; i < BJ.KOLTUK_SAYISI; i++) {
      var d = koltukDom(i);
      d.innerHTML =
        '<div class="kutu">' +
          '<div class="eller"></div>' +
          '<div class="bahis-bolge">' +
            '<div class="ana-yer"><span class="halka-yazi">' + t('bahisYeri') + '</span><div class="yigin-yer"></div></div>' +
            '<div class="yan-yer" title="' + t('bustBaslik') + '"><span class="halka-yazi">' + t('batarYeri') + '</span><div class="yigin-yer"></div></div>' +
          '</div>' +
        '</div>' +
        '<div class="kisi"><div class="portre"></div><div class="ad"></div></div>';
    }
  }

  // Kutuların oturanları, ad/portre ve bahis yığınları.
  function koltuklariCiz(dus) {
    var bz = bahisZamani();
    for (var i = 0; i < BJ.KOLTUK_SAYISI; i++) {
      var d = koltukDom(i), k = masa.koltuklar[i];
      var benim = oyuncuKutusu(i);
      var ad = k ? k.ad : (benim ? t('siz') : (bz && kutuKullanilir(i) ? t('kutuAc') : ''));
      var kimlik = k ? 'k:' + k.ad : (benim ? 'ben' : ad);
      if (d.dataset.kimlik !== kimlik) {
        d.dataset.kimlik = kimlik;
        d.querySelector('.ad').textContent = ad;
        var p = d.querySelector('.portre');
        if (k) p.innerHTML = BJ.portreHtml('oyuncu:' + k.ad, BJ.kadinMi(k.ad), false);
        else p.replaceChildren();
        p.hidden = !k;
        if (k) { d.classList.remove('geldi'); void d.offsetWidth; d.classList.add('geldi'); }
      }
      d.classList.toggle('bos', !k && !benim);
      d.classList.toggle('benim', benim);
      d.classList.toggle('acilir', bz && !k && !benim && kutuKullanilir(i));
      d.classList.toggle('hedefte', bz && !mesgul && hedef.k === i);
      d.querySelector('.ana-yer').classList.toggle('hedefte', bz && !mesgul && hedef.k === i && hedef.tur === 'ana');
      d.querySelector('.yan-yer').classList.toggle('hedefte', bz && !mesgul && hedef.k === i && hedef.tur === 'yan');
      // yığınlar
      var ana = 0, yn = 0;
      if (benim) {
        if (bz) { ana = (bekleyen[i] || bos()).ana; yn = (bekleyen[i] || bos()).yan; }
        else { oyuncuElleri(i).forEach(function (e) { ana += e.bahis; }); yn = masa.yanlar[i] || 0; }
      } else if (k) ana = k.el && !bz ? k.el.bahis : k.bahis;
      yerYigini(d.querySelector('.ana-yer'), ana, dus && dus.k === i && dus.tur === 'ana', benim && bz);
      yerYigini(d.querySelector('.yan-yer'), yn, dus && dus.k === i && dus.tur === 'yan', false);
    }
  }

  // Bir kutudaki el kutularını sayıya eşitle; yeni eklenenlerin indeksleri döner.
  function elKutulari(kutu, n) {
    while (kutu.children.length > n) kutu.removeChild(kutu.lastChild);
    var yeni = [];
    while (kutu.children.length < n) {
      var e = document.createElement('div');
      e.className = 'el';
      e.innerHTML = '<div class="kartlar"></div><div class="toplam-rozet"></div>';
      kutu.appendChild(e);
      yeni.push(kutu.children.length - 1);
    }
    return yeni;
  }

  // Kartları eşitle; toplam rozeti yalnız masaya inmiş kartları gösterir, uçan her kart inince güncellenir.
  // kutlaEl: oyuncunun doğal blackjack eli; iki kart da inince bir kez kutlanır.
  // sesli: oyuncunun kendi eli; her yeni kart inince krupiye elin toplamını söyler.
  function kartVeRozet(kap, kartlar, kapaliIdx, ofs, ucus, kaydirIlk, gizli, bitti, kutlaEl, sesli) {
    var kutu = kap.querySelector('.kartlar'), rz = kap.querySelector('.toplam-rozet');
    var once = ucus.length;
    var acildi = kutuEsitle(kutu, kartlar, kapaliIdx, ofs, ucus, kaydirIlk);
    var yeni = ucus.slice(once);
    var ucan = yeni.map(function (u) { return u.el; });
    Array.prototype.forEach.call(kutu.children, function (c) { if (ucan.indexOf(c) < 0 && !c.dataset.indi && !c.dataset.bekler) c.dataset.indi = '1'; });
    ucan.forEach(function (c) { c.dataset.bekler = '1'; });
    var inen = 0; // baştan, masaya inmiş kartlar
    while (inen < kartlar.length && kutu.children[inen].dataset.indi) inen++;
    function guncelle(n) {
      if (+rz.dataset.inen > n) return; // daha geç bir güncelleme zaten yapıldı
      rz.dataset.inen = n;
      var tam = n === kartlar.length;
      rozet(rz, kartlar.slice(0, n), gizli, bitti && tam);
      if (tam && kutlaEl && !kutlaEl.dataset.kutlandi) { kutlaEl.dataset.kutlandi = '1'; kutla(kutlaEl); }
    }
    if (inen < +rz.dataset.inen) rz.dataset.inen = '';
    guncelle(inen);
    yeni.forEach(function (u, j) {
      var n = kartlar.length - yeni.length + j + 1;
      u.indi = function () { u.el.dataset.indi = '1'; guncelle(n); if (sesli && n === kartlar.length) toplamSoyle(kartlar); };
    });
    return acildi;
  }

  // Elin toplamı: 4–21 için krupiyenin kayıtlı sesi (t4..t21). Yumuşak elde yüksek değer söylenir.
  // Tek kart (bölünmüş elin ilk anı), 21'i geçen el ve doğal blackjack (kutlama zaten konuşur) söylenmez.
  function toplamSoyle(kartlar) {
    if (kartlar.length < 2) return;
    if (kartlar.length === 2 && BJ.blackjackMi(kartlar)) return;
    var v = BJ.elDegeri(kartlar).toplam;
    if (v < 4 || v > 21) return;
    krupiyeKonus('t' + v);   // kayıt yoksa cihaz sesine düşmez (metin yok): susar
  }

  // Blackjack kutlaması: rozet parlar, kutunun üstünde yazı ve altın kıvılcımlar.
  var bjKutlandi = false, sigortaSoruldu = false;
  function kutla(elDom) {
    bjKutlandi = true;
    var kutu = elDom.closest('.kutu');
    var k = document.createElement('div');
    k.className = 'kutlama';
    var h = '<span class="kutlama-yazi">Blackjack!</span>';
    for (var i = 0; i < 20; i++) {
      var a = (i / 20) * Math.PI * 2 + Math.random() * .3, m = 60 + Math.random() * 60;
      h += '<i style="--x:' + Math.round(Math.cos(a) * m) + 'px;--y:' + Math.round(Math.sin(a) * m - 20) + 'px;--g:' + Math.round(Math.random() * 160) + 'ms"></i>';
    }
    k.innerHTML = h;
    kutu.appendChild(k);
    elDom.classList.add('bj-parla');
    SES.cal('blackjack');
    setTimeout(function () { krupiyeKonus('bj'); }, 350);
    setTimeout(function () { k.remove(); }, 2200);
  }

  // ---------------- ayakkabı sayacı ----------------
  // Gösterilen: ayakkabıda kalan + motorun çekip henüz masaya uçurmadığı kartlar (krupiyenin sonradan açılan çekişleri gibi).
  var kalanGoster = 0;
  function desteYaz(n) {
    kalanGoster = Math.max(0, n);
    var d = $('deste-sayi');
    d.textContent = kalanGoster;
    d.classList.toggle('az', ayakkabi && kalanGoster <= ayakkabi.toplam - ayakkabi.kesme + 10);
    $('ayakkabi').setAttribute('aria-label', t('desteAria', kalanGoster));
    if (ayakkabi) {
      // ayakkabıdaki yığın ve kesme kartlarının yeri (görünen sayıya göre)
      var T = ayakkabi.toplam, cikan = T - kalanGoster;
      $('ayakkabi-yigin').style.setProperty('--kalan', kalanGoster / T);
      $('km-arka').style.left = (kalanGoster / T * 100) + '%';
      $('km-arka').hidden = kalanGoster <= 0;
      var kx = (ayakkabi.kesme - cikan) / T;
      $('km-kesme').hidden = kx < 0;
      $('km-kesme').style.left = (Math.max(0, kx) * 100) + '%';
      $('ayakkabi').title = t('kesmeYeri', Math.max(0, ayakkabi.kesme - cikan));
    }
    // karıştırma kartı, (kesme+1)'inci kart masaya uçarken ayakkabıdan çıkar
    if (ayakkabi && !kesmeGosterildi && ayakkabi.toplam - kalanGoster > ayakkabi.kesme) kesmeCikar();
  }

  // ---------------- kesme kartları ----------------
  // Karıştırmadan sonra masadan biri desteyi sarı kartla keser (1), krupiye ikinci sarı kartı karıştırma
  // noktasına sokar (2). Dağıtımda o kart çıkınca bu el son el olur; sonraki elden önce karıştırılır.
  var kesmeGosterildi = false;
  function kesmeDurumu() {
    kesmeGosterildi = ayakkabi.kesmeCikti();
    $('kesme-kart').classList.toggle('cikti', kesmeGosterildi);
  }
  function kesmeCikar() {
    kesmeGosterildi = true;
    $('kesme-kart').classList.add('cikti');
    SES.cal('kart');
    krupiyeKonus('kesme');
  }
  function kesmeUcur(kaynak, gecikme) {
    var a = kaynak.getBoundingClientRect(), b = $('ayakkabi').getBoundingClientRect();
    var k = document.createElement('div');
    k.className = 'kesme-ucan';
    document.body.appendChild(k);
    var w = k.offsetWidth, h = k.offsetHeight;
    var x0 = a.left + a.width / 2 - w / 2, y0 = a.top + a.height / 2 - h / 2;
    var x1 = b.left + b.width / 2 - w / 2, y1 = b.top + b.height * 0.35 - h / 2;
    SES.cal('kart', gecikme / HIZ + 100);
    var an = k.animate([
      { transform: 'translate(' + x0 + 'px,' + y0 + 'px) rotate(-24deg) scale(1.1)', opacity: 0 },
      { transform: 'translate(' + x0 + 'px,' + (y0 - 18) + 'px) rotate(-14deg) scale(1.1)', opacity: 1, offset: 0.2 },
      { transform: 'translate(' + x1 + 'px,' + y1 + 'px) rotate(-8deg) scale(.7)', opacity: 1, offset: 0.85 },
      { transform: 'translate(' + x1 + 'px,' + (y1 + 8) + 'px) rotate(-8deg) scale(.6)', opacity: 0 }
    ], { duration: 900 / HIZ, delay: gecikme / HIZ, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'both' });
    return an.finished.then(function () { k.remove(); });
  }
  // Karıştırma: deste masanın ortasında iki yığına ayrılır, kartlar şelale gibi birbirine geçer, toparlanıp ayakkabıya girer.
  async function karistirmaEfekti() {
    // eski ayakkabının işaretleri kalksın: SON EL kartı desteye döner, sayaç yeni ayakkabıyı gösterir
    kesmeGosterildi = false;
    $('kesme-kart').classList.remove('cikti');
    desteHesapla(0);
    var kece = document.querySelector('.kece'), kr = kece.getBoundingClientRect();
    var ay = $('ayakkabi').getBoundingClientRect();
    var kap = document.createElement('div');
    kap.className = 'karistirma';
    kece.appendChild(kap);
    var N = 8, kartlar = [];
    for (var i = 0; i < 2 * N; i++) { var k = document.createElement('i'); kap.appendChild(k); kartlar.push(k); }
    var w = kartlar[0].offsetWidth, ara = w * 0.62, D = function (ms) { return ms / HIZ; };
    var bitti = [];
    SES.cal('karistir', D(260));
    kartlar.forEach(function (k, j) {
      var sol = j % 2 === 0, sira = Math.floor(j / 2);
      var x0 = (sol ? -ara : ara), y0 = -sira * 1.2, r0 = sol ? -9 : 9;
      var yUst = -(j) * 0.9;
      bitti.push(k.animate([
        { transform: 'translate(' + x0 + 'px,' + (y0 + 10) + 'px) rotate(' + r0 + 'deg)', opacity: 0 },
        { transform: 'translate(' + x0 + 'px,' + y0 + 'px) rotate(' + r0 + 'deg)', opacity: 1, offset: 0.14 },
        { transform: 'translate(' + (x0 * 0.92) + 'px,' + (y0 - 6) + 'px) rotate(' + (r0 * 1.6) + 'deg)', opacity: 1, offset: 0.2 + j * 0.022 },
        { transform: 'translate(0px,' + yUst + 'px) rotate(' + (sol ? -1.5 : 1.5) + 'deg)', opacity: 1, offset: 0.27 + j * 0.022 },
        { transform: 'translate(0px,' + (-N * 0.9) + 'px) rotate(0deg)', opacity: 1, offset: 0.8 },
        { transform: 'translate(0px,' + (-N * 0.9 + 3) + 'px) rotate(0deg)', opacity: 1, offset: 0.86 },
        { transform: 'translate(0px,' + (-N * 0.9) + 'px) rotate(0deg)', opacity: 1, offset: 0.9 }
      ], { duration: D(1700), easing: 'ease-in-out', fill: 'forwards' }).finished);
    });
    await Promise.all(bitti);
    // toparlanan deste ayakkabıya
    var dx = ay.left + ay.width / 2 - (kr.left + kr.width / 2), dy = ay.top + ay.height / 2 - (kap.getBoundingClientRect().top + kap.offsetHeight / 2);
    await kap.animate([{ transform: 'translate(-50%,-50%)', opacity: 1 },
      { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) scale(.45) rotate(-8deg)', opacity: 0.2 }],
      { duration: D(520), easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }).finished;
    SES.cal('kart');
    kap.remove();
  }

  async function kesmeToreni() {
    kesmeGosterildi = false;
    $('kesme-kart').classList.remove('cikti');
    desteHesapla(0);   // motorun çektiği ama henüz uçmayan kartlar dahil: yeni ayakkabının tamamı
    var adaylar = [P];
    for (var i = 0; i < BJ.KOLTUK_SAYISI; i++) if (masa.koltuklar[i]) adaylar.push(i);
    var kim = adaylar[Math.floor(Math.random() * adaylar.length)];
    var k = masa.koltuklar[kim];
    mesaj(k ? t('kesiyor', k.ad) : t('sizKesiyorsunuz'), '');
    await kesmeUcur(koltukDom(kim).querySelector('.kutu'), 0);
    mesaj(t('kesmeYerlesti'), '');
    await kesmeUcur($('krupiye-kisi'), 150);
    await bekle(250);
    mesaj('', '');
  }
  function desteHesapla(ucusSayisi) {
    var masada = 0, dom = document.querySelectorAll('.kece .kartlar .kart').length;
    if (!masa.elArasi() || masadaKart) masada = masa.krupiye.length + masa._tumEller().reduce(function (t, e) { return t + e.kartlar.length; }, 0);
    var uctu = dom - ucusSayisi; // masaya çıkmış (uçuşu başlamış) kartlar
    desteYaz(ayakkabi.kalan() + Math.max(0, masada - uctu));
  }

  function masayiCiz(gizliKrupiye, krupiyeSayisi) {
    var ucus = [];
    var oyunda = !masa.elArasi() || masadaKart;
    var cokEl = masa.eller.length > 1 && masa.durum === 'oyuncu';
    for (var i = 0; i < BJ.KOLTUK_SAYISI; i++) {
      var d = koltukDom(i), k = masa.koltuklar[i];
      var eller = [];
      if (oyunda) {
        if (masa.oyuncuKutusuMu(i)) eller = oyuncuElleri(i);
        else if (k && k.el) eller = [k.el];
      }
      var kutu = d.querySelector('.eller');
      var yeni = elKutulari(kutu, eller.length);
      eller.forEach(function (el, n) {
        var ed = kutu.children[n];
        var benimEl = masa.eller.indexOf(el) >= 0;
        kartVeRozet(ed, el.kartlar, -1, i, ucus, yeni.indexOf(n) >= 0 && n > 0, false, el.bitti,
          benimEl && !el.bolundu && BJ.blackjackMi(el.kartlar) ? ed : null, benimEl);
        var gi = masa.eller.indexOf(el);
        ed.classList.toggle('aktif', cokEl && gi === masa.aktif);
        ed.classList.toggle('pasif', cokEl && gi >= 0 && gi !== masa.aktif);
      });
      d.classList.toggle('bolundu', eller.length > 1);
      var sirada = (masa.durum === 'komsu' && masa.sira === i) ||
        (masa.durum === 'oyuncu' && masa.eller[masa.aktif] && masa.eller[masa.aktif].koltuk === i);
      d.classList.toggle('sirada', sirada);
    }
    koltuklariCiz();
    // krupiye
    var kk = masa.krupiye.slice(0, gizliKrupiye ? 2 : (krupiyeSayisi == null ? masa.krupiye.length : krupiyeSayisi));
    if (!oyunda) kk = [];
    var acildi = kartVeRozet($('krupiye-alan'), kk, gizliKrupiye ? 1 : -1, 5, ucus, false, gizliKrupiye,
      masa.durum === 'bitti' && kk.length === masa.krupiye.length, null);
    if (acildi) SES.cal('cevir');
    desteHesapla(ucus.length);
    return ucus;
  }

  function balon(i, metin) {
    var b = document.createElement('div');
    b.className = 'balon'; b.textContent = metin;
    koltukDom(i).querySelector('.kutu').appendChild(b);
    setTimeout(function () { b.remove(); }, 1100 / HIZ);
  }

  function mesaj(metin, tur) {
    var m = $('mesaj');
    m.className = 'mesaj ' + (tur || '');
    var s = document.createElement('span'); s.textContent = metin || '';
    m.replaceChildren(s);
  }

  function bakiyeYaz(deger, parla) {
    var b = $('bakiye');
    b.textContent = sayi(deger);
    if (parla) { b.classList.remove('artti'); void b.offsetWidth; b.classList.add('artti'); }
  }

  function bahisMesaji() {
    if (banka.doldurmaGerekli(GLOBAL_MIN)) return t('fisBitti');
    if (banka.bakiye < KR.minBahis) return t('masadaEnAz', sayi(KR.minBahis));
    return t('bahisYapin');
  }

  // Bekleyen bahisler dağıtıma uygun mu? Uygun değilse nedeni döner.
  function bahisSorunu() {
    var b = bekleyen[P] || bos();
    if (b.ana < KR.minBahis) return t('kutunuzaEnAz', sayi(KR.minBahis));
    for (var k in bekleyen) {
      var x = bekleyen[k];
      if ((x.ana || x.yan) && x.ana < KR.minBahis) return t('herKutudaEnAz', sayi(KR.minBahis));
      if (x.yan > x.ana) return t('batarGecemez');
    }
    if (serbest() < 0) return t('bakiyeYetersiz');
    return '';
  }

  function panelleriCiz() {
    var d = masa.durum;
    var bahisPaneli = !mesgul && masa.elArasi();
    $('panel-bahis').hidden = !bahisPaneli;
    $('panel-sigorta').hidden = mesgul || d !== 'sigorta';
    $('panel-oyun').hidden = !(d === 'oyuncu' || (mesgul && !bahisPaneli && d !== 'sigorta'));
    $('bahis').textContent = sayi(masa.elArasi() ? bekleyenToplam() : masa.yatan());
    $('koltuklar').classList.toggle('bahiste', bahisPaneli);
    koltuklariCiz();

    var hb = bekleyen[hedef.k] || bos();
    $('hedef-ana').classList.toggle('secili', hedef.tur === 'ana');
    $('hedef-yan').classList.toggle('secili', hedef.tur === 'yan');
    $('yan-tutar').textContent = hb.yan ? '· ' + sayi(hb.yan) : '';

    $('dagit').disabled = !!bahisSorunu();
    $('temizle').disabled = bekleyenToplam() === 0;
    Array.prototype.forEach.call(document.querySelectorAll('.fis-dugme'), function (c) {
      c.disabled = +c.dataset.deger > fisSiniri();
    });
    if (d === 'sigorta') {
      $('sigorta-soru').innerHTML = t('sigortaSoru', sayi(masa.sigortaUcreti()));
      $('sigorta-evet').disabled = banka.bakiye < masa.sigortaUcreti();
    }
    var s = masa.secenekler();
    ['kart', 'dur', 'ikiye', 'bol'].forEach(function (a) { $(a).disabled = !s[a] || mesgul; });

    var simdi = Date.now();
    var dol = $('doldur'), md = $('masa-degistir');
    dol.hidden = !(bahisPaneli && banka.doldurmaGerekli(GLOBAL_MIN) && bekleyenToplam() === 0);
    md.hidden = !(bahisPaneli && dol.hidden && banka.bakiye < KR.minBahis);
    $('dagit').hidden = !dol.hidden || !md.hidden;
    if (!dol.hidden) {
      var dk = banka.doldurmaKalan(simdi);
      dol.disabled = dk > 0;
      dol.textContent = dk > 0 ? t('yeniFislerSonra', sure(dk)) : t('yeniFislerAl', sayi(BJ.BANKA_AYAR.doldurma));
    }
    $('logo-hediye').hidden = banka.carkKalan(simdi) > 0;
    $('lobi-ac').disabled = !bahisPaneli;
    $('kalk').disabled = !bahisPaneli;
    var sesD = $('ses'); sesD.className = 'ikon-dugme ' + (SES.acikMi() ? 'acik' : 'kapali');
  }

  // ---------------- krupiye (saat başı nöbet) ----------------
  var gosterilenKrupiye = null, krupiyeKadin = true, krupiyeAdi = '';
  // anahtar: ses/krupiye altındaki kayıt adı; metin: kayıt yoksa konuşma motorunun okuyacağı cümle
  function krupiyeKonus(anahtar, metin) {
    if (metin == null) { var S = t('soz'); metin = typeof S[anahtar] === 'function' ? S[anahtar](krupiyeAdi) : S[anahtar]; }
    SES.soyle(anahtar, metin, krupiyeKadin, krupiyeAdi);
  }
  var SIK_KAYITLAR = ['t4', 't5', 't6', 't7', 't8', 't9', 't10', 't11', 't12', 't13', 't14', 't15', 't16', 't17', 't18', 't19', 't20', 't21', 'kesme', 'bj', 'kazandi', 'kbatti', 'kasa', 'berabere', 'bolsans', 'kbj', 'sigorta', 'hosgeldin'];
  function krupiyeCiz(duyur) {
    var k = BJ.krupiyeBul(masaTanim, Date.now());
    if (gosterilenKrupiye === k.anahtar) return;
    var ilk = gosterilenKrupiye === null;
    gosterilenKrupiye = k.anahtar;
    krupiyeKadin = k.kadin; krupiyeAdi = k.ad;
    var kisi = $('krupiye-kisi');
    $('krupiye-portre').innerHTML = BJ.portreHtml(k.anahtar, k.kadin, true);
    $('krupiye-ad').textContent = k.ad;
    kisi.classList.remove('geldi'); void kisi.offsetWidth; kisi.classList.add('geldi');
    if (duyur && !ilk) { mesaj(t('nobet', k.ad), ''); krupiyeKonus('merhaba', t('soz').merhaba(k.ad)); }
    if (SES.acikMi()) SES.onYukle(k.ad, SIK_KAYITLAR);
  }

  // ---------------- akış ----------------
  async function kartlariTopla() {
    if (!masadaKart) return;
    var hepsi = document.querySelectorAll('.kece .kartlar .kart');
    var is = document.querySelector('.iskarta').getBoundingClientRect();
    Array.prototype.forEach.call(hepsi, function (k) {
      var r = k.getBoundingClientRect();
      k.style.animation = 'none';
      k.style.transform = 'translate(' + (is.left - r.left) + 'px,' + (is.top - r.top) + 'px) rotate(12deg) scale(.6)';
      k.classList.add('topla');
    });
    Array.prototype.forEach.call(document.querySelectorAll('.koltuk .yigin'), function (y) {
      if (!y.classList.contains('git')) y.classList.add('git', 'oyuncuya');
    });
    if (hepsi.length) SES.cal('kart');
    await bekle(480);
    document.querySelectorAll('.koltuk .eller').forEach(function (e) { e.replaceChildren(); });
    document.querySelectorAll('.kece .kartlar').forEach(function (k) { k.replaceChildren(); k.classList.remove('cok'); });
    document.querySelectorAll('.kece .toplam-rozet').forEach(function (r) { r.textContent = ''; r.className = 'toplam-rozet'; });
    document.querySelectorAll('.koltuk .k-sonuc, .koltuk .el-sonuc, .koltuk .yigin.odeme').forEach(function (x) { x.remove(); });
    document.querySelectorAll('.koltuk .yigin-yer').forEach(function (y) { y.dataset.tutar = ''; y.replaceChildren(); });
    document.querySelectorAll('.koltuk .odemeli').forEach(function (y) { y.classList.remove('odemeli'); });
    document.querySelector('.iskarta').classList.add('dolu');
    masadaKart = false;
    desteYaz(ayakkabi.kalan());
  }

  var SONUC_AD = t('sonuc');

  // Bir bahis yerinde sonucu göster: kazanınca yanına ödeme yığını, kaybedince yığın krupiyeye.
  function yerSonucu(yer, yatan, odeme) {
    var ana = yer.querySelector('.yigin-yer .yigin');
    if (!ana) return;
    if (odeme > yatan) {
      yer.classList.add('odemeli');
      var od = yiginDom(odeme - yatan, 'odeme kazan', false);
      yer.appendChild(od);
    } else if (odeme === 0) {
      setTimeout(function () { ana.classList.add('git', 'krupiyeye'); }, 350);
    } else if (odeme < yatan) {
      setTimeout(function () { yerYigini(yer, odeme, false, false); }, 350);
    }
  }

  async function sonucGoster() {
    mesgul = true; panelleriCiz();
    var odemeler = masa.eller.reduce(function (t, e) { return t + e.odeme; }, 0) + (masa.sigortaOdeme || 0) + masa.yanOdeme;
    var oncekiBakiye = banka.bakiye - odemeler;
    bakiyeYaz(oncekiBakiye);

    var once = masayiCiz(true);
    if (once.length) await bekle(ucur(once) + 120);
    // kapalı kartı çevir, sonra krupiye çeker
    var gor = 2;
    masayiCiz(false, gor);
    await bekle(masa.krupiyeOynadi ? 650 : 450);
    while (gor < masa.krupiye.length) {
      gor++;
      var u = masayiCiz(false, gor);
      ucur(u);
      await bekle(KRUPIYE_ARALIK);
    }
    document.querySelectorAll('.koltuk.sirada').forEach(function (d) { d.classList.remove('sirada'); });

    var etiketle = masa.eller.length > 1;
    for (var i = 0; i < BJ.KOLTUK_SAYISI; i++) {
      var d = koltukDom(i), k = masa.koltuklar[i];
      if (masa.oyuncuKutusuMu(i)) {
        var eller = oyuncuElleri(i), yatan = 0, odeme = 0;
        eller.forEach(function (el, n) {
          yatan += el.bahis; odeme += el.odeme;
          if (!etiketle) return;
          var kz = el.odeme - el.bahis, e = document.createElement('div');
          e.className = 'el-sonuc' + (kz < 0 ? ' kayip' : '');
          e.textContent = SONUC_AD[el.sonuc] + (kz ? (kz > 0 ? ' +' : ' −') + sayi(Math.abs(kz)) : '');
          d.querySelectorAll('.eller .el')[n].appendChild(e);
        });
        yerSonucu(d.querySelector('.ana-yer'), yatan, odeme);
        if (masa.yanlar[i]) yerSonucu(d.querySelector('.yan-yer'), masa.yanlar[i], masa.yanOdemeler[i] || 0);
      } else if (k && k.el) {
        var e2 = document.createElement('div'), kz2 = k.el.odeme - k.el.bahis;
        e2.className = 'k-sonuc' + (kz2 < 0 ? ' kayip' : '');
        e2.textContent = SONUC_AD[k.el.sonuc];
        d.querySelector('.kutu').appendChild(e2);
        yerSonucu(d.querySelector('.ana-yer'), k.el.bahis, k.el.odeme);
      }
    }

    var net = masa.net();
    if (!masa.istKayitli) { masa.istKayitli = true; BJ.istatistikKaydet(ist, BJ.istatistikOzet(masa, masaTanim.id, banka.bakiye)); }
    var h = elHukmu();
    var yanKazandi = masa.yanOdeme > 0;
    var fark = net > 0 ? '  +' + sayi(net) : net < 0 ? '  −' + sayi(-net) : '';
    var yazi = t('hukum')[h];
    if (yanKazandi) yazi = (h === 'kazandi' || h === 'bj' ? yazi : t('elinizKaybetti')) + t('batarKazandi', masa.krupiye.length);
    else if (masa.yan > 0 && h !== 'batti' && h !== 'kaybetti') yazi += t('batarKaybetti');
    // Yazı elin sonucunu söyler; çip farkı yan bahis ve diğer kutularla birlikte ayrıca gösterilir.
    mesaj(yazi + fark, net > 0 || h === 'bj' || h === 'kazandi' ? 'vurgu' : (net < 0 ? 'kayip' : ''));
    if (net > 0) { SES.cal(yanKazandi && masa.krupiye.length >= 5 || h === 'bj' ? (h === 'bj' && bjKutlandi ? 'kazanc' : 'blackjack') : 'kazanc'); SES.cal('fisler', 250); }
    else if (net === 0) SES.cal('fis');
    else { SES.cal('kayip'); SES.cal('fisler', 300); }
    var cumle = sonucCumlesi(h, yanKazandi);
    if (cumle) krupiyeKonus(cumle[0], cumle[1]);
    await bekle(380);
    bakiyeYaz(banka.bakiye, banka.bakiye > oncekiBakiye);
    kaydet();

    await bekle(SONUC_BEKLE);
    await kartlariTopla();
    BJ.komsulariGuncelle(masa, masaTanim, Math.random, false, Object.keys(sonBahisler).map(Number));
    yenidenBahis();
    mesgul = false;
    kaydet();
    bakiyeYaz(serbest());
    mesaj(bahisMesaji(), '');
    krupiyeCiz(true);
    panelleriCiz();
  }

  // Oyuncunun ellerinin hükmü (yan bahis hariç): bj, kazandi, berabere, batti, kaybetti, karisik, sigorta.
  function elHukmu() {
    var kaz = 0, kay = 0, bj = false, batti = 0;
    masa.eller.forEach(function (e) {
      if (e.sonuc === 'blackjack') { kaz++; bj = true; }
      else if (e.sonuc === 'kazandi') kaz++;
      else if (e.sonuc === 'kaybetti' || e.sonuc === 'batti') { kay++; if (e.sonuc === 'batti') batti++; }
    });
    if (kaz && kay) return 'karisik';
    if (kaz) return bj ? 'bj' : 'kazandi';
    if (kay) {
      if (masa.sigortaOdeme && BJ.blackjackMi(masa.krupiye)) return 'sigorta';
      return batti === kay ? 'batti' : 'kaybetti';
    }
    return 'berabere';
  }

  // Krupiyenin el sonu cümlesi; elin sonucuna göre (çip farkına göre değil).
  function sonucCumlesi(h, yanKazandi) {
    var kBatti = BJ.elDegeri(masa.krupiye).toplam > 21, kBJ = BJ.blackjackMi(masa.krupiye);
    var n = masa.krupiye.length;
    var S = t('soz');
    if (yanKazandi && h !== 'kazandi' && h !== 'bj') return ['ybyari'];
    if (yanKazandi) return n <= 8 ? ['yb' + n, S.ybN(n)] : ['yb'];
    if (h === 'bj') return bjKutlandi ? null : ['bj'];
    if (h === 'kazandi') return kBatti ? ['kbatti'] : ['kazandi'];
    if (h === 'berabere') return ['berabere'];
    if (h === 'sigorta') return ['sigortaodedi'];
    if (h === 'karisik') return null;
    if (kBJ) return ['kbj'];
    if (h === 'batti') return ['bolsans'];
    return ['kasa'];
  }

  // Son eldeki bahisleri (kutu başına) mümkünse yeniden koy.
  function yenidenBahis() {
    bekleyen = {};
    if (hedef.k !== P && !kutuKullanilir(hedef.k)) hedef = { k: P, tur: 'ana' };
    var fis = masaTanim.fisler[0];
    var sira = [P].concat(Object.keys(sonBahisler).map(Number).filter(function (k) { return k !== P; }));
    for (var n = 0; n < sira.length; n++) {
      var k = sira[n], s = sonBahisler[k];
      if (!s || !Number.isInteger(s.ana) || !kutuKullanilir(k)) continue;
      var a = Math.min(s.ana, serbest(), KR.maxBahis); a -= a % fis;
      if (a < KR.minBahis) { if (k === P) return; continue; }
      bekleyen[k] = { ana: a, yan: 0 };
      var y = Math.min(Number.isInteger(s.yan) ? s.yan : 0, serbest(), a); y -= y % fis;
      bekleyen[k].yan = Math.max(0, y);
    }
  }

  // Masadaki son değişiklikleri uçur; sırası gelen komşuları oynat; sonra oyuncuya ya da sonuca geç.
  async function akis(ilkGecikme) {
    mesgul = true; panelleriCiz();
    var u = masayiCiz(true);
    if (u.length) await bekle(ucur(u, ilkGecikme));
    while (masa.durum === 'komsu') {
      masayiCiz(true);
      await bekle(KOMSU_DUSUN);
      var r = masa.komsuOyna();
      balon(r.koltuk, t('balon')[r.karar]);
      if (r.karar === 'ikiye') SES.cal('fisler');
      kaydet();
      u = masayiCiz(true);
      await bekle(u.length ? ucur(u) : 360);
    }
    mesgul = false;
    if (masa.durum === 'bitti') return sonucGoster();
    masayiCiz(true);
    mesaj(masa.durum === 'sigorta' ? t('sigortaIster') : '', '');
    if (masa.durum === 'sigorta' && !sigortaSoruldu) { sigortaSoruldu = true; krupiyeKonus('sigorta'); }
    panelleriCiz();
  }

  async function sonraki() {
    kaydet();
    return akis();
  }

  function guvenli(fn) {
    return async function () {
      if (mesgul) return;
      SES.uyandir();
      try { await fn(); } catch (e) { mesgul = false; mesaj(e.message, 'kayip'); panelleriCiz(); }
    };
  }

  var dagit = guvenli(async function () {
    var sorun = bahisSorunu();
    if (sorun) { mesaj(sorun, 'kayip'); return; }
    mesgul = true;
    var liste = [];
    Object.keys(bekleyen).map(Number).forEach(function (k) {
      var b = bekleyen[k];
      if (b.ana) liste.push({ koltuk: k, bahis: b.ana, yan: b.yan });
    });
    await kartlariTopla();
    var yeniAyakkabi = ayakkabi.verilen === 0;
    masa.baslat(liste);
    masa.istKayitli = false;
    bjKutlandi = false; sigortaSoruldu = false;
    sonBahisler = {};
    liste.forEach(function (b) { sonBahisler[b.koltuk] = { ana: b.bahis, yan: b.yan }; });
    bekleyen = {};
    masadaKart = true;
    kaydet();
    bakiyeYaz(banka.bakiye);
    if (masa.karistirildi) { document.querySelector('.iskarta').classList.remove('dolu'); }
    mesaj(masa.karistirildi ? t('yeniDeste') : '', '');
    if (masa.karistirildi) krupiyeKonus('karistir');
    if (masa.karistirildi || yeniAyakkabi) { await karistirmaEfekti(); await kesmeToreni(); }
    await akis(80);
  });

  // Seçili yere en fazla ne kadar fiş konabilir (yan bahis o kutunun ana bahsini aşamaz).
  function fisSiniri() {
    var b = bekleyen[hedef.k] || bos();
    return hedef.tur === 'ana' ? Math.min(serbest(), KR.maxBahis - b.ana) : Math.min(serbest(), b.ana - b.yan);
  }
  function fisEkle(v) {
    if (mesgul || !masa.elArasi()) return;
    if (!kutuKullanilir(hedef.k)) hedef = { k: P, tur: 'ana' };
    if (v > fisSiniri()) {
      if (hedef.tur === 'yan' && !(bekleyen[hedef.k] || bos()).ana) mesaj(t('onceAna'), '');
      return;
    }
    SES.uyandir();
    var b = bekleyen[hedef.k] || (bekleyen[hedef.k] = bos());
    b[hedef.tur] += v;
    SES.cal('fis');
    koltuklariCiz({ k: hedef.k, tur: hedef.tur });
    bakiyeYaz(serbest());
    mesaj('', '');
    panelleriCiz();
  }
  function hedefSec(k, tur) {
    if (mesgul || !masa.elArasi()) return;
    if (!kutuKullanilir(k)) return;
    hedef = { k: k, tur: tur };
    if (tur === 'yan' && !(bekleyen[k] || bos()).ana) mesaj(t('onceAna'), '');
    else if (k !== P && !(bekleyen[k] || bos()).ana) mesaj(t('fisSecinEk'), '');
    panelleriCiz();
  }
  function bahisleriTemizle() {
    bekleyen = {}; hedef = { k: P, tur: 'ana' };
  }

  function fisRafiCiz() {
    var raf = $('fis-rafi');
    raf.replaceChildren();
    masaTanim.fisler.forEach(function (f) {
      var b = document.createElement('button');
      b.className = 'fis-dugme'; b.type = 'button'; b.dataset.deger = f;
      b.setAttribute('aria-label', t('cip', sayi(f)));
      b.innerHTML = '<span class="fis f' + f + '"><b>' + fisYazi(f) + '</b></span>';
      b.addEventListener('click', function () { fisEkle(f); });
      raf.appendChild(b);
    });
  }

  // ---------------- masa kurulumu ve lobi ----------------
  function masaKur(id, kayit) {
    masaTanim = BJ.masaBul(id) || BJ.MASALAR[0];
    KR = BJ.masaKurallari(masaTanim);
    ayakkabi = new BJ.Ayakkabi({ desteSayisi: masaTanim.deste || 6, kayit: kayit && kayit.ayakkabi });
    $('alt-not').textContent = t('not', masaTanim.deste || 6);
    masa = new BJ.Masa(ayakkabi, banka, KR);
    var oturdu = kayit && masa.koltukYukle(kayit.koltuklar);
    if (!oturdu) BJ.komsulariGuncelle(masa, masaTanim, Math.random, true);
    $('uygulama').dataset.masa = masaTanim.id;
    $('masa-adi').textContent = masaAdi(masaTanim);
    $('masa-limit').textContent = sayi(masaTanim.min) + ' – ' + sayi(masaTanim.max);
    fisRafiCiz();
    masadaKart = false;
    koltuklariKur();
    $('krupiye-kartlar').replaceChildren();
    $('krupiye-toplam').textContent = '';
    gosterilenKrupiye = null;
    krupiyeCiz(false);
    koltuklariCiz();
    kesmeDurumu();
    desteYaz(ayakkabi.kalan());
  }

  function lobiyiAc() {
    if (mesgul || !masa.elArasi()) return;
    $('lobi-bakiye').textContent = sayi(banka.bakiye);
    var liste = $('lobi-liste');
    liste.replaceChildren();
    BJ.MASALAR.forEach(function (m) {
      var acik = BJ.masaAcikMi(m, banka.bakiye), burada = !oturmuyor && m.id === masaTanim.id;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'lobi-masa' + (burada ? ' burada' : '');
      b.dataset.masa = m.id;
      b.disabled = !acik && !burada;
      var alt = burada ? t('buradasiniz') : (acik ? t('otur') : t('bakiyeOluncaAcilir', sayi(Math.max(m.giris, m.min))));
      b.innerHTML = '<span class="lm-kece"></span><span class="lm-yazi"><span class="lm-ad"></span>' +
        '<span class="lm-limit"></span><span class="lm-fisler"></span></span><span class="lm-durum"></span>';
      b.querySelector('.lm-ad').textContent = masaAdi(m);
      b.querySelector('.lm-limit').textContent = t('limit', sayi(m.min), sayi(m.max)) + ' · ' + t('desteSay', m.deste || 6);
      b.querySelector('.lm-durum').textContent = alt;
      var fs = b.querySelector('.lm-fisler');
      m.fisler.forEach(function (f) { var s = document.createElement('span'); s.className = 'fis f' + f; s.innerHTML = '<b>' + fisYazi(f) + '</b>'; fs.appendChild(s); });
      b.addEventListener('click', function () {
        if (burada) { lobiyiKapat(); return; }
        bahisleriTemizle();
        oturmuyor = false;
        masaKur(m.id, null);
        sonBahisler = {};
        kaydet();
        bakiyeYaz(serbest());
        mesaj(t('oturdunuz', masaAdi(m)), '');
        SES.uyandir(); SES.cal('fisler');
        krupiyeKonus('hosgeldin');
        panelleriCiz();
        lobiyiKapat();
      });
      liste.appendChild(b);
    });
    lobiCarkCiz();
    $('lobi-kapat').hidden = oturmuyor;
    $('lobi-baslik').textContent = oturmuyor ? t('masaSecin') : t('masalar');
    $('lobi').hidden = false;
  }
  async function masadanKalk() {
    if (mesgul || !masa.elArasi()) return;
    mesgul = true;
    await kartlariTopla();
    bahisleriTemizle();
    oturmuyor = true;
    koltuklariCiz(); bakiyeYaz(banka.bakiye);
    kaydet();
    mesgul = false;
    mesaj(t('kalktiniz'), '');
    panelleriCiz();
    lobiyiAc();
  }
  function lobiCarkCiz() {
    var ck = banka.carkKalan(Date.now()), cb = $('cark-ac');
    cb.textContent = ck > 0 ? t('sonra', sure(ck)) : t('cevir');
    cb.disabled = ck > 0;
    $('lobi-cark').classList.toggle('hazir', ck === 0);
    $('lobi-bakiye').textContent = sayi(banka.bakiye);
  }
  function lobiyiKapat() { if ($('cark').hidden && $('istatistik').hidden && !oturmuyor) $('lobi').hidden = true; }

  // ---------------- istatistikler ----------------
  function istSatir(ad, deger, sinif) {
    return '<div class="is-satir"><span>' + ad + '</span><b' + (sinif ? ' class="' + sinif + '"' : '') + '>' + deger + '</b></div>';
  }
  function isaretli(n) { return n > 0 ? '+' + sayi(n) : n < 0 ? '−' + sayi(-n) : '0'; }
  function istatistikCiz() {
    var s = ist, h = '';
    if (!s.tur) {
      $('ist-icerik').innerHTML = '<p class="is-bos">' + t('istBos') + '</p>';
      $('ist-sifirla').hidden = true;
      return;
    }
    var enMasa = null;
    for (var m in s.masalar) if (!enMasa || s.masalar[m] > s.masalar[enMasa]) enMasa = m;
    var mt = enMasa && BJ.masaBul(enMasa);
    var yz = function (a, b) { return t('yuzde', BJ.istatistikOran(a, b).toLocaleString(BJ.yerel())); };
    h += '<div class="is-kartlar">' +
      '<div class="is-kart"><span>' + t('istNet') + '</span><b class="' + (s.net >= 0 ? 'arti' : 'eksi') + '">' + isaretli(s.net) + '</b></div>' +
      '<div class="is-kart"><span>' + t('istEl') + '</span><b>' + sayi(s.el) + '</b></div>' +
      '<div class="is-kart"><span>' + t('istKazanma') + '</span><b>' + yz(s.kazandi, s.el) + '</b></div>' +
      '<div class="is-kart"><span>' + t('istBJ') + '</span><b>' + sayi(s.blackjack) + '</b></div></div>';
    h += '<h3>' + t('istEller') + '</h3>' +
      istSatir(t('istKKB'), sayi(s.kazandi) + ' · ' + sayi(s.kaybetti) + ' · ' + sayi(s.berabere)) +
      istSatir(t('istBatti'), sayi(s.batti) + ' <i>' + yz(s.batti, s.el) + '</i>') +
      istSatir(t('istIkiyeBol'), sayi(s.ikiye) + ' · ' + sayi(s.bolme)) +
      istSatir(t('istSeri'), sayi(s.enUzunSeri) + (s.seri ? ' <i>' + t('istSuAn', sayi(s.seri)) + '</i>' : ''));
    h += '<h3>' + t('istCipler') + '</h3>' +
      istSatir(t('istEnKazanc'), isaretli(s.enBuyukKazanc), 'arti') +
      istSatir(t('istEnKayip'), s.enBuyukKayip ? '−' + sayi(s.enBuyukKayip) : '0', s.enBuyukKayip ? 'eksi' : '') +
      istSatir(t('istYatan'), sayi(s.yatan)) +
      istSatir(t('istEnBakiye'), sayi(Math.max(s.enYuksekBakiye, banka.bakiye)));
    h += '<h3>' + t('istBatar') + '</h3>' +
      istSatir(t('istOynKaz'), sayi(s.batar.oynanan) + ' · ' + sayi(s.batar.kazanan)) +
      istSatir(t('istNet'), isaretli(s.batar.geri - s.batar.yatan), s.batar.geri >= s.batar.yatan ? 'arti' : 'eksi') +
      istSatir(t('istEnCokKart'), s.batar.enCokKart ? sayi(s.batar.enCokKart) + ' ' + t('kartKisa') : '—');
    if (s.sigorta.alinan) h += '<h3>' + t('istSigorta') + '</h3>' + istSatir(t('istAlinOde'), sayi(s.sigorta.alinan) + ' · ' + sayi(s.sigorta.odeyen));
    h += '<p class="is-alt">' + t('istTur', sayi(s.tur)) + (mt ? ' · ' + t('istEnCokMasa', masaAdi(mt)) : '') +
      (s.baslangic ? ' · ' + t('istTarihten', new Date(s.baslangic).toLocaleDateString(BJ.yerel(), { day: 'numeric', month: 'long', year: 'numeric' })) : '') + '</p>';
    $('ist-icerik').innerHTML = h;
    $('ist-sifirla').hidden = false;
    $('ist-sifirla').textContent = t('istSifirla');
    $('ist-sifirla').classList.remove('emin');
  }
  function istatistikAc() { istatistikCiz(); $('istatistik').hidden = false; }
  function istatistikKapat() { $('istatistik').hidden = true; }
  function istatistikSifirla() {
    var b = $('ist-sifirla');
    if (!b.classList.contains('emin')) { b.classList.add('emin'); b.textContent = t('istEmin'); return; }
    ist = BJ.istatistikBos(Date.now());
    kaydet();
    istatistikCiz();
  }

  // ---------------- hediye çarkı ----------------
  var carkAci = 0, carkDonuyor = false;
  function carkCiz() {
    var d = BJ.BANKA_AYAR.carkDilimleri, n = d.length, dil = 360 / n;
    var renk = ['#5c1a24', '#0e4a47', '#141619'];
    function nokta(a, r) { var x = a * Math.PI / 180; return (r * Math.sin(x)).toFixed(2) + ' ' + (-r * Math.cos(x)).toFixed(2); }
    var h = '<defs><radialGradient id="cark-parla" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>';
    h += '<circle r="106" fill="#8a6526"/><circle r="102" fill="#d2ad62"/>';
    d.forEach(function (m, i) {
      var a0 = i * dil - dil / 2, a1 = a0 + dil;
      var buyuk = m >= 5000;
      h += '<path d="M0 0 L' + nokta(a0, 98) + ' A98 98 0 0 1 ' + nokta(a1, 98) + ' Z" fill="' + (buyuk ? '#c99a3f' : renk[i % 3]) + '" stroke="#d2ad62" stroke-width="1"/>';
      h += '<text transform="rotate(' + (i * dil) + ') translate(0 -70)" text-anchor="middle" class="cark-yazi' + (buyuk ? ' buyuk' : '') + '">' + (m >= 1000 ? (m / 1000) + 'K' : m) + '</text>';
    });
    for (var i = 0; i < n; i++) h += '<circle cx="' + nokta(i * dil - dil / 2, 102).split(' ')[0] + '" cy="' + nokta(i * dil - dil / 2, 102).split(' ')[1] + '" r="2.2" fill="#fff6dc"/>';
    h += '<circle r="98" fill="url(#cark-parla)"/>';
    h += '<circle r="22" fill="#15171a" stroke="#d2ad62" stroke-width="2.5"/><text y="5.5" text-anchor="middle" class="cark-merkez">XXI</text>';
    $('cark-svg').innerHTML = h;
  }
  function carkDurumu() {
    var kalan = banka.carkKalan(Date.now());
    $('cark-cevir').disabled = kalan > 0 || carkDonuyor;
    $('cark-cevir').textContent = kalan > 0 ? t('sonrakiCevirme', sure(kalan)) : t('cevir');
  }
  function carkAc() {
    $('cark-sonuc').textContent = banka.carkKalan(Date.now()) > 0 ? '' : t('carkBilgi');
    $('cark-sonuc').className = 'cark-sonuc';
    carkDurumu();
    $('cark').hidden = false;
  }
  function carkKapat() {
    if (carkDonuyor || $('cark').hidden) return;
    $('cark').hidden = true;
    if (!$('lobi').hidden) lobiyiAc(); // bakiye değiştiyse açılan masalar güncellensin
  }
  function carkCevir() {
    if (carkDonuyor) return;
    SES.uyandir();
    var r = banka.carkCevir(Date.now(), BJ.guvenliRastgele);
    if (!r) { carkDurumu(); return; }
    kaydet();
    carkDonuyor = true; carkDurumu();
    var n = BJ.BANKA_AYAR.carkDilimleri.length, dil = 360 / n;
    var hedefAci = -r.dilim * dil + (Math.random() - 0.5) * dil * 0.7;
    var simdi = ((carkAci % 360) + 360) % 360;
    var fark = ((hedefAci - simdi) % 360 + 360) % 360;
    carkAci += 360 * 6 + fark;
    var svg = $('cark-svg'), sureMs = 5200 / HIZ;
    svg.style.transition = 'transform ' + sureMs + 'ms cubic-bezier(.12,.62,.08,1)';
    svg.style.transform = 'rotate(' + carkAci + 'deg)';
    $('cark-sonuc').textContent = '';
    // dilim sınırı geçtikçe tık sesi
    var sonDilim = null, bitis = performance.now() + sureMs;
    (function tik() {
      var m = getComputedStyle(svg).transform;
      if (m && m !== 'none') {
        var p = m.split('(')[1].split(','), a = Math.atan2(+p[1], +p[0]) * 180 / Math.PI;
        var dl = Math.floor((a + 360 + dil / 2) / dil);
        if (sonDilim !== null && dl !== sonDilim) SES.cal('tik');
        sonDilim = dl;
      }
      if (performance.now() < bitis) requestAnimationFrame(tik);
    })();
    setTimeout(function () {
      carkDonuyor = false;
      var s = $('cark-sonuc');
      s.textContent = '+' + t('cip', sayi(r.miktar));
      s.className = 'cark-sonuc kazandi';
      SES.cal(r.miktar >= 5000 ? 'blackjack' : 'kazanc'); SES.cal('fisler', 200);
      bakiyeYaz(masa.elArasi() ? serbest() : banka.bakiye, true);
      carkDurumu(); panelleriCiz(); lobiCarkCiz();
    }, sureMs + 80);
  }

  // ---------------- olaylar ----------------
  $('koltuklar').addEventListener('click', function (e) {
    var d = e.target.closest('.koltuk');
    if (!d || !e.target.closest('.kutu')) return;
    hedefSec(+d.dataset.i, e.target.closest('.yan-yer') ? 'yan' : 'ana');
  });
  $('hedef-ana').addEventListener('click', function () { hedefSec(hedef.k, 'ana'); });
  $('hedef-yan').addEventListener('click', function () { hedefSec(hedef.k, 'yan'); });
  $('temizle').addEventListener('click', function () {
    if (mesgul) return;
    bahisleriTemizle(); koltuklariCiz(); bakiyeYaz(serbest()); SES.cal('fis'); mesaj('', ''); panelleriCiz();
  });
  $('dagit').addEventListener('click', dagit);
  $('kart').addEventListener('click', guvenli(function () { masa.kart(); return sonraki(); }));
  $('dur').addEventListener('click', guvenli(function () { masa.dur(); return sonraki(); }));
  $('ikiye').addEventListener('click', guvenli(function () {
    masa.ikiyeKatla(); SES.cal('fisler'); bakiyeYaz(banka.bakiye); return sonraki();
  }));
  $('bol').addEventListener('click', guvenli(function () {
    masa.bol(); SES.cal('fisler'); bakiyeYaz(banka.bakiye); return sonraki();
  }));
  $('sigorta-evet').addEventListener('click', guvenli(function () {
    masa.sigortaKarari(true); SES.cal('fis'); bakiyeYaz(banka.bakiye); return sonraki();
  }));
  $('sigorta-hayir').addEventListener('click', guvenli(function () { masa.sigortaKarari(false); return sonraki(); }));
  $('doldur').addEventListener('click', function () {
    var m = banka.doldur(Date.now(), GLOBAL_MIN);
    if (m) { kaydet(); SES.uyandir(); SES.cal('fisler'); bakiyeYaz(serbest(), true); mesaj(t('yeniFisler') + '  +' + sayi(m), 'vurgu'); }
    panelleriCiz();
  });
  $('masa-degistir').addEventListener('click', lobiyiAc);
  $('lobi-ac').addEventListener('click', lobiyiAc);
  $('kalk').addEventListener('click', masadanKalk);
  $('lobi-kapat').addEventListener('click', lobiyiKapat);
  $('lobi').addEventListener('click', function (e) { if (e.target === this) lobiyiKapat(); });
  $('cark-ac').addEventListener('click', carkAc);
  $('ist-ac').addEventListener('click', istatistikAc);
  $('ist-kapat').addEventListener('click', istatistikKapat);
  $('istatistik').addEventListener('click', function (e) { if (e.target === this) istatistikKapat(); });
  $('ist-sifirla').addEventListener('click', istatistikSifirla);
  $('cark-kapat').addEventListener('click', carkKapat);
  $('cark').addEventListener('click', function (e) { if (e.target === this) carkKapat(); });
  $('cark-cevir').addEventListener('click', carkCevir);
  $('ses').addEventListener('click', function () { SES.degistir(); panelleriCiz(); });

  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    var tus = e.key.toLowerCase(), T = t('tus');
    if (tus === 'escape') { if (!$('istatistik').hidden) istatistikKapat(); else if (!$('cark').hidden) carkKapat(); else lobiyiKapat(); return; }
    if (!$('lobi').hidden || !$('cark').hidden || !$('istatistik').hidden) return;
    var harita = { enter: 'dagit', ' ': 'dagit' };
    harita[T.kart] = 'kart'; harita[T.dur] = 'dur'; harita[T.ikiye] = 'ikiye'; harita[T.bol] = 'bol';
    var hedefD = harita[tus];
    if (masa.durum === 'sigorta') { harita = {}; harita[T.evet] = 'sigorta-evet'; harita[T.hayir] = 'sigorta-hayir'; hedefD = harita[tus]; }
    var btn = hedefD && $(hedefD);
    if (btn && !btn.disabled && !btn.hidden && btn.offsetParent !== null) { e.preventDefault(); btn.click(); }
  });

  // ---------------- açılış ----------------
  // Sayfadaki sabit yazılar dile göre (data-t, data-t-aria, data-t-title, data-tus).
  function sayfayiCevir() {
    document.documentElement.lang = BJ.dil;
    document.title = t('baslik');
    var meta = document.querySelector('meta[name="apple-mobile-web-app-title"]'); if (meta) meta.content = t('uygulama');
    if (BJ.dil === 'en') { var man = document.querySelector('link[rel="manifest"]'); if (man) man.href = 'manifest-en.json'; }
    document.querySelectorAll('[data-t]').forEach(function (d) { d.textContent = t(d.dataset.t); });
    document.querySelectorAll('[data-t-aria]').forEach(function (d) { d.setAttribute('aria-label', t(d.dataset.tAria)); });
    document.querySelectorAll('[data-t-title]').forEach(function (d) { d.title = t(d.dataset.tTitle); });
    document.querySelectorAll('[data-tus]').forEach(function (d) { d.textContent = t('tus')[d.dataset.tus].toUpperCase(); });
    var svg = document.querySelector('.masa-yazisi');
    if (svg) svg.setAttribute('aria-label', [t('kural1'), t('kural2'), t('kural3')].join('. '));
  }
  sayfayiCevir();
  $('dil-degistir').addEventListener('click', function () {
    if (mesgul || !masa.elArasi()) return;
    kaydet();
    BJ.dilDegistir(BJ.dil === 'en' ? 'tr' : 'en');
    location.replace(location.pathname);
  });
  // Uygulama olarak kurulunca çevrimdışı çalışsın: service worker yalnız güvenli bağlamda (https ya da localhost) çalışır.
  if ('serviceWorker' in navigator && window.isSecureContext && document.documentElement.dataset.sw) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register(document.documentElement.dataset.sw).catch(function () { /* önbelleksiz devam */ });
    });
  }
  // Yönetici çip yüklemesi: #yonetici=KOD&cip=MIKTAR (sanal çip; kod yalnız sahipte). Uygulanınca adres temizlenir.
  (function () {
    var h = new URLSearchParams(location.hash.slice(1));
    return; // yayın sürümünde yönetici yüklemesi kapalı
    var m = Math.floor(+h.get('cip') || 1000000);
    if (m > 0 && m <= 100000000) { banka.ode(m); kayitli.yonetici = m; }
    history.replaceState(null, '', location.pathname + location.search);
  })();
  carkCiz();
  masaKur(kayitli.masa || 'zumrut', kayitli);
  // Yenilemeden önce süren el: kaydı sağlamsa kaldığı yerden sürer, bozuksa yatan çip iade edilir.
  var elSurdu = false;
  if (kayitli.el) {
    elSurdu = masa.geriYukle(kayitli.el);
    var iade = kayitli.el.yatan;
    if (!elSurdu && Number.isInteger(iade) && iade > 0 && iade <= KR.maxBahis * 5) banka.ode(iade);
  }
  var masadakiler = masa.elArasi() ? 0 : masa.krupiye.length + masa._tumEller().reduce(function (t, e) { return t + e.kartlar.length; }, 0);
  if (ayakkabi.verilen > masadakiler) document.querySelector('.iskarta').classList.add('dolu');
  if (elSurdu) {
    masadaKart = true;
    bekleyen = {};
    bakiyeYaz(banka.bakiye);
    mesaj(t('elSuruyor'), '');
    akis(200);
  } else {
    if (kayitli.el) kaydet(); // bozuk el kaydı: iade yazıldı, kayıt temizlendi
    yenidenBahis();
    koltuklariCiz();
    bakiyeYaz(serbest());
    mesaj(kayitli.yonetici ? t('yonetici', sayi(kayitli.yonetici)) : bahisMesaji(), kayitli.yonetici ? 'vurgu' : '');
    if (kayitli.yonetici) kaydet();
    panelleriCiz();
    if (!kayitli.masa) { oturmuyor = true; lobiyiAc(); }
  }
  setInterval(function () { if (!mesgul && masa.elArasi()) { krupiyeCiz(true); panelleriCiz(); } }, 30000);
  window.BJ_ARAYUZ = {
    get masa() { return masa; }, banka: banka, mesgulMu: function () { return mesgul; },
    get masaTanim() { return masaTanim; }
  };
})();
