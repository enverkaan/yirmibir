// Sesler WebAudio ile anlık sentezlenir; dış ses dosyası yok.
(function (kok) {
  'use strict';
  var ctx = null, gurultu = null, acik = true;
  try { acik = localStorage.getItem('yirmibir.ses') !== '0'; } catch (e) { /* yok */ }

  function hazirla() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    var AC = kok.AudioContext || kok.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    var n = ctx.sampleRate * 0.4;
    gurultu = ctx.createBuffer(1, n, ctx.sampleRate);
    var d = gurultu.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function hisirti(zaman, sure, frekans, q, ses, tip) {
    var s = ctx.createBufferSource(); s.buffer = gurultu;
    var f = ctx.createBiquadFilter(); f.type = tip || 'bandpass'; f.frequency.value = frekans; f.Q.value = q;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, zaman);
    g.gain.exponentialRampToValueAtTime(ses, zaman + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, zaman + sure);
    s.connect(f); f.connect(g); g.connect(ctx.destination);
    s.start(zaman, Math.random() * 0.2); s.stop(zaman + sure + 0.02);
  }
  function ton(zaman, frekans, sure, ses, tip) {
    var o = ctx.createOscillator(); o.type = tip || 'sine'; o.frequency.value = frekans;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, zaman);
    g.gain.exponentialRampToValueAtTime(ses, zaman + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, zaman + sure);
    o.connect(g); g.connect(ctx.destination);
    o.start(zaman); o.stop(zaman + sure + 0.02);
  }

  var SES = {
    kart: function (t) { // kâğıt kayması + keçeye değme
      hisirti(t, 0.09, 1800 + Math.random() * 600, 0.9, 0.22);
      hisirti(t + 0.07, 0.05, 700, 1.2, 0.12);
    },
    cevir: function (t) { hisirti(t, 0.06, 3200, 1.4, 0.12); hisirti(t + 0.05, 0.04, 1200, 1, 0.1); },
    fis: function (t) { // seramik fiş tıkırtısı
      for (var i = 0; i < 2; i++) {
        var a = t + i * 0.045 + Math.random() * 0.01;
        ton(a, 3100 + Math.random() * 500, 0.05, 0.05, 'triangle');
        ton(a, 5200 + Math.random() * 600, 0.03, 0.025, 'sine');
        hisirti(a, 0.03, 4500, 2, 0.08);
      }
    },
    karistir: function (t) { // şelale karıştırma: art arda kart ucu tıkırtıları, sonda deste masaya vurulur
      for (var i = 0; i < 34; i++) {
        var a = t + i * 0.022 + Math.random() * 0.006;
        hisirti(a, 0.016, 2400 + Math.random() * 1600, 2.2, 0.09 + 0.05 * Math.sin(i / 34 * Math.PI));
      }
      hisirti(t + 0.9, 0.05, 900, 1, 0.2); hisirti(t + 1.02, 0.04, 700, 1, 0.16);
    },
    tik: function (t) { hisirti(t, 0.018, 2600, 2.5, 0.14); ton(t, 1900, 0.025, 0.02, 'triangle'); },
    fisler: function (t) { for (var i = 0; i < 5; i++) SES.fis(t + i * 0.06); },
    kazanc: function (t) { [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { ton(t + i * 0.09, f, 0.5, 0.05, 'sine'); ton(t + i * 0.09, f * 2, 0.25, 0.012, 'sine'); }); },
    blackjack: function (t) { SES.kazanc(t); [1318.5, 1568, 2093].forEach(function (f, i) { ton(t + 0.4 + i * 0.07, f, 0.6, 0.035, 'sine'); }); },
    kayip: function (t) { ton(t, 196, 0.35, 0.04, 'sine'); ton(t + 0.12, 174.6, 0.45, 0.035, 'sine'); }
  };

  // ---- krupiyenin sesi: tarayıcının konuşma motoru (cihazda, ücretsiz), oyunun dilinde.
  // Türkçede kayıtlı sesler asıl; motor yalnız yedek. İngilizcede motorun İngilizce sesleri kullanılır.
  var DIL = (kok.BJ && kok.BJ.dil) || 'tr';
  var konusma = kok.speechSynthesis || null, sesler = [], konusmaAcildi = false;
  var DIL_RE = DIL === 'en' ? /^en([-_]|$)/i : /^tr([-_]|$)/i;
  // Ad listesine bakarak erkek ses tanıma (motorlar cinsiyet bildirmiyor).
  var ERKEK_ADLAR = DIL === 'en'
    ? /\b(daniel|aaron|fred|alex|arthur|gordon|oliver|rishi|tom|reed|eddy|ralph|albert|bruce|junior|lee|evan|nathan|david|guy|mark|ryan|george|james|thomas|male|man)\b/i
    : /cem|tolga|kerem|mehmet|ahmet|emre|male|erkek/i;
  function sesleriYukle() {
    if (!konusma) return;
    sesler = konusma.getVoices().filter(function (v) { return DIL_RE.test(v.lang); });
    // İngilizcede önce ABD/İngiltere sesleri
    if (DIL === 'en') sesler.sort(function (a, b) { return (/en[-_](us|gb)/i.test(b.lang) ? 1 : 0) - (/en[-_](us|gb)/i.test(a.lang) ? 1 : 0); });
  }
  if (konusma) { sesleriYukle(); if (konusma.addEventListener) konusma.addEventListener('voiceschanged', sesleriYukle); }
  // Cinsiyete uygun ses yoksa null: erkek krupiye kadın sesiyle konuşmaz (ve tersi).
  function sesSec(kadin) {
    if (!sesler.length) return null;
    var uygun = sesler.filter(function (v) { return ERKEK_ADLAR.test(v.name) !== !!kadin; });
    if (!uygun.length) return null;
    // varsa yüksek kaliteli (Premium/Enhanced/Neural) sesi seç
    return uygun.filter(function (v) { return /premium|enhanced|neural|natural/i.test(v.name); })[0] || uygun[0];
  }
  function konus(metin, kadin) {
    if (!acik || !konusma || !metin) return;
    if (!sesler.length) sesleriYukle();
    var v = sesSec(kadin);
    if (!v) return;
    var u = new SpeechSynthesisUtterance(metin);
    u.voice = v; u.lang = v.lang;
    u.rate = DIL === 'en' ? 1 : 1.02; u.volume = 0.9; u.pitch = 1;
    konusma.cancel();
    konusma.speak(u);
  }
  // iOS konuşmayı ancak dokunuşla başlatır: ilk dokunuşta sessiz bir cümleyle aç.
  function konusmayiAc() {
    if (konusmaAcildi || !konusma || !acik) return;
    konusmaAcildi = true;
    try { var u = new SpeechSynthesisUtterance(' '); u.volume = 0; konusma.speak(u); } catch (e) { /* yok */ }
  }

  // Kayıtlı krupiye sesleri: her krupiyenin kendi sesi. Türkçe ses/krupiye/AD/ANAHTAR.mp3 (ElevenLabs),
  // İngilizce ses/krupiye_en/AD/ANAHTAR.mp3 (Kokoro). Yoksa ya da çalınamazsa konuşma motoruna düşülür.
  var KAYIT_SURUM = DIL === 'en' ? '?s=2' : '';   // İngilizce kayıtlar Gemini ile yenilendi (eski önbellek çalmasın)
  var KAYIT_YOLU = DIL === 'en' ? 'ses/krupiye_en/' : 'ses/krupiye/', kayitlar = {}, calan = null;
  // Telefonda (iOS) çok sayıda eşzamanlı çözme başarısız olabiliyor: ön yükleme sıralı (en çok 2 aynı anda),
  // başarısız çözme bir kez yeniden denenir; yine olmazsa <audio> ile çalınır, en son çare konuşma motoru.
  var hatalar = [], TANI = /[?&]tani\b/.test(kok.location ? kok.location.search : '');
  function hataYaz(yol, e) {
    hatalar.push(yol.replace(KAYIT_YOLU, '') + ': ' + (e && (e.name || e.message) || e) + ' [' + (ctx ? ctx.state : '-') + ']');
    if (hatalar.length > 30) hatalar.shift();
    if (TANI && kok.document) {
      var d = document.getElementById('ses-tani');
      if (!d) { d = document.createElement('pre'); d.id = 'ses-tani'; d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;max-height:40vh;overflow:auto;margin:0;padding:6px;font:11px monospace;background:#000c;color:#fd8;z-index:99999;white-space:pre-wrap'; document.body.appendChild(d); }
      d.textContent = hatalar.join('\n');
    }
  }
  function coz(b) {
    return new Promise(function (ok, red) {
      try { var p = ctx.decodeAudioData(b, ok, red); if (p && p.then) p.then(ok, red); } catch (e) { red(e); }
    });
  }
  function getir(yol) {
    return fetch(yol).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then(coz);
  }
  function kayitGetir(yol) {
    if (!kayitlar[yol]) {
      kayitlar[yol] = getir(yol)
        .catch(function () { return new Promise(function (ok) { setTimeout(ok, 250); }).then(function () { return getir(yol); }); })
        .catch(function (e) { kayitlar[yol] = null; hataYaz(yol, e); throw e; });
    }
    return kayitlar[yol];
  }
  var bekleyen = [], suren = 0;
  function kuyrukSur() {
    while (suren < 2 && bekleyen.length) {
      var yol = bekleyen.shift(); suren++;
      kayitGetir(yol).catch(function () {}).then(function () { suren--; kuyrukSur(); });
    }
  }
  function elementleCal(yol, metin, kadin) {
    try {
      var a = new Audio(yol); a.volume = 0.95;
      var p = a.play();
      if (p && p.catch) p.catch(function (e) { hataYaz(yol, 'audio ' + (e && e.name)); konus(metin, kadin); });
    } catch (e) { konus(metin, kadin); }
  }
  function soyle(anahtar, metin, kadin, ad) {
    if (!acik) return;
    if (!anahtar || !ad || !hazirla()) { konus(metin, kadin); return; }
    var yol = KAYIT_YOLU + ad + '/' + anahtar + '.mp3' + KAYIT_SURUM;
    kayitGetir(yol).then(function (buf) {
      if (!acik) return;
      if (ctx.state !== 'running') ctx.resume();
      if (calan) { try { calan.stop(); } catch (e) { /* bitti */ } }
      var src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buf; g.gain.value = 0.95;
      src.connect(g); g.connect(ctx.destination);
      src.start(); calan = src;
    }).catch(function () { if (acik) elementleCal(yol, metin, kadin); });
  }
  function onYukle(ad, anahtarlar) {
    if (!hazirla()) return;
    anahtarlar.forEach(function (a) {
      var yol = KAYIT_YOLU + ad + '/' + a + '.mp3' + KAYIT_SURUM;
      if (!kayitlar[yol] && bekleyen.indexOf(yol) < 0) bekleyen.push(yol);
    });
    kuyrukSur();
  }

  kok.BJSes = {
    soyle: soyle, onYukle: onYukle, hatalar: function () { return hatalar.slice(); },
    konus: konus,
    konusmaVar: function () { if (!sesler.length) sesleriYukle(); return sesler.length > 0; },
    cal: function (ad, gecikme) {
      if (!acik) return;
      if (!hazirla()) return;
      try { SES[ad](ctx.currentTime + (gecikme || 0) / 1000); } catch (e) { /* sessiz geç */ }
    },
    acikMi: function () { return acik; },
    degistir: function () {
      acik = !acik;
      try { localStorage.setItem('yirmibir.ses', acik ? '1' : '0'); } catch (e) { /* yok */ }
      if (acik) hazirla();
      else if (konusma) konusma.cancel();
      return acik;
    },
    uyandir: function () { if (acik) { hazirla(); konusmayiAc(); } }
  };
})(window);
