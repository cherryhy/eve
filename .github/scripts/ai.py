"""AI 캐릭터 메시지 · 편지 · 답글 · 기억 만들기 (GitHub Actions에서 실행)

  python ai.py chat   --out p.json                 # 내가 보낸 메시지에 답장
  python ai.py letter [--date D] [--force] --out p.json   # 오늘의 편지 (하루 한 통)
  python ai.py reply  --date D --out p.json        # 편지에 단 내 답장에 답글
  python ai.py memory --out p.json                 # 기억 지금 바로 다시 정리
  python ai.py nudge  --out p.json                 # 선톡: 한동안 조용하면 AI가 먼저 연락 (매시간 예약 실행)
  python ai.py push   p.json                       # 결과에 알림이 있으면 폰으로 푸시 보내기
  python ai.py apply  p.json                       # 만든 결과를 최신 data/chat.json 에 덧붙임 (두 번 해도 같음)

필요한 Secret: GEMINI_API_KEY (서브 키 GEMINI_API_KEY_2 ~ _4 는 있으면 한도 찰 때 차례로), VAULT_KEY
공개 저장소의 Actions 기록은 누구나 볼 수 있으니 대화 내용은 절대 print 하지 않음.
"""
import argparse
import base64
import json
import os
import random
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
STORE = 'data/chat.json'
CONFIG = 'data/config.json'
ARCHIVE = 'data/archive/'
PUSH = 'data/push.json'
KEEP_DAYS = 90
TXT = 'ENC1.'

# ---------------------------------------------------------------- 암호화 (core.js 와 같은 방식)
#   파일 내용 = "ENC1." + base64( iv 12바이트 + AES-256-GCM 암호문 )


def _aes():
    k = ''.join((os.environ.get('VAULT_KEY') or '').split())
    if not k:
        sys.exit('VAULT_KEY 가 없어요. 저장소 Settings → Secrets and variables → Actions 에 넣어 주세요.')
    raw = base64.b64decode(k + '=' * (-len(k) % 4))
    if len(raw) != 32:
        sys.exit('VAULT_KEY 모양이 틀려요 (설정 화면에서 만든 열쇠를 그대로 넣어 주세요).')
    return AESGCM(raw)


def seal(data: bytes) -> str:
    iv = os.urandom(12)
    return TXT + base64.b64encode(iv + _aes().encrypt(iv, data, None)).decode()


def unseal(text: str) -> bytes:
    text = text.strip()
    if not text.startswith(TXT):
        return text.encode()          # 아직 안 잠긴 파일 (처음 한 번)
    raw = base64.b64decode(text[len(TXT):])
    return _aes().decrypt(raw[:12], raw[12:], None)


def path(p):
    return os.path.join(ROOT, p)


def load(p, fallback):
    try:
        with open(path(p), encoding='utf-8') as f:
            return json.loads(unseal(f.read()).decode('utf-8'))
    except FileNotFoundError:
        return fallback


def write(p, data):
    os.makedirs(os.path.dirname(path(p)), exist_ok=True)
    with open(path(p), 'w', encoding='utf-8') as f:
        f.write(seal(json.dumps(data, ensure_ascii=False, indent=1).encode('utf-8')))


def write_plain(p, data):        # 패치 파일 (러너 임시 폴더, 저장소에 안 올라감)
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False)


# ---------------------------------------------------------------- 시간
TZ = ZoneInfo('Asia/Seoul')
WEEK = '월화수목금토일'


def now():
    return datetime.now(TZ)


def stamp(t=None):
    return (t or now()).isoformat(timespec='seconds')


def new_id(prefix):
    return prefix + format(int(time.time() * 1000), 'x') + os.urandom(2).hex()


def letter_day(t=None):
    """새벽 5시 전은 아직 '어제' 밤"""
    return ((t or now()) - timedelta(hours=5)).strftime('%Y-%m-%d')


def date_label(day):
    d = datetime.strptime(day, '%Y-%m-%d')
    return f'{d.year}년 {d.month}월 {d.day}일 {WEEK[d.weekday()]}요일'


def clip(s, n):
    s = (s or '').strip()
    return s if len(s) <= n else s[:n] + '…'


# ---------------------------------------------------------------- 설정 (data/config.json — 설정 화면에서 고침)
DEFAULTS = {
    'ai_name': '이브', 'user_name': '하영', 'timezone': 'Asia/Seoul',
    'prompt': {},
    'models': {'main': [], 'light': []},
    'think': {'chat': 'high', 'letter': 'high'},
    'temperature': 0.95,
    'max_bubbles': 4,
    'one_sentence': False,
    'max_chat_replies_per_day': 60,
    'max_letter_replies': 5,
    'memory_every': 40,
    'memory_chars': 600,
    'history': 30,
    'history_days': 3,
    'nudge_on': True,          # 선톡 켜기
    'nudge_hours': 4,          # 이만큼 조용하면 먼저 연락
    'nudge_per_day': 2,        # 하루 최대 선톡 수
    'push_replies': False,     # 답장·편지·답글도 폰 알림
    'reply_wait': 180,           # 답장 전에 기다리는 시간 (초, 화면에서 씀)
    'emoji_rare': '🧊🐯',          # 가끔만 쓸 이모지 (띄어쓰기로 여러 개)
    'emoji_window': 20,        # 최근 답장 N개 안에 썼으면 다음 답장에서 뺌
    'react_on': True,          # AI 가 가끔 내 메시지에 이모지 반응
    'call_on': True,           # 선톡 대신 가끔 전화 (하루 한 번까지)
}


def C(cfg, k):
    v = cfg.get(k)
    return DEFAULTS[k] if v in (None, '', []) else v


def P(cfg, k, d=''):
    return str((cfg.get('prompt') or {}).get(k) or d).strip()


def models(cfg, kind):
    m = (cfg.get('models') or {})
    out = [x.strip() for x in (m.get(kind) or []) + (m.get('light') if kind == 'main' else m.get('main') or []) if x and x.strip()]
    out = list(dict.fromkeys(out))
    if not out:
        sys.exit('설정 → AI 에 모델 이름을 한 줄 이상 넣어 주세요.')
    return out


def think(cfg, kind):
    v = str((cfg.get('think') or {}).get(kind) or 'high').lower()
    return v if v in ('off', 'low', 'medium', 'high') else 'high'


OOC = []
OOC_RE = re.compile(r'\*\s*OOC\s*[:：]\s*([\s\S]*?)\s*\*', re.I)

PROMPT_PARTS = [('character', ''), ('user', '{user}에 대해'), ('examples', '말투 예시'), ('rules', '절대 규칙')]


JOSA = [('이(가)', '이', '가'), ('은(는)', '은', '는'), ('을(를)', '을', '를'), ('와(과)', '과', '와'), ('아(야)', '아', '야')]


def fix_josa(s):
    """하루이(가) → 하루가, 지민이(가) → 지민이 (받침 따라)"""
    for pat, yes, no in JOSA:
        s = re.sub(r'([가-힣])' + re.escape(pat),
                   lambda m: m.group(1) + (yes if (ord(m.group(1)) - 0xAC00) % 28 else no), s)
    return s


def names(cfg, s):
    return fix_josa(s.replace('{ai}', C(cfg, 'ai_name')).replace('{user}', C(cfg, 'user_name')))


def system_prompt(cfg):
    parts = []
    for k, title in PROMPT_PARTS:
        v = P(cfg, k)
        if v:
            parts.append((names(cfg, title) + '\n' if title else '') + names(cfg, v))
    parts.append(names(cfg, '형식 규칙\n- 지금은 {ai}이(가) {user}와(과) 휴대폰 메신저로 대화하는 상황이야.\n'
                       '- 행동 묘사(*…*, (웃음) 같은 괄호)는 쓰지 말고, 실제로 보낼 말만 써.\n'
                       '- 아래 [대화] 안의 [시각] 표시는 참고용이야. 답에는 시각을 붙이지 마.'))
    if OOC:
        parts.append(names(cfg, '{user}의 지시 (OOC · 대화 밖에서 남긴 지시. 여기에 대답하거나 언급하지 말고, 모든 답에 그대로 따를 것. 서로 겹치면 나중 것 우선)\n')
                     + '\n'.join(f'- {t}' for t in OOC))
    return '\n\n'.join(parts)


# ---------------------------------------------------------------- Gemini 호출 (모델 차례로 · 키 차례로)
KEY_NAMES = ['GEMINI_API_KEY', 'GEMINI_API_KEY_2', 'GEMINI_API_KEY_3', 'GEMINI_API_KEY_4']
SAFETY = [{'category': c, 'threshold': 'BLOCK_ONLY_HIGH'} for c in (
    'HARM_CATEGORY_HARASSMENT', 'HARM_CATEGORY_HATE_SPEECH', 'HARM_CATEGORY_DANGEROUS_CONTENT', 'HARM_CATEGORY_SEXUALLY_EXPLICIT')]
SPENT = set()
NO_THINK = set()


def api_keys():
    out = []
    for n in KEY_NAMES:
        k = os.environ.get(n, '').strip()
        if k and k not in [x for _, x in out]:
            out.append((n, k))
    if not out:
        sys.exit('GEMINI_API_KEY 가 없어요. 저장소 Settings → Secrets and variables → Actions 에 넣어 주세요.')
    return out


def gemini(model_list, system, prompt, max_tokens=4096, temperature=0.95, think_level='high', images=None):
    """위 모델부터 써 봄. 한도(429)면 다음 키, 모델 이름이 틀렸거나(404) 막히면 다음 모델"""
    if os.environ.get('AI_MOCK'):       # 테스트용: 실제 호출 없이
        return os.environ['AI_MOCK'], 'mock'
    keys = api_keys()
    body = {
        'systemInstruction': {'parts': [{'text': system}]},
        'contents': [{'role': 'user', 'parts': [{'text': prompt}] + [{'inlineData': {'mimeType': m, 'data': d}} for m, d in images or []]}],
        'generationConfig': {'temperature': temperature, 'maxOutputTokens': max_tokens},
        'safetySettings': SAFETY,
    }
    errors = []
    for model in model_list:
        skip = False
        body['generationConfig'].pop('thinkingConfig', None)
        if think_level != 'off' and model not in NO_THINK:
            body['generationConfig']['thinkingConfig'] = {'thinkingLevel': think_level}
        for name, key in keys:
            if skip:
                break
            if (name, model) in SPENT:
                continue
            for attempt in range(3):
                req = urllib.request.Request(
                    f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
                    data=json.dumps(body).encode(), method='POST',
                    headers={'Content-Type': 'application/json', 'x-goog-api-key': key})
                try:
                    with urllib.request.urlopen(req, timeout=180) as r:
                        data = json.load(r)
                    cand = (data.get('candidates') or [{}])[0]
                    text = ''.join(p.get('text', '') for p in (cand.get('content') or {}).get('parts') or [] if not p.get('thought')).strip()
                    if text:
                        print(f'[모델] {model} · {name}')
                        return text, model
                    errors.append(f'{model} · {name}: 빈 응답 ({cand.get("finishReason") or data.get("promptFeedback")})')
                    skip = True
                    break
                except urllib.error.HTTPError as e:
                    msg = e.read().decode(errors='replace')[:300]
                    errors.append(f'{model} · {name}: HTTP {e.code} {msg}')
                    if e.code == 400 and 'thinkingConfig' in body['generationConfig'] and 'think' in msg.lower():
                        del body['generationConfig']['thinkingConfig']      # 이 모델은 thinkingLevel 을 모름 → 빼고 다시
                        NO_THINK.add(model)
                        continue
                    if e.code == 400 and 'api key' in msg.lower():
                        SPENT.add((name, model))
                        break
                    if e.code in (400, 404):
                        skip = True
                        break
                    if e.code == 429:
                        if attempt == 0 and 'per day' not in msg.lower() and 'PerDay' not in msg:
                            time.sleep(20)          # 분당 한도 → 잠깐 쉬고 한 번 더
                            continue
                        SPENT.add((name, model))
                        print(f'[한도] {name} · {model} → 다음 키')
                        break
                    if e.code in (500, 503) and attempt == 0:
                        time.sleep(8)
                        continue
                    if e.code in (500, 503):
                        skip = True
                        break
                    if e.code in (401, 403):
                        SPENT.add((name, model))
                    break
                except Exception as e:
                    errors.append(f'{model} · {name}: {type(e).__name__}')
                    break
    sys.exit('AI 호출 실패\n' + '\n'.join(errors))


# ---------------------------------------------------------------- 저장소 읽기
def load_store():
    s = load(STORE, {}) or {}
    s.setdefault('chat', [])
    s.setdefault('letters', {})
    s.setdefault('memory', {'summary': '', 'upto': ''})
    OOC[:] = [m.strip() for r in s['chat'] if r.get('from') == 'me'
              for m in OOC_RE.findall(str(r.get('text') or '')) if m.strip()]
    view = []                       # AI 에게 보여 줄 땐 OOC 를 뺀 대화 (지시만 있던 메시지는 없는 걸로)
    for r in s['chat']:
        t = re.sub(r'[ \t]{2,}', ' ', OOC_RE.sub(' ', str(r.get('text') or ''))).strip()
        if r.get('from') == 'me' and not t and not r.get('img') and not r.get('stk'):
            continue
        view.append(dict(r, text=t))
    s['view'] = view
    return s


def who(cfg, r):
    return C(cfg, 'ai_name') if r['from'] == 'ai' else C(cfg, 'user_name')


def history(store, cfg, n=None, days=None):
    n = n or int(C(cfg, 'history'))
    days = days if days is not None else float(C(cfg, 'history_days'))
    cut = (now() - timedelta(days=days)).isoformat()
    rows = [r for r in store['view'] if r['at'] >= cut][-n:]
    if not rows:                    # 며칠 쉬었다 와도 마지막 몇 마디는 보이게
        rows = store['view'][-6:]

    def line(r):
        t = f"[{r['at'][5:16].replace('T', ' ')}] {who(cfg, r)}: "
        rx = ''
        if r['from'] == 'ai' and r.get('ureact'):
            rx = f"  [{C(cfg, 'user_name')}의 반응: {r['ureact']}]"
        elif r['from'] == 'me' and r.get('react'):
            rx = f"  [네가 단 반응: {r['react']}]"
        if r.get('call'):
            c = r['call']
            who_call = '네가 하영에게' if c.get('by') == 'eve' else '하영이 너에게'
            said = ' / '.join(c.get('lines') or [])
            hers = f" 하영이 먼저 한 말: {clip(c['said'], 80)}." if c.get('said') else ''
            turns = ' / '.join(('하영: ' if x.get('who') == 'me' else '너: ') + str(x.get('text') or '') for x in c.get('turns') or [])
            return t + f"(전화: {who_call} 걺 → {call_state(r)}." + hers + (f" 네가 통화로 한 말: {clip(said, 200)}" if call_state(r) == '받음' else '') + \
                (f" 이어진 통화: {clip(turns, 500)}" if turns else '') + ')'
        if r.get('sug'):
            st = {'saved': '하영이 앨범에 남김', 'no': '하영이 괜찮다고 함'}.get(r.get('sugState'), '아직 대답 없음')
            return t + f"(추억 앨범에 '{r['sug'].get('title')}'을(를) 남기자고 제안함 → {st})"
        if r.get('stk'):
            return t + f"(이모티콘: {STICKERS.get(r['stk'], ('', r['stk']))[1]})" + rx
        if r.get('img'):
            return t + f"(사진을 보냄{' — 아래 첨부' if r.get('_new') else ''}) {r.get('text') or ''}".rstrip() + rx
        if r['from'] == 'me' and PHOTO.search(r['text'] or ''):         # 하영이 글로 쓴 (사진: …) = 사진을 보낸 것
            return t + PHOTO.sub(lambda m: f"[사진을 보냄 — 사진 속: {m.group(1).strip()}]", r['text']) + rx
        return t + r['text'] + rx
    return '\n'.join(line(r) for r in rows)


def memory(store):
    return store['memory'].get('summary') or '(아직 없음)'


# ---------------------------------------------------------------- 답을 말풍선으로
PHOTO = re.compile(r'\(\s*사진\s*[:：]\s*([^()]+?)\s*\)')
NARR_KW = re.compile(r'메시지[를와]|답장을|이모티콘을|머릿속|속으로|손끝|시선을|입꼬리|중얼|떠올[라린]|떠오[른르]|화면을|휴대폰을|폰을 (?:들|쥐|내려)|생각한다|느낀다')
NARR_END = re.compile(r'(?:[는ㄴ]다|진다|한다|된다|긴다|있다|없다|겠다|였다|었다|았다|했다|이다|먼저다)[.…]*$')


def narrated(cfg, text):
    """답장이 말이 아니라 소설 같은 지문(속마음·행동 서술)인지 — 가벼운 모델이 가끔 이렇게 씀"""
    lines = [x.strip() for x in str(text or '').split('\n') if x.strip() and not x.strip().startswith('#') and not PHOTO.fullmatch(x.strip())]
    if not lines:
        return False
    u = re.escape(C(cfg, 'user_name'))
    ends = sum(1 for x in lines if NARR_END.search(x)) / len(lines)
    third = bool(re.search(u + r'(?:의|이가|가|를|을|은|는|에게)\s', text))
    kw = len(NARR_KW.findall(text))
    avg = sum(len(x) for x in lines) / len(lines)
    return ends >= 0.5 and (third or kw >= 2 or (kw >= 1 and avg > 40))


def speak(cfg, prompt, **kw):
    """이브 답장 만들기 + 지문으로 쓰면 다시 쓰게 (한 번 더 → 그래도면 말로 바꿔 달라고)"""
    text, model = gemini(models(cfg, 'light'), system_prompt(cfg), prompt, **kw)
    if not narrated(cfg, text):
        return text, model
    print(f'[지문 걸러냄] {model} 답이 속마음 서술이라 다시 써요')
    a, u = C(cfg, 'ai_name'), C(cfg, 'user_name')
    fix = fix_josa(f"\n\n# 주의\n- 방금 너는 소설처럼 3인칭 속마음·행동 서술을 썼어. 그건 보내면 안 돼. {a}이(가) {u}에게 메신저로 실제로 보내는 말만, "
                   f"{a}의 말투로, 짧은 말풍선 1~3개로 써. '~한다/~했다' 같은 서술, {u}을(를) 3인칭으로 부르는 것, 행동 묘사 전부 금지.")
    try:
        t2, m2 = gemini(models(cfg, 'light'), system_prompt(cfg), prompt + fix, **dict(kw, images=kw.get('images')))
    except SystemExit:
        t2, m2 = '', model
    if t2 and not narrated(cfg, t2):
        return t2, m2
    tags = '\n'.join(x for x in text.split('\n') if x.strip().startswith('#'))
    conv = fix_josa(f"아래는 {a}의 속마음과 행동을 소설처럼 서술한 글이야. 이 상황에서 {a}이(가) {u}에게 메신저로 실제로 보낼 말만, {a}의 말투로 "
                    f"짧은 말풍선 1~3개(줄마다 하나)로 바꿔 써. 서술·지문·따옴표·이름표 없이 본문만.\n\n{t2 or text}")
    try:
        t3, m3 = gemini(models(cfg, 'light'), system_prompt(cfg), conv, temperature=0.7, think_level='low')
        print('[지문 → 말로 바꿈]')
        return t3 + ('\n' + tags if tags else ''), m3
    except SystemExit:
        return text, model


def photo_in_rule(cfg):
    u = C(cfg, 'user_name')
    return fix_josa(f"\n- {u}이(가) 보낸 [사진을 보냄 — 사진 속: …]은 {u}이(가) 진짜로 찍어 보낸 사진이야. 괄호 안 설명을 사진에 찍힌 모습으로 보고, 사진을 직접 본 것처럼 반응해 (설명 글을 읽었다는 티 내지 말 것).")


PHOTO_RULE = ('- 아주 가끔(대화 여러 번에 한 번 정도), 상황에 어울릴 때만 사진을 보낼 수 있어. '
              '그때는 말풍선 하나를 통째로 (사진: 무엇을 찍은 사진인지 짧은 설명) 형식으로 써. 괄호는 사진에만 써.')
SENT_END = re.compile(r'(?<=[.!?…~])\s+(?=\S)')


def clean(text):
    text = re.sub(r'\*[^*\n]+\*', '', text)
    lines = []
    for l in text.split('\n'):
        t = l.strip()
        if re.fullmatch(r'\([^()]*\)', t) and not PHOTO.fullmatch(t):
            continue
        t = re.sub(r'^\[[0-9: \-]+\]\s*', '', t)                      # [11-28 14:30] 같은 시각 표시
        if not PHOTO.fullmatch(t):                                     # 문장 중간의 (웃음) (한숨) 같은 짧은 행동 묘사도 지움
            t = re.sub(r'\s*\((?!\s*사진\s*[:：])[^()\n]{1,20}\)\s*', ' ', t).strip()
        lines.append(t)
    return '\n'.join(lines).strip()


def bubbles(cfg, text):
    limit = int(C(cfg, 'max_bubbles'))
    name = re.escape(C(cfg, 'ai_name'))
    text = PHOTO.sub(lambda m: f'\n(사진: {m.group(1).strip()})\n', clean(text))
    parts = []
    for p in re.split(r'\n+', text):
        p = re.sub(rf'^{name}\s*[:：]\s*', '', p.strip()).strip().strip('"“”').strip()
        if p:
            parts.append(p)
    if C(cfg, 'one_sentence'):      # 말풍선 하나에 한 문장
        out = []
        for p in parts:
            out += [p] if PHOTO.fullmatch(p) else [x.strip() for x in SENT_END.split(p) if x.strip()]
        parts = out
    while len(parts) > limit:       # 넘치면 뒤에서부터 옆 말풍선과 합침 (말이 잘리지 않게, 사진은 따로)
        i = next((i for i in range(len(parts) - 1, 0, -1)
                  if not PHOTO.fullmatch(parts[i]) and not PHOTO.fullmatch(parts[i - 1])), None)
        if i is None:
            parts = parts[:limit]
            break
        parts[i - 1:i + 1] = [parts[i - 1] + ' ' + parts[i]]
    return parts or ['…']


# ---------------------------------------------------------------- 연락 간격 · 가끔만 쓸 이모지
def ago(sec):
    m = int(sec // 60)
    if m < 2:
        return '방금'
    if m < 60:
        return f'{m}분'
    h = m // 60
    if h < 48:
        return f'{h}시간' + (f' {m % 60}분' if h < 3 and m % 60 >= 10 else '')
    return f'{h // 24}일'


def gap_note(store, cfg, first_at):
    """AI 의 마지막 메시지 뒤 얼마 만에 내가 연락했는지"""
    prev = [r['at'] for r in store['chat'] if r['from'] == 'ai' and r['at'] < first_at]
    if not prev:
        return ''
    try:
        sec = (datetime.fromisoformat(first_at) - datetime.fromisoformat(max(prev))).total_seconds()
    except ValueError:
        return ''
    u = C(cfg, 'user_name')
    note = fix_josa(f"# 연락 간격\n네 마지막 메시지 뒤 {ago(sec)} 만에 {u}이(가) 연락했어.")
    if sec >= 3 * 3600:
        note += ' 꽤 오랜만이야. 그 시간을 자연스럽게 알아채고 너답게 반응해 (따지거나 캐묻지는 말고).'
    return note + '\n\n'


def rare_tokens(cfg):
    return [t for t in str(C(cfg, 'emoji_rare') or '').split() if t.strip()]


def rare_rule(cfg):
    toks = rare_tokens(cfg)
    return f"\n- {' '.join(toks)} 는 아주 가끔, 정말 특별한 순간에만 써. 습관처럼 붙이지 마." if toks else ''


def limit_rare(store, cfg, parts):
    """최근 답장 N개 안에 이미 썼으면 이번 답장에서 뺌"""
    toks = rare_tokens(cfg)
    if not toks:
        return parts
    n = max(1, int(C(cfg, 'emoji_window') or 20))
    recent = [r.get('text') or '' for r in store['chat'] if r['from'] == 'ai'][-n:]
    used = [t for t in toks if any(t in x for x in recent)]
    out, seen = [], False
    for p in parts:
        for t in toks:
            if t in p and (t in used or seen):
                p = p.replace(t, '')
            elif t in p:
                seen = True                 # 한 답장 안에서도 한 번만
        p = re.sub(r'[ \t]{2,}', ' ', p).strip()
        if p:
            out.append(p)
    return out or parts


# ---------------------------------------------------------------- 이브 상태판 (status.js 와 똑같은 규칙)
PLACES = ['녹트라 3구역', '항만 지구', '폐선 지하철 구역', '구시가지', '외곽 방벽']


def eve_status(t=None):
    t = t or now()
    day, h = t.strftime('%Y-%m-%d'), t.hour
    seed = sum(ord(c) for c in day)
    weekend = t.weekday() >= 5
    place = PLACES[seed % len(PLACES)]
    if h < 6:
        return 'sleep', '휴식 중 · 펜트하우스'
    if h < 8:
        return 'home', '아침 준비 중 · 펜트하우스'
    if h < 12:
        if weekend:
            return 'home', '휴무 · 펜트하우스'
        return ('hq', '브리핑 중 · 세라픽스 본부') if seed % 3 == 0 else ('mission', '임무 중 · ' + place)
    if h < 13:
        return 'break', '점심 휴식'
    if h < 18:
        if weekend:
            return ('mission', '긴급 출동 · ' + place) if seed % 4 == 0 else ('home', '휴무 · 펜트하우스')
        return ('train', '훈련 중 · 세라픽스 훈련장') if (seed + h) % 4 == 0 else ('mission', '임무 중 · ' + place)
    if h < 20:
        return 'home', '저녁 요리 중 · 펜트하우스'
    return 'home', '펜트하우스'


def status_note():
    k, t = eve_status()
    how = {'mission': '임무 중이라 틈내서 짧게 확인하는 느낌. 위험한 상세는 말하지 마.',
           'hq': '브리핑 중이라 짧게.', 'train': '훈련 중이라 짧게.',
           'sleep': '깊은 밤. 하영이 깨어 있으면 걱정해.'}.get(k, '')
    return f"# 지금 너의 상태 (하영 화면 위에도 보임)\n{t}. {how} 상태를 매번 말할 필요는 없어.\n\n"


# ---------------------------------------------------------------- 추억 (사이트의 '추억' 탭)
def memories_note():
    try:
        m = load('data/memories.json', None) or {}
    except Exception:
        return ''
    t0 = now().date()
    lines = []
    try:
        s = datetime.strptime(m.get('start') or '', '%Y-%m-%d').date()
        n = (t0 - s).days + 1
        lines.append(f'오늘은 처음 만난 지 {n}일째.')
        if n % 100 == 0:
            lines.append(f'★ 오늘이 {n}일 기념일이야. 먼저 꼭 챙겨.')
        nxt = (n // 100 + 1) * 100
        if nxt - n <= 3:
            lines.append(f'{nxt}일까지 {nxt - n}일 남음.')
        if (t0.month, t0.day) == (s.month, s.day) and t0.year > s.year:
            lines.append(f'★ 오늘은 {t0.year - s.year}주년이야. 먼저 꼭 챙겨.')
    except ValueError:
        pass
    for e in m.get('events') or []:
        try:
            d = datetime.strptime(e.get('date') or '', '%Y-%m-%d').date()
        except ValueError:
            continue
        if e.get('yearly'):
            try:
                d = d.replace(year=t0.year) if (d.month, d.day) >= (t0.month, t0.day) else d.replace(year=t0.year + 1)
            except ValueError:          # 2월 29일
                continue
        left, title = (d - t0).days, clip(e.get('title'), 30)
        mine = any(w in title for w in ('이브', '이온'))          # 이브 자기 생일 · 기념일
        if left == 0:
            lines.append(f"★ 오늘은 네 날이야 ('{title}'). 하영이 챙겨 주면 서툴게, 그래도 진심으로 기뻐해." if mine
                         else f"★ 오늘은 '{title}'. 먼저 꼭 챙겨.")
        elif 0 < left <= (3 if mine else 7):
            lines.append(f"'{title}'까지 {left}일 남음." + ('' if mine else ' 미리 신경 써.'))
    album = m.get('album') or []
    for a in album:
        d = a.get('date') or ''
        if len(d) == 10 and d[5:] == t0.strftime('%m-%d') and d[:4] != str(t0.year):
            lines.append(f"오늘 같은 날의 추억: {clip(a.get('title'), 30)} ({a.get('place') or ''}, {d[:4]}년). 자연스러우면 꺼내도 돼.")
    titles = [f"{clip(a.get('title'), 20)}({a.get('place') or ''})" for a in album if a.get('title')][:12]
    if titles:
        lines.append('하영이 앨범에 남긴 추억: ' + ', '.join(titles))
    return '# 우리 날짜 · 추억 (하영의 \'추억\' 탭)\n' + '\n'.join(lines) + '\n\n' if lines else ''


# ---------------------------------------------------------------- 펜트하우스 (사이트의 '방' 탭에서 꾸민 모습)
def room_note():
    try:
        r = load('data/room.json', None) or {}
    except Exception:
        return ''
    t = str(r.get('summary') or '').strip()
    return f"# 펜트하우스 지금 모습 (하영이 '방' 탭에서 꾸미는 중)\n{clip(t, 400)}\n\n" if t else ''


# ---------------------------------------------------------------- 이모티콘 (stickers.js 와 id 를 맞출 것)
STICKERS = {
    'fox_hehe': ('헤헤', '리본 단 사막여우(하영)가 눈웃음치며 헤헤 웃음 — 기분 좋음, 장난'),
    'fox_love': ('사랑해', '리본 단 사막여우(하영)가 하트를 팡팡 날림 — 사랑해'),
    'fox_pout': ('흥!', '리본 단 사막여우(하영)가 볼을 빵빵하게 부풀리고 삐짐 — 흥!'),
    'fox_teary': ('훌쩍', '리본 단 사막여우(하영)가 눈물 글썽이며 훌쩍 — 서운함, 슬픔'),
    'tiger_ok': ('확인.', '얼음 진 백호(이브)가 무표정하게 끄덕 — 확인했다'),
    'tiger_blush': ('귀 빨개짐', '얼음 진 백호(이브)가 귀 끝이 빨개져 시선 피하며 하트를 슬쩍 — 부끄럽지만 좋다'),
    'tiger_meal': ('식사는.', '얼음 진 백호(이브)가 밥그릇 내밀며 식사는. — 밥 먹어라'),
    'tiger_hug': ('꼬옥', '얼음 진 백호(이브)가 꼬리로 하트를 꼬옥 감싸 안음 — 안아 주고 싶다'),
    'fox_sleepy': ('졸려', '리본 단 사막여우(하영)가 꾸벅꾸벅 졸음 — 이제 잘래'),
    'fox_please': ('부탁해요', '리본 단 사막여우(하영)가 두 손 모으고 반짝이는 눈으로 조름 — 부탁, 애교'),
    'fox_wow': ('헉!', '리본 단 사막여우(하영)가 귀 쫑긋, 입 동그랗게 — 깜짝 놀람'),
    'fox_fight': ('화이팅!', '리본 단 사막여우(하영)가 신령님 방울을 번쩍 들고 응원 — 힘내'),
    'tiger_night': ('잘 자.', '얼음 진 백호(이브)가 달 아래 웅크려 잠듦 — 잘 자, 이제 자라'),
    'tiger_who': ('누구야.', '얼음 진 백호(이브)가 눈을 가늘게 뜨고 서리를 뿜음 — 질투, 누구야'),
    'tiger_work': ('임무 중.', '얼음 진 백호(이브)가 얼음 창을 들고 진지함 — 지금 임무 중, 이따 연락'),
    'tiger_love': ('사랑해.', '얼음 진 백호(이브)가 얼음 하트를 똑바로 내밀며 귀 끝까지 빨개짐 — 사랑해'),
}
STK_LINE = re.compile(r'^\s*#\s*이모티콘\s*[:：]\s*(\S+)\s*$', re.M)


def sticker_ok(store):
    """최근 AI 메시지 15개 안에 이모티콘을 보냈으면 이번엔 안 보냄"""
    return not any(r.get('stk') for r in [r for r in store['chat'] if r['from'] == 'ai'][-15:])


MEM_LINE = re.compile(r'^\s*#\s*추억\s*[:：]\s*(.+?)\s*$', re.M)


def suggest_ok(store):
    """추억 제안은 하루에 한 번까지, 최근 AI 메시지 30개 안에 제안이 있었으면 쉼"""
    ai = [r for r in store['chat'] if r['from'] == 'ai']
    today = now().strftime('%Y-%m-%d')
    return not any(r.get('sug') and (r['at'][:10] == today) for r in ai) and not any(r.get('sug') for r in ai[-30:])


def take_suggest(text, ok):
    """'#추억: 제목 / 장소 / 있었던 일 / 이브 한마디' 줄을 떼어 냄"""
    m = None
    for m in MEM_LINE.finditer(text):
        pass
    text = MEM_LINE.sub('', text).strip()
    if not ok or not m:
        return text, None
    p = [x.strip().strip('"“”') for x in m.group(1).split('/')]
    if not p[0]:
        return text, None
    p += [''] * 4
    return text, {'title': clip(p[0], 40), 'place': clip(p[1], 30), 'memo': clip(p[2], 300), 'eve': clip(p[3], 200)}


def take_sticker(text, ok):
    m = None
    for m in STK_LINE.finditer(text):
        pass
    text = STK_LINE.sub('', text).strip()
    if not ok or not m:
        return text, None
    k = m.group(1).strip()
    return text, (k if k in STICKERS and k.startswith('tiger') else None)


# ---------------------------------------------------------------- AI 이모지 반응
REACT_LINE = re.compile(r'^\s*#\s*반응\s*[:：]\s*(\d+)\s*(\S{1,8})\s*$', re.M)


def react_ok(store, cfg):
    """설정이 켜져 있고, 최근 내 메시지 8개 안에 이미 단 반응이 없을 때만 (너무 자주 안 달게)"""
    if not C(cfg, 'react_on'):
        return False
    mine = [r for r in store['chat'] if r['from'] == 'me'][-8:]
    return not any(r.get('react') for r in mine)


def take_react(text, pending):
    """답장 끝의 '#반응: 번호 이모지' 줄을 떼어 내고 {메시지 id: 이모지} 로"""
    found = None
    for m in REACT_LINE.finditer(text):
        found = m
    text = REACT_LINE.sub('', text).strip()
    if not found or not pending:
        return text, None
    i, e = int(found.group(1)) - 1, found.group(2)
    if not (0 <= i < len(pending)) or re.search(r'[0-9A-Za-z가-힣]', e):
        return text, None
    return text, {pending[i]['id']: e}


# ---------------------------------------------------------------- 서버에서 기다렸다 답장 (앱을 닫거나 딴 데 가도)
def wait_for_reply(store, cfg):
    upto = store.get('answered_upto') or ''
    pending = [r for r in store['view'] if r['from'] == 'me' and r['at'] > upto]
    if not pending:
        print('답할 메시지가 없어요.')
        return
    try:
        due = datetime.fromisoformat(max(r['at'] for r in pending)) + timedelta(seconds=float(C(cfg, 'reply_wait') or 4))
        sec = (due - now()).total_seconds()
    except ValueError:
        sec = 0
    sec = max(0, min(sec, 540))                  # 최대 9분
    print(f'{int(sec)}초 기다렸다가 답장해요. (그 사이 메시지를 또 보내면 이 실행은 취소되고 새로 기다려요)')
    time.sleep(sec)


# ---------------------------------------------------------------- 내 메시지에 답장
def new_photos(store, pending):
    out = []
    for r in store['view']:
        if r.get('img') and r['id'] in pending:
            r['_new'] = True
            try:
                with open(path(r['img']), encoding='utf-8') as f:
                    out.append(('image/jpeg', base64.b64encode(unseal(f.read())).decode()))
            except OSError:
                print('[사진 못 읽음]')
    return out[-3:]


def make_chat(store, cfg):
    upto = store.get('answered_upto') or ''
    pending = [r for r in store['view'] if r['from'] == 'me' and r['at'] > upto]
    if not pending:
        print('답할 메시지가 없어요.')
        return None
    t = now()
    day = t.strftime('%Y-%m-%d')
    today = len({r['at'] for r in store['chat'] if r['from'] == 'ai' and r['at'][:10] == day})
    if today >= int(C(cfg, 'max_chat_replies_per_day')):
        print('오늘 답장 한도를 넘었어요.')
        return None
    imgs = new_photos(store, {r['id'] for r in pending})
    u = C(cfg, 'user_name')
    prompt = (fix_josa(f"지금은 {date_label(day)} {t.strftime('%H:%M')}. {u}이(가) 메시지를 보냈어. 이어서 답장해.\n\n") +
              f"# 기억 (지금까지 알게 된 것)\n{memory(store)}\n\n"
              f"# 최근 편지\n{clip((store['letters'].get(max(store['letters'] or [''])) or {}).get('body'), 400) or '(없음)'}\n\n" +
              gap_note(store, cfg, pending[0]['at']) + status_note() + memories_note() + qa_note(cfg) + pet_note() + room_note() + sns_note(cfg) +
              f"# 대화 (마지막이 방금 온 메시지)\n{history(store, cfg)}\n\n"
              f"# 쓰는 법\n{names(cfg, P(cfg, 'chat', '짧은 말풍선 1~3개. 메신저처럼 자연스럽게.'))}\n"
              f"- 말풍선마다 줄을 바꿔. 메시지 본문만, 최대 {C(cfg, 'max_bubbles')}줄.\n" +
              fix_josa(f"- {C(cfg, 'user_name')}이(가) 메시지를 여러 개로 나눠 보냈으면 전부 읽고 한꺼번에 답해.\n") +
              f"{names(cfg, P(cfg, 'photo', PHOTO_RULE))}{rare_rule(cfg)}" + photo_in_rule(cfg))
    if imgs:
        prompt += fix_josa(f'\n- {u}이(가) 사진을 보냈어 (첨부). 사진을 직접 보고 그 내용에 맞게 반응해.')
    can_react = react_ok(store, cfg) and random.random() < 0.4      # 이번에 반응을 달지는 코드가 정함 (모델에 맡기면 거의 안 닮)
    print('이모지 반응: ' + ('이번에 달기' if can_react else ('꺼짐' if not C(cfg, 'react_on') else '이번엔 안 닮')))
    can_stk = sticker_ok(store)
    can_sug = suggest_ok(store)
    if can_sug:
        prompt += fix_josa(f"\n- 이번 대화에 정말 기억할 만한 일(처음 해 본 일, 약속, 특별한 고백, 기념할 만한 순간, {u}이(가) 아주 기뻐하거나 힘들었던 일)이 있었을 때만, "
                           "둘의 추억 앨범에 남기자고 제안할 수 있어. 그럴 때만 답장 맨 마지막 줄에 "
                           "'#추억: 제목 / 장소(모르면 비움) / 그날 있었던 일 한 줄 / 앨범에 남길 네 한마디' 형식으로 써. 평범한 대화에는 절대 쓰지 마.")
    if can_stk:
        prompt += ("\n- 아주 가끔(대화 열 번에 한 번쯤), 정말 어울릴 때만 백호 이모티콘을 하나 보낼 수 있어. 그럴 때만 답장 맨 마지막 줄에 '#이모티콘: 이름'. 대부분은 보내지 마.\n  "
                   + ' / '.join(f'{k} = {v[1]}' for k, v in STICKERS.items() if k.startswith('tiger')))
    if can_react:
        nums = '\n'.join(f"{i + 1}. {clip(r.get('text') or ('(이모티콘: ' + STICKERS.get(r['stk'], ('', ''))[0] + ')' if r.get('stk') else '(사진)'), 60)}" for i, r in enumerate(pending[-6:]))
        prompt += fix_josa(f"\n- 이번 답장에서는 {u}의 메시지 중 네 마음이 제일 움직인 하나에 이모지 반응을 꼭 하나 달아. "
                           f"답장 맨 마지막 줄에 '#반응: 번호 이모지' 형식으로 (예: #반응: 2 🥲). 이모지는 ❤️ 🥲 😂 🥺 😮 👍 🔥 😢 중 그 말에 어울리는 것 하나.\n"
                           f"  방금 온 메시지 번호:\n{nums}")
    text, model = speak(cfg, prompt, temperature=float(C(cfg, 'temperature')), think_level=think(cfg, 'chat'), images=imgs)
    text, react = take_react(text, pending[-6:] if can_react else [])
    if can_react:
        print('반응 단 것: ' + (str(list(react.values())[0]) if react else '없음 (모델이 안 씀)'))
    text, stk = take_sticker(text, can_stk)
    text, sug = take_suggest(text, can_sug)
    if sug:
        print('추억 제안: ' + sug['title'])
    at = stamp()
    patch = {'chat': [{'id': new_id('a'), 'from': 'ai', 'text': b, 'at': at, 'model': model} for b in limit_rare(store, cfg, bubbles(cfg, text))],
             'answered_upto': max(r['at'] for r in pending)}
    if stk:
        patch['chat'].append({'id': new_id('a'), 'from': 'ai', 'text': '', 'stk': stk, 'at': at, 'model': model})
    if sug:
        sug['date'] = at[:10]
        patch['chat'].append({'id': new_id('a'), 'from': 'ai', 'text': '', 'sug': sug, 'at': at, 'model': model})
    if react:
        patch['react'] = react
    mem = make_memory(store, cfg, extra_chat=patch['chat'])
    if mem:
        patch['memory'] = mem
    return patch


# ---------------------------------------------------------------- 편지 · 답글
def make_letter(store, cfg, day, force):
    if day in store['letters'] and not force:
        print('오늘 편지는 이미 있어요.')
        return None
    u = C(cfg, 'user_name')
    prev = sorted(k for k in store['letters'] if k < day)[-1:]
    prompt = (f"오늘은 {date_label(day)}. 하루를 마무리하며 {u}에게 오늘의 편지를 써 줘.\n\n"
              f"# 기억\n{memory(store)}\n\n"
              f"# 지난 편지 (같은 말 되풀이하지 않기)\n{''.join(clip(store['letters'][k]['body'], 500) for k in prev) or '(없음)'}\n\n"
              f"# 오늘 주고받은 메시지\n{history(store, cfg, n=40, days=1) or '(없음)'}\n\n"
              f"# 쓰는 법\n{names(cfg, P(cfg, 'letter', '손편지. 500~900자. 오늘 나눈 이야기를 떠올리며.'))}\n- 편지 본문만 출력.")
    body, model = gemini(models(cfg, 'main'), system_prompt(cfg), prompt, max_tokens=8192,
                         temperature=float(C(cfg, 'temperature')), think_level=think(cfg, 'letter'))
    body = re.sub(r'\*[^*\n]+\*', '', body).strip()
    patch = {'letter': {'date': day, 'body': body, 'at': stamp(), 'model': model, 'replies': []}, 'force': force}
    mem = make_memory(store, cfg, letter=(day, body))
    if mem:
        patch['memory'] = mem
    return patch


def make_reply(store, cfg, day):
    lt = store['letters'].get(day)
    if not lt:
        sys.exit('그 날 편지가 없어요.')
    reps = lt.get('replies') or []
    if not reps or reps[-1]['from'] != 'me':
        print('답할 답장이 없어요.')
        return None
    if sum(1 for r in reps if r['from'] == 'ai') >= int(C(cfg, 'max_letter_replies')):
        print('이 편지에는 답글을 더 달지 않아요.')
        return None
    thread = '\n'.join(f"{who(cfg, r)}: {r['text']}" for r in reps)
    prompt = (fix_josa(f"{date_label(day)}에 네가 쓴 편지와, {C(cfg, 'user_name')}이(가) 거기에 단 답장이야. 마지막 답장에 답글을 써.\n\n") +
              f"# 네 편지\n{lt['body']}\n\n# 답장\n{thread}\n\n"
              f"# 쓰는 법\n{names(cfg, P(cfg, 'reply', '짧은 추신. 2~5문장.'))}\n- 본문만.")
    text, model = gemini(models(cfg, 'light'), system_prompt(cfg), prompt,
                         temperature=float(C(cfg, 'temperature')), think_level=think(cfg, 'letter'))
    text = re.sub(r'\*[^*\n]+\*', '', text).strip()
    return {'reply': {'date': day, 'item': {'id': new_id('r'), 'from': 'ai', 'text': text, 'at': stamp(), 'model': model}}}


# ---------------------------------------------------------------- 추억 앨범: 이브의 한마디 · 덧글에 답글
MEMS = 'data/memories.json'


def make_album(store, cfg, target):
    m = load(MEMS, None) or {}
    a = next((x for x in m.get('album') or [] if x.get('id') == target), None)
    if not a:
        print('그 추억이 없어요.')
        return None
    u = C(cfg, 'user_name')
    imgs = []
    if a.get('img'):
        try:
            with open(path(a['img']), encoding='utf-8') as f:
                imgs = [('image/jpeg', base64.b64encode(unseal(f.read())).decode())]
        except OSError:
            print('[사진 못 읽음]')
    about = (f"# 추억\n제목: {a.get('title') or ''}\n장소: {a.get('place') or '(없음)'}\n날짜: {a.get('date') or '(모름)'}\n"
             f"{u}의 메모: {a.get('memo') or '(없음)'}\n" + ('사진: 첨부\n' if imgs else '') + '\n')
    base = fix_josa(f"{u}이(가) 둘의 추억 앨범에 남긴 추억이야.\n\n") + f"# 기억 (지금까지 알게 된 것)\n{memory(store)}\n\n" + about
    out = {'id': target}
    if not a.get('eve'):
        prompt = base + (f"# 쓰는 법\n- 이 추억에 네가 남기는 한마디. 1~2문장, 앨범 사진 아래 손글씨 메모처럼.\n"
                         "- 네 말투 그대로. 따옴표·이름표·지문 없이 본문만. 모르는 사실은 지어내지 마.")
        text, model = gemini(models(cfg, 'light'), system_prompt(cfg), prompt, temperature=float(C(cfg, 'temperature')),
                             think_level=think(cfg, 'chat'), images=imgs)
        out['eve'] = clip(re.sub(r'\*[^*\n]+\*', '', text).strip().strip('"“”'), 200)
    cs = a.get('comments') or []
    if cs and cs[-1].get('from') == 'me':
        thread = '\n'.join(f"{who(cfg, c)}: {c.get('text')}" for c in cs[-12:])
        prompt = base + (f"# 네가 남긴 한마디\n{a.get('eve') or out.get('eve') or '(없음)'}\n\n# 덧글\n{thread}\n\n" +
                         fix_josa(f"# 쓰는 법\n- {u}의 마지막 덧글에 답글을 달아. 1~3문장, 네 말투 그대로.\n") +
                         "- 본문만. 따옴표·이름표·지문 없이.")
        text, model = gemini(models(cfg, 'light'), system_prompt(cfg), prompt, temperature=float(C(cfg, 'temperature')),
                             think_level=think(cfg, 'chat'), images=imgs)
        out['comment'] = {'id': new_id('c'), 'from': 'ai', 'text': clip(re.sub(r'\*[^*\n]+\*', '', text).strip().strip('"“”'), 500), 'at': stamp(), 'model': model}
    if len(out) == 1:
        print('쓸 게 없어요.')
        return None
    return {'album': out}


def apply_album(m, p):
    for a in (m or {}).get('album') or []:
        if a.get('id') == p.get('id'):
            if p.get('eve'):
                a['eve'] = p['eve']
            if p.get('comment'):
                a.setdefault('comments', []).append(p['comment'])
    return m


# ---------------------------------------------------------------- 우리 아기 (🦊🐯 둘을 닮은 알 · 같이 키움)
def pet_note():
    try:
        p = load('data/pet.json', None) or {}
    except Exception:
        return ''
    t = str(p.get('summary') or '').strip()
    if not t:
        return ''
    if p.get('diary'):
        t += f" / 아기가 쓴 최근 일기({p['diary'][-1].get('date', '')[5:]}): {clip(p['diary'][-1].get('text'), 120)}"
    return ("# 우리 아기 (너와 하영이 같이 키우는, 둘을 닮은 🦊🐯 아기 · 하영의 '방' 탭)\n" + clip(t, 400) +
            "\n- 너도 같이 키우는 부모야. 가끔(매번은 말고) 짧게 육아 보고를 하거나 아기 얘기를 꺼내도 돼. 기록에 없는 일은 지어내지 마.\n\n")


# ---------------------------------------------------------------- 아기의 하루 일기 (매일 밤 9시 뒤, 선톡 예약 실행 때 한 번)
def make_pet_diary(cfg):
    try:
        p = load('data/pet.json', None) or {}
    except Exception:
        return None
    t = now()
    day = t.strftime('%Y-%m-%d')
    if t.hour < 21 or not p.get('born') or p.get('stage') in (None, '알', '금 간 알'):
        return None
    if any(d.get('date') == day for d in p.get('diary') or []):
        return None
    def local(iso):
        try:
            return datetime.fromisoformat(iso.replace('Z', '+00:00')).astimezone(TZ)
        except ValueError:
            return None
    who = {'eve': '아빠(이브)', 'me': '엄마(하영)'}
    done = [f"{local(x['at']).strftime('%H:%M')} {who.get(x.get('who'), '')}: {x.get('t') or x.get('act')}" for x in p.get('log') or []
            if local(x.get('at', '')) and local(x['at']).strftime('%Y-%m-%d') == day]
    walks = [f"{w.get('pn') or w.get('place')}에 산책 — {w.get('text')}" + (f" (주워 온 것: {w['fn']})" if w.get('fn') else '')
             for w in p.get('walks') or [] if local(w.get('at', '')) and local(w['at']).strftime('%Y-%m-%d') == day]
    name = p.get('name') or '아기'
    prompt = (f"너는 '{name}'. 이브(차이온)와 하영(아이리스)이 펜트하우스에서 같이 키우는, 둘을 닮은 🦊🐯 아기야 (지금 {p.get('stage', '아기')}). "
              "이브를 '아빠', 하영을 '엄마'라고 불러.\n\n"
              f"# 오늘 있었던 일\n" + ('\n'.join(done + walks) or '(기록이 별로 없음 — 집에서 뒹굴며 엄마 아빠를 기다린 하루)') + "\n\n"
              "# 쓰는 법\n- 오늘 하루를 아기 말투 일기로 2~4문장. 쉬운 말, 귀엽고 솔직하게. 기록에 있는 일만 쓰고 지어내지 마.\n- 날짜·제목·따옴표 없이 본문만.")
    try:
        text, model = gemini(models(cfg, 'light'), '너는 귀엽고 솔직한 아기 동물이야. 한국어로만 써.', prompt, temperature=0.9, think_level='low')
    except SystemExit as e:
        print('[아기 일기 건너뜀]', str(e).split('\n')[0])
        return None
    text = clip(re.sub(r'\*[^*\n]+\*', '', text).strip().strip('"“”'), 400)
    if not text:
        return None
    print('아기 일기 씀')
    return {'date': day, 'text': text, 'model': model}


def apply_pet_diary(p, d):
    p = p or {}
    if not any(x.get('date') == d['date'] for x in p.setdefault('diary', [])):
        p['diary'].append(d)
        p['diary'] = p['diary'][-60:]
    return p


# ---------------------------------------------------------------- 오늘의 문답: 하영이 답하면 이브도 답 + 한마디
QAF = 'data/qa.json'


def make_qa(store, cfg, day):
    q = load(QAF, None) or {}
    x = (q.get('days') or {}).get(day)
    if not x or not x.get('me'):
        print('하영이 아직 답하지 않았어요.')
        return None
    if x.get('eve'):
        print('이미 답했어요.')
        return None
    u = C(cfg, 'user_name')
    prompt = (fix_josa(f"둘이 매일 하나씩 같은 질문에 답하는 '오늘의 문답'이야. {u}이(가) 먼저 답했고, 이제 네 차례야.\n\n") +
              f"# 기억 (지금까지 알게 된 것)\n{memory(store)}\n\n" + memories_note() +
              f"# 질문\n{x.get('q')}\n\n# {u}의 답\n{x.get('me')}\n\n"
              "# 쓰는 법\n"
              f"- 먼저 '#답:' 다음에 이 질문에 대한 너 자신의 답을 2~4문장으로. {u}의 답을 따라 하지 말고 네 입장에서, 네 말투 그대로.\n"
              f"- 그다음 줄에 '#한마디:' 다음에 {u}의 답을 읽고 든 생각을 1~2문장으로.\n"
              "- 따옴표·이름표·지문 없이. 모르는 사실은 지어내지 마.")
    text, model = gemini(models(cfg, 'light'), system_prompt(cfg), prompt, temperature=float(C(cfg, 'temperature')),
                         think_level=think(cfg, 'chat'))
    text = re.sub(r'\*[^*\n]+\*', '', text).strip()
    m = re.search(r'#\s*답\s*[:：]\s*([\s\S]*?)(?=#\s*한마디\s*[:：]|$)', text)
    n = re.search(r'#\s*한마디\s*[:：]\s*([\s\S]*)$', text)
    ans = (m.group(1) if m else text).strip().strip('"“”')
    note = (n.group(1) if n else '').strip().strip('"“”')
    return {'qa': {'date': day, 'eve': clip(ans, 600), 'note': clip(note, 300), 'at': stamp(), 'model': model}}


def apply_qa(q, p):
    x = (q or {}).get('days', {}).get(p.get('date'))
    if x and not x.get('eve'):
        x.update({k: p[k] for k in ('eve', 'note', 'at', 'model') if p.get(k) is not None})
    return q


def qa_note(cfg):
    try:
        q = load(QAF, None) or {}
    except Exception:
        return ''
    days = sorted(k for k, v in (q.get('days') or {}).items() if v.get('me'))[-5:]
    if not days:
        return ''
    u = C(cfg, 'user_name')
    rows = '\n'.join(f"- {d[5:]} Q. {clip(q['days'][d].get('q'), 50)} → {u}: {clip(q['days'][d].get('me'), 80)}" for d in days)
    return fix_josa(f"# 최근 오늘의 문답 ({u}이(가) 직접 쓴 답 · 자연스러우면 기억해서 꺼내도 돼)\n") + rows + '\n\n'


# ---------------------------------------------------------------- 기억 (메시지 N개마다 · 편지 쓸 때 · 버튼)
def make_memory(store, cfg, extra_chat=(), letter=None, force=False):
    m = store['memory']
    upto = m.get('upto') or ''
    rows = [r for r in store['view'] if r['at'] > upto] + list(extra_chat)
    if not force and len(rows) < int(C(cfg, 'memory_every')) and not letter:
        return None
    if not rows and not letter:
        return None
    convo = '\n'.join(f"[{r['at'][5:16].replace('T', ' ')}] {who(cfg, r)}: {r.get('text') or '(사진)'}" for r in rows[-200:])
    lt = f"\n\n# 오늘 쓴 편지\n{letter[1]}" if letter else ''
    u, a = C(cfg, 'user_name'), C(cfg, 'ai_name')
    prompt = (fix_josa(f"아래는 기존 기억과 그 뒤로 나눈 대화야. {a}이(가) {u}와(과) 대화할 때 참고할 기억을 ") +
              f"{C(cfg, 'memory_chars')}자 안쪽으로 다시 정리해 줘.\n"
              f"- {u}에 대해 새로 알게 된 사실, 요즘 상태, 약속·앞으로 있을 일(날짜 포함), 둘 사이에 있었던 중요한 일 위주.\n"
              "- 오래되고 덜 중요한 건 과감히 빼. 기존 기억에 사람이 직접 고친 내용은 존중해.\n"
              "- 짧은 문장 목록으로, 대화에 실제로 나온 것만. 지어내지 마.\n\n"
              f"# 기존 기억\n{m.get('summary') or '(없음)'}\n\n# 새 대화\n{convo or '(없음)'}{lt}")
    try:
        summary, _ = gemini(models(cfg, 'light'), '너는 대화 기록을 간결하게 정리하는 비서야.', prompt, temperature=0.3, think_level='low')
    except SystemExit:
        print('[기억 정리 건너뜀]')
        return None
    last = max([r['at'] for r in rows] or [upto])
    return {'summary': summary.strip(), 'upto': last, 'at': stamp()}


# ---------------------------------------------------------------- 선톡 (한동안 조용하면 AI가 먼저)
def make_nudge(store, cfg):
    if not C(cfg, 'nudge_on'):
        print('선톡이 꺼져 있어요.')
        return None
    if not store['chat']:
        print('아직 대화가 없어요.')
        return None
    upto = store.get('answered_upto') or ''
    left = [r for r in store['view'] if r['from'] == 'me' and r['at'] > upto]
    if left:                                     # 답 못 받은 메시지가 오래 남아 있으면 (앱이 꺼져서 등) 선톡 대신 답장
        try:
            late = (now() - datetime.fromisoformat(max(r['at'] for r in left))).total_seconds()
        except ValueError:
            late = 0
        if late > float(C(cfg, 'reply_wait') or 4) + 600:
            print('오래 기다린 메시지가 있어서 답장해요.')
            return make_chat(store, cfg)
        print('답 안 한 메시지가 있어서 선톡은 건너뜀.')
        return None
    t = now()
    last_at = max(r['at'] for r in store['chat'])
    try:
        quiet_h = (t - datetime.fromisoformat(last_at)).total_seconds() / 3600
    except ValueError:
        return None
    need = float(C(cfg, 'nudge_hours'))
    if quiet_h < need:
        print(f'조용한 지 {quiet_h:.1f}시간 (기준 {need:g}시간) — 아직.')
        return None
    day = t.strftime('%Y-%m-%d')
    sent = len({r['at'] for r in store['chat'] if r['from'] == 'ai' and r.get('nudge') and r['at'][:10] == day})
    if sent >= int(C(cfg, 'nudge_per_day')):
        print('오늘 선톡 수를 다 썼어요.')
        return None
    u = C(cfg, 'user_name')
    if want_call(store, cfg, t, quiet_h):
        p = make_call(store, cfg, t, quiet_h)
        if p:
            return p
    mine_last = store['chat'][-1]['from'] == 'ai'
    prompt = (fix_josa(f"지금은 {date_label(day)} {t.strftime('%H:%M')}. {u}와(과) 마지막으로 메시지를 주고받은 지 {int(quiet_h)}시간쯤 지났고, "
                       f"{u}은(는) 아직 아무 말이 없어. 네가 먼저 메신저로 연락해.\n") +
              ("- 마지막 메시지가 네 쪽이었어. 답이 없었던 걸 너답게 자연스럽게 의식해도 좋아.\n" if mine_last else '') +
              "- 지금 시각, 기억, 최근 대화를 보고 자연스러운 이유로 연락해 (안부, 하던 얘기 이어 가기, 보고 싶다는 말, 지금 뭐 하는지 등).\n\n"
              f"# 기억\n{memory(store)}\n\n" + status_note() + memories_note() + qa_note(cfg) + pet_note() + room_note() + sns_note(cfg) +
              f"# 최근 대화\n{history(store, cfg, n=20, days=2)}\n\n"
              f"# 쓰는 법\n{names(cfg, P(cfg, 'chat', '짧은 말풍선 1~3개. 메신저처럼 자연스럽게.'))}\n"
              f"- 말풍선마다 줄을 바꿔. 메시지 본문만, 최대 {min(3, int(C(cfg, 'max_bubbles')))}줄.\n"
              f"{names(cfg, P(cfg, 'photo', PHOTO_RULE))}{rare_rule(cfg)}" + photo_in_rule(cfg))
    try:
        text, model = speak(cfg, prompt, temperature=float(C(cfg, 'temperature')), think_level=think(cfg, 'chat'))
    except SystemExit as e:                     # 매시간 도는 거라 실패해도 조용히 넘어감 (다음 시간에 다시)
        print('[선톡 건너뜀]', str(e).split('\n')[0])
        return None
    at = stamp()
    rows = [{'id': new_id('a'), 'from': 'ai', 'text': b, 'at': at, 'model': model, 'nudge': True} for b in limit_rare(store, cfg, bubbles(cfg, text))][:3]
    first = push_text(rows)
    return {'chat': rows, 'push': {'title': C(cfg, 'ai_name'), 'body': clip(first, 90), 'tag': 'nudge'}}


# ---------------------------------------------------------------- 전화 (이브가 걸기 · 하영이 다시 걸기)
#   메시지 하나로 남김: {'from': 'ai', 'text': '', 'call': {'by': 'eve'|'me', 'lines': [...], 'after': [...], 'vm': bool}, 'callState': ...}
#   이브가 건 전화는 10분 안에 사이트에서 받으면 '받음', 지나면 '못 받음'(사이트가 시간으로 판단)
RING_MIN = 10


def call_state(r):
    c = r.get('call') or {}
    if r.get('callState'):
        return {'answered': '받음', 'declined': '하영이 거절함'}.get(r['callState'], r['callState'])
    if c.get('by') == 'eve':
        try:
            late = (now() - datetime.fromisoformat(r['at'])).total_seconds() / 60
        except ValueError:
            late = 99
        return '울리는 중' if late < RING_MIN else '하영이 못 받음'
    return '받음'


def want_call(store, cfg, t, quiet_h):
    if not C(cfg, 'call_on'):
        return False
    day = t.strftime('%Y-%m-%d')
    if any(r.get('call') and r.get('call', {}).get('by') == 'eve' and r['at'][:10] == day for r in store['chat']):
        return False                                # 하루 한 번
    special = '★' in memories_note() or quiet_h >= 8 or t.hour >= 23 or t.hour < 1
    return special or random.random() < 0.3


def make_call(store, cfg, t, quiet_h):
    u = C(cfg, 'user_name')
    prompt = (fix_josa(f"지금은 {date_label(t.strftime('%Y-%m-%d'))} {t.strftime('%H:%M')}. {u}와(과) {int(quiet_h)}시간쯤 연락이 없어서, 이번엔 메시지 대신 전화를 걸어.\n\n") +
              f"# 기억\n{memory(store)}\n\n" + status_note() + memories_note() + qa_note(cfg) + pet_note() +
              f"# 최근 대화\n{history(store, cfg, n=16, days=2)}\n\n"
              "# 쓰는 법\n"
              f"- '#통화:' 줄 아래에, {u}이(가) 전화를 받으면 할 말을 한 줄에 한 문장씩 3~5줄. 전화 말투, 짧게, 네 말투 그대로.\n"
              f"- 그 아래 '#부재중:' 줄 아래에, {u}이(가) 못 받았을 때 메신저로 남길 짧은 말 1~2줄 (예: '받아.').\n"
              "- 따옴표·이름표·지문 없이 본문만.")
    try:
        text, model = gemini(models(cfg, 'light'), system_prompt(cfg), prompt,
                             temperature=float(C(cfg, 'temperature')), think_level=think(cfg, 'chat'))
    except SystemExit as e:
        print('[전화 건너뜀]', str(e).split('\n')[0])
        return None
    text = re.sub(r'\*[^*\n]+\*', '', text)
    a = re.search(r'#\s*통화\s*[:：]?\s*\n([\s\S]*?)(?=#\s*부재중|$)', text)
    b = re.search(r'#\s*부재중\s*[:：]?\s*\n?([\s\S]*)$', text)
    clean = lambda s: [clip(x.strip().strip('"“”-· '), 160) for x in (s or '').split('\n') if x.strip().strip('"“”-· ')]
    lines = clean(a.group(1) if a else text)[:6]
    after = clean(b.group(1) if b else '')[:2] or ['받아.']
    if not lines:
        return None
    print(f'전화 걸기: {len(lines)}줄')
    row = {'id': new_id('a'), 'from': 'ai', 'text': '', 'at': stamp(), 'model': model, 'nudge': True,
           'call': {'by': 'eve', 'lines': lines, 'after': after, 'vm': random.random() < 0.5}}
    return {'chat': [row], 'push': {'title': C(cfg, 'ai_name'), 'body': '📞 전화가 왔어요', 'tag': 'call'}}


def make_call_back(store, cfg, said=''):
    u = C(cfg, 'user_name')
    missed = [r for r in store['chat'] if r.get('call', {}).get('by') == 'eve'][-1:]
    why = ''
    if missed and call_state(missed[0]) != '받음':
        why = f"\n(조금 전에 네가 건 전화를 {u}이(가) {call_state(missed[0]).replace('하영이 ', '')} 상태야. 그 전화에 대한 다시 걸기일 수 있어.)"
    t = now()
    said = clip((said or '').strip(), 200)
    if said:
        why += fix_josa(f"\n{u}이(가) 전화로 먼저 한 말: \"{said}\" — 이 말에 이어서 대답해.")
    prompt = (fix_josa(f"지금은 {date_label(t.strftime('%Y-%m-%d'))} {t.strftime('%H:%M')}. {u}이(가) 너에게 전화를 걸었고, 네가 받았어.{why}\n\n") +
              f"# 기억\n{memory(store)}\n\n" + status_note() + memories_note() + pet_note() +
              f"# 최근 대화\n{history(store, cfg, n=16, days=2)}\n\n"
              "# 쓰는 법\n- 전화를 받아서 하는 말을 한 줄에 한 문장씩 3~5줄. 전화 말투, 짧게, 네 말투 그대로. 따옴표·이름표·지문 없이.")
    text, model = gemini(models(cfg, 'light'), system_prompt(cfg), prompt,
                         temperature=float(C(cfg, 'temperature')), think_level=think(cfg, 'chat'))
    lines = [clip(x.strip().strip('"“”-· '), 160) for x in re.sub(r'\*[^*\n]+\*', '', text).split('\n') if x.strip().strip('"“”-· ')][:6]
    if not lines:
        return None
    return {'chat': [{'id': new_id('a'), 'from': 'ai', 'text': '', 'at': stamp(), 'model': model,
                      'call': dict({'by': 'me', 'lines': lines}, **({'said': said} if said else {})), 'callState': 'answered'}]}


def make_call_turn(store, cfg, mid):
    """통화 중 하영이 한 말에 이브가 대답 (폰에 구글 키가 없을 때 쓰는 느린 길)"""
    m = next((r for r in store['chat'] if r.get('id') == mid and r.get('call')), None)
    if not m:
        print('그 통화를 못 찾았어요.')
        return None
    c = m['call']
    turns = c.get('turns') or []
    if not turns or turns[-1].get('who') != 'me':
        print('대답할 말이 없어요.')
        return None
    u = C(cfg, 'user_name')
    t = now()
    talk = [f"{u}: {c['said']}"] if c.get('said') else []
    talk += ['너: ' + x for x in c.get('lines') or []]
    talk += [(f'{u}: ' if x.get('who') == 'me' else '너: ') + str(x.get('text') or '') for x in turns]
    prompt = (fix_josa(f"지금은 {date_label(t.strftime('%Y-%m-%d'))} {t.strftime('%H:%M')}. 너는 지금 {u}와(과) 전화 통화 중이야.\n\n") +
              f"# 기억\n{memory(store)}\n\n" + status_note() +
              f"# 최근 메신저 대화\n{history(store, cfg, n=12, days=2)}\n\n"
              "# 지금까지 통화 (마지막이 방금)\n" + '\n'.join(talk[-30:]) + "\n\n" +
              fix_josa(f"# 쓰는 법\n- {u}이(가) 방금 한 말에 전화로 대답해. 한 줄에 한 문장씩 1~3줄. 전화 말투, 짧게, 네 말투 그대로. 따옴표·이름표·지문 없이."))
    text, model = gemini(models(cfg, 'light'), system_prompt(cfg), prompt,
                         temperature=float(C(cfg, 'temperature')), think_level='low')
    lines = [re.sub(r'^(이브|이온|차이온|너)\s*[:：]\s*', '', x.strip().strip('"“”-· ')).strip('"“” ') for x in re.sub(r'\*[^*\n]+\*', '', text).split('\n')]
    lines = [clip(x, 160) for x in lines if x][:4]
    if not lines:
        return None
    return {'callturn': {'id': mid, 'after': turns[-1].get('at') or '', 'add': [{'who': 'eve', 'text': l, 'at': stamp()} for l in lines]}}


# ---------------------------------------------------------------- 폰 알림 (웹 푸시)
def send_push(patch_file):
    try:
        with open(patch_file, encoding='utf-8') as f:
            p = (json.load(f) or {}).get('push')
    except (OSError, TypeError, ValueError):
        p = None
    if not p:
        print('보낼 알림이 없어요.')
        return
    cfg = load(CONFIG, None) or {}
    v = cfg.get('push_vapid') or {}
    subs = (load(PUSH, None) or {}).get('subs') or []
    if not v.get('private_pem') or not subs:
        print('알림 받을 기기가 없어요. (사이트 설정 → 알림에서 켜기)')
        return
    from py_vapid import Vapid02
    from pywebpush import WebPushException, webpush
    owner = (os.environ.get('GITHUB_REPOSITORY') or 'x/x').split('/')[0]
    vapid = Vapid02.from_pem(v['private_pem'].encode())
    data = json.dumps({'title': p.get('title') or '새 메시지', 'body': p.get('body') or '', 'tag': p.get('tag') or 'msg'}, ensure_ascii=False)
    ok = 0
    for sub in subs:
        try:
            webpush(subscription_info={'endpoint': sub['endpoint'], 'keys': sub['keys']}, data=data,
                    vapid_private_key=vapid, vapid_claims={'sub': f'https://{owner}.github.io'}, ttl=86400)
            ok += 1
        except WebPushException as e:
            print('[알림 실패]', getattr(getattr(e, 'response', None), 'status_code', '?'))
        except Exception as e:
            print('[알림 실패]', type(e).__name__)
    print(f'알림 보냄 {ok}/{len(subs)}')


def push_text(rows):
    """알림에 띄울 한 줄: 글자 말풍선이 있으면 그것, 없으면 실제로 보낸 것 이름"""
    for r in rows:
        if r.get('text') and not PHOTO.fullmatch(r['text']):
            return r['text']
    for r in rows:
        if r.get('text') and PHOTO.fullmatch(r['text']):
            return '사진을 보냈어요'
        if r.get('stk'):
            return '이모티콘을 보냈어요'
        if r.get('sug'):
            return '추억으로 남기자고 했어요'
        if r.get('call'):
            return '📞 통화했어요'
    return '메시지를 보냈어요'


# ---------------------------------------------------------------- SNS (이브 공계 · 비계 타임라인, sns/ 앱)
SNS = 'data/sns.json'
SNS_STYLE = {
    'pub': '공식 계정. 보는 눈이 많아서 짧고 건조한 공지 톤, 마침표로 끝나는 말. 일정·임무 관련 근황이나 짧은 감사 정도. 사생활과 연애는 절대 드러내지 않음.',
    'priv': '비공개 계정. {user}와(과) 둘만 맞팔이라 {user} 말고는 아무도 못 봄. 여전히 무뚝뚝하지만 솔직한 혼잣말, 피곤함, 속마음, {user} 생각이 새어 나옴. 짧고 즉흥적.',
}
SNS_SCENES = {'night': '밤 도시 야경', 'garden': '밤 정원', 'alley': '골목길', 'harbor': '밤바다 항구', 'rooftop': '옥상', 'river': '강변',
              'park': '눈 덮인 공원', 'food': '음식', 'rain': '비 오는 창밖', 'snow': '눈 내리는 풍경', 'sofa': '집 소파'}
SNS_AUTO_PER_DAY = 3


def sns_bday(cfg, who):
    v = str((cfg.get('sns') or {}).get('bday_me' if who == 'me' else 'bday_ai') or ('10-12' if who == 'me' else '12-24'))
    m = re.fullmatch(r'(\d{1,2})-(\d{1,2})', v)
    if not m:
        return -1
    t = now().date()
    try:
        x = t.replace(month=int(m.group(1)), day=int(m.group(2)))
        if x < t:
            x = x.replace(year=t.year + 1)
    except ValueError:
        return -1
    return (x - t).days


def sns_bday_note(cfg):
    a, m, u = sns_bday(cfg, 'ai'), sns_bday(cfg, 'me'), C(cfg, 'user_name')
    if a == 0:
        return '- 오늘은 너의 생일이야. 글에 자연스럽게 묻어나게 (공계엔 팬들 축하에 짧은 감사, 비계엔 속마음).\n'
    if m == 0:
        return fix_josa(f'- 오늘은 {u}의 생일이야. 비계에 {u} 생각이 묻어나게.\n')
    if 0 < a <= 3:
        return f'- {a}일 뒤가 너의 생일이야 (굳이 말 안 해도 됨).\n'
    return ''


RT = re.compile(r'^\s*(?:@rt|RT)\b\s*[:：]?\s*(?:(@[\w.]+)\s*[:：]?\s*)?([\s\S]*)$', re.I)


def sns_text(cfg, p):
    """AI 에게 보여 줄 글 내용. 하영이 '@rt …' 로 쓴 글은 다른 사람 글을 리트윗한 것"""
    t = str(p.get('text') or '')
    m = RT.match(t) if p.get('acct') == 'me' else None
    if m and m.group(2).strip():
        by = m.group(1) or '다른 사람'
        return fix_josa(f"(리트윗: {C(cfg, 'user_name')}이(가) {by}의 글을 퍼 옴. {C(cfg, 'user_name')}이(가) 쓴 글이 아님) \"{m.group(2).strip()}\"")
    return t


def sns_load():
    d = load(SNS, None) or {}
    d.setdefault('posts', [])
    return d


def sns_prof(cfg, acct):
    s = (cfg.get('sns') or {}).get(acct) or {}
    a, u = C(cfg, 'ai_name'), C(cfg, 'user_name')
    dflt = {'pub': (a, '@official'), 'priv': (a, '@private'), 'me': (u, '@me')}[acct]
    return {'name': str(s.get('name') or dflt[0]), 'handle': str(s.get('handle') or dflt[1]), 'bio': str(s.get('bio') or '')}


def sns_who(cfg, acct):
    p = sns_prof(cfg, acct)
    label = {'pub': '공계', 'priv': '비계', 'me': C(cfg, 'user_name') + '의 계정'}[acct]
    return f"{p['name']}({p['handle']}, {label})"


def sns_system(cfg):
    st = cfg.get('sns') or {}
    return system_prompt(cfg) + '\n\n' + names(cfg,
        'SNS 상황\n- {ai}은(는) 트위터 같은 SNS에 계정이 두 개 있어. {user}와(과)는 두 계정 다 맞팔이야.\n'
        f"- 공계 {sns_who(cfg, 'pub')}: " + (st.get('style_pub') or SNS_STYLE['pub']) + '\n'
        f"- 비계 {sns_who(cfg, 'priv')}: " + (st.get('style_priv') or SNS_STYLE['priv']) + '\n'
        '- {user}의 계정: ' + sns_who(cfg, 'me') + '\n'
        '- 행동 묘사(*…*)는 쓰지 말고 실제로 올릴 글만 써. 해시태그·이모지는 계정 분위기에 맞게 아주 가끔.')


def sns_timeline(cfg, sns, n=15):
    out = []
    for p in sorted(sns['posts'], key=lambda x: x['at'])[-n:]:
        out.append(f"[{p['at'][5:16].replace('T', ' ')}] {sns_who(cfg, p['acct'])}: {sns_text(cfg, p)}" + (' (사진)' if p.get('scene') or p.get('img') else ''))
        for r in (p.get('replies') or [])[-4:]:
            out.append(f"    ↳ {sns_who(cfg, r['acct'])}: {r.get('text') or ''}")
    return '\n'.join(out) or '(아직 글 없음)'


def sns_note(cfg):                               # 메신저 답장·선톡에 넣는 최근 SNS 사정
    sns = sns_load()
    cut = (now() - timedelta(days=2)).isoformat(timespec='seconds')
    rec = [p for p in sns['posts'] if p['at'] >= cut or any(r['at'] >= cut for r in p.get('replies') or [])]
    if not rec:
        return ''
    u = C(cfg, 'user_name')
    out = []
    for p in sorted(rec, key=lambda x: x['at'])[-6:]:
        out.append(f"- [{p['at'][5:16].replace('T', ' ')}] {sns_who(cfg, p['acct'])}: {clip(sns_text(cfg, p), 140)}" + (' (사진 첨부)' if p.get('img') else '')
                   + (' (네가 좋아요 누름)' if p.get('ai_liked') else '') + (f' ({u}이(가) 좋아요 누름)' if p.get('liked') and p['acct'] != 'me' else ''))
        for r in (p.get('replies') or [])[-2:]:
            out.append(f"    ↳ {sns_who(cfg, r['acct'])}: {clip(r.get('text'), 80)}")
    return fix_josa(f"# 최근 SNS (공계·비계·{u}의 계정)\n" + '\n'.join(out) +
                    f"\n- 대화 흐름에 맞을 때만 가끔 자연스럽게 언급해 (예: {u}이(가) 비계 글을 봤는지, {u}이(가) 올린 글 얘기). 억지로 꺼내지는 마.\n\n")


def parse_json(text):
    t = re.sub(r'^```(?:json)?\s*|\s*```$', '', text.strip())
    m = re.search(r'[\[{][\s\S]*[\]}]', t)
    try:
        return json.loads(m.group(0) if m else t)
    except Exception:
        return None


def make_sns(store, cfg, sns, auto=False, acct=''):
    t = now()
    u = C(cfg, 'user_name')
    late = t.hour >= 23 or t.hour < 4
    want = ('비계에 혼잣말 1개만 (누구에게 하는 말이 아니라 혼자 중얼거리듯, 지금 하는 일·기분·문득 든 생각, 한두 줄). 공계는 쓰지 마.' if auto else '공계 글 0~1개, 비계 글 1~3개.') + \
           (' 지금은 늦은 밤이라 비계 쪽이 어울려.' if late else '')
    if acct in ('pub', 'priv') and not auto:
        want = {'pub': '공계 글만 1개 (공식 계정 말투).', 'priv': '비계 글만 1~2개.'}[acct]
    prompt = (f"지금은 {date_label(t.strftime('%Y-%m-%d'))} {t.strftime('%H:%M')}.\n"
              f"# 기억\n{memory(store)}\n\n" + status_note() + memories_note() + pet_note() +
              fix_josa(f"# 최근 {u}와(과)의 메신저 대화 (참고만. 대화 내용을 그대로 옮기지 말 것)\n{history(store, cfg, n=20, days=2)}\n\n") +
              f"# 지금까지 타임라인 (마지막이 최신)\n{sns_timeline(cfg, sns)}\n\n"
              f"# 할 일\n지금 시점에 새로 올릴 글을 써. {want} 앞의 글과 겹치지 않게, 요즘 상황과 감정이 묻어나게.\n"
              "- 한 글은 280자 이내. 비계는 더 짧고 즉흥적이어도 좋아.\n"
              "- 공계 글에는 팬들이 눌렀을 법한 좋아요 수(likes)를 숫자로, 비계 글은 0 (둘만 맞팔이라 하트는 " + u + "만 누를 수 있음).\n" + sns_bday_note(cfg) +
              "- 사진을 같이 올릴 만하면 scene에 하나 골라 (아니면 빈 문자열, 사진은 가끔만): "
              + ', '.join(f'{k}={v}' for k, v in SNS_SCENES.items()) + '\n'
              '- JSON만 출력: {"posts":[{"acct":"pub 또는 priv","text":"글","likes":123,"scene":""}]}')
    try:
        text, model = gemini(models(cfg, 'light'), sns_system(cfg), fix_josa(prompt), temperature=float(C(cfg, 'temperature')),
                             think_level='low')                 # 짧은 글이라 깊게 생각 안 해도 됨 (빠르게)
    except SystemExit as e:
        if auto:
            print('[SNS 건너뜀]', str(e).split('\n')[0])
            return None
        raise
    data = parse_json(text) or {}
    raw = (data.get('posts') if isinstance(data, dict) else data) or []
    if auto:
        raw = [dict(p, acct='priv') for p in raw if isinstance(p, dict)][:1]
    posts = []
    for i, p in enumerate(raw):
        if isinstance(p, dict) and acct in ('pub', 'priv') and not auto:
            p = dict(p, acct=acct)
        if not isinstance(p, dict) or p.get('acct') not in ('pub', 'priv') or not str(p.get('text') or '').strip():
            continue
        try:
            likes = max(0, int(p.get('likes') or 0))
        except (TypeError, ValueError):
            likes = 0
        at = (t - timedelta(minutes=7 * (len(raw) - 1 - i))).isoformat(timespec='seconds')
        it = {'id': new_id('p'), 'acct': p['acct'], 'text': str(p['text']).strip()[:600], 'at': at, 'likes': likes, 'replies': [], 'model': model}
        if p.get('scene') in SNS_SCENES:
            it['scene'] = p['scene']
        if it['acct'] == 'priv':
            it['likes'] = 0                      # 비계는 둘만 맞팔 — 하트는 하영 것뿐
        if auto:
            it['auto'] = True
        posts.append(it)
    if not posts:
        if auto:
            print('SNS 글을 못 만들었어요 (자동이라 넘어감).')
            return None
        sys.exit('SNS 글을 만들지 못했어요. 다시 시도해 주세요.')
    return {'posts': posts}


def sns_jobs(sns):
    jobs = []
    for p in sns['posts']:
        reps = p.get('replies') or []
        last_ai = max([r['at'] for r in reps if r['acct'] != 'me'] or [''])
        mine = [r for r in reps if r['acct'] == 'me' and r['at'] > last_ai]
        if mine or (p['acct'] == 'me' and not last_ai):
            jobs.append(p)
    return jobs


def make_sns_reply(store, cfg, sns, quiet=False):
    jobs = sns_jobs(sns)
    if not jobs:
        print('답할 댓글이 없어요.')
        return None
    u = C(cfg, 'user_name')
    out = {'replies': [], 'likes': []}
    for p in jobs[-5:]:
        thread = '\n'.join(f"    ↳ {sns_who(cfg, r['acct'])}: {r.get('text') or ''}" for r in p.get('replies') or [])
        imgs = []
        if p.get('img'):                         # 하영이 글에 붙인 사진 — 이브도 같이 봄
            try:
                with open(path(p['img']), encoding='utf-8') as f:
                    imgs = [('image/jpeg', base64.b64encode(unseal(f.read())).decode())]
            except OSError:
                print('[SNS 사진 못 읽음]')
        owner = p['acct']
        isrt = owner == 'me' and sns_text(cfg, p) != str(p.get('text') or '')
        rule = (f"이 글은 {u}이(가) 다른 사람 글을 리트윗(알티)한 거야. 왜 퍼 왔을지 생각하면서 그 글 내용에 대한 네 반응을 댓글로 달아 (보통은 비계). 좋아요도 누를지 정해."
                if isrt else
                f"이 글은 {u}이(가) 쓴 글이야. 공계·비계 중 어울리는 계정으로 댓글을 달아 (보통은 비계, 다른 사람도 보는 걸 의식하면 공계). 좋아요도 누를지 정해."
                if owner == 'me' else
                f"이 글은 네 {'공계' if owner == 'pub' else '비계'} 글이고, {u}이(가) 댓글을 달았어. 같은 계정({owner})으로 답글을 달아.")
        prompt = (f"# 기억\n{memory(store)}\n\n# 최근 메신저 대화 (참고)\n{history(store, cfg, n=12, days=2)}\n\n"
                  f"# 글\n{sns_who(cfg, owner)}: {sns_text(cfg, p)}" + (' (사진 첨부 — 함께 보낸 사진이 이 글의 사진이야. 사진을 보고 반응해)' if imgs else '') + f"\n{thread}\n\n"
                  f"# 할 일\n{rule}\n" + sns_bday_note(cfg) + "- 댓글은 짧게 1~2문장. 계정 분위기에 맞게.\n"
                  '- JSON만 출력: {"acct":"pub 또는 priv","text":"댓글","like":true 또는 false}')
        try:
            text, model = gemini(models(cfg, 'light'), sns_system(cfg), fix_josa(prompt),
                                 temperature=float(C(cfg, 'temperature')), think_level='low', images=imgs)
        except SystemExit as e:
            if out['replies'] or quiet:
                print('[SNS 답글 멈춤]', str(e).split('\n')[0])
                break
            raise
        d = parse_json(text) or {}
        if not isinstance(d, dict):
            d = {'text': text}
        acct = owner if owner in ('pub', 'priv') else (d.get('acct') if d.get('acct') in ('pub', 'priv') else 'priv')
        body = str(d.get('text') or '').strip() or clean(text)
        if body:
            out['replies'].append({'post': p['id'], 'item': {'id': new_id('r'), 'acct': acct, 'text': body[:400], 'at': stamp()}})
        if owner == 'me' and d.get('like'):
            out['likes'].append(p['id'])
    return out if out['replies'] or out['likes'] else None


def sns_auto(store, cfg, opened=False):         # 매시간(실제로는 GitHub 사정상 4~5시간마다) · 앱 열 때: 밀린 댓글 답 + 하루 두세 번 혼잣말
    if (cfg.get('sns') or {}).get('auto') in (False, 'off'):
        return None
    sns = sns_load()
    t = now()
    late = [p for p in sns_jobs(sns)]
    if late:
        try:
            old = (t - datetime.fromisoformat(max(r['at'] for p in late for r in (p.get('replies') or [p]) if r.get('acct') == 'me'))).total_seconds()
        except ValueError:
            old = 0
        if old > 900:                            # 앱이 꺼져서 못 단 답글
            print('밀린 SNS 댓글에 답해요.')
            return make_sns_reply(store, cfg, sns, quiet=True)
    if 4 <= t.hour < 9:
        return None
    day = t.strftime('%Y-%m-%d')
    mine = [p for p in sns['posts'] if p['acct'] in ('pub', 'priv')]
    if sum(1 for p in mine if p.get('auto') and p['at'][:10] == day) >= SNS_AUTO_PER_DAY:
        return None
    try:
        gap = (t - datetime.fromisoformat(max(p['at'] for p in mine))).total_seconds() / 3600 if mine else 99
    except ValueError:
        gap = 99
    chance = (0.85 if (t.hour >= 22 or t.hour < 2) else 0.6) if not opened else 0.5
    if gap < 3.5 or random.random() > chance:
        print(f'SNS 자동 글: 이번엔 안 올림 (마지막 글 {gap:.1f}시간 전)')
        return None
    print('SNS 자동 글 올려요.')
    return make_sns(store, cfg, sns, auto=True)


def sns_apply(sns, patch):
    ids = {p['id'] for p in sns['posts']}
    for p in patch.get('posts') or []:
        if p['id'] not in ids:
            sns['posts'].append(p)
    byid = {p['id']: p for p in sns['posts']}
    for r in patch.get('replies') or []:
        p = byid.get(r['post'])
        if p is not None:
            reps = p.setdefault('replies', [])
            last_me = max([x.get('at', '') for x in reps if x.get('acct') == 'me'] or [p.get('at', '') if p.get('acct') == 'me' else ''])
            if any(x.get('acct') != 'me' and x.get('at', '') >= last_me for x in reps):
                continue                         # 폰에서 이미 답함 — 두 번 달지 않기
            if r['item']['id'] not in {x.get('id') for x in reps}:
                reps.append(r['item'])
    for pid in patch.get('likes') or []:
        if pid in byid:
            byid[pid]['ai_liked'] = True
    sns['posts'] = sorted(sns['posts'], key=lambda p: p['at'])[-500:]
    sns['updated_at'] = stamp()
    return sns


# ---------------------------------------------------------------- 결과 덧붙이기
def archive(chat):
    month = now().strftime('%Y-%m')
    by = {}
    for r in chat:
        if r['at'][:7] < month:
            by.setdefault(r['at'][:7], []).append(r)
    for mth, rows in by.items():
        f = f'{ARCHIVE}chat-{mth}.json'
        old = load(f, None) or {'month': mth, 'chat': []}
        have = {x.get('id'): x for x in old['chat']}
        changed = not os.path.exists(path(f))
        for r in rows:
            if have.get(r['id']) != r:
                have[r['id']] = r
                changed = True
        if changed:
            write(f, {'month': mth, 'chat': sorted(have.values(), key=lambda x: x.get('at', ''))})


def apply(store, patch):
    store.pop('view', None)
    ids = {r.get('id') for r in store['chat']}
    for r in patch.get('chat') or []:
        if r['id'] not in ids:
            store['chat'].append(r)
    for r in store['chat']:                      # AI 가 내 메시지에 단 이모지 반응
        e = (patch.get('react') or {}).get(r.get('id'))
        if e and r.get('from') == 'me':
            r['react'] = e
    if patch.get('answered_upto') and patch['answered_upto'] > (store.get('answered_upto') or ''):
        store['answered_upto'] = patch['answered_upto']
    lt = patch.get('letter')
    if lt and (lt['date'] not in store['letters'] or patch.get('force')):
        store['letters'][lt['date']] = lt
    rp = patch.get('reply')
    if rp and rp['date'] in store['letters']:
        reps = store['letters'][rp['date']].setdefault('replies', [])
        if rp['item']['id'] not in {x.get('id') for x in reps}:
            reps.append(rp['item'])
    if patch.get('memory'):
        old = store.get('memory') or {}
        if old.get('summary'):
            log = store.setdefault('memory_log', [])
            if not any(x.get('summary') == old['summary'] for x in log):
                log.append(old)
            store['memory_log'] = log[-40:]
        store['memory'] = patch['memory']
    ct = patch.get('callturn')
    if ct:
        for r in store['chat']:
            if r.get('id') == ct['id'] and r.get('call'):
                tl = r['call'].setdefault('turns', [])
                if not any(x.get('who') == 'eve' and x.get('at', '') > ct.get('after', '') for x in tl):
                    tl.extend(ct['add'])
    archive(store['chat'])                       # 지난달까지 대화는 월별 기록으로 (지워지기 전에)
    cut = (now() - timedelta(days=KEEP_DAYS)).strftime('%Y-%m-%d')
    store['chat'] = sorted((r for r in store['chat'] if r['at'][:10] >= cut), key=lambda r: r['at'])
    store['updated_at'] = stamp()
    return store


def main():
    global TZ
    ap = argparse.ArgumentParser()
    ap.add_argument('mode', choices=['chat', 'letter', 'reply', 'memory', 'nudge', 'album', 'qa', 'call', 'callturn', 'sns', 'sns_reply', 'sns_auto', 'wait', 'apply', 'push'])
    ap.add_argument('--target', default='')
    ap.add_argument('patch', nargs='?')
    ap.add_argument('--date', default='')
    ap.add_argument('--force', action='store_true')
    ap.add_argument('--out')
    a = ap.parse_args()
    cfg = load(CONFIG, None) or {}
    try:
        TZ = ZoneInfo(C(cfg, 'timezone'))
    except Exception:
        pass
    if a.mode == 'push':
        send_push(a.patch)
        return
    if a.mode == 'apply':
        try:
            with open(a.patch, encoding='utf-8') as f:
                patch = json.load(f)
        except (OSError, TypeError):
            print('덧붙일 결과가 없어요.')
            return
        if patch.get('album'):
            m = load(MEMS, None)
            if m:
                write(MEMS, apply_album(m, patch['album']))
        if patch.get('petdiary'):
            pj = load('data/pet.json', None)
            if pj:
                write('data/pet.json', apply_pet_diary(pj, patch['petdiary']))
        if patch.get('qa'):
            q = load(QAF, None)
            if q:
                write(QAF, apply_qa(q, patch['qa']))
        if patch.get('sns'):
            write(SNS, sns_apply(sns_load(), patch['sns']))
        if any(k not in ('album', 'qa', 'push', 'petdiary', 'sns') for k in patch):
            write(STORE, apply(load_store(), patch))
        print('저장했어요.')
        return
    if not cfg:
        if a.mode == 'nudge':                   # 예약 실행은 조용히
            print('설정이 아직 없어요.')
            return
        sys.exit(f'{CONFIG} 를 읽지 못했어요. 사이트 설정에서 먼저 저장해 주세요.')
    store = load_store()
    if a.mode == 'wait':                         # reply.yml: 마지막 내 메시지 뒤 '답장 기다리는 시간'이 될 때까지 서버에서 기다림
        wait_for_reply(store, cfg)
        return
    if a.mode == 'chat':
        patch = make_chat(store, cfg)
    elif a.mode == 'letter':
        patch = make_letter(store, cfg, a.date or letter_day(), a.force)
    elif a.mode == 'reply':
        patch = make_reply(store, cfg, a.date or letter_day())
    elif a.mode == 'nudge':
        patch = make_nudge(store, cfg)
        diary = make_pet_diary(cfg)              # 밤 9시 뒤 하루 한 번: 아기 일기
        if diary:
            patch = dict(patch or {}, petdiary=diary)
        sp = sns_auto(store, cfg)                # SNS: 밀린 댓글 답 · 가끔 알아서 글 올리기
        if sp:
            patch = dict(patch or {}, sns=sp)
            if sp.get('posts') and not patch.get('push') and C(cfg, 'push_replies'):
                p0 = sp['posts'][0]
                patch['push'] = {'title': C(cfg, 'ai_name'), 'body': ('비계' if p0['acct'] == 'priv' else '공계') + ' 새 글: ' + clip(p0['text'], 70), 'tag': 'sns'}
    elif a.mode == 'album':
        patch = make_album(store, cfg, a.target)
    elif a.mode == 'call':
        patch = make_call_back(store, cfg, a.target)
    elif a.mode == 'callturn':
        patch = make_call_turn(store, cfg, a.target)
    elif a.mode == 'sns':
        sp = make_sns(store, cfg, sns_load(), acct=a.target)
        patch = {'sns': sp} if sp else None
    elif a.mode == 'sns_auto':                  # SNS 앱을 열 때 살짝 깨우기
        sp = sns_auto(store, cfg, opened=True)
        patch = {'sns': sp} if sp else None
    elif a.mode == 'sns_reply':
        sp = make_sns_reply(store, cfg, sns_load())
        patch = {'sns': sp} if sp else None
    elif a.mode == 'qa':
        patch = make_qa(store, cfg, a.target or now().strftime('%Y-%m-%d'))
    else:
        mem = make_memory(store, cfg, force=True)
        patch = {'memory': mem} if mem else None
    if patch and C(cfg, 'push_replies') and not patch.get('push'):     # 답장·편지·답글 알림 (설정에서 켰을 때)
        rows = [r for r in patch.get('chat') or [] if not (r.get('call') and r['call'].get('by') == 'me')]   # 내가 건 전화는 화면에서 보고 있으니 알림 없음
        if rows:
            patch['push'] = {'title': C(cfg, 'ai_name'), 'body': clip(push_text(rows), 90), 'tag': 'chat'}
        elif patch.get('letter'):
            patch['push'] = {'title': C(cfg, 'ai_name'), 'body': '편지가 도착했어요 ✉️', 'tag': 'letter'}
        elif patch.get('reply'):
            patch['push'] = {'title': C(cfg, 'ai_name'), 'body': '편지에 답글이 달렸어요', 'tag': 'reply'}
    if patch and a.out:
        write_plain(a.out, patch)
        print('만들었어요.')


if __name__ == '__main__':
    main()
