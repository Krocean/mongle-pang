// 손가락 엔진: 누르고, 문지르고, 쭉 당기고, 번쩍 들어 올린다.
// 화면은 카메라와 친구 목록만 알려 주면 된다. 집이든 사진관이든 똑같은 손맛이 난다.
// 손끝은 처음에 살갗에 붙어 있다가(grip) 그보다 멀어지면 미끄러지고, 몸 밖으로 나가면 가장자리를 잡고 늘인다
import * as THREE from '../../vendor/three-slim.js';
import { audio, haptic } from '../audio/audio.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), INSET = .085, UP = .34, PINCH = 1.5;

export class Hand {
  // o.world(): {camera, W, H}   o.figs(): 만질 수 있는 피규어들   o.lift: 들어 올릴 수 있는지
  // 알림: down hold stroke pull(f,길이,t) lift carry(f,자리,t,e)→더 들 높이, 못 옮기면 null  tap let(f,길이,t) off drop
  constructor(o) { this.o = o; this.on = new Map(); this._o = V(); this._d = V(); this._w = V(); this._n = V(); }
  get busy() { return this.on.size > 0; }
  of(id) { return this.on.get(id) || null; }
  holds(f) { for (const t of this.on.values()) if (t.f === f) return true; return false; }

  ray(x, y) { const w = this.o.world(), c = w.camera, a = x / w.W * 2 - 1, b = 1 - y / w.H * 2; this._o.set(a, b, -1).unproject(c); this._d.set(a, b, 1).unproject(c).sub(this._o).normalize(); return this; }   // 퍼즐처럼 비스듬히 눕힌 화면에서도 맞게
  hit(f, x, y) { this.ray(x, y); return f.pick(this._o, this._d); }
  // 손끝에서 가장 가까운 친구. 손가락은 뭉툭하니까 살짝 빗나가도 잡힌다
  find(x, y) {
    const at = (X, Y) => { let b = null; for (const f of this.o.figs()) { const h = this.hit(f, X, Y); if (h && (!b || h.t < b.h.t)) b = { f, h, x: X, y: Y }; } return b; };
    const b = at(x, y); if (b) return b; for (const r of [9, 18]) for (let i = 0; i < 8; i++) { const q = at(x + Math.cos(i * .785) * r, y + Math.sin(i * .785) * r); if (q) return q; } return null;
  }

  down(id, x, y) {
    const b = this.find(x, y); if (!b) return null; const { f, h } = b, k = f.press(h.p, h.n); if (k < 0) return null; if (this.on.has(id)) this.up(id, true);
    const t = { id, f, k, x, y, x0: x, y0: y, ax: b.x, ay: b.y, a: h.p.clone(), n: h.n.clone(), t: 0, far: 0, len: 0, trav: 0, rub: 0, step: 0, hold: false, ex: null, up: 0, vx: 0 };
    this.on.set(id, t); audio.squish(1.3 * f.feel.snd, .45); haptic('light'); this.o.down?.(f, t); return t;
  }
  move(id, x, y) { const t = this.on.get(id); if (!t) return false; t.x = x; t.y = y; t.far = Math.max(t.far, Math.hypot(x - t.x0, y - t.y0)); return true; }
  // 손을 뗀다. 톡 건드린 것인지, 쭉 당겼다 놓은 것인지, 지그시 누르다 뗀 것인지 알려 준다
  up(id, cancel = false) {
    const t = this.on.get(id); if (!t) return null; this.on.delete(id); const { f } = t, F = f.feel, hung = f.hung && !this.holds(f), m = f.free(t.k); t.m = m;
    if (hung) { t.kind = 'drop'; audio.tone(74, { g: .05, d: .22, slide: -10, bright: 0, wet: .1 }); this.o.drop?.(f, t); }
    else if (m > .2) { t.kind = 'let'; audio.boing(m * 5 * F.snd); audio.squish(1.5 * F.snd, .3); haptic('mid'); f.express(m > .5 ? 'swirl' : 'happy', m > .5 ? 'wave' : 'open', .8); this.o.let?.(f, m, t); }
    else if (!cancel && t.t < .32 && t.far < 10) { t.kind = 'tap'; haptic('light'); f.squish(-4.5); this.o.tap?.(f, t); }
    else { t.kind = 'off'; if (t.hold) audio.squish(.8 * F.snd, .22); this.o.off?.(f, t); }
    return t;
  }
  drop() { for (const id of [...this.on.keys()]) this.up(id, true); }

  update(dt) { for (const t of this.on.values()) this.step(t, dt); }
  // 닿은 자리를 지나 화면을 마주 보는 판 위에서 손끝이 가리키는 곳(세상 좌표)
  plane(t, a) { const f = t.f, w = this._w.copy(a).applyMatrix4(f.mesh.matrixWorld), n = this._n.setFromMatrixColumn(this.o.world().camera.matrixWorld, 2), k = w.sub(this._o).dot(n) / this._d.dot(n); return w.copy(this._o).addScaledVector(this._d, k); }
  step(t, dt) {
    const { f } = t, F = f.feel; t.t += dt; if (f.hung) { if (t.up) this.carry(t, dt); return; }
    let h = this.hit(f, t.x, t.y), q = h ? h.p : this.plane(t, t.a).applyMatrix4(f._i); const from = t.a.clone(); let dx = q.x - t.a.x, dy = q.y - t.a.y, dz = q.z - t.a.z, len = Math.hypot(dx, dy, dz);
    if (h) {                                                   // 몸 위에서는 쩍 붙었다가 조금씩 미끄러진다
      t.ex = null; if (len > F.grip) { const s = (1 - F.grip * .8 / len) * (1 - Math.exp(-dt * 17)), x = t.ax + (t.x - t.ax) * s, y = t.ay + (t.y - t.ay) * s, g = this.hit(f, x, y); if (g) { t.a.copy(g.p); t.n.copy(g.n); t.ax = x; t.ay = y; } else { t.ax = t.x; t.ay = t.y; t.a.copy(h.p); t.n.copy(h.n); } }
    } else {                                                   // 몸 밖: 가장자리까지 미끄러져 거기를 꼬집고 늘인다
      if (!t.ex || Math.hypot(t.x - t.fx, t.y - t.fy) > 3) { let lo = 0, hi = 1; for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (this.hit(f, t.ax + (t.x - t.ax) * m, t.ay + (t.y - t.ay) * m)) lo = m; else hi = m; } t.ex = [t.ax + (t.x - t.ax) * lo, t.ay + (t.y - t.ay) * lo]; t.fx = t.x; t.fy = t.y; }
      const [ex, ey] = t.ex, e = this.hit(f, ex, ey); if (e) { const gap = e.p.distanceTo(t.a); if (gap > INSET * 1.15) { const s = (1 - INSET / gap) * (1 - Math.exp(-dt * 20)), x = t.ax + (ex - t.ax) * s, y = t.ay + (ey - t.ay) * s, g = this.hit(f, x, y); if (g) { t.a.copy(g.p); t.n.copy(g.n); t.ax = x; t.ay = y; } } }
      this.ray(t.x, t.y); q = this.plane(t, t.a).applyMatrix4(f._i);
    }
    dx = q.x - t.a.x; dy = q.y - t.a.y; dz = q.z - t.a.z; len = Math.hypot(dx, dy, dz); const lim = h ? F.grip * 1.3 : F.reach, m = lim * (1 - Math.exp(-len * (h ? 1 : PINCH) / lim)), s = len > 1e-4 ? m / len : 0; f.pinch(t.k, !h); t.len = h ? 0 : m; f.slide(t.k, t.a, t.n); f.tug(t.k, dx * s, dy * s, dz * s);
    f.look((q.x - f.f.cx) * 1.6, (q.y - f.f.y) * 1.6);
    if (h) { t.trav += from.distanceTo(t.a); if (t.trav > .5) { t.trav = 0; t.rub++; audio.squish((1.5 + Math.random() * .25) * F.snd, .16); this.o.stroke?.(f, t); } }
    const n = Math.floor(m / .14); if (!h && n !== t.step) { t.step = n; audio.squish((1.35 - m * .45) * F.snd, .3); haptic('tick'); this.o.pull?.(f, m, t); }
    if (!t.hold && t.t > .34 && t.far < 12) { t.hold = true; f.express('squeeze', 'wave', .7); audio.squish(.9 * F.snd, .35); haptic('tick'); this.o.hold?.(f, t); }
    if (this.o.lift && !h && dy > UP && dy > Math.abs(dx) * 1.15 && t.a.y > f.H * .5 && f.y <= .001) { f.hung = 1; t.up = 1; t.lt = 0; audio.boing(3); haptic('mid'); f.express('wide', 'o', .9); this.o.lift(f, t); }
  }
  // 대롱대롱: 잡은 자리는 손끝에 붙어 있고 몸은 그 아래로 늘어져 흔들린다
  carry(t, dt) {
    const { f } = t, c = this.o.world().camera, s = f.root.getWorldScale(this._n).y, e = 1 - Math.exp(-dt * 16), st = .13, top = f.at(t.a.y) + st; t.lt += dt; this.ray(t.x, t.y); const base = f.root.getWorldPosition(V());
    let lift = f.lift, sx = 0;
    // 화면이 옮겨 줄 수 있으면(집): 손끝 아래 바닥으로 데려간다. 아니면 제자리에서 위로만
    const goal = Math.min(.5, t.lt * 3), y = base.y + (Math.max(goal, lift) + top) * s, k = (y - this._o.y) / this._d.y, high = this.o.carry && k > 0 ? this.o.carry(f, V(this._o.x + this._d.x * k, y, this._o.z + this._d.z * k), t, e) : null;
    if (high != null) { lift += (goal + high - lift) * e; const was = base.x; f.root.updateWorldMatrix(true, false); sx = (f.root.getWorldPosition(base).x - was) / Math.max(dt, .001) / s; }
    else { const n = this._n.setFromMatrixColumn(c.matrixWorld, 2), a = V(t.a.x, t.a.y, t.a.z).applyMatrix4(f.root.matrixWorld), k = a.sub(this._o).dot(n) / this._d.dot(n), w = V().copy(this._o).addScaledVector(this._d, k), want = clamp((w.y - base.y) / s - top, 0, this.o.high || .9), was = f.dx || 0; lift += (want - lift) * e; f.dx = was + (clamp((w.x - base.x) / s - t.a.x, -.9, .9) - was) * e; sx = (f.dx - was) / Math.max(dt, .001); }
    f.lift = lift; t.vx += (sx - t.vx) * (1 - Math.exp(-dt * 10)); f.tug(t.k, 0, st, 0); f.slide(t.k, t.a, t.n); f.swing(t.a.y, t.vx); f.look(0, .7); if (t.lt > 1.1 && !t.wee) { t.wee = 1; f.express('happy', 'open', 2.5); audio.say('hehe'); }
  }
}
