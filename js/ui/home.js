// 몽글 하우스: 여기가 집. 친구들이 살고, 모든 게 여기서 시작된다.
import { h, btn, rb, icon, card, toast, speak, count, boing, $, root, topLayer } from './ui.js';
import { audio, haptic } from '../audio/audio.js';
import { S, save } from '../core/store.js';
import { view, useWorld, prepare } from '../gfx/view.js';
import { RoomWorld } from '../gfx/room3d.js';
import { applyTime, timeOfDay, TIMES } from '../gfx/env.js';
import { FRIENDS, ORDER } from '../data/friends.js';
import { SHAPES } from '../gfx/shapes.js';
import { VOICE } from '../data/theme.js';
import { HELLO, RETURN } from '../data/season.js';
import * as M from '../game/meta.js';
import { pick, comma, clamp, josa, sleep, esc } from '../core/util.js';
import { openDeco, closeDeco, decoOpen } from './deco.js';
import { go } from './routes.js';
import { Hand } from './hand.js';
import { FEEL } from '../gfx/feel.js';

let R = null, H = null;
export const room = () => { if (!R) { R = new RoomWorld(); R.gl = view.gl; } return R; };
export const home = () => H;
export const timeName = () => { const t = new URLSearchParams(location.search).get('time'); return TIMES[t] ? t : timeOfDay(); };
export const fimg = (id, v = 0, cls = '') => `<img class="fi ${cls}" src="assets/img/f/${id}-${v}.webp" alt="" draggable="false">`;
// 옷장 번호(0 말랑, 1 플로킹, 2 펄) → 재질 번호(0 말랑, 1 젤리, 2 플로킹, 3 펄)
export const skinOf = (id) => [SHAPES[id].skin || 0, 2, 3][S.friends[id]?.skin || 0];

export async function showHome({ greet = true } = {}) {
  const o = S.ball.open; if (o && o.n && S.friends[o.id] && !S.room.here.includes(o.id) && S.room.here.length < 6) S.room.here.push(o.id);
  const w = room(), t = timeName(); applyTime(t); w.time(t); w.lampOn = S.room.lamp !== 0; w.setLamp(); w.focus = null; w.edit = null; w.fk = 0;
  H = { w, el: null, say: null, who: null, t: 0, chat: 6, press: null, tm: t }; build(); w.cb = { frame, poster: hangPoster, land: (p, v) => { audio.land(8 - v * .5); haptic('mid'); p.f.express('happy', 'open', .9); R.spr.sparkle(p.x, p.y + .15, 5, .75, [1, 1, 1], p.z + .5); } }; view.tick.add(tick); useWorld(w); applyTime(t); layout();
  // 처음 켤 때: 셰이더가 다 만들어지면 바로 문을 연다. 가구와 친구는 오는 대로 뿅뿅 나타난다
  const me = H, first = !w.hot, hot = first && w.warm(prepare); if (first) view.wait = true;
  w.dress(S.room.set, !first); hangPic(); const here = S.room.here.filter(id => S.friends[id]).slice(0, 6), come = w.invite(here, Object.fromEntries(here.map(id => [id, skinOf(id)]))).catch((e) => console.error(e));
  audio.bgm(w.night ? 'night' : 'home'); audio.mood(0); refresh();
  try { if (first) await Promise.race([hot, sleep(2500)]); await Promise.race([come, sleep(first ? 260 : 900)]); } finally { view.wait = false; }
  come.then(async () => { if (H !== me) return; if (S.seen.intro && S.seenDay !== M.today() && (S.guide !== 1 || S.runs || S.born !== M.today())) (await import('./flow.js')).morning(); if (o) (await import('./flow.js')).missed(o); if (greet) setTimeout(() => H === me && hello(), first ? 900 : 500); });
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
// 디저트 도감 포스터: 최근에 만난 친구 여섯이 그려진다
let six = null;
async function hangPoster() {
  const ids = ORDER.filter(id => S.friends[id]).sort((a, b) => S.friends[b].got < S.friends[a].got ? -1 : S.friends[b].got > S.friends[a].got ? 1 : 0).slice(0, 6), key = ids.join(); if (six === key) return; six = key;
  const ims = await Promise.all(ids.map(id => new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = `assets/img/f/${id}-0.webp`; }))); if (six !== key) return;
  const { poster } = await import('./mini.js'); room().setPhoto(poster(ims), 'posterTex');
}
export function leaveHome() { if (!H) return; view.tick.delete(tick); HD?.drop(); H.off?.(); H.el.remove(); H.say.remove(); H.tags?.forEach(t => t.el.remove()); R.cb = {}; closeDeco(true); H = null; }

function build() {
  const e = H.el = h('div.home'); H.candy = h('b', {}, comma(S.candy)); H.candy._n = S.candy; const run = S.run.classic, cur = M.current();
  const tab = (ic, name, fn, key) => { const b = h('button.tab' + (key === 'ball' ? '.big' : ''), { type: 'button', html: icon(ic) + `<span>${name}</span>`, on: { click: () => { audio.unlock(); audio.tap(); haptic('light'); boing(b); fn(); } } }); b.dataset.k = key; return b; };
  const mode = (cls, ic, name, sub, fn) => { const b = btn('mode ' + cls, `${ic ? icon(ic) : `<img class="peek" src="assets/img/f/${S.partner}-1.webp" alt="">`}<b>${name}</b><small>${sub}</small>`, fn, name); return b; };
  e.append(
    h('div.htop', {}, h('button.pill', { type: 'button', html: icon('candy'), on: { click: () => { audio.tap(); toast('퍼즐, 미션, 출석으로 모아요', 'candy'); } } }, H.candy), h('button.pill.strk', { type: 'button', html: `${icon('calendar')}<b>${S.streak.n}일</b>`, on: { click: () => { audio.tap(); go('attend'); } } }), h('div.grow'), rb('gear', () => go('settings'), '설정')),
    H.nm = h('div.hname'),
    h('div.fabs', {}, H.fm = fab('mission', '미션', () => go('mission')), H.fl = fab('mail', '편지', () => go('mail'))),
    h('div.hbot', {}, h('div.modes', {}, mode('mint', 'map', '여행', M.starsOf('6-10') ? `별 ${M.totalStars()}개` : cur.label, () => go('journey')), mode('pink main', '', run ? '이어하기' : '퍼즐 하기', run ? '하던 판 그대로' : S.best ? `${icon('crown')}${S.best < 1e6 ? comma(S.best) : comma(Math.floor(S.best / 1e4)) + '만'}` : '첫 판 어때요?', () => go('classic')), mode('butter', 'star', '오늘의 몽글', dailySub(), () => go('daily'))),
      h('nav.tabs', {}, tab('sofa', '꾸미기', () => deco(), 'deco'), tab('book', '도감', () => go('book'), 'book'), tab('ball', '왁뿌볼', () => go('gacha'), 'ball'), tab('camera', '네컷', () => go('photo'), 'photo'), tab('diary', '다이어리', () => go('diary'), 'diary'))));
  H.say = h('div.say.up'); root().prepend(e, H.say); H.off = M.onNews((n) => { if (n.t === 'candy' && H) { count(H.candy, S.candy, 500); boing(H.candy.parentElement, 'bump'); } if (H) setTimeout(refresh, 30); });
}
const dailySub = () => { const d = M.dailyOf(M.today()); return d ? `<i class="ds" aria-label="별 ${d.k}개">${[1, 2, 3].map(i => icon('starI', i > d.k ? 'no' : '')).join('')}</i>` : S.run.daily && S.run.daily.day === M.today() ? '이어하기' : '오늘의 30조각'; };
function fab(ic, name, fn) { const b = h('button.fab', { type: 'button', html: icon(ic) + `<span>${name}</span>`, on: { click: () => { audio.unlock(); audio.tap(); haptic('light'); boing(b); fn(); } } }); return b; }
const nameTag = () => { const dd = M.dday(), k = M.you() + '|' + dd; if (H.nmk === k) return; H.nmk = k; H.nm.innerHTML = ''; H.nm.append(h('h1', {}, M.you() ? `${M.you()}의 몽글 하우스` : '몽글 하우스')); if (dd > 0) H.nm.append(h('button.chip.dd', { type: 'button', html: icon('heart') + `${esc(josa(S.gift.f || '우리', '과/와'))} 함께 ${comma(dd)}일`, on: { click: () => { audio.tap(); go('mail'); } } })); };
export function refresh() {
  const sk = H && H.el.querySelector('.strk b'), days = S.streak.n + '일'; if (sk && sk.textContent !== days) { sk.textContent = days; boing(sk.parentElement, 'bump'); }
  if (!H) return; nameTag(); const n = M.claimable(), u = M.unread(), l = M.missions(); H.fm.classList.toggle('dot', n > 0); $('span', H.fm).textContent = l.every(q => q.got) ? '미션 끝' : `미션 ${l.filter(q => q.done).length}/3`; H.fl.classList.toggle('dot', u > 0);
  const b = $('[data-k=ball]', H.el); b.classList.toggle('dot', M.canDraw()); R.ready = M.canDraw(); R.treat = S.fortune !== M.today(); $('[data-k=diary]', H.el).classList.toggle('dot', !S.mood[M.today()]); H.candy.textContent = comma(S.candy); H.candy._n = S.candy;
}
export function layout() { if (!H) return; const b = $('.hbot', H.el).offsetHeight; R.free = decoOpen() ? { t: view.safe.t + 64, b: decoOpen().offsetHeight - 6 } : H.who ? R.free : { t: view.safe.t + (view.H < 700 ? 91 : 98), b: b + 4 }; if (!R.fr) R.fr = { ...R.free }; }

// ---------- 말 걸기 ----------
function hello() { const w = R, p = w.pals.find(q => q.id === 'mochi') || w.pals[0]; if (!p) return; const gap = H.gap || 0; talk(p, H.line || (gap > 2 ? pick(RETURN) : pick(HELLO[w.night ? 'night' : H.tm])), 3200); p.f.wave(); audio.say(gap > 2 ? 'welcome' : 'hi'); }
const covers = (p) => { if (H.who) return false; const [x, y] = R.headOf(p), l = clamp(x - 34, 10, view.W - 220) - 14, foot = R.screen(p.x, p.y, p.z + .5)[1]; return foot + 92 < view.H - R.free.b + 30 && R.pals.some(q => { if (q === p) return false; const [a, b] = R.screen(q.x, q.y + q.f.H * .62, q.z); return a > l && a < l + 238 && b > y - 100 && b < y + 4; }); };
export function talk(p, text, hold = 2600) { if (!H || !p) return; H.speaker = p; H.low = covers(p); H.say.classList.toggle('dn', H.low); H.say.style.maxWidth = '210px'; speak(H.say, M.fill(text), VOICE[p.id] || 1, hold); p.f.express('happy', 'open', .7); }
function frame(dt) {
  if (!H) return; const w = R, p = H.speaker; if (p && H.say.classList.contains('in')) { const [x, y] = w.headOf(p), bw = H.say.offsetWidth, menu = !H.who && y - H.say.offsetHeight - 12 < view.safe.t + 196 ? 84 : 10; H.say.style.left = clamp(x - 34, 10, Math.max(10, view.W - bw - menu)) + 'px'; H.say.style.bottom = (H.low ? view.H - w.screen(p.x, p.y, p.z + .5)[1] - 16 - H.say.offsetHeight : Math.min(view.H - y + 12, view.H - view.safe.t - 10 - H.say.offsetHeight)) + 'px'; }
  if (!H.who && !topLayer() && !decoOpen()) { H.chat -= dt; if (H.chat < 0) { H.chat = 11 + Math.random() * 10; const q = pick(w.pals.filter(q => !q.sleep)); if (q) talk(q, pick(FRIENDS[q.id].L), 2800); } }
}

// ---------- 손끝 ----------
// 친구를 만지는 건 손가락 엔진(hand.js)이 하고, 여기서는 그때마다 생기는 일만 정한다
let HD = null; const hand = () => HD || (HD = new Hand({
  world: () => R, figs: () => decoOpen() ? [] : R.pals.map(p => p.f), high: .75,
  down: (f) => { const p = R.pal(f); if (p && p.sleep && H.who === p) p.sleep = false; }, tap: (f) => tapPal(R.pal(f)), stroke: (f, t) => stroke(R.pal(f), t),
  let: (f, m) => { const p = R.pal(f); if (m > .5) R.spr.sparkle(p.x, p.y + .7, 6, .7, [1, .9, .6], p.z + .7); if (H.who) love(p, .5); },
  lift: (f) => R.lift(R.pal(f)), carry: (f, w, t, e) => H.who ? null : R.carry(R.pal(f), w, t.a, e), drop: (f) => { const p = R.pal(f); R.settle(p); if (H.who === p) p.wait = 1e9; },
}));
const tick = (dt) => HD && HD.update(dt);
export function pointer(type, x, y, touch, id = 0) {
  if (!H || topLayer()) { HD && HD.busy && HD.drop(); return; } const w = R;
  if (type === 'down') { if (hand().down(id, x, y) || id) return; H.press = { x, y, yaw: w.yawT, pit: w.pitT }; return; }
  if (type === 'move') { if (hand().move(id, x, y)) return; const g = H.press; if (!g || id) return; const dx = x - g.x, dy = y - g.y; if (Math.hypot(dx, dy) > 7) g.moved = true; if (g.moved) { w.yawT = clamp(g.yaw - dx * .0042, -.62, .62); w.pitT = clamp(g.pit + dy * .003, -.2, .34); } return; }
  if (hand().up(id, type === 'cancel') || id) return; const g = H.press; H.press = null; if (!g) return; w.yawT = 0; w.pitT = 0; if (!g.moved && type === 'up') tapRoom(x, y);
}
pointer.multi = true;   // 두 손가락으로 양쪽 볼을 꼬집을 수 있다
function tapPal(p) { audio.pop?.(2, 5, 1); if (!H.who) { focus(p); return; } const n = H.taps = (H.taps || 0) + 1; p.f.express(...pick([['happy', 'open'], ['happy', 'cat'], ['wide', 'o'], ['heart', 'smile'], ['happy', 'tongue']]), .9); p.f.hop(2 + Math.random()); audio.say(pick(['hehe', 'ouch', 'hi', 'ok', 'malang'])); if (n % 3 === 1) talk(p, pick(FRIENDS[p.id].P), 1700); love(p, .35); }
function stroke(p, t) { p.f.express('happy', 'cat', 1); if (t.rub % 4 === 3) p.f.flutter(); R.spr.hearts(p.x, p.y + 1.15, 2, [1, .5, .66], p.z + .5, .16); audio.tone?.(72 + Math.random() * 7, { g: .04, d: .2, wet: .3 }); haptic('light'); love(p, .5); }
function love(p, chance) { if (Math.random() > chance) return; const n = M.pet(p.id); if (n) { R.spr.hearts(p.x, p.y + 1.2, 3, [1, .45, .62], p.z + .5, .2); if (H.who === p) bondUi(); } }
function tapRoom(x, y) {
  const w = R, k = w.hitItem(x, y); if (H.who) { unfocus(); return; } if (decoOpen()) return; if (!k) return; if (k === 'machine') { audio.tap(); haptic('light'); go('gacha'); return; } if (k === 'cookie') { audio.tap(); go('fortune'); return; }
  const it = w.items[k]; it.nudge = it.nudge || new it_spring(); it.nudge.kick(9); haptic('light'); const near = w.pals.find(q => !q.sleep);
  if (k === 'lamp') { S.room.lamp = w.toggleLamp() ? 1 : 0; save(); audio.tick(); if (!w.night) toast('밤이 되면 켜져요', 'moon'); } else if (it.def.id === 'toy_lp') { S.opt.bgm = S.opt.bgm ? 0 : 1; audio.apply(); save(); toast(S.opt.bgm ? '음악을 틀었어요' : '음악을 껐어요', S.opt.bgm ? 'sound' : 'mute'); } else if (it.def.clock) { const d = new Date(); audio.tick(); near && talk(near, `지금 ${d.getHours() % 12 || 12}시 ${d.getMinutes()}분이야. ${d.getHours() >= 23 || d.getHours() < 5 ? '슬슬 자야지?' : '시간 진짜 잘 간다.'}`); } else if (k === 'window') { audio.noise(.6, { f: 500, g: .05 }); near && talk(near, pick(['창밖 구경하는 거 좋아해.', w.gu.uSeason.value === 4 ? '눈 온다! 우리 나가지 말자.' : '바람 냄새 좋다.', '오늘 하늘 색깔 예쁘다.'])); } else if (it.def.photo) { audio.paper(); go(it.def.poster ? 'book' : hung() ? 'pic' : 'photo'); } else { audio.squish(1); if (k === 'toy') audio.boing(2); }
}
class it_spring { constructor() { this.x = 0; this.v = 0; } kick(v) { this.v += v; } step(dt) { this.v += (-220 * this.x - 9 * this.v) * dt; this.x += this.v * dt; return this.x; } }

// ---------- 친구와 단둘이 ----------
export function focus(p) {
  if (H.who === p) return; if (H.who) unfocus(true); H.who = p; H.taps = 0; p.path = null; R.look(p); R.fo = Math.min(118, view.H * .135); R.clearFor(p); H.el.classList.add('away'); audio.open(); const F = FRIENDS[p.id], f = S.friends[p.id];
  const e = H.fp = h('div.fpanel.on', {}, h('div.fphead', {}, h('div.grow', {}, h('h2', {}, F.name, h('small', {}, F.kind)), h('p', {}, `${F.job} · ${F.mbti}`), h('p.feel', { html: `<b>${FEEL[SHAPES[p.id].feel].name}</b>${FEEL[SHAPES[p.id].feel].text}` })), S.partner === p.id ? h('span.chip.mate', { html: icon('heart') + '내 짝꿍' }) : btn('btn sm', '짝꿍 하기', () => { S.partner = p.id; save(); p.f.cheer(1.4); p.f.hop(4); audio.say('ok'); audio.win(); talk(p, '같이 가자! 퍼즐할 때 옆에 있을게.'); R.spr.hearts(p.x, 1.2, 9, [1, .5, .66], p.z + .5, .24); reopen(p); })),
    H.bd = h('div.bond'), h('div.fpbtn', {}, act('cookie', '간식', `${M.SNACK}`, () => feed(p)), act('book', '프로필', '', () => go('profile', p.id)), act('mail', '편지', '', () => go('mail')), f.skins.length ? act('hanger', '옷장', '', () => wardrobe(p)) : null));
  root().append(e); H.bk = rb('back', () => unfocus(), '돌아가기'); H.bk.classList.add('bk'); root().append(H.bk); requestAnimationFrame(() => requestAnimationFrame(() => { e.classList.add('in'); H?.bk?.classList.add('in'); })); bondUi(); R.fo = Math.max(R.fo, e.offsetHeight / 2 - 33); setTimeout(() => H && H.who === p && talk(p, pick(F.L), 2800), 420);
  if (!S.seen.pull) { S.seen.pull = 1; save(); setTimeout(() => H && H.who === p && toast('쭉 당기고, 문지르고, 위로 번쩍 들어보세요', 'heart'), 1500); }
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
function wardrobe(p) { const f = S.friends[p.id], L = card([h('h2', {}, `${FRIENDS[p.id].name}의 옷장`), h('p', {}, '같은 친구, 다른 촉감'), h('div.skins', {}, [0, 1, 2].map(s => { const ok = s === 0 || f.skins.includes(s); return btn('skin' + (f.skin === s ? ' on2' : ''), `<i class="sk${s}"></i><b>${['말랑', '플로킹', '펄'][s]}</b>${ok ? '' : `<small>${icon('lock')}친밀도 ${s === 1 ? 3 : 5}</small>`}`, () => { if (!ok) { audio.nope(); return; } f.skin = s; p.f.skin = skinOf(p.id); p.f.spin(); p.f.hop(3); save(); audio.secret(); L.close(); R.spr.sparkle(p.x, .8, 14, .9, [1, .92, .7], p.z + .6); }); }))], { soft: true }); }

// ---------- 꾸미기 ----------
export function deco(slot) { if (H.who) unfocus(true); H.el.classList.add('away'); openDeco(R, slot, () => { H.el.classList.remove('away'); layout(); refresh(); const p = pick(R.pals.filter(q => !q.sleep)); p && talk(p, pick(['우와, 우리 집 예뻐졌다!', '여기 내 자리 찜!', '인테리어 감각 뭐야?', '이사 온 기분이야.'])); }); layout(); }
export async function syncPals() { const here = S.room.here.filter(id => S.friends[id]); await R.invite(here, Object.fromEntries(here.map(id => [id, skinOf(id)]))); }
