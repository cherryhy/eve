/* gem.js — 폰에서 바로 구글 AI(Gemini) 부르기. 설정 → 이 기기 → "통화용 구글 AI 키"(eve.gem_key)를 같이 써요.
   키가 없거나 막히면 null 을 돌려주고, 부르는 쪽이 GitHub Actions(느린 길)로 넘어가요. */
(function (g) {
  'use strict';
  function key() { try { return localStorage.getItem('eve.gem_key') || ''; } catch (e) { return ''; } }
  var JOSA = { '이(가)': ['이', '가'], '은(는)': ['은', '는'], '을(를)': ['을', '를'], '와(과)': ['과', '와'], '아(야)': ['아', '야'], '으로(로)': ['으로', '로'] };
  function josa(s) {
    return String(s || '').replace(/([가-힣])(이\(가\)|은\(는\)|을\(를\)|와\(과\)|아\(야\)|으로\(로\))/g, function (_, ch, j) {
      return ch + JOSA[j][(ch.charCodeAt(0) - 0xAC00) % 28 ? 0 : 1];
    });
  }
  function names(cfg, s) { return josa(String(s || '').replace(/\{ai\}/g, cfg.ai_name || '이브').replace(/\{user\}/g, cfg.user_name || '하영')); }
  // 앱 설정의 캐릭터 프롬프트 (서버 ai.py 의 system_prompt 와 같은 순서)
  function character(cfg, chat) {
    var p = cfg.prompt || {}, parts = [];
    [['character', ''], ['user', '{user}에 대해'], ['examples', '말투 예시'], ['rules', '절대 규칙']].forEach(function (k) {
      var v = String(p[k[0]] || '').trim(); if (v) parts.push((k[1] ? names(cfg, k[1]) + '\n' : '') + names(cfg, v));
    });
    var ooc = [], re = /\*\s*OOC\s*[:：]\s*([\s\S]*?)\s*\*/gi, mm;
    (chat || []).forEach(function (r) { if (r.from === 'me' && r.text) { re.lastIndex = 0; while ((mm = re.exec(r.text))) ooc.push(mm[1]); } });
    if (ooc.length) parts.push(names(cfg, '{user}의 지시 (OOC · 대화 밖에서 남긴 지시. 언급하지 말고 그대로 따를 것. 겹치면 나중 것 우선)\n') + ooc.map(function (t) { return '- ' + t; }).join('\n'));
    return parts.join('\n\n');
  }
  function when() {
    var d = new Date();
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + '일월화수목금토'[d.getDay()] + ') ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  async function blobB64(url) {                  // 화면에 띄운 사진 주소 → AI 에 보낼 base64
    var b = await (await fetch(url)).blob();
    return await new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1] || ''); }; r.onerror = no; r.readAsDataURL(b); });
  }
  // → { text } 또는 { error: 'nokey' | 'key' | 'busy' }
  async function call(cfg, system, prompt, o) {
    o = o || {};
    if (!key()) return { error: 'nokey' };
    var m = cfg.models || {}, list = [].concat(m.light || [], m.main || []).map(function (x) { return String(x).trim(); }).filter(Boolean);
    list = list.filter(function (x, i) { return list.indexOf(x) === i; }); if (!list.length) list = ['gemini-2.5-flash'];
    var SAFE = ['HARM_CATEGORY_HARASSMENT', 'HARM_CATEGORY_HATE_SPEECH', 'HARM_CATEGORY_DANGEROUS_CONTENT', 'HARM_CATEGORY_SEXUALLY_EXPLICIT'].map(function (k) { return { category: k, threshold: 'BLOCK_ONLY_HIGH' }; });
    var parts = [{ text: prompt }].concat((o.images || []).map(function (im) { return { inlineData: { mimeType: im.mime || 'image/jpeg', data: im.data } }; }));
    for (var i = 0; i < list.length; i++) {
      var thinks = [{ thinkingLevel: 'low' }, { thinkingBudget: 0 }, null];
      for (var j = 0; j < thinks.length; j++) {
        var gc = { temperature: Number(cfg.temperature) || 1, maxOutputTokens: 4096 };
        if (thinks[j]) gc.thinkingConfig = thinks[j];
        if (o.json) gc.responseMimeType = 'application/json';
        var ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, 40000), r, txt;
        try {
          r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(list[i]) + ':generateContent', {
            method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key() },
            body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: parts }], generationConfig: gc, safetySettings: SAFE })
          });
          txt = await r.text();
        } catch (e) { clearTimeout(to); break; }
        clearTimeout(to);
        if (r.ok) {
          var d = {}; try { d = JSON.parse(txt); } catch (e) {}
          var out = ((((d.candidates || [])[0] || {}).content || {}).parts || []).filter(function (p) { return !p.thought; }).map(function (p) { return p.text || ''; }).join('').trim();
          if (out) return { text: out, model: list[i] };
          break;
        }
        if (r.status === 400 && /think/i.test(txt)) continue;
        if (r.status === 401 || r.status === 403 || (r.status === 400 && /api key/i.test(txt))) return { error: 'key' };
        break;
      }
    }
    return { error: 'busy' };
  }
  function json(text) {
    var t = String(text || '').replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
    var m = t.match(/[\[{][\s\S]*[\]}]/);
    try { return JSON.parse(m ? m[0] : t); } catch (e) { return null; }
  }
  g.Gem = { key: key, call: call, json: json, names: names, josa: josa, character: character, when: when, blobB64: blobB64 };
})(window);
