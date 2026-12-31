// 조각 나누기 — "모찌의 약속"
//  1. 세 조각은 언제나 전부 놓을 수 있다 (솔버가 매번 증명한다)
//  2. 최고 점수나 플레이 시간 같은 건 보지 않는다. 몰래 어렵게 만들지 않는다
//  3. 힘들어 보이면 돕기만 한다: 줄을 지울 조각, 싹쓸이할 조각을 슬쩍 건넨다
import { SHAPES, solve, freedom, sweep, R, canPlace, mobility, popcount, messy, shapeOf } from './logic.js';
import { weighted, lerp, clamp } from '../core/util.js';

const sizeMul = (n, d) => n <= 2 ? lerp(1.25, .5, d) : n === 3 ? lerp(1.15, .85, d) : n === 4 ? 1.05 : n === 9 ? lerp(.45, 1.5, d) : lerp(.65, 1.45, d);

// 이 조각으로 지금 당장 지울 수 있는 최대 줄 수
export function bestClear(lo, hi, s) {
  let m = 0;
  for (let i = 0; i < s.lo.length; i++) if (!(lo & s.lo[i]) && !(hi & s.hi[i])) { const n = sweep(lo | s.lo[i], hi | s.hi[i]); if (n > m) m = n; }
  return m;
}
// 이 세트로 보드를 텅 비울 수 있나?
function sweepable(lo, hi, ids) {
  let left = 6000;
  const go = (lo, hi, rest) => {
    if (!lo && !hi) return true; if (!rest.length) return false;
    for (let k = 0; k < rest.length; k++) {
      const s = SHAPES[rest[k]], next = rest.filter((_, j) => j !== k);
      for (let i = 0; i < s.lo.length; i++) { if ((lo & s.lo[i]) || (hi & s.hi[i])) continue; if (--left < 0) return false; sweep(lo | s.lo[i], hi | s.hi[i]); const l = R.lo, h = R.hi; if (go(l, h, next)) return true; }
    }
    return false;
  };
  return go(lo, hi, ids);
}

// 난이도 파도: 조였다 풀었다. 긴장만 계속되면 지치니까
export function tension(sets, score, base = 0) {
  const ramp = 1 - Math.exp(-score / 5200), wave = Math.sin(sets * .62) * .5 + .5;
  return clamp(base + ramp * (.42 + wave * .5), 0, 1);
}

export function deal(lo, hi, r, { d = 0, combo = 0, hearts = 3, last = [], gift = true } = {}) {
  const filled = popcount(lo, hi), one = (ex) => weighted(SHAPES, s => s.wt * sizeMul(s.n, d) * (ex.includes(s.id) ? .3 : 1), r).id;
  const cands = [];
  for (let t = 0; t < 26 && cands.length < 9; t++) {
    const ids = []; while (ids.length < 3) ids.push(one([...ids, ...last]));
    const n = ids.reduce((a, i) => a + SHAPES[i].n, 0), big = ids.filter(i => SHAPES[i].n >= 5).length;
    if (big > 2 || (ids[0] === ids[1] && ids[1] === ids[2]) || n < 6 && filled < 30) continue;
    if (!solve(lo, hi, ids)) continue;
    let v = r() * .55;
    const clears = ids.map(i => bestClear(lo, hi, SHAPES[i])), can = clears.filter(Boolean).length;
    const help = clamp((filled - 26) / 18) * .9 + (combo > 1 && hearts <= 1 ? .5 : 0) + (1 - d) * .45;
    v += can * help * .55 + Math.max(0, Math.max(...clears) - 1) * .32;
    // 여유로울 땐 자유로운 세트, 조일 땐 생각하게 만드는 세트 (그래도 길은 있다)
    const free = filled > 18 ? freedom(lo, hi, ids, 30) / 30 : 1;
    v += free * lerp(.9, -.35, d);
    if (gift && filled && filled <= 20 && sweepable(lo, hi, ids)) v += .85;
    cands.push({ ids, v });
  }
  if (cands.length) { cands.sort((a, b) => b.v - a.v); return cands[0].ids; }
  // 자리가 정말 없을 때: 작은 조각부터 차례로, 끝까지 길을 찾는다
  const small = SHAPES.filter(s => s.n <= 3 && canPlace(lo, hi, s));
  for (let t = 0; t < 30 && small.length; t++) { const ids = [0, 1, 2].map(() => small[Math.floor(r() * small.length)].id); if (solve(lo, hi, ids)) return ids; }
  return [0, 0, 0];
}

// 푸딩의 '찰랑': 지금 보드에 딱 좋은 세 조각
export function kindSet(lo, hi, r) {
  const good = SHAPES.filter(s => canPlace(lo, hi, s)).map(s => ({ s, c: bestClear(lo, hi, s), m: mobility(lo, hi, s) })).sort((a, b) => b.c * 10 + b.s.n * .6 - a.c * 10 - a.s.n * .6);
  const top = good.slice(0, 7);
  for (let t = 0; t < 24 && top.length; t++) { const ids = [top[0].s.id, top[Math.floor(r() * top.length)].s.id, (good[Math.floor(r() * good.length)]).s.id]; if (solve(lo, hi, ids)) return ids; }
  return deal(lo, hi, r, { d: 0 });
}

// 오늘의 몽글: 모두에게 똑같은 30조각. 끝까지 놓을 수 있는 순서인지 미리 풀어 본다
export function dailyPieces(seedKey, rng, plan, count = 30) {
  for (let salt = 0; salt < 40; salt++) {
    const r = rng(seedKey + salt * 7919), ids = [];
    while (ids.length < count) { const s = weighted(SHAPES, s => s.wt * sizeMul(s.n, .35) * (ids.slice(-2).includes(s.id) ? .3 : 1), r); ids.push(s.id); }
    let lo = 0, hi = 0, ok = true;
    for (let k = 0; k < count && ok; k += 3) {
      const p = plan(lo, hi, ids.slice(k, k + 3), 8); if (!p) { ok = false; break; }
      for (const m of p) { const s = SHAPES[m.s], i = m.y * (8 - s.w + 1) + m.x; sweep(lo | s.lo[i], hi | s.hi[i]); lo = R.lo; hi = R.hi; }
    }
    if (ok) return ids;
  }
  return Array(count).fill(shapeOf('11').id);
}
