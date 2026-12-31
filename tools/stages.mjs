// 여행 판 검증: 봇이 직접 풀어 보고 성공률과 별 기준 조각 수를 잰다.
// node tools/stages.mjs <동네번호> [판수]   → 결과를 JSON 한 줄로 출력
import { Run, KIND } from '../js/game/run.js';
import { SHAPES, sweep, R, messy } from '../js/game/logic.js';
import { STAGES } from '../js/data/stages.js';
const sel = process.argv[2] || '1', G = +(process.argv[3] || 30);
function move(run, noise) {
  const [lo, hi] = run.bits, want = run.goals.filter(g => g.got < g.n).map(g => g.t), B = run.board; let best = null, bv = 1e9;
  const val = (i) => { const c = B[i]; return c && ((c.k === KIND.fruit && want.includes('fruit')) || (c.k === KIND.wax && want.includes('wax'))) ? 1 : 0; };
  const rv = Array(8).fill(0), cv = Array(8).fill(0); for (let i = 0; i < 64; i++) if (val(i)) { rv[i >> 3]++; cv[i & 7]++; }
  run.tray.forEach((p, i) => { if (!p) return; const s = SHAPES[p.s]; for (let q = 0; q < s.lo.length; q++) {
    if ((lo & s.lo[q]) || (hi & s.hi[q])) continue; const nl = lo | s.lo[q], nh = hi | s.hi[q], n = sweep(nl, nh); let hit = 0, near = 0;
    if (n) { for (let y = 0; y < 8; y++) if (R.rows & 1 << y) hit += rv[y]; for (let x = 0; x < 8; x++) if (R.cols & 1 << x) hit += cv[x]; }
    const x0 = s.pos[q] & 7, y0 = s.pos[q] >> 3; for (const [a, b] of s.cells) near += rv[y0 + b] + cv[x0 + a];
    const v = messy(R.lo, R.hi) - n * n * 5 - s.n * .5 - hit * 7 - near * .35 + Math.random() * noise; if (v < bv) { bv = v; best = [i, x0, y0]; }
  } }); return best;
}
const q = (a, p) => a.length ? a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * p)] : 0, out = {};
for (const st of STAGES.filter(s => sel.includes('-') ? sel.split(',').includes(s.id) : s.ch === +sel)) {
  const cols = Array.from({ length: 8 }, (_, x) => st.map.every(r => r[x] !== '.')), bad = st.map.length !== 8 || st.map.some(r => r.length !== 8 || !r.includes('.')) || cols.some(Boolean);
  if (bad) { out[st.id] = { err: '판 모양이 잘못됨 ' + st.map.map(r => r.length).join() }; continue; }
  const res = [12, 24].map((noise) => { let win = 0; const P = []; for (let g = 0; g < G; g++) { const run = new Run({ mode: 'stage', stage: st, seed: g * 7919 + 31 }); while (!run.over && !run.done && run.pieces < 260) { const m = move(run, noise); if (!m) break; run.charge = 0; run.place(...m); } if (run.done) { win++; P.push(run.pieces); } } return [win / G, q(P, .2), q(P, .45), q(P, .85)]; });
  out[st.id] = { w: res[0][0], w2: res[1][0], p: res[0].slice(1), p2: res[1].slice(1) };
}
console.log(JSON.stringify(out));
