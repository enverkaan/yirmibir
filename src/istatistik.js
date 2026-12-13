// Oyuncu istatistikleri: her el bitince elKaydet ile işlenir, kayıtta 'ist' alanında saklanır.
(function (kok) {
  'use strict';

  function bos(simdi) {
    return {
      surum: 1, baslangic: simdi || 0,
      tur: 0,              // dağıtılan el (tur) sayısı
      el: 0, kazandi: 0, kaybetti: 0, berabere: 0, blackjack: 0, batti: 0,
      ikiye: 0, bolme: 0,
      yatan: 0, net: 0,    // ana + krupiye batar + sigorta dahil
      enBuyukKazanc: 0, enBuyukKayip: 0,
      seri: 0, enUzunSeri: 0,           // art arda kazanılan tur
      batar: { oynanan: 0, kazanan: 0, yatan: 0, geri: 0, enCokKart: 0 },
      sigorta: { alinan: 0, odeyen: 0 },
      enYuksekBakiye: 0,
      masalar: {}           // masa id → tur sayısı
    };
  }

  // Bozuk ya da eski bir kaydı güvenle tamamlar.
  function duzelt(k, simdi) {
    var b = bos(simdi);
    if (!k || typeof k !== 'object' || k.surum !== 1) return b;
    for (var a in b) {
      if (typeof b[a] === 'number') b[a] = typeof k[a] === 'number' && isFinite(k[a]) ? k[a] : b[a];
    }
    ['batar', 'sigorta'].forEach(function (a) {
      if (k[a] && typeof k[a] === 'object') for (var x in b[a]) if (typeof k[a][x] === 'number') b[a][x] = k[a][x];
    });
    if (k.masalar && typeof k.masalar === 'object') for (var m in k.masalar) if (typeof k.masalar[m] === 'number') b.masalar[m] = k.masalar[m];
    return b;
  }

  // ozet: { masa, eller:[{sonuc,bahis,odeme,kartlar,bolundu}], yan, yanOdeme, sigorta, sigortaOdeme, krupiyeKart, krupiyeBatti, bakiye }
  // Oyuncunun kendi elleri; komşular sayılmaz.
  function elKaydet(ist, o) {
    var kaz = 0, kay = 0, yatan = 0, odeme = 0, bolmeKutu = {};
    ist.tur++;
    o.eller.forEach(function (e) {
      ist.el++;
      yatan += e.bahis; odeme += e.odeme;
      if (e.sonuc === 'blackjack') { ist.blackjack++; ist.kazandi++; kaz++; }
      else if (e.sonuc === 'kazandi') { ist.kazandi++; kaz++; }
      else if (e.sonuc === 'berabere') ist.berabere++;
      else { ist.kaybetti++; kay++; if (e.sonuc === 'batti') ist.batti++; }
      if (e.ikiyeKatlandi) ist.ikiye++;
      if (e.bolundu) bolmeKutu[e.koltuk] = true;
    });
    ist.bolme += Object.keys(bolmeKutu).length;
    if (o.yan > 0) {
      ist.batar.oynanan++;
      ist.batar.yatan += o.yan;
      if (o.yanOdeme > 0) {
        ist.batar.kazanan++;
        ist.batar.geri += o.yanOdeme;
        ist.batar.enCokKart = Math.max(ist.batar.enCokKart, o.krupiyeKart);
      }
    }
    if (o.sigorta > 0) { ist.sigorta.alinan++; if (o.sigortaOdeme > 0) ist.sigorta.odeyen++; }
    yatan += (o.yan || 0) + (o.sigorta || 0);
    odeme += (o.yanOdeme || 0) + (o.sigortaOdeme || 0);
    var net = odeme - yatan;
    ist.yatan += yatan;
    ist.net += net;
    if (net > ist.enBuyukKazanc) ist.enBuyukKazanc = net;
    if (-net > ist.enBuyukKayip) ist.enBuyukKayip = -net;
    // seri: ellerden en az biri kazandı ve hiçbiri kaybetmedi
    if (kaz > 0 && kay === 0) { ist.seri++; ist.enUzunSeri = Math.max(ist.enUzunSeri, ist.seri); }
    else if (kay > 0 || net < 0) ist.seri = 0;
    if (o.bakiye > ist.enYuksekBakiye) ist.enYuksekBakiye = o.bakiye;
    if (o.masa) ist.masalar[o.masa] = (ist.masalar[o.masa] || 0) + 1;
    return net;
  }

  // Bitmiş bir Masa'dan özet çıkarır.
  function masadanOzet(m, masaId, bakiye) {
    return { masa: masaId, eller: m.eller, yan: m.yan || 0, yanOdeme: m.yanOdeme || 0, sigorta: m.sigorta || 0,
      sigortaOdeme: m.sigortaOdeme || 0, krupiyeKart: m.krupiye.length, bakiye: bakiye };
  }

  function oran(a, b) { return b ? Math.round(a * 1000 / b) / 10 : 0; }

  var api = { istatistikBos: bos, istatistikOzet: masadanOzet, istatistikDuzelt: duzelt, istatistikKaydet: elKaydet, istatistikOran: oran };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { kok.BJ = kok.BJ || {}; for (var k in api) kok.BJ[k] = api[k]; }
})(typeof window !== 'undefined' ? window : this);
