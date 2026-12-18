/* ==========================================================================
   memories.js — 추억 탭: 함께한 날(D+), 기념일 · 약속, 추억 앨범
   - 저장: data/memories.json (암호화), 사진은 data/images/album/*.enc
   - 앨범마다 '이브의 한마디'와 덧글 · 이브 답글 (Actions 의 album 모드가 씀)
   - ai.py 가 오늘 · 다가오는 기념일과 '오늘 같은 날' 추억을 읽어서 이브가 먼저 챙김
   ========================================================================== */
(function () {
  'use strict';
  var FILE = 'data/memories.json';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function uid(p) { return (p || 'm') + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function parse(s) { var p = String(s || '').split('-').map(Number); return p.length === 3 && p[0] ? new Date(p[0], p[1] - 1, p[2]) : null; }
  function days(a, b) { return Math.round((b - a) / 86400000); }
  function nice(s) { var d = parse(s); return d ? d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일' : '날짜 없음'; }
  function stamp() { var d = new Date(), o = -d.getTimezoneOffset(), z = (o >= 0 ? '+' : '-') + String(Math.floor(Math.abs(o) / 60)).padStart(2, '0') + ':' + String(Math.abs(o) % 60).padStart(2, '0'); return ymd(d) + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0') + z; }
  function hm(at) { var t = String(at || '').slice(5, 16).replace('T', ' '); return t ? Number(t.slice(0, 2)) + '/' + Number(t.slice(3, 5)) + ' ' + t.slice(6) : ''; }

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

  // ---------------------------------------------------------------- 사진 없는 추억에 넣는 그림 (장소로 고름)
  var SCENES = {
    dubai: '<defs><linearGradient id="sd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb38a"/><stop offset=".6" stop-color="#ffd3b4"/><stop offset="1" stop-color="#ffe9d2"/></linearGradient></defs><rect width="160" height="120" fill="url(#sd)"/><circle cx="112" cy="58" r="16" fill="#fff3d6"/><g fill="#e8a888"><rect x="30" y="60" width="8" height="30"/><path d="M48 90V40l3-26 3 26v50z"/><rect x="58" y="54" width="10" height="36"/><rect x="72" y="66" width="7" height="24"/></g><path d="M0 92q40-14 80 0t80-4v32H0z" fill="#e9b47c"/><path d="M0 104q50-14 100 2t60-6v20H0z" fill="#d99c63"/>',
    tokyo: '<rect width="160" height="120" fill="#1b2747"/><g fill="#fff" opacity=".7"><circle cx="20" cy="18" r="1"/><circle cx="60" cy="10" r="1.2"/><circle cx="140" cy="22" r="1"/></g><path d="M110 104l9-70 9 70z" fill="#ff7a6b"/><path d="M114 70h10M112 86h14" stroke="#1b2747" stroke-width="2"/><path d="M119 34v-12" stroke="#ff7a6b" stroke-width="2"/><g fill="#141c30"><rect x="0" y="66" width="22" height="54"/><rect x="24" y="56" width="18" height="64"/><rect x="44" y="72" width="26" height="48"/><rect x="72" y="60" width="18" height="60"/><rect x="134" y="70" width="26" height="50"/></g><g fill="#ffadd0" opacity=".7"><rect x="6" y="74" width="3" height="4"/><rect x="30" y="64" width="3" height="4"/><rect x="50" y="80" width="3" height="4"/><rect x="78" y="70" width="3" height="4"/><rect x="140" y="78" width="3" height="4"/></g><g fill="#9fd3ff" opacity=".7"><rect x="12" y="88" width="3" height="4"/><rect x="34" y="84" width="3" height="4"/><rect x="58" y="96" width="3" height="4"/><rect x="82" y="90" width="3" height="4"/><rect x="148" y="94" width="3" height="4"/></g><circle cx="80" cy="34" r="12" fill="none" stroke="#e6edf3" stroke-width="3.5"/><path d="M72 28q8-8 16 0" stroke="#fff" stroke-width="1.5" fill="none"/><path d="M96 18l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ffe7a8"/>',
    positano: '<rect width="160" height="120" fill="#bfe4ff"/><circle cx="128" cy="26" r="11" fill="#fff6c2"/><rect y="78" width="160" height="42" fill="#4aa8d8"/><path d="M0 84h160M10 94h50M90 100h60" stroke="#e6f3fc" stroke-width="1.5" opacity=".6"/><path d="M0 40q30-6 50 10t30 30v10H0z" fill="#c9a77e"/><g><rect x="4" y="44" width="12" height="10" fill="#ffd3b4"/><rect x="18" y="48" width="12" height="10" fill="#ffb3a1"/><rect x="8" y="58" width="12" height="10" fill="#fff3c4"/><rect x="24" y="60" width="12" height="10" fill="#ffd3e4"/><rect x="38" y="64" width="12" height="10" fill="#fff"/><rect x="2" y="70" width="12" height="10" fill="#ffb3d1"/><rect x="18" y="72" width="12" height="8" fill="#ffe27a"/><rect x="52" y="72" width="12" height="8" fill="#ffd3b4"/></g><path d="M100 70l6-10 6 10z" fill="#fff"/><path d="M106 60v12" stroke="#7a5a3c"/>',
    noctra: '<rect width="160" height="120" fill="#1b2747"/><circle cx="118" cy="30" r="12" fill="#f4f8fc"/><circle cx="124" cy="26" r="10" fill="#1b2747"/><g fill="#fff" opacity=".6"><circle cx="30" cy="20" r="1"/><circle cx="70" cy="14" r="1.2"/><circle cx="90" cy="40" r="1"/></g><g fill="#141c30"><rect x="0" y="70" width="20" height="50"/><rect x="22" y="58" width="16" height="62"/><rect x="40" y="76" width="22" height="44"/><rect x="64" y="50" width="20" height="70"/><rect x="86" y="68" width="18" height="52"/><rect x="106" y="62" width="22" height="58"/><rect x="130" y="76" width="30" height="44"/></g><g fill="#9fd3ff" opacity=".7"><rect x="26" y="66" width="3" height="4"/><rect x="68" y="60" width="3" height="4"/><rect x="74" y="80" width="3" height="4"/><rect x="110" y="72" width="3" height="4"/></g><g fill="#ffadd0" opacity=".7"><rect x="46" y="86" width="3" height="4"/><rect x="92" y="78" width="3" height="4"/><rect x="138" y="86" width="3" height="4"/></g>'
  };
  function scene(a) {
    var t = (a.place || '') + ' ' + (a.title || '');
    var k = /두바이|사막/.test(t) ? 'dubai' : /도쿄|긴자|일본|반지/.test(t) ? 'tokyo' : /포지타노|이탈리아|바다|해변/.test(t) ? 'positano' : 'noctra';
    return '<svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" class="scn" aria-hidden="true">' + SCENES[k] + '</svg>';
  }
  function pic(a) { return a.img ? '<img data-img="' + esc(a.img) + '" alt="">' : scene(a); }

  var st = null, loaded = false, loading = null, root = null, view = 'home', cur = null, editing = null, photo = null, busy = false, pick = false;
  var asking = {};   // 이브가 쓰는 중인 앨범 id

  // ---------------------------------------------------------------- 다가오는 날
  function upcoming() {
    var t0 = parse(ymd(new Date())), s = parse(st.start), out = [];
    if (s) {
      var n = days(s, t0) + 1, next = (Math.floor(n / 100) + 1) * 100;
      if (n % 100 === 0) out.push({ name: n + '일', date: ymd(t0), d: 0 });
      var nd = new Date(s); nd.setDate(nd.getDate() + next - 1);
      out.push({ name: next + '일', date: ymd(nd), d: days(t0, nd) });
      var y = t0.getFullYear(), an = new Date(y, s.getMonth(), s.getDate()); if (an < t0) an = new Date(y + 1, s.getMonth(), s.getDate());
      if (an.getFullYear() > s.getFullYear()) out.push({ name: (an.getFullYear() - s.getFullYear()) + '주년', date: ymd(an), d: days(t0, an) });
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
    if (view === 'view') return renderView();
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
    h += '<div class="msec"><div class="mhead"><b>추억 앨범</b><span class="mbtns"><button class="mini" data-act="pick">' + (pick ? '완료' : '정리') + '</button><button class="mini" data-act="add">＋ 추억 남기기</button></span></div>' +
      (pick ? '<p class="rhint">지울 추억의 ✕ 를 누르세요.</p>' : '') + '<div class="album' + (pick ? ' picking' : '') + '">' +
      st.album.slice().sort(function (a, b) { return (b.date || '0') < (a.date || '0') ? -1 : 1; }).map(function (a) {
        var nc = (a.comments || []).length;
        return '<button class="acard" data-open="' + esc(a.id) + '">' + (pick ? '<span class="adel" data-del-a="' + esc(a.id) + '" aria-label="이 추억 지우기">✕</span>' : '') + '<div class="apic">' + pic(a) + '</div>' +
          '<div class="at"><b>' + esc(a.title || '제목 없음') + '</b><span>' + esc([a.place, a.date ? nice(a.date) : ''].filter(Boolean).join(' · ') || '날짜 · 장소를 채워 주세요') + '</span>' +
          (a.eve ? '<em>“' + esc(a.eve) + '”</em>' : '') + (nc ? '<small>덧글 ' + nc + '</small>' : '') + '</div></button>';
      }).join('') + '</div></div>' +
      '<p class="rhint">추억을 누르면 이브의 한마디와 덧글을 볼 수 있어요. 기념일과 “오늘 같은 날” 추억은 이브가 먼저 챙겨요.</p>';
    root.innerHTML = h;
    loadImgs();
  }
  function loadImgs() {
    Array.prototype.forEach.call(root.querySelectorAll('img[data-img]'), function (el) {
      Core.imageURL(el.dataset.img).then(function (u) { if (u) el.src = u; }).catch(function () {});
    });
  }
  function renderView() {
    var a = st.album.filter(function (x) { return x.id === cur; })[0];
    if (!a) { view = 'home'; return render(); }
    var cs = a.comments || [], wait = asking[a.id];
    root.innerHTML = '<div class="mview"><div class="mtop"><button class="mini" data-act="back">‹ 앨범</button><span class="mbtns"><button class="mini" data-act="edit">고치기</button><button class="mini danger-t" data-act="delView">지우기</button></span></div>' +
      '<div class="mpic">' + pic(a) + '</div>' +
      '<h3>' + esc(a.title || '제목 없음') + '</h3><div class="msub">' + esc([a.place, a.date ? nice(a.date) : ''].filter(Boolean).join(' · ')) + '</div>' +
      (a.memo ? '<p class="mmemo">' + esc(a.memo) + '</p>' : '') +
      '<div class="evenote"><div class="elab">이브의 한마디</div>' +
      (a.eve ? '<p>' + esc(a.eve) + '</p>' : wait ? '<p class="wait-t">이브가 보는 중…</p>' : '<p class="wait-t">아직 없어요 <button class="mini" data-act="askEve">한마디 부탁하기</button></p>') + '</div>' +
      '<div class="cmts">' + cs.map(function (c) {
        return '<div class="cm ' + (c.from === 'me' ? 'me' : 'ai') + '"><div class="cb">' + esc(c.text) + '</div><span>' + (c.from === 'me' ? '하영' : '이브') + ' · ' + esc(hm(c.at)) + '</span></div>';
      }).join('') + (wait && cs.length && cs[cs.length - 1].from === 'me' ? '<div class="cm ai"><div class="cb dots"><span></span><span></span><span></span></div></div>' : '') + '</div>' +
      '<form class="cin" id="cForm"><input id="cIn" maxlength="300" placeholder="덧글 달기 · 이브도 답글을 달아요" autocomplete="off"><button aria-label="덧글 보내기">↑</button></form></div>';
    loadImgs();
  }
  function renderEdit() {
    var a = editing;
    root.innerHTML = '<div class="mform"><div class="mhead"><b>' + (a.id ? '추억 고치기' : '새 추억') + '</b></div>' +
      '<label class="mph" for="mFile">' + (photo ? '<img src="' + photo.url + '" alt="">' : a.img ? '<img data-img="' + esc(a.img) + '" alt="">' : '<span>사진 고르기 (없으면 장소에 맞는 그림이 들어가요)</span>') + '</label><input type="file" id="mFile" accept="image/*" hidden>' +
      (a.img || photo ? '<button class="mini" data-act="noPhoto">사진 빼기</button>' : '') +
      '<div class="field"><label>제목</label><input id="mT" maxlength="40" value="' + esc(a.title || '') + '" placeholder="예: 반지 맞춘 날"></div>' +
      '<div class="two"><div class="field"><label>장소</label><input id="mP" maxlength="30" value="' + esc(a.place || '') + '" placeholder="예: 도쿄 긴자"></div>' +
      '<div class="field"><label>날짜</label><input id="mD" type="date" value="' + esc(a.date || '') + '"></div></div>' +
      '<div class="field"><label>메모</label><textarea id="mM" maxlength="500" placeholder="그날 있었던 일, 이온이 한 말…">' + esc(a.memo || '') + '</textarea></div>' +
      '<button class="btn" data-act="saveA"' + (busy ? ' disabled' : '') + '>' + (busy ? '저장 중…' : '저장') + '</button>' +
      '<div class="two"><button class="btn sub" data-act="cancel">취소</button>' + (a.id ? '<button class="btn sub danger-t" data-act="delA">지우기</button>' : '') + '</div></div>';
    loadImgs();
  }
  function renderEvent() {
    root.innerHTML = '<div class="mform"><div class="mhead"><b>기념일 · 약속</b></div>' +
      '<div class="field"><label>이름</label><input id="eT" maxlength="30" placeholder="예: 영화 보기로 한 날"></div>' +
      '<div class="field"><label>날짜</label><input id="eD" type="date"></div>' +
      '<label class="toggle"><span>매년 반복 (생일 · 기념일)</span><input type="checkbox" class="sw" id="eY"></label>' +
      '<button class="btn" data-act="saveE">추가</button><button class="btn sub" data-act="back">취소</button></div>';
  }

  // ---------------------------------------------------------------- 저장: 최신본을 받아서 바꿀 것만 바꿈 (이브가 쓴 한마디·답글을 덮어쓰지 않게)
  function norm(d) { d = d || clone(DEFAULT); d.events = d.events || []; d.album = d.album || []; return d; }
  async function save(msg, fn) {
    fn(st);
    try {
      var next = await Core.modifyJSON(FILE, clone(DEFAULT), function (d) { d = norm(d); fn(d); d.at = new Date().toISOString(); return d; }, msg || '추억');
      st = norm(next); if (view !== 'edit' && view !== 'event') render();
      return true;
    } catch (e) { if (window.EveApp) EveApp.err(e); return false; }
  }
  async function refresh() {
    try { var r = await Core.readJSON(FILE, null); if (r.data) st = norm(r.data); } catch (e) {}
  }
  function askEve(id) {
    if (asking[id] || !window.EveApp || !EveApp.ai) return;
    asking[id] = 1; render();
    EveApp.ai('album', { target: id }).then(async function (res) {
      for (var i = 0; i < 4; i++) {                        // 저장이 늦게 보일 수 있어서 몇 번 다시 읽음
        await refresh();
        var a = st.album.filter(function (x) { return x.id === id; })[0], cs = (a && a.comments) || [];
        if (!a || (a.eve && (!cs.length || cs[cs.length - 1].from !== 'me'))) break;
        await new Promise(function (r) { setTimeout(r, 2500); });
      }
      delete asking[id]; render();
      if (res !== 'success') EveApp.toast('이브가 답하지 못했어요. 잠시 뒤 다시 해 주세요', 2500);
    });
  }
  function byId(d, id) { return d.album.filter(function (x) { return x.id === id; })[0]; }

  async function load() {
    if (loaded) return; if (loading) return loading;
    loading = (async function () {
      try { var r = await Core.readJSON(FILE, null); st = r.data && r.data.album ? norm(r.data) : null; }
      catch (e) { if (window.EveApp) EveApp.err(e); }
      if (!st) st = clone(DEFAULT);
      if (!st.seeded) {                     // 하영이 알려 준 날짜 (한 번만 채움 · 지운 건 다시 안 넣음)
        save('기념일 채움', function (d) {
          if (!d.start) d.start = DEFAULT.start;
          DEFAULT.events.forEach(function (e) { if (!d.events.some(function (x) { return x.title === e.title; })) d.events.push(clone(e)); });
          if (!d.album.length && !d.seeded) d.album = clone(DEFAULT.album);
          d.seeded = 1;
        });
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
      keepForm(); renderEdit();
    });
    root.addEventListener('submit', function (e) {
      if (e.target.id !== 'cForm') return;
      e.preventDefault();
      var t = $('#cIn').value.trim(), id = cur; if (!t) return;
      var c = { id: uid('c'), from: 'me', text: t, at: stamp() };
      $('#cIn').value = '';
      save('덧글', function (d) { var a = byId(d, id); if (a) (a.comments = a.comments || []).push(c); }).then(function (ok) { if (ok) askEve(id); });
      render();
    });
    root.addEventListener('click', async function (e) {
      var x = e.target.closest('[data-del-a]');
      if (x) { e.stopPropagation(); delAlbum(x.dataset.delA); return; }
      var b = e.target.closest('button'); if (!b || busy) return;
      if (b.closest('#cForm')) return;
      if (b.dataset.open) { cur = b.dataset.open; view = 'view'; render(); var a0 = byId(st, cur); if (a0 && !a0.eve) askEve(cur); return; }
      if (b.dataset.delEv) { var eid = b.dataset.delEv; save('기념일 지움', function (d) { d.events = d.events.filter(function (x) { return x.id !== eid; }); }); render(); return; }
      var a = b.dataset.act;
      if (a === 'add') { editing = {}; photo = null; view = 'edit'; render(); return; }
      if (a === 'edit') { editing = clone(byId(st, cur) || {}); photo = null; view = 'edit'; render(); return; }
      if (a === 'askEve') { askEve(cur); return; }
      if (a === 'addEvent') { view = 'event'; render(); return; }
      if (a === 'back') { view = 'home'; photo = null; render(); return; }
      if (a === 'cancel') { view = editing && editing.id ? 'view' : 'home'; photo = null; render(); return; }
      if (a === 'noPhoto') { keepForm(); if (photo) { URL.revokeObjectURL(photo.url); photo = null; } editing.img = ''; renderEdit(); return; }
      if (a === 'start') {
        var v = window.EveApp ? await EveApp.ask({ title: '처음 만난 날', text: '예: 2026-07-03', input: st.start || '', ok: '바꾸기' }) : null;
        if (v && parse(v.trim())) { var sv = v.trim(); save('함께한 날', function (d) { d.start = sv; }); render(); } else if (v) EveApp.toast('2026-07-03 처럼 써 주세요');
        return;
      }
      if (a === 'saveE') {
        var t = $('#eT').value.trim(), dd = $('#eD').value;
        if (!t || !dd) { if (window.EveApp) EveApp.toast('이름과 날짜를 채워 주세요'); return; }
        var ev = { id: uid('e'), title: t, date: dd, yearly: $('#eY').checked };
        view = 'home'; save('기념일', function (d) { d.events.push(ev); }); render(); return;
      }
      if (a === 'pick') { pick = !pick; render(); return; }
      if (a === 'delA' || a === 'delView') { delAlbum(a === 'delA' ? editing.id : cur); return; }
      if (a === 'saveA') {
        keepForm();
        var it = editing;
        if (!it.title) { if (window.EveApp) EveApp.toast('제목을 써 주세요'); return; }
        var old = it.id ? byId(st, it.id) || {} : {};
        busy = true; renderEdit();
        try {
          if (photo) { var up = await Core.uploadImage(photo.file, 'album'); it.img = up.path; URL.revokeObjectURL(photo.url); photo = null; }
          var isNew = !it.id; if (isNew) it.id = uid('a');
          var changed = isNew || old.memo !== it.memo || (old.img || '') !== (it.img || '') || old.title !== it.title;   // 내용이 바뀌면 한마디를 새로
          var f = { id: it.id, title: it.title, place: it.place, date: it.date, memo: it.memo, img: it.img || '' };
          busy = false; cur = it.id; view = 'view';
          var ok = await save('추억', function (d) {
            var x = byId(d, f.id);
            if (!x) d.album.push(Object.assign({ comments: [] }, f)); else { Object.assign(x, f); if (changed) delete x.eve; }
          });
          if (ok && changed) askEve(f.id);
        } catch (er) { busy = false; renderEdit(); if (window.EveApp) EveApp.err(er); }
      }
    });
  }
  async function delAlbum(id) {         // 정말 지울지 한 번 더 묻고 지움
    var a = byId(st, id); if (!a) return;
    var ok = window.EveApp ? await EveApp.ask({ title: '정말로 지울까요?', text: '“' + (a.title || '제목 없음') + '” 추억을 지우면 사진 · 이브의 한마디 · 덧글도 같이 지워지고 되돌릴 수 없어요.', ok: '지우기', danger: true }) : confirm('정말로 지울까요?');
    if (!ok) return;
    view = 'home';
    await save('추억 지움', function (d) { d.album = d.album.filter(function (x) { return x.id !== id; }); });
    render(); if (window.EveApp) EveApp.toast('추억을 지웠어요');
  }
  function keepForm() {
    if (!$('#mT')) return;
    Object.assign(editing, { title: $('#mT').value.trim(), place: $('#mP').value.trim(), date: $('#mD').value, memo: $('#mM').value.trim() });
  }

  window.Memories = {
    // 채팅에서 이브가 제안한 추억을 앨범에 남김 → 새 앨범 id
    addFromChat: async function (sg) {
      await load();
      var it = { id: uid('a'), title: sg.title, place: sg.place || '', date: sg.date || '', memo: sg.memo || '', img: '', eve: sg.eve || '', comments: [], from: 'eve' };
      var ok = await save('이브가 제안한 추억', function (d) { if (!d.album.some(function (x) { return x.id === it.id; })) d.album.push(clone(it)); });
      return ok ? it.id : null;
    },
    open: function (id) { cur = id; view = 'view'; render(); },
    mount: function (el) { if (root) return; root = el; bind(); render(); },
    show: function () { load(); if (view === 'home') render(); }
  };
})();
