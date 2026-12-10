/* ==========================================================================
   status.js — 이브 상태판: 시간·요일에 따라 지금 이브가 뭘 하는지
   .github/scripts/ai.py 의 eve_status() 와 똑같은 규칙 (둘 중 하나만 바꾸면 안 됨)
   ========================================================================== */
(function (g) {
  'use strict';
  var PLACES = ['녹트라 3구역', '항만 지구', '폐선 지하철 구역', '구시가지', '외곽 방벽'];
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  g.EveStatus = function (d) {
    d = d || new Date();
    var day = ymd(d), h = d.getHours(), wd = d.getDay();
    var seed = 0; for (var i = 0; i < day.length; i++) seed += day.charCodeAt(i);
    var weekend = wd === 0 || wd === 6, place = PLACES[seed % PLACES.length];
    if (h < 6) return { k: 'sleep', t: '휴식 중 · 펜트하우스' };
    if (h < 8) return { k: 'home', t: '아침 준비 중 · 펜트하우스' };
    if (h < 12) {
      if (weekend) return { k: 'home', t: '휴무 · 펜트하우스' };
      return seed % 3 === 0 ? { k: 'hq', t: '브리핑 중 · 세라픽스 본부' } : { k: 'mission', t: '임무 중 · ' + place };
    }
    if (h < 13) return { k: 'break', t: '점심 휴식' };
    if (h < 18) {
      if (weekend) return seed % 4 === 0 ? { k: 'mission', t: '긴급 출동 · ' + place } : { k: 'home', t: '휴무 · 펜트하우스' };
      return (seed + h) % 4 === 0 ? { k: 'train', t: '훈련 중 · 세라픽스 훈련장' } : { k: 'mission', t: '임무 중 · ' + place };
    }
    if (h < 20) return { k: 'home', t: '저녁 요리 중 · 펜트하우스' };
    return { k: 'home', t: '펜트하우스' };
  };
})(window);
