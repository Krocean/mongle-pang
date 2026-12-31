// 사진기: 지금 장면을 원하는 크기로 또렷하게 찍어 캔버스로 돌려준다 (배경을 비우면 투명)
import * as THREE from '../../vendor/three.slim.js';
import { view } from './view.js';
import { SHAPES } from './shapes.js';
import { friend } from './forge.js';
import { ENV, applyTime } from './env.js';
export function snap(scene, camera, w, h, bg = null) {
  const r = view.gl, max = r.capabilities.maxTextureSize || 4096, k = Math.min(1, max / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
  const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 }), old = new THREE.Color(), oa = r.getClearAlpha(); r.getClearColor(old);
  r.setRenderTarget(rt); r.setClearColor(bg || 0x000000, bg ? 1 : 0); r.clear(); r.render(scene, camera); const px = new Uint8Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, px); r.setRenderTarget(null); r.setClearColor(old, oa); rt.dispose();
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data;
  for (let y = 0; y < h; y++) { const s = (h - 1 - y) * w * 4, t = y * w * 4; for (let x = 0; x < w * 4; x += 4) { const a = px[s + x + 3]; if (!a) continue; const q = a === 255 ? 1 : 255 / a; d[t + x] = px[s + x] * q; d[t + x + 1] = px[s + x + 1] * q; d[t + x + 2] = px[s + x + 2] * q; d[t + x + 3] = a; } }
  g.putImageData(im, 0, 0); return c;
}
// 친구 증명사진: 공유 카드에 쓰는 큰 그림
export async function portrait(id, size, { skin = null, eye = 'happy', mouth = 'open', cheer = true, yaw = .2, tilt = -.06 } = {}) {
  const f = await friend(id, { res: 48, skin }), t = ENV.name; applyTime('day'); const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, .1, 60); scene.add(f.root); f.express(eye, mouth, 9); if (cheer) f.cheerT = 9; f.root.rotation.set(0, yaw, tilt); for (let i = 0; i < 30; i++) f.update(.016);
  const H = f.H + .12, D = 5 * Math.max(1.04, H / 1.02), y = H * .5 - .02; cam.position.set(0, y + Math.sin(.1) * D, Math.cos(.1) * D); cam.lookAt(0, y, 0); cam.updateMatrixWorld(); const c = snap(scene, cam, size, size); f.dispose(); if (t) applyTime(t); return c;
}
// 그림 둘레에 하얀 스티커 테두리
export function diecut(img, r = 10, fill = '#fff', edge = '#EBD3DB') {
  const w = img.width, h = img.height, o = document.createElement('canvas'); o.width = w; o.height = h; const g = o.getContext('2d'), s = document.createElement('canvas'); s.width = w; s.height = h; const q = s.getContext('2d');
  for (const [rad, col] of [[r + Math.max(1.5, r * .16), edge], [r, fill]]) { q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, w, h); for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; q.drawImage(img, Math.cos(a) * rad, Math.sin(a) * rad); } q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, w, h); g.drawImage(s, 0, 0); }
  g.drawImage(img, 0, 0); return o;
}
export { SHAPES };
