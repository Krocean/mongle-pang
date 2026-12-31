// 렌더러와 메인 루프. 화면(월드)은 여러 개지만 그리는 건 언제나 하나.
import * as THREE from '../../vendor/three.slim.js';
import { ENV } from './env.js';

export const view = { W: 390, H: 844, dpr: 2, world: null, gl: null, t: 0, safe: { t: 0, b: 0 }, tick: new Set(), low: false, ok: false };
let acc = 0, frames = 0, slow = 0, last = 0;

export function initView(canvas) {
  try { view.gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false }); } catch (e) { return false; }
  view.gl.outputColorSpace = THREE.LinearSRGBColorSpace; view.gl.autoClear = true; view.gl.setClearColor('#FFE9EC');
  view.ok = true; view.dprCap = Math.min(window.devicePixelRatio || 1, 2); view.dpr = view.dprCap;
  resize(); window.addEventListener('resize', resize); window.visualViewport?.addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); view.lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { view.lost = false; });
  requestAnimationFrame(loop); return true;
}
export function resize() {
  const el = view.gl.domElement.parentElement || document.body, W = Math.max(280, el.clientWidth), H = Math.max(420, el.clientHeight);
  const cs = getComputedStyle(document.documentElement); view.safe.t = parseFloat(cs.getPropertyValue('--sat')) || 0; view.safe.b = parseFloat(cs.getPropertyValue('--sab')) || 0;
  view.W = W; view.H = H; view.gl.setPixelRatio(view.dpr); view.gl.setSize(W, H, true); view.world?.resize?.(W, H, view.safe);
}
export function useWorld(w) { if (view.world === w) return; view.world?.leave?.(); view.world = w; w?.resize?.(view.W, view.H, view.safe); w?.enter?.(); }

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - last) / 1000 || .016, .06); last = now;
  if (document.hidden || view.lost) return;
  view.t += dt; ENV.uniforms.uTime.value = view.t;
  for (const f of view.tick) f(dt);
  const w = view.world; if (!w || view.rest) return;                 // 종이 화면이 덮고 있으면 3D는 쉰다
  w.update(dt); view.gl.render(w.scene, w.camera); view.frames = (view.frames || 0) + 1;
  // 버벅이면 해상도를 살짝 낮춰서 손맛을 지킨다
  acc += dt; frames++;
  if (acc > 1.2) { const ms = acc / frames * 1000; slow = ms > 23 ? slow + 1 : 0; if (slow >= 2 && view.dpr > 1.25) { view.dpr = Math.max(1.25, view.dpr - .35); slow = 0; resize(); } view.ms = ms; acc = 0; frames = 0; }
}
