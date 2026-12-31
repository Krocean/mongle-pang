// 별사탕, 친밀도, 미션, 출석, 왁뿌볼, 편지: 화면 없이도 돌아가는 살림 규칙
import { S, save, newFriend } from '../core/store.js';
import { FRIENDS, ORDER } from '../data/friends.js';
import { CHAPTERS, STAGES } from '../data/stages.js';
import { seasonDay, seasonLetter, BIRTHDAY } from '../data/season.js';
import { FORTUNE, LUCKY, LUCKY_HEX, DESSERT } from '../data/fortune.js';
import { dayKey, addDays, diffDays, rng, hashStr, comma, clamp, pick } from '../core/util.js';

export const BALL = 100, SNACK = 10, LV = [0, 30, 90, 200, 380], GAUGE = 45, GAUGE_GIFT = 25;
export const BOND = ['처음 만난 사이', '인사하는 사이', '볼 만지는 사이', '비밀 아는 사이', '하나뿐인 사이'];
export const today = () => dayKey();
// 화면이 구독하는 소식: 레벨업, 편지, 미션 완료…
const subs = new Set(); export const onNews = (f) => (subs.add(f), () => subs.delete(f)); const news = (t, o = {}) => { for (const f of subs) f({ t, ...o }); };

// ---------- 별사탕 ----------
export function earn(n) { n = Math.round(n); if (n > 0) { S.candy += n; save(); news('candy', { n }); } return n; }
export function spend(n) { if (S.candy < n) return false; S.candy -= n; save(); news('candy', { n: -n }); return true; }

// ---------- 친밀도 ----------
export const owned = (id) => !!S.friends[id];
export const lvOf = (xp) => { let l = 1; for (let i = 1; i < 5; i++) if (xp >= LV[i]) l = i + 1; return l; };
export function bond(id) { const f = S.friends[id], lv = f.lv, a = LV[lv - 1], b = LV[lv] ?? a; return { lv, k: lv >= 5 ? 1 : (f.xp - a) / (b - a), left: lv >= 5 ? 0 : b - f.xp }; }
export function addXp(id, n) {
  const f = S.friends[id]; if (!f) return []; if (isBirthday(id)) n *= 2; f.xp += n; const to = lvOf(f.xp), up = [];
  while (f.lv < to) { f.lv++; up.push(f.lv); if (f.lv === 3) unlockSkin(id, 1); if (f.lv === 5) { unlockSkin(id, 2); addSticker(id, 3); } news('lv', { id, lv: f.lv }); }
  save(); return up;
}
const unlockSkin = (id, s) => { const f = S.friends[id]; if (!f.skins.includes(s)) f.skins.push(s); };
export function meet(id) { if (S.friends[id]) return false; S.friends[id] = newFriend(); addSticker(id, 0); if (S.room.here.length < 5) S.room.here.push(id); save(); news('meet', { id }); return true; }
export function pet(id) { const f = S.friends[id], t = today(); if (!f) return 0; if (f.pet !== t) { f.pet = t; f.petN = 0; f.snack = 0; } track('pet', 1); if (f.petN >= 5) return 0; f.petN++; addXp(id, 2); return 2; }
export function snack(id) { const f = S.friends[id], t = today(); if (f.pet !== t) { f.pet = t; f.petN = 0; f.snack = 0; } if ((f.snack || 0) >= 3) return { full: true }; if (!spend(SNACK)) return { poor: true }; f.snack = (f.snack || 0) + 1; track('snack', 1); addXp(id, 10); return { ok: true, left: 3 - f.snack }; }
export const isBirthday = (id, key = today()) => { const m = /(\d+)월 (\d+)일/.exec(FRIENDS[id].bday); return !!m && key.slice(5) === String(m[1]).padStart(2, '0') + '-' + String(m[2]).padStart(2, '0'); };

// ---------- 띠부씰 ----------
export const STICK = ['기본씰', '신난씰', '졸린씰', '반짝씰'];
export function addSticker(id, v) { const k = `${id}:${v}`, n = !S.stick[k]; S.stick[k] = (S.stick[k] || 0) + 1; save(); return n; }
export const stickers = () => Object.keys(S.stick).filter(k => FRIENDS[k.split(':')[0]]).sort((a, b) => ORDER.indexOf(a.split(':')[0]) - ORDER.indexOf(b.split(':')[0]) || a.slice(-1) - b.slice(-1));

// ---------- 왁뿌볼: 새 친구는 늦어도 세 번째, 시크릿은 늦어도 서른 번째 ----------
export const SERIES = { 1: { name: '디저트 가게', sub: '달콤한 열다섯', colors: ['#FFC2D2', '#FFF1E2', '#FF9DB8'] }, 2: { name: '겨울 골목', sub: '따끈한 여덟', colors: ['#C9D8FF', '#FFFFFF', '#A9B8F5'] } };
export const pool = (set) => ORDER.filter(id => FRIENDS[id].set === set);
export const secrets = () => ORDER.filter(id => FRIENDS[id].set === 's');
export const ODDS = '새 친구는 늦어도 세 번 안에, 시크릿은 서른 번 안에 꼭 나와요. 시크릿이 나올 확률은 한 번에 3%예요.';
export function draw(set = S.ball.set, r = Math.random) {
  const free = S.ball.tix > 0; if (free) S.ball.tix--; else if (!spend(BALL)) return null;
  const b = S.ball, list = pool(set), fresh = list.filter(id => !owned(id)), sec = secrets().filter(id => !owned(id)); b.opened++; b.pity++; b.spity++;
  let id, secret = false; if (sec.length && (r() < .03 || b.spity >= 30)) { id = pick(sec, r); secret = true; b.spity = 0; } else if (fresh.length && (b.pity >= 3 || b.opened <= 2)) id = pick(fresh, r); else id = pick(list, r);
  const isNew = !owned(id); if (isNew) b.pity = 0; const out = { id, isNew, secret, xp: 0, candy: 0, free };
  if (isNew) meet(id); else { S.friends[id].n++; if (S.friends[id].lv >= 5) out.candy = earn(40); else { out.xp = 40; out.up = addXp(id, 40); } }
  const v = isNew ? 0 : r() < .12 ? 3 : r() < .5 ? 1 : 2; out.stick = v; out.stickNew = isNew ? true : addSticker(id, v); track('ball', 1); b.open = { id, n: +isNew, s: +secret }; save(true); return out;   // open: 아직 얼굴을 못 본 볼. 부수다 닫혀도 다음에 꼭 알려준다
}
export const canDraw = () => S.ball.tix > 0 || S.candy >= BALL;

// ---------- 미션 ----------
const MI = {
  line: { icon: 'line', n: [30, 50, 80], t: (n) => `줄 ${n}개 지우기` }, combo: { icon: 'combo', n: [5, 8, 10], max: 1, t: (n) => `${n}콤보 만들기` }, score: { icon: 'crown', n: [3000, 6000, 9000], max: 1, t: (n) => `한 판에 ${comma(n)}점` },
  multi: { icon: 'shine', n: [3, 6, 9], t: (n) => `두 줄 이상 한 번에 ${n}번` }, skill: { icon: 'heart', n: [2, 3, 5], t: (n) => `짝꿍 스킬 ${n}번 쓰기` }, piece: { icon: 'plus', n: [80, 120, 160], t: (n) => `조각 ${n}개 놓기` },
  daily: { icon: 'calendar', n: [1], t: () => '오늘의 몽글 하기' }, stage: { icon: 'map', n: [1, 2], t: (n) => `여행 ${n}곳 다녀오기` },
  pet: { icon: 'paw', n: [5, 8], t: (n) => `친구 ${n}번 만져주기` }, snack: { icon: 'cookie', n: [1, 2], t: (n) => `간식 ${n}번 나눠 주기` }, photo: { icon: 'camera', n: [1], t: () => '몽글네컷 찍기' }, mood: { icon: 'diary', n: [1], t: () => '오늘 기분 남기기' }, ball: { icon: 'ball', n: [1], t: () => '왁뿌볼 하나 깨기' },
};
export const MISSION = 20, ALLCLEAR = 40;
// 다 해놓고 '받기'를 안 누른 채 날이 바뀌면: 사라지지 않게 대신 받아둔다
const owed = (m) => { const ok = m.list.map(q => (m.prog[q.k] || 0) >= q.n); return ok.filter((d, i) => d && !m.got.includes(i)).length * MISSION + (ok.length && ok.every(Boolean) && !m.got.includes('all') ? ALLCLEAR : 0); };
export function missions() {
  const m = S.mission, t = today(); if (m.day !== t) {
    const left = owed(m); if (left) m.late = (m.late || 0) + earn(left);
    const r = rng(hashStr('mission' + t)), g = (list) => { const k = pick(list, r), d = MI[k]; return { k, n: d.n[Math.min(d.n.length - 1, Math.floor(r() * d.n.length))] }; }; const early = S.runs < 3;
    m.day = t; m.prog = {}; m.done = []; m.got = []; m.list = early ? [{ k: 'line', n: 30 }, { k: 'pet', n: 5 }, { k: 'ball', n: 1 }] : [g(['line', 'combo', 'score', 'multi', 'skill', 'piece']), g(['daily', 'stage', 'daily', 'stage', 'multi']), g(['pet', 'snack', 'photo', 'mood', 'ball'])]; save();
  }
  return m.list.map((q, i) => ({ ...q, i, icon: MI[q.k].icon, text: MI[q.k].t(q.n), at: Math.min(q.n, m.prog[q.k] || 0), done: (m.prog[q.k] || 0) >= q.n, got: m.got.includes(i) }));
}
export function track(k, n = 1) { missions(); const m = S.mission, d = MI[k]; if (!d) return; const was = missions().filter(q => q.done).length; m.prog[k] = d.max ? Math.max(m.prog[k] || 0, n) : (m.prog[k] || 0) + n; const list = missions(), now = list.filter(q => q.done).length; save(); if (now > was) news('mission', { q: list.find(q => q.k === k && q.done) }); }
export const claimable = () => { const l = missions(); return l.filter(q => q.done && !q.got).length + (l.every(q => q.got) && !S.mission.got.includes('all') ? 1 : 0); };
export function claim(i) { const l = missions(), m = S.mission; if (i === 'all') { if (!l.every(q => q.got) || m.got.includes('all')) return 0; m.got.push('all'); return earn(ALLCLEAR); } const q = l[i]; if (!q || !q.done || q.got) return 0; m.got.push(i); return earn(MISSION); }

// ---------- 출석: 하루 쉬어도 모찌 이불이 지켜준다 ----------
export const WEEKGIFT = [20, 20, 30, 20, 30, 30, 'tix'];
export function attend() {
  const s = S.streak, t = today(); if (s.last === t) return null; const gap = s.last ? diffDays(s.last, t) : 0; if (gap < 0) { s.last = t; save(); return null; }
  let used = 0, broke = 0; if (s.last && gap > 1) { const need = gap - 1; if (s.blanket >= need) { s.blanket -= need; used = need; } else { broke = s.n; s.n = 0; } }
  s.n++; s.last = t; s.total = (s.total || 0) + 1; let blanket = 0; if (s.n % 5 === 0 && s.blanket < 3) { s.blanket++; blanket = 1; }
  const g = WEEKGIFT[(s.n - 1) % 7], out = { n: s.n, used, broke, blanket, gift: g, gap, candy: 0 }; if (g === 'tix') S.ball.tix = (S.ball.tix || 0) + 1; else out.candy = earn(g); if (broke) out.sorry = earn(20); save(); return out;
}

// ---------- 운세 ----------
export function fortune() { const t = today(), r = rng(hashStr('fortune' + t + S.born)), i = Math.floor(r() * FORTUNE.length), c = Math.floor(r() * LUCKY.length), mine = ORDER.filter(owned); return { text: FORTUNE[i][0], tip: FORTUNE[i][1], color: LUCKY[c], hex: LUCKY_HEX[c], dessert: pick(DESSERT, r), friend: pick(mine, r), opened: S.fortune === t }; }
export function openFortune() { const t = today(); if (S.fortune === t) return 0; S.fortune = t; return earn(15); }

// ---------- 한 판이 끝나면 ----------
export function addLines(n) { S.lines += n; S.gauge += n; let g = 0; while (S.gauge >= GAUGE) { S.gauge -= GAUGE; g++; } save(); return g; }
export function finishRun(run, mode, won) {
  const out = { score: run.score, lines: run.lines, combo: run.maxCombo, best: false, candy: 0, parts: [] }, add = (n, why) => { n = Math.round(n); if (n > 0) { out.candy += n; out.parts.push([why, n]); } };
  S.runs++; S.maxCombo = Math.max(S.maxCombo, run.maxCombo); S.perfects += run.perfects; const gifts = addLines(run.lines); track('line', run.lines); track('combo', run.maxCombo); track('multi', run.multi); track('piece', run.pieces);
  if (mode === 'classic') { track('score', run.score); add(clamp(Math.sqrt(run.score) / 4.5, 5, 60), '점수'); if (run.score > S.best) { out.best = S.best > 0; S.best = run.score; if (out.best) add(20, '최고 기록'); } }
  add(run.candy, '별사탕 젤리'); if (gifts) add(gifts * GAUGE_GIFT, `선물 상자 ${gifts}개`);
  if (mode === 'daily') Object.assign(out, dailyEnd(run, add)); if (mode === 'stage') Object.assign(out, stageEnd(run, won, add));
  const x = clamp(Math.round(run.lines / 8) + 3, 3, 30); out.xp = x; out.up = addXp(S.partner, x); earn(out.candy); save(true); return out;
}

// ---------- 오늘의 몽글 ----------
export const dailyOf = (day) => { const r = S.daily.results[day]; if (r == null) { const st = S.daily.stamps[day.slice(0, 7)]; return Array.isArray(st) && st.includes(+day.slice(8)) ? { s: 0, k: 1 } : null; } return typeof r === 'number' ? { s: r, k: 1 } : r; };
// 봇 45일치 실험: 보통 한 판이 450점 안팎, 잘 풀린 날 600점 이상 (tools/sim.mjs daily)
export const DAILY = [450, 600], dailyStars = (score) => score >= DAILY[1] ? 3 : score >= DAILY[0] ? 2 : 1;
function dailyEnd(run, add) { const old = dailyOf(run.day), k = dailyStars(run.score), first = !old; const now = diffDays(run.day, today()) <= 1; if (first) { S.daily.results[run.day] = { s: run.score, k }; if (now) add(30 + k * 10, '오늘의 몽글'); track('daily', 1); } else if (run.score > old.s) { if (k > old.k) add((k - old.k) * 10, '도장 업그레이드'); S.daily.results[run.day] = { s: run.score, k: Math.max(k, old.k) }; } return { stars: k, first, prev: old && old.s, improved: !!old && run.score > old.s }; }

// ---------- 여행 ----------
export const starsOf = (id) => S.stage.stars[id] || 0;
export const unlocked = (id) => { const i = STAGES.findIndex(s => s.id === id); return i <= 0 || starsOf(STAGES[i - 1].id) > 0; };
export const current = () => STAGES.find(s => !starsOf(s.id)) || STAGES[STAGES.length - 1];
export const chapterDone = (c) => STAGES.filter(s => s.ch === c).every(s => starsOf(s.id));
export const totalStars = (c) => STAGES.filter(s => !c || s.ch === c).reduce((a, s) => a + starsOf(s.id), 0);
function stageEnd(run, won, add) {
  const st = run.stage; if (!won) return { stars: 0 }; const k = run.pieces <= st.par[0] ? 3 : run.pieces <= st.par[1] ? 2 : 1, old = starsOf(st.id), out = { stars: k, first: !old, won: true }; if (k > old) S.stage.stars[st.id] = k; track('stage', 1);
  add(old ? Math.max(0, k - old) * 8 + 2 : 10 + k * 5, old ? '다시 한 번' : '도착 기념'); if (!old && st.no === 5) { S.ball.tix = (S.ball.tix || 0) + 1; out.tix = 1; } if (!old && st.no === 10) out.chapter = st.ch; return out;
}
// 마지막 정거장까지 갔는데 아직 못 본 마지막 이야기 (선물도 그때 받는다)
export const endingLeft = (ch) => starsOf(ch + '-10') > 0 && !S.stage.story['e' + ch];
export function chapterReward(ch) { const c = CHAPTERS[ch - 1], out = { prize: c.prize, friend: c.friend, isNew: false }; if (S.stage.story['e' + ch]) return out; if (!S.room.own.includes(c.prize)) S.room.own.push(c.prize); out.isNew = meet(c.friend); if (!out.isNew) addXp(c.friend, 60); S.ball.tix = (S.ball.tix || 0) + 1; S.stage.story['e' + ch] = 1; save(true); return out; }

// ---------- 편지함 ----------
export function mailbox() {
  const L = [], t = today(); const g = S.gift; if (g) (g.l || []).forEach((x) => { const at = openDay(x, g), key = giftKey(x); L.push({ key, from: x.f || g.f || '누군가', gift: true, title: x.t || '너에게', body: x.b, at, o: x.o || '', wait: waitText(x, at), locked: !!at && at > t, read: !!S.seen[key], day: S.seen[key] || (at && at <= t ? at : '') || g.got }); });
  for (const s of S.letters) { const d = s.id === 'bday' ? BIRTHDAY : seasonLetter(s.id); if (d) L.push({ key: `${s.id}@${s.day}`, id: d.from, from: FRIENDS[d.from].name, title: d.title, body: d.body, read: !!s.read, day: s.day, season: s }); }
  for (const id of ORDER) { const f = S.friends[id]; if (!f) continue; [2, 4].forEach((lv, k) => { if (f.lv >= lv) L.push({ key: id + k, id, k, from: FRIENDS[id].name, title: FRIENDS[id].T[k][0], body: FRIENDS[id].T[k][1], read: !!f.read[k], day: '' }); }); }
  return L.sort((a, b) => (+!!a.locked - +!!b.locked) || (+!!a.read - +!!b.read) || (b.gift === true) - (a.gift === true) || String(b.day).localeCompare(String(a.day)));
}
export const unread = () => mailbox().filter(l => !l.read && !l.locked).length;
export function readLetter(l) { if (l.gift) S.seen[l.key] = today(); else if (l.season) l.season.read = 1; else S.friends[l.id].read[l.k] = 1; save(); }
export function seasonal() { const t = today(), out = [], put = (id, d) => { if (S.letters.some(l => l.id === id && l.day === t)) return; S.letters.push({ id, day: t, read: 0 }); if (S.letters.length > 60) S.letters.shift(); earn(d.candy); out.push({ id, d }); }; if (S.gift && S.gift.b && t.slice(5) === S.gift.b) put('bday', BIRTHDAY); const d = seasonDay(t); if (d) put(d.id, d); save(); return out; }

// ---------- 선물 (남자친구·친구가 만들어 보낸 링크) ----------
// g: { n:받는 사람, f:보내는 사람, d:'YYYY-MM-DD' 처음 만난 날, b:'MM-DD' 생일, l:[{t,b,o}] } · o: '' 바로 / 'YYYY-MM-DD' / 'D100' / 'b' 생일
const giftKey = (x) => 'g' + hashStr((x.t || '') + '|' + (x.b || '')).toString(36);
export const LOW = ['tired', 'blue', 'angry'], NEVER = '9999-12-31';
// 'm' 마음이 힘든 날: 다이어리에 힘든 기분을 남기면 열린다
export function openDay(x, g) { const o = x.o || '', got = x.g || g.got || ''; if (!o) return ''; if (o === 'm') return Object.keys(S.mood).filter(k => k >= got && LOW.includes(S.mood[k].m)).sort()[0] || NEVER; if (/^\d{4}-/.test(o)) return o; if (o[0] === 'D' && g.d) return addDays(g.d, +o.slice(1) - 1); if (o === 'b' && g.b) { const y = +today().slice(0, 4), k = `${y}-${g.b}`; return k >= got ? k : `${y + 1}-${g.b}`; } return ''; }
const waitText = (x, at) => { const o = x.o || ''; if (o === 'm') return '마음이 힘든 날에 열려요'; if (!at) return ''; const n = diffDays(today(), at), d = n > 0 ? `${comma(n)}일 뒤` : '오늘'; return o === 'b' ? `생일에 열려요 · ${d}` : o[0] === 'D' ? `만난 지 ${comma(+o.slice(1))}일에 열려요 · ${d}` : `${+at.slice(5, 7)}월 ${+at.slice(8)}일에 열려요 · ${d}`; };
// 방금 남긴 기분 때문에 열린 편지 / 오늘 열리는 편지
export const moodLetters = (day) => mailbox().filter(l => l.gift && l.o === 'm' && !l.read && !l.locked && LOW.includes(S.mood[day]?.m));
export const opensToday = () => mailbox().filter(l => l.gift && l.o && l.o !== 'm' && !l.read && !l.locked && l.at === today());
export function anniv() { const g = S.gift; if (!g || !g.d) return ''; const n = dday(), t = today(), y = +t.slice(0, 4) - +g.d.slice(0, 4); if (y > 0 && t.slice(5) === g.d.slice(5)) return `${y}주년`; return n > 0 && n % 100 === 0 ? `${comma(n)}일` : ''; }
export const dday = () => S.gift && S.gift.d ? diffDays(S.gift.d, today()) + 1 : 0;
const cut = (v, n) => String(v || '').slice(0, n);
const inside = (g) => g.l.slice(0, 12).map(x => ({ t: cut(x.t, 30), b: cut(x.b, 1200), o: cut(x.o, 12) })).filter(x => x.b.trim());
// 카톡에 남은 링크를 다시 눌러 들어온 경우: 다 아는 편지면 조용히 집으로
export const giftKnown = (g) => { if (!g || !Array.isArray(g.l) || !S.gift || !owned('heart')) return false; const have = new Set((S.gift.l || []).map(giftKey)); return inside(g).every(x => have.has(giftKey(x))); };
export function acceptGift(g) {
  if (!g || typeof g !== 'object' || !Array.isArray(g.l)) return false; const old = S.gift, f = cut(g.f, 12), d = /^\d{4}-\d\d-\d\d$/.test(g.d || '') ? g.d : '', b = /^\d\d-\d\d$/.test(g.b || '') ? g.b : '', same = !old || old.f === f, have = new Set((old?.l || []).map(giftKey)), add = inside(g).filter(x => !have.has(giftKey(x)));
  // 다른 사람이 보낸 편지도 함께 간직한다. '만난 지 며칠' 조건은 그 사람 기준 날짜로 바꿔 둔다
  if (!same) add.forEach(x => { x.f = f; if (x.o[0] === 'D' && d) x.o = addDays(d, +x.o.slice(1) - 1); });
  if (old) add.forEach(x => { x.g = today(); });
  S.gift = same ? { n: cut(g.n, 12) || old?.n || '', f, d: d || old?.d || '', b: b || old?.b || '', l: [...add, ...(old?.l || [])].slice(0, 60), got: old ? old.got : today() } : { ...old, b: old.b || b, l: [...add, ...old.l].slice(0, 60) };
  if (S.gift.n && !S.name) S.name = S.gift.n; const isNew = meet('heart'); if (isNew) earn(200); save(true); return { isNew, from: f, add: add.map(giftKey) };
}
export const you = () => S.name || (S.gift && S.gift.n) || '';
export const fill = (t) => you() ? t.replace(/\{you\}/g, you()) : t.replace(/, \{you\}|\{you\}, /g, '').replace(/\{you\} /g, '네 ').replace(/\{you\}/g, '너');
