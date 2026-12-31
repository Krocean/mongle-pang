// DOM 도우미: 버튼, 시트, 카드, 토스트, 말풍선
import { icon } from './icons.js';
import { audio, haptic } from '../audio/audio.js';
export { icon };
export const $ = (s, r = document) => r.querySelector(s);
export const root = () => document.getElementById('ui');
export const app = { day: 'day', go: null };

export function h(tag, props = {}, ...kids) {
  const [t, ...cls] = tag.split('.'), e = document.createElement(t || 'div'); if (cls.length) e.className = cls.join(' ');
  for (const k in props) { const v = props[k]; if (v == null || v === false) continue; if (k === 'html') e.innerHTML = v; else if (k === 'on') for (const n in v) e.addEventListener(n, v[n]); else if (k === 'style' && typeof v === 'object') { for (const p in v) p[0] === '-' ? e.style.setProperty(p, v[p]) : e.style[p] = v[p]; } else if (k === 'class') e.className += ' ' + v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); }
  for (const c of kids.flat(9)) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); return e;
}
export const boing = (e, c = 'boing') => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); };
// 누르면 말랑하게 튀고, 소리와 진동이 따라오는 버튼
export function btn(cls, html, fn, label) {
  const b = h('button.' + cls.split(' ').join('.'), { html, type: 'button' }); if (label) b.setAttribute('aria-label', label);
  b.addEventListener('click', (e) => { audio.unlock(); audio.tap(); haptic('light'); boing(b); fn && fn(e, b); }); return b;
}
export const rb = (ic, fn, label) => btn('rb', icon(ic), fn, label);

const stack = [];
const layer = (el, veilCls = '', onClose, soft = true) => {
  const v = h('div.veil' + (veilCls ? '.' + veilCls : '')); const L = { el, v, close: (r) => { if (L.dead) return; L.dead = true; const i = stack.indexOf(L); if (i >= 0) stack.splice(i, 1); el.classList.remove('in'); v.classList.remove('in'); setTimeout(() => { el.remove(); v.remove(); }, 380); onClose && onClose(r); } };
  if (soft) v.addEventListener('click', () => { audio.back(); L.close(); }); root().append(v, el); stack.push(L); requestAnimationFrame(() => requestAnimationFrame(() => { v.classList.add('in'); el.classList.add('in'); })); return L;
};
export const topLayer = () => stack[stack.length - 1];
export const closeAll = () => { while (stack.length) stack[stack.length - 1].close(); };
export function sheet(title, body, { onClose, right, soft = true, cls = '' } = {}) {
  const sc = h('div.scroll', {}, body), el = h('section.sheet.on' + cls, { role: 'dialog' }); const L = layer(el, '', onClose, soft); const x = rb('close', () => L.close(), '닫기'); el.append(h('header', {}, h('h2', {}, title), right, x), sc); L.body = sc; audio.open();
  let y0 = null; el.firstChild.addEventListener('pointerdown', (e) => { y0 = e.clientY; }); el.firstChild.addEventListener('pointermove', (e) => { if (y0 != null && e.clientY - y0 > 70) { y0 = null; L.close(); } }); return L;
}
export function card(kids, { soft = false, onClose, tape = true, veil = '' } = {}) { const el = h('div.card.on', { role: 'dialog' }, tape && h('div.tape'), kids); return layer(el, veil, onClose, soft); }
export const ask = (title, text, yes, no = '아니요', { icon: ic, danger } = {}) => new Promise((ok) => { const L = card([ic && h('div', { html: icon(ic), style: { fontSize: '40px', margin: '-6px 0 6px' } }), h('h2', {}, title), text && h('p', {}, text), h('div.btns', {}, btn('btn wide' + (danger ? ' lav' : ''), yes, () => { L.r = true; L.close(); }), no && btn('btn cream wide', no, () => L.close()))], { soft: true, onClose: () => ok(!!L.r) }); });
let toastEl = null, tt = 0;
export function toast(text, ic) { if (toastEl) toastEl.remove(); toastEl = h('div.toast', { html: (ic ? icon(ic) : '') + '<span></span>', role: 'status' }); $('span', toastEl).textContent = text; root().append(toastEl); const el = toastEl; requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in'))); clearTimeout(tt); tt = setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 300); }, 2100); }

// 숫자가 또르르 올라간다
export function count(el, to, ms = 450) { const from = el._n || 0; el._n = to; const t0 = performance.now(); const id = el._c = (el._c || 0) + 1; const f = (t) => { if (el._c !== id) return; const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3; el.textContent = Math.round(from + (to - from) * e).toLocaleString('ko-KR'); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }
// 말풍선: 한 글자씩, 친구 목소리와 함께
export function speak(el, text, pitch = 1, hold = 2400) { clearTimeout(el._h); clearInterval(el._i); el.textContent = ''; el.classList.add('in'); let i = 0; audio.babble(text, pitch); const full = h('span', { style: { visibility: 'hidden' } }, text), show = h('span'); el.append(show, full); el._i = setInterval(() => { i++; show.textContent = text.slice(0, i); full.textContent = text.slice(i); if (i >= text.length) clearInterval(el._i); }, 34); if (hold) el._h = setTimeout(() => el.classList.remove('in'), hold + text.length * 40); }
