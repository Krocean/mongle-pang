// 저장. 모든 기록은 이 기기에만 남는다.
import { dayKey, addDays } from './util.js';
const KEY = 'mongle3', PICS = 'mongle3-pics';
let mem = {};
const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return mem[k] ?? null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { mem[k] = v; return false; } }, del(k) { try { localStorage.removeItem(k); } catch (e) { delete mem[k]; } } };
export const local = ls;

export const newFriend = () => ({ xp: 0, lv: 1, skin: 0, skins: [], n: 1, got: dayKey(), read: [0, 0], pet: '', petN: 0 });
const fresh = () => ({
  v: 3, born: dayKey(), candy: 60, best: 0, runs: 0, lines: 0, pieces: 0, maxCombo: 0, perfects: 0, playSec: 0,
  friends: { mochi: newFriend() }, partner: 'mochi',
  room: { set: {}, own: [], here: ['mochi'] },
  ball: { pity: 0, spity: 0, opened: 0, set: 1, tix: 0 },
  stage: { stars: {}, story: {} }, daily: { stamps: {}, results: {} }, streak: { n: 0, last: '', blanket: 0 },
  mission: { day: '', list: [], prog: {}, done: [], got: [] }, gauge: 0, stick: {},
  mood: {}, letters: [], strips: [], fortune: '', gift: null,
  opt: { bgm: 1, sfx: 1, voice: 1, haptic: 1, calm: 0 }, seen: {}, run: {},
});
export let S = fresh();
export const isNew = () => !S.seen.intro;

function deep(a, b) { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) deep(a[k], b[k]); else a[k] = b[k]; } return a; }

// 손상되었거나 모르는 값이 섞여 있어도 화면이 멈추지 않게
const FEEL = ['love', 'sunny', 'calm', 'tired', 'blue', 'angry'];
function clean(s) {
  for (const d in s.mood) if (!s.mood[d] || !FEEL.includes(s.mood[d].m)) delete s.mood[d];
  if (!s.friends.mochi) s.friends.mochi = newFriend(); if (!s.friends[s.partner]) s.partner = 'mochi'; s.room.here = (Array.isArray(s.room.here) ? s.room.here : []).filter(id => s.friends[id]); if (!s.room.here.length) s.room.here = ['mochi'];
  for (const k of ['candy', 'best']) if (!Number.isFinite(s[k]) || s[k] < 0) s[k] = 0; for (const k of ['letters', 'strips']) if (!Array.isArray(s[k])) s[k] = []; return s;
}

// v2에서 쌓은 추억 옮기기
function migrate() {
  const s = fresh(), j = (k) => { try { return JSON.parse(ls.get(k)); } catch (e) { return null; } }; const best = +ls.get('mgp-best') || 0, m = j('mgp-meta'); if (!best && !m) return null;
  s.best = best; s.seen.v2 = 1; if (ls.get('mgp-mute') === '1') s.opt.bgm = s.opt.sfx = s.opt.voice = 0; if (ls.get('mgp-calm') === '1') s.opt.calm = 1;
  if (m) {
    s.candy = 60 + (+m.candy || 0); if (m.streak) s.streak = { n: +m.streak.count || 0, last: m.streak.lastDay || '', blanket: +m.streak.blankets || 0 };
    if (m.daily) { s.daily.stamps = m.daily.stamps || {}; s.daily.results = m.daily.results || {}; }
    if (m.mood && m.mood.day && m.mood.value) s.mood[m.mood.day] = { m: m.mood.value, t: '' };
  }
  return s;
}
export function load() {
  let raw = null; try { raw = JSON.parse(ls.get(KEY)); } catch (e) {}
  if (raw && raw.v === 3) S = deep(fresh(), raw); else S = migrate() || fresh();
  try { const p = JSON.parse(ls.get(PICS)); if (Array.isArray(p)) S.strips = p; } catch (e) {}
  return clean(S);
}
let timer = 0;
// 네컷 사진은 무거워서(최대 1MB쯤) 따로 둔다. 조각을 놓을 때마다 함께 쓰지 않도록.
const write = () => { const p = S.strips; S.strips = undefined; const j = JSON.stringify(S); S.strips = p; ls.set(KEY, j); };
export function save(now) { if (now) { clearTimeout(timer); timer = 0; write(); return; } if (!timer) timer = setTimeout(() => { timer = 0; write(); }, 250); }
export function savePics() { while (!ls.set(PICS, JSON.stringify(S.strips)) && S.strips.length > 1) S.strips.pop(); }   // 자리가 모자라면 가장 오래된 것부터
if (typeof window !== 'undefined') { addEventListener('pagehide', () => save(true)); document.addEventListener('visibilitychange', () => { if (document.hidden) save(true); }); }

// ---------- 백업 코드 / 선물 코드: 한글이 짧게 들어가도록 16비트로 묶고 작은 LZ로 줄인다 ----------
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export function pack(obj) {
  const str = JSON.stringify(obj), out = []; let bits = 0, nb = 0; const put = (v, n) => { for (let i = n - 1; i >= 0; i--) { bits = bits << 1 | (v >> i & 1); if (++nb === 6) { out.push(B64[bits]); bits = 0; nb = 0; } } };
  const seen = new Map(); let i = 0;
  while (i < str.length) {
    let bl = 0, bd = 0; const key = str.substr(i, 3), list = seen.get(key);
    if (list) for (let q = list.length - 1; q >= 0 && q > list.length - 40; q--) { const p = list[q]; if (i - p > 4095) break; let l = 3; while (l < 34 && i + l < str.length && str[p + l] === str[i + l]) l++; if (l > bl) { bl = l; bd = i - p; } }
    const n = bl >= 3 ? bl : 1; if (bl >= 3) { put(1, 1); put(bd, 12); put(bl - 3, 5); } else { const c = str.charCodeAt(i); if (c < 128) { put(0, 2); put(c, 7); } else { put(1, 2); put(c, 16); } }
    for (let k = 0; k < n; k++) { const kk = str.substr(i + k, 3); if (!seen.has(kk)) seen.set(kk, []); seen.get(kk).push(i + k); } i += n;
  }
  put(1, 2); put(0xFFFF, 16); while (nb) put(0, 1); return out.join('').replace(/^/, '3');
}
export function unpack(code) {
  code = code.trim(); if (code[0] !== '3') throw new Error('형식'); let pos = 6; const get = (n) => { let v = 0; for (let i = 0; i < n; i++) { const c = B64.indexOf(code[Math.floor(pos / 6)]); if (c < 0) throw new Error('끝'); v = v << 1 | (c >> 5 - pos % 6 & 1); pos++; } return v; };
  let s = ''; for (;;) { if (get(1)) { if (s.length > 4e5) throw new Error('길이'); const d = get(12), l = get(5) + 3; if (d === 0) break; for (let i = 0; i < l; i++) s += s[s.length - d]; } else if (get(1)) { const c = get(16); if (c === 0xFFFF) break; s += String.fromCharCode(c); } else s += String.fromCharCode(get(7)); }
  return JSON.parse(s);
}
export const backup = () => { const o = { ...S, run: {}, strips: [] }; return pack(o); };
export function restore(code) { const o = unpack(code), pics = S.strips; if (!o || o.v !== 3 || !o.friends) throw new Error('내용'); S = clean(deep(fresh(), o)); S.strips = pics; save(true); return S; }
export const reset = () => { S = fresh(); ls.del(PICS); save(true); };
export { addDays };
