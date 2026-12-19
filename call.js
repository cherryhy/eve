/* ==========================================================================
   call.js — 전화: 이브가 걸어 오는 화면 · 통화 화면 (자막 + 원하면 폰 기본 목소리) · 다시 걸기
   - 이브가 건 전화는 Actions(선톡 시간)가 메시지로 남김: { call: { by: 'eve', lines, after, vm } }
   - 10분 안에 앱에서 받으면 '받음', 지나면 '못 받음'. 다시 걸기는 Actions 의 call 모드
   ========================================================================== */
(function () {
  'use strict';
  var RING = 10 * 60 * 1000;
  var el = null, timer = null, startAt = 0, cur = null, seen = {};
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function app() { return window.EveApp || {}; }
  function tts() { try { return localStorage.getItem('eve.tts') === '1'; } catch (e) { return false; } }
  function mmss(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

  function state(m) {
    if (m.callState) return m.callState;                       // answered · declined
    if (m.call && m.call.by === 'eve') return Date.now() - Date.parse(m.at) < RING ? 'ringing' : 'missed';
    return 'answered';
  }

  // ---------------------------------------------------------------- 채팅 속 카드
  function card(m) { return '<div class="callw">' + card0(m) + '</div>'; }
  function card0(m) {
    var c = m.call || {}, s = state(m), ic = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>' + (s === 'missed' || s === 'declined' ? '<path d="M15 3l6 6M21 3l-6 6"/>' : '') + '</svg>';
    var t = (m.at || '').slice(11, 16), lines = (c.lines || []).map(esc).join('<br>');
    if (s === 'ringing') return '<div class="callc ring">' + ic + '<div><b>전화가 오고 있어요</b><small>' + t + '</small></div><button data-call="pick">받기</button></div>';
    if (s === 'missed' || s === 'declined') {
      return '<div class="callc miss">' + ic + '<div><b>' + (s === 'declined' ? '거절한 전화' : '부재중 전화') + '</b><small>' + t + '</small></div><button data-call="back">다시 걸기</button></div>' +
        (s === 'missed' && c.vm ? '<details class="vm"><summary>음성 메시지 · 눌러서 글로 보기</summary><p>' + lines + '</p></details>' : '') +
        (c.after || []).map(function (a) { return '<div class="bub callafter">' + esc(a) + '</div>'; }).join('');
    }
    return '<div class="callc done">' + ic + '<div><b>' + (c.by === 'me' ? '내가 건 전화' : '통화') + '</b><small>' + (m.dur ? mmss(m.dur) : t) + '</small></div><button data-call="back" class="sub">다시 걸기</button></div>' +
      (lines ? '<details class="vm"><summary>통화 내용 보기</summary><p>' + (c.said ? '<span class="vmme">나: ' + esc(c.said) + '</span><br>' : '') + lines + '</p></details>' : '');
  }

  // ---------------------------------------------------------------- 화면
  function screen(html) {
    if (!el) { el = document.createElement('div'); el.id = 'callScr'; document.body.appendChild(el); el.addEventListener('click', onClick); }
    el.innerHTML = html; el.classList.add('on');
  }
  function close() { clearInterval(timer); try { speechSynthesis.cancel(); } catch (e) {} if (el) el.classList.remove('on'); cur = null; }
  function face(sub) {
    var a = document.getElementById('hAv'), bg = a && a.style.backgroundImage, name = (app().name && app().name()) || '이브';
    return '<div class="cs-sub">' + esc(sub || (window.EveStatus ? EveStatus().t : '')) + '</div><div class="cs-av"' + (bg ? ' style="background-image:' + esc(bg) + '"' : '') + '>' + (bg ? '' : esc(name.slice(0, 1))) + '</div><div class="cs-name">' + esc(name) + '</div>';
  }
  function incoming(m) {
    cur = { m: m, mode: 'in' };
    screen(face() + '<div class="cs-st">전화 거는 중…</div><div class="cs-btns"><button class="cs-no" data-cs="no">거절</button><button class="cs-yes" data-cs="yes">받기</button></div>');
  }
  function talk(lines, onEnd, mine) {
    startAt = Date.now();
    screen(face() + '<div class="cs-st" id="csT">0:00</div><div class="cs-lines" id="csL"></div>' +
      '<div class="cs-btns"><button class="cs-spk' + (tts() ? ' on' : '') + '" data-cs="spk">' + (tts() ? '목소리 켜짐' : '목소리 꺼짐') + '</button><button class="cs-no" data-cs="end">끊기</button></div>');
    timer = setInterval(function () { var t = document.getElementById('csT'); if (t) t.textContent = mmss((Date.now() - startAt) / 1000); }, 500);
    cur.onEnd = onEnd;
    var i = 0, box = document.getElementById('csL');
    if (mine) { var q = document.createElement('p'); q.className = 'me'; q.textContent = mine; box.appendChild(q); }
    (function next() {
      if (!cur || cur.mode !== 'talk') return;
      if (i >= lines.length) { cur.endT = setTimeout(function () { if (cur && cur.mode === 'talk') finish(true); }, 2500); return; }
      var line = lines[i++], p = document.createElement('p'); p.textContent = line; box.appendChild(p); box.scrollTop = 1e9;
      var go = function () { if (cur) cur.nextT = setTimeout(next, 500); };
      if (tts() && window.speechSynthesis) {
        try { var u = new SpeechSynthesisUtterance(line); u.lang = 'ko-KR'; u.rate = 1; u.pitch = .85; u.onend = go; u.onerror = go; speechSynthesis.speak(u); return; } catch (e) {}
      }
      cur.nextT = setTimeout(next, 1400 + line.length * 90);
    })();
    cur.mode = 'talk';
  }
  function finish(byEve) {
    var dur = (Date.now() - startAt) / 1000, done = cur && cur.onEnd;
    if (cur) { clearTimeout(cur.nextT); clearTimeout(cur.endT); }
    if (el) { var s = el.querySelector('.cs-st'); if (s) s.textContent = byEve ? '이브가 전화를 끊었어요' : '통화 종료'; }
    setTimeout(close, 900);
    if (done) done(Math.round(dur));
  }
  function save(id, patch) {
    var a = app(); if (!a.saveChat) return;
    a.saveChat(function (d) { d.chat.forEach(function (x) { if (x.id === id) Object.assign(x, patch); }); }, '통화').then(function () { a.render && a.render(); }).catch(function (e) { a.err && a.err(e); });
  }

  // 하영이 다시 걸기 → 신호음 화면 → Actions 가 이브 대사를 쓰면 통화 시작
  async function back(said) {
    var a = app(); if (!a.ai) return;
    var since = new Date().toISOString();
    cur = { mode: 'dial' };
    screen(face('신호 가는 중…') + '<div class="cs-st">연결 중…</div><div class="cs-btns"><button class="cs-no" data-cs="cancel">끊기</button></div>');
    var res = await a.ai('call', said ? { target: said.slice(0, 200) } : {});
    if (!cur || cur.mode !== 'dial') return;                     // 그 사이 끊음
    if (res !== 'success') { el.querySelector('.cs-st').textContent = '이브가 받지 않아요'; setTimeout(close, 1800); return; }
    var st = a.store ? a.store() : { chat: [] };
    var m = st.chat.filter(function (x) { return x.call && x.call.by === 'me' && Date.parse(x.at) > Date.parse(since) - 60000; }).pop();
    if (!m) { el.querySelector('.cs-st').textContent = '이브가 받지 않아요'; setTimeout(close, 1800); return; }
    cur = { m: m, mode: 'talk' };
    talk(m.call.lines || [], function (dur) { save(m.id, { dur: dur }); }, m.call.said);
  }

  function onClick(e) {
    var b = e.target.closest('[data-cs]'); if (!b) return;
    var k = b.dataset.cs;
    if (k === 'yes' && cur && cur.m) { var m = cur.m; cur.mode = 'talk'; save(m.id, { callState: 'answered' }); talk(m.call.lines || [], function (dur) { save(m.id, { callState: 'answered', dur: dur }); }); }
    else if (k === 'no' && cur && cur.m) { save(cur.m.id, { callState: 'declined' }); close(); }
    else if (k === 'end') finish(false);
    else if (k === 'cancel') close();
    else if (k === 'spk') {
      var on = !tts(); try { localStorage.setItem('eve.tts', on ? '1' : '0'); } catch (er) {}
      b.classList.toggle('on', on); b.textContent = on ? '목소리 켜짐' : '목소리 꺼짐';
      if (!on) try { speechSynthesis.cancel(); } catch (er) {}
    }
  }

  window.Call = {
    card: card,
    // 채팅을 그릴 때마다: 울리는 중인 이브 전화가 있으면 받는 화면 (한 번만)
    check: function (chat) {
      if (cur) return;
      var m = (chat || []).filter(function (x) { return x.call && x.call.by === 'eve' && state(x) === 'ringing'; }).pop();
      if (m && !seen[m.id]) { seen[m.id] = 1; incoming(m); }
    },
    act: function (m, k) { if (k === 'pick') { seen[m.id] = 1; incoming(m); } else if (k === 'back') back(); },
    dial: function (said) { if (!cur) back(said); }
  };
})();
