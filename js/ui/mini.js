// 작은 2D 판 그림: 여행 미리보기, 정답 다시보기, 공유 카드
import { JELLY_HEX } from '../gfx/jelly.js';
import { SHAPES } from '../game/logic.js';
export function rr(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };
export function jelly(g, x, y, s, c, { wax = 0, fruit = 0, a = 1 } = {}) {
  const hex = typeof c === 'number' ? JELLY_HEX[c] : c, p = s * .04, w = s - p * 2; g.save(); g.globalAlpha = a; g.translate(x + p, y + p); rr(g, 0, 0, w, w, s * .26); g.fillStyle = shade(hex, -.16); g.fill(); rr(g, 0, 0, w, w * .9, s * .26); const l = g.createLinearGradient(0, 0, 0, w); l.addColorStop(0, shade(hex, .28)); l.addColorStop(1, hex); g.fillStyle = l; g.fill(); g.fillStyle = 'rgba(255,255,255,.62)'; rr(g, w * .16, w * .13, w * .34, w * .13, w * .07); g.fill(); g.beginPath(); g.arc(w * .62, w * .195, w * .05, 0, 7); g.fill();
  if (wax) { rr(g, 0, 0, w, w, s * .24); g.fillStyle = 'rgba(255,253,250,.74)'; g.fill(); g.strokeStyle = 'rgba(214,190,200,.9)'; g.lineWidth = s * .035; g.beginPath(); g.moveTo(w * .22, w * .3); g.lineTo(w * .46, w * .5); g.lineTo(w * .38, w * .78); g.moveTo(w * .46, w * .5); g.lineTo(w * .8, w * .42); g.stroke(); }
  if (fruit) { g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(w * .5, w * .53, w * .27, 0, 7); g.fill(); g.fillStyle = fruit; g.beginPath(); g.arc(w * .5, w * .53, w * .17, 0, 7); g.fill(); } g.restore();
}
export function board(g, x, y, S, cells, { base = '#FFFAF6', dent = '#F4E1E4', fruit = '#FF5B7F', r = .05 } = {}) {
  const pad = S * .035, s = (S - pad * 2) / 8; rr(g, x, y, S, S, S * r * 1.6); g.fillStyle = base; g.fill(); for (let i = 0; i < 64; i++) { const cx = x + pad + (i & 7) * s, cy = y + pad + (i >> 3) * s, c = cells[i]; if (c) jelly(g, cx, cy, s, c.c, { wax: c.k === 1, fruit: c.k === 2 ? fruit : 0 }); else { rr(g, cx + s * .06, cy + s * .06, s * .88, s * .88, s * .22); g.fillStyle = dent; g.fill(); } } return { s, pad };
}
export const cv = (w, h, css) => { const k = Math.min(2.5, Math.max(1.5, window.devicePixelRatio || 2)), c = document.createElement('canvas'); c.width = w * k; c.height = h * k; c.style.width = (css || w) + 'px'; c.style.height = (css ? h * css / w : h) + 'px'; const g = c.getContext('2d'); g.scale(k, k); return [c, g]; };
// 벽에 거는 도감 포스터: 가장 최근에 만난 여섯
export function poster(ims) {
  const c = document.createElement('canvas'), W = c.width = 360, T = c.height = 490, g = c.getContext('2d'); g.fillStyle = '#FFF6EA'; g.fillRect(0, 0, W, T); g.fillStyle = '#FF7DA2'; g.fillRect(0, 0, W, 74); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '400 38px "Bagel Fat One",NSR,sans-serif'; g.fillText('디저트 도감', W / 2, 51);
  const bg = ['#FFDCE5', '#FFEFC4', '#DDF3E4', '#E6DEFB', '#D7EDFC', '#FFE3D3']; for (let i = 0; i < 6; i++) { const x = 16 + (i % 2) * 168, y = 88 + Math.floor(i / 2) * 132; g.fillStyle = bg[i]; g.beginPath(); g.roundRect ? g.roundRect(x, y, 160, 122, 22) : g.rect(x, y, 160, 122); g.fill(); if (ims[i]) g.drawImage(ims[i], x + 19, y, 122, 122); else { g.fillStyle = '#ffffffb0'; g.font = '400 54px "Bagel Fat One",NSR,sans-serif'; g.fillText('?', x + 80, y + 80); } }
  return c;
}
export { SHAPES };
