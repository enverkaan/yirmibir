// Dil: Türkçe ve İngilizce. Seçim sırası: adres (?dil=en|tr) → kayıt → telefonun dili.
// Metinler: BJ.t('anahtar', ...değerler). Sayı ve tarih biçimi de dile göre.
(function (kok) {
  'use strict';
  var ANAHTAR = 'yirmibir.dil';

  var SOZ = {
    tr: {
      // sayfa
      baslik: 'Yirmi Bir · Salon XXI', uygulama: 'Yirmi Bir',
      masalar: 'Masalar', masaSecin: 'Masa seçin', kalk: 'Masadan kalk', ses: 'Ses', kapat: 'Kapat',
      desteTitle: 'Destede kalan kart', desteAria: function (n) { return 'Destede ' + n + ' kart'; }, kartKisa: 'kart',
      bustAria: 'Krupiye batar ödemeleri', bustBaslik: 'Krupiye batar',
      bust34: '3–4 kart', bust5: '5 kart', bust6: '6 kart', bust7: '7+ kart',
      oran2: "1'e 2", oran7: "1'e 7", oran51: "1'e 51", oran651: "1'e 651",
      kural1: "BLACKJACK 3'E 2 ÖDER",
      kural2: "KRUPİYE 16'DA ÇEKER, 17'DE DURUR · SOFT 17'DE ÇEKER",
      kural3: "SİGORTA 2'YE 1 ÖDER · İKİYE KATLAMA İLK İKİ KARTTA · TEK BÖLME",
      bakiye: 'Bakiye', bahis: 'Bahis', fislerNereye: 'Fişler nereye', anaBahis: 'Ana bahis',
      temizle: 'Temizle', dagit: 'Dağıt', masaDegistir: 'Masa değiştir',
      sigortaSoru: function (u) { return 'Krupiyede As var. Sigorta: <b id="sigorta-ucret">' + u + "</b> çip, 2'ye 1 öder."; },
      hayir: 'Hayır', sigortaAl: 'Sigorta al', ikiyeKatla: 'İkiye katla', bol: 'Böl', dur: 'Dur', kart: 'Kart',
      not: function (n) { return 'Sanal çip · gerçek para ve satın alma yok · ' + n + ' deste'; }, desteSay: function (n) { return n + ' deste'; },
      bakiyeniz: 'Bakiyeniz', hediyeCarki: 'Hediye çarkı', carkAlt: 'Saatte bir · 500 – 10.000 çip', cevir: 'Çevir',
      istatistikler: 'İstatistikler', digerDil: 'English', digerDilAria: 'Switch to English',
      // tuşlar: oyun hamleleri ve sigorta
      tus: { kart: 'k', dur: 'd', ikiye: '2', bol: 'b', evet: 'e', hayir: 'h' },
      // masa
      bahisYeri: 'BAHİS', batarYeri: 'BATAR', siz: 'Siz', kutuAc: '+ Kutu aç', kapaliKart: 'kapalı kart',
      fisBitti: 'Fişleriniz bitti', masadaEnAz: function (n) { return 'Bu masada en az ' + n + ' gerekir'; },
      bahisYapin: 'Bahislerinizi yapın', kutunuzaEnAz: function (n) { return 'Kendi kutunuza en az ' + n; },
      herKutudaEnAz: function (n) { return 'Her kutuda en az ' + n; },
      batarGecemez: 'Krupiye batar bahsi ana bahsi geçemez', bakiyeYetersiz: 'Bakiye yetersiz',
      yeniFislerSonra: function (s) { return 'Yeni fişler ' + s + ' sonra'; }, yeniFislerAl: function (n) { return 'Yeni fişler al +' + n; },
      yeniFisler: 'Yeni fişler',
      nobet: function (ad) { return 'Nöbet değişti · krupiye ' + ad; },
      sonuc: { blackjack: 'Blackjack', kazandi: 'Kazandı', berabere: 'Berabere', kaybetti: 'Kaybetti', batti: 'Battı' },
      hukum: { bj: 'Blackjack', kazandi: 'Kazandınız', berabere: 'Berabere', batti: 'Kasa kazandı', kaybetti: 'Kasa kazandı',
        karisik: 'Bir el kazandı, bir el kaybetti', sigorta: 'Sigorta ödedi' },
      elinizKaybetti: 'Eliniz kaybetti',
      batarKazandi: function (n) { return ' · krupiye ' + n + ' kartla battı, batar bahsi kazandı'; },
      batarKaybetti: ' · krupiye batar kaybetti',
      balon: { kart: 'Kart', dur: 'Dur', ikiye: 'İkiye' },
      sigortaIster: 'Sigorta ister misiniz?', yeniDeste: 'Yeni deste',
      onceAna: 'Önce bu kutuya ana bahis', fisSecinEk: 'Fiş seçin · ek kutu', cip: function (n) { return n + ' çip'; },
      buradasiniz: 'Buradasınız', otur: 'Otur', bakiyeOluncaAcilir: function (n) { return 'Bakiye ' + n + ' olunca açılır'; },
      limit: function (a, b) { return 'Min ' + a + ' · Maks ' + b; },
      oturdunuz: function (ad) { return ad + ' masasına oturdunuz'; }, kalktiniz: 'Masadan kalktınız',
      sonra: function (s) { return s + ' sonra'; }, sonrakiCevirme: function (s) { return 'Sonraki çevirme ' + s + ' sonra'; },
      carkBilgi: '12 dilim, her biri eşit şansta. Saatte bir.', elSuruyor: 'El kaldığı yerden sürüyor',
      yonetici: function (n) { return 'Yönetici  +' + n; },
      dk: 'dk', sa: 'sa',
      kesmeYeri: function (n) { return n > 0 ? 'Kesme kartına ' + n + ' kart var' : 'Kesme kartı çıktı: bu el son el'; },
      sonEl: 'SON EL', kesiyor: function (ad) { return 'Desteyi ' + ad + ' kesiyor'; }, sizKesiyorsunuz: 'Desteyi siz kesiyorsunuz',
      kesmeYerlesti: 'Krupiye kesme kartını yerleştirdi',
      // istatistik
      istBos: 'Henüz el oynanmadı. İlk elden sonra burada sayılar birikecek.',
      istNet: 'Net', istEl: 'Oynanan el', istKazanma: 'Kazanma', istBJ: 'Blackjack',
      istEller: 'Eller', istKKB: 'Kazanılan · kaybedilen · berabere', istBatti: "21'i geçip batılan",
      istIkiyeBol: 'İkiye katlama · bölme', istSeri: 'Art arda kazanılan en uzun seri', istSuAn: function (n) { return 'şu an ' + n; },
      istCipler: 'Çipler', istEnKazanc: 'Bir turda en büyük kazanç', istEnKayip: 'Bir turda en büyük kayıp',
      istYatan: 'Masaya yatırılan toplam', istEnBakiye: 'En yüksek bakiye',
      istBatar: 'Krupiye batar', istOynKaz: 'Oynanan · kazanan', istEnCokKart: 'Krupiyenin battığı en çok kart',
      istSigorta: 'Sigorta', istAlinOde: 'Alınan · ödeyen',
      istTur: function (n) { return n + ' tur'; }, istEnCokMasa: function (ad) { return 'en çok ' + ad + ' masası'; },
      istTarihten: function (t) { return t + ' tarihinden beri'; },
      istSifirla: 'İstatistikleri sıfırla', istEmin: 'Emin misiniz? Tekrar dokunun',
      yuzde: function (x) { return '%' + x; },
      // krupiyenin sözleri (Türkçede kayıtlı sesler var; bu metinler yedektir)
      soz: {
        hosgeldin: 'Hoş geldiniz. Bahislerinizi yapın.', bj: 'Blackjack! Tebrikler.', sigorta: 'Sigorta ister misiniz?',
        kazandi: 'Tebrikler, kazandınız.', kbatti: 'Krupiye battı. Tebrikler!', berabere: 'Berabere.',
        sigortaodedi: 'Sigorta ödedi.', kbj: 'Krupiye blackjack.', bolsans: 'Sıradaki ele bol şans.', kasa: 'Kasa kazandı.',
        karistir: 'Kartları karıştırdım, yeni desteyle devam ediyoruz.',
        kesme: 'Kesme kartı geldi, bu el son el.',
        ybyari: 'Eliniz kaybetti ama krupiye batar bahsiniz kazandı.',
        yb: 'Battım, bahsiniz kazandı. Tebrikler!', ybN: function (n) { return n + ' kartla battım, bahsiniz kazandı. Tebrikler!'; },
        merhaba: function (ad) { return 'Merhaba, ben ' + ad + '. İyi oyunlar.'; }
      },
      masa: { zumrut: 'Zümrüt', safir: 'Safir', yakut: 'Yakut', oniks: 'Oniks' }
    },

    en: {
      baslik: 'Twenty-One · Salon XXI', uygulama: 'Twenty-One',
      masalar: 'Tables', masaSecin: 'Choose a table', kalk: 'Leave table', ses: 'Sound', kapat: 'Close',
      desteTitle: 'Cards left in the shoe', desteAria: function (n) { return n + ' cards left in the shoe'; }, kartKisa: 'cards',
      bustAria: 'Dealer bust payouts', bustBaslik: 'Dealer bust',
      bust34: '3–4 cards', bust5: '5 cards', bust6: '6 cards', bust7: '7+ cards',
      oran2: '1 to 1', oran7: '6 to 1', oran51: '50 to 1', oran651: '650 to 1',
      kural1: 'BLACKJACK PAYS 3 TO 2',
      kural2: 'DEALER DRAWS TO 16, STANDS ON 17 · HITS SOFT 17',
      kural3: 'INSURANCE PAYS 2 TO 1 · DOUBLE ON FIRST TWO CARDS · ONE SPLIT',
      bakiye: 'Balance', bahis: 'Bet', fislerNereye: 'Place chips on', anaBahis: 'Main bet',
      temizle: 'Clear', dagit: 'Deal', masaDegistir: 'Change table',
      sigortaSoru: function (u) { return 'Dealer shows an Ace. Insurance: <b id="sigorta-ucret">' + u + '</b> chips, pays 2 to 1.'; },
      hayir: 'No', sigortaAl: 'Take insurance', ikiyeKatla: 'Double', bol: 'Split', dur: 'Stand', kart: 'Hit',
      not: function (n) { return 'Play chips only · no real money, no purchases · ' + n + ' decks'; }, desteSay: function (n) { return n + ' decks'; },
      bakiyeniz: 'Your balance', hediyeCarki: 'Gift wheel', carkAlt: 'Once an hour · 500 – 10,000 chips', cevir: 'Spin',
      istatistikler: 'Statistics', digerDil: 'Türkçe', digerDilAria: 'Türkçeye geç',
      tus: { kart: 'h', dur: 's', ikiye: 'd', bol: 'p', evet: 'y', hayir: 'n' },
      bahisYeri: 'BET', batarYeri: 'BUST', siz: 'You', kutuAc: '+ Open box', kapaliKart: 'face-down card',
      fisBitti: 'You are out of chips', masadaEnAz: function (n) { return 'This table needs at least ' + n; },
      bahisYapin: 'Place your bets', kutunuzaEnAz: function (n) { return 'At least ' + n + ' on your box'; },
      herKutudaEnAz: function (n) { return 'At least ' + n + ' on each box'; },
      batarGecemez: 'Dealer bust bet cannot exceed the main bet', bakiyeYetersiz: 'Not enough balance',
      yeniFislerSonra: function (s) { return 'New chips in ' + s; }, yeniFislerAl: function (n) { return 'Get new chips +' + n; },
      yeniFisler: 'New chips',
      nobet: function (ad) { return 'Shift change · dealer ' + ad; },
      sonuc: { blackjack: 'Blackjack', kazandi: 'Win', berabere: 'Push', kaybetti: 'Lose', batti: 'Bust' },
      hukum: { bj: 'Blackjack', kazandi: 'You win', berabere: 'Push', batti: 'House wins', kaybetti: 'House wins',
        karisik: 'One hand won, one lost', sigorta: 'Insurance paid' },
      elinizKaybetti: 'Your hand lost',
      batarKazandi: function (n) { return ' · dealer bust with ' + n + ' cards, bust bet wins'; },
      batarKaybetti: ' · dealer bust bet lost',
      balon: { kart: 'Hit', dur: 'Stand', ikiye: 'Double' },
      sigortaIster: 'Insurance?', yeniDeste: 'New shoe',
      onceAna: 'Main bet on this box first', fisSecinEk: 'Pick chips · extra box', cip: function (n) { return n + ' chips'; },
      buradasiniz: 'You are here', otur: 'Sit', bakiyeOluncaAcilir: function (n) { return 'Opens at ' + n + ' balance'; },
      limit: function (a, b) { return 'Min ' + a + ' · Max ' + b; },
      oturdunuz: function (ad) { return 'Seated at ' + ad; }, kalktiniz: 'You left the table',
      sonra: function (s) { return 'in ' + s; }, sonrakiCevirme: function (s) { return 'Next spin in ' + s; },
      carkBilgi: '12 slices, each equally likely. Once an hour.', elSuruyor: 'Resuming your hand',
      yonetici: function (n) { return 'Admin  +' + n; },
      dk: 'min', sa: 'h',
      kesmeYeri: function (n) { return n > 0 ? n + ' cards to the cut card' : 'Cut card is out: last hand'; },
      sonEl: 'LAST HAND', kesiyor: function (ad) { return ad + ' cuts the deck'; }, sizKesiyorsunuz: 'You cut the deck',
      kesmeYerlesti: 'Dealer places the cut card',
      istBos: 'No hands played yet. Numbers will appear here after your first hand.',
      istNet: 'Net', istEl: 'Hands', istKazanma: 'Win rate', istBJ: 'Blackjacks',
      istEller: 'Hands', istKKB: 'Won · lost · push', istBatti: 'Busted over 21',
      istIkiyeBol: 'Doubles · splits', istSeri: 'Longest winning streak', istSuAn: function (n) { return 'now ' + n; },
      istCipler: 'Chips', istEnKazanc: 'Biggest win in a round', istEnKayip: 'Biggest loss in a round',
      istYatan: 'Total wagered', istEnBakiye: 'Highest balance',
      istBatar: 'Dealer bust', istOynKaz: 'Played · won', istEnCokKart: 'Most cards in a dealer bust',
      istSigorta: 'Insurance', istAlinOde: 'Taken · paid',
      istTur: function (n) { return n + ' rounds'; }, istEnCokMasa: function (ad) { return 'mostly at ' + ad; },
      istTarihten: function (t) { return 'since ' + t; },
      istSifirla: 'Reset statistics', istEmin: 'Are you sure? Tap again',
      yuzde: function (x) { return x + '%'; },
      soz: {
        hosgeldin: "Good evening, and welcome to the table. Place your bets whenever you're ready.", bj: 'Blackjack! Oh, beautiful. Congratulations!', sigorta: 'I have an ace showing. Would you like insurance?',
        kazandi: "And that's a winner! Well played.", kbatti: "Oh, I've busted! The hand is yours. Congratulations!", berabere: "That's a push. Your bet stays right where it is.",
        sigortaodedi: 'Insurance pays. Good call!', kbj: "Oh no, the dealer has blackjack. Sorry, that's a tough one.", bolsans: "Ah, too many. Don't worry, better luck on the next hand.", kasa: 'The house takes this one. The next hand could be yours.',
        karistir: "That's the end of the shoe. Let me shuffle up a fresh one for you.",
        kesme: "There's the cut card. This will be the last hand before the shuffle.",
        ybyari: "Your hand didn't make it, but I busted, so your bust bet wins. Not bad at all!",
        yb: "I've busted! Your dealer bust bet wins. Congratulations!", ybN: function (n) { return n + " cards, and I've busted! Your dealer bust bet wins. Congratulations!"; },
        merhaba: function (ad) { return "Hi, I'm " + ad + ", and I'll be your dealer tonight. Good luck!"; }
      },
      masa: { zumrut: 'Emerald', safir: 'Sapphire', yakut: 'Ruby', oniks: 'Onyx' }
    }
  };

  function sec() {
    if (typeof location === 'undefined') return 'tr';
    var q = new URLSearchParams(location.search).get('dil');
    if (q === 'tr' || q === 'en') { try { localStorage.setItem(ANAHTAR, q); } catch (e) { /* yok */ } return q; }
    try { var k = localStorage.getItem(ANAHTAR); if (k === 'tr' || k === 'en') return k; } catch (e) { /* yok */ }
    var n = (typeof navigator !== 'undefined' && (navigator.language || '')) || '';
    return /^tr/i.test(n) ? 'tr' : 'en';
  }
  var dil = sec();

  function t(anahtar) {
    var d = SOZ[dil][anahtar];
    if (d === undefined) d = SOZ.tr[anahtar];
    if (typeof d === 'function') return d.apply(null, Array.prototype.slice.call(arguments, 1));
    return d;
  }
  function yerel() { return dil === 'en' ? 'en-US' : 'tr-TR'; }
  function dilDegistir(yeni) { try { localStorage.setItem(ANAHTAR, yeni); } catch (e) { /* yok */ } }

  var api = { dil: dil, t: t, yerel: yerel, dilDegistir: dilDegistir, SOZLUK: SOZ };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { kok.BJ = kok.BJ || {}; for (var a in api) kok.BJ[a] = api[a]; }
})(typeof window !== 'undefined' ? window : this);
