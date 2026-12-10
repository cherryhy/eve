/* ==========================================================================
   stickers.js — 이모티콘 8개 (직접 그린 SVG · 메시지엔 이름만 저장)
   이브: 등에 얼음 결정을 진 하얀 백호 / 아이리스(하영): 분홍 리본을 묶은 사막여우
   ai.py 의 STICKERS 와 id 를 맞춰 둘 것
   ========================================================================== */
(function (g) {
  'use strict';
  var L = '#3a3340';   // 테두리
  function label(t, x, y) {
    return t ? '<text x="' + (x || 60) + '" y="' + (y || 18) + '" text-anchor="middle" font-family="Jua, IBM Plex Sans KR, sans-serif" font-size="17" font-weight="700" fill="' + L + '" stroke="#fff" stroke-width="5" paint-order="stroke" stroke-linejoin="round">' + t + '</text>' : '';
  }

  // ---------------------------------------------------------------- 백호 (이브)
  function tiger(o) {
    var s = '';
    // 꼬리
    s += o.hugTail ? '' : '<path d="M30 100q-22 0-20-18q1-8 8-8" fill="none" stroke="' + L + '" stroke-width="11" stroke-linecap="round"/><path d="M30 100q-22 0-20-18q1-8 8-8" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M14 88l6-2M17 95l5-4" stroke="#8d9bb0" stroke-width="2.4" stroke-linecap="round"/>';
    // 몸
    s += '<ellipse cx="62" cy="94" rx="32" ry="22" fill="#fff" stroke="' + L + '" stroke-width="3"/>';
    // 등의 얼음 결정
    s += '<g stroke="' + L + '" stroke-width="2.4" stroke-linejoin="round"><path d="M86 84l6-32 11 28z" fill="#bfe4ff"/><path d="M97 88l13-20 1 22z" fill="#d9f0ff"/><path d="M79 84l3-18 9 15z" fill="#9fd3ff"/></g><path d="M91 58l1 11M104 74l-2 6" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>';
    s += '<path d="M48 84l4 4M72 86l-4 4M60 80v6" stroke="#8d9bb0" stroke-width="3" stroke-linecap="round"/>';
    // 발
    s += '<ellipse cx="48" cy="112" rx="9" ry="5.5" fill="#fff" stroke="' + L + '" stroke-width="2.6"/><ellipse cx="74" cy="112" rx="9" ry="5.5" fill="#fff" stroke="' + L + '" stroke-width="2.6"/>';
    // 귀 · 머리
    s += '<circle cx="36" cy="34" r="9" fill="#fff" stroke="' + L + '" stroke-width="3"/><circle cx="36" cy="34" r="4" fill="' + (o.blush ? '#ff9ec6' : '#ffd3e4') + '"/>';
    s += '<circle cx="80" cy="34" r="9" fill="#fff" stroke="' + L + '" stroke-width="3"/><circle cx="80" cy="34" r="4" fill="' + (o.blush ? '#ff9ec6' : '#ffd3e4') + '"/>';
    s += '<ellipse cx="58" cy="56" rx="30" ry="26" fill="#fff" stroke="' + L + '" stroke-width="3"/>';
    s += '<path d="M58 32v7M50 33l2 6M66 33l-2 6M30 54h7M86 54h-7M31 62l6-1M85 62l-6-1" stroke="#8d9bb0" stroke-width="2.8" stroke-linecap="round"/>';
    s += o.face;
    s += '<path d="M55 63h6l-3 3z" fill="#ff8fbd"/>';
    s += o.extra || '';
    return s;
  }
  var TE = { // 눈
    flat: '<path d="M44 56h9M63 56h9" stroke="' + L + '" stroke-width="3.2" stroke-linecap="round"/>',
    side: '<ellipse cx="51" cy="55" rx="3.4" ry="4" fill="#3d7fd0"/><ellipse cx="71" cy="55" rx="3.4" ry="4" fill="#3d7fd0"/><circle cx="52" cy="53.5" r="1.2" fill="#fff"/><circle cx="72" cy="53.5" r="1.2" fill="#fff"/>',
    open: '<ellipse cx="48" cy="55" rx="4" ry="4.8" fill="#3d7fd0"/><ellipse cx="68" cy="55" rx="4" ry="4.8" fill="#3d7fd0"/><circle cx="49.5" cy="53" r="1.4" fill="#fff"/><circle cx="69.5" cy="53" r="1.4" fill="#fff"/>',
    calm: '<path d="M43 56q5 4 10 0M63 56q5 4 10 0" stroke="' + L + '" stroke-width="3" fill="none" stroke-linecap="round"/>'
  };
  var cheeks = function (op) { return '<ellipse cx="40" cy="64" rx="6" ry="3.6" fill="#ff9ec6" opacity="' + op + '"/><ellipse cx="76" cy="64" rx="6" ry="3.6" fill="#ff9ec6" opacity="' + op + '"/>'; };

  // ---------------------------------------------------------------- 사막여우 (아이리스)
  function fox(o) {
    var c = '#f3d6b3', s = '';
    s += '<path d="M84 104q26 4 26-20q0-10-8-14q4 12-4 20q-6 6-16 6z" fill="' + c + '" stroke="' + L + '" stroke-width="3" stroke-linejoin="round"/><path d="M102 70q8 4 8 14q-6-2-10-8z" fill="#8a5a3c"/>';
    s += '<ellipse cx="60" cy="96" rx="27" ry="20" fill="' + c + '" stroke="' + L + '" stroke-width="3"/><ellipse cx="60" cy="100" rx="15" ry="12" fill="#fff6ea"/>';
    s += '<ellipse cx="48" cy="114" rx="8" ry="5" fill="' + c + '" stroke="' + L + '" stroke-width="2.6"/><ellipse cx="72" cy="114" rx="8" ry="5" fill="' + c + '" stroke="' + L + '" stroke-width="2.6"/>';
    // 큰 귀
    s += '<path d="M34 50L20 8L52 36Z" fill="' + c + '" stroke="' + L + '" stroke-width="3" stroke-linejoin="round"/><path d="M36 42L27 18L46 36Z" fill="#ffd3e4"/>';
    s += '<path d="M86 50L100 8L68 36Z" fill="' + c + '" stroke="' + L + '" stroke-width="3" stroke-linejoin="round"/><path d="M84 42L93 18L74 36Z" fill="#ffd3e4"/>';
    s += '<ellipse cx="60" cy="58" rx="28" ry="23" fill="' + c + '" stroke="' + L + '" stroke-width="3"/>';
    s += '<path d="M60 66q-12 0-18-6q4 12 18 12q14 0 18-12q-6 6-18 6z" fill="#fff6ea"/>';
    // 리본
    s += '<g stroke="' + L + '" stroke-width="2.4" stroke-linejoin="round"><path d="M76 34l-12-10v20z" fill="#ff9ec6"/><path d="M76 34l12-10v20z" fill="#ff9ec6"/></g><circle cx="76" cy="34" r="4" fill="#ff7fae" stroke="' + L + '" stroke-width="2.2"/>';
    s += o.face;
    s += '<ellipse cx="60" cy="65" rx="3.4" ry="2.6" fill="' + L + '"/>';
    s += o.extra || '';
    return s;
  }
  var heart = function (x, y, r, col) { r = r || 1; return '<path transform="translate(' + x + ' ' + y + ') scale(' + r + ')" d="M0 6C-10-1-8-10 0-5C8-10 10-1 0 6Z" fill="' + (col || '#ff6b9a') + '" stroke="' + L + '" stroke-width="1.6"/>'; };

  var S = {
    tiger_ok: { n: '확인.', who: '이브', d: '백호가 무표정하게 끄덕임 (확인했다는 뜻)',
      svg: tiger({ face: TE.flat + '<path d="M54 70h8" stroke="' + L + '" stroke-width="2.6" stroke-linecap="round"/>', extra: label('확인.', 60, 18) + '<path d="M96 30l4 4M100 26l-2 8" stroke="#8d9bb0" stroke-width="2" stroke-linecap="round" opacity=".6"/>' }) },
    tiger_blush: { n: '귀 빨개짐', who: '이브', d: '백호가 귀 끝이 빨개져서 시선을 피하며 하트를 슬쩍 내밂 (부끄럽지만 좋다는 뜻)', blush: 1,
      svg: tiger({ blush: 1, face: TE.side + cheeks(.85) + '<path d="M54 71q4 2 8 0" stroke="' + L + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
        extra: heart(22, 92, 1.5) + '<path d="M90 44q4 4 2 9" stroke="#9fd3ff" stroke-width="2.4" fill="none" stroke-linecap="round"/><g fill="#ff6b9a" opacity=".85"><path d="M28 22l3 5M33 18l1 6M38 19l-1 5"/></g><path d="M26 24l4 5M31 19l2 6M37 20l-1 5" stroke="#ff6b9a" stroke-width="2.2" stroke-linecap="round"/>' }) },
    tiger_meal: { n: '식사는.', who: '이브', d: '백호가 밥그릇을 내밀며 "식사는." (밥 먹었냐, 먹으라는 뜻)',
      svg: tiger({ face: TE.open + '<path d="M54 70h8" stroke="' + L + '" stroke-width="2.6" stroke-linecap="round"/>',
        extra: '<path d="M32 92h44q-2 18-22 18t-22-18z" fill="#bfe4ff" stroke="' + L + '" stroke-width="2.8" stroke-linejoin="round"/><path d="M34 92q20-12 40 0z" fill="#fff6ea" stroke="' + L + '" stroke-width="2.4"/><path d="M44 84q-3-6 0-10M54 82q-3-6 0-10M64 84q-3-6 0-10" stroke="#c9d9ea" stroke-width="2.4" fill="none" stroke-linecap="round"/>' + label('식사는.', 60, 18) }) },
    tiger_hug: { n: '꼬옥', who: '이브', d: '백호가 눈을 감고 꼬리로 작은 하트를 꼬옥 감싸 안음 (안아 주고 싶다는 뜻)',
      svg: tiger({ hugTail: 1, face: TE.calm + cheeks(.6) + '<path d="M54 70q4 3 8 0" stroke="' + L + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
        extra: heart(60, 98, 1.7) + '<path d="M92 96q16 4 14 16q-4 8-30 6q-30 0-48-2q-10-2-8-8" fill="none" stroke="' + L + '" stroke-width="11" stroke-linecap="round"/><path d="M92 96q16 4 14 16q-4 8-30 6q-30 0-48-2q-10-2-8-8" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M98 104l4-3M84 117l1-5M60 118v-5" stroke="#8d9bb0" stroke-width="2.4" stroke-linecap="round"/>' + label('꼬옥', 60, 18) }) },

    fox_hehe: { n: '헤헤', who: '아이리스', d: '리본 단 사막여우가 눈웃음치며 헤헤 웃음 (기분 좋음, 장난스러움)',
      svg: fox({ face: '<path d="M44 56q5-6 10 0M66 56q5-6 10 0" stroke="' + L + '" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="M54 70q6 6 12 0" fill="#ff8fa8" stroke="' + L + '" stroke-width="2.4" stroke-linejoin="round"/><ellipse cx="40" cy="64" rx="5" ry="3" fill="#ff9ec6" opacity=".7"/><ellipse cx="80" cy="64" rx="5" ry="3" fill="#ff9ec6" opacity=".7"/>',
        extra: label('헤헤', 60, 18) + '<path d="M16 58l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ffe27a" stroke="#3a3340" stroke-width="1.2"/>' }) },
    fox_love: { n: '사랑해', who: '아이리스', d: '리본 단 사막여우가 하트를 팡팡 날림 (사랑해)',
      svg: fox({ face: heart(49, 54, 1.05) + heart(71, 54, 1.05) + '<path d="M55 70q5 4 10 0" stroke="' + L + '" stroke-width="2.4" fill="none" stroke-linecap="round"/><ellipse cx="40" cy="64" rx="5" ry="3" fill="#ff9ec6" opacity=".8"/><ellipse cx="80" cy="64" rx="5" ry="3" fill="#ff9ec6" opacity=".8"/>',
        extra: heart(16, 52, 1.2) + heart(104, 58, 1) + heart(14, 84, .8) + label('사랑해', 60, 18) }) },
    fox_pout: { n: '흥!', who: '아이리스', d: '리본 단 사막여우가 볼을 빵빵하게 부풀리고 삐짐 (흥!)',
      svg: fox({ face: '<path d="M42 50l10 4M78 50l-10 4" stroke="' + L + '" stroke-width="3" stroke-linecap="round"/><circle cx="48" cy="58" r="3.4" fill="' + L + '"/><circle cx="72" cy="58" r="3.4" fill="' + L + '"/><circle cx="37" cy="66" r="8" fill="#ffc2d6" stroke="' + L + '" stroke-width="2"/><circle cx="83" cy="66" r="8" fill="#ffc2d6" stroke="' + L + '" stroke-width="2"/><path d="M56 72h8" stroke="' + L + '" stroke-width="2.6" stroke-linecap="round"/>',
        extra: '<path d="M98 44l4-4 4 4-4 4zM102 40v-4M106 44h4M102 48v4M98 44h-4" stroke="#ff6b6b" stroke-width="2.6" stroke-linecap="round"/>' + label('흥!', 60, 18) }) },
    fox_teary: { n: '훌쩍', who: '아이리스', d: '리본 단 사막여우가 눈물을 글썽이며 훌쩍임 (서운함, 슬픔)',
      svg: fox({ face: '<ellipse cx="48" cy="57" rx="5.4" ry="6.4" fill="' + L + '"/><ellipse cx="72" cy="57" rx="5.4" ry="6.4" fill="' + L + '"/><circle cx="50" cy="54" r="2.2" fill="#fff"/><circle cx="74" cy="54" r="2.2" fill="#fff"/><circle cx="46" cy="60" r="1.2" fill="#fff"/><circle cx="70" cy="60" r="1.2" fill="#fff"/><path d="M54 73q3-3 6 0q3 3 6 0" stroke="' + L + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
        extra: '<path d="M42 64q-3 8 0 10q3-2 0-10z" fill="#9fd3ff" stroke="' + L + '" stroke-width="1.4"/><path d="M78 64q-3 8 0 10q3-2 0-10z" fill="#9fd3ff" stroke="' + L + '" stroke-width="1.4"/>' + label('훌쩍', 60, 18) }) }
  };
  g.Stickers = {
    ids: ['fox_hehe', 'fox_love', 'fox_pout', 'fox_teary', 'tiger_ok', 'tiger_blush', 'tiger_meal', 'tiger_hug'],
    get: function (id) { return S[id]; },
    svg: function (id) { var x = S[id]; return x ? '<svg viewBox="0 0 120 122" role="img" aria-label="' + x.n + '">' + x.svg + '</svg>' : ''; }
  };
})(window);
