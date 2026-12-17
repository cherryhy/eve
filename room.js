/* ==========================================================================
   room.js — 펜트하우스 꾸미기 (세라픽스 32층)
   - 저장: data/room.json (다른 data/ 파일처럼 암호화) — 꾸미고 3초 지나면 자동 저장
   - summary 글자를 같이 저장해서 이브(ai.py)가 지금 방 모습을 알 수 있음
   ========================================================================== */
(function () {
  'use strict';
  var FILE = 'data/room.json';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function uid() { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

  // ---------------------------------------------------------------- 벽 · 바닥
  var WALLS = { navy: ['밤하늘 남색', '#1f2946', '#18203a'], ice: ['얼음빛', '#d3e6f4', '#bdd6ea'], pink: ['연분홍', '#f2d6e1', '#e6c1cf'], cream: ['크림', '#efe7da', '#e0d5c4'], charcoal: ['차콜', '#2c3039', '#23262e'] };
  var FLOORS = { oak: ['원목', '#9a6e4f', '#85593d'], marble: ['대리석', '#e3e7ec', '#cfd5dc'], walnut: ['짙은 원목', '#4d3629', '#3e2b20'], carpet: ['분홍 카펫', '#e6bccb', '#d7a8b9'] };

  // ---------------------------------------------------------------- 물건 (직접 그린 그림)  w = 방 너비 대비 %, t = floor | wall | rug
  var CATS = [['gift', '선물'], ['qa', '문답'], ['walk', '산책'], ['furn', '가구'], ['deco', '소품'], ['plant', '식물'], ['us', '우리 것'], ['winter', '겨울']];
  var I = {
    sofa: { n: '넓은 소파', c: 'furn', w: 46, vb: '0 0 200 100', s: '<rect x="10" y="18" width="180" height="52" rx="18" fill="#7d8aa6"/><rect x="14" y="20" width="172" height="10" rx="5" fill="#93a0bc"/><rect x="0" y="44" width="34" height="46" rx="14" fill="#6b7894"/><rect x="166" y="44" width="34" height="46" rx="14" fill="#6b7894"/><rect x="26" y="52" width="148" height="34" rx="10" fill="#8e9bb8"/><rect x="28" y="53" width="144" height="6" rx="3" fill="#a3afca"/><path d="M100 55v29" stroke="#7d8aa6" stroke-width="3"/><rect x="18" y="88" width="8" height="12" rx="2" fill="#2f2820"/><rect x="174" y="88" width="8" height="12" rx="2" fill="#2f2820"/>' },
    armchair: { n: '1인 소파', c: 'furn', w: 24, vb: '0 0 110 100', s: '<rect x="12" y="12" width="86" height="58" rx="20" fill="#c99aab"/><rect x="0" y="44" width="26" height="46" rx="12" fill="#b98898"/><rect x="84" y="44" width="26" height="46" rx="12" fill="#b98898"/><rect x="22" y="54" width="66" height="32" rx="10" fill="#d8aebd"/><rect x="24" y="55" width="62" height="6" rx="3" fill="#e6c3cf"/><rect x="14" y="88" width="7" height="12" fill="#2f2820"/><rect x="89" y="88" width="7" height="12" fill="#2f2820"/>' },
    table: { n: '유리 커피 테이블', c: 'furn', w: 30, vb: '0 0 140 60', s: '<rect x="14" y="16" width="6" height="44" fill="#3a3f4b"/><rect x="120" y="16" width="6" height="44" fill="#3a3f4b"/><rect x="18" y="40" width="104" height="5" fill="#3a3f4b" opacity=".6"/><rect x="0" y="8" width="140" height="10" rx="4" fill="#bfe4ff" opacity=".75"/><rect x="6" y="9" width="70" height="3" rx="1.5" fill="#fff" opacity=".8"/>' },
    rug: { n: '둥근 러그', c: 'furn', t: 'rug', w: 64, vb: '0 0 220 60', s: '<ellipse cx="110" cy="30" rx="110" ry="30" fill="#c9d9ea"/><ellipse cx="110" cy="30" rx="92" ry="23" fill="none" stroke="#f3f8fc" stroke-width="3" stroke-dasharray="6 6"/><ellipse cx="110" cy="30" rx="60" ry="14" fill="#dbe8f4"/>' },
    lamp: { n: '스탠드 조명', c: 'furn', w: 11, vb: '0 0 60 200', s: '<ellipse cx="30" cy="90" rx="40" ry="52" fill="#ffe7a8" opacity=".25"/><path d="M12 10h36l10 48H2z" fill="#f4ead8"/><path d="M12 10h36l3 14H9z" fill="#fff8ea"/><rect x="28" y="58" width="4" height="132" fill="#2f3340"/><ellipse cx="30" cy="194" rx="20" ry="6" fill="#2f3340"/>' },
    shelf: { n: '책장', c: 'furn', w: 22, vb: '0 0 100 170', s: '<rect width="100" height="170" rx="4" fill="#6e5140"/><rect x="6" y="6" width="88" height="158" fill="#2e241d"/><g fill="#6e5140"><rect x="6" y="56" width="88" height="5"/><rect x="6" y="108" width="88" height="5"/></g><g><rect x="12" y="20" width="9" height="36" fill="#ff9ec6"/><rect x="22" y="26" width="8" height="30" fill="#9fd3ff"/><rect x="31" y="18" width="10" height="38" fill="#f3f0ea"/><rect x="42" y="24" width="7" height="32" fill="#c79bff"/><rect x="60" y="40" width="22" height="16" rx="3" fill="#ffd3e4"/><rect x="12" y="76" width="10" height="32" fill="#bfe4ff"/><rect x="23" y="72" width="8" height="36" fill="#ffb3d1"/><rect x="32" y="80" width="9" height="28" fill="#e6f3fc"/><circle cx="72" cy="94" r="12" fill="#8ad17a"/><rect x="66" y="96" width="12" height="12" fill="#c98b5e"/><rect x="14" y="130" width="70" height="34" rx="3" fill="#3b2f27"/><rect x="20" y="136" width="20" height="24" fill="#ffadd0"/><rect x="44" y="136" width="20" height="24" fill="#9fd3ff"/></g>' },
    tv: { n: '만화영화 보는 TV', c: 'furn', w: 34, vb: '0 0 160 130', s: '<rect x="8" y="0" width="144" height="84" rx="6" fill="#151a24"/><rect x="14" y="6" width="132" height="72" rx="3" fill="#ffd3e4"/><circle cx="40" cy="30" r="10" fill="#fff" opacity=".9"/><path d="M96 20l5 12 13 1-10 8 3 13-11-7-11 7 3-13-10-8 13-1z" fill="#ffadd0"/><path d="M14 62q40-18 70 0t62-6v22H14z" fill="#bfe4ff"/><rect x="20" y="92" width="120" height="30" rx="4" fill="#5c4436"/><rect x="26" y="98" width="50" height="18" rx="2" fill="#4a362b"/><rect x="84" y="98" width="50" height="18" rx="2" fill="#4a362b"/><rect x="28" y="122" width="6" height="8" fill="#2f2820"/><rect x="126" y="122" width="6" height="8" fill="#2f2820"/>' },
    side: { n: '협탁', c: 'furn', w: 13, vb: '0 0 60 70', s: '<rect x="0" y="0" width="60" height="10" rx="3" fill="#c7a17f"/><rect x="5" y="10" width="50" height="48" fill="#a9825f"/><rect x="9" y="16" width="42" height="16" rx="2" fill="#b98f6b"/><circle cx="30" cy="24" r="2.5" fill="#f3e3c8"/><rect x="8" y="58" width="5" height="12" fill="#2f2820"/><rect x="47" y="58" width="5" height="12" fill="#2f2820"/>' },
    cushionP: { n: '분홍 쿠션', c: 'deco', w: 11, vb: '0 0 60 54', s: '<path d="M6 8q24-8 48 0q8 20 0 40q-24 8-48 0q-8-20 0-40z" fill="#ffb3d1"/><path d="M12 14q18-5 36 0" stroke="#ffd3e4" stroke-width="3" fill="none"/><circle cx="30" cy="28" r="4" fill="#ff8fbd"/>' },
    cushionB: { n: '얼음빛 쿠션', c: 'deco', w: 11, vb: '0 0 60 54', s: '<path d="M6 8q24-8 48 0q8 20 0 40q-24 8-48 0q-8-20 0-40z" fill="#bfe4ff"/><path d="M12 14q18-5 36 0" stroke="#e6f3fc" stroke-width="3" fill="none"/><path d="M30 18v20M21 23l18 10M21 33l18-10" stroke="#7fb8e6" stroke-width="2.5" stroke-linecap="round"/>' },
    lights: { n: '별 전구', c: 'deco', t: 'wall', w: 52, vb: '0 0 220 50', s: '<path d="M0 6q55 34 110 10t110 4" stroke="#55607a" stroke-width="2" fill="none"/><g fill="#ffe7a8"><circle cx="20" cy="15" r="5"/><circle cx="62" cy="26" r="5"/><circle cx="104" cy="18" r="5"/><circle cx="150" cy="10" r="5"/><circle cx="196" cy="14" r="5"/></g><g fill="#ffb3d1"><path d="M41 22l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/><path d="M127 13l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/></g><g fill="#bfe4ff"><path d="M84 23l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/><path d="M174 11l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/></g>' },
    frame: { n: '달 액자', c: 'deco', t: 'wall', w: 15, vb: '0 0 80 100', s: '<rect width="80" height="100" rx="3" fill="#d9c7a8"/><rect x="7" y="7" width="66" height="86" fill="#1b2747"/><circle cx="46" cy="36" r="14" fill="#f4f8fc"/><circle cx="52" cy="32" r="12" fill="#1b2747"/><g fill="#fff"><circle cx="20" cy="24" r="1.5"/><circle cx="28" cy="60" r="1.2"/><circle cx="60" cy="70" r="1.5"/></g><path d="M7 93l18-20 14 12 12-10 22 18z" fill="#2e3c66"/>' },
    clock: { n: '벽시계', c: 'deco', t: 'wall', w: 12, vb: '0 0 70 70', s: '<circle cx="35" cy="35" r="34" fill="#e6f3fc"/><circle cx="35" cy="35" r="29" fill="#fff"/><g fill="#7d8aa6"><rect x="34" y="9" width="2" height="6"/><rect x="34" y="55" width="2" height="6"/><rect x="9" y="34" width="6" height="2"/><rect x="55" y="34" width="6" height="2"/></g><path d="M35 35V18M35 35l11 6" stroke="#1f2946" stroke-width="3" stroke-linecap="round"/><circle cx="35" cy="35" r="3" fill="#ff8fbd"/>' },
    candle: { n: '캔들', c: 'deco', w: 5, vb: '0 0 30 54', s: '<ellipse cx="15" cy="12" rx="12" ry="14" fill="#ffe7a8" opacity=".35"/><path d="M15 2q6 8 0 14q-6-6 0-14z" fill="#ffc76b"/><rect x="5" y="18" width="20" height="34" rx="3" fill="#f6efe6"/><rect x="5" y="30" width="20" height="5" fill="#ffb3d1"/>' },
    blanket: { n: '털 담요', c: 'deco', w: 24, vb: '0 0 120 46', s: '<rect x="0" y="6" width="120" height="40" rx="10" fill="#f3f0ea"/><path d="M0 22h120" stroke="#e3ddd2" stroke-width="4"/><g fill="#ffd3e4"><circle cx="16" cy="34" r="4"/><circle cx="44" cy="34" r="4"/><circle cx="72" cy="34" r="4"/><circle cx="100" cy="34" r="4"/></g>' },
    monstera: { n: '몬스테라', c: 'plant', w: 18, vb: '0 0 90 150', s: '<g fill="#3f8f5a"><path d="M44 100Q10 90 6 56q24 4 38 44z"/><path d="M46 100Q50 50 80 34q8 40-34 66z"/><path d="M45 100Q30 40 46 10q22 40-1 90z"/></g><g stroke="#2f6e45" stroke-width="2" fill="none"><path d="M44 100L18 66M46 100l26-52M45 100V24"/></g><path d="M22 100h46l-6 46H28z" fill="#e6d7c3"/><rect x="18" y="96" width="54" height="8" rx="3" fill="#f3e9db"/>' },
    pot: { n: '작은 화분', c: 'plant', w: 9, vb: '0 0 50 64', s: '<g fill="#7ac48c"><ellipse cx="18" cy="20" rx="9" ry="16" transform="rotate(-20 18 20)"/><ellipse cx="32" cy="20" rx="9" ry="16" transform="rotate(20 32 20)"/><ellipse cx="25" cy="16" rx="7" ry="15"/></g><path d="M8 34h34l-5 30H13z" fill="#ffb3d1"/><rect x="5" y="32" width="40" height="6" rx="3" fill="#ffd3e4"/>' },
    garden: { n: '베란다 텃밭', c: 'plant', w: 30, vb: '0 0 140 84', s: '<g fill="#5aa86c"><path d="M20 40q-6-20 4-32q8 14-4 32z"/><path d="M34 40q4-22 18-26q-2 18-18 26z"/><path d="M70 40q-10-18-2-32q12 12 2 32z"/><path d="M104 40q4-24 16-28q0 18-16 28z"/><path d="M120 40q-12-16-6-28q12 10 6 28z"/></g><g fill="#ff6b6b"><circle cx="44" cy="30" r="6"/><circle cx="84" cy="26" r="6"/><circle cx="92" cy="36" r="5"/></g><rect x="0" y="40" width="140" height="44" rx="4" fill="#b98b62"/><g fill="#a37650"><rect x="0" y="54" width="140" height="3"/><rect x="0" y="68" width="140" height="3"/></g><rect x="0" y="38" width="140" height="6" rx="2" fill="#6b4a33"/>' },
    fox: { n: '분홍 여우 인형', c: 'us', w: 14, vb: '0 0 80 80', s: '<path d="M60 70q22-6 16-30q-8 14-22 16z" fill="#ffb3d1"/><path d="M74 44q4-6 2-10q-6 4-6 10z" fill="#fff"/><ellipse cx="38" cy="58" rx="22" ry="20" fill="#ffb3d1"/><ellipse cx="38" cy="64" rx="12" ry="12" fill="#fff"/><path d="M16 12l8 22h-14zM60 12l-8 22h14z" fill="#ff9ec6"/><path d="M18 18l4 12h-7zM58 18l-4 12h7z" fill="#fff"/><path d="M10 30q28-14 56 0q-4 24-28 24T10 30z" fill="#ffb3d1"/><path d="M38 52q-10 0-14-8q14 6 28 0q-4 8-14 8z" fill="#fff"/><circle cx="29" cy="38" r="3" fill="#2a0f1d"/><circle cx="47" cy="38" r="3" fill="#2a0f1d"/><circle cx="38" cy="46" r="2.4" fill="#2a0f1d"/>' },
    tiger: { n: '하얀 백호 인형', c: 'us', w: 14, vb: '0 0 80 80', s: '<ellipse cx="40" cy="60" rx="22" ry="19" fill="#f4f8fc"/><path d="M26 56l6 4M28 66l6 1M54 56l-6 4M52 66l-6 1" stroke="#8d97a8" stroke-width="3" stroke-linecap="round"/><circle cx="18" cy="18" r="8" fill="#f4f8fc"/><circle cx="62" cy="18" r="8" fill="#f4f8fc"/><circle cx="18" cy="18" r="4" fill="#ffd3e4"/><circle cx="62" cy="18" r="4" fill="#ffd3e4"/><ellipse cx="40" cy="34" rx="26" ry="22" fill="#f4f8fc"/><path d="M40 13v7M33 14l2 6M47 14l-2 6M15 32h6M59 32h6M16 40l6-1M64 40l-6-1" stroke="#8d97a8" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="31" cy="33" rx="3" ry="3.4" fill="#4aa8ff"/><ellipse cx="49" cy="33" rx="3" ry="3.4" fill="#4aa8ff"/><path d="M37 40h6l-3 3z" fill="#ff9ec6"/><path d="M35 45q5 3 10 0" stroke="#5a6478" stroke-width="1.8" fill="none" stroke-linecap="round"/>' },
    milk: { n: '바나나우유', c: 'us', w: 6, vb: '0 0 36 62', s: '<rect x="10" y="0" width="16" height="8" rx="2" fill="#fff6c2"/><path d="M8 8h20q6 10 6 22v26q0 6-6 6H8q-6 0-6-6V30q0-12 6-22z" fill="#ffe27a"/><path d="M8 30q10-8 20 0" stroke="#e6b93c" stroke-width="2" fill="none"/><path d="M11 42q7 8 14 0" stroke="#f6c94a" stroke-width="4" fill="none" stroke-linecap="round"/><rect x="6" y="12" width="5" height="40" rx="2.5" fill="#fff" opacity=".5"/>' },
    pasta: { n: '크림 파스타', c: 'us', w: 13, vb: '0 0 80 40', s: '<ellipse cx="40" cy="26" rx="40" ry="14" fill="#f4f8fc"/><ellipse cx="40" cy="24" rx="30" ry="9" fill="#e6edf3"/><path d="M18 22q8-10 16 0t16 0t14 0" stroke="#f6e3b4" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M22 26q10-8 18 0t18-2" stroke="#fbeec8" stroke-width="4" fill="none" stroke-linecap="round"/><g fill="#6fae5c"><circle cx="30" cy="20" r="2"/><circle cx="50" cy="22" r="2"/></g><ellipse cx="44" cy="19" rx="4" ry="3" fill="#ffb3a1"/>' },
    bell: { n: '신령님 방울', c: 'us', w: 9, vb: '0 0 60 90', s: '<g><path d="M20 60l-6 30M26 60l-2 30M32 60l2 30M38 60l6 30" stroke-width="4" stroke-linecap="round"/><path d="M20 60l-6 30" stroke="#e14b4b"/><path d="M26 60l-2 30" stroke="#f2c84b"/><path d="M32 60l2 30" stroke="#3f7fd6"/><path d="M38 60l6 30" stroke="#f4f8fc"/></g><rect x="26" y="34" width="8" height="28" rx="3" fill="#8a5a2b"/><g fill="#e6b93c"><circle cx="30" cy="10" r="8"/><circle cx="18" cy="18" r="7"/><circle cx="42" cy="18" r="7"/><circle cx="22" cy="30" r="7"/><circle cx="38" cy="30" r="7"/></g><g fill="#fff3c4"><circle cx="27" cy="7" r="2.5"/><circle cx="15" cy="15" r="2"/><circle cx="39" cy="15" r="2"/></g>' },
    ring: { n: '반지 케이스', c: 'us', w: 9, vb: '0 0 60 50', s: '<rect x="4" y="22" width="52" height="28" rx="6" fill="#2f3a5c"/><path d="M4 22q26-30 52 0z" fill="#3b4870"/><ellipse cx="30" cy="30" rx="14" ry="5" fill="#1f2946"/><path d="M19 30a11 11 0 1 1 22 0" stroke="#e6edf3" stroke-width="3.5" fill="none"/><path d="M22 26q8-8 16 0" stroke="#bfc8d4" stroke-width="2" fill="none"/>' },
    tree: { n: '크리스마스트리', c: 'winter', w: 26, vb: '0 0 120 190', s: '<rect x="52" y="160" width="16" height="22" fill="#6b4a33"/><path d="M60 22l44 60H16z" fill="#3e8c62"/><path d="M60 52l52 66H8z" fill="#3a8259"/><path d="M60 88l58 76H2z" fill="#357a52"/><path d="M28 80q32 16 64-6M18 118q42 20 84-6M10 156q50 16 100-4" stroke="#ffd3e4" stroke-width="3" fill="none"/><g fill="#ffb3d1"><circle cx="40" cy="96" r="5"/><circle cx="84" cy="132" r="5"/><circle cx="34" cy="146" r="5"/></g><g fill="#bfe4ff"><circle cx="76" cy="84" r="5"/><circle cx="52" cy="126" r="5"/><circle cx="92" cy="160" r="5"/></g><path d="M60 2l6 13 14 1-11 9 4 14-13-8-13 8 4-14-11-9 14-1z" fill="#ffe27a"/><rect x="40" y="178" width="40" height="12" rx="3" fill="#c9d9ea"/>' },
    snowman: { n: '눈사람 인형', c: 'winter', w: 13, vb: '0 0 70 100', s: '<circle cx="35" cy="70" r="28" fill="#f4f8fc"/><circle cx="35" cy="32" r="20" fill="#fff"/><rect x="18" y="8" width="34" height="8" rx="2" fill="#1f2946"/><rect x="24" y="0" width="22" height="12" rx="2" fill="#1f2946"/><circle cx="28" cy="30" r="2.5" fill="#1f2946"/><circle cx="42" cy="30" r="2.5" fill="#1f2946"/><path d="M35 34l10 3-10 2z" fill="#ff9d5c"/><path d="M14 48q21 10 42 0v6q-21 10-42 0z" fill="#ffb3d1"/><path d="M44 52l4 16h-7z" fill="#ffb3d1"/><g fill="#9fb4d4"><circle cx="35" cy="64" r="2.5"/><circle cx="35" cy="76" r="2.5"/></g>' },
    gift: { n: '선물 상자', c: 'winter', w: 10, vb: '0 0 60 64', s: '<rect x="4" y="22" width="52" height="42" rx="3" fill="#bfe4ff"/><rect x="0" y="14" width="60" height="12" rx="3" fill="#d3ebff"/><rect x="26" y="14" width="8" height="50" fill="#ff8fbd"/><path d="M30 14q-18-16-20-4q2 6 20 4zM30 14q18-16 20-4q-2 6-20 4z" fill="#ff8fbd"/>' },
    snowglobe: { n: '스노우볼', c: 'winter', w: 9, vb: '0 0 60 70', s: '<circle cx="30" cy="30" r="27" fill="#bfe4ff" opacity=".55"/><path d="M14 40l8-14 6 8 6-12 12 18z" fill="#f4f8fc"/><rect x="25" y="24" width="10" height="16" fill="#1f2946"/><g fill="#fff"><circle cx="16" cy="18" r="1.6"/><circle cx="40" cy="12" r="1.6"/><circle cx="46" cy="28" r="1.4"/><circle cx="22" cy="10" r="1.2"/></g><circle cx="22" cy="18" r="6" fill="#fff" opacity=".35"/><path d="M8 52h44l-4 16H12z" fill="#6b4a33"/><rect x="6" y="50" width="48" height="6" rx="2" fill="#8a6248"/>' },

    // ---- 이브가 하루에 하나씩 주는 선물 (받기 전엔 잠겨 있음)
    iceRose: { n: '얼음 장미', c: 'gift', w: 10, vb: '0 0 60 90', g: '녹지 않게 냉기를 고정해 뒀다. 유지 기간: 무기한.', s: '<path d="M8 70V34a22 22 0 0 1 44 0v36z" fill="#bfe4ff" opacity=".35"/><path d="M30 70V40" stroke="#5aa86c" stroke-width="3"/><path d="M30 56q-10-2-12-10q10 0 12 10z" fill="#5aa86c"/><circle cx="30" cy="32" r="11" fill="#9fd3ff"/><path d="M22 30q8-10 16 0q-8 8-16 0z" fill="#e6f3fc"/><path d="M26 34q4-6 8 0" stroke="#7fb8e6" stroke-width="2" fill="none"/><path d="M14 24q4-12 14-14" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/><rect x="4" y="70" width="52" height="12" rx="3" fill="#2f3a5c"/><rect x="0" y="80" width="60" height="8" rx="3" fill="#1f2946"/>' },
    lemon: { n: '포지타노 레몬나무', c: 'gift', w: 15, vb: '0 0 70 110', g: '포지타노에서 네가 레몬 젤라토를 두 번 사 먹었다. 그 데이터를 반영했다.', s: '<rect x="33" y="44" width="4" height="34" fill="#7a5a3c"/><g fill="#4f9a5f"><circle cx="35" cy="28" r="22"/><circle cx="18" cy="38" r="13"/><circle cx="52" cy="38" r="13"/></g><g fill="#ffe27a"><ellipse cx="22" cy="30" rx="5" ry="6"/><ellipse cx="44" cy="22" rx="5" ry="6"/><ellipse cx="50" cy="42" rx="5" ry="6"/><ellipse cx="30" cy="44" rx="5" ry="6"/></g><path d="M16 78h38l-6 32H22z" fill="#d9825b"/><rect x="12" y="74" width="46" height="8" rx="3" fill="#e89a72"/><path d="M22 92h26" stroke="#f3f8fc" stroke-width="3" stroke-dasharray="4 3"/>' },
    hourglass: { n: '두바이 모래시계', c: 'gift', w: 7, vb: '0 0 40 72', g: '두바이 첫 임무 때 산 거다. 그때 넌 시끄러웠다. …지금은 그게 없으면 안 된다.', s: '<rect x="2" y="0" width="36" height="6" rx="2" fill="#c9a24a"/><rect x="2" y="66" width="36" height="6" rx="2" fill="#c9a24a"/><path d="M8 6h24q0 18-10 30q10 12 10 30H8q0-18 10-30Q8 24 8 6z" fill="#e6f3fc" opacity=".55"/><path d="M12 14h16q-2 12-8 18q-6-6-8-18z" fill="#f2cf8a"/><path d="M10 66q4-12 10-14q6 2 10 14z" fill="#f2cf8a"/><path d="M20 36v14" stroke="#f2cf8a" stroke-width="1.5"/>' },
    moonlamp: { n: '달 무드등', c: 'gift', w: 10, vb: '0 0 60 74', g: '밤에 깨면 이걸 켜. 내가 옆에 없을 때만.', s: '<circle cx="30" cy="30" r="30" fill="#ffe7a8" opacity=".22"/><path d="M38 8a22 22 0 1 0 0 44a17 17 0 1 1 0-44z" fill="#fff3c4"/><circle cx="24" cy="24" r="3" fill="#f2dc98"/><circle cx="20" cy="38" r="2" fill="#f2dc98"/><rect x="28" y="52" width="4" height="12" fill="#c9d9ea"/><ellipse cx="30" cy="68" rx="16" ry="5" fill="#c9d9ea"/>' },
    heartPillow: { n: '하트 쿠션', c: 'gift', w: 12, vb: '0 0 70 62', g: '무릎 대용품. 성능은 원본보다 떨어진다.', s: '<path d="M35 60C10 44 0 30 2 18C4 6 18 0 28 8l7 6 7-6c10-8 24-2 26 10c2 12-8 26-33 42z" fill="#ff9ec6"/><path d="M12 16q4-8 12-6" stroke="#ffd3e4" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M35 50C18 40 10 30 11 22" stroke="#ff8fbd" stroke-width="2" fill="none" stroke-dasharray="3 3"/>' },
    umbrella: { n: '우산꽂이', c: 'gift', w: 10, vb: '0 0 60 110', g: '비 오는 날 네가 우산을 안 챙기는 확률 73%. 보완책이다.', s: '<path d="M18 74L22 8q2-8 6 0l2 66z" fill="#1f2946"/><path d="M24 8V0" stroke="#c9d9ea" stroke-width="2"/><path d="M34 74l6-58q2-8 6 0l-2 58z" fill="#ff9ec6"/><path d="M43 16V8" stroke="#c9d9ea" stroke-width="2"/><rect x="8" y="70" width="44" height="40" rx="6" fill="#c9d9ea"/><rect x="8" y="70" width="44" height="7" rx="3" fill="#e6f3fc"/><path d="M30 86v14M22 90l16 8M22 98l16-8" stroke="#7fb8e6" stroke-width="2.4" stroke-linecap="round"/>' },
    comics: { n: '마녀 만화 전권', c: 'gift', w: 13, vb: '0 0 70 64', g: '네가 좋아하는 마녀 만화. 전권 확보했다. 같이 보는 건… 일정에 넣어 뒀다.', s: '<rect x="4" y="48" width="62" height="14" rx="2" fill="#ffb3d1"/><rect x="8" y="34" width="56" height="14" rx="2" fill="#c79bff"/><rect x="2" y="20" width="60" height="14" rx="2" fill="#9fd3ff"/><rect x="10" y="6" width="52" height="14" rx="2" fill="#ffe27a"/><g fill="#fff"><path d="M18 52l2 4 4 .5-3 2.5 1 4-4-2-4 2 1-4-3-2.5 4-.5z"/><circle cx="50" cy="41" r="3"/><path d="M14 24l2 4 4 .5-3 2.5 1 4-4-2-4 2 1-4-3-2.5 4-.5z"/><circle cx="48" cy="13" r="3"/></g>' },
    pancakes: { n: '주말 팬케이크', c: 'gift', w: 12, vb: '0 0 70 60', g: '주말 아침 메뉴. 시럽은 네 기준치에 맞췄다.', s: '<ellipse cx="35" cy="50" rx="34" ry="9" fill="#f4f8fc"/><g fill="#e8b46a"><ellipse cx="35" cy="44" rx="22" ry="6"/><ellipse cx="35" cy="36" rx="22" ry="6"/><ellipse cx="35" cy="28" rx="22" ry="6"/></g><g fill="#f6d29a"><ellipse cx="35" cy="42" rx="22" ry="4"/><ellipse cx="35" cy="34" rx="22" ry="4"/><ellipse cx="35" cy="26" rx="22" ry="5"/></g><path d="M20 26q15 6 30 0q-2 10-4 14q-2-8-6-6q-4 2-6 8q-2-8-6-6q-3 1-8-10z" fill="#b8742e" opacity=".8"/><rect x="30" y="16" width="10" height="7" rx="2" fill="#fff6c2"/><path d="M48 18q4-6 8-2q-2 6-8 2z" fill="#ff6b6b"/>' },
    glove: { n: '이브의 장갑 한 짝', c: 'gift', w: 10, vb: '0 0 60 64', g: '내 장갑 한 짝. 네 앞에서는 필요 없으니까.', s: '<path d="M14 62V30l-6-18q-2-6 4-6l6 14V4q0-4 4-4t4 4v16V2q0-4 4-4t4 4v18V6q0-4 4-4t4 4v24l6-8q4-4 6 0l-8 18v22z" fill="#1d2230"/><rect x="12" y="52" width="38" height="12" rx="3" fill="#2a3040"/><path d="M31 54v8M27 56l8 4M27 60l8-4" stroke="#9fd3ff" stroke-width="1.6" stroke-linecap="round"/>' },
    aurora: { n: '오로라 액자', c: 'gift', t: 'wall', w: 24, vb: '0 0 120 80', g: '다음 여행지 후보. 이미 일정 연산 중이다.', s: '<rect width="120" height="80" rx="3" fill="#e9eef4"/><rect x="6" y="6" width="108" height="68" fill="#0f1a33"/><path d="M6 44q20-30 40-10t36-18t32 6v20q-18-14-34 2t-38 6t-36 8z" fill="#7fe0c4" opacity=".7"/><path d="M6 36q26-22 52-6t56-10v8q-26 12-54 4T6 46z" fill="#c79bff" opacity=".5"/><path d="M6 74V60l20-8 18 10 20-12 24 10 26-6v20z" fill="#1d2a46"/><g fill="#fff"><circle cx="20" cy="16" r="1.2"/><circle cx="90" cy="14" r="1.4"/><circle cx="60" cy="10" r="1"/></g>' },
    // ---- 오늘의 문답 보상 (답할 때마다 하나씩 · 7일 연속이면 특별한 것)
    mug: { n: '커플 머그컵', c: 'qa', w: 12, vb: '0 0 76 50', s: '<path d="M6 10h26v30q0 8-8 8H14q-8 0-8-8z" fill="#ffb3d1"/><path d="M32 18q8 0 8 8t-8 8" stroke="#ffb3d1" stroke-width="4" fill="none"/><path d="M19 22q-4-4-6 0q0 4 6 8q6-4 6-8q-2-4-6 0z" fill="#fff"/><path d="M40 12h26v28q0 8-8 8h-10q-8 0-8-8z" fill="#bfe4ff"/><path d="M66 20q8 0 8 8t-8 8" stroke="#bfe4ff" stroke-width="4" fill="none"/><path d="M53 22v12M47 25l12 6M47 31l12-6" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M14 6q2-4 0-6M50 8q2-4 0-8" stroke="#e6edf3" stroke-width="2" fill="none" opacity=".7"/>' },
    balloon: { n: '하트 풍선', c: 'qa', w: 10, vb: '0 0 50 130', s: '<path d="M25 56C8 44 0 32 2 20C4 8 16 4 25 14C34 4 46 8 48 20C50 32 42 44 25 56z" fill="#ff9ec6"/><path d="M10 18q4-8 10-6" stroke="#ffd3e4" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M22 56h6l-3 5z" fill="#ff8fbd"/><path d="M25 61q-8 18 2 36t-2 33" stroke="#c9d9ea" stroke-width="1.6" fill="none"/>' },
    mobile: { n: '별 모빌', c: 'qa', t: 'wall', w: 20, vb: '0 0 100 90', s: '<path d="M10 10h80" stroke="#c9d9ea" stroke-width="3" stroke-linecap="round"/><g stroke="#c9d9ea" stroke-width="1.2"><path d="M20 10v34M40 10v50M60 10v26M80 10v44"/></g><g fill="#ffe27a"><path d="M20 44l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/><path d="M60 36l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/></g><path d="M44 60a10 10 0 1 1-2-14a8 8 0 1 0 2 14z" fill="#fff3c4"/><circle cx="80" cy="62" r="8" fill="#bfe4ff"/>' },
    vase: { n: '튤립 꽃병', c: 'qa', w: 9, vb: '0 0 50 96', s: '<g stroke="#5aa86c" stroke-width="2.4"><path d="M25 56V22M25 56L12 28M25 56l13-26"/></g><path d="M18 36q-4 10 6 14" stroke="#5aa86c" stroke-width="3" fill="none"/><g><path d="M19 22q-4-14 6-16q10 2 6 16q-6 4-12 0z" fill="#ff9ec6"/><path d="M6 28q-4-12 6-14q8 2 4 14q-6 4-10 0z" fill="#ffd3e4"/><path d="M34 30q-4-12 6-14q8 2 4 14q-6 4-10 0z" fill="#ffb3a1"/></g><path d="M12 56h26q4 20-2 38H14q-6-18-2-38z" fill="#bfe4ff" opacity=".7"/><rect x="11" y="54" width="28" height="5" rx="2" fill="#e6f3fc"/>' },
    record: { n: '레코드 플레이어', c: 'qa', w: 18, vb: '0 0 90 70', s: '<rect x="0" y="20" width="90" height="40" rx="5" fill="#8a6248"/><rect x="0" y="20" width="90" height="8" rx="4" fill="#a37650"/><ellipse cx="38" cy="24" rx="30" ry="9" fill="#1d2230"/><ellipse cx="38" cy="24" rx="20" ry="6" fill="none" stroke="#3a4152" stroke-width="1"/><ellipse cx="38" cy="24" rx="7" ry="2.4" fill="#ff9ec6"/><path d="M78 8l-6 16" stroke="#c9d9ea" stroke-width="3" stroke-linecap="round"/><circle cx="78" cy="8" r="4" fill="#c9d9ea"/><circle cx="76" cy="42" r="4" fill="#f3e3c8"/><rect x="6" y="60" width="8" height="8" fill="#2f2820"/><rect x="76" y="60" width="8" height="8" fill="#2f2820"/><path d="M60 4l4 4M66 0v6" stroke="#ffe27a" stroke-width="2" stroke-linecap="round"/>' },
    picnic: { n: '피크닉 바구니', c: 'qa', w: 15, vb: '0 0 84 64', s: '<path d="M20 22q22-28 44 0" stroke="#a37650" stroke-width="4" fill="none"/><path d="M6 24h72l-6 40H12z" fill="#c9965f"/><g stroke="#a37650" stroke-width="2"><path d="M8 36h68M10 48h64"/><path d="M24 24v40M42 24v40M60 24v40"/></g><path d="M4 22h76v8H4z" fill="#fff"/><g fill="#ff8fa8"><rect x="4" y="22" width="9" height="8"/><rect x="22" y="22" width="9" height="8"/><rect x="40" y="22" width="9" height="8"/><rect x="58" y="22" width="9" height="8"/><rect x="76" y="22" width="4" height="8"/></g>' },
    polaroid: { n: '폴라로이드 줄', c: 'qa', t: 'wall', w: 34, vb: '0 0 150 64', s: '<path d="M0 6q75 18 150 0" stroke="#c9d9ea" stroke-width="1.6" fill="none"/><g><g transform="rotate(-6 26 34)"><rect x="12" y="12" width="30" height="36" fill="#fff"/><rect x="15" y="15" width="24" height="22" fill="#ffd3b4"/><circle cx="31" cy="22" r="4" fill="#fff3d6"/></g><g transform="rotate(4 75 38)"><rect x="60" y="16" width="30" height="36" fill="#fff"/><rect x="63" y="19" width="24" height="22" fill="#1b2747"/><circle cx="75" cy="30" r="5" fill="none" stroke="#e6edf3" stroke-width="2"/></g><g transform="rotate(-3 124 34)"><rect x="108" y="12" width="30" height="36" fill="#fff"/><rect x="111" y="15" width="24" height="22" fill="#4aa8d8"/><path d="M111 30q12-6 24 0v7h-24z" fill="#bfe4ff"/></g></g><g fill="#ff8fbd"><rect x="24" y="8" width="4" height="7"/><rect x="73" y="11" width="4" height="7"/><rect x="121" y="8" width="4" height="7"/></g>' },
    cake: { n: '딸기 케이크', c: 'qa', w: 12, vb: '0 0 70 64', s: '<ellipse cx="35" cy="58" rx="34" ry="6" fill="#e6edf3"/><rect x="8" y="26" width="54" height="30" rx="4" fill="#fff6ec"/><path d="M8 34q6 6 13 0t14 0t13 0t14 0" stroke="#ffd3e4" stroke-width="5" fill="none"/><rect x="8" y="44" width="54" height="4" fill="#ffb3d1"/><g fill="#ff6b6b"><path d="M20 26q-5-8 0-10q5 2 0 10z"/><path d="M35 26q-5-8 0-10q5 2 0 10z"/><path d="M50 26q-5-8 0-10q5 2 0 10z"/></g><rect x="33" y="4" width="4" height="12" fill="#bfe4ff"/><path d="M35 0q4 4 0 6q-4-2 0-6z" fill="#ffc76b"/>' },
    wreath: { n: '겨울 리스', c: 'qa', t: 'wall', w: 15, vb: '0 0 80 84', s: '<circle cx="40" cy="44" r="30" fill="none" stroke="#3a8259" stroke-width="14"/><circle cx="40" cy="44" r="30" fill="none" stroke="#5aa86c" stroke-width="5" stroke-dasharray="4 6"/><g fill="#ff6b6b"><circle cx="20" cy="28" r="3.5"/><circle cx="62" cy="52" r="3.5"/><circle cx="30" cy="70" r="3.5"/></g><g fill="#f4f8fc"><circle cx="56" cy="22" r="3"/><circle cx="14" cy="54" r="3"/></g><path d="M40 70l-12 12M40 70l12 12" stroke="#ff8fbd" stroke-width="4" stroke-linecap="round"/><path d="M40 70q-14-10-14 0q0 8 14 0q14 8 14 0q0-10-14 0z" fill="#ff9ec6"/><path d="M40 0v14" stroke="#c9d9ea" stroke-width="1.6"/>' },
    mailbox: { n: '우리 편지함', c: 'qa', w: 9, vb: '0 0 50 92', s: '<rect x="22" y="40" width="6" height="52" fill="#8a6248"/><path d="M4 18q0-14 14-14h14q14 0 14 14v26H4z" fill="#ff9ec6"/><path d="M4 18q0-14 14-14q14 0 14 14v26" fill="#ffb3d1"/><rect x="12" y="20" width="12" height="4" rx="2" fill="#2a0f1d" opacity=".5"/><path d="M40 10v18" stroke="#ff6b6b" stroke-width="2"/><rect x="40" y="10" width="8" height="6" fill="#ff6b6b"/><path d="M14 34l6-4 6 4" stroke="#fff" stroke-width="2" fill="none"/>' },
    tigerStatue: { n: '얼음 백호 조각상', c: 'qa', sp: 1, w: 17, vb: '0 0 90 96', s: '<ellipse cx="45" cy="88" rx="38" ry="8" fill="#2f3a5c"/><path d="M10 86q0-30 20-40q-6-18 4-26l6 8q5-2 10 0l6-8q10 8 4 26q20 10 20 40z" fill="#cfe9fb" opacity=".9"/><path d="M30 46q15 8 30 0" stroke="#9fd3ff" stroke-width="2" fill="none"/><path d="M38 30l2 4M52 30l-2 4M26 60l8 2M64 60l-8 2M30 72l8 0M60 72h-8" stroke="#7fb8e6" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="38" cy="38" rx="2.4" ry="3" fill="#4aa8ff"/><ellipse cx="52" cy="38" rx="2.4" ry="3" fill="#4aa8ff"/><path d="M18 50q4-10 12-12" stroke="#fff" stroke-width="3" fill="none" opacity=".8"/><path d="M76 20l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff"/>' },
    foxLamp: { n: '분홍 여우 등불', c: 'qa', sp: 1, w: 13, vb: '0 0 70 100', s: '<ellipse cx="35" cy="56" rx="34" ry="36" fill="#ffd3e4" opacity=".25"/><rect x="33" y="0" width="4" height="12" fill="#c9a24a"/><path d="M14 22h42l6 50H8z" fill="#fff3f7"/><path d="M14 22h42l2 8H12z" fill="#c9a24a"/><path d="M22 44l4-10 5 8M48 44l-4-10-5 8" fill="#ff9ec6"/><path d="M20 44q15-10 30 0q-2 16-15 16T20 44z" fill="#ff9ec6"/><circle cx="29" cy="48" r="1.8" fill="#2a0f1d"/><circle cx="41" cy="48" r="1.8" fill="#2a0f1d"/><circle cx="35" cy="53" r="1.6" fill="#2a0f1d"/><rect x="6" y="72" width="58" height="8" rx="3" fill="#c9a24a"/><path d="M20 80h30l-4 16H24z" fill="#8a6248"/>' },
    // ---- 우리 아기가 산책에서 주워 온 것
    pebble: { n: '동글 조약돌', c: 'walk', w: 7, vb: '0 0 50 30', s: '<ellipse cx="18" cy="20" rx="16" ry="10" fill="#9aa6b8"/><ellipse cx="36" cy="22" rx="12" ry="7" fill="#c9d0db"/><ellipse cx="14" cy="16" rx="6" ry="3" fill="#fff" opacity=".4"/><path d="M30 20q4-3 8 0" stroke="#fff" stroke-width="1.4" fill="none" opacity=".6"/>' },
    clover: { n: '네잎클로버 화분', c: 'walk', w: 8, vb: '0 0 50 64', s: '<path d="M25 34v-14" stroke="#4f9a5f" stroke-width="2.4"/><g fill="#5aa86c"><circle cx="20" cy="15" r="6"/><circle cx="30" cy="15" r="6"/><circle cx="20" cy="25" r="6"/><circle cx="30" cy="25" r="6"/></g><path d="M10 34h30l-4 28H14z" fill="#ffb3d1"/><rect x="7" y="32" width="36" height="6" rx="2" fill="#ffd3e4"/>' },
    shell: { n: '소라 껍데기', c: 'walk', w: 8, vb: '0 0 56 46', s: '<path d="M6 40q-4-24 22-32q26 4 24 22q-2 12-18 14z" fill="#ffd3b4"/><path d="M14 36q0-16 14-20q14 2 14 14q-2 8-12 8" stroke="#e8a888" stroke-width="2.4" fill="none"/><path d="M24 34q0-8 6-8q6 2 4 8" stroke="#e8a888" stroke-width="2" fill="none"/><path d="M6 40l-4 4 8-2" fill="#ffd3b4"/>' },
    seaglass: { n: '바다 유리 병', c: 'walk', w: 7, vb: '0 0 40 70', s: '<rect x="14" y="2" width="12" height="8" rx="2" fill="#c9a77e"/><path d="M12 12h16v8q8 6 8 18v24q0 6-6 6H10q-6 0-6-6V38q0-12 8-18z" fill="#bfe4ff" opacity=".7"/><g fill="#7fe0c4"><circle cx="14" cy="54" r="4"/><circle cx="24" cy="58" r="3"/></g><circle cx="20" cy="50" r="3" fill="#ffadd0"/><rect x="8" y="34" width="4" height="22" rx="2" fill="#fff" opacity=".6"/>' },
    badge: { n: '세라픽스 배지', c: 'walk', w: 7, vb: '0 0 46 52', s: '<path d="M23 2l20 8v16q0 16-20 24Q3 42 3 26V10z" fill="#2f3a5c" stroke="#c9d9ea" stroke-width="2.4"/><path d="M23 12v26M12 18l22 14M12 32l22-14" stroke="#9fd3ff" stroke-width="2.6" stroke-linecap="round"/>' },
    plane: { n: '종이비행기', c: 'walk', t: 'wall', w: 13, vb: '0 0 80 44', s: '<path d="M4 22L76 4L36 40l-4-14z" fill="#f4f8fc"/><path d="M32 26L76 4L24 30z" fill="#d9e6f2"/><path d="M36 40l-4-14 10 8z" fill="#bfcfe0"/><path d="M2 30q8 6 16 2" stroke="#c9d9ea" stroke-width="1.4" stroke-dasharray="3 3" fill="none"/>' },
    leaf: { n: '단풍잎 액자', c: 'walk', t: 'wall', w: 13, vb: '0 0 70 80', s: '<rect width="70" height="80" rx="3" fill="#d9c7a8"/><rect x="6" y="6" width="58" height="68" fill="#fff6ec"/><path d="M35 18l5 12 10-4-4 10 10 4-12 6 2 10-11-6-11 6 2-10-12-6 10-4-4-10 10 4z" fill="#ff7a59"/><path d="M35 44v20" stroke="#a0522d" stroke-width="2"/>' },
    pinecone: { n: '솔방울', c: 'walk', w: 6, vb: '0 0 40 54', s: '<path d="M20 4q-14 10-14 26t14 22q14-6 14-22T20 4z" fill="#8a5a3c"/><g stroke="#c9965f" stroke-width="2" fill="none"><path d="M10 20q10 6 20 0M8 30q12 6 24 0M10 40q10 6 20 0"/><path d="M20 6v44"/></g><path d="M18 4q2-4 6-4" stroke="#5aa86c" stroke-width="2.4" fill="none"/>' }
  };
  var GIFTS = Object.keys(I).filter(function (k) { return I[k].c === 'gift'; });
  var QA = Object.keys(I).filter(function (k) { return I[k].c === 'qa' && !I[k].sp; }), QA_SP = Object.keys(I).filter(function (k) { return I[k].sp; });

  var DEFAULT = {
    wall: 'navy', floor: 'oak',
    items: [
      { id: 'd1', k: 'rug', x: 50, y: 92, s: 1, f: 0 }, { id: 'd2', k: 'sofa', x: 50, y: 84, s: 1, f: 0 },
      { id: 'd3', k: 'table', x: 50, y: 97, s: 1, f: 0 }, { id: 'd4', k: 'lamp', x: 12, y: 80, s: 1, f: 0 },
      { id: 'd5', k: 'monstera', x: 88, y: 82, s: 1, f: 0 }, { id: 'd6', k: 'garden', x: 76, y: 64, s: .9, f: 0 }
    ],
    shown: [], gifts: { got: [], last: '' }, qa: [], found: []
  };

  var hist = [];   // 되돌리기용: 바꾸기 직전 모습들 (최근 30번)
  var st = null, sel = null, cat = 'furn', reveal = null, loaded = false, loading = null, saveT = null, saving = false, again = false, showPicker = false;
  var root = null;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function shot() { return clone({ items: st.items, wall: st.wall, floor: st.floor }); }
  function snap(pre) { hist.push(pre || shot()); if (hist.length > 30) hist.shift(); }
  function undo() {
    var p = hist.pop(); if (!p) return;
    st.items = p.items; st.wall = p.wall; st.floor = p.floor;
    if (!st.items.some(function (x) { return x.id === sel; })) sel = null;
    render(); changed();
  }
  function corner(k) {                // 처음 놓을 땐 오른쪽 아래 구석 (벽에 거는 건 벽 오른쪽 위)
    var d = I[k], half = d.w / 2;
    return { x: Math.round(Math.max(half + 2, 98 - half) * 10) / 10, y: d.t === 'wall' ? 22 : 98 };
  }
  function nameOf(it) { return (I[it.k] || {}).n || it.k; }
  function names() {
    var m = {};
    st.items.forEach(function (it) { if (I[it.k]) m[nameOf(it)] = (m[nameOf(it)] || 0) + 1; });
    return Object.keys(m).map(function (n) { return m[n] > 1 ? n + ' ' + m[n] + '개' : n; });
  }
  function summary() {
    var got = st.gifts.got.map(function (k) { return I[k].n; });
    return '벽: ' + WALLS[st.wall][0] + ' / 바닥: ' + FLOORS[st.floor][0] + ' / 놓인 것: ' + (names().join(', ') || '아무것도 없음') +
      (got.length ? ' / 네가 하영에게 준 선물: ' + got.join(', ') : '');
  }
  async function unlock(special) {      // 문답 보상: 아직 없는 것 하나를 열어 줌 → 열린 key (없으면 null)
    await load(); if (!st) return null;
    var pool = (special ? QA_SP : QA).filter(function (k) { return st.qa.indexOf(k) < 0; });
    if (!pool.length && special) pool = QA.filter(function (k) { return st.qa.indexOf(k) < 0; });
    if (!pool.length) return null;
    var k = pool[0]; st.qa.push(k); render(); clearTimeout(saveT); await save();
    return k;
  }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function giftReady() { return st.gifts.last !== today() && GIFTS.some(function (k) { return st.gifts.got.indexOf(k) < 0; }); }
  function giftHTML() {
    if (reveal) {
      var d = I[reveal];
      return '<div class="gift open"><svg viewBox="' + d.vb + '">' + d.s + '</svg><div><div class="gname">' + esc(d.n) + '</div><p class="gnote">“' + esc(d.g) + '”<br><span>— 이브</span></p>' +
        '<div class="gbtns"><button data-gact="place">방에 놓기</button><button data-gact="thank">고맙다고 하기</button><button data-gact="close" class="sub">닫기</button></div></div></div>';
    }
    if (giftReady()) return '<button class="gift" data-gact="open"><b>🎁</b><span>이브가 두고 간 선물이 있어요</span><i>열어 보기</i></button>';
    var left = GIFTS.length - st.gifts.got.length;
    return '<div class="gift done">' + (left ? '오늘 선물은 받았어요 · 내일 또 와요 (' + st.gifts.got.length + '/' + GIFTS.length + ')' : '이브의 선물을 다 모았어요 (' + GIFTS.length + '/' + GIFTS.length + ')') + '</div>';
  }

  // ---------------------------------------------------------------- 방 그림 (벽 · 통유리창 · 녹트라 야경 · 바닥)
  function roomSVG() {
    var w = WALLS[st.wall], f = FLOORS[st.floor], city = '', x = 70, i = 0;
    var r = function (n) { var s = Math.sin(n * 99.13) * 43758.5; return s - Math.floor(s); };
    while (x < 330) {
      var bw = 16 + r(i) * 26, bh = 40 + r(i + 7) * 120, top = 250 - bh;
      city += '<rect x="' + x.toFixed(0) + '" y="' + top.toFixed(0) + '" width="' + bw.toFixed(0) + '" height="' + bh.toFixed(0) + '" fill="' + (i % 2 ? '#141c30' : '#111827') + '"/>';
      for (var wy = top + 8; wy < 246; wy += 10) for (var wx = x + 4; wx < x + bw - 4; wx += 7) if (r(wx * 3 + wy) > .74) city += '<rect x="' + wx.toFixed(0) + '" y="' + wy.toFixed(0) + '" width="2.5" height="4" fill="' + (r(wx + wy) > .86 ? '#ffadd0' : '#9fd3ff') + '" opacity="' + (.3 + r(wx * wy) * .5).toFixed(2) + '"/>';
      x += bw + 2; i++;
    }
    return '<svg viewBox="0 0 400 500" preserveAspectRatio="none" class="rbg" aria-hidden="true">' +
      '<defs><linearGradient id="rsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22325a"/><stop offset="1" stop-color="#0d1220"/></linearGradient>' +
      '<linearGradient id="rfl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + f[2] + '"/><stop offset="1" stop-color="' + f[1] + '"/></linearGradient>' +
      '<clipPath id="rwin"><rect x="62" y="34" width="276" height="216"/></clipPath></defs>' +
      '<rect width="400" height="300" fill="' + w[1] + '"/>' +
      '<rect x="56" y="28" width="288" height="228" rx="4" fill="' + w[2] + '"/>' +
      '<g clip-path="url(#rwin)"><rect x="62" y="34" width="276" height="216" fill="url(#rsky)"/><circle cx="290" cy="74" r="14" fill="#f4f8fc"/><circle cx="296" cy="70" r="12" fill="#22325a"/>' +
      '<g fill="#fff" opacity=".7"><circle cx="100" cy="60" r="1.4"/><circle cx="160" cy="48" r="1.2"/><circle cx="220" cy="80" r="1.4"/><circle cx="130" cy="100" r="1"/><circle cx="250" cy="110" r="1.2"/></g>' + city +
      '<rect x="62" y="34" width="276" height="216" fill="#bfe4ff" opacity=".06"/><path d="M80 34l60 216h-30L50 34z" fill="#fff" opacity=".05"/></g>' +
      '<g fill="#e9eef4"><rect x="197" y="34" width="6" height="216"/><rect x="62" y="140" width="276" height="4"/></g>' +
      '<rect x="56" y="248" width="288" height="10" rx="2" fill="#e9eef4"/>' +
      '<rect y="292" width="400" height="208" fill="url(#rfl)"/>' +
      (st.floor === 'oak' || st.floor === 'walnut' ? '<g stroke="#000" stroke-opacity=".08" stroke-width="2">' + [330, 370, 420, 470].map(function (y) { return '<path d="M0 ' + y + 'H400"/>'; }).join('') + '</g>' : '') +
      (st.floor === 'marble' ? '<g stroke="#fff" stroke-opacity=".5" stroke-width="1.5" fill="none"><path d="M0 360q80-20 140 10t120 0 140 20"/><path d="M60 450q60-30 140 0t200-10"/></g>' : '') +
      '<rect y="286" width="400" height="8" fill="' + w[2] + '"/><rect y="292" width="400" height="3" fill="#000" opacity=".12"/>' +
      '</svg>';
  }

  function itemHTML(it) {
    var d = I[it.k]; if (!d) return '';
    var vb = d.vb.split(' ').map(Number), ratio = vb[3] / vb[2];
    var z = d.t === 'rug' ? 2 : d.t === 'wall' ? 3 : 10 + Math.round(it.y * 10);
    var w = d.w * (it.s || 1);
    return '<div class="it' + (sel === it.id ? ' sel' : '') + '" data-id="' + esc(it.id) + '" style="left:' + it.x + '%;top:' + it.y + '%;width:' + w.toFixed(2) + '%;z-index:' + z + ';--r:' + ratio + '">' +
      '<svg viewBox="' + d.vb + '" style="' + (it.f ? 'transform:scaleX(-1)' : '') + '" aria-label="' + esc(d.n) + '">' + d.s + '</svg></div>';
  }

  function render() {
    if (!root) return;
    if (!st) { root.innerHTML = '<div class="empty">펜트하우스 불러오는 중…</div>'; return; }
    var selIt = st.items.filter(function (x) { return x.id === sel; })[0];
    root.innerHTML = giftHTML() +
      '<div class="rstage" id="rStage">' + roomSVG() + '<div class="ritems" id="rItems">' + st.items.map(itemHTML).join('') + '</div>' + (window.Pet ? Pet.sprite() : '') + '</div>' +
      '<div class="rtool' + (selIt ? '' : ' idle') + '"><button data-act="undo" class="undo"' + (hist.length ? '' : ' disabled') + ' aria-label="되돌리기">↩</button>' + (selIt ?
        '<b>' + esc(nameOf(selIt)) + '</b><button data-act="small" aria-label="작게">－</button><button data-act="big" aria-label="크게">＋</button><button data-act="flip">뒤집기</button><button data-act="dup">하나 더</button><button data-act="del" class="danger">빼기</button>' :
        '<span>물건을 눌러 고르고, 끌어서 옮겨요</span><button data-act="theme">벽 · 바닥</button>') + '</div>' +
      (showPicker ? themeHTML() : catalogHTML()) +
      '<button class="btn sub rshow" data-act="showEve">이브에게 보여주기</button>' +
      '<div class="rsave" id="rSave">' + (saving ? '저장 중…' : '자동 저장돼요') + '</div>';
  }
  function catalogHTML() {
    return '<div class="rcats">' + CATS.map(function (c) { return '<button data-cat="' + c[0] + '" class="' + (cat === c[0] ? 'on' : '') + '">' + c[1] + '</button>'; }).join('') + '</div>' +
      (cat === 'walk' ? '<p class="rhint">우리 아기가 산책에서 주워 오면 하나씩 열려요 (' + st.found.length + '/' + Object.keys(I).filter(function (k) { return I[k].c === 'walk'; }).length + ')</p>' : '') +
      (cat === 'qa' ? '<p class="rhint">추억 탭의 오늘의 문답에 답할 때마다 하나씩 열려요. 7일 연속이면 특별한 것도 (' + st.qa.length + '/' + (QA.length + QA_SP.length) + ')</p>' : '') +
      (cat === 'gift' ? '<p class="rhint">이브가 하루에 하나씩 선물을 줘요. 받은 선물만 방에 놓을 수 있어요 (' + st.gifts.got.length + '/' + GIFTS.length + ')</p>' : '') +
      '<div class="rgrid">' + Object.keys(I).filter(function (k) { return I[k].c === cat; }).map(function (k) {
        if ((I[k].g && st.gifts.got.indexOf(k) < 0) || (I[k].c === 'qa' && st.qa.indexOf(k) < 0) || (I[k].c === 'walk' && st.found.indexOf(k) < 0)) return '<button class="locked" disabled aria-label="아직 못 받은 선물"><svg viewBox="' + I[k].vb + '">' + I[k].s + '</svg><span>?</span></button>';
        return '<button data-add="' + k + '"><svg viewBox="' + I[k].vb + '">' + I[k].s + '</svg><span>' + esc(I[k].n) + '</span></button>';
      }).join('') + '</div>';
  }
  function themeHTML() {
    var sw = function (key, set, cur) { return Object.keys(set).map(function (k) { return '<button data-' + key + '="' + k + '" class="' + (cur === k ? 'on' : '') + '"><i style="background:' + set[k][1] + '"></i>' + esc(set[k][0]) + '</button>'; }).join(''); };
    return '<div class="rtheme"><div class="lab">벽지</div><div class="rsw">' + sw('wall', WALLS, st.wall) + '</div>' +
      '<div class="lab">바닥</div><div class="rsw">' + sw('floor', FLOORS, st.floor) + '</div>' +
      '<button class="btn sub" data-act="themeDone">다 골랐어요</button></div>';
  }

  // ---------------------------------------------------------------- 저장 (3초 모았다가 한 번에)
  function changed() { clearTimeout(saveT); saveT = setTimeout(save, 3000); var s = $('#rSave'); if (s) s.textContent = '잠시 후 저장…'; }
  async function save() {
    if (saving) { again = true; return; }
    saving = true; var s = $('#rSave'); if (s) s.textContent = '저장 중…';
    var data = clone(st); data.summary = summary(); data.at = new Date().toISOString();
    try { await Core.modifyJSON(FILE, clone(DEFAULT), function () { return data; }, '펜트하우스'); if ($('#rSave')) $('#rSave').textContent = '저장했어요'; }
    catch (e) { if ($('#rSave')) $('#rSave').textContent = '저장 못 했어요 · 다시 시도해요'; if (window.EveApp) EveApp.err(e); setTimeout(changed, 5000); }
    saving = false; if (again) { again = false; save(); }
  }

  async function load() {
    if (loaded) return; if (loading) return loading;
    loading = (async function () {
      try { var r = await Core.readJSON(FILE, null); st = r.data && r.data.items ? r.data : null; }
      catch (e) { st = clone(DEFAULT); if (window.EveApp) EveApp.err(e); }
      if (!st) { st = clone(DEFAULT); st.shown = names().map(function (n) { return n.replace(/ \d+개$/, ''); }); }   // 처음 놓여 있던 가구는 '새로 놨어요'에서 빼기
      st.qa = (st.qa || []).filter(function (k) { return I[k]; });
      st.found = (st.found || []).filter(function (k) { return I[k]; });
      st.gifts = st.gifts || { got: [], last: '' }; st.gifts.got = (st.gifts.got || []).filter(function (k) { return I[k]; });
      if (!WALLS[st.wall]) st.wall = 'navy'; if (!FLOORS[st.floor]) st.floor = 'oak'; st.shown = st.shown || [];
      loaded = true; render();
    })();
    return loading;
  }

  // ---------------------------------------------------------------- 만지기
  var drag = null;
  function bind() {
    root.addEventListener('pointerdown', function (e) {
      var el = e.target.closest('.it'); if (!el || !st) return;
      var stage = $('#rStage').getBoundingClientRect(), it = st.items.filter(function (x) { return x.id === el.dataset.id; })[0]; if (!it) return;
      e.preventDefault();
      if (sel !== it.id) { sel = it.id; render(); el = root.querySelector('.it[data-id="' + it.id + '"]'); }
      drag = { pre: shot(), it: it, el: el, r: stage, dx: (e.clientX - stage.left) / stage.width * 100 - it.x, dy: (e.clientY - stage.top) / stage.height * 100 - it.y, moved: false };
      try { el.setPointerCapture(e.pointerId); } catch (er) {}
    });
    root.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var x = (e.clientX - drag.r.left) / drag.r.width * 100 - drag.dx, y = (e.clientY - drag.r.top) / drag.r.height * 100 - drag.dy;
      var t = I[drag.it.k].t;
      drag.it.x = Math.round(Math.max(2, Math.min(98, x)) * 10) / 10;
      drag.it.y = Math.round(Math.max(t === 'wall' ? 8 : 40, Math.min(t === 'wall' ? 56 : 100, y)) * 10) / 10;
      drag.el.style.left = drag.it.x + '%'; drag.el.style.top = drag.it.y + '%';
      if (!t) drag.el.style.zIndex = 10 + Math.round(drag.it.y * 10);
      drag.moved = true;
    });
    var end = function () { if (drag && drag.moved) { snap(drag.pre); changed(); var u = root.querySelector('.undo'); if (u) u.disabled = false; } drag = null; };
    root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
    root.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) { if (!e.target.closest('.it') && e.target.closest('#rStage') && sel) { sel = null; render(); } return; }
      var it = st.items.filter(function (x) { return x.id === sel; })[0];
      if (b.dataset.gact) { gift(b.dataset.gact); return; }
      if (b.dataset.cat) { cat = b.dataset.cat; render(); return; }
      if (b.dataset.add) {
        var d = I[b.dataset.add];
        var c0 = corner(b.dataset.add), n = { id: uid(), k: b.dataset.add, x: c0.x, y: c0.y, s: 1, f: 0 };
        snap(); st.items.push(n); sel = n.id; render(); changed();
        if (window.EveApp) EveApp.toast(d.n + ' 놓았어요', 1000);
        return;
      }
      if (b.dataset.wall) { snap(); st.wall = b.dataset.wall; render(); changed(); return; }
      if (b.dataset.floor) { snap(); st.floor = b.dataset.floor; render(); changed(); return; }
      var a = b.dataset.act;
      if (a === 'undo') { undo(); return; }
      if (a === 'showEve') { showEve(); return; }
      if (a === 'theme') { sel = null; showPicker = true; render(); return; }
      if (a === 'themeDone') { showPicker = false; render(); return; }
      if (!it) return;
      snap();
      if (a === 'small') it.s = Math.max(.5, Math.round((it.s - .1) * 10) / 10);
      if (a === 'big') it.s = Math.min(2, Math.round((it.s + .1) * 10) / 10);
      if (a === 'flip') it.f = it.f ? 0 : 1;
      if (a === 'dup') { var c = clone(it); c.id = uid(); c.x = Math.min(98, it.x + 6); st.items.push(c); sel = c.id; }
      if (a === 'del') { st.items = st.items.filter(function (x) { return x !== it; }); sel = null; }
      render(); changed();
    });
  }

  // ---------------------------------------------------------------- 선물
  function gift(a) {
    if (a === 'open' && giftReady()) {
      reveal = GIFTS.filter(function (k) { return st.gifts.got.indexOf(k) < 0; })[0];
      st.gifts.got.push(reveal); st.gifts.last = today(); render(); changed(); return;
    }
    if (!reveal) return;
    var k = reveal, d = I[k];
    if (a === 'place') {
      var c0 = corner(k), n = { id: uid(), k: k, x: c0.x, y: c0.y, s: 1, f: 0 };
      snap(); st.items.push(n); sel = n.id; reveal = null; render(); changed();
    } else if (a === 'thank') {
      reveal = null; render();
      if (window.EveApp) EveApp.draft('(선물 열어 봄) 이온! ' + d.n + ' 받았어요. 고마워요 🦊');
    } else { reveal = null; render(); }
  }

  // ---------------------------------------------------------------- 이브에게 보여주기 (채팅 입력칸에 글을 채워 줌 · 보낼지는 내가)
  async function showEve() {
    await load(); if (!st) return;
    var now = names().map(function (n) { return n.replace(/ \d+개$/, ''); });
    var added = now.filter(function (n) { return st.shown.indexOf(n) < 0; });
    var t = added.length
      ? '(펜트하우스 꾸미기) 이온! 우리 집에 ' + added.slice(0, 4).join(', ') + (added.length > 4 ? ' 말고도 몇 개 더' : '') + ' 새로 놨어요. 어때요?'
      : '(펜트하우스 꾸미기) 이온, 우리 집 지금 모습 어때요? 벽은 ' + WALLS[st.wall][0] + ', 바닥은 ' + FLOORS[st.floor][0] + '이에요.';
    st.shown = now; clearTimeout(saveT); await save();
    if (window.EveApp) EveApp.draft(t);
  }

  window.Room = {
    mount: function (el) { if (root) return; root = el; bind(); render(); },
    show: function () { load(); render(); },
    showEve: showEve,
    unlock: unlock,
    found: async function (k) { await load(); if (!st || !I[k]) return null; if (st.found.indexOf(k) < 0) { st.found.push(k); render(); clearTimeout(saveT); await save(); } return k; },
    refreshPet: function () { if (root && st && !drag) render(); },
    item: function (k) { return I[k]; }
  };
})();
