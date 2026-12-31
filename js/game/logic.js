// 8×8 보드의 순수 규칙. 화면도 소리도 모르는 파일이라 테스트로 전부 검증한다.
// 보드는 32비트 정수 두 개(위 4줄 lo, 아래 4줄 hi)로 표현해서 수천 가지 수를 순식간에 따져본다.
export const N = 8, CELLS = 64;

const FULL = [0xFF, 0xFF00, 0xFF0000, 0xFF000000 | 0], COL = 0x01010101;
const pop = (v) => { v = v - (v >>> 1 & 0x55555555); v = (v & 0x33333333) + (v >>> 2 & 0x33333333); return Math.imul(v + (v >>> 4) & 0x0F0F0F0F, 0x01010101) >>> 24; };
export const popcount = (lo, hi) => pop(lo) + pop(hi);

// [모양, 기본 확률]. 익숙한 모양만 쓴다 — 대각선처럼 얄미운 조각은 없다.
const DEF = [
  ['1', 1.0], ['11', .8], ['1/1', .8], ['111', .8], ['1/1/1', .8],
  ['11/10', .5], ['11/01', .5], ['10/11', .5], ['01/11', .5],
  ['1111', .62], ['1/1/1/1', .62], ['11/11', 1.35],
  ['111/100', .3], ['111/001', .3], ['100/111', .3], ['001/111', .3], ['11/10/10', .3], ['11/01/01', .3], ['10/10/11', .3], ['01/01/11', .3],
  ['110/011', .28], ['011/110', .28], ['10/11/01', .28], ['01/11/10', .28],
  ['111/010', .38], ['010/111', .38], ['10/11/10', .38], ['01/11/01', .38],
  ['111/111', .6], ['11/11/11', .6], ['11111', .42], ['1/1/1/1/1', .42],
  ['111/100/100', .22], ['111/001/001', .22], ['100/100/111', .22], ['001/001/111', .22],
  ['111/111/111', .5],
];
export const SHAPES = DEF.map(([s, wt], id) => {
  const rows = s.split('/'), cells = [];
  rows.forEach((r, y) => [...r].forEach((c, x) => c === '1' && cells.push([x, y])));
  const w = Math.max(...rows.map(r => r.length)), h = rows.length, pos = [], pl = [], ph = [];
  for (let y = 0; y + h <= N; y++) for (let x = 0; x + w <= N; x++) {
    let lo = 0, hi = 0;
    for (const [cx, cy] of cells) { const i = (y + cy) * 8 + x + cx; if (i < 32) lo |= 1 << i; else hi |= 1 << i - 32; }
    pos.push(y * 8 + x); pl.push(lo); ph.push(hi);
  }
  return { id, key: s, cells, n: cells.length, w, h, wt, pos, lo: Int32Array.from(pl), hi: Int32Array.from(ph) };
});
export const shapeOf = (key) => SHAPES.find(s => s.key === key);

export function toBits(board) { let lo = 0, hi = 0; for (let i = 0; i < 64; i++) if (board[i]) { if (i < 32) lo |= 1 << i; else hi |= 1 << i - 32; } return [lo, hi]; }

// 줄 지우기. 결과는 R에 담긴다 (재귀 탐색에서 쓰레기를 안 만들려고)
export const R = { lo: 0, hi: 0, n: 0, rows: 0, cols: 0 };
export function sweep(lo, hi) {
  let n = 0, rows = 0, cols = 0, ml = 0, mh = 0;
  for (let r = 0; r < 4; r++) {
    if ((lo & FULL[r]) === FULL[r]) { ml |= FULL[r]; rows |= 1 << r; n++; }
    if ((hi & FULL[r]) === FULL[r]) { mh |= FULL[r]; rows |= 16 << r; n++; }
  }
  let c = lo & hi; c &= c >>> 16; c &= c >>> 8; c &= 255;
  if (c) for (let x = 0; x < 8; x++) if (c >> x & 1) { ml |= COL << x; mh |= COL << x; cols |= 1 << x; n++; }
  R.lo = lo & ~ml; R.hi = hi & ~mh; R.n = n; R.rows = rows; R.cols = cols;
  return n;
}

export const canPlace = (lo, hi, s) => { for (let i = 0; i < s.lo.length; i++) if (!(lo & s.lo[i]) && !(hi & s.hi[i])) return true; return false; };
export const mobility = (lo, hi, s) => { let n = 0; for (let i = 0; i < s.lo.length; i++) if (!(lo & s.lo[i]) && !(hi & s.hi[i])) n++; return n; };
export function fits(lo, hi, s, x, y) {
  if (x < 0 || y < 0 || x + s.w > N || y + s.h > N) return false;
  const i = y * (N - s.w + 1) + x; return !(lo & s.lo[i]) && !(hi & s.hi[i]);
}
export const maskAt = (s, x, y) => { const i = y * (N - s.w + 1) + x; return [s.lo[i], s.hi[i]]; };

// 조각들을 어떤 순서로든 전부 놓을 수 있는가? 있다면 그 길을 돌려준다.
export function solve(lo, hi, ids, budget = 90000) {
  let left = budget;
  const go = (lo, hi, rest) => {
    if (!rest.length) return [];
    for (let k = 0; k < rest.length; k++) {
      if (k && rest.indexOf(rest[k]) < k) continue;
      const s = SHAPES[rest[k]], next = rest.length > 1 ? rest.filter((_, j) => j !== k) : [];
      for (let i = 0; i < s.lo.length; i++) {
        if ((lo & s.lo[i]) || (hi & s.hi[i])) continue;
        if (--left < 0) return null;
        const p = s.pos[i];
        if (!next.length) return [{ s: s.id, x: p & 7, y: p >> 3 }];
        sweep(lo | s.lo[i], hi | s.hi[i]);
        const r = go(R.lo, R.hi, next);
        if (r) { r.unshift({ s: s.id, x: p & 7, y: p >> 3 }); return r; }
        if (left < 0) return null;
      }
    }
    return null;
  };
  return go(lo, hi, ids.slice().sort((a, b) => SHAPES[b].n - SHAPES[a].n));
}

// 성공으로 이어지는 '첫 수'가 몇 가지나 있는지 (많을수록 여유로운 세트)
export function freedom(lo, hi, ids, cap = 40) {
  let n = 0;
  for (let k = 0; k < ids.length; k++) {
    if (ids.indexOf(ids[k]) < k) continue;
    const s = SHAPES[ids[k]], rest = ids.filter((_, j) => j !== k);
    for (let i = 0; i < s.lo.length; i++) {
      if ((lo & s.lo[i]) || (hi & s.hi[i])) continue;
      sweep(lo | s.lo[i], hi | s.hi[i]);
      if (solve(R.lo, R.hi, rest, 4000) && ++n >= cap) return n;
    }
  }
  return n;
}

// 보드가 얼마나 깔끔한가 (낮을수록 좋다): 경계선 길이 + 외딴 구멍 + 큰 조각 자리
const SQ = shapeOf('111/111/111'), L5 = shapeOf('11111'), V5 = shapeOf('1/1/1/1/1');
export function messy(lo, hi) {
  const r1 = (lo ^ lo >>> 1) & 0x7F7F7F7F, r2 = (hi ^ hi >>> 1) & 0x7F7F7F7F;
  const v1 = (lo ^ (lo >>> 8 | hi << 24)), v2 = (hi ^ hi >>> 8) & 0x00FFFFFF;
  let edge = pop(r1) + pop(r2) + pop(v1) + pop(v2);
  const el = ~lo, eh = ~hi;                                          // 빈칸인데 사방이 막힌 곳
  const nb = (el >>> 1 & 0x7F7F7F7F) | (el << 1 & ~COL) | (el >>> 8 | eh << 24) | el << 8, nh = (eh >>> 1 & 0x7F7F7F7F) | (eh << 1 & ~COL) | eh >>> 8 | (eh << 8 | el >>> 24);
  const hole = pop(el & ~nb) + pop(eh & ~nh);
  const big = Math.min(mobility(lo, hi, SQ), 3), l5 = Math.min(mobility(lo, hi, L5), 2) + Math.min(mobility(lo, hi, V5), 2);
  return edge + hole * 3.2 + popcount(lo, hi) * .34 - big * 3.4 - l5 * 1.1;
}

// 가장 예쁜 길: 게임이 끝났을 때 보여주는 답안, 그리고 봇의 머리
export function bestPlan(lo, hi, ids, width = 14) {
  let best = null, bv = 1e9;
  const go = (lo, hi, rest, path, bonus) => {
    if (!rest.length) { const v = messy(lo, hi) - bonus; if (v < bv) { bv = v; best = path; } return; }
    for (let k = 0; k < rest.length; k++) {
      if (rest.indexOf(rest[k]) < k) continue;
      const s = SHAPES[rest[k]], cand = [];
      for (let i = 0; i < s.lo.length; i++) {
        if ((lo & s.lo[i]) || (hi & s.hi[i])) continue;
        const n = sweep(lo | s.lo[i], hi | s.hi[i]);
        cand.push([messy(R.lo, R.hi) - n * n * 4, R.lo, R.hi, s.pos[i], n]);
      }
      cand.sort((a, b) => a[0] - b[0]); if (cand.length > width) cand.length = width;
      const next = rest.filter((_, j) => j !== k);
      for (const c of cand) go(c[1], c[2], next, [...path, { s: s.id, x: c[3] & 7, y: c[3] >> 3, n: c[4] }], bonus + c[4] * c[4] * 4);
    }
  };
  go(lo, hi, ids, [], 0);
  return best || solve(lo, hi, ids);
}

export const lineScore = (n, combo) => n * n * 10 * Math.max(1, combo);
