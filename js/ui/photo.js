// 몽글네컷: 고르고 → 찰칵 네 번 → 꾸미고 → 간직하기
import { h, btn, rb, icon, card, sheet, toast, boing, ask, $, root, topLayer } from './ui.js';
import { audio, haptic } from '../audio/audio.js';
import { S, save, savePics } from '../core/store.js';
import { view, useWorld } from '../gfx/view.js';
import { BoothWorld, BACKS, CUTS } from '../gfx/booth3d.js';
import { friend } from '../gfx/forge.js';
import { FRIENDS, ORDER } from '../data/friends.js';
import * as M from '../game/meta.js';
import { pick, sleep, josa, dayKey, shuffle } from '../core/util.js';
import { fimg, skinOf, hung, hangPic, room, home } from './home.js';
import { goHome } from './routes.js';
import { rr } from './mini.js';
import { text, BODY, HAND, star5 } from './cards.js';
import { StickerBoard, drawer, drawItems } from './sticker.js';
import { fonts, loadImg, toBlob, shareImage } from './share.js';
import { Hand } from './hand.js';
let W = null, G = null;
const LAY = { grid: { W: 1200, H: 1700, m: 54, g: 30, cols: 2, cw: 531, ch: 664, sw: 798, sh: 998, name: '네모 네컷' }, strip: { W: 800, H: 2400, m: 48, g: 24, cols: 1, cw: 704, ch: 510, sw: 1056, sh: 765, name: '세로 네컷' } };

// ---------- 액자 ----------
const heart = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + r * .9); g.bezierCurveTo(x - r * 1.7, y - r * .1, x - r * .9, y - r * 1.2, x, y - r * .35); g.bezierCurveTo(x + r * .9, y - r * 1.2, x + r * 1.7, y - r * .1, x, y + r * .9); g.fill(); };
const tile = (g, W, H, s, f) => { for (let j = 0, y = s / 2; y < H + s; y += s, j++) for (let x = (j % 2) * s / 2; x < W + s; x += s) f(x, y, j); };
const berry = (g, x, y, r) => { g.fillStyle = '#FF5B7F'; g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 1.1, y + r * .4, x - r, y - r * .6, x, y - r * .5); g.bezierCurveTo(x + r, y - r * .6, x + r * 1.1, y + r * .4, x, y + r); g.fill(); g.fillStyle = '#6CC48A'; g.beginPath(); g.ellipse(x, y - r * .55, r * .55, r * .24, 0, 0, 7); g.fill(); g.fillStyle = '#FFE3A0'; for (const [a, b] of [[-.35, -.05], [.35, -.05], [0, .3]]) { g.beginPath(); g.arc(x + a * r, y + b * r, r * .09, 0, 7); g.fill(); } };
export const FRAMES = [
  ['우유', '#FFFCF6', '#4A2F3C', () => {}, 20], ['벚꽃', '#FFC9D7', '#B03A62', () => {}, 20], ['깅엄', '#FFFDFC', '#D9577F', (g, W, H) => { g.fillStyle = 'rgba(255,150,176,.42)'; for (let x = 0; x < W; x += 80) g.fillRect(x, 0, 40, H); for (let y = 0; y < H; y += 80) g.fillRect(0, y, W, 40); }, 18],
  ['하트', '#FFF4F6', '#D9577F', (g, W, H) => tile(g, W, H, 92, (x, y, j) => heart(g, x, y, 17, j % 3 ? '#FFB3C6' : '#FF7A9F')), 26], ['구름', '#BFE0FB', '#3A6EA5', (g, W, H) => tile(g, W, H, 190, (x, y) => { g.fillStyle = '#fff'; for (const [a, b, r] of [[-34, 6, 22], [0, -8, 32], [34, 6, 24], [0, 12, 26]]) { g.beginPath(); g.arc(x + a, y + b, r, 0, 7); g.fill(); } }), 30],
  ['별밤', '#CDBEF6', '#5B43A6', (g, W, H) => tile(g, W, H, 104, (x, y, j) => star5(g, x, y, 14, j % 2 ? '#fff' : '#FFE9A0')), 22], ['체커', '#FFF7DF', '#A2701A', (g, W, H) => { g.fillStyle = '#FFD977'; for (let y = 0, j = 0; y < H; y += 60, j++) for (let x = (j % 2) * 60; x < W; x += 120) g.fillRect(x, y, 60, 60); }, 14],
  ['필름', '#2E2733', '#FFF6EE', (g, W, H) => { g.fillStyle = '#FFF6EE22'; for (let y = 22; y < H; y += 58) { rr(g, 12, y, 22, 32, 7); g.fill(); rr(g, W - 34, y, 22, 32, 7); g.fill(); } }, 8], ['딸기', '#FFFBF7', '#D3476B', (g, W, H) => tile(g, W, H, 116, (x, y) => berry(g, x, y, 23)), 24],
  ['리본', '#FFE9EF', '#C24C76', (g, W, H) => tile(g, W, H, 130, (x, y) => { g.fillStyle = '#FF9DB8'; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - 14, y - 26, x - 42, y - 24, x - 38, y); g.bezierCurveTo(x - 40, y + 22, x - 14, y + 20, x, y); g.bezierCurveTo(x + 14, y - 26, x + 42, y - 24, x + 38, y); g.bezierCurveTo(x + 40, y + 22, x + 14, y + 20, x, y); g.fill(); g.fillStyle = '#DB5480'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); }), 30],
];
const cellAt = (L, i) => [L.m + (i % L.cols) * (L.cw + L.g), L.m + Math.floor(i / L.cols) * (L.ch + L.g)];
export async function compose({ lay, shots, frame, cap, date, items }, scale = 1) {
  const L = LAY[lay], F = FRAMES[frame], c = document.createElement('canvas'); c.width = L.W * scale; c.height = L.H * scale; const g = c.getContext('2d'); g.scale(scale, scale); g.imageSmoothingQuality = 'high'; await fonts(cap, '몽글네컷.'); g.fillStyle = F[1]; g.fillRect(0, 0, L.W, L.H); F[3](g, L.W, L.H);
  const by = cellAt(L, 3)[1] + L.ch, bh = L.H - by; shots.forEach((s, i) => { const [x, y] = cellAt(L, i); g.save(); rr(g, x, y, L.cw, L.ch, F[4]); g.fillStyle = '#fff'; g.fill(); g.clip(); if (s) g.drawImage(s, x, y, L.cw, L.ch); g.restore(); });
  const mid = L.W / 2, pat = ['깅엄', '하트', '구름', '별밤', '체커', '딸기', '리본'].includes(F[0]), T = lay === 'grid' ? [100, 54, 34] : [66, 40, 25]; if (pat) { const w = lay === 'grid' ? 720 : 560, hh = bh * .78; rr(g, mid - w / 2, by + (bh - hh) / 2, w, hh, 46); g.fillStyle = 'rgba(255,255,255,.93)'; g.fill(); }
  text(g, '몽글네컷', mid, by + bh * (cap ? .31 : .43), { s: T[0], c: F[2] }); if (cap) text(g, cap, mid, by + bh * .605, { f: HAND, w: 700, s: T[1], c: F[2], max: lay === 'grid' ? 660 : 520 }); if (date) text(g, date, mid, by + bh * (cap ? .8 : .73), { f: BODY, w: 700, s: T[2], c: F[2] }); if (items) await drawItems(g, items, L.W, L.H); return c;
}

// ---------- 부스 들어가기 ----------
export async function showPhoto(opt) {
  const o = opt || {};
  W = W || new BoothWorld(); const last = S.booth || {}, who = (o.who || last.who || [S.partner, ...S.room.here]).filter((id, i, a) => S.friends[id] && a.indexOf(id) === i).slice(0, 3); G = { who, lay: last.lay || 'grid', bg: last.bg || 0, step: 'set', shots: [], figs: {}, frame: 0 }; window.__route('photo', pointer); W.cb = { size: () => G && placeVf(), frame: () => {} }; W.back(G.bg);
  G.el = h('div.booth', {}, G.vf = h('div.vf', {}, h('i'), h('i'), h('i'), h('i'), G.num = h('b.vfn'), G.fl = h('u')), h('div.htop', {}, rb('back', back, '뒤로'), h('div.grow.center', {}, G.tt = h('h1.bt', {}, '몽글네컷')), G.al = h('button.rb', { type: 'button', html: icon('photo'), on: { click: () => { audio.tap(); album(); } } })), G.pn = h('div.bpn')); G.al.setAttribute('aria-label', '앨범'); root().prepend(G.el); setup(); await cast(); view.tick.add(tick); useWorld(W); audio.bgm('home');
}
export function leavePhoto() { if (!G) return; view.tick.delete(tick); HD?.drop(); G.el.remove(); W.cb = {}; Object.values(G.figs).forEach(f => f.root.removeFromParent()); G = null; }
async function cast() { const g = G, list = []; for (const id of g.who) list.push(g.figs[id] || (g.figs[id] = await friend(id, { skin: skinOf(id) }))); if (G === g) { HD?.drop(); W.setFigs(list.filter((_, i) => g.who[i])); } }
async function back() { const g = G; if (g.step === 'set') return goHome({ greet: false }); if (g.step === 'deco' || g.shots.length) { if (!await ask('처음부터 다시 찍을까요?', '지금 찍은 사진은 사라져요', '다시 찍기', '아니요')) return; } if (!G) return; g.shots = []; g.dc?.remove(); g.el.classList.remove('dec'); view.rest = false; W.photo(null); W.pose('stand'); setup(); }
function placeVf() { const g = G, L = LAY[g.lay], top = view.safe.t + 64, pn = g.pn.offsetHeight, ah = view.H - top - pn - 18, aw = Math.min(view.W - 36, 460), a = L.cw / L.ch, w = Math.min(aw, ah * a), hh = w / a, x = (view.W - w) / 2, y = top + Math.max(0, (ah - hh) / 2); Object.assign(g.vf.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: hh + 'px' }); W.frame({ x, y, w, h: hh }); }

// ---------- 1. 고르기 ----------
function setup() {
  const g = G; g.step = 'set'; g.tt.textContent = '몽글네컷'; g.num.textContent = ''; g.al.style.visibility = S.strips.length ? '' : 'hidden'; const pal = h('div.bpl.scroll', {}, ORDER.filter(M.owned).map(id => { const b = h('button.bpc', { type: 'button', html: fimg(id) + '<u></u>', on: { click: async () => { audio.pop(1, 4, 1); haptic('light'); const i = g.who.indexOf(id); if (i >= 0) { if (g.who.length < 2) { toast('한 명은 있어야 해요', 'camera'); return; } g.who.splice(i, 1); } else { if (g.who.length >= 3) g.who.shift(); g.who.push(id); } mark(); await cast(); } } }); b.dataset.id = id; b.setAttribute('aria-label', FRIENDS[id].name); return b; }));
  const mark = () => [...pal.children].forEach(b => { const i = g.who.indexOf(b.dataset.id); b.classList.toggle('on2', i >= 0); $('u', b).textContent = i >= 0 ? i + 1 : ''; }); mark(); const bgs = h('div.bgs.scroll', {}, BACKS.map(([n, a, b], i) => h('button' + (i === g.bg ? '.on2' : ''), { type: 'button', 'aria-label': n, style: { background: `linear-gradient(135deg,${a} 50%,${b} 50%)` }, on: { click: (e) => { audio.paper(); haptic('light'); g.bg = i; W.back(i); [...bgs.children].forEach(x => x.classList.toggle('on2', x === e.currentTarget)); } } })));
  const ly = h('div.gtabs', {}, Object.keys(LAY).map(k => h('button' + (k === g.lay ? '.on2' : ''), { type: 'button', on: { click: (e) => { audio.tap(); g.lay = k; [...ly.children].forEach(x => x.classList.toggle('on2', x === e.currentTarget)); placeVf(); W.pose('stand'); } } }, LAY[k].name)));
  g.pn.innerHTML = ''; g.pn.append(h('h3', {}, '누구랑 찍을까요?', h('small', {}, '세 명까지')), pal, h('h3', {}, '배경지'), bgs, h('div', { style: { padding: '4px 18px 0' } }, ly, btn('btn lg wide', icon('camera') + '찍기 시작', () => { S.booth = { who: g.who, lay: g.lay, bg: g.bg }; save(); shoot(); }))); placeVf();
}
// ---------- 2. 찰칵 ----------
function shoot() {
  const g = G; g.step = 'shoot'; g.shots = []; g.cuts = ['stand', ...shuffle(Object.keys(CUTS).filter(k => k !== 'stand')).slice(0, 3)]; if (Math.random() < .6) g.cuts.splice(1 + Math.floor(Math.random() * 2), 0, g.cuts.shift()); g.busy = false; const inp = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, on: { change: () => { const f = inp.files[0]; inp.value = ''; f && mine(f); } } });
  g.th = h('div.thumbs' + (g.lay === 'grid' ? '.g' : ''), {}, [0, 1, 2, 3].map(() => h('i'))); g.pn.innerHTML = ''; g.pn.append(g.th, h('p.btip', {}, '찍히기 전에 볼을 쭉 당겨도 돼요'), h('div.shbar', {}, btn('shs', `${icon('turn')}<span>포즈 바꾸기</span>`, () => { if (g.busy) return; repose(); }), g.sb = h('button.shut', { type: 'button', html: '<i></i>', on: { click: () => { audio.unlock(); click(); } } }), btn('shs', `${icon('heart')}<span>내 사진 넣기</span>`, () => { if (!g.busy) inp.click(); })), inp); g.sb.setAttribute('aria-label', '찰칵'); placeVf(); next();
}
function next() { const g = G, i = g.shots.length; g.tt.textContent = `${i + 1} / 4`; [...g.th.children].forEach((t, k) => t.classList.toggle('now', k === i)); W.pose(g.cuts[i]); W.figs.forEach(f => { f.fig.hop(2.4); f.fig.express('happy', 'open', .8); }); audio.open(); }
function repose() { const g = G, i = g.shots.length, rest = Object.keys(CUTS).filter(k => k !== g.cuts[i]); g.cuts[i] = pick(rest); W.pose(g.cuts[i]); audio.boing(2); haptic('light'); }
async function mine(f) { try { const url = URL.createObjectURL(f), im = await loadImg(url), k = Math.min(1, 1500 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = im.naturalWidth * k; c.height = im.naturalHeight * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); if (!G) return; W.photo(c); W.pose(G.cuts[G.shots.length]); toast('사진은 이 기기 밖으로 나가지 않아요', 'lock'); audio.star(2); } catch (e) { audio.nope(); toast('이 사진은 열 수가 없어요', 'photo'); } }
async function click() {
  const g = G; if (g.busy || g.step !== 'shoot') return; g.busy = true; g.sb.classList.add('go'); for (let n = 3; n > 0; n--) { if (G !== g) return; g.num.textContent = n; boing(g.num, 'pin'); audio.tone(n === 1 ? 79 : 72, { g: .12, d: .14, wet: .1 }); haptic('tick'); if (n === 1) W.act(); await sleep(n === 1 ? 480 : 640); } if (G !== g) return; g.num.textContent = '';
  const L = LAY[g.lay]; audio.shutter(); haptic('heavy'); g.fl.classList.add('go'); const im = W.shoot(L.sw, L.sh); g.shots.push(im); const t = g.th.children[g.shots.length - 1], m = h('canvas', { width: 150, height: 150 * L.ch / L.cw }); m.getContext('2d').drawImage(im, 0, 0, m.width, m.height); t.append(m); t.classList.add('got'); setTimeout(() => g.fl.classList.remove('go'), 420); audio.say(pick(['hehe', 'good', 'wow', 'hi'])); await sleep(780); if (G !== g) return; W.photo(null); g.busy = false; g.sb.classList.remove('go'); if (g.shots.length < 4) next(); else decorate();
}
// 찍히기 전까지 마음껏 만지고 들어 올릴 수 있다
let HD = null; const hand = () => HD || (HD = new Hand({
  world: () => W, figs: () => W.figs.map(q => q.fig), high: .5, lift: () => {},
  tap: (f) => { const q = W.figs.find(q => q.fig === f), e = pick([['heart', 'smile'], ['happy', 'open'], ['sparkle', 'cat'], ['happy', 'kiss'], ['happy', 'tongue']]); if (q) q.face = e; f.hop(2.6); f.express(...e, 1.2); audio.say(pick(['hehe', 'ouch', 'hi'])); },
  stroke: (f, t) => { f.express('happy', 'cat', 1); if (t.rub % 4 === 3) f.flutter(); },
}));
const tick = (dt) => HD && HD.update(dt);
function pointer(type, x, y, touch, id = 0) {
  const g = G; if (!g || topLayer() || g.step === 'deco') { HD && HD.busy && HD.drop(); return; }
  if (type === 'down') hand().down(id, x, y); else if (type === 'move') hand().move(id, x, y); else hand().up(id, type === 'cancel');
}
pointer.multi = true;
// ---------- 3. 꾸미기 ----------
async function decorate() {
  const g = G, L = LAY[g.lay]; g.step = 'deco'; g.tt.textContent = '꾸미기'; const me = M.you(), names = g.who.map(id => FRIENDS[id].name); g.cap = names.length > 1 || !me ? names.map(n => josa(n, '이랑/랑')).join(' ') + (me ? ' ' + josa(me, '이랑/랑') : '') : `${josa(me, '이랑/랑')} ${josa(names[0], '이랑/랑')}`; if (g.cap.length > 18) g.cap = '오늘의 우리'; g.date = dayKey().replace(/-/g, '.'); g.items = [];
  const cv = h('canvas'), sheetEl = h('div.strip', {}, cv), wrap = g.dc = h('div.dcw', {}, sheetEl), pn = g.pn; pn.innerHTML = ''; g.el.classList.add('dec'); g.el.insertBefore(wrap, pn); const box = h('div.dbox'), tabs = h('div.gtabs', { style: { margin: '0 16px 10px' } }, ['액자', '스티커', '글씨'].map((t, i) => h('button' + (i ? '' : '.on2'), { type: 'button', on: { click: (e) => { audio.tap(); [...tabs.children].forEach(b => b.classList.toggle('on2', b === e.currentTarget)); T[i](); } } }, t)));
  const paint = async () => { const c = await compose({ ...g, items: null }, .62); cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); };
  const T = [() => { box.innerHTML = ''; const l = h('div.frs.scroll', {}, FRAMES.map((F, i) => { const c = h('canvas', { width: 62, height: 78 }), q = c.getContext('2d'); q.scale(.26, .26); q.fillStyle = F[1]; q.fillRect(0, 0, 240, 300); F[3](q, 240, 300); q.fillStyle = '#ffffffd9'; q.fillRect(36, 34, 168, 170); return h('button' + (i === g.frame ? '.on2' : ''), { type: 'button', on: { click: (e) => { audio.paper(); haptic('light'); g.frame = i; [...l.children].forEach(b => b.classList.toggle('on2', b === e.currentTarget)); paint(); } } }, c, h('small', {}, F[0])); })); box.append(l); }, () => { box.innerHTML = ''; box.append(drawer((k) => { if (!g.sbd.add(k)) toast('스티커가 가득 찼어요', 'heart'); })); }, () => { box.innerHTML = ''; const i = h('input.txt', { maxLength: 18, value: g.cap, placeholder: '한마디 쓰기', enterKeyHint: 'done' }); i.addEventListener('input', () => { g.cap = i.value; clearTimeout(g.ct); g.ct = setTimeout(paint, 260); }); i.addEventListener('keydown', (e) => e.key === 'Enter' && i.blur()); const d = btn('btn cream sm', icon('calendar') + '날짜', () => { g.date = g.date ? '' : dayKey().replace(/-/g, '.'); paint(); }); box.append(h('div', { style: { padding: '0 16px' } }, i, h('div.row.gap', { style: { marginTop: '12px', justifyContent: 'center' } }, d, ...['오늘의 우리', '최고의 하루', '귀여움 주의'].map(t => btn('btn cream sm', t, () => { i.value = g.cap = t; paint(); }))))); }];
  pn.append(tabs, box, h('div', { style: { padding: '8px 16px 0' } }, btn('btn lg wide', '다 됐어요!', (e, b) => finish(b)))); T[0](); const top = view.safe.t + 62, ah = view.H - top - pn.offsetHeight - 14, aw = view.W - 44, s = Math.min(aw / L.W, ah / L.H); Object.assign(wrap.style, { top: top + 'px', height: ah + 'px' }); Object.assign(sheetEl.style, { width: L.W * s + 'px', height: L.H * s + 'px' }); await paint(); g.sbd = new StickerBoard(sheetEl, g.items, { base: g.lay === 'grid' ? .2 : .26, zone: [.2, .8, .2, .8] }); requestAnimationFrame(() => { wrap.classList.add('in'); view.rest = true; }); audio.paper(); setTimeout(() => audio.win(), 250);
}
async function finish(b) {
  const g = G; if (g.done) return; g.done = 1; b.disabled = true; g.sbd.select(null); const c = await compose({ ...g, items: g.sbd.data }), sm = document.createElement('canvas'), k = 420 / c.width; sm.width = 420; sm.height = c.height * k; const q = sm.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, sm.width, sm.height); const p = document.createElement('canvas'); p.width = p.height = 160; const s0 = g.shots[0], m = Math.min(s0.width, s0.height); p.getContext('2d').drawImage(s0, (s0.width - m) / 2, (s0.height - m) / 2, m, m, 0, 0, 160, 160);
  const own = S.room.own.includes('frame_photo'), first = !S.photos && !own; if (first) { S.room.own.push('frame_photo'); S.room.set.frame = 'frame_photo'; } S.strips.forEach(s => { delete s.h; }); S.strips.unshift({ d: dayKey(), j: sm.toDataURL('image/jpeg', .8), p: p.toDataURL('image/jpeg', .78) }); if (S.strips.length > 12) S.strips.length = 12; savePics(); S.photos = (S.photos || 0) + 1; M.track('photo', 1); g.who.forEach(id => M.addXp(id, 4)); save(true); audio.star(5); haptic('win'); let L; const url = URL.createObjectURL(await toBlob(c));
  L = card([h('h2', {}, '네컷 완성!'), h('img.savepic.pr', { src: url, alt: '몽글네컷' }), h('p', { html: first ? '첫 네컷 기념으로 <b>액자</b>를 선물할게요.<br>방에 걸어뒀으니 구경 가요!' : S.room.set.frame === 'frame_photo' ? '방 액자에도 걸어뒀어요' : '네컷 앨범에 잘 넣어뒀어요' }), h('div.btns', {}, btn('btn wide', icon('share') + '보내기 · 저장', () => shareImage(c, `mongle-${dayKey()}.png`, '몽글네컷 찍었어')), h('div.row.gap', {}, btn('btn cream sm grow', icon('camera') + '한 번 더', () => { L.again = 1; L.close(); }), btn('btn cream sm grow', icon('home') + '집으로', () => L.close())))], { onClose: () => { setTimeout(() => URL.revokeObjectURL(url), 3000); view.rest = false; if (L.again && G) { g.done = 0; g.shots = []; g.dc.remove(); g.el.classList.remove('dec'); W.pose('stand'); setup(); } else goHome({ greet: false }); } });
}
// ---------- 앨범 ----------
export function openPic(s, redraw) {
  audio.paper(); let c; const framed = S.room.set.frame === 'frame_photo', up = framed && hung() === s, can = S.room.own.includes('frame_photo');
  c = card([h('img.savepic', { src: s.j, alt: '몽글네컷' }), h('p', {}, s.d.replace(/-/g, '.')), h('div.btns', {}, can && !up && btn('btn wide', icon('photo') + '방에 걸기', () => { S.strips.forEach(q => { delete q.h; }); s.h = 1; savePics(); S.room.set.frame = 'frame_photo'; save(); hangPic(); const w = room(); if (home()) w.dress(S.room.set, true); audio.stamp(); haptic('mid'); toast('방 벽에 걸었어요', 'photo'); c.close(); redraw?.(); }), h('div.row.gap', {}, btn('btn cream sm grow', icon('share') + '보내기', async () => { const im = await loadImg(s.j), q = document.createElement('canvas'); q.width = im.width; q.height = im.height; q.getContext('2d').drawImage(im, 0, 0); shareImage(q, `mongle-${s.d}.png`, '몽글네컷'); }), btn('btn cream sm grow', icon('trash') + '지우기', async () => { if (await ask('이 사진을 지울까요?', '되돌릴 수 없어요', '지우기', '아니요')) { S.strips.splice(S.strips.indexOf(s), 1); savePics(); hangPic(); c.close(); redraw?.(); } })), btn('btn cream wide', '닫기', () => c.close()))], { soft: true });
}
export function album() { const body = h('div.abg'), draw = () => { body.innerHTML = ''; if (!S.strips.length) body.append(h('p.note', {}, '아직 사진이 없어요')); S.strips.forEach((s) => body.append(h('button' + (hung() === s && S.room.set.frame === 'frame_photo' ? '.up' : ''), { type: 'button', on: { click: () => openPic(s, draw) } }, h('img', { src: s.j, alt: '' }), h('small', {}, s.d.slice(5).replace('-', '.'))))); }; sheet('네컷 앨범', body); draw(); }
