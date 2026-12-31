// 봇으로 수백 판을 돌려 보는 밸런스 실험실: node tools/sim.mjs [판수]
// 오늘의 몽글 별 기준 실험: node tools/sim.mjs daily [며칠]
import { Run } from '../js/game/run.js';
import { SHAPES, sweep, R, messy, solve, bestPlan, toBits } from '../js/game/logic.js';
const DAILY = process.argv[2] === 'daily', G = DAILY ? 0 : +(process.argv[2] || 60);
// 사람처럼 두는 봇: 한 조각씩만 보고, 가끔 실수한다
function human(run, noise, look) {
  const [lo, hi] = run.bits; let best = null, bv = 1e9;
  run.tray.forEach((p, i) => { if (!p) return; const s = SHAPES[p.s]; for (let q = 0; q < s.lo.length; q++) { if ((lo & s.lo[q]) || (hi & s.hi[q])) continue; const n = sweep(lo | s.lo[q], hi | s.hi[q]); let v = messy(R.lo, R.hi) - n * n * 5 - s.n * .5 + Math.random() * noise; if (look && v < bv + 4) { const a = R.lo, b = R.hi, rest = run.tray.filter((t, j) => t && j !== i).map(t => t.s); if (rest.length && !solve(a, b, rest, 3000)) v += 40; } if (v < bv) { bv = v; best = [i, s.pos[q] & 7, s.pos[q] >> 3]; } } });
  return best;
}
const q = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];
if (DAILY) {   // 서른 조각을 끝까지 놓은 비율과 점수
  const N = +(process.argv[3] || 45), best = []; for (const [name, noise, look] of [['서툰 사람', 26, false], ['보통 사람', 12, false], ['꼼꼼한 사람', 5, false], ['고수', 3, true]]) { const S = []; let done = 0; for (let d = 0; d < N; d++) { const run = new Run({ mode: 'daily', day: new Date(Date.UTC(2027, 0, 1 + d)).toISOString().slice(0, 10) }); while (!run.over && !run.done) { const m = human(run, noise, look); if (!m) break; run.charge = 0; run.place(...m); } if (run.done) done++; S.push(run.score); best[d] = Math.max(best[d] || 0, run.score); } console.log(`${name}: 완주 ${Math.round(done / N * 100)}%  점수 ${q(S, .1)}/${q(S, .5)}/${q(S, .9)}  450점↑ ${Math.round(S.filter(x => x >= 450).length / N * 100)}%  600점↑ ${Math.round(S.filter(x => x >= 600).length / N * 100)}%`); } console.log(`네 사람 중 누군가는: 450점↑ ${best.filter(x => x >= 450).length}/${N}일, 600점↑ ${best.filter(x => x >= 600).length}/${N}일`);
} else for (const [name, noise, look, cap] of [['서툰 사람', 26, false, 900], ['보통 사람', 12, false, 900], ['꼼꼼한 사람', 5, false, 900], ['고수(3수 읽기)', 3, true, 600]]) {
  const P = [], S = [], C = [], L = []; let bad = 0, t0 = performance.now(), sets = 0, cd = 0;
  for (let g = 0; g < G; g++) {
    const run = new Run({ seed: g * 977 + 5 });
    while (!run.over && run.pieces < cap) {
      if (run.tray.every(Boolean)) { sets++; const [lo, hi] = run.bits; if (!solve(lo, hi, run.tray.map(p => p.s), 5e6)) bad++; }
      const m = human(run, noise, look); if (!m) break; run.charge = 0; run.place(...m);
    }
    P.push(run.pieces); S.push(run.score); C.push(run.maxCombo); L.push(run.lines); cd += run.candy;
  }
  console.log(`${name}: 조각 ${q(P, .1)}/${q(P, .5)}/${q(P, .9)}  점수 ${q(S, .1)}/${q(S, .5)}/${q(S, .9)}  콤보 ${q(C, .5)}  줄 ${q(L, .5)}  별사탕 ${(cd / G).toFixed(1)}  불가능 세트 ${bad}/${sets}  ${((performance.now() - t0) / sets).toFixed(2)}ms/세트`);
}
