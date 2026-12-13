// Portreler: krupiye ve oyuncu resimleri. FOTO'da gerçek görsel varsa o, yoksa tohumdan çizilmiş SVG portre.
(function (kok) {
  'use strict';

  // anahtar → görsel yolu (ör. 'krupiye:Melis': 'gorseller/krupiye/Melis.webp'). Görseller eklenince doldurulur.
  var FOTO = {};
  // Krupiyeler: Copilot ızgarası (2026-12-10), araclar/portre_kes.py ile kesildi.
  ['Hakan', 'Lale', 'Serkan', 'Gizem', 'Burak', 'Melis', 'Volkan', 'Irmak', 'Mert', 'Ceren', 'Ozan', 'Esra'].forEach(function (ad) {
    FOTO['krupiye:' + ad] = 'gorseller/krupiye/' + ad + '.webp';
  });
  // Masadaki oyuncular: Copilot 5x4 ızgarası (2026-12-10). Dosya adı ASCII küçük harf.
  ['Selin', 'Murat', 'Defne', 'Kerem', 'Aslı', 'Emre', 'Zeynep', 'Cem', 'Elif', 'Barış',
    'Ece', 'Onur', 'Nil', 'Tolga', 'Derya', 'Sinan', 'İpek', 'Levent', 'Pınar', 'Arda'].forEach(function (ad) {
    var dosya = ad.replace(/[çğıöşüÇĞİÖŞÜ]/g, function (h) { return 'cgiosuCGIOSU'['çğıöşüÇĞİÖŞÜ'.indexOf(h)]; }).toLowerCase();
    FOTO['oyuncu:' + ad] = 'gorseller/oyuncu/' + dosya + '.webp';
  });

  var TEN = ['#f3d2b8', '#e9bf9c', '#d9a77f', '#c48c62', '#a8714b', '#8a5636', '#6b4027'];
  var SAC = ['#1c1410', '#2e1d14', '#4a2e1c', '#6b4425', '#8c5a2f', '#b0793f', '#c9a36a', '#3a3a3e', '#7a1f1f'];
  var GOZ = ['#3b2a1e', '#4d3622', '#2f4a5c', '#3d5a3a', '#5a4a2a'];
  var GIYSI = ['#1f3550', '#4a1d2a', '#2d3d2b', '#3b2f4f', '#5a4632', '#1d1f24', '#6b2d22', '#2f4f53'];

  function tohumla(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  }
  function sec(r, d) { return d[Math.floor(r() * d.length)]; }

  // kadin: true/false; krupiye: kıyafet (beyaz gömlek, siyah yelek, papyon)
  function svg(tohum, kadin, krupiye) {
    var r = tohumla(tohum), id = 'p' + Math.floor(r() * 1e9).toString(36);
    var ten = sec(r, TEN), sac = sec(r, SAC), goz = sec(r, GOZ), giysi = sec(r, GIYSI);
    if (r() < 0.25 && !kadin) sac = sec(r, SAC.slice(0, 4));
    var uzun = kadin ? r() < 0.75 : r() < 0.05;
    var topuz = kadin && !uzun;
    var sakal = !kadin && r() < 0.35;
    var kel = !kadin && r() < 0.12;
    var gozluk = r() < 0.18;
    var h = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true">';
    h += '<defs><radialGradient id="' + id + 'a" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="#3a2a22"/><stop offset="1" stop-color="#120b08"/></radialGradient>' +
      '<linearGradient id="' + id + 'y" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient></defs>';
    h += '<rect width="100" height="100" fill="url(#' + id + 'a)"/>';
    // arka saç
    if (uzun) h += '<path d="M24 46 C22 22 78 22 76 46 L80 86 C66 92 34 92 20 86 Z" fill="' + sac + '"/>';
    // gövde
    if (krupiye) {
      h += '<path d="M12 100 C14 80 30 74 50 74 C70 74 86 80 88 100 Z" fill="#15161a"/>';
      h += '<path d="M40 74 L50 100 L60 74 Z" fill="#f4f1ea"/>';
      h += '<path d="M42 75 L50 84 L58 75 L56 73 L50 79 L44 73 Z" fill="#e6e1d6"/>';
      h += '<path d="M44 80 L50 83 L56 80 L56 86 L50 83 L44 86 Z" fill="#7a1622"/>';
    } else {
      h += '<path d="M12 100 C14 80 30 73 50 73 C70 73 86 80 88 100 Z" fill="' + giysi + '"/>';
      h += '<path d="M41 74 C44 82 56 82 59 74" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="1.5"/>';
    }
    // boyun
    h += '<path d="M42 62 L42 75 C46 79 54 79 58 75 L58 62 Z" fill="' + ten + '"/>';
    h += '<path d="M42 68 C46 72 54 72 58 68 L58 64 L42 64 Z" fill="rgba(0,0,0,.14)"/>';
    // kulaklar ve baş
    h += '<ellipse cx="30.5" cy="47" rx="3.6" ry="5.5" fill="' + ten + '"/><ellipse cx="69.5" cy="47" rx="3.6" ry="5.5" fill="' + ten + '"/>';
    var cene = kadin ? 'C33 62 40 69 50 69 C60 69 67 62 68 50' : 'C32 63 40 70 50 70 C60 70 68 63 68.5 50';
    h += '<path d="M31.5 46 C31 30 39 24 50 24 C61 24 69 30 68.5 46 L68 50 ' + cene.replace(/^C/, 'C') + '" fill="' + ten + '"/>';
    h += '<path d="M31.5 46 C31 30 39 24 50 24 C61 24 69 30 68.5 46 L68 50 C67 62 60 69 50 69 C40 69 33 62 32 50 Z" fill="' + ten + '"/>';
    // sakal
    if (sakal) h += '<path d="M33 52 C34 64 42 71 50 71 C58 71 66 64 67 52 C63 60 58 62 50 62 C42 62 37 60 33 52 Z" fill="' + sac + '" opacity=".85"/>';
    // gözler
    var gy = 46 + (r() - 0.5) * 1.5;
    [41, 59].forEach(function (x) {
      h += '<ellipse cx="' + x + '" cy="' + gy + '" rx="4" ry="2.4" fill="#f7f3ec"/>';
      h += '<circle cx="' + x + '" cy="' + gy + '" r="1.9" fill="' + goz + '"/><circle cx="' + x + '" cy="' + gy + '" r=".9" fill="#0c0806"/>';
      h += '<circle cx="' + (x + .7) + '" cy="' + (gy - .7) + '" r=".5" fill="#fff"/>';
      if (kadin) h += '<path d="M' + (x - 4.4) + ' ' + (gy - .6) + ' Q' + x + ' ' + (gy - 3.6) + ' ' + (x + 4.4) + ' ' + (gy - .8) + '" fill="none" stroke="#1a110c" stroke-width=".9"/>';
    });
    // kaşlar
    var ky = gy - 5.2, kk = kadin ? 0.9 : 1.6;
    h += '<path d="M36 ' + ky + ' Q41 ' + (ky - 2.2) + ' 45.5 ' + (ky - .2) + '" fill="none" stroke="' + sac + '" stroke-width="' + kk + '" stroke-linecap="round"/>';
    h += '<path d="M54.5 ' + (ky - .2) + ' Q59 ' + (ky - 2.2) + ' 64 ' + ky + '" fill="none" stroke="' + sac + '" stroke-width="' + kk + '" stroke-linecap="round"/>';
    // burun ve ağız
    h += '<path d="M50 48 L48 56 C49 57.5 51 57.5 52 56.5" fill="none" stroke="rgba(0,0,0,.22)" stroke-width="1" stroke-linecap="round"/>';
    var dudak = kadin ? '#a8505a' : 'rgba(110,50,40,.55)';
    h += '<path d="M44 61 Q50 64.5 56 61 Q50 62.2 44 61 Z" fill="' + dudak + '"/>';
    h += '<path d="M44 61 Q50 63.4 56 61" fill="none" stroke="rgba(60,20,15,.55)" stroke-width=".8"/>';
    // yanak ışığı
    h += '<ellipse cx="38" cy="54" rx="4" ry="2.4" fill="#d9776a" opacity=".12"/><ellipse cx="62" cy="54" rx="4" ry="2.4" fill="#d9776a" opacity=".12"/>';
    // ön saç
    if (!kel) {
      if (kadin) {
        var y = r() < 0.5;
        h += y ? '<path d="M30 48 C28 24 46 18 58 22 C70 26 73 36 70 48 C66 36 60 30 48 31 C40 32 34 38 30 48 Z" fill="' + sac + '"/>'
               : '<path d="M30 46 C29 25 44 19 52 20 C64 21 72 30 70 46 C64 32 56 29 50 29 C44 31 38 30 30 46 Z" fill="' + sac + '"/>';
        if (topuz) h += '<circle cx="50" cy="19" r="7.5" fill="' + sac + '"/>';
      } else {
        h += r() < 0.5 ? '<path d="M31 44 C29 25 42 19 51 20 C63 20 71 27 69 44 C67 34 62 30 54 30 C46 30 37 31 31 44 Z" fill="' + sac + '"/>'
                       : '<path d="M31 43 C30 27 40 21 50 21 C61 21 70 27 69 43 C66 35 60 28 50 31 C42 28 34 34 31 43 Z" fill="' + sac + '"/>';
      }
    }
    if (gozluk) h += '<g fill="none" stroke="#1d1a18" stroke-width="1.2"><rect x="35" y="' + (gy - 4) + '" width="12" height="8" rx="3"/><rect x="53" y="' + (gy - 4) + '" width="12" height="8" rx="3"/><path d="M47 ' + gy + ' L53 ' + gy + '"/></g>';
    h += '<rect width="100" height="100" fill="url(#' + id + 'y)"/>';
    return h + '</svg>';
  }

  // Bir img öğesi ya da SVG metni döndürür: kutuya yerleştirilecek HTML.
  function html(anahtar, kadin, krupiye) {
    if (FOTO[anahtar]) return '<img src="' + FOTO[anahtar] + '" alt="" decoding="async">';
    return svg(anahtar, kadin, krupiye);
  }

  var api = { portreHtml: html, portreSvg: svg, PORTRE_FOTO: FOTO };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { kok.BJ = kok.BJ || {}; for (var k in api) kok.BJ[k] = api[k]; }
})(typeof window !== 'undefined' ? window : this);
