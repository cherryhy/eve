/* ==========================================================================
   call.js — 전화: 이브가 걸어 오는 화면 · 통화 화면 (자막 + 원하면 폰 기본 목소리) · 다시 걸기
   - 이브가 건 전화는 Actions(선톡 시간)가 메시지로 남김: { call: { by: 'eve', lines, after, vm } }
   - 10분 안에 앱에서 받으면 '받음', 지나면 '못 받음'. 다시 걸기는 Actions 의 call 모드
   - 통화 중엔 하영도 말할 수 있음: 폰에 통화용 구글 키(eve.gem_key)가 있으면 바로, 없으면 Actions(callturn)로 느리게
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
      (lines ? '<details class="vm"><summary>통화 내용 보기</summary><p>' + (c.said ? '<span class="vmme">나: ' + esc(c.said) + '</span><br>' : '') + lines +
        (c.turns || []).map(function (x) { return '<br>' + (x.who === 'me' ? '<span class="vmme">나: ' + esc(x.text) + '</span>' : esc(x.text)); }).join('') + '</p></details>' : '');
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
  // ---------------------------------------------------------------- 통화 화면 (하영도 말할 수 있음)
  function talk(lines, onEnd, mine, m) {
    startAt = Date.now();
    cur.mode = 'talk'; cur.onEnd = onEnd; cur.m = m || cur.m; cur.q = []; cur.playing = false;
    cur.turns = ((cur.m && cur.m.call && cur.m.call.turns) || []).slice();
    screen(face() + '<div class="cs-st" id="csT">0:00</div><div class="cs-lines" id="csL"></div>' +
      '<form class="cs-say" id="csF" autocomplete="off"><input id="csIn" placeholder="말하기…" enterkeyhint="send"><button aria-label="말하기">↑</button></form>' +
      '<div class="cs-btns"><button class="cs-spk' + (tts() ? ' on' : '') + '" data-cs="spk">' + (tts() ? '목소리 켜짐' : '목소리 꺼짐') + '</button><button class="cs-no" data-cs="end">끊기</button></div>');
    timer = setInterval(function () { var t = document.getElementById('csT'); if (t) t.textContent = mmss((Date.now() - startAt) / 1000); }, 500);
    document.getElementById('csF').onsubmit = function (e) {
      e.preventDefault();
      var i = document.getElementById('csIn'), v = i.value.trim(); if (!v) return;
      i.value = ''; say(v);
    };
    if (mine) line(mine, true);
    queue(lines);
  }
  function line(text, me, cls) {
    var box = document.getElementById('csL'); if (!box) return null;
    var p = document.createElement('p'); if (me) p.className = 'me'; if (cls) p.className = cls; p.textContent = text;
    box.appendChild(p); box.scrollTop = 1e9; return p;
  }
  function queue(lines) { if (!cur) return; cur.q = cur.q.concat(lines || []); if (!cur.playing) play(); }
  function play() {
    if (!cur || cur.mode !== 'talk') return;
    var l = cur.q.shift();
    if (l == null) { cur.playing = false; return; }
    cur.playing = true; line(l);
    var go = function () { if (cur) cur.nextT = setTimeout(play, 450); };
    if (tts() && window.speechSynthesis) {
      try { var u = new SpeechSynthesisUtterance(l); u.lang = 'ko-KR'; u.rate = 1; u.pitch = .85; u.onend = go; u.onerror = go; speechSynthesis.speak(u); return; } catch (e) {}
    }
    cur.nextT = setTimeout(play, 900 + l.length * 70);
  }
  // 하영이 한 마디 → 이브 대답 (폰에 키가 있으면 바로, 없으면 GitHub 를 거쳐 느리게)
  async function say(text) {
    if (!cur || cur.mode !== 'talk' || !cur.m) return;
    line(text, true);
    cur.turns.push({ who: 'me', text: text, at: now() });
    cur.want = (cur.want || 0) + 1;
    if (cur.busy) return;                                          // 이브가 대답 만드는 중이면 다음에 같이
    cur.busy = true;
    var dots = line('…', false, 'dots');
    while (cur && cur.want) {
      cur.want = 0;
      var got = null, myCur = cur;
      if (gkey()) { try { got = await gem(sysPrompt(), turnPrompt(myCur)); } catch (e) { got = null; } }
      if (!got) got = await slowTurn(myCur);
      if (!cur || cur !== myCur || cur.mode !== 'talk') return;
      if (!got || !got.length) { dots.textContent = '(잘 안 들려요… 다시 말해 볼래요?)'; dots.className = 'dots fail'; cur.busy = false; return; }
      got.forEach(function (l) { cur.turns.push({ who: 'eve', text: l, at: now() }); });
      queue(got);
    }
    if (dots && dots.parentNode) dots.parentNode.removeChild(dots);
    if (cur) cur.busy = false;
  }
  async function slowTurn(c) {                                     // 키가 없을 때: 저장 → Actions(callturn) → 다시 읽기
    var a = app(); if (!a.ai || !a.saveChat) return null;
    var id = c.m.id, before = c.turns.filter(function (x) { return x.who === 'eve'; }).length;
    try {
      await a.saveChat(function (d) { d.chat.forEach(function (x) { if (x.id === id) x.call = Object.assign({}, x.call, { turns: c.turns }); }); }, '통화');
      var r = await a.ai('callturn', { target: id });
      if (r !== 'success') return null;
      var m = (a.store().chat || []).filter(function (x) { return x.id === id; })[0];
      var all = ((m && m.call && m.call.turns) || []).filter(function (x) { return x.who === 'eve'; });
      return all.slice(before).map(function (x) { return x.text; });
    } catch (e) { return null; }
  }
  function finish(byEve) {
    var dur = (Date.now() - startAt) / 1000, done = cur && cur.onEnd, c = cur;
    if (cur) { clearTimeout(cur.nextT); clearTimeout(cur.endT); }
    if (el) { var s = el.querySelector('.cs-st'); if (s) s.textContent = byEve ? '이브가 전화를 끊었어요' : '통화 종료'; }
    setTimeout(close, 900);
    if (done) done(Math.round(dur), c && c.turns && c.turns.length ? Object.assign({}, c.m.call, { turns: c.turns }) : null);
  }
  function save(id, patch) {
    var a = app(); if (!a.saveChat) return;
    a.saveChat(function (d) { d.chat.forEach(function (x) { if (x.id === id) Object.assign(x, patch); }); }, '통화').then(function () { a.render && a.render(); }).catch(function (e) { a.err && a.err(e); });
  }
  function ended(id, extra) { return function (dur, call) { var p = Object.assign({ dur: dur }, extra || {}); if (call) p.call = call; save(id, p); }; }

  // ---------------------------------------------------------------- 폰에서 바로 구글 AI 부르기 (설정 → 통화용 키)
  function gkey() { try { return localStorage.getItem('eve.gem_key') || ''; } catch (e) { return ''; } }
  function cfgx() { var a = app(); return (a.cfg && a.cfg()) || {}; }
  function uname() { return cfgx().user_name || '하영'; }
  function aname() { return cfgx().ai_name || (app().name && app().name()) || '이브'; }
  var JOSA = { '이(가)': ['이', '가'], '은(는)': ['은', '는'], '을(를)': ['을', '를'], '와(과)': ['과', '와'], '아(야)': ['아', '야'] };
  function josa(s) {
    return s.replace(/([가-힣])(이\(가\)|은\(는\)|을\(를\)|와\(과\)|아\(야\))/g, function (_, ch, j) { return ch + JOSA[j][(ch.charCodeAt(0) - 0xAC00) % 28 ? 0 : 1]; });
  }
  function names(s) { return josa(String(s || '').replace(/\{ai\}/g, aname()).replace(/\{user\}/g, uname())); }
  function sysPrompt() {
    var p = cfgx().prompt || {}, parts = [];
    [['character', ''], ['user', '{user}에 대해'], ['examples', '말투 예시'], ['rules', '절대 규칙']].forEach(function (k) {
      var v = String(p[k[0]] || '').trim(); if (v) parts.push((k[1] ? names(k[1]) + '\n' : '') + names(v));
    });
    parts.push(names('형식 규칙\n- 지금은 {ai}이(가) {user}와(과) 전화 통화 중이야. 실제로 소리 내어 하는 말만 써.\n- 행동 묘사(*…*, 괄호), 이름표, 따옴표는 쓰지 마.'));
    var ooc = [], re = /\*\s*OOC\s*[:：]\s*([\s\S]*?)\s*\*/gi, mm;
    ((app().store && app().store().chat) || []).forEach(function (r) { if (r.from === 'me' && r.text) { re.lastIndex = 0; while ((mm = re.exec(r.text))) ooc.push(mm[1]); } });
    if (ooc.length) parts.push(names('{user}의 지시 (OOC · 대화 밖에서 남긴 지시. 언급하지 말고 그대로 따를 것. 겹치면 나중 것 우선)\n') + ooc.map(function (t) { return '- ' + t; }).join('\n'));
    return parts.join('\n\n');
  }
  function when() {
    var d = new Date(), w = '일월화수목금토'[d.getDay()];
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + w + ') ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function context() {
    var st = (app().store && app().store()) || { chat: [] }, u = uname();
    var rows = (st.chat || []).filter(function (r) { return !(cur && cur.m && r.id === cur.m.id); }).slice(-16).map(function (r) {
      var who = r.from === 'me' ? u : '너';
      var t = r.call ? '(전화)' : r.stk ? '(이모티콘)' : r.sug ? '(추억 제안)' : r.img ? '(사진)' : String(r.text || '');
      return who + ': ' + t.slice(0, 200);
    });
    return '# 기억\n' + ((st.memory && st.memory.summary) || '(아직 없음)') + '\n\n' +
      (window.EveStatus ? '# 지금 너의 상태\n' + EveStatus().t + '\n\n' : '') +
      '# 최근 메신저 대화\n' + (rows.join('\n') || '(없음)') + '\n\n';
  }
  function turnPrompt(c) {
    var u = uname(), callc = (c.m && c.m.call) || {}, talkL = [];
    if (callc.said) talkL.push(u + ': ' + callc.said);
    (callc.lines || []).forEach(function (l) { talkL.push('너: ' + l); });
    c.turns.forEach(function (x) { talkL.push((x.who === 'me' ? u + ': ' : '너: ') + x.text); });
    return names('지금은 ' + when() + '. 너는 지금 {user}와(과) 전화 통화 중이야.\n\n') + context() +
      '# 지금까지 통화 (마지막이 방금)\n' + talkL.slice(-30).join('\n') + '\n\n' +
      names('# 쓰는 법\n- {user}이(가) 방금 한 말에 전화로 대답해. 한 줄에 한 문장씩 1~3줄. 전화 말투, 짧게, 네 말투 그대로. 따옴표·이름표·지문 없이.');
  }
  function openPrompt(said) {
    return names('지금은 ' + when() + '. {user}이(가) 너에게 전화를 걸었고, 네가 받았어.' + (said ? '\n{user}이(가) 전화로 먼저 한 말: "' + said + '" — 이 말에 이어서 대답해.' : '') + '\n\n') + context() +
      '# 쓰는 법\n- 전화를 받아서 하는 말을 한 줄에 한 문장씩 2~4줄. 전화 말투, 짧게, 네 말투 그대로. 따옴표·이름표·지문 없이.';
  }
  function toLines(text) {
    return String(text || '').replace(/\*[^*\n]+\*/g, '').split('\n').map(function (x) {
      return x.trim().replace(/^[-·•]\s*/, '').replace(/^(이브|이온|차이온|너)\s*[:：]\s*/, '').replace(/^["“”']+|["“”']+$/g, '').trim();
    }).filter(Boolean).slice(0, 4).map(function (x) { return x.slice(0, 160); });
  }
  async function gem(sys, prompt) {
    var c = cfgx(), m = c.models || {}, list = [].concat(m.light || [], m.main || []).map(function (x) { return String(x).trim(); }).filter(Boolean);
    list = list.filter(function (x, i) { return list.indexOf(x) === i; }); if (!list.length) list = ['gemini-2.5-flash'];
    var SAFE = ['HARM_CATEGORY_HARASSMENT', 'HARM_CATEGORY_HATE_SPEECH', 'HARM_CATEGORY_DANGEROUS_CONTENT', 'HARM_CATEGORY_SEXUALLY_EXPLICIT'].map(function (k) { return { category: k, threshold: 'BLOCK_ONLY_HIGH' }; });
    for (var i = 0; i < list.length; i++) {
      var thinks = [{ thinkingLevel: 'low' }, { thinkingBudget: 0 }, null];
      for (var j = 0; j < thinks.length; j++) {
        var gc = { temperature: Number(c.temperature) || 1, maxOutputTokens: 2048 }; if (thinks[j]) gc.thinkingConfig = thinks[j];
        var ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, 30000), r, txt;
        try {
          r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(list[i]) + ':generateContent', {
            method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': gkey() },
            body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: gc, safetySettings: SAFE })
          });
          txt = await r.text();
        } catch (e) { clearTimeout(to); break; }
        clearTimeout(to);
        if (r.ok) {
          var d = {}; try { d = JSON.parse(txt); } catch (e) {}
          var parts = (((d.candidates || [])[0] || {}).content || {}).parts || [];
          var out = toLines(parts.filter(function (p) { return !p.thought; }).map(function (p) { return p.text || ''; }).join(''));
          if (out.length) return out;
          break;
        }
        if (r.status === 400 && /think/i.test(txt)) continue;       // 이 모델은 그 생각 설정을 모름 → 다른 설정으로
        if (r.status === 401 || r.status === 403 || (r.status === 400 && /api key/i.test(txt))) { var a = app(); a.toast && a.toast('통화용 구글 키가 맞지 않아요. 설정에서 확인해 주세요', 4000); return null; }
        break;                                                         // 한도(429) · 모델 이름 틀림 → 다음 모델
      }
    }
    return null;
  }
  function now() { var a = app(); return a.stamp ? a.stamp() : new Date().toISOString(); }
  function newId() { return 'a' + Date.now().toString(16) + Math.random().toString(16).slice(2, 8); }

  // 하영이 걸기 → (키 있으면 바로 / 없으면 Actions 가 이브 대사를 쓰면) 통화 시작
  async function back(said) {
    var a = app(); if (!a.ai) return;
    var since = new Date().toISOString();
    cur = { mode: 'dial' };
    screen(face('신호 가는 중…') + '<div class="cs-st">연결 중…</div><div class="cs-btns"><button class="cs-no" data-cs="cancel">끊기</button></div>');
    if (gkey()) {
      var t0 = Date.now(), lines = null;
      try { lines = await gem(sysPrompt(), openPrompt(said)); } catch (e) { lines = null; }
      if (!cur || cur.mode !== 'dial') return;
      if (lines && lines.length) {
        await new Promise(function (ok) { setTimeout(ok, Math.max(0, 2500 - (Date.now() - t0))); });   // 신호음 조금은 듣고
        if (!cur || cur.mode !== 'dial') return;
        var m = { id: newId(), from: 'ai', text: '', at: now(), model: 'phone', callState: 'answered',
          call: Object.assign({ by: 'me', lines: lines }, said ? { said: said } : {}) };
        try { await a.saveChat(function (d) { d.chat.push(m); }, '통화'); } catch (e) { }
        a.render && a.render();
        cur = { m: m, mode: 'talk' };
        talk(lines, ended(m.id), said, m);
        return;
      }
    }
    var res = await a.ai('call', said ? { target: said.slice(0, 200) } : {});
    if (!cur || cur.mode !== 'dial') return;                     // 그 사이 끊음
    if (res !== 'success') { el.querySelector('.cs-st').textContent = '이브가 받지 않아요'; setTimeout(close, 1800); return; }
    var st = a.store ? a.store() : { chat: [] };
    var m2 = st.chat.filter(function (x) { return x.call && x.call.by === 'me' && Date.parse(x.at) > Date.parse(since) - 60000; }).pop();
    if (!m2) { el.querySelector('.cs-st').textContent = '이브가 받지 않아요'; setTimeout(close, 1800); return; }
    cur = { m: m2, mode: 'talk' };
    talk(m2.call.lines || [], ended(m2.id), m2.call.said, m2);
  }

  function onClick(e) {
    var b = e.target.closest('[data-cs]'); if (!b) return;
    var k = b.dataset.cs;
    if (k === 'yes' && cur && cur.m) { var m = cur.m; save(m.id, { callState: 'answered' }); talk(m.call.lines || [], ended(m.id, { callState: 'answered' }), null, m); }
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
