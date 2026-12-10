/* ==========================================================================
   memories.js — 추억 탭: 함께한 날(D+), 기념일 · 약속, 추억 앨범
   - 저장: data/memories.json (암호화), 사진은 data/images/album/*.enc
   - ai.py 가 오늘 · 다가오는 기념일과 '오늘 같은 날' 추억을 읽어서 이브가 먼저 챙김
   ========================================================================== */
(function () {
  'use strict';
  var FILE = 'data/memories.json';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function uid() { return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function parse(s) { var p = String(s || '').split('-').map(Number); return p.length === 3 && p[0] ? new Date(p[0], p[1] - 1, p[2]) : null; }
  function days(a, b) { return Math.round((b - a) / 86400000); }
  function nice(s) { var d = parse(s); return d ? d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일' : '날짜 없음'; }

  var DEFAULT = {
    start: '2026-07-03',
    events: [
      { id: 'e1', title: '이브 생일', date: '2000-12-24', yearly: true },
      { id: 'e2', title: '하영(아이리스) 생일', date: '2000-10-12', yearly: true }
    ],
    album: [
      { id: 'a1', title: '첫 만남', place: '두바이', date: '', memo: '“우와, 진짜 차갑게 생겼다.”' },
      { id: 'a2', title: '반지 맞춘 날', place: '도쿄 긴자', date: '', memo: '은색 트위스트 링, 왼손 약지.' },
      { id: 'a3', title: '바다 여행', place: '포지타노', date: '', memo: '' }
    ]
  };
  var st = null, loaded = false, loading = null, root = null, view = 'home', editing = null, photo = null, busy = false;

  // ---------------------------------------------------------------- 다가오는 날
  function upcoming() {
    var t0 = parse(ymd(new Date())), s = parse(st.start), out = [];
    if (s) {
      var n = days(s, t0) + 1, next = (Math.floor(n / 100) + 1) * 100;
      if (n % 100 === 0) out.push({ name: n + '일', date: ymd(t0), d: 0, auto: 1 });
      var nd = new Date(s); nd.setDate(nd.getDate() + next - 1);
      out.push({ name: next + '일', date: ymd(nd), d: days(t0, nd), auto: 1 });
      var y = t0.getFullYear(), an = new Date(y, s.getMonth(), s.getDate()); if (an < t0) an = new Date(y + 1, s.getMonth(), s.getDate());
      if (an.getFullYear() > s.getFullYear()) out.push({ name: (an.getFullYear() - s.getFullYear()) + '주년', date: ymd(an), d: days(t0, an), auto: 1 });
    }
    st.events.forEach(function (e) {
      var d = parse(e.date); if (!d) return;
      if (e.yearly) { var x = new Date(t0.getFullYear(), d.getMonth(), d.getDate()); if (x < t0) x = new Date(t0.getFullYear() + 1, d.getMonth(), d.getDate()); d = x; }
      if (d >= t0) out.push({ name: e.title, date: ymd(d), d: days(t0, d), id: e.id, yearly: e.yearly });
    });
    return out.sort(function (a, b) { return a.d - b.d; });
  }

  // ---------------------------------------------------------------- 그리기
  function render() {
    if (!root) return;
    if (!st) { root.innerHTML = '<div class="empty">추억 불러오는 중…</div>'; return; }
    if (view === 'edit') return renderEdit();
    if (view === 'event') return renderEvent();
    var s = parse(st.start), n = s ? days(s, parse(ymd(new Date()))) + 1 : 0;
    var up = upcoming().slice(0, 6);
    var h = s ? '<div class="dday"><div class="dlab">이온이랑 함께한 지</div><div class="dnum">D+' + n + '</div>' +
      '<button class="dstart" data-act="start">' + esc(nice(st.start)) + ' 처음 만난 날부터 · 바꾸기</button></div>'
      : '<div class="dday"><div class="dlab">이온이랑 함께한 날</div><div class="dnum">D+?</div><button class="dstart" data-act="start">처음 만난 날 정하기</button></div>';
    h += '<div class="msec"><div class="mhead"><b>다가오는 날</b><button class="mini" data-act="addEvent">＋ 기념일 · 약속</button></div>' +
      (up.length ? up.map(function (u) {
        return '<div class="evt' + (u.d === 0 ? ' today' : '') + '"><span class="en">' + esc(u.name) + (u.yearly ? ' <i>매년</i>' : '') + '</span><span class="ed">' + esc(nice(u.date)) + '</span>' +
          '<b class="ec">' + (u.d === 0 ? '오늘' : 'D-' + u.d) + '</b>' + (u.id ? '<button class="ex" data-del-ev="' + esc(u.id) + '" aria-label="지우기">✕</button>' : '') + '</div>';
      }).join('') : '<p class="rhint">아직 없어요</p>') + '</div>';
    h += '<div class="msec"><div class="mhead"><b>추억 앨범</b><button class="mini" data-act="add">＋ 추억 남기기</button></div><div class="album">' +
      st.album.slice().sort(function (a, b) { return (b.date || '0') < (a.date || '0') ? -1 : 1; }).map(function (a) {
        return '<button class="acard" data-open="' + esc(a.id) + '">' + (a.img ? '<img data-img="' + esc(a.img) + '" alt="">' : '<div class="aph"><svg viewBox="0 0 40 40"><path d="M20 6v28M8 13l24 14M8 27l24-14" stroke="#9fd3ff" stroke-width="2.4" stroke-linecap="round"/></svg></div>') +
          '<div class="at"><b>' + esc(a.title || '제목 없음') + '</b><span>' + esc([a.place, a.date ? nice(a.date) : ''].filter(Boolean).join(' · ') || '날짜 · 장소를 채워 주세요') + '</span></div></button>';
      }).join('') + '</div></div>' +
      '<p class="rhint">기념일 당일과 다가오는 날, 그리고 “오늘 같은 날” 있었던 추억은 이브가 먼저 챙겨요.</p>';
    root.innerHTML = h;
    loadImgs();
  }
  function loadImgs() {
    Array.prototype.forEach.call(root.querySelectorAll('img[data-img]'), function (el) {
      Core.imageURL(el.dataset.img).then(function (u) { if (u) el.src = u; }).catch(function () {});
    });
  }
  function renderEdit() {
    var a = editing;
    root.innerHTML = '<div class="mform"><div class="mhead"><b>' + (a.id ? '추억 고치기' : '새 추억') + '</b></div>' +
      '<label class="mph" for="mFile">' + (photo ? '<img src="' + photo.url + '" alt="">' : a.img ? '<img data-img="' + esc(a.img) + '" alt="">' : '<span>사진 고르기 (선택)</span>') + '</label><input type="file" id="mFile" accept="image/*" hidden>' +
      '<div class="field"><label>제목</label><input id="mT" maxlength="40" value="' + esc(a.title || '') + '" placeholder="예: 반지 맞춘 날"></div>' +
      '<div class="two"><div class="field"><label>장소</label><input id="mP" maxlength="30" value="' + esc(a.place || '') + '" placeholder="예: 도쿄 긴자"></div>' +
      '<div class="field"><label>날짜</label><input id="mD" type="date" value="' + esc(a.date || '') + '"></div></div>' +
      '<div class="field"><label>메모</label><textarea id="mM" maxlength="500" placeholder="그날 있었던 일, 이온이 한 말…">' + esc(a.memo || '') + '</textarea></div>' +
      '<button class="btn" data-act="saveA"' + (busy ? ' disabled' : '') + '>' + (busy ? '저장 중…' : '저장') + '</button>' +
      '<div class="two"><button class="btn sub" data-act="back">취소</button>' + (a.id ? '<button class="btn sub danger-t" data-act="delA">지우기</button>' : '') + '</div></div>';
    loadImgs();
  }
  function renderEvent() {
    root.innerHTML = '<div class="mform"><div class="mhead"><b>기념일 · 약속</b></div>' +
      '<div class="field"><label>이름</label><input id="eT" maxlength="30" placeholder="예: 하영 생일, 영화 보기로 한 날"></div>' +
      '<div class="field"><label>날짜</label><input id="eD" type="date"></div>' +
      '<label class="toggle"><span>매년 반복 (생일 · 기념일)</span><input type="checkbox" class="sw" id="eY"></label>' +
      '<button class="btn" data-act="saveE">추가</button><button class="btn sub" data-act="back">취소</button></div>';
  }

  // ---------------------------------------------------------------- 저장
  async function save(msg) {
    var data = clone(st); data.at = new Date().toISOString();
    try { await Core.modifyJSON(FILE, clone(DEFAULT), function () { return data; }, msg || '추억'); return true; }
    catch (e) { if (window.EveApp) EveApp.err(e); return false; }
  }
  async function load() {
    if (loaded) return; if (loading) return loading;
    loading = (async function () {
      try { var r = await Core.readJSON(FILE, null); st = r.data && r.data.album ? r.data : clone(DEFAULT); }
      catch (e) { st = clone(DEFAULT); if (window.EveApp) EveApp.err(e); }
      st.events = st.events || []; st.album = st.album || [];
      if (!st.seeded) {                     // 하영이 알려 준 날짜 (한 번만 채움 · 지운 건 다시 안 넣음)
        if (!st.start) st.start = DEFAULT.start;
        DEFAULT.events.forEach(function (e) { if (!st.events.some(function (x) { return x.title === e.title; })) st.events.push(clone(e)); });
        st.seeded = 1; save('기념일 채움');
      }
      loaded = true; render();
    })();
    return loading;
  }

  function bind() {
    root.addEventListener('change', function (e) {
      if (e.target.id !== 'mFile' || !e.target.files[0]) return;
      if (photo) URL.revokeObjectURL(photo.url);
      photo = { file: e.target.files[0], url: URL.createObjectURL(e.target.files[0]) };
      var v = { title: $('#mT').value, place: $('#mP').value, date: $('#mD').value, memo: $('#mM').value };
      Object.assign(editing, v); renderEdit();
    });
    root.addEventListener('click', async function (e) {
      var b = e.target.closest('button'); if (!b || busy) return;
      if (b.dataset.open) { editing = clone(st.album.filter(function (x) { return x.id === b.dataset.open; })[0] || {}); photo = null; view = 'edit'; render(); return; }
      if (b.dataset.delEv) { st.events = st.events.filter(function (x) { return x.id !== b.dataset.delEv; }); render(); save('기념일 지움'); return; }
      var a = b.dataset.act;
      if (a === 'add') { editing = {}; photo = null; view = 'edit'; render(); return; }
      if (a === 'addEvent') { view = 'event'; render(); return; }
      if (a === 'back') { view = 'home'; photo = null; render(); return; }
      if (a === 'start') {
        var v = window.EveApp ? await EveApp.ask({ title: '처음 만난 날', text: '예: 2026-07-03', input: st.start || '', ok: '바꾸기' }) : null;
        if (v && parse(v.trim())) { st.start = v.trim(); render(); save('함께한 날'); } else if (v) EveApp.toast('2026-07-03 처럼 써 주세요');
        return;
      }
      if (a === 'saveE') {
        var t = $('#eT').value.trim(), d = $('#eD').value;
        if (!t || !d) { if (window.EveApp) EveApp.toast('이름과 날짜를 채워 주세요'); return; }
        st.events.push({ id: uid(), title: t, date: d, yearly: $('#eY').checked }); view = 'home'; render(); save('기념일'); return;
      }
      if (a === 'delA') {
        if (window.EveApp && !(await EveApp.ask({ text: '이 추억을 지울까요?', ok: '지우기', danger: true }))) return;
        st.album = st.album.filter(function (x) { return x.id !== editing.id; }); view = 'home'; render(); save('추억 지움'); return;
      }
      if (a === 'saveA') {
        var it = Object.assign(editing, { title: $('#mT').value.trim(), place: $('#mP').value.trim(), date: $('#mD').value, memo: $('#mM').value.trim() });
        if (!it.title) { if (window.EveApp) EveApp.toast('제목을 써 주세요'); return; }
        busy = true; renderEdit();
        try {
          if (photo) { var up = await Core.uploadImage(photo.file, 'album'); it.img = up.path; URL.revokeObjectURL(photo.url); photo = null; }
          if (!it.id) { it.id = uid(); st.album.push(it); } else st.album = st.album.map(function (x) { return x.id === it.id ? it : x; });
          busy = false; view = 'home'; render(); save('추억');
        } catch (er) { busy = false; renderEdit(); if (window.EveApp) EveApp.err(er); }
      }
    });
  }

  window.Memories = {
    mount: function (el) { if (root) return; root = el; bind(); render(); },
    show: function () { load(); if (view === 'home') render(); }
  };
})();
