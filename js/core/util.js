// 여기저기서 쓰는 작은 도구들
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeBack = (t, s = 1.9) => { t = clamp(t) - 1; return t * t * ((s + 1) * t + s) + 1; };
export const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];
export const sleep = (ms) => new Promise(r => setTimeout(r, ms));
export const pad2 = (n) => String(n).padStart(2, '0');
export const comma = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');   // toLocaleString은 처음 부를 때 몇십 ms나 걸린다

// 상태를 저장했다가 그대로 이어갈 수 있는 난수 (이어하기를 해도 같은 조각이 나온다)
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.state = () => a >>> 0; f.set = (s) => { a = s >>> 0; };
  return f;
}
export const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export function shuffle(a, r = Math.random) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function weighted(items, w, r = Math.random) { let t = 0; for (const x of items) t += w(x); let k = r() * t; for (const x of items) { k -= w(x); if (k < 0) return x; } return items[items.length - 1]; }

// 받침에 따라 조사 고르기: josa('모찌','이/가') → '모찌가'
export function josa(word, pair) {
  const [a, b] = pair.split('/'), c = word.charCodeAt(word.length - 1);
  if (c < 0xAC00 || c > 0xD7A3) return word + b;
  const f = (c - 0xAC00) % 28;
  if (a === '으로') return word + (f && f !== 8 ? a : b);
  return word + (f ? a : b);
}

// 날짜 (기기 시간 기준)
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
export const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n)); };
export const diffDays = (a, b) => { const p = (k) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((p(b) - p(a)) / 864e5); };
export const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
export const dateLabel = (key) => { const [y, m, d] = key.split('-').map(Number); return `${m}월 ${d}일 ${WEEK[new Date(y, m - 1, d).getDay()]}요일`; };
// 사람이 적은 글자를 HTML 안에 넣을 때 (이름에 <3 가 있어도 안전하게)
export const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
