// [fe-rail] test-verify — 표 형식 테스트(it.each · test.each · describe.each · .for)의 실행 제목을 기준 원문의 제목 템플릿에 맞춰 본다.
// 실행 제목은 값이 보간된 글자(%s → 값 · $name → 값 · 백틱 제목의 ${…} → 값)라 원문에 그대로 없다. «기준 원문에 제목 글자가 없으면
// 새 케이스» 하나로는 손대지 않은 표의 행까지 새 케이스가 된다. 그래서
//   ① 기준 원문에서 each 호출의 제목 문자열 리터럴(템플릿)을 찾아 정규식으로 바꾸고(자리표시 = 값 묶음 · 나머지 글자 그대로 · 앞뒤 고정)
//   ② 실행 제목이 맞으면 묶인 값마다 «기준의 표에 그 값의 리터럴이 있고, 이번에 표에 더해진 줄에는 없다» 를 확인한다.
//      표 = 그 each 호출의 인라인 표, 또는 표 자리의 이름이 같은 파일의 const · let · var 선언(하나뿐일 때)의 [ ] · { } 초기값.
//      표를 정하지 못하면(가져온 표 · 계산식) 파일 전체로 본다.
// ②가 없으면 기존 표에 더한 새 행까지 기존 케이스가 된다(놓침). 확인할 수 없는 값(객체 · 계산한 값 · 다른 파일의 표 · 위치 번호뿐)은
// 기존으로 치지 않는다 — 종전처럼 새 케이스로 남는다. 설계: docs/test-verify.md §2.1
//
// 자리표시(Vitest formatTitle · Jest each 와 같은 꼴): %s %d %i %f %j %o %O %p %c · %# %$(위치 번호) · %%(글자 %) · $name · $a.b · $0 ·
// 백틱 제목의 ${…}. 표시 형식: %s = 값 그대로 · $name = 따옴표 문자열('…' · Jest "…" · 길면 …으로 잘림).

const EACH_CALL = /\b(describe|suite|it|test|fit|xit|xtest|fdescribe|xdescribe)((?:\.[A-Za-z_$][\w$]*)*?)\.(each|for)\b/g;
const SUITE = new Set(['describe', 'suite', 'fdescribe', 'xdescribe']);
const PLACEHOLDER = /%[sdifjoOcp#$%]|\$[\w$]+(?:\.[\w$]+)*/g;
const NUM = '((?:-?(?:\\d+(?:\\.\\d+)?(?:e[-+]?\\d+)?|Infinity|NaN)n?)|%[dif])'; // %d %i %f 의 표시(Number · parseInt · parseFloat · BigInt)
const TOKEN = /^(?:[-+]?(?:\d[\d_]*(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?n?|NaN|-?Infinity|true|false|null|undefined)$/i;
const MAX_CAPS = 12;
const OPEN = { '(': ')', '[': ']', '{': '}' };
const REGEX_BEFORE = '(,=:[!&|?{};+-*%<>~^';
const BT = '\x60';

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// JS 문자열 리터럴의 이스케이프를 푼다(따옴표 안쪽 원문 → 실제 글자).
export function cook(raw) {
  return raw.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|\r\n|[\s\S])/g, (_, e) => {
    if (e[0] === 'u' && e.length > 1) return String.fromCodePoint(parseInt(e[1] === '{' ? e.slice(2, -1) : e.slice(1), 16));
    if (e[0] === 'x' && e.length === 3) return String.fromCharCode(parseInt(e.slice(1), 16));
    if (e === '\n' || e === '\r\n' || e === '\r' || e === '\u{2028}' || e === '\u{2029}') return '';
    return { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' }[e] ?? e;
  });
}

// ── 원문 훑기(문자열 · 주석 · 정규식 리터럴을 건너뛰는 정도의 얕은 읽기) ─────────────
function skipWs(s, i) {
  for (;;) {
    while (i < s.length && /\s/.test(s[i])) i++;
    if (s.startsWith('//', i)) {
      const n = s.indexOf('\n', i);
      i = n < 0 ? s.length : n + 1;
    } else if (s.startsWith('/*', i)) {
      const n = s.indexOf('*/', i + 2);
      i = n < 0 ? s.length : n + 2;
    } else return i;
  }
}

function skipQuoted(s, i) {
  const q = s[i];
  for (let j = i + 1; j < s.length; j++) {
    if (s[j] === '\\') j++;
    else if (s[j] === q) return j + 1;
    else if (s[j] === '\n') return -1;
  }
  return -1;
}

function skipRegex(s, i) {
  let cls = false;
  for (let j = i + 1; j < s.length; j++) {
    const ch = s[j];
    if (ch === '\\') j++;
    else if (ch === '\n') return -1;
    else if (cls) cls = ch !== ']';
    else if (ch === '[') cls = true;
    else if (ch === '/') {
      j++;
      while (j < s.length && /[a-z]/i.test(s[j])) j++;
      return j;
    }
  }
  return -1;
}

// 여는 괄호(( [ {)에서 짝이 맞는 닫는 괄호 다음 위치. 못 찾으면 -1.
function skipBalanced(s, i) {
  const stack = [];
  let prev = '';
  for (let j = i; j < s.length; j++) {
    const ch = s[j];
    let e = 0;
    if (ch === '"' || ch === "'") e = skipQuoted(s, j);
    else if (ch === BT) e = skipTemplate(s, j);
    else if (ch === '/' && s[j + 1] === '/') {
      const n = s.indexOf('\n', j);
      if (n < 0) return -1;
      j = n;
      continue;
    } else if (ch === '/' && s[j + 1] === '*') {
      const n = s.indexOf('*/', j + 2);
      if (n < 0) return -1;
      j = n + 1;
      continue;
    } else if (ch === '/' && (prev === '' || REGEX_BEFORE.includes(prev))) e = skipRegex(s, j);
    if (e) {
      if (e < 0) return -1;
      j = e - 1;
      prev = 'x';
      continue;
    }
    if (OPEN[ch]) stack.push(OPEN[ch]);
    else if (ch === ')' || ch === ']' || ch === '}') {
      if (stack.pop() !== ch) return -1;
      if (!stack.length) return j + 1;
    }
    if (!/\s/.test(ch)) prev = ch;
  }
  return -1;
}

function skipTemplate(s, i) {
  for (let j = i + 1; j < s.length; j++) {
    if (s[j] === '\\') j++;
    else if (s[j] === BT) return j + 1;
    else if (s[j] === '$' && s[j + 1] === '{') {
      const e = skipBalanced(s, j + 1);
      if (e < 0) return -1;
      j = e - 1;
    }
  }
  return -1;
}

// TS 타입 인수(it.each<[string, number]>(…))
function skipTypeArgs(s, i) {
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    const ch = s[j];
    if (ch === '"' || ch === "'" || ch === BT || OPEN[ch]) {
      const e = ch === BT ? skipTemplate(s, j) : OPEN[ch] ? skipBalanced(s, j) : skipQuoted(s, j);
      if (e < 0) return -1;
      j = e - 1;
    } else if (ch === '<') depth++;
    else if (ch === '>' && s[j - 1] !== '=') {
      depth--;
      if (!depth) return j + 1;
    } else if (ch === ';') return -1;
  }
  return -1;
}

// 제목 문자열 리터럴 → 조각 목록 [{ text } | { interp: true }]. 리터럴이 아니면(변수 · 연결식) null.
function readTitle(s, i) {
  const ch = s[i];
  if (ch === '"' || ch === "'") {
    const e = skipQuoted(s, i);
    return e < 0 ? null : [{ text: cook(s.slice(i + 1, e - 1)) }];
  }
  if (ch !== BT) return null;
  const segs = [];
  let raw = '';
  for (let j = i + 1; j < s.length; j++) {
    if (s[j] === '\\') {
      raw += s.slice(j, j + 2);
      j++;
    } else if (s[j] === BT) {
      segs.push({ text: cook(raw) });
      return segs;
    } else if (s[j] === '$' && s[j + 1] === '{') {
      const e = skipBalanced(s, j + 1);
      if (e < 0) return null;
      segs.push({ text: cook(raw) }, { interp: true });
      raw = '';
      j = e - 1;
    } else raw += s[j];
  }
  return null;
}

// 표 자리의 이름 → 같은 파일의 선언 초기값([ ] · { }). 선언이 없거나 둘 이상이면 null(어느 것인지 모름).
function declInit(src, name) {
  const decls = [...src.matchAll(new RegExp('\\b(?:const|let|var)\\s+' + escRe(name) + '\\b', 'g'))];
  if (decls.length !== 1) return null;
  let i = decls[0].index + decls[0][0].length;
  for (const end = Math.min(src.length, i + 4000); i < end; i++) {
    const ch = src[i];
    if (OPEN[ch]) {
      const e = skipBalanced(src, i);
      if (e < 0) return null;
      i = e - 1;
    } else if (ch === ';') return null;
    else if (ch === '=' && src[i + 1] !== '>' && src[i + 1] !== '=') break;
  }
  i = skipWs(src, i + 1);
  if (src[i] !== '[' && src[i] !== '{') return null;
  const e = skipBalanced(src, i);
  return e < 0 ? null : src.slice(i, e);
}

// each 호출의 표 원문: 인라인 표([ ] · { } · 태그드 템플릿)는 그대로, 이름이면 선언 초기값. 정하지 못하면 null.
function tableText(src, arg) {
  const a = arg.trim().replace(/,$/, '').trim();
  if (/^[A-Za-z_$][\w$]*$/.test(a)) return declInit(src, a);
  return /^[[{]/.test(a) || a.startsWith(BT) ? a : null;
}

// 원문의 each 호출마다 { kind: 'suite' | 'test', segs, table }
export function scanEachTitles(src) {
  const out = [];
  for (const m of src.matchAll(EACH_CALL)) {
    let p = skipWs(src, m.index + m[0].length);
    if (src[p] === '<') {
      p = skipTypeArgs(src, p);
      if (p < 0) continue;
      p = skipWs(src, p);
    }
    const start = p;
    if (src[p] === '(') p = skipBalanced(src, p);
    else if (src[p] === BT) p = skipTemplate(src, p);
    else continue;
    if (p < 0) continue;
    const table = src[start] === '(' ? tableText(src, src.slice(start + 1, p - 1)) : src.slice(start, p);
    p = skipWs(src, p);
    if (src[p] !== '(') continue;
    const segs = readTitle(src, skipWs(src, p + 1));
    if (segs) out.push({ kind: SUITE.has(m[1]) ? 'suite' : 'test', segs, table });
  }
  return out;
}

// 조각 → { re(앞뒤 고정), body(고정 없음), caps: [{ type: 'value' | 'index', token }] }. 자리표시가 없으면 null(원문 글자 비교로 충분).
export function compileTitle(segs) {
  let body = '';
  const caps = [];
  for (const seg of segs) {
    if (seg.interp) {
      body += '([\\s\\S]*?)';
      caps.push({ type: 'value', token: null });
      continue;
    }
    let last = 0;
    for (const m of seg.text.matchAll(PLACEHOLDER)) {
      body += escRe(seg.text.slice(last, m.index));
      const t = m[0];
      if (t === '%%') body += '%%?';
      else if (t === '%d' || t === '%i' || t === '%f') {
        body += NUM;
        caps.push({ type: 'value', token: t });
      }
      else if (t === '%c') body += '(?:%c)?';
      else if (t === '%#' || t === '%$') {
        body += '(\\d+|%[#$])';
        caps.push({ type: 'index', token: t });
      } else {
        body += '([\\s\\S]*?)';
        caps.push({ type: 'value', token: t });
      }
      last = m.index + t.length;
    }
    body += escRe(seg.text.slice(last));
  }
  if (!caps.length || caps.length > MAX_CAPS) return null;
  return { re: new RegExp('^' + body + '$'), body, caps };
}

// ── 값 확인 ──────────────────────────────────────────────────────────────────
// 줄 단위 차이(같은 줄 여러 벌 고려): 현재 원문에만 있는 줄. 줄 끝 쉼표는 무시한다(표 끝에 행을 더하면 앞 행에 쉼표가 붙는다).
export function addedLines(baseText, currentText) {
  const norm = (l) => l.trim().replace(/,$/, '');
  const left = new Map();
  for (const l of baseText.split('\n')) {
    const k = norm(l);
    if (k) left.set(k, (left.get(k) || 0) + 1);
  }
  const out = [];
  for (const l of currentText.split('\n')) {
    const k = norm(l);
    if (!k) continue;
    const n = left.get(k) || 0;
    if (n) left.set(k, n - 1);
    else out.push(k);
  }
  return out;
}

const quoteFor = (s, q) => {
  let t = s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\r/g, '\\r').split(q).join('\\' + q);
  if (q === BT) t = t.replace(/\$\{/g, '\\${');
  return t;
};

// 값 하나를 찾는 방법들: 표시 글자 그대로, 그리고 따옴표로 감싼 표시('…' · "…")면 안쪽 글자(…으로 잘렸으면 앞부분).
function candidates(v) {
  const out = [{ s: v, prefix: false }];
  const q = /^(['"])([\s\S]*)\1$/.exec(v);
  if (q) {
    let inner = cook(q[2]);
    const prefix = inner.endsWith('…');
    if (prefix) inner = inner.slice(0, -1);
    if (inner || !prefix) out.push({ s: inner, prefix });
  }
  return out;
}

const tokenCache = new Map();
function finder({ s, prefix }) {
  if (!prefix && TOKEN.test(s)) {
    let re = tokenCache.get(s);
    if (!re) {
      re = new RegExp('(?<![\\w$.-])' + escRe(s) + '(?![\\w$]|\\.\\d)');
      tokenCache.set(s, re);
    }
    return { literal: false, has: (text) => re.test(text) };
  }
  const forms = ["'", '"', BT].map((q) => q + quoteFor(s, q) + (prefix ? '' : q));
  return { literal: true, has: (text) => forms.some((f) => text.includes(f)) };
}

function valueKnown(v, ctx) {
  for (const c of candidates(v)) {
    const f = finder(c);
    if (f.has(ctx.base) && !ctx.added.some((l) => f.has(l))) return true;
  }
  return false;
}

// 기준에 없던 문자열 리터럴이 지금 원문에 있다 — 숫자 · 키워드 값은 행을 가르지 못해 보지 않는다.
function valueIntroduced(v, ctx) {
  for (const c of candidates(v)) {
    if (!c.s) continue;
    const f = finder(c);
    if (f.literal && f.has(ctx.cur) && !f.has(ctx.base)) return true;
  }
  return false;
}

const valuesOf = (t, m) => t.caps.map((c, i) => ({ ...c, v: m[i + 1] })).filter((x) => x.type === 'value' && x.v !== x.token);

const eachCalls = (src) => scanEachTitles(src).map((c) => ({ ...c, t: compileTitle(c.segs) })).filter((c) => c.t);
function byTemplate(calls) {
  const m = new Map();
  for (const c of calls) {
    const k = c.kind + '\0' + c.t.body;
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(c);
  }
  return m;
}

// 기준 원문 · 현재 원문 → 판정기. 기준에 each 제목 템플릿이 없으면 null.
// 템플릿마다 값을 볼 범위(ctx)를 정한다: 기준 · 현재 양쪽에서 같은 템플릿의 같은 순번 호출이 있고 둘 다 표를 정했으면 그 표끼리,
// 아니면 파일 전체.
export function eachTitles(baseText, currentText) {
  const base = byTemplate(eachCalls(baseText));
  if (!base.size) return null;
  const cur = byTemplate(eachCalls(currentText));
  const whole = { base: baseText, cur: currentText, added: addedLines(baseText, currentText) };
  const templates = [];
  for (const [k, list] of base) {
    const peers = cur.get(k) || [];
    list.forEach((c, i) => {
      const peer = peers.length === list.length ? peers[i] : null;
      const ctx = c.table != null && peer && peer.table != null ? { base: c.table, cur: peer.table, added: addedLines(c.table, peer.table) } : whole;
      templates.push({ kind: c.kind, ...c.t, ctx });
    });
  }
  const suites = templates.filter((t) => t.kind === 'suite').map((t) => ({ ...t, seg: new RegExp('(?:^| > )(?:' + t.body + ')(?= > |$)', 'g') }));
  return {
    // 케이스 제목이 기준의 each 템플릿으로 설명되고, 묶인 값이 모두 기준에 있던 값(이번에 더한 줄에는 없음)이면 기존 행
    known(name) {
      for (const t of templates) {
        const m = t.re.exec(name);
        if (!m) continue;
        const vals = valuesOf(t, m);
        // 백틱 제목의 ${…} 는 행마다 같은 값(표 밖의 상수 등)이라 파일 전체에서, 자리표시 값은 그 표에서 찾는다
        if (vals.length && vals.every((x) => valueKnown(x.v, x.token === null ? whole : t.ctx))) return true;
      }
      return false;
    },
    // 상위 제목(describe) 중 기준의 describe.each 템플릿에 맞고 기준에 없던 문자열 리터럴 값을 담은 것이 있으면 새 행
    newSuiteRow(fullName, name) {
      if (!suites.length || !fullName.endsWith(name)) return false;
      const prefix = fullName.slice(0, fullName.length - name.length).replace(/ > $/, '');
      if (!prefix) return false;
      for (const t of suites) {
        for (const m of prefix.matchAll(t.seg)) {
          if (baseText.includes(m[0].replace(/^ > /, ''))) continue;
          if (valuesOf(t, m).some((x) => valueIntroduced(x.v, x.token === null ? whole : t.ctx))) return true;
        }
      }
      return false;
    },
  };
}
