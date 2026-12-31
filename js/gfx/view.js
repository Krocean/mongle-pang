// 렌더러와 메인 루프. 화면(월드)은 여러 개지만 그리는 건 언제나 하나.
import * as THREE from '../../vendor/three-slim.js';
import { ENV } from './env.js';

export const view = { W: 390, H: 844, dpr: 2, world: null, gl: null, t: 0, safe: { t: 0, b: 0 }, tick: new Set(), ok: false, touch: false, touched: 0, wait: false };
let acc = 0, frames = 0, last = 0, beat = 0, gap = 16.7, skip = 0, size = '';

export function initView(canvas) {
  try { view.gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false }); } catch (e) { return false; }
  view.gl.outputColorSpace = THREE.LinearSRGBColorSpace; view.gl.autoClear = true; view.gl.debug.checkShaderErrors = /[?&]gl\b/.test(location.search);   // 셰이더 검사는 개발할 때만(?gl): 기다리느라 화면이 멈춘다
  view.gl.setOpaqueSort((a, b) => a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id);   // 앞에 있는 것부터 그려서 가려질 곳은 건너뛴다
  view.gl.setClearColor('#FFE9EC');
  view.ok = true; view.dprCap = Math.min(window.devicePixelRatio || 1, 2); view.dpr = view.dprCap;
  resize(); window.addEventListener('resize', resize); window.visualViewport?.addEventListener('resize', resize);
  // 앱을 오가면 그래픽 연결이 끊기기도 한다(특히 아이폰). 돌아오면 그림자를 다시 굽고, 끝내 안 돌아오면 onDead가 새로 연다
  let t = 0; const wait = () => { clearTimeout(t); t = setTimeout(() => { if (!view.lost) return; if (document.hidden) wait(); else view.onDead?.(); }, 3500); };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); view.lost = true; wait(); });
  canvas.addEventListener('webglcontextrestored', () => { view.lost = false; clearTimeout(t); if (view.world) view.world.dirty = true; size = ''; resize(); });
  requestAnimationFrame(loop); return true;
}
export function resize() {
  const el = view.gl.domElement.parentElement || document.body, W = Math.max(280, el.clientWidth), H = Math.max(420, el.clientHeight);
  const cs = getComputedStyle(document.documentElement); view.safe.t = parseFloat(cs.getPropertyValue('--sat')) || 0; view.safe.b = parseFloat(cs.getPropertyValue('--sab')) || 0;
  view.W = W; view.H = H; const k = `${W} ${H} ${view.dpr}`; if (k !== size) { size = k; view.gl.setPixelRatio(view.dpr); view.gl.setSize(W, H, true); skip = 99; }   // 지워진 화면이 보이지 않게 다음 장은 거르지 않고 그린다
  view.world?.resize?.(W, H, view.safe);
}
// 셰이더를 한꺼번에 맡긴다. 다 됐는지 물어볼 수 있는 휴대폰이면 그때까지 기다릴 수 있게 약속을 돌려준다
export const prepare = (scene, camera) => view.gl.extensions.has('KHR_parallel_shader_compile') ? view.gl.compileAsync(scene, camera) : Promise.resolve(view.gl.compile(scene, camera));
export function useWorld(w) { if (view.world === w) return; view.world?.leave?.(); view.world = w; w?.resize?.(view.W, view.H, view.safe); w?.enter?.(); }

export const draw = (w, dt = .016) => w.render ? w.render(view.gl, dt) : view.gl.render(w.scene, w.camera);
function loop(now) {
  requestAnimationFrame(loop);
  // 화면이 몇 번 바뀌는지(60·90·120Hz) 재서 초당 60번 안팎으로 맞춘다. 손을 대고 있으면 더 매끄럽게, 가만히 있으면 절반만
  const d = now - beat; beat = now; if (d > 5 && d < 60) gap = d < gap ? Math.max(6.6, d) : gap + (Math.min(d, 17) - gap) * .01;
  if (view.touch) view.touched = view.t; const lazy = view.t - view.touched > 1.6 && !!view.world?.idle?.(), goal = view.touch ? 8.5 : lazy ? 33.4 : 16.8; if (++skip < Math.floor(goal / gap + .2)) return; skip = 0;
  const dt = Math.min((now - last) / 1000 || .016, .06); last = now;
  if (document.hidden || view.lost || view.wait) return;
  view.t += dt; ENV.uniforms.uTime.value = view.t;
  for (const f of view.tick) f(dt);
  const w = view.world; if (!w || view.rest) return;                 // 종이 화면이 덮고 있으면 3D는 쉰다
  if (lazy) acc = frames = 0; else { if (acc > 1.2) { tune(view.ms = acc / frames * 1000); acc = 0; frames = 0; } acc += dt; frames++; }   // 해상도를 바꾸면 화면이 지워지므로 그리기 바로 앞에서 바꾼다
  w.update(dt); draw(w, dt); view.frames = (view.frames || 0) + 1;
}

// 버벅이면 해상도를 낮춰서 손맛을 지킨다. 낮춰도 빨라지지 않으면(저전력 모드의 30프레임 제한처럼) 흐리기만 하니 원래대로 되돌린다
const Q = { slow: 0, step: 0, skip: 0, base: 0, ok: 0 }, sharp = (d) => { Q.skip = 1; if (d !== view.dpr) { view.dpr = d; resize(); } };
export function tune(ms) {
  const lo = Math.min(1.25, view.dprCap), mid = (lo + view.dprCap) / 2; if (Q.skip) { Q.skip = 0; return; }          // 크기를 바꾼 직후 구간은 재지 않는다
  if (Q.step === 0) { Q.slow = ms > Math.max(23, Q.ok * 1.3) ? Q.slow + 1 : 0; if (Q.slow < 2) return; Q.slow = 0; if (view.dpr > lo) { Q.base = ms; Q.step = 1; sharp(lo); } else Q.ok = ms; return; }
  if (Q.step === 1) { Q.step = 0; Q.ok = ms; if (ms > Q.base * .85) sharp(view.dprCap); else if (ms < 19) { Q.step = 2; sharp(mid); } return; }
  Q.step = 0; if (ms > 21) sharp(lo); Q.ok = Math.min(ms, 21);
}
