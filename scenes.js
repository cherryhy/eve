/* ==========================================================================
   scenes.js — 녹트라 장면 그림 (160x120): 산책 엽서 · 이브가 보내는 '사진'
   ========================================================================== */
(function (g) {
  'use strict';
  function r(n) { var s = Math.sin(n * 99.13) * 43758.5; return s - Math.floor(s); }
  function stars(n, h) { var o = ''; for (var i = 0; i < n; i++) o += '<circle cx="' + (r(i) * 160).toFixed(0) + '" cy="' + (r(i + 40) * h).toFixed(0) + '" r="' + (.5 + r(i + 9) * .8).toFixed(1) + '" fill="#fff" opacity="' + (.35 + r(i + 3) * .5).toFixed(2) + '"/>'; return o; }
  function city(base, seed) {
    var o = '', x = 0, i = 0;
    while (x < 160) {
      var w = 10 + r(i + seed) * 16, h = 18 + r(i + seed + 7) * 40;
      o += '<rect x="' + x.toFixed(0) + '" y="' + (base - h).toFixed(0) + '" width="' + w.toFixed(0) + '" height="' + h.toFixed(0) + '" fill="' + (i % 2 ? '#141c30' : '#111827') + '"/>';
      for (var wy = base - h + 5; wy < base - 3; wy += 7) for (var wx = x + 3; wx < x + w - 3; wx += 5) if (r(wx * 3 + wy + seed) > .74) o += '<rect x="' + wx.toFixed(0) + '" y="' + wy.toFixed(0) + '" width="2" height="3" fill="' + (r(wx + wy) > .85 ? '#ffadd0' : '#9fd3ff') + '" opacity=".7"/>';
      x += w + 1; i++;
    }
    return o;
  }
  var sky = '<rect width="160" height="120" fill="#1b2747"/>';
  var moon = function (x, y) { return '<circle cx="' + x + '" cy="' + y + '" r="9" fill="#f4f8fc"/><circle cx="' + (x + 4) + '" cy="' + (y - 3) + '" r="8" fill="#1b2747"/>'; };
  var S = {
    night: function () { return sky + stars(18, 60) + moon(124, 24) + city(120, 3); },
    garden: function () { return sky + stars(12, 40) + moon(30, 22) + city(84, 11) + '<rect y="84" width="160" height="36" fill="#2b3550"/><path d="M0 84h160M0 92h160" stroke="#c9d9ea" stroke-width="1.6"/><g stroke="#c9d9ea" stroke-width="1.4"><path d="M10 84v12M40 84v12M70 84v12M100 84v12M130 84v12"/></g>' +
      '<rect x="14" y="98" width="60" height="16" rx="2" fill="#b98b62"/><rect x="88" y="98" width="58" height="16" rx="2" fill="#b98b62"/><g fill="#5aa86c"><path d="M22 98q-4-12 4-16q4 10-4 16zM36 98q2-14 10-14q-2 10-10 14zM56 98q-6-10 0-16q6 8 0 16zM98 98q-4-12 4-16q4 10-4 16zM118 98q2-14 10-14q-2 10-10 14zM134 98q-6-10 0-16q6 8 0 16z"/></g><g fill="#ff6b6b"><circle cx="44" cy="90" r="3"/><circle cx="124" cy="88" r="3"/></g>'; },
    alley: function () { return '<rect width="160" height="120" fill="#22284a"/>' + stars(6, 30) + '<path d="M0 0h44l14 120H0z" fill="#161b33"/><path d="M160 0h-44l-14 120h58z" fill="#161b33"/><path d="M58 120l10-70h24l10 70z" fill="#2a3152"/>' +
      '<g stroke="#3a4266" stroke-width="1"><path d="M60 110h40M62 96h36M64 84h32M66 74h28"/></g><path d="M44 30h30M86 26h30" stroke="#55607a" stroke-width="1"/>' +
      '<g><circle cx="52" cy="36" r="6" fill="#ffb3a1"/><circle cx="66" cy="34" r="5" fill="#ffd36b"/><circle cx="96" cy="32" r="6" fill="#ff9ec6"/><circle cx="110" cy="30" r="5" fill="#ffd36b"/></g><g fill="#ffd36b" opacity=".18"><circle cx="52" cy="36" r="14"/><circle cx="96" cy="32" r="14"/></g>' +
      '<rect x="14" y="50" width="16" height="12" fill="#ffd36b" opacity=".5"/><rect x="130" y="56" width="16" height="12" fill="#ffadd0" opacity=".45"/>'; },
    harbor: function () { return sky + stars(14, 50) + moon(40, 22) + '<rect y="72" width="160" height="48" fill="#24407a"/><path d="M36 80h8M34 90h12M38 100h6" stroke="#f4f8fc" stroke-width="1.4" opacity=".6"/>' +
      '<g stroke="#0f1730" stroke-width="3" fill="none"><path d="M104 72V30h30M118 30v12M134 30v8"/><path d="M140 72V40h16"/></g><rect x="88" y="62" width="70" height="10" fill="#0f1730"/>' +
      '<path d="M60 82h30l-4 7H64z" fill="#e6f3fc"/><path d="M74 82V68l10 14z" fill="#ffadd0"/><path d="M0 96q20-4 40 0t40 0t40 0t40 0" stroke="#4aa8d8" stroke-width="1.4" fill="none"/>'; },
    rooftop: function () { return sky + stars(20, 70) + moon(118, 26) + city(112, 21) + '<rect y="96" width="160" height="24" fill="#2b3550"/><path d="M0 96h160" stroke="#9fd3ff" stroke-width="1.4"/><path d="M24 96V58" stroke="#55607a" stroke-width="2"/><circle cx="24" cy="56" r="3" fill="#7fc4ff"/><circle cx="24" cy="56" r="9" fill="#7fc4ff" opacity=".2"/>' +
      '<rect x="40" y="86" width="22" height="10" fill="#3a4466"/><path d="M120 96v-8h18v8" fill="#3a4466"/>'; },
    river: function () { return sky + stars(14, 40) + moon(30, 20) + city(70, 31) + '<rect y="70" width="160" height="50" fill="#1f3566"/>' +
      '<path d="M0 70q80-36 160 0" stroke="#c9d9ea" stroke-width="3" fill="none"/><g stroke="#c9d9ea" stroke-width="1.4"><path d="M30 60v10M60 50v20M100 50v20M130 60v10"/></g>' +
      '<g stroke-width="2" stroke-linecap="round" opacity=".7"><path d="M20 82h14M60 90h18M110 84h14M40 100h20M120 102h16" stroke="#ffd36b"/><path d="M80 80h10M14 94h10M136 92h12" stroke="#ff9ec6"/></g>'; },
    park: function () { return '<rect width="160" height="120" fill="#22325a"/>' + stars(10, 40) + '<rect y="88" width="160" height="32" fill="#e6edf3"/>' +
      '<g fill="#eef5fb"><path d="M24 90l16-40 16 40z"/><path d="M110 92l18-48 18 48z"/><path d="M70 92l10-26 10 26z"/></g><g fill="#3a8259" opacity=".55"><path d="M30 80l10-22 10 22z"/><path d="M118 82l10-28 10 28z"/></g>' +
      '<path d="M54 100h40M56 100v8M92 100v8M54 96h40" stroke="#8a6248" stroke-width="2.4"/><path d="M100 104V66" stroke="#55607a" stroke-width="2"/><circle cx="100" cy="64" r="4" fill="#ffe7a8"/><circle cx="100" cy="64" r="12" fill="#ffe7a8" opacity=".18"/>' +
      '<g fill="#fff">' + [10, 34, 58, 84, 120, 146, 20, 70, 132].map(function (x, i) { return '<circle cx="' + x + '" cy="' + (12 + i * 8 % 70) + '" r="1.4"/>'; }).join('') + '</g>'; },
    food: function () { return '<rect width="160" height="120" fill="#c9a77e"/><path d="M0 30h160M0 70h160M0 110h160" stroke="#b8946a" stroke-width="2"/>' +
      '<ellipse cx="80" cy="66" rx="52" ry="40" fill="#f4f8fc"/><ellipse cx="80" cy="64" rx="38" ry="28" fill="#e6edf3"/><g stroke-linecap="round" fill="none"><path d="M54 62q10-14 22 0t22 0t10-4" stroke="#f6e3b4" stroke-width="6"/><path d="M58 70q12-10 22 0t20-2" stroke="#fbeec8" stroke-width="5"/></g>' +
      '<g fill="#6fae5c"><circle cx="66" cy="56" r="2.4"/><circle cx="94" cy="62" r="2.4"/></g><ellipse cx="84" cy="54" rx="6" ry="4" fill="#ffb3a1"/><path d="M134 30v70M140 30v70" stroke="#c9d9ea" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M60 26q-4-8 0-14M80 24q-4-8 0-14M100 26q-4-8 0-14" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/>'; },
    rain: function () { return '<rect width="160" height="120" fill="#2a3450"/>' + city(120, 41) + '<rect width="160" height="120" fill="#9fb4d4" opacity=".12"/>' +
      '<g stroke="#bfe4ff" stroke-width="1.2" opacity=".55">' + Array.apply(null, Array(26)).map(function (_, i) { var x = r(i + 5) * 160, y = r(i + 70) * 110; return '<path d="M' + x.toFixed(0) + ' ' + y.toFixed(0) + 'l-3 9"/>'; }).join('') + '</g>' +
      '<rect x="0" y="0" width="160" height="120" fill="none" stroke="#e9eef4" stroke-width="6"/><path d="M80 0v120M0 60h160" stroke="#e9eef4" stroke-width="3"/>'; },
    snow: function () { return sky + moon(124, 24) + city(120, 51) + '<g fill="#fff">' + Array.apply(null, Array(36)).map(function (_, i) { return '<circle cx="' + (r(i + 11) * 160).toFixed(0) + '" cy="' + (r(i + 90) * 115).toFixed(0) + '" r="' + (.8 + r(i) * 1.4).toFixed(1) + '" opacity=".85"/>'; }).join('') + '</g><rect y="112" width="160" height="8" fill="#e6edf3"/>'; },
    sofa: function () { return '<rect width="160" height="120" fill="#1f2946"/><rect x="18" y="10" width="124" height="62" fill="#22325a"/>' + '<g transform="translate(18 10) scale(.775 .52)">' + city(120, 61) + '</g>' + moon(118, 22) +
      '<path d="M80 10v62M18 41h124" stroke="#e9eef4" stroke-width="2"/><rect y="88" width="160" height="32" fill="#85593d"/>' +
      '<rect x="30" y="66" width="100" height="26" rx="10" fill="#7d8aa6"/><rect x="22" y="78" width="18" height="22" rx="7" fill="#6b7894"/><rect x="120" y="78" width="18" height="22" rx="7" fill="#6b7894"/><rect x="38" y="82" width="84" height="14" rx="6" fill="#8e9bb8"/>' +
      '<path d="M54 80q4-4 10 0q0 6-10 8z" fill="#ffb3d1"/><rect x="146" y="40" width="3" height="56" fill="#2f3340"/><path d="M140 34h14l3 10h-20z" fill="#f4ead8"/>'; }
  };
  var PICK = [
    [/파스타|요리|밥|식사|팬케이크|음식|먹|나폴리탄|스테이크|아침|저녁/, 'food'], [/아기|콩이|새끼|녀석|꼬맹이/, 'sofa'], [/소파|거실|펜트하우스|집|침대|이불/, 'sofa'],
    [/비|우산|빗/, 'rain'], [/눈(?!빛|물)|첫눈|서리|얼음|겨울/, 'snow'], [/텃밭|토마토|베란다|화분/, 'garden'], [/항구|항만|바다|배/, 'harbor'],
    [/옥상|본부|세라픽스|안테나/, 'rooftop'], [/강|다리|산책로/, 'river'], [/공원|나무|벤치/, 'park'], [/골목|구시가지|거리|가게/, 'alley']
  ];
  g.Scenes = {
    svg: function (k, extra) { var f = S[k] || S.night; return '<svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + f() + (extra || '') + '</svg>'; },
    pick: function (text) { text = String(text || ''); for (var i = 0; i < PICK.length; i++) if (PICK[i][0].test(text)) return PICK[i][1]; return 'night'; }
  };
})(window);
