/* sns/app.js — 캐릭터의 공계 · 비계 타임라인. 데이터는 ../core.js 의 Core 로만 (data/sns.json · data/config.json) */
(function () {
    'use strict';
    var SNS = 'data/sns.json', CONFIG = 'data/config.json';
    var EMPTY = function () { return { posts: [] }; };
    var STYLE = {
        pub: '공식 계정. 보는 눈이 많아서 짧고 건조한 공지 톤, 마침표로 끝나는 말. 일정·임무 관련 근황이나 짧은 감사 정도. 사생활과 연애는 절대 드러내지 않음.',
        priv: '비공개 계정. {user}와(과) 둘만 맞팔이라 {user} 말고는 아무도 못 봄. 여전히 무뚝뚝하지만 솔직한 혼잣말, 피곤함, 속마음, {user} 생각이 새어 나옴. 짧고 즉흥적.'
    };
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function linkify(s) {
        return esc(s).replace(/(https?:\/\/[^\s<]+[^\s<.,!?)\]'"])/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>')
            .replace(/(^|[\s(])(#[^\s#.,!?()]+)/g, '$1<a>$2</a>').replace(/(^|[\s(])(@[A-Za-z0-9_]+)/g, '$1<a>$2</a>');
    }
    function stamp(d = new Date()) {
        const p = n => String(Math.abs(n)).padStart(2, '0'), o = -d.getTimezoneOffset();
        return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
             + `${o >= 0 ? '+' : '-'}${p(Math.trunc(o / 60))}:${p(o % 60)}`;
    }
    const uid = pre => pre + Date.now().toString(16) + Math.random().toString(16).slice(2, 6);
    function ago(at) {
        var d = new Date(at), s = (Date.now() - d.getTime()) / 1000;
        if (s < 60) return '방금';
        if (s < 3600) return Math.floor(s / 60) + '분';
        if (s < 86400) return Math.floor(s / 3600) + '시간';
        var n = new Date();
        return (d.getFullYear() !== n.getFullYear() ? d.getFullYear() + '년 ' : '') + (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
    }
    function fullTime(at) {
        var d = new Date(at), h = d.getHours();
        return (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + ':' + String(d.getMinutes()).padStart(2, '0') + ' · ' + d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
    }
    function fmt(n) { n = Number(n) || 0; return n >= 10000 ? (n / 10000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '') + '만' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + '천' : String(n); }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function isTouch() { return window.matchMedia('(pointer: coarse)').matches; }
    var I = {
        rt: '<svg class="rti" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M4 9V7.5A2.5 2.5 0 0 1 6.5 5H17m0 0-3-3m3 3-3 3M20 15v1.5a2.5 2.5 0 0 1-2.5 2.5H7m0 0 3 3m-3-3 3-3"/></svg>',
        lock: '<svg class="lock" viewBox="0 0 24 24"><path fill="currentColor" d="M17.5 7H17v-.25A5 5 0 0 0 12 1.75a5 5 0 0 0-5 5V7h-.5A2.5 2.5 0 0 0 4 9.5v10A2.5 2.5 0 0 0 6.5 22h11a2.5 2.5 0 0 0 2.5-2.5v-10A2.5 2.5 0 0 0 17.5 7ZM13 14.7V17h-2v-2.3a2 2 0 1 1 2 0ZM15 7H9v-.25a3 3 0 0 1 6 0Z"/></svg>',
        reply: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M4.5 11a7.5 7.5 0 0 1 7.5-7.5h.5a7 7 0 0 1 7 7c0 4-3.3 7-7.4 7.4L7 21v-3.6A7.3 7.3 0 0 1 4.5 11Z"/></svg>',
        heart: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M12 20.3s-7.6-4.6-9-9.4C2 7.4 4.3 4.6 7.3 4.6c2 0 3.6 1.1 4.7 2.8 1.1-1.7 2.7-2.8 4.7-2.8 3 0 5.3 2.8 4.3 6.3-1.4 4.8-9 9.4-9 9.4z"/></svg>'
    };

    // ------------------------------------------------------------ 토스트 · 모달 · 시트
    var tt;
    function toast(m, ms) { var t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, ms || 2200); }
    function modal(html, fn) { var m = $('#modal'), b = $('#modalBox'); b.innerHTML = html; m.hidden = false; m.onclick = function (e) { if (e.target === m) closeModal(); }; if (fn) fn(b); }
    function closeModal() { $('#modal').hidden = true; $('#modalBox').innerHTML = ''; }
    function ask(text, ok, danger) {
        return new Promise(function (res) {
            modal('<p>' + esc(text) + '</p><div class="acts2"><button class="ghost" data-a="no">취소</button><button class="ghost ' + (danger ? 'danger' : '') + '" data-a="yes">' + esc(ok || '확인') + '</button></div>', function (b) {
                b.onclick = function (e) { var a = e.target.getAttribute('data-a'); if (!a) return; closeModal(); res(a === 'yes'); };
            });
            $('#modal').onclick = function (e) { if (e.target === $('#modal')) { closeModal(); res(false); } };
        });
    }
    function menu(items) {
        modal('<div class="menu">' + items.map(function (it, i) { return '<button data-i="' + i + '" class="' + (it.danger ? 'danger' : '') + '">' + esc(it.label) + '</button>'; }).join('') + '</div>', function (b) {
            b.onclick = function (e) { var i = e.target.getAttribute('data-i'); if (i == null) return; closeModal(); items[+i].fn(); };
        });
    }
    var sheetStack = [];
    function sheet(title, render) {          // render(body, foot) — 다시 그릴 수 있게 함수로
        sheetStack.push({ title: title, render: render });
        drawSheet();
    }
    function drawSheet() {
        var top = sheetStack[sheetStack.length - 1];
        if (!top) { $('#sheet').hidden = true; return; }
        $('#sheetTitle').textContent = top.title;
        var body = $('#sheetBody'), foot = $('#sheetFoot');
        var y = body.getAttribute('data-k') === top.title ? body.scrollTop : 0;
        foot.innerHTML = ''; top.render(body, foot); body.setAttribute('data-k', top.title); body.scrollTop = y;
        $('#sheet').hidden = false;
    }
    function back() { sheetStack.pop(); $('#sheetBody').removeAttribute('data-k'); drawSheet(); if (!sheetStack.length) renderFeed(); }
    $('#sheetBack').onclick = back;
    function copy(t) {
        var ok = function () { toast('복사했어요'); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, ok); else ok();
    }
    function longPress(el, fn) {
        var t = null, sx = 0, sy = 0, fired = false;
        el.addEventListener('touchstart', function (e) { fired = false; var p = e.touches[0]; sx = p.clientX; sy = p.clientY; t = setTimeout(function () { t = null; fired = true; fn(); }, 500); }, { passive: true });
        el.addEventListener('touchmove', function (e) { var p = e.touches[0]; if (t && (Math.abs(p.clientX - sx) > 10 || Math.abs(p.clientY - sy) > 10)) { clearTimeout(t); t = null; } }, { passive: true });
        el.addEventListener('touchend', function (e) { if (t) { clearTimeout(t); t = null; } if (fired) e.preventDefault(); });
        el.addEventListener('click', function (e) { if (fired) { e.stopPropagation(); e.preventDefault(); fired = false; } }, true);
        el.addEventListener('contextmenu', function (e) { e.preventDefault(); if (!isTouch()) fn(); });
    }
    function autoGrow(ta) { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 2, 300) + 'px'; }
    function fail(e, where) {
        if (e && e.code === 'notoken') { toast('GitHub 토큰을 넣어 주세요'); return showWizard(); }
        if (e && e.code === 'nokey') { toast('열쇠를 넣어 주세요'); return showWizard(); }
        if (e && e.code === 'badkey') return toast('열쇠가 맞지 않아요', 3000);
        toast((where ? where + ' 실패: ' : '') + (e && e.message ? e.message : '오류'), 3000);
    }

    // ------------------------------------------------------------ 상태
    var cfg = {}, sns = EMPTY(), filter = 'all', photos = {};
    var genBusy = false, replyBusy = false, replyTimer = null;
    function S() { return cfg.sns || {}; }
    function prof(acct) {
        var s = S()[acct] || {}, a = cfg.ai_name || 'AI', u = cfg.user_name || '나';
        var d = { pub: [a, '@official'], priv: [a, '@private'], me: [u, '@me'] }[acct];
        return { name: s.name || d[0], handle: s.handle || d[1], bio: s.bio || '', photo: s.photo || (acct !== 'me' ? cfg.ai_photo : '') || '' };
    }
    function ava(acct, cls) {
        var p = prof(acct), u = photos[acct];
        return '<span class="ava ' + acct + ' ' + (cls || '') + '"' + (u ? ' style="background-image:url(' + u + ')"' : '') + '>' + (u ? '' : esc(p.name.charAt(0))) + '</span>';
    }
    async function loadPhotos() {
        for (var a of ['pub', 'priv', 'me']) {
            var p = prof(a).photo;
            try { photos[a] = p ? await Core.imageURL(p) : ''; } catch (e) { photos[a] = ''; }
        }
    }
    async function loadAll(quiet) {
        try {
            var r = await Promise.all([Core.readJSON(CONFIG, {}), Core.readJSON(SNS, EMPTY())]);
            cfg = r[0].data || {}; sns = r[1].data || EMPTY(); sns.posts = sns.posts || [];
            await loadPhotos();
            $('#meBtn').innerHTML = ava('me');
            if (sheetStack.length) drawSheet(); else renderFeed();
        } catch (e) { if (!quiet) fail(e, '불러오기'); }
    }
    function post(id) { return sns.posts.filter(function (p) { return p.id === id; })[0]; }
    async function save(mutate, msg) {
        var next = await Core.modifyJSON(SNS, EMPTY(), function (d) { d.posts = d.posts || []; mutate(d); d.updated_at = stamp(); }, msg);
        sns = next; return next;
    }

    // ------------------------------------------------------------ 설치
    function showWizard() {
        $('#main').hidden = true;
        var w = $('#wizard'); w.hidden = false;
        w.innerHTML = '<h1>이브 SNS 시작하기</h1><p class="note">이브 메신저 앱과 같은 <b>GitHub 토큰</b>과 <b>열쇠</b>를 넣어 주세요. 저장소: <b>' + esc(Core.repo()) + '</b></p>' +
            '<h2>1. GitHub 토큰</h2><div class="field"><input type="password" id="wT" placeholder="github_pat_…" autocomplete="off"></div>' +
            '<h2>2. 열쇠</h2><div class="field"><input type="password" id="wK" placeholder="이브 앱에서 쓰는 열쇠" autocomplete="off"></div>' +
            '<button class="pill wide" id="wGo" style="padding:12px">시작</button>';
        $('#wT').value = Core.token(); $('#wK').value = Core.keyText();
        $('#wGo').onclick = async function () {
            var t = $('#wT').value.trim(), k = $('#wK').value.replace(/\s+/g, '');
            if (!t || !k) return toast('둘 다 넣어 주세요');
            this.disabled = true;
            Core.token(t); Core.keyText(k);
            try {
                var c = await Core.readJSON(CONFIG, null);
                if (!c.data) { toast('이브 앱에서 먼저 시작해 주세요', 3500); this.disabled = false; return; }
                $('#wizard').hidden = true; $('#main').hidden = false; loadAll();
            } catch (e) {
                this.disabled = false;
                if (e.code === 'badkey') { Core.keyText(''); toast('열쇠가 맞지 않아요', 3000); }
                else if (e.status === 401 || e.status === 404) { Core.token(''); toast('토큰이 틀렸거나 권한이 없어요', 3000); }
                else fail(e, '확인');
            }
        };
    }

    // ------------------------------------------------------------ 타임라인
    // '@rt @누구 내용' / 'RT @누구: 내용' → 리트윗한 글
    var RT_RE = /^\s*(?:@rt|RT)\b\s*[:：]?\s*(?:(@[\w.]+)\s*[:：]?\s*)?([\s\S]*)$/i;
    function rtOf(p) { var m = p && p.acct === 'me' && RT_RE.exec(String(p.text || '')); return m && m[2].trim() ? { by: m[1] || '', text: m[2].trim() } : null; }
    function body(p) {
        var r = rtOf(p);
        if (!r) return '<div class="txt">' + linkify(p.text) + '</div>';
        return '<div class="rtq"><div class="rth">' + I.rt + (r.by ? '<b>' + esc(r.by) + '</b>' : '<b>리트윗한 글</b>') + '</div><div class="txt">' + linkify(r.text) + '</div></div>';
    }
    function aiText(p) {
        var r = rtOf(p);
        return r ? Gem.josa('(리트윗: ' + (cfg.user_name || '나') + '이(가) ' + (r.by || '다른 사람') + '의 글을 퍼 옴. ' + (cfg.user_name || '나') + '이(가) 쓴 글이 아님) "' + r.text + '"') : (p.text || '');
    }
    function postHTML(p, opts) {
        opts = opts || {};
        var pr = prof(p.acct), reps = p.replies || [];
        var likes = likeN(p);
        var html = '<article class="post" data-id="' + esc(p.id) + '">' +
            '<button class="avbtn" data-prof="' + p.acct + '">' + ava(p.acct) + '</button><div class="bd">' +
            '<div class="hd"><b>' + esc(pr.name) + '</b>' + (p.acct === 'priv' ? I.lock : '') + '<span class="h">' + esc(pr.handle) + '</span><span class="t">· ' + ago(p.at) + '</span><button class="more" data-more="' + esc(p.id) + '" aria-label="더보기">···</button></div>' +
            (rtOf(p) ? '<div class="rtby">' + I.rt + esc(prof('me').name) + '님이 리트윗함</div>' : '') + body(p) + pic(p);
        if (opts.isReply) return html + '</div></article>';
        html += '<div class="acts"><button data-open="' + esc(p.id) + '">' + I.reply + '<span>' + (reps.length || '') + '</span></button>' +
            '<button data-like="' + esc(p.id) + '" class="' + (p.liked ? 'liked' : '') + '">' + I.heart + '<span>' + (likes ? fmt(likes) : '') + '</span></button></div>';
        if (p.acct === 'me' && p.ai_liked) html += '<div class="liked-by">' + I.heart + '<span>' + esc(prof('priv').name) + '님이 좋아합니다</span></div>';
        if (reps.length) {
            var lr = reps[reps.length - 1];
            html += '<div class="lastrep"><b>' + esc(prof(lr.acct).name) + '</b> ' + esc(String(lr.text || '').slice(0, 80)) + (reps.length > 1 ? ' <span class="more2">· 답글 ' + reps.length + '개</span>' : '') + '</div>';
        }
        html += '<button class="quickrep" data-qr="' + esc(p.id) + '">' + ava('me') + '<span>답글 달기…</span></button>';
        return html + '</div></article>';
    }
    // 비계는 둘만 맞팔 → 하트는 하영 것 하나뿐
    function likeN(p) { return (p.acct === 'priv' ? 0 : Number(p.likes) || 0) + (p.liked ? 1 : 0); }
    // 생일 (설정에서 바꿀 수 있음, 월-일)
    function bday(who) { var v = String(S()[who === 'me' ? 'bday_me' : 'bday_ai'] || (who === 'me' ? '10-12' : '12-24')); return /^\d{1,2}-\d{1,2}$/.test(v) ? v : ''; }
    function bdayLeft(who) {
        var b = bday(who); if (!b) return -1;
        var n = new Date(), t = new Date(n.getFullYear(), n.getMonth(), n.getDate()), m = +b.split('-')[0] - 1, d = +b.split('-')[1];
        var x = new Date(n.getFullYear(), m, d); if (x < t) x = new Date(n.getFullYear() + 1, m, d);
        return Math.round((x - t) / 864e5);
    }
    function bdayText(who) { var b = bday(who); return b ? (+b.split('-')[0]) + '월 ' + (+b.split('-')[1]) + '일' : ''; }
    function bdayBanner() {
        var a = bdayLeft('ai'), m = bdayLeft('me'), nm = prof('priv').name, h = '';
        if (a === 0) h = '<div class="bdbar"><span>🎂 오늘은 <b>' + esc(nm) + '</b>님 생일이에요!</span><button data-bdw>축하 글 쓰기</button></div>';
        else if (m === 0) h = '<div class="bdbar me"><span>🎂 오늘은 <b>' + esc(prof('me').name) + '</b>님 생일이에요!</span></div>';
        else if (a > 0 && a <= 7) h = '<div class="bdbar soon"><span>🎈 ' + esc(nm) + '님 생일까지 <b>' + a + '일</b></span><button data-bdw>미리 축하하기</button></div>';
        return h;
    }
    function pic(p) {
        if (p.img) return '<div class="pic photo"><img data-img="' + esc(p.img) + '" alt="사진"></div>';
        return p.scene && window.Scenes ? '<div class="pic">' + Scenes.svg(p.scene) + '</div>' : '';
    }
    function hydrate(box) {                      // 암호화된 사진 풀어서 띄우기
        $$('img[data-img]', box).forEach(function (im) {
            var path = im.getAttribute('data-img'); im.removeAttribute('data-img');
            Core.imageURL(path).then(function (u) { if (u) im.src = u; }).catch(function () { });
        });
    }
    function renderFeed() {
        var box = $('#feed');
        var list = sns.posts.filter(function (p) { return filter === 'all' || p.acct === filter; }).slice().sort(function (a, b) { return a.at < b.at ? 1 : -1; });
        var wait = Gem.key() ? '(몇 초)' : '(1분쯤)';
        var html = bdayBanner() + '<div class="newbar">' + (genBusy ? '<button class="newbtn" disabled>✨ ' + (genBusy === 'pub' ? '공계' : '비계') + ' 새 글 쓰는 중… ' + wait + '</button>' :
            '<button class="newbtn" data-gen="pub">📢 공계 새 글</button><button class="newbtn priv" data-gen="priv">' + I.lock + ' 비계 새 글</button>') + '</div>';
        if (!Gem.key()) html += '<button class="nokey" id="nokey">⚡ 답이 느려요? 설정에서 키를 넣으면 몇 초 만에 와요</button>';
        html += list.length ? list.map(function (p) { return postHTML(p); }).join('') :
            '<div class="empty">' + (filter === 'me' ? '아직 내가 쓴 글이 없어요.<br>오른쪽 아래 ＋로 써 보세요.' : '아직 글이 없어요.<br>위의 <b>공계 / 비계 새 글</b>을 눌러 보세요.') + '</div>';
        var y = box.scrollTop;
        box.innerHTML = html; box.scrollTop = y;
        if ($('#nokey')) $('#nokey').onclick = function () { $('#setBtn').click(); };
        $$('[data-gen]', box).forEach(function (b) { b.onclick = function () { generate(b.getAttribute('data-gen')); }; });
        $$('[data-bdw]', box).forEach(function (b) { b.onclick = function () { compose(prof('priv').handle + ' 생일 축하해요 🎂 '); }; });
        bindPosts(box);
    }
    function bindPosts(box) {
        hydrate(box);
        $$('.post[data-id]', box).forEach(function (el) {
            var id = el.getAttribute('data-id');
            el.addEventListener('click', function (e) {
                if (e.target.closest('[data-like],[data-prof],[data-more],[data-qr],[data-rto],a')) return;
                if (el.classList.contains('noopen')) return;
                openPost(id);
            });
            longPress(el, function () { postMenu(id, el.getAttribute('data-parent')); });
        });
        $$('[data-more]', box).forEach(function (b) {
            b.onclick = function (e) { e.stopPropagation(); var art = b.closest('.post'); postMenu(b.getAttribute('data-more'), art && art.getAttribute('data-parent')); };
        });
        $$('[data-like]', box).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); toggleLike(b.getAttribute('data-like')); }; });
        $$('[data-qr]', box).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); openPost(b.getAttribute('data-qr'), ''); }; });
        $$('[data-rto]', box).forEach(function (b) {
            b.onclick = function (e) {
                e.stopPropagation();
                var ta = $('#rt'); if (!ta) return;
                var tag = b.getAttribute('data-rto') + ' ';
                if (ta.value.indexOf(tag) !== 0) ta.value = tag + ta.value;
                ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); ta.oninput && ta.oninput();
            };
        });
        $$('[data-prof]', box).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); openProfile(b.getAttribute('data-prof')); }; });
    }
    $$('#filters button').forEach(function (b) {
        b.onclick = function () { filter = b.getAttribute('data-f'); $$('#filters button').forEach(function (x) { x.classList.toggle('on', x === b); }); $('#feed').scrollTop = 0; renderFeed(); };
    });

    async function toggleLike(id) {
        var p = post(id); if (!p) return;
        p.liked = !p.liked; redraw();
        try { await save(function (d) { var x = d.posts.filter(function (q) { return q.id === id; })[0]; if (x) x.liked = p.liked; }, '좋아요'); }
        catch (e) { p.liked = !p.liked; redraw(); fail(e, '좋아요'); }
    }
    function redraw() { if (sheetStack.length) drawSheet(); else renderFeed(); }

    function postMenu(id, parentId) {
        if (parentId) {
            var par = post(parentId), r = par && (par.replies || []).filter(function (x) { return x.id === id; })[0]; if (!r) return;
            return menu([
                { label: '📋 복사', fn: function () { copy(r.text); } },
                { label: '✏️ 수정', fn: function () { editText('댓글 수정', r.text, function (d, v) { var x = d.posts.filter(function (q) { return q.id === parentId; })[0]; (x && x.replies || []).forEach(function (y) { if (y.id === id) { y.text = v; y.edited = true; } }); }); } },
                { label: '🗑 댓글 삭제', danger: true, fn: async function () {
                    if (!(await ask('이 댓글을 지울까요?', '삭제', true))) return;
                    try { await save(function (d) { var x = d.posts.filter(function (q) { return q.id === parentId; })[0]; if (x) x.replies = (x.replies || []).filter(function (y) { return y.id !== id; }); }, '댓글 삭제'); redraw(); }
                    catch (e) { fail(e, '삭제'); }
                } }
            ]);
        }
        var p = post(id); if (!p) return;
        menu([
            { label: '📋 복사', fn: function () { copy(p.text); } },
            { label: '✏️ 수정', fn: function () { editText('게시물 수정', p.text, function (d, v) { d.posts.forEach(function (q) { if (q.id === id) { q.text = v; q.edited = true; } }); }); } },
            { label: '🗑 게시물 삭제', danger: true, fn: async function () {
                if (!(await ask('이 게시물을 지울까요?', '삭제', true))) return;
                try { await save(function (d) { d.posts = d.posts.filter(function (q) { return q.id !== id; }); }, '게시물 삭제'); if (sheetStack.length) back(); else renderFeed(); }
                catch (e) { fail(e, '삭제'); }
            } }
        ]);
    }

    function editText(title, text, apply) {
        modal('<p><b>' + esc(title) + '</b></p><textarea id="edT" class="edt" maxlength="600"></textarea><div class="acts2"><button class="ghost" data-a="no">취소</button><button class="ghost" data-a="yes" style="color:var(--accent)">저장</button></div>', function (b) {
            var t = $('#edT', b); t.value = text || ''; setTimeout(function () { t.focus(); }, 60);
            b.onclick = async function (e) {
                var a = e.target.getAttribute('data-a'); if (!a) return;
                var v = t.value.trim(); closeModal();
                if (a !== 'yes' || !v || v === text) return;
                try { await save(function (d) { apply(d, v); }, '수정'); redraw(); toast('고쳤어요'); } catch (er) { fail(er, '수정'); }
            };
        });
    }

    // ------------------------------------------------------------ 폰에서 바로 AI (통화용 키가 있을 때) — 없으면 GitHub Actions
    async function chatData() { try { var r = await Core.readJSON('data/chat.json', { chat: [] }); return r.data || { chat: [] }; } catch (e) { return { chat: [] }; } }
    function whoLabel(acct) { var p = prof(acct); return p.name + '(' + p.handle + ', ' + { pub: '공계', priv: '비계', me: (cfg.user_name || '나') + '의 계정' }[acct] + ')'; }
    function snsSystem(chat) {
        var st = S();
        return Gem.character(cfg, chat.chat) + '\n\n' + Gem.names(cfg,
            'SNS 상황\n- {ai}은(는) 트위터 같은 SNS에 계정이 두 개 있어. {user}와(과)는 두 계정 다 맞팔이야.\n' +
            '- 공계 ' + whoLabel('pub') + ': ' + (st.style_pub || STYLE.pub) + '\n' +
            '- 비계 ' + whoLabel('priv') + ': ' + (st.style_priv || STYLE.priv) + '\n' +
            '- {user}의 계정: ' + whoLabel('me') + '\n' +
            '- 행동 묘사(*…*)는 쓰지 말고 실제로 올릴 글만 써. 해시태그·이모지는 계정 분위기에 맞게 아주 가끔.');
    }
    function chatLines(chat, n) {
        var cut = Date.now() - 2 * 864e5, u = cfg.user_name || '나', a = cfg.ai_name || '이브';
        var rows = (chat.chat || []).filter(function (r) { return Date.parse(r.at) >= cut; }).slice(-n);
        if (!rows.length) rows = (chat.chat || []).slice(-6);
        return rows.map(function (r) {
            var t = r.call ? '(전화)' : r.stk ? '(이모티콘)' : r.sug ? '(추억 제안)' : r.img ? '(사진)' : String(r.text || '');
            return '[' + String(r.at).slice(5, 16).replace('T', ' ') + '] ' + (r.from === 'me' ? u : a) + ': ' + t.slice(0, 200);
        }).join('\n') || '(없음)';
    }
    function bdayNote() {
        var a = bdayLeft('ai'), m = bdayLeft('me'), u = cfg.user_name || '나';
        if (a === 0) return '- 오늘은 너의 생일이야. 글에 자연스럽게 묻어나게 (공계엔 팬들 축하에 짧은 감사, 비계엔 속마음).\n';
        if (m === 0) return Gem.josa('- 오늘은 ' + u + '의 생일이야. 비계에 ' + u + ' 생각이 묻어나게.\n');
        if (a > 0 && a <= 3) return '- ' + a + '일 뒤가 너의 생일이야 (굳이 말 안 해도 됨).\n';
        return '';
    }
    function memo(chat) { return '# 기억\n' + ((chat.memory && chat.memory.summary) || '(아직 없음)') + '\n\n'; }
    function timelineText() {
        return sns.posts.slice().sort(function (a, b) { return a.at < b.at ? -1 : 1; }).slice(-15).map(function (p) {
            return '[' + String(p.at).slice(5, 16).replace('T', ' ') + '] ' + whoLabel(p.acct) + ': ' + aiText(p) + (p.scene || p.img ? ' (사진)' : '') +
                (p.replies || []).slice(-4).map(function (r) { return '\n    ↳ ' + whoLabel(r.acct) + ': ' + (r.text || ''); }).join('');
        }).join('\n') || '(아직 글 없음)';
    }
    var SCN = { night: '밤 도시 야경', garden: '밤 정원', alley: '골목길', harbor: '밤바다 항구', rooftop: '옥상', river: '강변', park: '눈 덮인 공원', food: '음식', rain: '비 오는 창밖', snow: '눈 내리는 풍경', sofa: '집 소파' };
    function keyTrouble(r) { if (r && r.error === 'key') toast('통화용 구글 키가 맞지 않아요. 이브 앱 설정에서 확인해 주세요. 이번엔 느린 길로 할게요', 4500); }
    async function fastGenerate(acct) {
        if (!Gem.key()) return false;
        var chat = await chatData(), u = cfg.user_name || '나';
        var want = acct === 'pub' ? '공계 글만 1개 (공식 계정 말투).' : '비계 글만 1~2개.';
        var prompt = '지금은 ' + Gem.when() + '.\n' + memo(chat) + (window.EveStatus ? '# 지금 너의 상태\n' + EveStatus().t + '\n\n' : '') +
            Gem.josa('# 최근 ' + u + '와(과)의 메신저 대화 (참고만. 대화 내용을 그대로 옮기지 말 것)\n') + chatLines(chat, 20) + '\n\n' +
            '# 지금까지 타임라인 (마지막이 최신)\n' + timelineText() + '\n\n' +
            '# 할 일\n지금 시점에 새로 올릴 글을 써. ' + want + ' 앞의 글과 겹치지 않게, 요즘 상황과 감정이 묻어나게.\n' +
            '- 한 글은 280자 이내. 비계는 더 짧고 즉흥적이어도 좋아.\n' +
            '- 공계 글에는 팬들이 눌렀을 법한 좋아요 수(likes)를 숫자로, 비계 글은 0 (둘만 맞팔이라 하트는 ' + (cfg.user_name || '나') + '만 누를 수 있음).\n' + bdayNote() +
            '- 사진을 같이 올릴 만하면 scene에 하나 골라 (아니면 빈 문자열, 사진은 가끔만): ' + Object.keys(SCN).map(function (k) { return k + '=' + SCN[k]; }).join(', ') + '\n' +
            '- JSON만 출력: {"posts":[{"text":"글","likes":123,"scene":""}]}';
        var r = await Gem.call(cfg, snsSystem(chat), prompt, { json: true });
        if (!r.text) { keyTrouble(r); return false; }
        var d = Gem.json(r.text) || {}, raw = (Array.isArray(d) ? d : d.posts) || [], now = Date.now(), out = [];
        raw.filter(function (p) { return p && String(p.text || '').trim(); }).slice(0, acct === 'pub' ? 1 : 2).forEach(function (p, i, arr) {
            var it = { id: uid('p'), acct: acct, text: String(p.text).trim().slice(0, 600), at: stamp(new Date(now - 7 * 60000 * (arr.length - 1 - i))), likes: Math.max(0, parseInt(p.likes, 10) || 0), replies: [], model: r.model };
            if (SCN[p.scene]) it.scene = p.scene;
            out.push(it);
        });
        if (!out.length) return false;
        await save(function (dd) { out.forEach(function (it) { dd.posts.push(it); }); }, 'SNS 새 글 (폰)');
        return true;
    }
    async function fastReply() {
        if (!Gem.key()) return false;
        var jobs = sns.posts.filter(pendingFor).slice(-5); if (!jobs.length) return true;
        var chat = await chatData(), u = cfg.user_name || '나', sys = snsSystem(chat), done = 0;
        for (var i = 0; i < jobs.length; i++) {
            var p = jobs[i], owner = p.acct, imgs = [];
            if (p.img) { try { imgs = [{ mime: 'image/jpeg', data: await Gem.blobB64(await Core.imageURL(p.img)) }]; } catch (e) { } }
            var thread = (p.replies || []).map(function (x) { return '    ↳ ' + whoLabel(x.acct) + ': ' + (x.text || ''); }).join('\n');
            var rule = owner === 'me' && rtOf(p) ? Gem.josa('이 글은 ' + u + '이(가) 다른 사람 글을 리트윗(알티)한 거야. 왜 퍼 왔을지 생각하면서 그 글 내용에 대한 네 반응을 댓글로 달아 (보통은 비계). 좋아요도 누를지 정해.')
                : owner === 'me' ? Gem.josa('이 글은 ' + u + '이(가) 쓴 글이야. 공계·비계 중 어울리는 계정으로 댓글을 달아 (보통은 비계, 다른 사람도 보는 걸 의식하면 공계). 좋아요도 누를지 정해.')
                : Gem.josa('이 글은 네 ' + (owner === 'pub' ? '공계' : '비계') + ' 글이고, ' + u + '이(가) 댓글을 달았어. 같은 계정(' + owner + ')으로 답글을 달아.');
            var prompt = memo(chat) + '# 최근 메신저 대화 (참고)\n' + chatLines(chat, 12) + '\n\n# 글\n' + whoLabel(owner) + ': ' + aiText(p) +
                (imgs.length ? ' (사진 첨부 — 함께 보낸 사진이 이 글의 사진이야. 사진을 보고 반응해)' : '') + '\n' + thread + '\n\n' +
                '# 할 일\n' + rule + '\n' + bdayNote() + '- 댓글은 짧게 1~2문장. 계정 분위기에 맞게.\n- JSON만 출력: {"acct":"pub 또는 priv","text":"댓글","like":true 또는 false}';
            var r = await Gem.call(cfg, sys, prompt, { json: true, images: imgs });
            if (!r.text) { keyTrouble(r); return done > 0 && i === jobs.length; }
            var d = Gem.json(r.text); if (!d || typeof d !== 'object') d = { text: r.text };
            var acct = owner === 'pub' || owner === 'priv' ? owner : (d.acct === 'pub' || d.acct === 'priv' ? d.acct : 'priv');
            var body = String(d.text || '').trim(); if (!body) return false;
            var item = { id: uid('r'), acct: acct, text: body.slice(0, 400), at: stamp() }, pid = p.id, like = owner === 'me' && !!d.like;
            await save(function (dd) { dd.posts.forEach(function (q) { if (q.id === pid && pendingFor(q)) { q.replies = q.replies || []; q.replies.push(item); if (like) q.ai_liked = true; } }); }, 'SNS 답글 (폰)');
            done++; redraw();
        }
        return true;
    }

    // ------------------------------------------------------------ 새 글 (AI)
    async function generate(acct) {
        if (genBusy) return;
        acct = acct === 'pub' ? 'pub' : 'priv';
        genBusy = acct; renderFeed();
        try {
            var ok = false;
            try { ok = await fastGenerate(acct); } catch (e) { ok = false; }
            if (ok) { genBusy = false; redraw(); $('#feed').scrollTop = 0; toast('새 글이 올라왔어요'); return; }
            var old = sns.updated_at;
            var r = await Core.runAI('sns', { target: acct });
            if (r !== 'success') toast('새 글을 못 받았어요. 구글 AI가 바쁠 때가 많아요. 잠시 뒤 다시 눌러 주세요', 4500);
            else { sns = await Core.reloadUntilChanged(SNS, EMPTY(), old, 10); sns.posts = sns.posts || []; toast('새 글이 올라왔어요'); }
        } catch (e) { fail(e, '새 글'); }
        genBusy = false; redraw();
    }

    // ------------------------------------------------------------ 게시물 · 댓글
    function openPost(id, focusWith) {
        var first = true;
        sheet('게시물', function (body, foot) {
            var p = post(id);
            if (!p) { body.innerHTML = '<div class="empty">지워진 게시물이에요</div>'; return; }
            var pr = prof(p.acct), likes = likeN(p);
            var html = '<div class="detail post noopen" data-id="' + esc(p.id) + '" style="display:block"><div class="who"><button data-prof="' + p.acct + '">' + ava(p.acct) + '</button><div class="nm"><b>' + esc(pr.name) +
                (p.acct === 'priv' ? ' ' + I.lock : '') + '</b><span>' + esc(pr.handle) + '</span></div></div>' +
                body(p) + pic(p) + '<div class="when">' + fullTime(p.at) + '</div>' +
                '<div class="acts"><button>' + I.reply + '<span>' + ((p.replies || []).length || '') + '</span></button>' +
                '<button data-like="' + esc(p.id) + '" class="' + (p.liked ? 'liked' : '') + '">' + I.heart + '<span>' + (likes ? fmt(likes) : '') + '</span></button></div>' +
                (p.acct === 'me' && p.ai_liked ? '<div class="liked-by">' + I.heart + '<span>' + esc(prof('priv').name) + '님이 좋아합니다</span></div>' : '') + '</div>';
            html += (p.replies || []).map(function (r) {
                var h = postHTML({ id: r.id, acct: r.acct, text: r.text, at: r.at }, { isReply: true }).replace('<article class="post"', '<article class="post noopen" data-parent="' + esc(p.id) + '"');
                if (r.acct !== 'me') h = h.replace(/<\/div><\/article>$/, '<button class="rto" data-rto="' + esc(prof(r.acct).handle) + '">답글</button></div></article>');
                return h;
            }).join('');
            if (replyBusy && pendingFor(p)) html += '<div class="typing">' + esc(p.acct === 'me' ? prof('priv').name : pr.name) + '님이 답글을 쓰는 중…</div>';
            body.innerHTML = html;
            bindPosts(body);
            foot.innerHTML = '<div class="replybar"><textarea id="rt" rows="1" placeholder="답글 게시하기"></textarea><button class="pill" id="rs" disabled>답글</button></div>';
            var ta = $('#rt', foot), bt = $('#rs', foot);
            ta.oninput = function () { autoGrow(ta); bt.disabled = !ta.value.trim(); };
            if (first && focusWith != null) { setTimeout(function () { ta.value = focusWith; ta.focus(); ta.oninput(); body.scrollTop = body.scrollHeight; }, 120); }
            first = false;
            bt.onclick = function () {
                var v = ta.value; if (!v.trim() || bt.disabled) return;
                bt.disabled = true; ta.value = ''; autoGrow(ta);
                addReply(p.id, v).then(function (ok) { if (!ok) { ta.value = v; bt.disabled = false; } });
            };
        });
    }
    function pendingFor(p) {
        var reps = p.replies || [], lastAi = '';
        reps.forEach(function (r) { if (r.acct !== 'me' && r.at > lastAi) lastAi = r.at; });
        return reps.some(function (r) { return r.acct === 'me' && r.at > lastAi; }) || (p.acct === 'me' && !lastAi);
    }
    var replying = false;
    async function addReply(id, text) {
        text = String(text || '').trim(); if (!text || replying) return false;
        replying = true;
        var item = { id: uid('r'), acct: 'me', text: text, at: stamp() };
        try {
            await save(function (d) { var x = d.posts.filter(function (q) { return q.id === id; })[0]; if (x) { x.replies = x.replies || []; x.replies.push(item); } }, '댓글');
            drawSheet(); scheduleReply();
            var b = $('#sheetBody'); b.scrollTop = b.scrollHeight;
            replying = false; return true;
        } catch (e) { replying = false; fail(e, '댓글'); return false; }
    }
    var netAt = 0;
    function safetyNet() {                       // 앱이 닫혀서 폰에서 답이 끊겨도, 서버가 1~2분 뒤 이어서 답하게
        if (Date.now() - netAt < 60000) return;
        netAt = Date.now();
        Core.fire('snsnet.yml', {}).catch(function () { });
    }
    function scheduleReply() { clearTimeout(replyTimer); replyTimer = setTimeout(runReply, 2500); if (Gem.key()) safetyNet(); }
    async function runReply() {
        if (replyBusy) { scheduleReply(); return; }
        replyBusy = true; redraw();
        try {
            var fok = false;
            try { fok = await fastReply(); } catch (e) { fok = false; }
            if (fok) { replyBusy = false; redraw(); return; }
            var old = sns.updated_at;
            var r = await Core.runAI('sns_reply');
            if (r !== 'success') toast('답글을 못 받았어요. 잠시 뒤 다시 댓글을 달아 보세요', 4000);
            else { sns = await Core.reloadUntilChanged(SNS, EMPTY(), old, 10); sns.posts = sns.posts || []; }
        } catch (e) { fail(e, '답글'); }
        replyBusy = false; redraw();
    }

    // ------------------------------------------------------------ 글쓰기 (내 계정)
    $('#fab').onclick = function () { compose(''); };
    function compose(prefill) {
        sheet('게시하기', function (body, foot) {
            body.innerHTML = '<div class="compose">' + ava('me') + '<textarea id="ct" placeholder="무슨 일이 일어나고 있나요?" maxlength="280"></textarea></div>' +
                '<div class="cpic" id="cp" hidden><img id="cpi" alt=""><button id="cpx" aria-label="사진 빼기">✕</button></div>' +
                '<div class="ctools"><label class="addpic">🖼 사진<input type="file" accept="image/*" id="cf" hidden></label><span class="count" id="cc">0 / 280</span></div>';
            foot.innerHTML = '<div class="savebar"><button class="pill wide" id="cs" style="padding:12px" disabled>게시하기</button></div>';
            var ta = $('#ct', body), bt = $('#cs', foot), file = null;
            if (prefill && !ta.value) ta.value = prefill;
            setTimeout(function () { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); upd(); }, 80);
            var upd = function () { $('#cc', body).textContent = ta.value.length + ' / 280'; bt.disabled = !ta.value.trim() && !file; };
            ta.oninput = upd;
            $('#cf', body).onchange = function () { file = this.files[0] || null; if (file) { $('#cpi', body).src = URL.createObjectURL(file); $('#cp', body).hidden = false; } upd(); };
            $('#cpx', body).onclick = function () { file = null; $('#cf', body).value = ''; $('#cp', body).hidden = true; upd(); };
            bt.onclick = async function () {
                var text = ta.value.trim(); if (!text && !file) return;
                bt.disabled = true;
                var p = { id: uid('p'), acct: 'me', text: text, at: stamp(), likes: 0, replies: [] };
                if (file) {
                    bt.textContent = '사진 올리는 중…';
                    try { p.img = (await Core.uploadImage(file, 'sns')).path; }
                    catch (e) { bt.textContent = '게시하기'; bt.disabled = false; fail(e, '사진'); return; }
                }
                try { await save(function (d) { d.posts.push(p); }, '내 글'); sheetStack = []; drawSheet(); filter = 'all'; $$('#filters button').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-f') === 'all'); }); renderFeed(); $('#feed').scrollTop = 0; toast('게시했어요'); scheduleReply(); }
                catch (e) { bt.disabled = false; fail(e, '게시'); }
            };
        });
    }

    // ------------------------------------------------------------ 프로필
    function openProfile(acct) {
        var pr = prof(acct);
        sheet(pr.name, function (body) {
            var list = sns.posts.filter(function (p) { return p.acct === acct; }).slice().sort(function (a, b) { return a.at < b.at ? 1 : -1; });
            body.innerHTML = '<div class="prof"><div class="banner ' + acct + '"></div><div class="pa">' + ava(acct, 'lg') +
                '<h2>' + esc(pr.name) + (acct === 'priv' ? I.lock : '') + '</h2><div class="h">' + esc(pr.handle) + '</div>' +
                (pr.bio ? '<div class="bio">' + linkify(pr.bio) + '</div>' : '') +
                (bday(acct === 'me' ? 'me' : 'ai') ? '<div class="bdline">' + (bdayLeft(acct === 'me' ? 'me' : 'ai') === 0 ? '🎂 오늘 생일!' : '🎈 생일 ' + bdayText(acct === 'me' ? 'me' : 'ai')) + '</div>' : '') +
                '<div class="meta"><span><b>' + list.length + '</b> 게시물</span>' +
                (acct === 'priv' ? '<span><b>1</b> 팔로워</span><span><b>1</b> 팔로잉</span><span class="mutual">' + esc(prof('me').name) + '님과 둘만 맞팔</span>' : acct === 'pub' ? '<span class="mutual">맞팔로우</span>' : '') + '</div></div></div>' +
                (bdayLeft(acct === 'me' ? 'me' : 'ai') === 0 ? '<div class="balloons" aria-hidden="true">🎈🎉🎈</div>' : '') +
                (list.length ? list.map(function (p) { return postHTML(p); }).join('') : '<div class="empty">아직 글이 없어요</div>');
            bindPosts(body);
        });
    }
    $('#meBtn').onclick = function () { openProfile('me'); };

    // ------------------------------------------------------------ 설정
    $('#setBtn').onclick = function () {
        var draft = JSON.parse(JSON.stringify(S()));
        ['pub', 'priv', 'me'].forEach(function (a) { draft[a] = draft[a] || {}; });
        var shown = {};
        sheet('설정', function (body, foot) {
            var card = function (a, title) {
                var p = prof(a), d = draft[a];
                return '<div class="card" data-acct="' + a + '"><div class="row"><span data-av="' + a + '">' + (shown[a] ? '<span class="ava" style="background-image:url(' + shown[a] + ')"></span>' : ava(a)) + '</span><b>' + title + '</b>' +
                    '<label class="ghost" style="font-size:13px;padding:7px 12px">사진<input type="file" accept="image/*" data-ph="' + a + '" hidden></label></div>' +
                    '<div class="field"><label>이름</label><input type="text" data-k="' + a + '.name" value="' + esc(d.name || '') + '" placeholder="' + esc(p.name) + '"></div>' +
                    '<div class="field"><label>아이디</label><input type="text" data-k="' + a + '.handle" value="' + esc(d.handle || '') + '" placeholder="' + esc(p.handle) + '" autocapitalize="off"></div>' +
                    '<div class="field"><label>소개</label><textarea data-k="' + a + '.bio" placeholder="프로필 소개 (선택)">' + esc(d.bio || '') + '</textarea></div></div>';
            };
            body.innerHTML = '<div class="form"><h3>계정</h3>' + card('pub', '공계') + card('priv', '비계 🔒') + card('me', '내 계정') +
                '<h3>글 분위기</h3><div class="field"><label>공계는 이런 느낌으로</label><textarea data-k="style_pub" placeholder="' + esc(Gem.names(cfg, STYLE.pub)) + '">' + esc(draft.style_pub || '') + '</textarea></div>' +
                '<div class="field"><label>비계는 이런 느낌으로</label><textarea data-k="style_priv" placeholder="' + esc(Gem.names(cfg, STYLE.priv)) + '">' + esc(draft.style_priv || '') + '</textarea></div>' +
                '<p class="note">비워 두면 회색 글씨(기본)대로 써요. 성격·말투는 이브 앱 설정의 캐릭터 프롬프트를 같이 써요.</p>' +
                '<h3>빠른 답 (구글 AI 키)</h3><div class="card"><div class="field"><label>' + (Gem.key() ? '✅ 이 앱에 키가 들어 있어요 — 답글·새 글이 몇 초 만에 와요' : '⚠️ 이 앱엔 키가 없어서 답글·새 글이 서버를 거쳐 1~3분 걸려요') + '</label>' +
                '<input type="password" id="gkIn" placeholder="AQ. 로 시작하는 키 붙여 넣기" autocomplete="off"></div>' +
                '<div class="row" style="gap:8px"><button class="ghost" id="gkSave" style="flex:1">키 넣기</button>' + (Gem.key() ? '<button class="ghost" id="gkDel">지우기</button>' : '') + '</div>' +
                '<p class="note">이브 앱 통화용 키와 같은 키예요. 홈 화면 앱은 저장 공간이 따로라서 여기에도 한 번 넣어야 해요. 이 폰에만 저장돼요.</p></div>' +
                '<h3>생일</h3><div class="card"><div class="field"><label>' + esc(prof('priv').name) + ' 생일 (월-일)</label><input type="text" data-k="bday_ai" value="' + esc(draft.bday_ai || '') + '" placeholder="12-24" inputmode="numeric"></div>' +
                '<div class="field"><label>내 생일 (월-일)</label><input type="text" data-k="bday_me" value="' + esc(draft.bday_me || '') + '" placeholder="10-12" inputmode="numeric"></div>' +
                '<p class="note">프로필에 🎈로 보이고, 일주일 전부터 위에 알림이 떠요. 그날엔 이브도 알고 글·답글에 반영해요.</p></div>' +
                '<h3>알아서 올리기</h3><div class="card"><label class="row" style="justify-content:space-between"><span>이브가 하루 두 번쯤 알아서 글 올리기<br><small class="note">밤엔 비계에 더 자주. 밀린 댓글 답도 같이 챙겨요.</small></span>' +
                '<input type="checkbox" id="autoOn"' + (draft.auto === 'off' ? '' : ' checked') + ' style="width:22px;height:22px"></label></div>' +
                '<a class="ghost golink" href="../">💬 이브 메신저로 가기</a>' +
                '<h3>이 기기</h3><div class="card"><div class="note">저장소 <b>' + esc(Core.repo()) + '</b></div>' +
                '<div class="keybox" id="kb">●●●●●● (누르면 보여요)</div><div style="display:flex;gap:8px"><button class="ghost" id="kc" style="flex:1">열쇠 복사</button><button class="ghost danger" id="tc" style="flex:1">토큰 지우기</button></div></div></div>';
            foot.innerHTML = '<div class="savebar"><button class="pill wide" id="sv" style="padding:12px">저장</button></div>';
            $$('[data-k]', body).forEach(function (el) {
                el.oninput = function () {
                    var k = el.getAttribute('data-k').split('.'), v = el.value;
                    if (el.getAttribute('data-k').indexOf('.handle') > 0 && v && v.charAt(0) !== '@') v = '@' + v.replace(/^@+/, '');
                    if (k.length === 2) draft[k[0]][k[1]] = v; else draft[k[0]] = v;
                };
            });
            $$('[data-ph]', body).forEach(function (inp) {
                inp.onchange = async function () {
                    var f = this.files && this.files[0], a = this.getAttribute('data-ph'); this.value = '';
                    if (!f) return;
                    toast('사진 올리는 중…', 8000);
                    try { var up = await Core.uploadImage(f, 'profile'); draft[a].photo = up.path; shown[a] = up.url; $('[data-av="' + a + '"]', body).innerHTML = '<span class="ava" style="background-image:url(' + up.url + ')"></span>'; toast('저장을 누르면 바뀌어요'); }
                    catch (e) { fail(e, '사진'); }
                };
            });
            $('#gkSave', body).onclick = function () {
                var v = ($('#gkIn', body).value || '').replace(/\s+/g, '');
                if (!/^(AIza|AQ\.)[\w.\-]{16,}$/.test(v)) { toast('키 모양이 이상해요. AQ. 또는 AIza 로 시작하는 키를 통째로 붙여 넣어 주세요', 3500); return; }
                try { localStorage.setItem('eve.gem_key', v); } catch (e) { }
                toast('키를 넣었어요. 이제 빨라져요'); drawSheet();
            };
            if ($('#gkDel', body)) $('#gkDel', body).onclick = function () { try { localStorage.removeItem('eve.gem_key'); } catch (e) { } toast('지웠어요'); drawSheet(); };
            $('#autoOn', body).onchange = function () { draft.auto = this.checked ? 'on' : 'off'; };
            $('#kb', body).onclick = function () { this.textContent = Core.keyText(); };
            $('#kc', body).onclick = function () { copy(Core.keyText()); };
            $('#tc', body).onclick = async function () { if (await ask('이 기기에서 토큰을 지울까요?', '지우기', true)) { Core.token(''); sheetStack = []; drawSheet(); showWizard(); } };
            $('#sv', foot).onclick = async function () {
                var b = this; b.disabled = true;
                try {
                    var clean = {};
                    Object.keys(draft).forEach(function (k) {
                        var v = draft[k];
                        if (v && typeof v === 'object') { clean[k] = {}; Object.keys(v).forEach(function (x) { if (String(v[x] || '').trim()) clean[k][x] = String(v[x]).trim(); }); }
                        else if (String(v || '').trim()) clean[k] = String(v).trim();
                    });
                    cfg = await Core.modifyJSON(CONFIG, {}, function (d) { d.sns = clean; }, 'SNS 설정');
                    await loadPhotos(); $('#meBtn').innerHTML = ava('me');
                    toast('저장했어요'); back();
                } catch (e) { b.disabled = false; fail(e, '저장'); }
            };
        });
    };

    // ------------------------------------------------------------ 시작
    // 열어 둔 동안 새 글·답글 저절로 보이기 (새로고침 안 해도)
    function typing() { var t = document.activeElement; return t && /TEXTAREA|INPUT/.test(t.tagName) && t.value; }
    async function poll() {
        if (document.visibilityState !== 'visible' || $('#main').hidden || genBusy || replyBusy || typing()) return;
        try {
            var r = await Core.readJSON(SNS, EMPTY()), d = r.data || EMPTY();
            if (!d.updated_at || d.updated_at === sns.updated_at) return;
            var had = {}; sns.posts.forEach(function (p) { had[p.id] = 1; });
            var fresh = (d.posts || []).filter(function (p) { return !had[p.id] && p.acct !== 'me'; });
            sns = d; sns.posts = sns.posts || [];
            if (sheetStack.length) drawSheet(); else renderFeed();
            if (fresh.length) toast(prof(fresh[0].acct).name + '님이 새 글을 올렸어요');
        } catch (e) { }
    }
    var lastPoll = 0;
    setInterval(function () {                    // 답 기다리는 중엔 15초마다, 평소엔 45초마다
        var waiting = sns.posts.some(pendingFor);
        if (Date.now() - lastPoll < (waiting ? 14000 : 44000)) return;
        lastPoll = Date.now(); poll();
    }, 5000);
    // 앱을 열었는데 이브가 한동안 조용했으면, 가끔 알아서 혼잣말하라고 살짝 깨우기 (서버에서 하루 횟수·간격·확률로 다시 걸러요)
    function ping() {
        try {
            if ((cfg.sns || {}).auto === 'off') return;
            var h = new Date().getHours(); if (h >= 4 && h < 9) return;
            var last = 0; sns.posts.forEach(function (p) { if (p.acct !== 'me') last = Math.max(last, Date.parse(p.at) || 0); });
            if (Date.now() - last < 4 * 3600e3) return;
            var k = 'eve.sns_ping', lp = Number(localStorage.getItem(k) || 0);
            if (Date.now() - lp < 2 * 3600e3) return;
            localStorage.setItem(k, String(Date.now()));
            Core.fire('ai.yml', { mode: 'sns_auto' }).catch(function () { });
        } catch (e) { }
    }
    document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible' && !$('#main').hidden && !genBusy && !replyBusy && !typing())
            loadAll(true).then(function () { ping(); if (Gem.key() && sns.posts.some(pendingFor)) scheduleReply(); });   // 앱 닫혀서 끊긴 답 이어서
    });
    if (!Core.token() || !Core.keyText()) showWizard();
    else { $('#main').hidden = false; loadAll().then(ping); }
})();
