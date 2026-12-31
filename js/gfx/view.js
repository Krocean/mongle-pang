// 렌더러와 메인 루프. 화면(월드)은 여러 개지만 그리는 건 언제나 하나.
import * as THREE from '../../vendor/three.slim.js';
import { ENV } from './env.js';

export const view = { W: 390, H: 844, dpr: 2, world: null, gl: null, t: 0, safe: { t: 0, b: 0 }, tick: new Set(), low: false, ok: false };
let acc = 0, frames = 0, last = 0;

export function initView(canvas) {
  try { view.gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false }); } catch (e) { return false; }
  view.gl.outputColorSpace = THREE.LinearSRGBColorSpace; view.gl.autoClear = true; view.gl.setClearColor('#FFE9EC');
  view.ok = true; view.dprCap = Math.min(window.devicePixelRatio || 1, 2); view.dpr = view.dprCap;
  resize(); window.addEventListener('resize', resize); window.visualViewport?.addEventListener('resize', resize);
  // 앱을 오가면 그래픽 연결이 끊기기도 한다(특히 아이폰). 돌아오면 그림자를 다시 굽고, 끝내 안 돌아오면 onDead가 새로 연다
  let t = 0; const wait = () => { clearTimeout(t); t = setTimeout(() => { if (!view.lost) return; if (document.hidden) wait(); else view.onDead?.(); }, 3500); };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); view.lost = true; wait(); });
  canvas.addEventListener('webglcontextrestored', () => { view.lost = false; clearTimeout(t); if (view.world) view.world.dirty = true; resize(); });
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
  acc += dt; frames++; if (acc > 1.2) { tune(view.ms = acc / frames * 1000); acc = 0; frames = 0; }
}

// 버벅이면 해상도를 낮춰서 손맛을 지킨다. 낮춰도 빨라지지 않으면(저전력 모드의 30프레임 제한처럼) 흐리기만 하니 원래대로 되돌린다
const Q = { slow: 0, step: 0, skip: 0, base: 0, ok: 0 }, sharp = (d) => { Q.skip = 1; if (d !== view.dpr) { view.dpr = d; resize(); } };
export function tune(ms) {
  const lo = Math.min(1.25, view.dprCap), mid = (lo + view.dprCap) / 2; if (Q.skip) { Q.skip = 0; return; }          // 크기를 바꾼 직후 구간은 재지 않는다
  if (Q.step === 0) { Q.slow = ms > Math.max(23, Q.ok * 1.3) ? Q.slow + 1 : 0; if (Q.slow < 2) return; Q.slow = 0; if (view.dpr > lo) { Q.base = ms; Q.step = 1; sharp(lo); } else Q.ok = ms; return; }
  if (Q.step === 1) { Q.step = 0; Q.ok = ms; if (ms > Q.base * .85) sharp(view.dprCap); else if (ms < 19) { Q.step = 2; sharp(mid); } return; }
  Q.step = 0; if (ms > 21) sharp(lo); Q.ok = Math.min(ms, 21);
}
