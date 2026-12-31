// 한 판의 진행. place()와 skill()이 '무슨 일이 일어났는지'를 돌려주면 화면이 그걸 연출한다.
import { SHAPES, shapeOf, toBits, sweep, R, fits, maskAt, canPlace, solve, bestPlan, lineScore } from './logic.js';
import { deal, kindSet, tension, dailyPieces } from './gen.js';
import { rng, hashStr, clamp } from '../core/util.js';

export const KIND = { jelly: 0, wax: 1, fruit: 2, candy: 3 };
export const COLORS = 6;
export const SKILL_NEED = 7;
const HEARTS = 3, REVIVE = 3;

const faceCell = (s) => { // 표정은 조각 한가운데쯤 한 칸에만
  const cx = s.cells.reduce((a, c) => a + c[0], 0) / s.n, cy = s.cells.reduce((a, c) => a + c[1], 0) / s.n;
  let b = 0, bd = 9; s.cells.forEach((c, i) => { const d = Math.hypot(c[0] - cx, c[1] - cy + .1) + c[0] * .01; if (d < bd) { bd = d; b = i; } }); return b;
};

export class Run {
  constructor({ mode = 'classic', stage = null, seed = (Math.random() * 2 ** 32) >>> 0, day = null } = {}) {
    this.mode = mode; this.stage = stage; this.day = day; this.seed = seed; this.r = rng(seed);
    this.board = Array(64).fill(null); this.tray = [null, null, null];
    this.score = 0; this.combo = 0; this.hearts = HEARTS; this.lostCombo = 0; this.reviveLeft = 0; this.maxCombo = 0;
    this.lines = 0; this.pieces = 0; this.sets = 0; this.candy = 0; this.multi = 0; this.perfects = 0; this.charge = 0; this.boost = 0; this.guard = 0; this.uid = 1;
    this.rewinds = 1; this.last = []; this.over = false; this.done = false; this.queue = null; this.prev = null; this.snap = null;
    this.goals = []; this.spawn = {};
    if (stage) this.setupStage(stage);
    if (mode === 'daily') this.queue = dailyPieces(parseInt(day.replace(/-/g, ''), 10), rng, bestPlan);
    this.refill();
  }

  setupStage(st) {
    this.goals = st.goals.map(([t, n]) => ({ t, n, got: 0 }));
    const colors = st.colors || [0, 1, 2, 3, 4, 5];
    this.palette = colors;
    [...st.map.join('')].forEach((ch, i) => {
      if (ch === '.') return;
      const cell = { c: colors[(+ch >= 1 && +ch <= 6 ? +ch - 1 : (i * 7 + (i >> 3) * 3) % colors.length) % colors.length], k: 0, id: this.uid++ };
      if (ch === 'W') cell.k = KIND.wax; if (ch === 'F') cell.k = KIND.fruit; if (ch === 'S') cell.k = KIND.candy;
      this.board[i] = cell;
    });
    this.board.forEach((c, i) => { if (!c || c.p) return; const q = [i]; c.p = c.id; while (q.length) { const a = q.pop(), x = a & 7; for (const b of [x < 7 ? a + 1 : -1, x > 0 ? a - 1 : -1, a + 8, a - 8]) { const n = this.board[b]; if (n && !n.p && n.c === c.c) { n.p = c.p; q.push(b); } } } });   // 붙어 있는 같은 색은 한 덩어리
    const fruit = this.goals.find(g => g.t === 'fruit'), wax = this.goals.find(g => g.t === 'wax');
    const cnt = (k) => this.board.filter(c => c && c.k === k).length;
    if (fruit) this.spawn.fruit = Math.max(0, fruit.n - cnt(KIND.fruit));
    if (wax) this.spawn.wax = Math.max(0, wax.n - cnt(KIND.wax));
  }

  get bits() { return toBits(this.board); }
  get left() { return this.queue ? this.queue.length + this.tray.filter(Boolean).length : Infinity; }

  makePiece(id, i, used) {
    const s = SHAPES[id], pal = this.palette || [0, 1, 2, 3, 4, 5];
    let c, t = 0; do c = pal[Math.floor(this.r() * pal.length)]; while (used.includes(c) && t++ < 12);
    const p = { s: id, c, f: faceCell(s), k: {} }, roll = this.r();
    const put = (kind) => { let q; do q = Math.floor(this.r() * s.n); while (s.n > 1 && q === p.f); if (s.n > 1) p.f === q && (p.f = -1); else p.f = -1; p.k[q] = kind; };
    if (this.spawn.fruit > 0 && roll < .55) { put(KIND.fruit); this.spawn.fruit--; }
    else if (this.spawn.wax > 0 && roll < .5) { put(KIND.wax); this.spawn.wax--; }
    else if (this.mode === 'classic' && s.n >= 3 && roll < .06) put(KIND.candy);
    return p;
  }

  refill() {
    const [lo, hi] = this.bits; let ids;
    if (this.queue) ids = this.queue.splice(0, 3);
    else if (this.stage && this.stage.first && !this.sets) ids = this.stage.first.map(k => shapeOf(k).id);
    else {
      const base = this.stage ? this.stage.d || 0 : 0, d = this.stage ? clamp(base + Math.sin(this.sets * .8) * .12) : tension(this.sets, this.score);
      ids = deal(lo, hi, this.r, { d, combo: this.combo, hearts: this.hearts, last: this.last });
    }
    this.last = ids.slice(); this.sets++;
    const used = []; this.tray = [0, 1, 2].map(i => { if (ids[i] == null) return null; const p = this.makePiece(ids[i], i, used); used.push(p.c); return p; });
    this.snap = this.freeze(); this.prev = null;
  }

  freeze() {
    return JSON.stringify({ b: this.board, t: this.tray, r: this.r.state(), q: this.queue, g: this.goals, p: this.spawn, n: ['score', 'combo', 'hearts', 'lostCombo', 'reviveLeft', 'maxCombo', 'lines', 'pieces', 'sets', 'candy', 'multi', 'perfects', 'charge', 'boost', 'guard', 'uid'].map(k => this[k]), l: this.last });
  }
  thaw(s) {
    const o = JSON.parse(s); this.board = o.b; this.tray = o.t; this.r.set(o.r); this.queue = o.q; this.goals = o.g; this.spawn = o.p; this.last = o.l;
    ['score', 'combo', 'hearts', 'lostCombo', 'reviveLeft', 'maxCombo', 'lines', 'pieces', 'sets', 'candy', 'multi', 'perfects', 'charge', 'boost', 'guard', 'uid'].forEach((k, i) => { this[k] = o.n[i]; });
  }
  toJSON() { return { v: 3, mode: this.mode, day: this.day, stage: this.stage && this.stage.id, seed: this.seed, now: this.freeze(), snap: this.snap, prev: this.prev, rewinds: this.rewinds }; }
  static load(o, stageOf) {
    const run = Object.create(Run.prototype); run.mode = o.mode; run.day = o.day; run.seed = o.seed; run.r = rng(0); run.stage = o.stage ? stageOf(o.stage) : null;
    if (o.stage && !run.stage) return null;
    run.palette = run.stage && run.stage.colors; run.thaw(o.now); run.snap = o.snap; run.prev = o.prev; run.rewinds = o.rewinds; run.over = false; run.done = false;
    return run;
  }

  fits(i, x, y) { const p = this.tray[i]; if (!p) return false; const [lo, hi] = this.bits; return fits(lo, hi, SHAPES[p.s], x, y); }
  canUse(i) { const p = this.tray[i]; if (!p) return false; const [lo, hi] = this.bits; return canPlace(lo, hi, SHAPES[p.s]); }
  stuck() { return this.tray.some(Boolean) && !this.tray.some((p, i) => p && this.canUse(i)); }
  // 놓기 전에 미리 보기: 어느 줄이 지워질지
  preview(i, x, y) {
    const p = this.tray[i]; if (!p || !this.fits(i, x, y)) return null;
    const s = SHAPES[p.s], [ml, mh] = maskAt(s, x, y), [lo, hi] = this.bits; sweep(lo | ml, hi | mh);
    return { cells: s.cells.map(([a, b]) => (y + b) * 8 + x + a), n: R.n, rows: R.rows, cols: R.cols };
  }

  place(i, x, y) {
    if (this.over || !this.fits(i, x, y)) return null;
    this.prev = this.freeze();
    const p = this.tray[i], s = SHAPES[p.s], ev = { type: 'place', piece: p, at: [x, y], placed: [], gain: 0, base: s.n, pid: this.uid };
    s.cells.forEach(([a, b], q) => { const at = (y + b) * 8 + x + a; this.board[at] = { c: p.c, k: p.k[q] || 0, id: this.uid++, f: q === p.f ? 1 : 0, p: ev.pid }; ev.placed.push(at); });
    this.tray[i] = null; this.pieces++; this.score += s.n; ev.gain += s.n;
    const cx = x + s.w / 2 - .5, cy = y + s.h / 2 - .5;
    this.resolve(ev, cx, cy);
    if (!ev.n) {
      if (this.guard > 0) { this.guard--; }
      else if (this.combo > 0) { this.hearts--; if (this.hearts <= 0) { this.lostCombo = this.combo; this.combo = 0; this.reviveLeft = REVIVE; this.hearts = HEARTS; ev.comboLost = this.lostCombo; } }
      else if (this.reviveLeft > 0) this.reviveLeft--;
    } else if (this.guard > 0) this.guard--;
    this.finish(ev);
    return ev;
  }

  // 꽉 찬 줄 처리: 왁스는 와그작, 과일은 수집, 나머지는 퐁
  resolve(ev, cx, cy) {
    const [lo, hi] = this.bits, n = sweep(lo, hi); ev.n = n; ev.rows = R.rows; ev.cols = R.cols; ev.cleared = []; ev.cracked = [];
    if (!n) return;
    for (let q = 0; q < 64; q++) {
      const c = this.board[q]; if (!c || !((ev.rows >> (q >> 3) & 1) || (ev.cols >> (q & 7) & 1))) continue;
      this.hit(q, ev, Math.hypot((q & 7) - cx, (q >> 3) - cy));
    }
    const revived = this.combo === 0 && this.reviveLeft > 0 && n >= 2 && this.lostCombo > 0;
    this.combo = revived ? this.lostCombo + 1 : this.combo + 1; this.reviveLeft = 0; this.lostCombo = 0; this.hearts = HEARTS; ev.revived = revived;
    this.maxCombo = Math.max(this.maxCombo, this.combo); this.lines += n; if (n >= 2) this.multi++;
    let g = lineScore(n, this.combo); if (this.boost > 0) { g *= 2; this.boost--; ev.boosted = true; }
    this.score += g; ev.gain += g; ev.lineGain = g; ev.combo = this.combo; this.charge = Math.min(SKILL_NEED, this.charge + n);
    this.goal('line', n); this.goal('combo', this.combo, true);
    if (!this.board.some(Boolean)) { ev.perfect = true; this.perfects++; this.score += 300; ev.gain += 300; }
  }
  hit(q, ev, dist = 0, force = false) {
    const c = this.board[q]; if (!c) return;
    if (c.k === KIND.wax && !force) { c.k = 0; ev.cracked.push({ i: q, d: dist }); this.goal('wax', 1); return; }
    if (c.k === KIND.wax) this.goal('wax', 1);
    if (c.k === KIND.fruit) this.goal('fruit', 1);
    if (c.k === KIND.candy) { this.candy += 3; ev.candy = (ev.candy || 0) + 3; }
    ev.cleared.push({ i: q, d: dist, c: c.c, k: c.k, id: c.id }); this.board[q] = null;
  }
  goal(t, n, abs) { for (const g of this.goals) if (g.t === t) g.got = abs ? Math.max(g.got, n) : g.got + n; }

  finish(ev) {
    this.goal('score', this.score, true);
    if (this.goals.length && this.goals.every(g => g.got >= g.n)) { ev.win = true; this.done = true; return; }
    if (this.tray.every(p => !p)) {
      if (this.queue && !this.queue.length) { ev.win = true; this.done = true; return; }
      this.refill(); ev.newSet = true;
    }
    ev.stuck = this.stuck(); if (ev.stuck && !this.canSkill()) { this.over = true; }
  }

  // ---------- 짝꿍 스킬 ----------
  canSkill() { return this.charge >= SKILL_NEED; }
  skill(id, arg) {
    if (!this.canSkill()) return null;
    const ev = { type: 'skill', skill: id, cleared: [], cracked: [], gain: 0, n: 0 };
    if (id !== 'undo') this.prev = null;
    if (id === 'eat') {
      let best = -1, bi = 0; for (let k = 0; k < 16; k++) { let n = 0; for (let j = 0; j < 8; j++) if (this.board[k < 8 ? k * 8 + j : j * 8 + k - 8]) n++; if (n > best) { best = n; bi = k; } }
      ev.line = bi; for (let j = 0; j < 8; j++) this.hit(bi < 8 ? bi * 8 + j : j * 8 + bi - 8, ev, j, true);
    } else if (id === 'hop') {
      const [x, y] = arg; ev.at = arg; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (x + a >= 0 && x + a < 8 && y + b >= 0 && y + b < 8) this.hit((y + b) * 8 + x + a, ev, Math.hypot(a, b), true);
    } else if (id === 'color') {
      const cnt = {}; this.board.forEach(c => { if (c) cnt[c.c] = (cnt[c.c] || 0) + 1; }); const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]; ev.color = +top;
      this.board.forEach((c, q) => { if (c && c.c === +top) this.hit(q, ev, (q & 7) * .8 + (q >> 3) * .4, true); });
    } else if (id === 'swap') {
      const [lo, hi] = this.bits, ids = kindSet(lo, hi, this.r), used = []; this.tray = ids.map((s, i) => { const p = this.makePiece(s, i, used); used.push(p.c); return p; }); ev.newSet = true; this.snap = null;
    } else if (id === 'crumb') {
      const i = this.tray.findIndex(p => !p), at = i < 0 ? 0 : i; this.tray = [0, 1, 2].map(k => this.makePiece(0, k, [])); ev.newSet = true; ev.slot = at; this.snap = null;
    } else if (id === 'undo') {
      if (this.prev) { const c = this.prev; this.thaw(c); this.prev = null; ev.undone = true; } this.hearts = HEARTS;
    } else if (id === 'boost') { this.boost = 3; }
    else if (id === 'guard') { this.guard = 6; this.hearts = HEARTS; if (!this.combo && this.lostCombo) { this.combo = this.lostCombo; this.lostCombo = 0; ev.revived = true; } }
    else if (id === 'tumble') {
      ev.steps = [];
      for (let k = 0; k < 5; k++) {
        const moves = []; for (let x = 0; x < 8; x++) { let w = 7; for (let y = 7; y >= 0; y--) { const c = this.board[y * 8 + x]; if (!c) continue; if (w !== y) { this.board[w * 8 + x] = c; this.board[y * 8 + x] = null; moves.push([y * 8 + x, w * 8 + x]); } w--; } }
        const st = { moves, cleared: [], cracked: [] }; const [lo, hi] = this.bits, n = sweep(lo, hi);
        if (n) { const rows = R.rows, cols = R.cols; for (let q = 0; q < 64; q++) if (this.board[q] && ((rows >> (q >> 3) & 1) || (cols >> (q & 7) & 1))) this.hit(q, st, Math.abs((q & 7) - 3.5)); this.lines += n; this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo); const g = lineScore(n, this.combo); ev.gain += g; ev.n += n; this.goal('line', n); if (st.candy) ev.candy = (ev.candy || 0) + st.candy; }
        ev.steps.push(st); if (!n) break;
      }
      this.hearts = HEARTS;
    }
    this.charge = 0;
    if (ev.cleared.length) ev.gain += ev.cleared.length * 5;
    this.score += ev.gain;
    if (ev.cleared.length && !this.board.some(Boolean)) { ev.perfect = true; this.perfects++; this.score += 300; ev.gain += 300; }
    if (!this.snap) this.snap = this.freeze();
    this.finish(ev);
    return ev;
  }

  // 막혔을 때: 이번 세 조각을 받은 순간으로 되돌리기 (길은 반드시 있었으니까)
  canRewind() { return this.rewinds > 0 && !!this.snap && this.mode !== 'daily'; }
  rewind() { if (!this.canRewind()) return false; const n = this.rewinds - 1; this.thaw(this.snap); this.rewinds = n; this.over = false; this.prev = null; return true; }
  // 세트를 받았던 순간의 보드와 정답
  answer() {
    const o = JSON.parse(this.snap), [lo, hi] = toBits(o.b), ids = o.t.filter(Boolean).map(p => p.s);
    return { board: o.b, tray: o.t, plan: solve(lo, hi, ids) && bestPlan(lo, hi, ids, 20) };
  }
}
export const dailySeed = (day) => hashStr(day);
