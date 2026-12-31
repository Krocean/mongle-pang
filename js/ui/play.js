// 플레이 화면: 손끝 → 규칙 → 젤리 → 소리 → 친구의 반응
import { h, btn, rb, icon, card, toast, speak, count, boing, $, root, topLayer, ask } from './ui.js';
import { audio, haptic } from '../audio/audio.js';
import { S, save } from '../core/store.js';
import { view, useWorld } from '../gfx/view.js';
import { BoardWorld } from '../gfx/board3d.js';
import { friend } from '../gfx/forge.js';
import { SPR } from '../gfx/fx.js';
import { JELLY_HEX } from '../gfx/jelly.js';
import { Hand } from './hand.js';
import { Run, SKILL_NEED } from '../game/run.js';
import { SHAPES, solve, bestPlan, mobility } from '../game/logic.js';
import { FRIENDS, SKILLS } from '../data/friends.js';
import { skinOf } from './home.js';
import { PRAISE, COMBO, MATE } from '../data/text.js';
import { pick, clamp, comma, sleep, dayKey, esc } from '../core/util.js';
import { VOICE, boardTheme } from '../data/theme.js';
import { track } from '../game/meta.js';

const FR = { starc: 'candy' };
let W = null, P = null;                                      // 보드 월드, 현재 판
export const world = () => W || (W = new BoardWorld());
export const playing = () => P;

export async function startPlay({ mode = 'classic', stage = null, resume = null, day = null, vs = null, onEnd, onExit }) {
  const w = world(), run = resume || new Run({ mode, stage, day: mode === 'daily' ? day || dayKey() : null }), f = FRIENDS[S.partner];
  const p = P = { run, mode, stage, vs, w, onEnd, onExit, f, busy: false, aim: null, hints: 3, idle: 0, tight: false, end: false, shown: run.score, best0: S.best, beaten: false, t0: Date.now(), last: '' };
  w.calm = !!S.opt.calm; w.theme({ ...boardTheme(stage), fruit: stage ? FR[stage.fruit] || stage.fruit : 'berry', now: view.world !== w }); w.mood = 0; w.out = 0; w.celebrate?.(false);
  buildHud(p); w.onLayout = (l) => layout(p, l); w.cb = callbacks(p);
  useWorld(w); w.load(run); const fig = await friend(S.partner, { skin: skinOf(S.partner) }); if (P !== p) return; fig.setMood('idle'); w.setPartner(fig); fig.hop(3); p.fig = fig; w.resize(view.W, view.H, view.safe);
  audio.bgm(w.night ? 'night' : 'play'); audio.mood(0); hudAll(p, true);
  setTimeout(() => { if (P === p && !S.seen.play) tutorial(p); else if (!p.stage || !w.tight) mate(p, pick(MATE.start), 1800); }, 700);
}
export function leavePlay() { if (!P) return; P.end = true; P.hud.remove(); P.endResult?.(); HD.drop(); P.aim = null; const p = P; P = null; W.onLayout = null; W.cb = {}; W.hint(null); return p; }

// ---------- HUD ----------
function buildHud(p) {
  const k = SKILLS[p.f.skill], hud = p.hud = h('div.hud');
  p.sc = h('b', {}, '0'); p.sc._n = 0; p.bs = h('small', { html: icon('crown') + '<span></span>' }); p.score = h('div.score', {}, p.bs, p.sc);
  p.cb = h('div.combo', { html: '<b></b><span></span>' }); p.say = h('div.say'); p.sk = h('button.skill', { type: 'button', html: icon(k.icon) + `<u>${k.name}</u>`, on: { click: () => useSkill(p) } }); p.sk.setAttribute('aria-label', `스킬 ${k.name}: ${k.desc}`);
  p.gl = h('div.goals', {}, p.run.goals.map(g => { const e = h('div.goal', { html: icon(g.t === 'fruit' ? (p.stage.fruit || 'berry') : g.t) + '<span></span>' }); g.el = null; return e; }));
  hud.append(h('div.top', {}, rb('pause', () => pause(p), '잠깐 멈춤'), h('div', { style: { width: '44px' } })), p.score, p.gl, p.cb, p.sk, p.say); root().prepend(hud); if (p.stage || p.mode === 'daily') p.score.classList.add('mini'); if (p.stage) p.bs.append(p.st = h('i.stm'));
}
function layout(p, l) {
  // 말풍선은 콤보 표시 위에. 점수나 목표를 가리게 되면 콤보 자리로 내려와 잠깐 대신한다
  const y = l.top, k = W.tight, up = y - (k ? 84 : 110) >= view.safe.t + (p.run.goals.length ? 98 : 64); p.hud.classList.toggle('tight', k); p.hud.classList.toggle('low', !up); p.sk.style.top = y - (k ? 66 : 78) + 'px'; p.cb.style.top = y - (k ? 30 : 40) + 'px'; p.say.style.left = view.W / 2 - l.cell * 1.95 + 'px'; p.say.style.bottom = view.H - y + (up ? k ? 34 : 46 : 3) + 'px'; p.say.style.maxWidth = Math.min(210, view.W - (view.W / 2 - l.cell * 1.95) - 84) + 'px'; p.gl.style.top = view.safe.t + 62 + 'px'; p.gl.style.display = p.run.goals.length ? '' : 'none';
}
function hudAll(p, now) {
  const r = p.run; if (now) { p.sc._n = r.score; p.sc.textContent = comma(r.score); } else if (r.score !== p.shown) { count(p.sc, r.score, 420); boing(p.score, 'up'); } p.shown = r.score; p.score.classList.toggle('zero', !r.score);
  $('span', p.bs).textContent = p.mode === 'daily' ? `남은 조각 ${r.left}${p.vs ? ` · ${p.vs.n || '상대'} ${comma(p.vs.s)}점` : ''}` : p.stage ? `${p.stage.label} · ${r.pieces}조각` : comma(Math.max(S.best, r.score)); $('.ic', p.bs).style.display = p.mode === 'classic' ? '' : 'none';
  if (p.st) { const [a, b] = p.stage.par, k = r.pieces <= a ? 3 : r.pieces <= b ? 2 : 1; if (p.st._k !== k) { if (p.st._k) boing(p.st, 'bump'); p.st._k = k; p.st.innerHTML = [1, 2, 3].map(i => icon(i <= k ? 'star' : 'starOff')).join(''); } p.st.style.setProperty('--m', k === 3 ? 1 - r.pieces / (a + 1) * .34 : k === 2 ? .66 - (r.pieces - a) / (b - a + 1) * .33 : .33); }
  if (p.vs && !p.passed && r.score > p.vs.s) { p.passed = true; if (!now) setTimeout(() => { if (p.end) return; pop(p, 0, 1.6, `${esc(p.vs.n || '상대')} 추월!`, '#A98DF8', true); audio.win(); haptic('win'); W.finale(); mate(p, '넘었다! 이대로 쭉 가자!'); }, 700); }
  p.sk.style.setProperty('--g', r.charge / SKILL_NEED); const full = r.canSkill(); if (full && !p.sk.classList.contains('full')) { p.sk.classList.add('full'); if (!now) { mate(p, pick(MATE.ready)); audio.star(1); p.fig?.cheer(); } } else if (!full) p.sk.classList.remove('full');
  const on = r.combo >= 2 || (r.combo === 1 && r.hearts < 3 && false); p.cb.classList.toggle('in', on); if (on) { $('b', p.cb).textContent = `${r.combo} 콤보`; $('span', p.cb).innerHTML = [0, 1, 2].map(i => icon('heartI', i < r.hearts ? 'on' : '')).join(''); } p.cb.classList.toggle('last', on && r.hearts === 1);
  r.goals.forEach((g, i) => { const e = p.gl.children[i]; if (!e) return; const left = Math.max(0, g.n - g.got), txt = left ? (g.t === 'combo' ? `${g.n}콤보` : comma(left)) : ''; if (e._t !== txt) { if (e._t !== undefined) boing(e, 'bump'); e._t = txt; $('span', e).innerHTML = left ? txt : icon('check'); } e.classList.toggle('ok', !left); });
}
export function mate(p, text, hold = 1900) { if (!p || p.end) return; speak(p.say, text.replace('{나}', p.f.kind.split(' × ')[0]), VOICE[p.f.id] || 1, hold); p.fig?.squish(-2); }
function pop(p, x, y, html, col, big) { const [px, py] = W.px(x, y), e = h('div.pop' + (big ? '.big' : ''), { html, style: { left: clamp(px, 90, view.W - 90) + 'px', top: py + 'px', '--pc': col } }); p.hud.append(e); setTimeout(() => e.remove(), 1200); }

// ---------- 월드에서 오는 신호 ----------
function callbacks(p) {
  return {
    deal: (i) => { audio.tone(64 + i * 3, { g: .05, d: .16, slide: 5, bright: .1, wet: .1 }); },
    land: (n) => { audio.land(n); haptic(n > 3 ? 'mid' : 'light'); },
    pop: (k, tot) => { if (k < 14) audio.pop(k, tot, p.run.combo); if (k % 4 === 0) haptic('tick'); },
    crack: () => { audio.crack(); haptic('mid'); }, candy: (x, y) => { audio.candy(3); W.bits.fly(x, y, [0, W.by / W.cell - 1.2], 3); }, fruit: (x, y) => { const g = p.run.goals.findIndex(g => g.t === 'fruit'); if (g >= 0) { W.spr.sparkle(x, y, 4, .6, [1, .9, .5]); audio.star(2); } },
    aim: (pv) => { if (pv) { audio.tick(); if (pv.n) { haptic('light'); p.fig?.express('sparkle', 'open', .8); } } }, frame: (dt) => frame(p, dt),
  };
}
function frame(p, dt) { HD.update(dt); if (p.end || p.busy) return; p.idle += dt; if (W.drag) p.idle = 0; if (p.idle > 16) { p.idle = -8; mate(p, p.tight ? pick(MATE.tight) : pick(MATE.idle)); } }

// ---------- 손끝 ----------
// 짝꿍은 퍼즐 도중에도 결과 화면에서도 언제든 만질 수 있다. 톡 치면 힌트를 준다
const HD = new Hand({
  world: () => W, figs: () => P && P.fig && !P.told && !W.flight ? [P.fig] : [],
  tap: (f) => { if (P.end) { f.hop(2.4); f.express('happy', 'open', 1.2); audio.say(pick(['hehe', 'hi'])); } else poke(P); },
  stroke: (f, t) => { f.express('happy', 'cat', 1); if (t.rub % 4 === 3) { f.flutter(); W.spr.hearts(W.ph.x, W.ph.y + 1.1, 2, [1, .5, .65], 1.4, .18); } },
});
export function pointer(type, x, y, touch, id = 0) {
  const p = P; if (!p || topLayer()) { HD.drop(); return; } if (HD.of(id)) { if (type === 'move') HD.move(id, x, y); else if (type !== 'down') HD.up(id, type === 'cancel'); return; }
  if (p.end) { if (type === 'down' && p.rel) HD.down(id, x, y); return; } const w = W; p.idle = 0;
  if (p.aim) { aimPointer(p, type, x, y); return; }
  if (p.busy) { if (type === 'up' || type === 'cancel') w.drag && (w.drag.spot = null, w.drop()); return; }
  if (type === 'down') {
    const i = w.hitSlot(x, y); if (i >= 0) { if (w.grab(i, x, y, touch)) { audio.lift(); haptic('light'); p.guide?.(); } return; }
    HD.down(id, x, y);
  } else if (type === 'move') w.move(x, y); else if (w.drag) {
    if (type === 'cancel') w.drag.spot = null; const d = w.drop(); if (!d.spot) { audio.nope(); haptic('tick'); return; } act(p, d.i, d.spot[0], d.spot[1]);
  }
}
function act(p, i, x, y) {
  const r = p.run, piece = r.tray[i], ev = r.place(i, x, y); if (!ev) return; W.hint(null); W.played(ev, i); S.pieces++; react(p, ev, JELLY_HEX[piece.c]); persist(p); after(p, ev, ev.n ? 620 : 260);
}
function react(p, ev, col) {
  const r = p.run, f = p.fig, delay = ev.type === 'place' ? 130 : 40;
  if (ev.n || ev.cleared.length) {
    const pts = ev.cleared.length ? ev.cleared : ev.cracked, mx = pts.reduce((a, c) => a + (c.i & 7) - 3.5, 0) / (pts.length || 1), my = pts.reduce((a, c) => a + 3.5 - (c.i >> 3), 0) / (pts.length || 1);
    setTimeout(() => {
      if (p.end) return; const n = ev.n || 1, word = pick(PRAISE[Math.min(4, n)]), big = n >= 3 || ev.perfect; if (ev.n) audio.chord(Math.max(1, r.combo), n); haptic(n >= 2 ? 'pop' : 'mid');
      pop(p, mx, my, `${ev.perfect ? '몽글팡!' : word}<small>+${comma(ev.lineGain || ev.gain)}${ev.boosted ? ' ×2' : ''}</small>`, col || '#FF6E95', big); hudAll(p); boing(p.cb, 'bump');
      if (ev.perfect) { mate(p, pick(MATE.perfect)); audio.say('pang'); audio.win(); f?.setMood('happy'); f?.spin(); setTimeout(() => f?.setMood('idle'), 2600); }
      else if (n >= 3) { audio.say(pick(['wow', 'best', 'daebak'])); mate(p, pick(MATE.mega)); f?.cheer(1.3); f?.hop(4); } else if (n === 2) { audio.say(pick(['jjondeuk', 'good', 'wow'])); f?.cheer(.8); f?.hop(3.2); if (Math.random() < .6) mate(p, pick(MATE.multi)); }
      else { f?.hop(2.2 + Math.min(1.4, r.combo * .1)); f?.express('happy', 'open', .8); if (Math.random() < .2) { audio.say(pick(['good', 'malang', 'hehe'])); mate(p, pick(MATE.clear)); } }
      if (ev.revived) { mate(p, MATE.revive[0], 2200); W.spr.hearts(0, 0, 10, [1, .5, .66], 1, .3); } const c = COMBO[r.combo]; if (c && ev.n) { setTimeout(() => !p.end && pop(p, 0, .4, `${c}<small>${r.combo} 콤보</small>`, '#A98DF8', true), 420); f?.setMood('love'); setTimeout(() => f?.setMood('idle'), 2200); }
      if (p.mode === 'classic' && !p.beaten && p.best0 > 200 && r.score > p.best0) { p.beaten = true; setTimeout(() => { if (p.end) return; pop(p, 0, 1.6, '최고 기록!', '#FFB52E', true); audio.win(); W.finale(); mate(p, MATE.best[0]); audio.say('best'); }, 900); }
    }, delay);
  } else { hudAll(p); f?.squish(-1.4); if (ev.comboLost > 3) { mate(p, pick(MATE.lost)); f?.express('sad', 'sad', 1.2); } }
}
function after(p, ev, wait) {
  const r = p.run, n = r.board.filter(Boolean).length, [lo, hi] = r.bits, mob = r.tray.filter(Boolean).reduce((a, t) => Math.min(a, mobility(lo, hi, SHAPES[t.s])), 99), tight = n > 40 || mob <= 2, was = p.tight; p.tight = tight && !ev.win;
  if (p.tight !== was) { W.mood = p.tight ? 1 : 0; audio.mood(p.tight ? -1 : 0); if (p.tight) { p.fig?.setMood('worry'); setTimeout(() => P === p && p.tight && !ev.stuck && mate(p, pick(MATE.tight)), 500); } else { p.fig?.setMood('idle'); if (!ev.win) mate(p, pick(MATE.save)); } }
  if (ev.win) { p.busy = true; W.mood = -1; setTimeout(() => win(p), wait + 500); } else if (ev.stuck) { p.busy = true; setTimeout(() => stuck(p), wait + 350); }
}
const persist = (p) => { if (!p.run.over && !p.run.done) S.run[p.mode] = p.run.toJSON(); save(); };

// ---------- 스킬 ----------
async function useSkill(p) {
  if (p.busy || p.end || topLayer()) return; const r = p.run, id = p.f.skill, k = SKILLS[id]; audio.unlock();
  if (p.aim) { stopAim(p); return; } if (!r.canSkill()) { boing(p.sk); audio.tap(); toast(`${k.name}: ${k.desc}`, 'heart'); return; }
  if (id === 'undo' && !r.prev) { toast('되돌릴 조각이 아직 없어요', 'undo'); return; } if (id === 'eat' && !r.board.some(Boolean) || id === 'color' && !r.board.some(Boolean)) { toast('판이 벌써 텅 비었어요', 'heart'); return; }
  if (id === 'hop') { p.aim = { x: 3, y: 3 }; W.hint(area(3, 3), 1); p.tip = h('div.aimtip', { style: { top: W.top + W.size + 10 + 'px' } }, '밟을 자리를 눌러줘!'); p.hud.append(p.tip); audio.open(); mate(p, '어디로 뛸까?'); return; }
  cast(p, id);
}
const area = (x, y) => { const o = []; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (x + a >= 0 && x + a < 8 && y + b >= 0 && y + b < 8) o.push((y + b) * 8 + x + a); return o; };
function stopAim(p) { p.aim = null; W.hint(null); p.tip?.remove(); }
function aimPointer(p, type, x, y) { const [wx, wy] = W.wx(x, y), cx = Math.round(wx + 3.5), cy = Math.round(3.5 - wy), ok = cx >= 0 && cx < 8 && cy >= 0 && cy < 8; if (ok && (cx !== p.aim.x || cy !== p.aim.y || type === 'down')) { p.aim = { x: cx, y: cy }; W.hint(area(cx, cy), 1); audio.tick(); } if (type === 'up') { if (ok) { const a = p.aim; stopAim(p); cast(p, 'hop', [a.x, a.y]); } else if (y < W.top - 20 || y > W.top + W.size + 20) stopAim(p); } }
async function cast(p, id, arg) {
  const r = p.run, w = W, f = p.fig, ev = r.skill(id, arg); if (!ev) return; track('skill', 1); p.busy = true; w.hint(null); haptic('pop'); audio.say(id === 'eat' ? 'yum' : 'heave'); f.express('sparkle', 'open', 1.4); p.cb.classList.remove('last'); let wait = 700;
  const kill = (c, t) => { const j = w.cells[c.i]; if (!j) return; w.cells[c.i] = null; w.dying.push(j); j.pre = w.t + t; j.pop = w.t + t + .06; j.k = c.k || 0; j.tot = ev.cleared.length; j.big = 2; };
  if (id === 'eat') { const row = ev.line < 8, L = ev.line % 8; const path = row ? [[-4.4, 3.5 - L - .45, .34], [4.4, 3.5 - L - .45, .62]] : [[L - 3.5, 4, .34], [L - 3.5, -4.4, .62]]; ev.cleared.forEach((c, k) => { c.k = k; const pos = row ? (c.i & 7) : (c.i >> 3); kill(c, .34 + (pos + .9) / 8.8 * .62); setTimeout(() => f.squish(-3), 340 + pos * 70); }); w.fly(path, () => {}, () => f.express('happy', 'chew', 1.6)); wait = 1450; }
  else if (id === 'hop') { const [x, y] = arg; w.fly([[x - 3.5, 3.5 - y - .5, .42], [x - 3.5, 3.5 - y - .5, .22]], () => {}, () => {}); setTimeout(() => { w.shake(5); audio.land(9); haptic('heavy'); w.ripple(x - 3.5, 3.5 - y, 9, 6); f.squish(-7); ev.cleared.sort((a, b) => a.d - b.d).forEach((c, k) => { c.k = k; kill(c, .02 + c.d * .05); }); w.spr.ring(x - 3.5, 3.5 - y, [1, 1, 1], 2.4); }, 420); wait = 1050; }
  else if (id === 'color') { f.spin(); audio.squish(.8); const o = ev.cleared.sort((a, b) => (b.i >> 3) - (a.i >> 3) || (a.i & 7) - (b.i & 7)); for (let k = 0; k < 3; k++) w.spr.add({ k: SPR.ring, x: w.ph.x, y: w.ph.y + .8, z: 1, s0: .4, s1: 9, life: .9, t: -k * .14, w: .03, a: .7, c: [1, 1, 1] }); o.forEach((c, k) => { c.k = k; kill(c, .25 + k * .035); }); w.cells.forEach((j, i) => j && w.at(.1 + (i & 7) * .03, () => j.lx.kick(5))); wait = 500 + o.length * 35 + 250; }
  else if (id === 'swap' || id === 'crumb') { f.spin(); f.hop(4); w.slots.forEach(s => s && s.jels.forEach(j => { j.gone = 1; w.dying.push(j); })); w.slots = [null, null, null]; audio.boing(3); w.at(.3, () => w.fillTray()); w.spr.sparkle(0, w.slotY, 12, 3.4, [1, .85, .5]); wait = 650; }
  else if (id === 'undo') { audio.noise(.5, { f: 700, g: .1, q: .5 }); f.express('happy', 'kiss', 1.2); w.resync(); wait = 500; }
  else if (id === 'boost') { f.spin(); audio.secret(); w.spr.sparkle(0, 0, 26, 4.6, [1, .9, .55]); mate(p, '다음 세 번은 점수가 두 배야!', 2600); }
  else if (id === 'guard') { f.setMood('love'); setTimeout(() => f.setMood('idle'), 1800); audio.chord(2, 1); w.spr.hearts(0, -1, 16, [1, .5, .65], 1, .34); mate(p, '여섯 번 놓을 동안 콤보를 꼬옥 지켜줄게.', 2600); }
  else if (id === 'tumble') { let t = .12; f.hop(5); audio.squish(.7); w.shake(4); ev.steps.forEach((s, q) => { w.tumble(s.moves, t); t += .42; w.at(t - .1, () => { audio.land(7); haptic('mid'); w.shake(3); }); if (s.cleared.length || s.cracked.length) { const tt = t; w.at(tt, () => w.burst({ ...s, n: 2, rows: 0, cols: 0 }, 0)); t += .5; } }); wait = t * 1000 + 250; }
  if (ev.cleared.length && id !== 'tumble') { const pts = ev.cleared, mx = pts.reduce((a, c) => a + (c.i & 7) - 3.5, 0) / pts.length, my = pts.reduce((a, c) => a + 3.5 - (c.i >> 3), 0) / pts.length; setTimeout(() => pop(p, mx, my, `${SKILLS[id].name}!<small>+${comma(ev.gain)}</small>`, '#FF6E95', true), wait * .6); }
  if (ev.perfect) setTimeout(() => { w.finale(); audio.win(); }, wait * .8);
  await sleep(wait); if (p.end) return; p.busy = false; hudAll(p); w.checkSlots(); persist(p); after(p, ev, 0);
}
// 짝꿍을 콕 찌르면 힌트
function poke(p) {
  const f = p.fig, r = p.run; f.express('happy', 'open', .9); W.spr.hearts(W.ph.x, W.ph.y + 1.2, 3, [1, .5, .65], 1.4, .2);
  if (p.hints <= 0) { mate(p, pick(p.f.P)); return; } const [lo, hi] = r.bits, ids = r.tray.filter(Boolean).map(t => t.s), ok = solve(lo, hi, ids);
  if (!ok) { mate(p, '음… 하나만 되돌리면 길이 보이는데!'); return; } p.hints--; const m = bestPlan(lo, hi, ids, 10)[0], s = SHAPES[m.s], i = r.tray.findIndex(t => t && t.s === m.s); W.hint(s.cells.map(([a, b]) => (m.y + b) * 8 + m.x + a), r.tray[i].c); W.slots[i]?.jels.forEach(j => { j.sq.kick(6); j.lx.kick(5); }); mate(p, p.hints ? `여기는 어때? (힌트 ${p.hints}번 남음)` : '여기! 이게 마지막 힌트야.'); clearTimeout(p.ht); p.ht = setTimeout(() => W.hint(null), 4200);
}

// ---------- 멈춤 / 막힘 / 끝 ----------
export function pause(p = P) {
  if (!p || p.end || topLayer()) return; audio.mood(-1); const o = S.opt; let L; const tg = (k, on, off, name) => { const b = rb(o[k] ? on : off, () => { o[k] = o[k] ? 0 : 1; b.innerHTML = icon(o[k] ? on : off); audio.apply(); save(); }, name); b.style.color = 'var(--ink)'; return b; };
  L = card([h('h2', {}, '잠깐 쉬는 중'), h('p', {}, '젤리들도 숨 고르는 중이에요'), h('div.row', { style: { justifyContent: 'center', gap: '14px', marginTop: '16px' } }, tg('sfx', 'sound', 'mute', '효과음'), tg('bgm', 'moon', 'mute', '배경음악')), h('div.btns', {}, btn('btn wide', '이어서 하기', () => L.close()), p.mode === 'classic' || p.stage ? btn('btn cream wide', icon('retry') + '새로 시작', async () => { L.close(); if (await ask('새로 시작할까요?', '지금 판은 사라져요', '새로 시작', '아니, 계속할래')) { S.run[p.mode] = null; const o = { mode: p.mode, stage: p.stage, onEnd: p.onEnd, onExit: p.onExit }; leavePlay(); startPlay(o); } }) : null, btn('btn cream wide', icon('home') + '집으로', () => { L.close(); persist(p); p.onExit(p); }))], { soft: true, onClose: () => audio.mood(p.tight ? -1 : 0) });
}
function stuck(p) {
  if (p.end) return; const r = p.run, f = p.fig;
  if (r.canSkill()) { p.busy = false; W.checkSlots(); mate(p, `잠깐! 내가 도와줄게. "${SKILLS[p.f.skill].name}" 눌러줘!`, 6000); f.cheer(2); f.hop(4); audio.say('almost'); boing(p.sk); if (['boost', 'guard'].includes(p.f.skill)) { r.over = true; return stuck2(p); } if (p.f.skill === 'undo' && !r.prev) return stuck2(p); return; }
  stuck2(p);
}
function stuck2(p) {
  const r = p.run, f = p.fig; p.busy = true; r.over = true; f.setMood('sad'); audio.lose(); audio.bgm && audio.duck(1.6); W.checkSlots(); W.cells.forEach((j, i) => j && W.at((i >> 3) * .03, () => j.sq.kick(-3)));
  setTimeout(() => {
    if (p.end) return; if (!r.canRewind()) { lose(p); return; } let L;
    L = card([h('div', { html: icon('heart'), style: { fontSize: '44px', marginTop: '-4px' } }), h('h2', {}, '자리가 없네…'), h('p', { html: '이번 세 조각에는 <b>길이 있었어요.</b><br>받았던 순간으로 되돌려 볼까요?' }), h('div.btns', {}, btn('btn wide', icon('undo') + '되돌리기 (한 번)', () => { L.go = 1; L.close(); }), btn('btn cream wide', '여기까지 할래', () => { L.go = 2; L.close(); }))], { veil: 'clear', onClose: () => { if (L.go === 1) { r.rewind(); p.busy = false; p.tight = false; W.mood = 0; W.resync(); f.setMood('idle'); f.cheer(); audio.boing(4); audio.say('ok'); audio.mood(0); mate(p, '자, 다시 해보자. 길은 있어!'); hudAll(p); persist(p); p.hints = Math.max(p.hints, 1); after(p, {}, 0); } else lose(p); } });
  }, 900);
}
async function lose(p) { p.busy = true; const ans = p.mode === 'classic' && p.run.snap ? safe(() => p.run.answer()) : null; await finish(p, false, ans); }
const safe = (f) => { try { return f(); } catch (e) { return null; } };
async function win(p) { if (p.end) return; p.fig?.setMood('happy'); audio.win(); audio.say('best'); haptic('win'); W.finale(); await sleep(900); finish(p, true); }
async function finish(p, won, answer) { if (p.end) return; S.run[p.mode] = null; p.hud.classList.add('hidden'); W.out = 1; W.celebrate(true); audio.mood(0); p.fig.setMood(won ? 'happy' : 'idle'); p.fig.cheer(1.2); audio.duck(1.2); p.onEnd(p, won, answer); }

// ---------- 첫 판 안내 ----------
function tutorial(p) {
  S.seen.play = 1; save(); const w = W, r = p.run, [lo, hi] = r.bits; let step = 0, tip = null; const show = () => { const ids = r.tray.filter(Boolean).map(t => t.s), m = bestPlan(lo, hi, ids, 10)[0], i = r.tray.findIndex(t => t && t.s === m.s), s = SHAPES[m.s]; w.hint(s.cells.map(([a, b]) => (m.y + b) * 8 + m.x + a), r.tray[i].c); const a = w.px(w.slotX[i], w.slotY), b = w.px(m.x - 3.5 + (s.w - 1) / 2, 3.5 - m.y - (s.h - 1) / 2 - 1.45 - s.h / 2); tip = h('div.hand-tip', { html: '<svg viewBox="0 0 54 54"><path d="M20 8c3 0 5 2 5 5v11l12 3c4 1 6 4 5 8l-2 9c-1 4-4 6-8 6h-8c-3 0-5-1-7-3L6 34c-2-2-2-4 0-6s5-2 7 0l2 2V13c0-3 2-5 5-5Z" fill="#fff" stroke="#4A2F3C" stroke-width="3" stroke-linejoin="round"/></svg>', style: { left: a[0] + 'px', top: a[1] + 'px', '--dx': b[0] - a[0] + 'px', '--dy': b[1] - a[1] + 'px' } }); p.hud.append(tip); };
  show(); mate(p, '조각을 끌어다 판에 놓아봐!', 5000); p.guide = () => { tip?.remove(); if (!step++) setTimeout(() => P === p && mate(p, '가로나 세로 한 줄이 꽉 차면 터져!', 3600), 1500); if (step === 3) setTimeout(() => P === p && mate(p, '막히면 나를 콕 눌러. 힌트 줄게!', 3600), 1500); if (step > 3) p.guide = null; };
}
export { P as current };
