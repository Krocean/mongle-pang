// 왁뿌볼: 고르고, 꾹꾹 눌러 부수고, 만난다
import { h, btn, rb, icon, card, toast, boing, count, $, root, topLayer, app } from './ui.js';
import { audio, haptic } from '../audio/audio.js';
import { S, save } from '../core/store.js';
import { view, useWorld } from '../gfx/view.js';
import { BallWorld } from '../gfx/ball3d.js';
import { friend } from '../gfx/forge.js';
import { FRIENDS, SKILLS } from '../data/friends.js';
import * as M from '../game/meta.js';
import { comma, pick, sleep } from '../core/util.js';
import { fimg, skinOf } from './home.js';
import { go, goHome } from './routes.js';
let W = null, G = null;
export const ballWorld = () => W || (W = new BallWorld());
const SKY = { 1: ['#FFD0DE', '#FFE6E4', '#FFF5E2'], 2: ['#C5D3FB', '#E3E3FB', '#FFEFF3'] };

export async function showGacha() {
  const w = ballWorld(), g = G = { w, set: S.ball.set || 1, phase: 'pick', res: null, held: null, n: 0 }; window.__route('gacha', pointer); if (g.set === 2 && !open2()) g.set = 1;
  g.el = h('div.gacha', {}, h('div.htop', {}, rb('back', () => goHome({ greet: false }), '집으로'), h('div.grow'), g.tk = h('span.pill'), h('span.pill', { html: icon('candy') }, g.cd = h('b', {}, comma(S.candy)))), g.tt = h('div.gtitle'), g.tip = h('div.gtip'), g.skip = btn('btn cream sm gskip', '한 번에 톡!', () => crushAll()), g.bot = h('div.gbot')); root().prepend(g.el); g.cd._n = S.candy;
  w.cb = { land: (v) => { audio.land(Math.min(9, v)); audio.squish(.7); haptic(v > 5 ? 'heavy' : 'mid'); }, frame, size: place }; w.theme(SKY[g.set], true); w.leak = 0; g.off = M.onNews((n) => { if (n.t === 'candy') count(g.cd, S.candy, 500); }); fresh(); useWorld(w); audio.bgm('home'); pickUi(); w.cyy = w.cy; w.zz = w.zoom;
}
// 볼과 친구가 언제나 종이 위로 온전히 보이게
function place() {
  const g = G; if (!g) return; const H = view.H, t = view.safe.t;
  if (g.phase === 'show' && g.rv) { const h = W.fig ? W.fig.H * W.showS : 1.4, bot = H - g.rv.offsetHeight; if (H < 700 || bot < H * .5) W.frameTo(-1.2, -1.06 + h, t + 14, bot - 12); else { W.zoom = 1; W.cy = -.95; } }
  else if (g.phase === 'pick') { const bot = H - g.bot.offsetHeight; if (H < 700) W.frameTo(-1.12, 1.06, t + 118, bot + 26); else { W.zoom = 1; W.cy = -.32; } }
  else { W.zoom = 1; W.cy = -.12; }
}
export function leaveGacha() { if (!G) return; G.off(); G.el.remove(); G.rv?.remove(); G = null; W.cb = {}; }
const open2 = () => M.pool(1).filter(M.owned).length >= 5;
const seed = () => Math.random() * 1e6 | 0;
function fresh() { W.showS = 1.62; if (W.fig) { W.fig.root.removeFromParent(); W.fig = null; } W.load(seed(), M.SERIES[G.set].colors); }
function pickUi() {
  const g = G; g.phase = 'pick'; g.el.classList.remove('cr'); g.tk.innerHTML = `${icon('ball')}<b>${S.ball.tix || 0}</b>`; g.tk.style.display = S.ball.tix ? '' : 'none'; const s = M.SERIES[g.set], list = M.pool(g.set), have = list.filter(M.owned).length; g.tt.innerHTML = `<small>왁뿌볼 시리즈 ${g.set}</small><h1>${s.name}</h1>`; g.tip.textContent = '';
  const tabs = h('div.gtabs', {}, [1, 2].map(k => { const lock = k === 2 && !open2(); return h('button' + (k === g.set ? '.on2' : ''), { type: 'button', html: (lock ? icon('lock') : '') + M.SERIES[k].name, on: { click: () => { if (lock) { toast('디저트 가게 친구를 다섯 명 만나면 열려요', 'lock'); audio.nope(); return; } if (k === g.set) return; audio.tap(); g.set = S.ball.set = k; save(); W.theme(SKY[k]); fresh(); pickUi(); } } }); }));
  const row = h('div.gfs.scroll', {}, [...list, ...M.secrets()].map(id => h('div.gf' + (M.owned(id) ? '' : '.no'), { html: fimg(id) + (FRIENDS[id].set === 's' ? '<u>시크릿</u>' : '') }))), free = S.ball.tix > 0;
  g.bot.innerHTML = ''; g.bot.append(tabs, h('div.gprog', {}, `${have} / ${list.length} 명 만남`, btn('ginfo', '확률 보기', () => card([h('h2', {}, '왁뿌볼 확률'), h('p', {}, M.ODDS), h('p', {}, '이미 만난 친구가 나오면 친밀도가 40 올라요. 띠부씰은 매번 한 장씩 들어 있어요.')], { soft: true }))), row, btn('btn lg wide' + (free ? ' butter' : ''), free ? '선물 받은 볼 뿌시기' : `뿌시기 <span class="cost">${icon('candy')}${M.BALL}</span>`, buy)); place();
}
async function buy() {
  const g = G; if (g.phase !== 'pick' || g.wait) return; for (g.wait = 1; W.state !== 'ready' && g.wait < 70; g.wait++) { await sleep(60); if (G !== g) return; } g.wait = 0; if (W.state !== 'ready') return; if (!M.canDraw()) { audio.nope(); const need = M.BALL - S.candy; card([h('div', { html: fimg('mochi', 0, 'mid') }), h('h2', {}, `별사탕이 ${need}개 모자라요`), h('p', {}, '퍼즐 한 판이면 금방 모여요. 미션 선물도 챙겨보세요.'), h('div.btns', {}, btn('btn wide', '퍼즐 하러 가기', () => go('classic')))], { soft: true }); return; }
  g.phase = 'load'; const r = g.res = M.draw(g.set); g.el.classList.add('cr'); audio.open(); W.sq.kick(-4); W.ry.kick(9); g.n = 0; const fig = await friend(r.id, { res: 46, skin: skinOf(r.id) }); if (!G) return; W.setFigure(fig); g.fig = fig; g.phase = 'crush'; place(); g.tip.innerHTML = '꾹꾹 눌러서 부숴보세요'; boing(g.tip, 'pin');
}
function frame() { }
function pointer(type, x, y) {
  const g = G; if (!g || topLayer()) return; if (g.phase === 'show') { showPointer(type, x, y); return; } const l = W.hit(x, y);
  if (type === 'down') { if (!l) return; g.held = { x, y }; W.held = true; W.hover(l); crunch(l, 1); } else if (type === 'move' && g.held) { if (!l) return; W.hover(l); if (Math.hypot(x - g.held.x, y - g.held.y) > 30) { g.held = { x, y }; crunch(l, .75); } } else if (type === 'up' || type === 'cancel') { g.held = null; W.held = false; W.dent.t = 0; }
}
function crunch(l, pow) {
  const g = G; if (g.phase === 'pick') { W.dent.kick(3); W.sq.kick(-2.5); audio.squish(1); haptic('light'); if (++g.n % 4 === 3) { g.tip.textContent = '안에서 누가 꼼지락거려요'; boing(g.tip, 'pin'); setTimeout(() => G === g && g.phase === 'pick' && (g.tip.textContent = ''), 1800); } return; } if (g.phase !== 'crush') return;
  const r = W.press(l, pow); if (!r) return; g.n++; audio.crack(r.fall > 2); if (r.fall) audio.squish(1.3); haptic(r.fall > 1 ? 'pop' : 'mid'); const good = g.res.isNew || g.res.secret; if (r.open > .22 && good && !W.leak) { W.leak = 1; W.leakC = g.res.secret ? [.85, .7, 1] : [1, .86, .4]; W.u.uLeakC.value.set(...(g.res.secret ? [.93, .84, 1] : [1, .95, .7])); g.tip.innerHTML = g.res.secret ? '어… 어? 빛이 이상해요!' : '빛이 새어 나와요!'; boing(g.tip, 'pin'); audio.star(4); } else if (g.n === 2) g.tip.textContent = '바사삭…'; else if (r.open > .3 && !W.leak) g.tip.textContent = '누구지? 보일락 말락'; if (r.open > .5) burst();
}
async function crushAll() { const g = G; if (g.phase !== 'crush') return; for (let i = 0; i < 5 && g.phase === 'crush'; i++) { const a = Math.random() * 6.3, l = W.hit(view.W / 2 + Math.cos(a) * 50, view.H * .47 + Math.sin(a) * 50); if (l) crunch(l, 1.7); await sleep(80); if (!G) return; } if (g.phase === 'crush') burst(); }
export async function burst() {
  const g = G, r = g.res; if (g.phase !== 'crush') return; g.phase = 'burst'; W.leak = 0; W.dent.t = 0; audio.crack(true); audio.play('shatter', { gain: .8 }); haptic('win'); const c = r.secret ? [.86, .74, 1] : r.isNew ? [1, .9, .55] : [1, .75, .84]; W.burst(c); g.tip.textContent = ''; g.el.classList.add('fl'); setTimeout(() => G && g.el.classList.remove('fl'), 420);
  setTimeout(() => { if (!G) return; if (r.secret) { audio.secret(); audio.say('daebak'); } else if (r.isNew) { audio.win(); audio.say('new'); } else { audio.chord(2, 1); audio.say('hi'); } }, 160); await sleep(620); if (!G) return; W.state = 'show'; W.showS = view.H < 700 ? 1.2 : 1.36; reveal(r); place();
}
function reveal(r) {
  const g = G, F = FRIENDS[r.id]; g.phase = 'show'; S.ball.open = null; save(); const b = M.bond(r.id), e = g.rv = h('div.reveal.on', {}, h('div.rtag' + (r.secret ? '.sec' : r.isNew ? '' : '.dup'), {}, r.secret ? '시크릿!' : r.isNew ? '새 친구!' : '또 만났네!'), h('div.rstk', { html: `<img src="assets/img/f/${r.id}-${r.stick}.webp" alt=""><small>${M.STICK[r.stick]}${r.stickNew ? ' NEW' : ''}</small>` }), h('h1', {}, F.name), h('p.rk', {}, `${F.kind} · ${F.mbti}`), h('p.ri', {}, r.isNew ? F.intro : `"${pick(F.L)}"`),
    r.isNew ? h('p.rs', { html: `${icon('heart')}퍼즐 스킬 <b>${SKILLS[F.skill].name}</b> ${SKILLS[F.skill].desc}` }) : h('div.rb2', { html: r.candy ? `${icon('candy')} 이미 제일 친한 사이라 별사탕 ${r.candy}개로 받았어요` : `<div class="hh">${[1, 2, 3, 4, 5].map(i => icon(i <= b.lv ? 'heart' : 'heartLine')).join('')}<span>친밀도 +${r.xp}</span></div><div class="bar"><i style="width:${Math.max(4, b.k * 100)}%"></i></div>` }),
    h('div.row.gap', { style: { marginTop: '14px' } }, btn('btn cream grow', icon('home') + '집으로', () => { S.seen.g2 = 1; if (r.isNew && !S.room.here.includes(r.id) && S.room.here.length < 6) S.room.here.push(r.id); goHome(); }), btn('btn grow' + (S.ball.tix ? ' butter' : ''), `한 번 더 <span class="cost">${icon(S.ball.tix ? 'ball' : 'candy')}${S.ball.tix || M.BALL}</span>`, () => again())));
  root().append(e); requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add('in'))); setTimeout(() => { audio.stamp(); haptic('mid'); }, 420); setTimeout(() => { audio.peel(); }, 760);
}
function again() { const g = G; if (!M.canDraw()) { audio.nope(); toast(`별사탕이 ${M.BALL - S.candy}개 모자라요`, 'candy'); return; } const e = g.rv; g.rv = null; e.classList.remove('in'); setTimeout(() => e.remove(), 320); fresh(); pickUi(); }
// 나온 친구는 그 자리에서 바로 만져볼 수 있다
function showPointer(type, x, y) { const g = G, f = W.fig; if (!f) return; if (type === 'down') { const [cx, cy] = scr(0, -1.06 + f.H * .6 * 1.36, 0); if (Math.hypot(x - cx, y - cy) < view.W * .3) { g.pp = { x, y }; const l = { x: (x - cx) / view.W * 2.2, y: f.H * .5 - (y - cy) / view.W * 2.2, z: .35 }; f.grab(l, .26); f.pull(0, 0, 0, .1); audio.squish(1.3); haptic('light'); } } else if (type === 'move' && g.pp) { const k = 2.6 / view.W, dx = (x - g.pp.x) * k, dy = -(y - g.pp.y) * k, m = Math.hypot(dx, dy), s = m ? .8 * (1 - Math.exp(-m / .5)) / m : 1; f.pull(dx * s, dy * s, 0, 0); f.express(m > .4 ? 'squeeze' : 'wide', m > .4 ? 'wave' : 'o', .3); } else if (g.pp) { g.pp = null; const m = f.release(); if (m > .2) { audio.boing(m * 4); haptic('mid'); } else { f.squish(-5); f.hop(2.4); f.express('happy', 'open', .9); audio.say(pick(['hehe', 'hi', 'malang'])); } } }
const scr = (x, y, z) => { const v = W.camera.position.clone().set(x, y, z).project(W.camera); return [(v.x + 1) / 2 * view.W, (1 - v.y) / 2 * view.H]; };
