// 몽글 하우스: 여기가 집. 친구들이 살고, 모든 게 여기서 시작된다.
import { h, btn, rb, icon, card, sheet, toast, speak, count, boing, $, root, topLayer, ask } from './ui.js';
import { audio, haptic } from '../audio/audio.js';
import { S, save } from '../core/store.js';
import { view, useWorld } from '../gfx/view.js';
import { RoomWorld } from '../gfx/room3d.js';
import { applyTime, timeOfDay, TIMES } from '../gfx/env.js';
import { SPR } from '../gfx/fx.js';
import { FRIENDS, ORDER, SKILLS } from '../data/friends.js';
import { SHAPES } from '../gfx/shapes.js';
import { VOICE } from '../data/theme.js';
import { HELLO, RETURN } from '../data/season.js';
import * as M from '../game/meta.js';
import { pick, comma, clamp, josa, sleep, esc } from '../core/util.js';
import { openDeco, closeDeco, decoOpen } from './deco.js';
import { go } from './routes.js';

let R = null, H = null;
export const room = () => { if (!R) { R = new RoomWorld(); R.gl = view.gl; } return R; };
export const home = () => H;
export const timeName = () => { const t = new URLSearchParams(location.search).get('time'); return TIMES[t] ? t : timeOfDay(); };
export const fimg = (id, v = 0, cls = '') => `<img class="fi ${cls}" src="assets/img/f/${id}-${v}.webp" alt="" draggable="false">`;
export const skinOf = (id) => S.friends[id]?.skin || SHAPES[id].skin || 0;

export async function showHome({ greet = true } = {}) {
  const o = S.ball.open; if (o && o.n && S.friends[o.id] && !S.room.here.includes(o.id) && S.room.here.length < 6) S.room.here.push(o.id);
  const w = room(), t = timeName(); applyTime(t); w.time(t); w.lampOn = S.room.lamp !== 0; w.setLamp(); w.focus = null; w.edit = null; w.fk = 0;
  H = { w, el: null, say: null, who: null, t: 0, chat: 6, press: null, tm: t }; build(); w.cb = { frame }; useWorld(w); layout();
  w.dress(S.room.set, !H.first); hangPic(); const here = S.room.here.filter(id => S.friends[id]).slice(0, 6); await w.invite(here, Object.fromEntries(here.map(id => [id, skinOf(id)]))); if (w.cookie) w.cookie.visible = S.fortune !== M.today();
  audio.bgm(w.night ? 'night' : 'home'); audio.mood(0); refresh(); if (S.seen.intro && S.seenDay !== M.today() && (S.guide !== 1 || S.runs || S.born !== M.today())) (await import('./flow.js')).morning(); if (o) (await import('./flow.js')).missed(o); if (greet) setTimeout(() => H && hello(), 500);
}
// 벽의 네컷 액자: 앨범에서 고른 한 장, 고르지 않았으면 가장 최근 한 장
export const hung = () => S.strips.find(s => s.h) || S.strips[0] || null;
let pic = null;
export function hangPic() {
  const s = hung(), w = room(), j = s && s.j; if (pic === j) return; pic = j; if (!j) { w.setPhoto(null); return; }
  const im = new Image(); im.onload = () => { if (pic !== j) return; const c = document.createElement('canvas'), W = c.width = 256, T = c.height = 758, g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#FFFBF5'; g.fillRect(0, 0, W, T); const k = im.width / im.height;
    if (k < .5) { const hh = W / k; g.drawImage(im, 0, (T - hh) / 2, W, hh); }
    else { const q = im.width / 1200, w1 = 531, h1 = 664, ww = 230, hh = ww * h1 / w1, x = (W - ww) / 2; [[54, 54], [615, 748]].forEach(([a, b], i) => g.drawImage(im, a * q, b * q, w1 * q, h1 * q, x, x + i * (hh + 11), ww, hh)); g.fillStyle = '#4A2F3C'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '400 46px "Bagel Fat One",NSR,sans-serif'; g.fillText('몽글네컷', W / 2, 685); g.fillStyle = '#8A4A62'; g.font = '700 38px Gaegu,NSR,cursive'; g.fillText(s.d.replace(/-/g, '.'), W / 2, 726); }
    w.setPhoto(c); }; im.src = j;
}
export function leaveHome() { if (!H) return; H.off?.(); H.el.remove(); H.say.remove(); H.tags?.forEach(t => t.el.remove()); R.cb = {}; closeDeco(true); H = null; }

function build() {
  const e = H.el = h('div.home'); H.candy = h('b', {}, comma(S.candy)); H.candy._n = S.candy; const run = S.run.classic, cur = M.current();
  const tab = (ic, name, fn, key) => { const b = h('button.tab' + (key === 'ball' ? '.big' : ''), { type: 'button', html: icon(ic) + `<span>${name}</span>`, on: { click: () => { audio.unlock(); audio.tap(); haptic('light'); boing(b); fn(); } } }); b.dataset.k = key; return b; };
  const mode = (cls, ic, name, sub, fn) => { const b = btn('mode ' + cls, `${ic ? icon(ic) : `<img class="peek" src="assets/img/f/${S.partner}-1.webp" alt="">`}<b>${name}</b><small>${sub}</small>`, fn, name); return b; };
  e.append(
    h('div.htop', {}, h('button.pill', { type: 'button', html: icon('candy'), on: { click: () => { audio.tap(); toast('퍼즐, 미션, 출석으로 모아요', 'candy'); } } }, H.candy), h('button.pill.strk', { type: 'button', html: `${icon('calendar')}<b>${S.streak.n}일</b>`, on: { click: () => { audio.tap(); go('attend'); } } }), h('div.grow'), rb('gear', () => go('settings'), '설정')),
    H.nm = h('div.hname'),
    h('div.fabs', {}, H.fm = fab('mission', '미션', () => go('mission')), H.fl = fab('mail', '편지', () => go('mail'))),
    h('div.hbot', {}, h('div.modes', {}, mode('mint', 'map', '여행', M.starsOf('6-10') ? `별 ${M.totalStars()}개` : cur.label, () => go('journey')), mode('pink main', '', run ? '이어하기' : '퍼즐 하기', run ? '하던 판이 있어요' : S.best ? `${icon('crown')}${comma(S.best)}` : '첫 판 어때요?', () => go('classic')), mode('butter', 'star', '오늘의 몽글', dailySub(), () => go('daily'))),
      h('nav.tabs', {}, tab('sofa', '꾸미기', () => deco(), 'deco'), tab('book', '도감', () => go('book'), 'book'), tab('ball', '왁뿌볼', () => go('gacha'), 'ball'), tab('camera', '네컷', () => go('photo'), 'photo'), tab('diary', '다이어리', () => go('diary'), 'diary'))));
  H.say = h('div.say.up'); root().prepend(e, H.say); H.off = M.onNews((n) => { if (n.t === 'candy' && H) { count(H.candy, S.candy, 500); boing(H.candy.parentElement, 'bump'); } if (H) setTimeout(refresh, 30); });
}
const dailySub = () => { const d = M.dailyOf(M.today()); return d ? `<i class="ds" aria-label="별 ${d.k}개">${[1, 2, 3].map(i => icon('starI', i > d.k ? 'no' : '')).join('')}</i>` : S.run.daily && S.run.daily.day === M.today() ? '이어하기' : '오늘의 30조각'; };
function fab(ic, name, fn) { const b = h('button.fab', { type: 'button', html: icon(ic) + `<span>${name}</span>`, on: { click: () => { audio.unlock(); audio.tap(); haptic('light'); boing(b); fn(); } } }); return b; }
const nameTag = () => { const dd = M.dday(), k = M.you() + '|' + dd; if (H.nmk === k) return; H.nmk = k; H.nm.innerHTML = ''; H.nm.append(h('h1', {}, M.you() ? `${M.you()}의 몽글 하우스` : '몽글 하우스')); if (dd > 0) H.nm.append(h('button.chip.dd', { type: 'button', html: icon('heart') + `${esc(josa(S.gift.f || '우리', '과/와'))} 함께 ${comma(dd)}일`, on: { click: () => { audio.tap(); go('mail'); } } })); };
export function refresh() {
  const sk = H && H.el.querySelector('.strk b'), days = S.streak.n + '일'; if (sk && sk.textContent !== days) { sk.textContent = days; boing(sk.parentElement, 'bump'); }
  if (!H) return; nameTag(); const n = M.claimable(), u = M.unread(), l = M.missions(); H.fm.classList.toggle('dot', n > 0); $('span', H.fm).textContent = l.every(q => q.got) ? '미션 끝' : `미션 ${l.filter(q => q.done).length}/3`; H.fl.classList.toggle('dot', u > 0);
  const b = $('[data-k=ball]', H.el); b.classList.toggle('dot', M.canDraw()); R.ready = M.canDraw(); $('[data-k=diary]', H.el).classList.toggle('dot', !S.mood[M.today()]); H.candy.textContent = comma(S.candy); H.candy._n = S.candy;
}
export function layout() { if (!H) return; const b = $('.hbot', H.el).offsetHeight; R.free = decoOpen() ? { t: view.safe.t + 64, b: decoOpen().offsetHeight - 6 } : H.who ? R.free : { t: view.safe.t + (view.H < 700 ? 74 : 92), b: b + 4 }; if (!R.fr) R.fr = { ...R.free }; }

// ---------- 말 걸기 ----------
function hello() { const w = R, p = w.pals.find(q => q.id === 'mochi') || w.pals[0]; if (!p) return; const gap = H.gap || 0; talk(p, H.line || (gap > 2 ? pick(RETURN) : pick(HELLO[w.night ? 'night' : H.tm])), 3200); p.f.wave(); audio.say(gap > 2 ? 'welcome' : 'hi'); }
export function talk(p, text, hold = 2600) { if (!H || !p) return; H.speaker = p; H.say.style.maxWidth = '210px'; speak(H.say, M.fill(text), VOICE[p.id] || 1, hold); p.f.express('happy', 'open', .7); }
function frame(dt) {
  if (!H) return; const w = R, p = H.speaker; if (p && H.say.classList.contains('in')) { const [x, y] = w.headOf(p), bw = H.say.offsetWidth, menu = !H.who && y - H.say.offsetHeight - 12 < view.safe.t + 196 ? 84 : 10; H.say.style.left = clamp(x - 34, 10, Math.max(10, view.W - bw - menu)) + 'px'; H.say.style.bottom = view.H - y + 12 + 'px'; }
  if (!H.who && !topLayer() && !decoOpen()) { H.chat -= dt; if (H.chat < 0) { H.chat = 11 + Math.random() * 10; const q = pick(w.pals.filter(q => !q.sleep)); if (q) talk(q, pick(FRIENDS[q.id].L), 2800); } }
  if (H.who && H.press && H.press.pal) { const f = H.press.pal.f; if (!H.press.moved && performance.now() - H.press.t > 160 && !H.press.dent) { H.press.dent = 1; f.pull(0, 0, 0, .16); f.express('squeeze', 'wave', .6); audio.squish(.9); haptic('tick'); } }
}

// ---------- 손끝 ----------
export function pointer(type, x, y) {
  if (!H || topLayer()) return; const w = R;
  if (type === 'down') { const hit = w.hitPal(x, y); H.press = { x, y, t: performance.now(), pal: hit && !decoOpen() ? hit.p : null, w: hit && hit.w, yaw: w.yawT, pit: w.pitT, rub: 0, dir: 0, lx: x }; if (H.press.pal) { const p = hit.p, l = w.local(p, hit.w); p.f.grab(l, .24); H.press.k = worldPerPx(hit.w); audio.squish(1.4); } return; }
  const g = H.press; if (!g) return;
  if (type === 'move') {
    const dx = x - g.x, dy = y - g.y; if (Math.hypot(dx, dy) > 7) g.moved = true; if (!g.moved) return;
    if (g.pal) { const p = g.pal, f = p.f, k = g.k / 1.14, a = p.yaw, m = Math.hypot(dx, dy) * k, soft = m > 0 ? .85 * (1 - Math.exp(-m / .55)) / m : 1, wx = dx * k * soft, wy = -dy * k * soft; f.pull(wx * Math.cos(a), wy, wx * Math.sin(a), 0); f.express(m > .5 ? 'squeeze' : 'wide', m > .5 ? 'wave' : 'o', .4); const st = Math.floor(m / .16); if (st !== g.st) { g.st = st; audio.squish(1.3 - Math.min(.6, m * .5)); haptic('tick'); }
      const d = Math.sign(x - g.lx); if (Math.abs(x - g.lx) > 9) { if (d !== g.dir && g.dir) { g.rub++; if (g.rub % 3 === 0) stroke(p); } g.dir = d; g.lx = x; } }
    else { w.yawT = clamp(g.yaw - dx * .0042, -.62, .62); w.pitT = clamp(g.pit + dy * .003, -.2, .34); } return;
  }
  H.press = null; if (g.pal) { const m = g.pal.f.release(); if (m > .22) { audio.boing(m * 4); haptic('mid'); g.pal.f.express('swirl', 'wave', .7); if (m > .55) R.spr.sparkle(g.pal.x, g.pal.y + .7, 6, .7, [1, .9, .6], g.pal.z + .7); if (H.who) love(g.pal, .5); } else if (!g.moved || m < .06) tapPal(g.pal); }
  else { w.yawT = 0; w.pitT = 0; if (!g.moved && type === 'up') tapRoom(x, y); }
}
const worldPerPx = (p) => { const c = R.camera, d = c.position.distanceTo(p); return 2 * d * Math.tan(c.fov * Math.PI / 360) / view.H; };
function tapPal(p) { audio.pop?.(2, 5, 1); haptic('light'); p.f.squish(-5); if (!H.who) { focus(p); return; } const n = H.taps = (H.taps || 0) + 1; p.f.express(...pick([['happy', 'open'], ['happy', 'cat'], ['wide', 'o'], ['heart', 'smile'], ['happy', 'tongue']]), .9); p.f.hop(2 + Math.random()); audio.say(pick(['hehe', 'ouch', 'hi', 'ok', 'malang'])); if (n % 3 === 1) talk(p, pick(FRIENDS[p.id].P), 1700); love(p, .35); }
function stroke(p) { p.f.express('happy', 'cat', 1); R.spr.hearts(p.x, p.y + 1.15, 2, [1, .5, .66], p.z + .5, .16); audio.tone?.(72 + Math.random() * 7, { g: .04, d: .2, wet: .3 }); haptic('light'); love(p, .5); }
function love(p, chance) { if (Math.random() > chance) return; const n = M.pet(p.id); if (n) { R.spr.hearts(p.x, p.y + 1.2, 3, [1, .45, .62], p.z + .5, .2); if (H.who === p) bondUi(); } }
function tapRoom(x, y) {
  const w = R, k = w.hitItem(x, y); if (H.who) { unfocus(); return; } if (decoOpen()) return; if (!k) return; if (k === 'machine') { audio.tap(); haptic('light'); go('gacha'); return; } if (k === 'cookie') { audio.tap(); go('fortune'); return; }
  const it = w.items[k]; it.nudge = it.nudge || new it_spring(); it.nudge.kick(9); haptic('light'); const near = w.pals.find(q => !q.sleep);
  if (k === 'lamp') { S.room.lamp = w.toggleLamp() ? 1 : 0; save(); audio.tick(); if (!w.night) toast('밤이 되면 켜져요', 'moon'); } else if (it.def.id === 'toy_lp') { S.opt.bgm = S.opt.bgm ? 0 : 1; audio.apply(); save(); toast(S.opt.bgm ? '음악을 틀었어요' : '음악을 껐어요', S.opt.bgm ? 'sound' : 'mute'); } else if (it.def.clock) { const d = new Date(); audio.tick(); near && talk(near, `지금 ${d.getHours() % 12 || 12}시 ${d.getMinutes()}분이야. ${d.getHours() >= 23 || d.getHours() < 5 ? '슬슬 자야지?' : '시간 진짜 잘 간다.'}`); } else if (k === 'window') { audio.noise(.6, { f: 500, g: .05 }); near && talk(near, pick(['창밖 구경하는 거 좋아해.', w.gu.uSeason.value === 4 ? '눈 온다! 우리 나가지 말자.' : '바람 냄새 좋다.', '오늘 하늘 색깔 예쁘다.'])); } else if (it.def.photo) { audio.paper(); go(hung() ? 'pic' : 'photo'); } else { audio.squish(1); if (k === 'toy') audio.boing(2); }
}
class it_spring { constructor() { this.x = 0; this.v = 0; } kick(v) { this.v += v; } step(dt) { this.v += (-220 * this.x - 9 * this.v) * dt; this.x += this.v * dt; return this.x; } }

// ---------- 친구와 단둘이 ----------
export function focus(p) {
  if (H.who === p) return; if (H.who) unfocus(true); H.who = p; H.taps = 0; p.path = null; R.look(p); R.fo = Math.min(118, view.H * .135); R.clearFor(p); H.el.classList.add('away'); audio.open(); const F = FRIENDS[p.id], f = S.friends[p.id];
  const e = H.fp = h('div.fpanel.on', {}, h('div.fphead', {}, h('div.grow', {}, h('h2', {}, F.name, h('small', {}, F.kind)), h('p', {}, `${F.job} · ${F.mbti}`)), S.partner === p.id ? h('span.chip.mate', { html: icon('heart') + '내 짝꿍' }) : btn('btn sm', '짝꿍 하기', () => { S.partner = p.id; save(); p.f.cheer(1.4); p.f.hop(4); audio.say('ok'); audio.win(); talk(p, '같이 가자! 퍼즐할 때 옆에 있을게.'); R.spr.hearts(p.x, 1.2, 9, [1, .5, .66], p.z + .5, .24); reopen(p); })),
    H.bd = h('div.bond'), h('div.fpbtn', {}, act('cookie', '간식', `${M.SNACK}`, () => feed(p)), act('book', '프로필', '', () => go('profile', p.id)), act('mail', '편지', '', () => go('mail')), f.skins.length ? act('hanger', '옷장', '', () => wardrobe(p)) : null));
  root().append(e); H.bk = rb('back', () => unfocus(), '돌아가기'); H.bk.classList.add('bk'); root().append(H.bk); requestAnimationFrame(() => requestAnimationFrame(() => { e.classList.add('in'); H?.bk?.classList.add('in'); })); bondUi(); setTimeout(() => H && H.who === p && talk(p, pick(F.L), 2800), 420);
  if (!S.seen.pull) { S.seen.pull = 1; save(); setTimeout(() => H && H.who === p && toast('쭉 잡아당기고, 문지르고, 콕 눌러보세요', 'heart'), 1500); }
}
const act = (ic, name, cost, fn) => btn('fact', `${icon(ic)}<b>${name}</b>${cost ? `<em>${icon('candy')}${cost}</em>` : ''}`, fn, name);
function reopen(p) { const e = H.fp; H.who = null; e.remove(); H.bk.remove(); focus(p); }
export function unfocus(now) { if (!H || !H.who) return; H.who = null; R.look(null); H.el.classList.remove('away'); H.fp.classList.remove('in'); H.bk.classList.remove('in'); const a = H.fp, b = H.bk; setTimeout(() => { a.remove(); b.remove(); }, now ? 0 : 320); H.say.classList.remove('in'); if (!now) { audio.back(); refresh(); } }
function bondUi() { const p = H.who; if (!p) return; const b = M.bond(p.id); H.bd.innerHTML = `<div class="hh">${[1, 2, 3, 4, 5].map(i => icon(i <= b.lv ? 'heart' : 'heartLine')).join('')}<span>${M.BOND[b.lv - 1]}</span></div><div class="bar"><i style="width:${Math.max(4, b.k * 100)}%"></i></div><small>${b.lv >= 5 ? '더 친해질 수 없을 만큼 친해요' : NEXT[b.lv]}</small>`; }
const NEXT = { 1: '조금 더 친해지면 편지를 받아요', 2: '다음엔 보송보송 플로킹 옷이 열려요', 3: '다음엔 속마음 편지가 와요', 4: '다음엔 반짝 펄 옷과 반짝씰을 받아요' };
async function feed(p) {
  const r = M.snack(p.id); if (r.full) { talk(p, '오늘은 배불러. 내일 또 줘!'); p.f.express('happy', 'drool', 1.2); return; } if (r.poor) { toast('별사탕이 조금 모자라요', 'candy'); audio.nope(); return; }
  const f = p.f; R.bits.fly?.(p.x + .9, p.y + 1.9, [p.x, p.y + .5], 1); f.look(.5, .8); f.express('wide', 'open', .6); audio.candy(2); await sleep(430); if (!H || H.who !== p) return; f.look(0, 0); f.express('happy', 'chew', 1.8); audio.say('yum'); haptic('mid'); for (let i = 0; i < 4; i++) setTimeout(() => { f.squish(-2.4); audio.squish(1.5); }, i * 240); await sleep(1100); if (!H) return; R.spr.hearts(p.x, p.y + 1.2, 6, [1, .5, .66], p.z + .5, .22); talk(p, pick(['맛있다! 한 입만 더…', `${FRIENDS[p.id].like} 다음으로 좋아.`, '냠. 고마워!', '이 맛에 산다.'])); bondUi();
}
function wardrobe(p) { const f = S.friends[p.id], L = card([h('h2', {}, `${FRIENDS[p.id].name}의 옷장`), h('p', {}, '같은 친구, 다른 촉감'), h('div.skins', {}, [0, 1, 2].map(s => { const ok = s === 0 || f.skins.includes(s); return btn('skin' + (f.skin === s ? ' on2' : ''), `<i class="sk${s}"></i><b>${['말랑', '플로킹', '펄'][s]}</b>${ok ? '' : `<small>${icon('lock')}친밀도 ${s === 1 ? 3 : 5}</small>`}`, () => { if (!ok) { audio.nope(); return; } f.skin = s; p.f.skin = s || SHAPES[p.id].skin || 0; p.f.spin(); p.f.hop(3); save(); audio.secret(); L.close(); R.spr.sparkle(p.x, .8, 14, .9, [1, .92, .7], p.z + .6); }); }))], { soft: true }); }

// ---------- 꾸미기 ----------
export function deco(slot) { if (H.who) unfocus(true); H.el.classList.add('away'); openDeco(R, slot, () => { H.el.classList.remove('away'); layout(); refresh(); const p = pick(R.pals.filter(q => !q.sleep)); p && talk(p, pick(['우와, 우리 집 예뻐졌다!', '여기 내 자리 찜!', '인테리어 감각 뭐야?', '이사 온 기분이야.'])); }); layout(); }
export async function syncPals() { const here = S.room.here.filter(id => S.friends[id]); await R.invite(here, Object.fromEntries(here.map(id => [id, skinOf(id)]))); }
