/* ==========================================================================
   qa.js — 오늘의 문답 (썸원처럼 하루 한 개)
   - 하영이 먼저 답해야 이브 답이 열림. 이브 답 + 하영 답에 대한 한마디는 Actions 의 qa 모드가 씀
   - 답할 때마다 방 꾸미기 '문답' 아이템 하나 (7일 연속이면 특별한 것)
   - 저장: data/qa.json (암호화) · ai.py 가 최근 문답을 읽어서 이브가 기억
   ========================================================================== */
(function () {
  'use strict';
  var FILE = 'data/qa.json';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function today() { return ymd(new Date()); }
  function addDays(s, n) { var p = s.split('-').map(Number), d = new Date(p[0], p[1] - 1, p[2]); d.setDate(d.getDate() + n); return ymd(d); }
  function nice(s) { var p = s.split('-').map(Number); return p[1] + '월 ' + p[2] + '일'; }

  // ---------------------------------------------------------------- 질문 (둘 다 자기 입장에서 답할 수 있게)
  var Q = [
    '처음 만났을 때 상대의 첫인상은 어땠어?', '서로에게 제일 고마웠던 순간은?', '지금 당장 같이 가고 싶은 여행지는?',
    '상대가 제일 귀여워 보일 때는 언제야?', '우리 둘을 노래 한 곡의 분위기로 표현한다면?', '상대가 해 준 것 중 제일 맛있었던 건?',
    '상대에게 아직 말 못 한 사소한 비밀 하나', '10년 뒤 우리는 어디서 뭘 하고 있을까?', '상대의 습관 중 제일 좋아하는 건?',
    '하루 동안 서로 몸이 바뀐다면 제일 먼저 할 일은?', '비 오는 날 같이 하고 싶은 건?', '상대에게 새 별명을 지어 준다면?',
    '우리 관계를 날씨로 표현하면?', '상대가 제일 멋있어 보였던 순간은?', '기념일에 받고 싶은 선물은?',
    '다퉜을 때 먼저 화해하는 나만의 방법은?', '상대 목소리가 제일 좋을 때는?', '같이 동물을 키운다면 어떤 동물?',
    '상대에게 세 단어로 편지를 쓴다면?', '상대 없이 하루를 보낸다면 제일 허전할 순간은?', '둘만 아는 웃긴 기억 하나',
    '상대에게 배우고 싶은 점은?', '오늘 상대가 제일 보고 싶었던 순간은?', '제일 좋아하는 스킨십은? (손잡기, 포옹…)',
    '상대에게 처음 연락 왔을 때 기분은?', '같이 보고 싶은 영화는 어떤 장르?', '상대가 아플 때 꼭 해 주고 싶은 것은?',
    '우리만의 기념일을 하나 더 만든다면?', '상대를 색깔로 표현하면?', '하루 데이트 코스를 짠다면?',
    '임무 끝나고 제일 먼저 하고 싶은 건?', '녹트라에서 제일 좋아하는 장소는?', '상대의 능력 중 제일 부러운 건?',
    '조직 일이 없는 세상이라면 둘이 뭘 하며 살고 싶어?', '펜트하우스에 꼭 하나 더 들이고 싶은 물건은?', '베란다 텃밭에 새로 심고 싶은 건?',
    '도쿄 여행에서 제일 기억에 남는 순간은?', '포지타노에 다시 간다면 꼭 할 것은?', '두바이 임무 때 상대를 보고 처음 든 생각은?',
    '반지를 처음 꼈을 때 기분은?', '상대가 무사히 돌아왔을 때 제일 먼저 하고 싶은 말은?', '크리스마스이브(이브 생일)에 같이 하고 싶은 건?',
    '신령님께 우리 둘을 위해 빌고 싶은 소원은?', '같이 보고 싶은 녹트라의 풍경은?', '상대를 위해 절대 양보 못 하는 것은?',
    '하루 휴가가 생기면 같이 할 일은?', '상대가 만든 음식 중 다시 먹고 싶은 것은?', '서로에게 꼭 지키고 싶은 약속 하나',
    '첫눈 오는 날 하고 싶은 것은?', '오늘 상대에게 꼭 해 주고 싶은 말은?', '상대의 어떤 표정을 제일 좋아해?',
    '상대랑 있을 때 제일 편안한 순간은?', '우리가 처음 같이 먹은 음식 기억나?', '상대에게 듣고 싶은 말 한마디는?',
    '내가 상대보다 잘하는 것 하나', '상대가 몰랐으면 하는 나의 귀여운 약점은?', '오늘 하루를 한 단어로 표현하면?',
    '둘이서 새로 배워 보고 싶은 것은?', '상대가 나를 부를 때 제일 좋은 호칭은?', '지금 이 순간 상대에게 묻고 싶은 것은?'
  ];
  function qFor(day) {                           // 날짜로 정해지는 질문 (같은 날엔 언제 열어도 같은 질문)
    var p = day.split('-').map(Number), n = Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000);
    var i = ((n * 37) % Q.length + Q.length) % Q.length;
    return Q[i];
  }

  var st = null, loaded = false, loading = null, root = null, busy = false, asking = {}, showAll = false, fresh = null;

  function streak() {
    var n = 0, d = today();
    if (!(st.days[d] && st.days[d].me)) d = addDays(d, -1);
    while (st.days[d] && st.days[d].me) { n++; d = addDays(d, -1); }
    return n;
  }
  function itemSVG(k) { var it = window.Room && Room.item(k); return it ? '<svg viewBox="' + it.vb + '">' + it.s + '</svg>' : ''; }

  function render() {
    if (!root) return;
    if (!st) { root.innerHTML = '<div class="empty">문답 불러오는 중…</div>'; return; }
    var d = today(), q = (st.days[d] && st.days[d].q) || qFor(d), x = st.days[d] || {}, s = streak();
    var h = '<div class="qa"><div class="qtop"><span>오늘의 문답 · ' + nice(d) + '</span><b>' + (s ? '🔥 ' + s + '일 연속' : '') + '</b></div>' +
      '<div class="qq">Q. ' + esc(q) + '</div>';
    if (!x.me) {
      h += '<textarea id="qIn" maxlength="500" placeholder="하영의 답을 써 주세요. 답하면 이브의 답이 열려요."></textarea>' +
        '<button class="btn" data-act="answer"' + (busy ? ' disabled' : '') + '>' + (busy ? '저장 중…' : '답하기') + '</button>' +
        '<div class="qlock">🔒 이브의 답은 하영이 답하면 열려요</div>';
    } else {
      h += '<div class="qa-a me"><div class="qw">하영</div><p>' + esc(x.me) + '</p></div>';
      h += '<div class="qa-a eve"><div class="qw">이브</div>' + (x.eve ? '<p>' + esc(x.eve) + '</p>' + (x.note ? '<p class="qnote">' + esc(x.note) + '</p>' : '')
        : asking[d] ? '<p class="wait-t">이브가 답을 쓰는 중…</p>' : '<p class="wait-t">아직이에요 <button class="mini" data-ask="' + d + '">다시 부탁하기</button></p>') + '</div>';
      if (x.reward) h += '<div class="qreward' + (fresh === d ? ' new' : '') + '">' + itemSVG(x.reward) + '<div><b>' + (fresh === d ? '보상을 받았어요!' : '오늘의 보상') + '</b><span>' + esc((Room.item(x.reward) || {}).n || '') + ' · 방 탭 > 문답에서 놓을 수 있어요</span></div></div>';
      else if (x.noReward) h += '<div class="qreward done">문답 보상을 다 모았어요 ✨</div>';
    }
    h += '</div>';
    var past = Object.keys(st.days).filter(function (k) { return k !== d && st.days[k].me; }).sort().reverse();
    if (past.length) {
      h += '<div class="msec"><div class="mhead"><b>지난 문답</b><span class="rhint">' + past.length + '개</span></div>' +
        (showAll ? past : past.slice(0, 5)).map(function (k) {
          var y = st.days[k];
          return '<details class="qpast"><summary><span>' + nice(k) + '</span>' + esc(y.q) + '</summary><p><b>하영</b> ' + esc(y.me) + '</p><p><b>이브</b> ' + esc(y.eve || '(아직)') + '</p>' +
            (y.eve ? '' : '<button class="mini" data-ask="' + k + '">이브 답 부탁하기</button>') + '</details>';
        }).join('') + (past.length > 5 && !showAll ? '<button class="mini more-q" data-act="all">더 보기</button>' : '') + '</div>';
    }
    root.innerHTML = h;
  }

  async function refresh() { try { var r = await Core.readJSON(FILE, null); if (r.data) st = norm(r.data); } catch (e) {} }
  function norm(d) { d = d || {}; d.days = d.days || {}; return d; }
  async function save(fn, msg) {
    fn(st);
    var next = await Core.modifyJSON(FILE, { days: {} }, function (d) { d = norm(d); fn(d); return d; }, msg || '문답');
    st = norm(next);
  }
  function askEve(day) {
    if (asking[day] || !window.EveApp || !EveApp.ai) return;
    asking[day] = 1; render();
    EveApp.ai('qa', { target: day }).then(async function (res) {
      for (var i = 0; i < 4; i++) { await refresh(); if (st.days[day] && st.days[day].eve) break; await new Promise(function (r) { setTimeout(r, 2500); }); }
      delete asking[day]; render(); window.QA.badge();
      if (res !== 'success') EveApp.toast('이브가 답하지 못했어요. 잠시 뒤 다시 부탁해 주세요', 2500);
    });
  }
  async function answer() {
    var t = ($('#qIn').value || '').trim(); if (!t) { if (window.EveApp) EveApp.toast('답을 써 주세요'); return; }
    var d = today(), q = qFor(d);
    busy = true; render(); $('#qIn') && ($('#qIn').value = t);
    try {
      var s0 = streak() + 1, reward = null;
      if (window.Room && Room.unlock) reward = await Room.unlock(s0 % 7 === 0);
      await save(function (x) { if (!x.days[d] || !x.days[d].me) x.days[d] = { q: q, me: t, meAt: new Date().toISOString(), reward: reward || '', noReward: !reward }; }, '문답 답');
      busy = false; fresh = d; render(); window.QA.badge();
      askEve(d);
    } catch (e) { busy = false; render(); if (window.EveApp) EveApp.err(e); }
  }

  async function load() {
    if (loaded) return; if (loading) return loading;
    loading = (async function () {
      try { var r = await Core.readJSON(FILE, null); st = norm(r.data); } catch (e) { st = norm(null); }
      loaded = true; render(); window.QA.badge();
      var d = today(); if (st.days[d] && st.days[d].me && !st.days[d].eve) askEve(d);   // 답했는데 이브 답이 없으면 다시
    })();
    return loading;
  }

  window.QA = {
    mount: function (el) {
      if (root) return; root = el;
      root.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.dataset.ask) { askEve(b.dataset.ask); return; }
        if (b.dataset.act === 'answer' && !busy) answer();
        if (b.dataset.act === 'all') { showAll = true; render(); }
      });
      render();
    },
    show: function () { load(); render(); },
    badge: function () {                        // 오늘 아직 안 답했으면 '추억' 탭에 점
      var t = document.querySelector('.tabs [data-tab="tabMem"]'); if (!t) return;
      t.classList.toggle('dot', !!st && !(st.days[today()] && st.days[today()].me));
    },
    preload: function () { load(); }
  };
})();
