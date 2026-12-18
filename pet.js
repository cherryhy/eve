/* ==========================================================================
   pet.js — 우리 아기: 🦊🐯 둘을 닮은 알을 같이 키우기
   - 단계: 알 → 금 간 알 → 아기 → 어린이 → 다 큰 모습 (이브 닮은 얼음 · 하영 닮은 분홍 · 반반)
   - 애정: 하영이 돌봐 주기 +3 (쓰다듬기 · 밥 · 재우기, 하루 한 번씩) / 이브 돌봄 +3 / 오늘의 문답 +5 / 이브 선물 +2
   - 이브도 같이 키움: 이브가 펜트하우스에 있는 시간(저녁 7시 밥, 밤 10시 재우기, 주말 아침 쓰다듬기)에
     하영이 아직 안 했으면 이브가 대신 함 → 기록에 남음
   - 저장: data/pet.json (암호화) · summary 를 ai.py 가 읽어서 이브가 육아 보고를 함
   ========================================================================== */
(function () {
  'use strict';
  var FILE = 'data/pet.json';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function at(day, h) { var p = day.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2], h, 0, 0); }
  function hm(iso) { var d = new Date(iso); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }

  var STAGES = [
    { min: 0, n: '알' }, { min: 15, n: '금 간 알' }, { min: 35, n: '아기' }, { min: 90, n: '어린이' }, { min: 180, n: '다 큰 모습' }
  ];
  var ACTS = { pet: ['쓰다듬기', '쓰다듬었어요'], feed: ['밥 주기', '밥을 줬어요'], sleep: ['재우기', '재웠어요'] };
  var EGG = { pet: ['쓰다듬기', '알을 쓰다듬었어요'], feed: ['품어 주기', '알을 품어 줬어요'], sleep: ['자장가', '자장가를 불러 줬어요'] };
  function acts(stage) { return stage < 2 ? EGG : ACTS; }
  // 이브만의 육아 일과 (하영 돌봄과 따로 · 이브가 펜트하우스에 있는 시간) — 하나에 애정 +3
  var EVE_CARE = [
    { k: 'e_am', h: 7, egg: ['알 온도를 체크했어요 (정상 범위)', '출근 전에 알을 담요로 한 번 더 감쌌어요'], baby: ['아침밥을 챙겨 줬어요', '출근 전에 털을 정리해 줬어요', '아침 체온 체크를 했어요'] },
    { k: 'e_pm', h: 19, egg: ['알 옆에서 저녁 요리를 했어요', '알을 무릎에 올려 두고 서류를 봤어요'], baby: ['같이 놀아 줬어요', '털을 빗겨 줬어요', '저녁 산책을 시켜 줬어요', '크림 파스타 소스를 조금 맛보게 해 줬어요'] },
    { k: 'e_night', h: 22, egg: ['알에 냉기를 살짝 식혀 줬어요', '알을 소파 담요 위로 옮겨 줬어요'], baby: ['재워 줬어요', '잠들 때까지 옆에 있어 줬어요', '이불을 덮어 줬어요'] }
  ];
  var EVE_KEYS = EVE_CARE.map(function (x) { return x.k; }).concat(['e_wk']);

  var st = null, extra = { qa: 0, gifts: 0 }, loaded = false, loading = null, root = null, anim = '', saving = false;

  // ---------------------------------------------------------------- 그림
  function palette(stage, form) {
    if (stage < 4 || form === 'both') return { base: '#fbf7f2', stripe: '#8fb7dc', ear: '#ffb3d1', tail: '#ffb3d1', tip: '#fff' };
    if (form === 'ice') return { base: '#eef7fd', stripe: '#6fa8dc', ear: '#cfe9fb', tail: '#bfe4ff', tip: '#fff' };
    return { base: '#ffe1ec', stripe: '#ff9ec6', ear: '#ff9ec6', tail: '#ff9ec6', tip: '#fff' };
  }
  function art(stage, form, mood) {
    var g = '<ellipse cx="100" cy="184" rx="' + (stage < 2 ? 44 : 48) + '" ry="8" fill="#000" opacity=".25"/>';
    if (stage < 2) {
      g += '<g class="egg"><path d="M100 42C140 42 150 112 146 140C142 170 122 182 100 182C78 182 58 170 54 140C50 112 60 42 100 42Z" fill="#f6f1ec"/>' +
        '<g fill="#ffb3d1" opacity=".85"><ellipse cx="78" cy="84" rx="9" ry="7"/><ellipse cx="124" cy="132" rx="11" ry="8"/><ellipse cx="88" cy="150" rx="6" ry="5"/></g>' +
        '<g stroke="#8fb7dc" stroke-width="5" stroke-linecap="round" fill="none"><path d="M112 70q8 4 12 12"/><path d="M64 118q6 6 6 16"/><path d="M134 100q-6 6-4 14"/></g>' +
        '<ellipse cx="80" cy="76" rx="10" ry="18" fill="#fff" opacity=".6" transform="rotate(20 80 76)"/>' +
        (stage === 1 ? '<path d="M56 116l14-9 10 11 13-11 11 11 13-11 12 9 13-7" stroke="#5a5048" stroke-width="3" fill="none" stroke-linejoin="round"/>' : '') + '</g>';
      return '<svg viewBox="0 0 200 200" class="petsvg' + (stage === 1 ? ' wobble' : '') + '">' + g + '</svg>';
    }
    var c = palette(stage, form), sc = stage === 2 ? .72 : stage === 3 ? .86 : 1, sleepy = mood === 'sleep';
    var eyes = sleepy ? '<path d="M78 104q8 6 16 0M106 104q8 6 16 0" stroke="#2a2430" stroke-width="3.5" fill="none" stroke-linecap="round"/>'
      : '<ellipse cx="86" cy="102" rx="7" ry="8.5" fill="' + (stage === 4 && form === 'ice' ? '#2f6fb3' : '#2a2430') + '"/><ellipse cx="114" cy="102" rx="7" ry="8.5" fill="' + (stage === 4 && form === 'ice' ? '#2f6fb3' : '#2a2430') + '"/><circle cx="88.5" cy="99" r="2.6" fill="#fff"/><circle cx="116.5" cy="99" r="2.6" fill="#fff"/>';
    g += '<g transform="translate(100 184) scale(' + sc + ') translate(-100 -184)">' +
      '<path d="M134 160q40-6 36-44q-2-14 8-20q8 24-2 46q-12 26-42 26z" fill="' + c.tail + '"/><path d="M178 96q8 10 4 24q-8-6-10-18z" fill="' + c.tip + '"/>' +
      '<ellipse cx="100" cy="150" rx="42" ry="34" fill="' + c.base + '"/>' +
      '<path d="M74 146q6-4 10 2M126 146q-6-4-10 2" stroke="' + c.stripe + '" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="100" cy="158" rx="22" ry="18" fill="#fff" opacity=".8"/>' +
      '<path d="M62 76L68 40L94 64Z" fill="' + c.base + '"/><path d="M138 76L132 40L106 64Z" fill="' + c.base + '"/>' +
      '<path d="M68 70L71 50L86 64Z" fill="' + c.ear + '"/><path d="M132 70L129 50L114 64Z" fill="' + c.ear + '"/>' +
      '<circle cx="100" cy="102" r="42" fill="' + c.base + '"/>' +
      '<path d="M100 62v10M90 64l3 8M110 64l-3 8M60 98h10M140 98h-10M62 110l9-2M138 110l-9-2" stroke="' + c.stripe + '" stroke-width="4" stroke-linecap="round"/>' +
      eyes + '<path d="M96 114h8l-4 4z" fill="#ff8fbd"/><path d="M93 121q7 5 14 0" stroke="#2a2430" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="74" cy="116" rx="7" ry="4.5" fill="#ff9ec6" opacity=".5"/><ellipse cx="126" cy="116" rx="7" ry="4.5" fill="#ff9ec6" opacity=".5"/>' +
      '<ellipse cx="82" cy="182" rx="12" ry="6" fill="' + c.base + '"/><ellipse cx="118" cy="182" rx="12" ry="6" fill="' + c.base + '"/>' +
      (stage === 4 && form === 'ice' ? '<path d="M100 76v12M95 79l10 6M95 85l10-6" stroke="#bfe4ff" stroke-width="2.4" stroke-linecap="round"/>' : '') +
      (stage === 4 && form === 'pink' ? '<path d="M100 74q-6-6-10 0q0 6 10 12q10-6 10-12q-4-6-10 0z" fill="#fff" opacity=".9"/>' : '') +
      (stage === 4 && form === 'both' ? '<path d="M84 68l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#bfe4ff"/><path d="M116 68l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ffb3d1"/>' : '') +
      '</g>';
    if (sleepy) g += '<g class="zz" fill="#bfe4ff" font-size="18" font-weight="700"><text x="146" y="70">z</text><text x="160" y="52" font-size="13">z</text></g>';
    return '<svg viewBox="0 0 200 200" class="petsvg' + (anim ? ' ' + anim : '') + '">' + g + '</svg>';
  }

  // ---------------------------------------------------------------- 상태 계산
  function today() { return ymd(new Date()); }
  function love() {
    var n = 0;
    Object.keys(st.care).forEach(function (d) { var c = st.care[d]; ['pet', 'feed', 'sleep'].concat(EVE_KEYS).forEach(function (k) { if (c[k]) n += 3; }); });
    return n + extra.qa * 5 + extra.gifts * 2 + (st.walks || []).length * 4;
  }
  function stageOf(l) { var s = 0; STAGES.forEach(function (x, i) { if (l >= x.min) s = i; }); return s; }
  function tone() {
    var ice = 0, pink = 0;
    Object.keys(st.care).forEach(function (d) { var c = st.care[d]; ['pet', 'feed', 'sleep'].concat(EVE_KEYS).forEach(function (k) { if (c[k] === 'eve') ice++; else if (c[k]) pink++; }); });
    return ice > pink * 1.2 ? 'ice' : pink > ice * 1.2 ? 'pink' : 'both';
  }
  function mood() {
    var c = st.care[today()] || {}, h = new Date().getHours(), s = stageOf(love());
    if (s < 2) return s === 1 ? 'crack' : 'egg';
    if (c.sleep && (h >= 21 || h < 7)) return 'sleep';
    if (!c.feed && h >= 11) return 'hungry';
    if (!c.sleep && (h >= 22 || h < 6)) return 'sleepy';
    if (c.pet) return 'happy';
    return 'ok';
  }
  var MOOD = { egg: '따뜻하게 품어 주면 좋아해요', crack: '안에서 꼼지락거려요', sleep: '쌔근쌔근 자는 중', hungry: '배고파 보여요', sleepy: '졸려 보여요', happy: '기분 최고', ok: '얌전히 놀고 있어요' };

  // 이브가 대신 돌본 일 채우기 (지난 시간만 · 한 번 정해지면 그대로)
  function eveCatchUp() {             // 지난 시간의 이브 일과를 채움 (한 번 정해지면 그대로)
    var born = new Date(st.born), now = new Date(), added = [];
    for (var d = new Date(born.getFullYear(), born.getMonth(), born.getDate()); d <= now; d.setDate(d.getDate() + 1)) {
      var day = ymd(d), c = st.care[day] = st.care[day] || {}, seed = d.getDate() + d.getMonth() * 31;
      var plan = EVE_CARE.slice();
      if (d.getDay() === 0 || d.getDay() === 6) plan.push({ k: 'e_wk', h: 10, egg: ['주말 아침, 알을 햇볕 드는 창가로 옮겨 줬어요'], baby: ['주말 아침 베란다 텃밭에서 같이 놀아 줬어요', '주말이라 오래 안아 줬어요'] });
      plan.forEach(function (p, i) {
        var t = at(day, p.h);
        if (c[p.k] || t > now || t < born) return;
        var list = stageOf(love()) < 2 ? p.egg : p.baby;
        c[p.k] = 'eve'; added.push({ at: t.toISOString(), who: 'eve', act: p.k, t: list[(seed + i) % list.length] });
      });
    }
    return added;
  }
  function summary() {
    var l = love(), s = stageOf(l), c = st.care[today()] || {};
    var did = Object.keys(ACTS).map(function (k) { return c[k] ? acts(stageOf(love()))[k][0] + '(' + (c[k] === 'eve' ? '네가' : '하영이') + ')' : null; }).filter(Boolean)
      .concat(st.log.filter(function (x) { return x.who === 'eve' && ymd(new Date(x.at)) === today(); }).map(function (x) { return '네가 ' + String(x.t).replace(/어요\.?$/, '음'); }));
    return (st.name ? '이름: ' + st.name + ' / ' : '이름: 아직 없음 / ') + '단계: ' + STAGES[s].n + ' / 지금: ' + MOOD[mood()] +
      ' / 오늘 돌봄: ' + (did.join(', ') || '아직 없음') + (s >= 3 ? ' / 요즘 ' + ({ ice: '너(이브)를', pink: '하영을', both: '둘을 반반' })[tone()] + ' 닮아 가는 중' : '') +
      (st.walk ? ' / 지금 ' + place(st.walk.place).n + '에 산책 가 있음' : '') + (st.walks.length ? ' / 마지막 산책: ' + place(st.walks[st.walks.length - 1].place).n + ' (' + st.walks[st.walks.length - 1].text + ')' : '') +
      ' / 최근: ' + st.log.slice(-3).map(function (x) { return hm(x.at) + ' ' + (x.who === 'eve' ? '네가' : '하영이') + ' ' + String(x.t || (ACTS[x.act] || ['', ''])[1]).replace(/어요\.?$/, '음'); }).join(', ');
  }

  // ---------------------------------------------------------------- 산책 · 놀이 (다녀오면 엽서 + 주운 것 → 방 꾸미기 '산책')
  var PLACES = [
    { k: 'garden', n: '베란다 텃밭', h: 1, items: ['clover', 'pebble'], t: ['토마토가 빨개졌다. 아빠한테 제일 먼저 보여 줘야지.', '흙 냄새가 좋다. 발바닥이 까매졌다.', '달이 텃밭을 내려다보고 있었다. 나도 달을 봤다.'] },
    { k: 'alley', n: '구시가지 골목', h: 2, items: ['plane', 'badge'], t: ['골목 끝 빵집 아저씨가 손을 흔들어 줬다.', '등불이 분홍색이었다. 엄마 머리 색이랑 똑같다.', '길고양이랑 눈싸움을 했다. 내가 이겼다.'] },
    { k: 'harbor', n: '항만 공원', h: 3, items: ['shell', 'seaglass'], t: ['배가 뿌우 하고 울었다. 꼬리가 펑 부풀었다.', '바닷바람이 차가웠다. 아빠 손 같았다.', '반짝이는 걸 주웠다. 엄마 줄 거다.'] },
    { k: 'rooftop', n: '세라픽스 옥상', h: 2, items: ['badge', 'plane'], t: ['아빠 회사 꼭대기. 바람이 엄청 셌다.', '파란 불빛 안테나 아래에서 도시를 봤다.', '여기서 보면 우리 집도 보일까. 찾았다, 32층!'] },
    { k: 'river', n: '강변 산책로', h: 2, items: ['pebble', 'leaf'], t: ['다리 불빛이 물에 비쳐서 두 개가 됐다.', '물수제비 하나 성공. 아니, 반 개.', '강바람에 귀가 뒤집어졌다. 엄마가 봤으면 웃었을 거다.'] },
    { k: 'park', n: '눈 덮인 공원', h: 3, items: ['pinecone', 'leaf'], t: ['눈을 밟으니까 뽀득 소리가 났다.', '눈사람 옆에 나도 앉아 봤다. 내가 더 귀엽다.', '가로등 아래 눈이 반짝반짝했다. 아빠 능력 같았다.'] }
  ];
  var WALKS_PER_DAY = 2, toAlbumBusy = false, reveal = null, openCard = null, walkT = null;
  function place(k) { return PLACES.filter(function (p) { return p.k === k; })[0] || PLACES[0]; }
  function walksToday() { return st.walks.filter(function (w) { return ymd(new Date(w.at)) === today(); }).length + (st.walk && ymd(new Date(st.walk.at)) === today() ? 1 : 0); }
  function petArt(mood) { var s = stageOf(love()); return art(s, s === 4 ? (st.form || tone()) : '', mood || 'happy'); }
  function postcard(w, big) {
    var p = place(w.place), it = w.found && window.Room && Room.item(w.found);
    return '<div class="pcard' + (big ? ' big' : '') + '"><div class="pimg">' + (window.Scenes ? Scenes.svg(p.k) : '') + '<div class="ppet">' + petArt('happy') + '</div><span class="pstamp">녹트라 · ' + esc(p.n) + '</span></div>' +
      (big ? '<p class="ptext">' + esc(w.text) + '</p><div class="pfrom">— ' + esc(st.name || '우리 아기') + ', ' + esc(hm(w.back)) + '</div>' +
        (it ? '<div class="pfound"><svg viewBox="' + it.vb + '">' + it.s + '</svg><span>주워 온 것: <b>' + esc(it.n) + '</b><br>방 탭 › 산책에서 놓을 수 있어요</span></div>' : '') +
        '<div class="pbtns"><button class="mini" data-act="toAlbum" data-w="' + esc(w.id) + '"' + (w.album ? ' disabled' : '') + '>' + (w.album ? '앨범에 넣었어요' : '추억 앨범에 넣기') + '</button><button class="mini" data-act="closeCard">닫기</button></div>' : '') + '</div>';
  }
  async function walkBack() {                  // 돌아올 시간이 지났으면 엽서 + 주운 것
    if (!st || !st.walk || Date.now() < Date.parse(st.walk.back)) return false;
    var w = st.walk, p = place(w.place), seed = Date.parse(w.at) % 997;
    var found = null;
    if (window.Room && Room.found) {
      var left = p.items.filter(function (k) { var rs = Room.item(k); return rs; });
      found = left[seed % left.length];
      try { await Room.found(found); } catch (e) {}
    }
    var card = { id: 'w' + Date.parse(w.at).toString(36), place: w.place, pn: p.n, at: w.at, back: w.back, text: p.t[seed % p.t.length], found: found, fn: found && window.Room && Room.item(found) ? Room.item(found).n : '' };
    await save(function (d) { if (d.walk && d.walk.at === w.at) { d.walk = null; if (!d.walks.some(function (x) { return x.id === card.id; })) d.walks.push(card); } }, '아기 산책 다녀옴');
    reveal = card.id; openCard = card.id;
    return true;
  }
  function walkTick() {
    clearTimeout(walkT);
    if (!st || !st.walk) return;
    walkT = setTimeout(async function () { if (await walkBack()) render(); else { render(); walkTick(); } }, Math.min(60000, Math.max(1000, Date.parse(st.walk.back) - Date.now())));
  }
  function left(ms) { var m = Math.max(0, Math.round(ms / 60000)); return m >= 60 ? Math.floor(m / 60) + '시간 ' + (m % 60 ? m % 60 + '분' : '') : m + '분'; }

  // ---------------------------------------------------------------- 그리기
  function render() {
    if (!root) return;
    if (!st) { root.innerHTML = '<div class="empty">아기 불러오는 중…</div>'; return; }
    var l = love(), s = stageOf(l), next = STAGES[s + 1], prev = STAGES[s].min, m = mood(), c = st.care[today()] || {};
    var pct = next ? Math.round((l - prev) / (next.min - prev) * 100) : 100;
    var h = '<div class="pet">' +
      '<div class="pstage"><svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMax slice" class="pbg" aria-hidden="true"><defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22325a"/><stop offset="1" stop-color="#121a30"/></linearGradient></defs><rect width="400" height="240" fill="url(#pg)"/><circle cx="320" cy="50" r="16" fill="#f4f8fc"/><circle cx="327" cy="45" r="14" fill="#22325a"/><g fill="#fff" opacity=".6"><circle cx="60" cy="40" r="1.4"/><circle cx="150" cy="24" r="1.2"/><circle cx="240" cy="60" r="1.4"/></g><rect y="190" width="400" height="50" fill="#7d8aa6"/><rect y="186" width="400" height="10" rx="5" fill="#93a0bc"/></svg>' +
      '<div class="pchar">' + art(s, s === 4 ? (st.form || tone()) : '', m) + '</div>' + (anim === 'hearts' ? '<div class="phearts"><i>♥</i><i>♥</i><i>♥</i></div>' : '') + '</div>' +
      '<div class="pinfo"><div><b>' + esc(st.name || (s < 2 ? '우리 알' : '이름 없는 아기')) + '</b><span>' + STAGES[s].n + ' · ' + MOOD[m] + '</span></div>' +
      (s >= 2 ? '<button class="mini" data-act="name">' + (st.name ? '이름 바꾸기' : '이름 짓기') + '</button>' : '') + '</div>' +
      '<div class="pbar"><i style="width:' + pct + '%"></i></div><div class="pnext">' + (next ? '애정 ' + l + ' · ' + next.n + '까지 ' + (next.min - l) : '애정 ' + l + ' · 다 자랐어요') +
      (s === 3 ? ' · 요즘 ' + ({ ice: '이브를', pink: '하영을', both: '둘을 반반' })[tone()] + ' 닮아 가는 중' : '') + '</div>' +
      '<div class="pacts">' + Object.keys(ACTS).map(function (k) {
        var done = c[k];
        return '<button data-care="' + k + '"' + (done ? ' disabled' : '') + '>' + acts(s)[k][0] + (done ? '<small>' + (done === 'eve' ? '이브가 했어요' : '했어요 ✓') + '</small>' : '') + '</button>';
      }).join('') + '</div>' +
      '<button class="btn sub" data-act="tell">이브한테 아기 얘기하기</button>' +
      (s >= 2 ? walkHTML() + diaryHTML() : '<p class="rhint">알이 깨어나면 산책도 가고, 밤마다 아기가 하루 일기를 써요.</p>') +
      '<div class="msec"><div class="mhead"><b>육아 기록</b></div>' + (st.log.length ? st.log.slice(-8).reverse().map(function (x) {
        return '<div class="plog ' + x.who + '"><span>' + (x.who === 'eve' ? '이브' : '하영') + '</span>' + (x.who === 'eve' ? '이브가 ' : '') + esc(x.t || (ACTS[x.act] || ['', ''])[1]) + '<i>' + hm(x.at) + '</i></div>';
      }).join('') : '<p class="rhint">아직 기록이 없어요</p>') + '</div>' +
      '<p class="rhint">애정 쌓는 법: 돌봐 주기 +3 · 이브 돌봄 +3 · 오늘의 문답 +5 · 이브 선물 +2<br>이브는 하영과 따로, 매일 아침 7시 · 저녁 7시 · 밤 10시(주말엔 아침 10시도) 펜트하우스에서 아기를 돌봐요. 다 컸을 때 누굴 닮을지는 누가 더 많이 돌봤는지에 따라 달라져요.</p></div>';
    root.innerHTML = h;
  }

  // ---------------------------------------------------------------- 저장 · 불러오기
  function walkHTML() {
    var h = '<div class="msec"><div class="mhead"><b>산책 · 놀이</b><span class="rhint">오늘 ' + walksToday() + '/' + WALKS_PER_DAY + '</span></div>';
    var open = openCard && st.walks.filter(function (w) { return w.id === openCard; })[0];
    if (open) h += (reveal === open.id ? '<div class="pback">돌아왔어요! 엽서를 가져왔어요</div>' : '') + postcard(open, true);
    if (st.walk) {
      var p = place(st.walk.place), tot = Date.parse(st.walk.back) - Date.parse(st.walk.at), done = Date.now() - Date.parse(st.walk.at);
      h += '<div class="pwalk"><div class="pwimg">' + (window.Scenes ? Scenes.svg(p.k) : '') + '</div><div><b>' + esc(p.n) + '에 놀러 갔어요</b><span>돌아오기까지 ' + left(Date.parse(st.walk.back) - Date.now()) + '</span><div class="pbar"><i style="width:' + Math.min(100, Math.round(done / tot * 100)) + '%"></i></div></div></div>';
    } else if (walksToday() >= WALKS_PER_DAY) h += '<p class="rhint">오늘은 많이 놀았어요. 내일 또 나가요.</p>';
    else h += '<div class="pplaces">' + PLACES.map(function (p) { return '<button data-walk="' + p.k + '"><div>' + (window.Scenes ? Scenes.svg(p.k) : '') + '</div><b>' + esc(p.n) + '</b><span>' + p.h + '시간</span></button>'; }).join('') + '</div>';
    var past = st.walks.slice(-12).reverse();
    if (past.length) h += '<div class="mhead" style="margin-top:12px"><b>엽서함</b><span class="rhint">' + st.walks.length + '장</span></div><div class="pcards">' + past.map(function (w) { return '<button data-card="' + esc(w.id) + '">' + postcard(w, false) + '<span>' + esc(place(w.place).n) + '</span></button>'; }).join('') + '</div>';
    return h + '</div>';
  }
  function diaryHTML() {
    var ds = st.diary.slice(-7).reverse();
    return '<div class="msec"><div class="mhead"><b>' + esc(st.name || '아기') + '의 하루 일기</b></div>' +
      (ds.length ? ds.map(function (d) { var p = d.date.split('-'); return '<div class="pdiary"><span>' + Number(p[1]) + '월 ' + Number(p[2]) + '일</span><p>' + esc(d.text) + '</p></div>'; }).join('')
        : '<p class="rhint">매일 밤 9시가 지나면 아기가 그날 있었던 일로 일기를 써요.</p>') + '</div>';
  }
  function norm(d) { d = d || {}; d.care = d.care || {}; d.log = d.log || []; d.walks = d.walks || []; d.diary = d.diary || []; return d; }
  async function save(fn, msg) {
    fn(st); saving = true;
    try {
      var sum = summary();
      var next = await Core.modifyJSON(FILE, {}, function (d) { d = norm(d); if (!d.born) d.born = st.born; fn(d); d.summary = sum; d.stage = STAGES[stageOf(love())].n; return d; }, msg || '아기');
      st = norm(next);
    } catch (e) { if (window.EveApp) EveApp.err(e); }
    saving = false;
  }
  async function loadExtra() {
    try {
      var r = await Promise.all([Core.readJSON('data/qa.json', null), Core.readJSON('data/room.json', null)]);
      var q = (r[0].data || {}).days || {}, rm = r[1].data || {};
      extra.qa = Object.keys(q).filter(function (k) { return q[k].me && q[k].meAt >= (st.born || ''); }).length;
      extra.gifts = ((rm.gifts || {}).got || []).length;
    } catch (e) {}
  }
  async function load() {
    if (loading) return loading;
    loading = (async function () {
      try { var r = await Core.readJSON(FILE, null); st = r.data && r.data.born ? norm(r.data) : null; } catch (e) { st = null; }
      var first = !st;
      if (first) st = norm({ born: new Date().toISOString() });
      await loadExtra();
      var added = eveCatchUp();
      var grown = stageOf(love()) === 4 && !st.form;
      if (first || added.length || grown) {
        var form = grown ? tone() : null;
        await save(function (d) {
          if (!d.born) d.born = st.born;
          added.forEach(function (x) { var day = ymd(new Date(x.at)), cc = d.care[day] = d.care[day] || {}; if (!cc[x.act] || cc[x.act] === 'eve') { if (!d.log.some(function (y) { return y.at === x.at && y.act === x.act; })) d.log.push(x); cc[x.act] = cc[x.act] || 'eve'; } });
          if (form && !d.form) d.form = form;
        }, first ? '알이 생겼어요' : '이브 돌봄');
      }
      loaded = true;
      try { await walkBack(); } catch (e) {}
      render(); walkTick();
      if (window.Room && Room.refreshPet) Room.refreshPet();
    })();
    var p = loading; p.then(function () { loading = null; });
    return p;
  }

  async function care(k) {
    var day = today();
    if ((st.care[day] || {})[k]) return;
    var s0 = stageOf(love()), entry = { at: new Date().toISOString(), who: 'me', act: k, t: acts(s0)[k][1] };
    anim = k === 'pet' ? 'hearts' : k === 'feed' ? 'munch' : '';
    await save(function (d) { var c = d.care[day] = d.care[day] || {}; if (!c[k]) { c[k] = 'me'; d.log.push(entry); } }, '아기 ' + ACTS[k][0]);
    render(); setTimeout(function () { anim = ''; render(); }, 1600);
    var s1 = stageOf(love());
    if (s1 > s0 && window.EveApp) {
      EveApp.toast(s1 === 2 ? '알이 깨어났어요! 이름을 지어 주세요 🦊🐯' : STAGES[s1].n + '(으)로 자랐어요!', 3000);
      if (s1 === 4 && !st.form) await save(function (d) { if (!d.form) d.form = tone(); }, '다 자랐어요');
    }
    if (window.Room && Room.refreshPet) Room.refreshPet();
  }

  function bind() {
    root.addEventListener('click', async function (e) {
      var b = e.target.closest('button'); if (!b || saving) return;
      if (b.dataset.care) return care(b.dataset.care);
      if (b.dataset.walk) {
        if (st.walk || walksToday() >= WALKS_PER_DAY) return;
        var pl = place(b.dataset.walk), t0 = new Date(), wk = { place: pl.k, at: t0.toISOString(), back: new Date(t0.getTime() + pl.h * 3600000).toISOString() };
        openCard = null; await save(function (d) { if (!d.walk) d.walk = wk; }, '아기 산책 나감'); render(); walkTick();
        if (window.EveApp) EveApp.toast(pl.n + '에 놀러 갔어요. ' + pl.h + '시간 뒤에 돌아와요', 2200);
        return;
      }
      if (b.dataset.card) { openCard = openCard === b.dataset.card ? null : b.dataset.card; reveal = null; render(); return; }
      if (b.dataset.act === 'closeCard') { openCard = null; reveal = null; render(); return; }
      if (b.dataset.act === 'toAlbum' && window.Memories) {
        var w = st.walks.filter(function (x) { return x.id === b.dataset.w; })[0]; if (!w || w.album || toAlbumBusy) return;
        toAlbumBusy = true; b.disabled = true; b.textContent = '넣는 중…';
        var aid = await Memories.addFromChat({ title: (st.name || '아기') + '의 산책', place: place(w.place).n, date: ymd(new Date(w.at)), memo: w.text + (w.fn ? ' (주워 온 것: ' + w.fn + ')' : ''), eve: '' });
        if (aid) { w.album = aid; await save(function (d) { d.walks.forEach(function (x) { if (x.id === w.id) x.album = aid; }); }, '엽서 앨범에'); if (window.EveApp) EveApp.toast('추억 앨범에 넣었어요 📸'); }
        toAlbumBusy = false; render();
        return;
      }
      if (b.dataset.act === 'name') {
        var v = window.EveApp ? await EveApp.ask({ title: '아기 이름', text: '둘이 같이 부를 이름이에요', input: st.name || '', ok: '정하기' }) : null;
        if (v && v.trim()) { var nm = v.trim().slice(0, 12); await save(function (d) { d.name = nm; }, '아기 이름'); render(); if (window.Room && Room.refreshPet) Room.refreshPet(); }
        return;
      }
      if (b.dataset.act === 'tell' && window.EveApp) {
        var s = stageOf(love()), nm = st.name;
        EveApp.draft(s < 2 ? '(우리 아기) 이온! 소파 위에 알이 있어요. 분홍 무늬랑 하늘색 무늬… 우리 둘 닮은 것 같아요!'
          : !nm ? '(우리 아기) 이온, 아기가 깨어났어요! 이름 뭐라고 지을까요?'
          : '(우리 아기) 이온, ' + nm + ' 지금 ' + MOOD[mood()] + '.');
      }
    });
  }

  window.Pet = {
    mount: function (el) { if (root) return; root = el; bind(); render(); },
    show: function () { load(); render(); },
    // 방 꾸미기 화면에 나오는 아기 (부화한 뒤부터)
    sprite: function () {
      if (!st) return '';
      var s = stageOf(love()); if (s < 2) return '';
      return '<div class="rpet" title="' + esc(st.name || '아기') + '">' + art(s, s === 4 ? (st.form || tone()) : '', mood()) + '</div>';
    },
    preload: function () { if (!st) load(); }
  };
})();
