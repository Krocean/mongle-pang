// 스티커 붙이기: 끌고, 벌리고, 돌리고, 떼어내기. 네컷과 다이어리가 함께 쓴다.
// item: { k: 'f:mochi:1' | 'i:heart' | 't:3' , x, y (0~1), s(가로폭 비율), r(라디안) }
import { h, btn, icon, boing } from './ui.js';
import { audio, haptic } from '../audio/audio.js';
import { stickers } from '../game/meta.js';
import { DECO, WORDS } from '../data/deco.js';
import { loadImg, fonts } from './share.js';
import { clamp } from '../core/util.js';
const cache = {};
export const src = (k) => { const [t, a, b] = k.split(':'); return t === 'f' ? `assets/img/f/${a}-${b}.webp` : t === 'i' ? cache[k] || (cache[k] = 'data:image/svg+xml,' + encodeURIComponent(DECO[a] || DECO.heart)) : ''; };
// 말 스티커는 글자를 그려서 만든다
function word(i) { const k = 'w' + i; if (cache[k]) return cache[k]; const [t, c] = WORDS[i] || WORDS[0], cv = document.createElement('canvas'), g = cv.getContext('2d'), f = '400 92px "Bagel Fat One",NSR,sans-serif'; g.font = f; const w = g.measureText(t).width; cv.width = w + 60; cv.height = 148; g.font = f; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineWidth = 34; g.strokeStyle = '#fff'; g.strokeText(t, cv.width / 2, 113); g.fillStyle = c; g.fillText(t, cv.width / 2, 113); return cache[k] = cv; }
export const ready = () => fonts(WORDS.map(w => w[0]).join(''));
const el = (k) => { if (k[0] === 't') { const c = word(+k.slice(2)), i = h('img', { src: c.toDataURL(), draggable: false, alt: '' }); i._r = c.height / c.width; return i; } const i = h('img', { src: src(k), draggable: false, alt: '' }); i._r = k.startsWith('i:tape') ? 44 / 160 : 1; return i; };
export async function drawItems(g, items, W, H) { await ready(); for (const it of items || []) { try { const im = it.k[0] === 't' ? word(+it.k.slice(2)) : await loadImg(src(it.k)), w = it.s * W, r = im.height / im.width || 1; g.save(); g.translate(it.x * W, it.y * H); g.rotate(it.r); g.shadowColor = 'rgba(90,40,60,.22)'; g.shadowBlur = W * .008; g.shadowOffsetY = W * .004; g.drawImage(im, -w / 2, -w * r / 2, w, w * r); g.restore(); } catch (e) {} } }

export class StickerBoard {
  constructor(host, items = [], { max = 24, base = .3, change, zone = [.35, .65, .35, .65] } = {}) { this.host = host; this.zone = zone; this.items = items; this.max = max; this.base = base; this.change = change || (() => {}); this.sel = null; this.pt = new Map(); this.layer = h('div.stl.on'); host.append(this.layer); items.forEach(i => this.mount(i)); this.bar = h('div.stbar', {}, btn('sth del', icon('close'), () => this.remove(), '떼기'), this.hd = h('button.sth.rot', { type: 'button', html: icon('turn') })); const L = this.layer;
    L.addEventListener('pointerdown', (e) => this.down(e)); L.addEventListener('pointermove', (e) => this.move(e)); for (const t of ['pointerup', 'pointercancel']) L.addEventListener(t, (e) => this.up(e)); }
  size() { const r = this.layer.getBoundingClientRect(); return { w: r.width, h: r.height, l: r.left, t: r.top }; }
  mount(it) { const e = h('div.stk', {}, el(it.k)); it.e = undefined; Object.defineProperty(it, 'e', { value: e, enumerable: false, configurable: true, writable: true }); e._it = it; this.layer.append(e); this.place(it); }
  place(it) { const i = it.e.firstChild; it.e.style.cssText = `left:${it.x * 100}%;top:${it.y * 100}%;width:${it.s * 100}%;transform:translate(-50%,-50%) rotate(${it.r}rad)`; i.style.width = '100%'; }
  add(k) { if (this.items.length >= this.max) return false; const wide = k[0] === 't' ? 1.35 : k.startsWith('i:tape') ? 1.5 : k[0] === 'f' ? 1.25 : .8, it = { k, x: this.zone[0] + Math.random() * (this.zone[1] - this.zone[0]), y: this.zone[2] + Math.random() * (this.zone[3] - this.zone[2]), s: this.base * wide, r: (Math.random() - .5) * .3 }; this.items.push(it); this.mount(it); it.e.classList.add('new'); audio.peel(); setTimeout(() => { audio.pop(1, 4, 1); haptic('light'); }, 130); this.select(it); this.change(); return true; }
  select(it) { if (this.sel) this.sel.e.classList.remove('sel'); this.sel = it; this.bar.remove(); if (!it) return; it.e.classList.add('sel'); it.e.append(this.bar); this.layer.append(it.e); const i = this.items.indexOf(it); this.items.splice(i, 1); this.items.push(it); this.fit(); }
  fit() { const it = this.sel; if (it) this.bar.style.setProperty('--ir', -it.r + 'rad'); }
  remove() { const it = this.sel; if (!it) return; this.select(null); this.items.splice(this.items.indexOf(it), 1); it.e.classList.add('gone'); audio.peel(); setTimeout(() => it.e.remove(), 220); this.change(); }
  down(e) { const t = e.target.closest('.stk'), rot = e.target.closest('.rot'); if (e.target.closest('.del')) return; if (!t && !this.pt.size) { this.select(null); return; } this.layer.setPointerCapture(e.pointerId); this.pt.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (t && t._it !== this.sel) { this.select(t._it); audio.lift?.(); haptic('tick'); } const it = this.sel; if (!it) return; this.st = { x: it.x, y: it.y, s: it.s, r: it.r, rot, p: [...this.pt.values()].map(p => ({ ...p })), ids: [...this.pt.keys()] }; it.e.classList.add('up'); }
  move(e) { const p = this.pt.get(e.pointerId), it = this.sel, a = this.st; if (!p || !it || !a) return; p.x = e.clientX; p.y = e.clientY; const { w, h: H, l, t } = this.size(), P = a.ids.map(i => this.pt.get(i)).filter(Boolean);
    if (P.length > 1) { const [A, B] = a.p, d0 = Math.hypot(B.x - A.x, B.y - A.y), d1 = Math.hypot(P[1].x - P[0].x, P[1].y - P[0].y); it.s = clamp(a.s * d1 / Math.max(20, d0), .06, 1.3); it.r = a.r + Math.atan2(P[1].y - P[0].y, P[1].x - P[0].x) - Math.atan2(B.y - A.y, B.x - A.x); it.x = clamp(a.x + ((P[0].x + P[1].x) - (A.x + B.x)) / 2 / w); it.y = clamp(a.y + ((P[0].y + P[1].y) - (A.y + B.y)) / 2 / H); }
    else if (a.rot) { const cx = l + a.x * w, cy = t + a.y * H, d0 = Math.hypot(a.p[0].x - cx, a.p[0].y - cy), d1 = Math.hypot(p.x - cx, p.y - cy); it.s = clamp(a.s * d1 / Math.max(12, d0), .06, 1.3); it.r = a.r + Math.atan2(p.y - cy, p.x - cx) - Math.atan2(a.p[0].y - cy, a.p[0].x - cx); } else { it.x = clamp(a.x + (p.x - a.p[0].x) / w, -.02, 1.02); it.y = clamp(a.y + (p.y - a.p[0].y) / H, -.02, 1.02); } this.place(it); this.fit(); }
  up(e) { if (!this.pt.delete(e.pointerId)) return; const it = this.sel; if (this.pt.size && it) { this.st = { x: it.x, y: it.y, s: it.s, r: it.r, p: [...this.pt.values()].map(p => ({ ...p })), ids: [...this.pt.keys()] }; return; } this.st = null; if (it) { it.e.classList.remove('up'); haptic('tick'); this.change(); } }
  get data() { return this.items.map(({ k, x, y, s, r }) => ({ k, x: +x.toFixed(3), y: +y.toFixed(3), s: +s.toFixed(3), r: +r.toFixed(2) })); }
}
// 스티커 서랍: 친구 / 그림 / 말
export function drawer(onPick) {
  const list = h('div.stlist.scroll'), tabs = h('div.sttabs'), T = { f: ['친구', () => stickers().map(k => 'f:' + k)], i: ['그림', () => Object.keys(DECO).map(k => 'i:' + k)], t: ['말', () => WORDS.map((_, i) => 't:' + i)] };
  let turn = 0; const show = async (t) => { const me = ++turn; [...tabs.children].forEach(b => b.classList.toggle('on2', b.dataset.t === t)); if (t === 't') { await ready(); if (me !== turn) return; } list.innerHTML = ''; list.scrollLeft = 0; for (const k of T[t][1]()) { const b = h('button.stp' + (t === 't' ? '.w' : ''), { type: 'button', on: { click: () => { boing(b); onPick(k); } } }, el(k)); list.append(b); } };
  for (const t in T) tabs.append(h('button', { type: 'button', on: { click: () => { audio.tap(); show(t); } }, html: T[t][0] })); [...tabs.children].forEach((b, i) => { b.dataset.t = Object.keys(T)[i]; }); show(stickers().length > 3 ? 'f' : 'i'); return h('div.stdr', {}, tabs, list);
}
