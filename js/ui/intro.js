// 첫 만남: 설명보다 먼저, 손끝부터
import { h, boing, root, topLayer } from './ui.js';
import { audio, haptic } from '../audio/audio.js';
import { S, save } from '../core/store.js';
import { view, useWorld } from '../gfx/view.js';
import { ballWorld } from './gacha.js';
import { friend } from '../gfx/forge.js';
import { dialog } from './dialog.js';
import { askName, had } from './panels.js';
import * as M from '../game/meta.js';
import { sleep } from '../core/util.js';
import { goHome } from './routes.js';
let I = null;
export async function showIntro({ gift, ready }) {
  const w = ballWorld(), g = I = { phase: 'wait', n: 0, gift }; w.theme(['#FFD3E0', '#FFE9E4', '#FFF6E6'], true); w.cy = -.1; const fig = g.fig = await friend('mochi', { res: 48 }); g.el = h('div.intro', {}, g.t = h('h1'), g.s = h('p')); root().append(g.el); if (!S.seen.v2) { g.had = h('div.had', {}, h('button', { type: 'button', on: { click: () => { audio.unlock(); audio.tap(); had(gift); } } }, '이미 하던 몽글팡이 있어요')); root().append(g.had); setTimeout(() => g.had.classList.add('in'), 2600); }
  w.cb = { land: (v) => { audio.land(9); haptic('heavy'); if (g.phase === 'wait') { g.phase = 'crush'; line('똑똑.', S.seen.v2 ? '이사 온 상자에서 소리가 나요' : '안에 누가 있는 것 같아요'); setTimeout(() => I === g && g.n === 0 && line('꾹!', '눌러서 부숴볼까요?'), 2200); } } }; w.load(77, ['#FFFDF8', '#FFE9E4', '#FFC9D6'], fig); useWorld(w); window.__route('intro', pointer); ready();
}
function line(a, b) { const g = I; g.t.textContent = a; g.s.textContent = b || ''; boing(g.el, 'pin'); }
function pointer(type, x, y) {
  const g = I, w = ballWorld(); if (!g || topLayer()) return; if (g.phase === 'pull') return pull(type, x, y); if (g.phase !== 'crush') return; const l = w.hit(x, y);
  if (type === 'down' && l) { g.held = { x, y }; w.hover(l); hit(l, 1); } else if (type === 'move' && g.held && l) { w.hover(l); if (Math.hypot(x - g.held.x, y - g.held.y) > 30) { g.held = { x, y }; hit(l, .8); } } else if (type !== 'move') { g.held = null; w.dent.t = 0; }
}
function hit(l, p) { const g = I, w = ballWorld(), r = w.press(l, p); if (!r) return; g.n++; audio.crack(r.fall > 2); audio.squish(1.2); haptic(r.fall ? 'pop' : 'mid'); if (g.n === 1) line('바삭!', '조금만 더요'); if (g.n === 3) line('바사삭…', '하얀 게 보여요'); if (r.open > .3) line('어?', '눈 뜨려고 해요'); if (r.open > .5) meet(); }
async function meet() {
  const g = I, w = ballWorld(), f = g.fig; g.phase = 'meet'; if (g.had) g.had.remove(); audio.crack(true); audio.play('shatter', { gain: .8 }); haptic('win'); w.burst([1, .9, .72]); g.el.classList.add('hide'); setTimeout(() => { audio.win(); audio.say('hi'); }, 240); await sleep(1100); w.state = 'show'; w.showS = 1.5; w.cy = -.62; audio.bgm('home'); f.setMood('idle');
  const nm = (g.gift && g.gift.n) || S.name; await dialog([['mochi', S.seen.v2 ? '푸하! 새 집으로 이사 왔다!' : '…어? 왔다. 진짜 왔다.'], ['mochi', '나는 모찌. 찹쌀떡이고, 몽글 하우스 집주인이야.'], ...(nm ? [['mochi', `너 ${nm} 맞지? 누가 네 얘기를 엄청 많이 했어.`]] : [['mochi', '너는 뭐라고 부르면 돼?']])], { skip: false, onLine: (i) => { f.express('happy', i ? 'smile' : 'open', 1); f.squish(-2); if (i === 1) f.wave(); } });
  if (nm) S.name = nm.slice(0, 12); else await askName(true); f.cheer(1.2); f.hop(4); audio.say('welcome'); await dialog([['mochi', M.you() ? '{you}! 이름도 말랑하네.' : '괜찮아, 천천히 알려줘도 돼.'], ['mochi', '우리 친해지는 방법은 하나야. 내 볼을 쭉 당겨봐.']], { skip: false }); g.phase = 'pull'; g.el.classList.remove('hide'); line('', '모찌 볼을 잡고 쭉 당겨보세요'); g.pt = setTimeout(() => finish(), 14000);
}
function pull(type, x, y) {
  const g = I, f = g.fig, k = 2.5 / view.W, cy = view.H * .4; if (type === 'down') { g.p = { x, y }; f.grab({ x: (x - view.W / 2) * k * .62, y: Math.max(.15, Math.min(.7, .45 - (y - cy) * k * .62)), z: .36 }, .27); f.pull(0, 0, 0, .12); audio.squish(1.2); haptic('light'); }
  else if (type === 'move' && g.p) { const dx = (x - g.p.x) * k, dy = -(y - g.p.y) * k, m = Math.hypot(dx, dy), s = m ? .85 * (1 - Math.exp(-m / .55)) / m : 1; f.pull(dx * s, dy * s, 0, 0); f.express(m > .4 ? 'squeeze' : 'wide', m > .4 ? 'wave' : 'o', .3); const q = Math.floor(m / .15); if (q !== g.q) { g.q = q; audio.squish(1.25 - m * .3); haptic('tick'); } } else if (g.p) { g.p = null; const m = f.release(); audio.boing(m * 5); haptic('mid'); if (m > .25) { ballWorld().spr.hearts(0, .4, 9, [1, .5, .66], 1.4, .26); setTimeout(finish, 500); } else { f.squish(-4); f.hop(2); line('', '옆으로 조금 더 쭈욱!'); } }
}
async function finish() {
  const g = I; if (!g || g.phase === 'end') return; clearTimeout(g.pt); g.phase = 'end'; g.fig.release(); g.el.classList.add('hide'); g.fig.express('happy', 'open', 2); g.fig.spin(); audio.say('hehe'); await dialog([['mochi', '으앙~ 늘어난다! 좋아, 이제 친구야.'], ['mochi', '우리 집 구경할래? 다들 왁스볼 안에서 자고 있어.']], { skip: false }); S.seen.intro = 1; if (!S.runs) S.guide = 1; S.ball.tix = (S.ball.tix || 0) + 1; save(true); const gift = g.gift; await goHome({ greet: false }); g.el.remove(); I = null;
  const { room, talk } = await import('./home.js'); if (gift) { await sleep(900); (await import('./letters.js')).receiveGift(gift, () => guide(talk, room)); } else setTimeout(() => guide(talk, room), 900);
}
async function guide(talk, room) { if (S.runs) return; await dialog([['mochi', '여기가 몽글 하우스야. 앞으로 우리가 살 집!'], ['mochi', '줄을 맞추면 별사탕이 나오고, 별사탕으로 친구들을 깨울 수 있어.'], ['mochi', '일단 딸기밭부터 같이 가보자!']], { onLine: () => room().pals[0]?.f.express('happy', 'open', .9) }); S.guide = 1; save(); (await import('./routes.js')).go('stage', '1-1'); }
