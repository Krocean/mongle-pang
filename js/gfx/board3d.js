// 퍼즐 화면의 3D: 실리콘 몰드 판, 젤리, 손끝 드래그, 터지는 맛.
import * as THREE from '../../vendor/three.slim.js';
import { SHAPES } from '../game/logic.js';
import { KIND } from '../game/run.js';
import { Spring, EYE, MOUTH } from './figure.js';
import { Jellies, JELLY, ICON, SLANT } from './jelly.js';
import { Bits, Sprites, Backdrop, SPR } from './fx.js';
import { clamp, lerp } from '../core/util.js';
import { ENV } from './env.js';
import { rgb } from './sdf.js';

const FACES = [[EYE.dot, MOUTH.cat], [EYE.dot, MOUTH.smile], [EYE.dot, MOUTH.small], [EYE.dot, MOUTH.o], [EYE.happy, MOUTH.cat], [EYE.dot, MOUTH.tri], [EYE.dot, MOUTH.tongue], [EYE.line, MOUTH.small]];
const faceId = (e, m) => e + m * 32 + 1;
const cx = (i) => (i & 7) - 3.5, cy = (i) => 3.5 - (i >> 3);
let seed = 1;

const BASE_FRAG = /* glsl */`
precision highp float; varying vec2 vP; uniform sampler2D uOcc, uFx; uniform vec3 uBase, uDent, uRimC, uGhost, uShadow, uShade, uKeyCol; uniform float uTime, uPulse;
float rr(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q,0.)) + min(max(q.x,q.y),0.) - r; }
void main(){
  vec2 p = vP; float dO = rr(p, vec2(4.3), .66);
  float sh = smoothstep(.75, -.35, rr(p - vec2(.1,-.34), vec2(4.2), .8)); vec4 o = vec4(uShadow, sh * .34);
  float in0 = smoothstep(.018, -.018, dO);
  if (in0 > 0.) {
    vec2 e = vec2(.03, 0.); vec2 gr = normalize(vec2(rr(p+e.xy, vec2(4.3), .66) - rr(p-e.xy, vec2(4.3), .66), rr(p+e.yx, vec2(4.3), .66) - rr(p-e.yx, vec2(4.3), .66)) + 1e-5);
    float bev = smoothstep(-.24, -.02, dO), lit = dot(gr, normalize(vec2(-.5, .8)));
    vec3 c = uBase; c = mix(c, vec3(1.), bev * max(lit, 0.) * .85); c = mix(c, uDent * .93, bev * max(-lit, 0.) * .8);
    c = mix(c, vec3(1.), smoothstep(-.3, -.24, dO) * smoothstep(-.18, -.24, dO) * .5);
    vec2 g = p + 4., id = floor(g), f = fract(g) - .5;
    if (all(greaterThanEqual(id, vec2(0.))) && all(lessThan(id, vec2(8.)))) {
      vec4 fx = texture2D(uFx, (id + .5) / 8.);
      float d = rr(f, vec2(.462), .19), fill = smoothstep(.014, -.014, d);
      float up = smoothstep(.0, -.2, rr(f - vec2(.05, -.075), vec2(.46), .2));          // 위쪽 안그늘
      vec3 dent = mix(uDent * .925, uDent, up); dent = mix(dent, mix(uDent, vec3(1.), .75), smoothstep(-.1, 0., d) * smoothstep(-.1, .5, dot(f, normalize(vec2(.5, -.86)))) * .9);
      float chk = mod(id.x + id.y, 2.); dent *= 1. - chk * .012;
      c = mix(c, dent, fill);
      if (fx.g > .01) { float s = .5 + .5*sin(uTime*7. - (id.x + id.y)*.55); c = mix(c, mix(uGhost, vec3(1.), .5), fill * fx.g * (.35 + .3*s)); }
      if (fx.r > .01) { float ring = smoothstep(.05, .0, abs(d + .05)); c = mix(c, uGhost, fill * fx.r * (.42 + .1*sin(uTime*5.)) + ring * fx.r * .5); }
      if (fx.b > .01) { float a = atan(f.y, f.x); float dash = step(.0, sin(a*14. + uTime*3.)); c = mix(c, uGhost, fill * fx.b * .28 + smoothstep(.045, .02, abs(d + .06)) * dash * fx.b * .9); }
      c = mix(c, vec3(1.), fx.a * fill);
    }
    // 젤리를 통과해 바닥에 모인 색깔 빛
    vec4 k = texture2D(uOcc, (g + vec2(-.3, .38)) / 8.), k2 = texture2D(uOcc, g / 8.); vec3 kc = k.rgb / max(k.a, .02);
    float edge = smoothstep(.22, -.06, max(abs(p.x), abs(p.y)) - 4.08), near = smoothstep(.0, .75, k.a);
    c = mix(c, c * mix(vec3(1.), kc, .62), near * .62 * edge);
    c = mix(c, mix(kc, vec3(1.), .42), smoothstep(.35, .95, k.a) * (1. - smoothstep(.2, .8, k2.a)) * .5 * edge);
    c = mix(c, c * mix(uShade, vec3(1.), .3), smoothstep(.3, .6, k2.a) * .4);
    o = mix(o, vec4(c * mix(vec3(1.), uKeyCol, .8), 1.), in0);
  }
  gl_FragColor = o;
}`;

class Jel {
  constructor(c, k, face, fruit) {
    this.c = JELLY[c]; this.ci = c; this.kind = k; this.seed = Math.random(); this.id = seed++;
    this.icon = k === KIND.fruit ? fruit : k === KIND.candy ? ICON.candy : c; this.mode = k === KIND.wax ? 1 : k ? 2 : 0;
    this.face = face ? 1 + Math.floor(Math.random() * FACES.length) : 0; if (this.mode) this.face = 0;
    this.x = this.y = 0; this.z = 0; this.s = 1; this.ss = 1; this.a = 1; this.flash = 0; this.puff = 1;
    this.sq = new Spring(330, 13, 1); this.lx = new Spring(210, 11); this.ly = new Spring(210, 11);
    this.blink = 1 + Math.random() * 5; this.open = 1; this.joy = 0; this.land = 0;
  }
}

export class BoardWorld {
  constructor() {
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(20, .5, 1, 300);
    this.back = new Backdrop(); this.scene.add(this.back.mesh);
    this.occ = new Float32Array(64 * 4); this.fxv = new Float32Array(64 * 4);
    const tex = (f) => { const t = new THREE.DataTexture(new Uint8Array(256), 8, 8, THREE.RGBAFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = f; t.needsUpdate = true; return t; };
    this.occT = tex(THREE.LinearFilter); this.fxT = tex(THREE.NearestFilter);
    this.bu = { ...ENV.uniforms, uOcc: { value: this.occT }, uFx: { value: this.fxT }, uBase: { value: new THREE.Vector3(1, .96, .95) }, uDent: { value: new THREE.Vector3(.97, .9, .91) }, uRimC: { value: new THREE.Vector3(1, 1, 1) }, uGhost: { value: new THREE.Vector3(1, .5, .6) }, uShadow: { value: new THREE.Vector3(.5, .25, .4) }, uPulse: { value: 0 } };
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.bu, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: BASE_FRAG })); pl.renderOrder = -5; this.base = pl;
    this.rig = new THREE.Group(); this.scene.add(this.rig); this.rig.add(pl);
    // 조각이 놓이는 유리 접시 세 개
    this.pu = { uSize: { value: new THREE.Vector2(4, 1.6) }, uCol: this.bu.uBase, uShadow: this.bu.uShadow };
    this.plate = new THREE.Mesh(new THREE.PlaneGeometry(12, 5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.pu, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `precision highp float; varying vec2 vP; uniform vec2 uSize; uniform vec3 uCol, uShadow;
      float rr(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q,0.)) + min(max(q.x,q.y),0.) - r; }
      void main(){ float w = uSize.x * 2. / 3.; vec2 p = vP; p.x = p.x - w * clamp(floor(p.x / w + .5), -1., 1.); vec2 b = vec2(w * .5 - .1, uSize.y - .06); float d = rr(p, b, .62), s = smoothstep(.5, -.3, rr(p - vec2(.0, -.16), b, .7));
        vec4 o = vec4(uShadow, s * .16); float f = smoothstep(.02, -.02, d); vec3 c = mix(uCol, vec3(1.), .35); float rim = smoothstep(-.12, -.02, d); c = mix(c, vec3(1.), rim * smoothstep(-.4, 1., p.y / b.y)); c = mix(c, uShadow, (1. - smoothstep(0., .5, -d)) * .05);
        o = mix(o, vec4(c, .62 + rim * .3), f); gl_FragColor = o; }` })); this.plate.renderOrder = -6; this.rig.add(this.plate);
    this.jel = new Jellies(190); this.rig.add(this.jel.mesh); this.bits = new Bits(280); this.rig.add(this.bits.mesh); this.spr = new Sprites(140); this.rig.add(this.spr.mesh);
    this.air = new Sprites(20); this.air.mesh.renderOrder = -8; this.scene.add(this.air.mesh);
    this.cells = Array(64).fill(null); this.slots = [null, null, null]; this.dying = []; this.drag = null; this.later = []; this.t = 0;
    this.shx = new Spring(420, 15); this.shy = new Spring(420, 15); this.zoom = new Spring(160, 16, 1); this.ghost = null; this.fruit = ICON.berry; this.calm = false; this.mood = 0; this.cb = {};
    for (let i = 0; i < 12; i++) this.air.add({ k: SPR.dot, fade: true, x: Math.random() * 10 - 5, y: Math.random() * 20 - 10, z: -.5, s1: .1 + Math.random() * .5, a: .1 + Math.random() * .14, life: 7 + Math.random() * 8, t: Math.random() * 7, vy: .25 + Math.random() * .3, loop: (o) => { o.x = Math.random() * 10 - 5; o.y = Math.random() * 18 - 11; } });
  }

  // ---------- 배치 ----------
  resize(W, H, safe) {
    const av = H - safe.t - safe.b, head = 54, tight = av < 700, tray = clamp(av * .165, 102, 138), pt = clamp(av * .115, 56, 104);
    const size = Math.min(W - 16, av - head - tray - pt - 8, 520), cell = size / 8.62, extra = Math.max(0, av - head - tray - pt - size - 8);
    this.cell = cell; this.W = W; this.H = H; this.bx = W / 2; this.top = safe.t + head + pt + extra * .42; this.by = this.top + size / 2; this.ty = this.top + size + extra * .2 + tray * .5 + 4; this.trayH = tray; this.size = size; this.tight = tight; const tw = this.tw = Math.min(W, Math.max(size + 16, 440));
    const vh = H / cell, f = 20, D = vh / 2 / Math.tan(f / 2 * Math.PI / 180), oy = (this.by - H / 2) / cell; const c = this.camera; c.fov = f; c.aspect = W / H; c.near = D * .4; c.far = D * 2;
    c.position.set(0, oy, D); c.rotation.set(0, 0, 0); c.updateProjectionMatrix();
    const sh = new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, SLANT, SLANT * D, 0, 0, 1, 0, 0, 0, 0, 1); c.projectionMatrix.multiply(sh); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    this.back.u.uAsp.value = W / H; this.slotX = [-1, 0, 1].map(k => k * (tw / cell - .56) / 3); this.slotY = (this.by - this.ty) / cell; this.tscale = (s) => Math.min(.64, (tw / 3 - 32) / cell / Math.max(s.w, 3), tray * .8 / cell / Math.max(s.h, 3)); this.plate.position.set(0, this.slotY, -.02); this.pu.uSize.value.set(tw / cell / 2 - .28, tray / cell / 2); this.slots.forEach((s, i) => { if (s) s.ts = this.tscale(s.s); });
    this.onLayout?.({ cell, top: this.top, size, by: this.by, ty: this.ty, tray, pt, head });
    if (this.partner) this.placePartner();
  }
  px(x, y) { return [this.bx + x * this.cell, this.by - y * this.cell]; }
  wx(px, py) { return [(px - this.bx) / this.cell, (this.by - py) / this.cell]; }
  theme(t) { this.night = !!t.dark; this.back.set(t.sky, t.now); document.documentElement.style.setProperty('--hud', t.dark ? '#fff' : '#4A2F3C'); document.documentElement.style.setProperty('--hudw', t.dark ? '#4B3F7D' : '#fff'); const s = (u, h) => u.value.set(...rgb(h)); s(this.bu.uBase, t.base); s(this.bu.uDent, t.dent); s(this.bu.uShadow, t.shadow); this.fruit = ICON[t.fruit || 'berry']; this.back.u.uPat.value = t.pat ? 1 : 0; }

  // ---------- 상태 맞추기 ----------
  load(run, enter = true) {
    this.run = run; this.dying = []; this.later = []; this.drag = null; this.clearGhost(); this.fxv.fill(0);
    run.board.forEach((c, i) => { const o = this.cells[i] = c ? new Jel(c.c, c.k, c.f, this.fruit) : null; if (o) { o.x = cx(i); o.y = cy(i); if (enter) { o.s = 0; o.ss = 0; this.at(.15 + ((i & 7) + (i >> 3)) * .035, () => { o.ss = 1; o.sq.kick(4); }); } } });
    this.fillTray(enter ? .3 : 0);
  }
  at(sec, f) { this.later.push({ t: this.t + sec, f }); }
  fillTray(delay = 0) {
    this.run.tray.forEach((p, i) => {
      this.slots[i] = null; if (!p) return; const s = SHAPES[p.s], sl = { p, s, jels: s.cells.map((c, q) => new Jel(p.c, p.k[q] || 0, q === p.f, this.fruit)), ts: this.tscale(s), born: this.t + delay + i * .085, x: this.slotX[i], y: this.slotY, ok: true, wig: 0 };
      sl.jels.forEach((j) => { j.s = 0; j.x = sl.x; j.y = sl.y - .6; }); this.slots[i] = sl; this.at(delay + i * .085, () => { sl.jels.forEach(j => j.sq.kick(5)); this.cb.deal?.(i); });
    });
    this.checkSlots();
  }
  checkSlots() { this.slots.forEach((s, i) => { if (s) s.ok = this.run.canUse(i); }); }

  // ---------- 드래그 ----------
  hitSlot(px, py) { const [x, y] = this.wx(px, py); if (y > this.slotY + this.trayH / this.cell * .62 || y > -4.35) return -1; let b = -1, bd = 9; this.slotX.forEach((sx, i) => { if (!this.slots[i]) return; const d = Math.abs(x - sx); if (d < bd) { bd = d; b = i; } }); return bd < this.tw / 6 / this.cell * 1.25 ? b : -1; }
  grab(i, px, py, touch = true) { const s = this.slots[i]; if (!s) return false; const [x, y] = this.wx(px, py); this.drag = { i, s, x, y, tx: x, ty: y, k: 0, vx: 0, vy: 0, lift: touch ? 1.45 + s.s.h / 2 : .25 + s.s.h * .1, spot: null }; s.jels.forEach(j => { j.sq.kick(4); }); return true; }
  drop() { const d = this.drag; if (!d) return null; this.drag = null; const r = d.spot; this.clearGhost(); if (!r) { d.s.jels.forEach(j => { j.sq.kick(-3); j.lx.kick((Math.random() - .5) * 6); }); return { i: d.i, spot: null }; } return { i: d.i, spot: r }; }
  move(px, py) { const d = this.drag; if (!d) return; const [x, y] = this.wx(px, py); d.tx = x; d.ty = y; }
  aim(d) {   // 손가락 위치 → 놓을 칸. 살짝 빗나가도 자석처럼 붙는다
    const s = d.s.s, fx = d.x - (s.w - 1) / 2 + 3.5, fy = 3.5 - (d.y + d.lift * d.k) - (s.h - 1) / 2; let b = null, bd = .98;
    for (let y = Math.floor(fy) - 1; y <= fy + 1.6; y++) for (let x = Math.floor(fx) - 1; x <= fx + 1.6; x++) { const q = Math.hypot(x - fx, y - fy); if (q < bd && this.run.fits(d.i, x, y)) { bd = q; b = [x, y]; } }
    return b;
  }
  setGhost(d) {
    const g = d.spot; const key = g ? g.join() : ''; if (key === this.gkey) return; this.gkey = key; this.clearGhost(true); if (!g) { this.cb.aim?.(null); return; }
    const pv = this.run.preview(d.i, g[0], g[1]); this.ghost = pv; const v = JELLY[d.s.p.c]; this.bu.uGhost.value.set(v[0], v[1], v[2]);
    for (const i of pv.cells) this.fxv[i * 4] = 1;
    if (pv.n) for (let i = 0; i < 64; i++) if ((pv.rows >> (i >> 3) & 1) || (pv.cols >> (i & 7) & 1)) { this.fxv[i * 4 + 1] = 1; const j = this.cells[i]; if (j) { j.joy = 1; j.tint = v; } }
    this.cb.aim?.(pv);
  }
  clearGhost(keep) { if (!keep) this.gkey = ''; this.ghost = null; for (let i = 0; i < 64; i++) { this.fxv[i * 4] = this.fxv[i * 4 + 1] = 0; const j = this.cells[i]; if (j) { j.joy = 0; j.tint = null; } } }
  hint(cells, col) { for (let i = 0; i < 64; i++) this.fxv[i * 4 + 2] = 0; if (cells) { for (const i of cells) this.fxv[i * 4 + 2] = 1; if (col != null) this.bu.uGhost.value.set(...JELLY[col]); } }

  // ---------- 연출 ----------
  shake(p) { if (this.calm) return; this.shx.kick((Math.random() - .5) * p); this.shy.kick(-p * .6); }
  ripple(x, y, pow = 5, r = 3.4) { this.cells.forEach((j, i) => { if (!j) return; const dx = cx(i) - x, dy = cy(i) - y, d = Math.hypot(dx, dy); if (d > r || d < .01) return; this.at(d * .028, () => { const f = pow * (1 - d / r); j.sq.kick(-f); j.lx.kick(dx / d * f * .55); j.ly.kick(dy / d * f * .55); }); }); }
  played(ev, i) {                                             // 내려놓기
    const s = this.slots[i]; this.slots[i] = null; const n = ev.placed.length; let mx = 0, my = 0; const dead = new Set(ev.cleared.map(c => c.i));
    ev.placed.forEach((at, q) => { const j = s.jels[q]; j.tx = cx(at); j.ty = cy(at); j.tz = 0; j.fly = 1; j.ss = 1; mx += j.tx / n; my += j.ty / n; if (!dead.has(at) || ev.cracked.some(c => c.i === at)) this.cells[at] = j; else { this.dying.push(j); j.at = at; } j.home = at; });
    this.at(.075, () => { s.jels.forEach(j => { j.sq.kick(-7.5); }); this.ripple(mx, my, 5.2, 3.2); this.cb.land?.(n); });
    if (ev.n) this.burst(ev, .085, mx, my);
    if (ev.newSet) this.at(ev.n ? .32 : .14, () => this.fillTray());
    this.at(.2, () => this.checkSlots());
  }
  burst(ev, t0 = 0, mx = 0, my = 0, step = .021) {
    const order = ev.cleared.slice().sort((a, b) => a.d - b.d), big = ev.n || 1;
    order.forEach((c, k) => { let j = this.cells[c.i]; const d = this.dying.find(o => o.at === c.i && !o.pop); if (d) j = d; else if (j) { this.dying.push(j); this.cells[c.i] = null; } if (!j) return; j.pop = this.t + t0 + .05 + c.d * step * (this.calm ? 1.6 : 1); j.pre = this.t + t0; j.k = k; j.tot = order.length; j.big = big; });
    ev.cracked.forEach((c) => this.at(t0 + .05 + c.d * step, () => { const j = this.cells[c.i]; if (!j) return; j.mode = 0; j.kind = 0; j.flash = .7; j.sq.kick(-8); this.bits.shards(cx(c.i), cy(c.i), .7, 10, 4.2); this.cb.crack?.(c.i); }));
    this.at(t0 + .05, () => { this.shake(1.6 + big * 1.5); this.back.u.uPulse.value = Math.min(1, .25 + big * .25); for (let r = 0; r < 8; r++) { if (ev.rows >> r & 1) this.beam(0, 3.5 - r, 0); if (ev.cols >> r & 1) this.beam(r - 3.5, 0, 1); } });
    if (ev.perfect) this.at(t0 + .3, () => this.finale());
  }
  beam(x, y, v) { for (let i = 0; i < 8; i++) this.spr.add({ k: SPR.glow, x: v ? x : i - 3.5, y: v ? i - 3.5 : y, z: .8, s0: .5, s1: 1.05, a: .55, life: .3, t: -i * .008, c: [1, 1, 1] }); }
  finale() { for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, s = 4 + Math.random() * 9; this.bits.add({ kind: Math.random() < .5 ? 2 : 0, x: 0, y: 0, z: 1, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 5, vz: 4 * Math.random(), r: .1 + Math.random() * .14, c: JELLY[i % 6], life: 1.2 + Math.random() * .7, g: 13 }); } this.spr.sparkle(0, 0, 22, 4.4); this.spr.add({ k: SPR.ring, s0: .5, s1: 6, life: .7, w: .06, c: [1, 1, 1] }); }
  popJel(j) { const col = j.c; this.bits.burst(j.x, j.y, .55, col, this.calm ? 3 : j.big > 2 ? 9 : 6, 3.6 + j.big * .5, .115); this.spr.ring(j.x, j.y, col.map(v => v * .5 + .5), .85); if (Math.random() < .5) this.spr.sparkle(j.x, j.y, 1, .4); if (j.kind === KIND.fruit) this.cb.fruit?.(j.x, j.y); if (j.kind === KIND.candy) this.cb.candy?.(j.x, j.y); this.cb.pop?.(j.k, j.tot, j.big); }
  resync() { this.run.board.forEach((c, i) => { const j = this.cells[i]; if (!c && j) { this.cells[i] = null; j.gone = 1; this.dying.push(j); } else if (c && !j) { const o = this.cells[i] = new Jel(c.c, c.k, c.f, this.fruit); o.x = cx(i); o.y = cy(i); o.s = 0; o.sq.kick(5); } }); this.fillTray(.05); }
  tumble(moves, t0) { this.at(t0, () => { const src = moves.map(([a]) => this.cells[a]); moves.forEach(([a]) => { this.cells[a] = null; }); moves.forEach(([a, b], k) => { const j = src[k]; if (!j) return; this.cells[b] = j; j.tx = cx(b); j.ty = cy(b); j.fall = 1; j.vy = 0; }); }); }

  // ---------- 짝꿍 ----------
  setPartner(fig, side = -1) { if (this.partner) this.partner.root.removeFromParent(); this.partner = fig; this.pside = side; this.scene.add(fig.root); this.placePartner(); this.pn = null; }
  // 결과 화면: 판은 스르르 내려가고 친구가 한가운데로 나온다
  celebrate(on, feet = this.H * .3, tall = this.H * .2, cx = this.bx) {   // 발이 feet(px)에, 키 1이 tall(px)로 보이는 자리. 비스듬한 카메라라서 실제로 비춰 보고 거꾸로 셈한다
    if (!on) { this.show = null; return; } const q = (v) => { const p = new THREE.Vector3(v, v, 2).project(this.camera); return [(p.x + 1) / 2 * this.W, (1 - p.y) / 2 * this.H]; }, a = q(0), b = q(1), kx = b[0] - a[0], ky = a[1] - b[1]; this.show = { x: (cx - a[0]) / kx, y: (a[1] - feet) / ky, z: 2, s: Math.min(4.4, tall / ky) };
  }
  placePartner() { const s = Math.min(1.72, (this.top - 54) / this.cell * .8 / 1.05) * (this.partner.H > 1 ? .86 : 1); this.ph = { x: this.pside * 3.05, y: 4.2, z: .35, s: clamp(s, 1.1, 1.9) }; }
  // 짝꿍이 판 위를 휙 지나간다: path = [[x,y,초]...]
  fly(path, onPass, done) { this.flight = { path: [[this.ph.x, this.ph.y, 0], ...path, [this.ph.x, this.ph.y, .3]], k: 0, t: 0, onPass, done }; }

  update(dt) {
    this.t += dt; const t = this.t; this.back.update(dt); this.air.update(dt);
    for (let i = this.later.length - 1; i >= 0; i--) if (this.later[i].t <= t) { const f = this.later[i].f; this.later.splice(i, 1); f(); }
    this.outK = lerp(this.outK || 0, this.out || 0, 1 - Math.exp(-dt * 5)); if (this.outK < .001) this.outK = 0; this.rig.position.set(this.shx.step(dt) * .03, this.shy.step(dt) * .03 - this.outK * this.outK * this.H / this.cell * 1.05, 0);
    const J = this.jel; J.begin(); const fx = 1 - Math.exp(-dt * 17);
    const d = this.drag; let gx = 0, gy = 0;
    if (d) { d.k = Math.min(1, d.k + dt * 9); const e = 1 - Math.exp(-dt * 34), ox = d.x, oy = d.y; d.x += (d.tx - d.x) * e; d.y += (d.ty - d.y) * e; d.vx = lerp(d.vx, (d.x - ox) / dt, .3); d.vy = lerp(d.vy, (d.y - oy) / dt, .3); d.spot = d.k > .5 ? this.aim(d) : null; this.setGhost(d); gx = d.x; gy = d.y + d.lift; }
    // 판 위의 젤리
    for (let i = 0; i < 64; i++) {
      const j = this.cells[i], o = i * 4; if (j) this.stepJel(j, dt, t, cx(i), cy(i), d ? gx : null, gy);
      const on = j && !j.fly ? Math.min(1, j.s) : 0, c = j ? j.c : null; this.occ[o + 3] += (on - this.occ[o + 3]) * fx; if (c) { const w = j.mode === 1 ? .7 : 0; for (let k = 0; k < 3; k++) this.occ[o + k] += (c[k] * (1 - w) + w - this.occ[o + k]) * .4; }
    }
    for (let k = this.dying.length - 1; k >= 0; k--) { const j = this.dying[k]; if (j.gone) { j.s -= dt * 7; if (j.s <= 0) { this.dying.splice(k, 1); continue; } } else if (j.pop && t >= j.pop) { this.popJel(j); this.dying.splice(k, 1); continue; } this.stepJel(j, dt, t, j.tx ?? j.x, j.ty ?? j.y, null, 0); }
    // 받침 위 조각
    this.slots.forEach((s, i) => {
      if (!s) return; const held = d && d.s === s, S = held ? lerp(s.ts, .97, 1 - (1 - d.k) ** 3) : s.ts, bx = held ? lerp(this.slotX[i], d.x, Math.min(1, d.k * 1.7)) : this.slotX[i], by = held ? lerp(this.slotY, d.y + d.lift * d.k, Math.min(1, d.k * 1.7)) : this.slotY + Math.sin(t * 1.7 + i * 2) * .035, born = t > s.born;
      s.jels.forEach((j, q) => {
        const [a, b] = s.s.cells[q], x = bx + (a - (s.s.w - 1) / 2) * S, y = by - (b - (s.s.h - 1) / 2) * S, far = Math.hypot(a - (s.s.w - 1) / 2, b - (s.s.h - 1) / 2), e = 1 - Math.exp(-dt * (held ? 62 - far * 9 : 15));
        j.x += (x - j.x) * e; j.y += (y - j.y) * e; j.z += ((held ? 1.1 : 0) - j.z) * (1 - Math.exp(-dt * 20)); j.ss = born ? S : 0; j.s += (j.ss - j.s) * (1 - Math.exp(-dt * (held ? 26 : 13)));
        j.lx.t = held ? clamp(-d.vx * .011, -.22, .22) : 0; j.ly.t = held ? clamp(-d.vy * .011, -.22, .22) : 0; j.dim = s.ok ? 0 : 1; this.emit(j, dt, t, held ? 0 : null, 0, held);
      });
    });
    J.end();
    const ot = this.occT.image.data, ft = this.fxT.image.data, F = this.fxs || (this.fxs = new Float32Array(256));
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const a = (y * 8 + x) * 4, b = ((7 - y) * 8 + x) * 4; for (let k = 0; k < 4; k++) { ot[b + k] = clamp(k < 3 ? this.occ[a + k] * this.occ[a + 3] : this.occ[a + 3]) * 255; F[a + k] += (this.fxv[a + k] - F[a + k]) * (1 - Math.exp(-dt * 26)); ft[b + k] = clamp(F[a + k]) * 255; } }
    this.occT.needsUpdate = this.fxT.needsUpdate = true;
    this.stepPartner(dt, d, gx, gy); this.bits.update(dt); this.spr.update(dt); this.cb.frame?.(dt);
  }
  stepJel(j, dt, t, hx, hy, gx, gy) {
    if (j.fly) { const e = 1 - Math.exp(-dt * 42); j.x += (j.tx - j.x) * e; j.y += (j.ty - j.y) * e; j.z += (0 - j.z) * e; if (Math.hypot(j.tx - j.x, j.ty - j.y) < .02) { j.fly = 0; j.x = j.tx; j.y = j.ty; j.z = 0; } }
    else if (j.fall) { j.vy = (j.vy || 0) - 62 * dt; j.y += j.vy * dt; if (j.y <= j.ty) { j.y = j.ty; j.sq.kick(clamp(j.vy * .55, -9, 0)); j.vy = 0; j.fall = 0; } }
    if (!j.gone) j.s += ((j.fly ? 1 : j.ss) - j.s) * (1 - Math.exp(-dt * 22));
    let amp = 0; if (j.joy) amp = Math.sin(t * 22 + j.seed * 9) * .035; j.lx.t = amp; j.ly.t = j.joy ? Math.cos(t * 19 + j.seed * 7) * .03 : 0; j.sq.t = j.joy ? 1.07 : 1;
    if (j.pop) { const k = clamp((t - j.pre) / Math.max(.05, j.pop - j.pre)); j.flash = k * k * .8; j.puff = 1 + k * .1; j.sq.t = 1 - k * .3; }
    else j.flash = Math.max(0, j.flash - dt * 3.2);
    this.emit(j, dt, t, gx, gy, false);
  }
  emit(j, dt, t, gx, gy, held) {
    const sq = clamp(j.sq.step(dt), .35, 1.7), lx = clamp(j.lx.step(dt), -.4, .4), ly = clamp(j.ly.step(dt), -.4, .4); let face = 0, ox = 0, oy = 0, open = 1;
    if (j.face) {
      let [e, m] = FACES[j.face - 1]; j.blink -= dt; if (j.blink < 0) { j.blink = 2.2 + Math.random() * 5; j.bt = .13; } if (j.bt > 0) { j.bt -= dt; if (e === EYE.dot) open = Math.max(.1, Math.abs(j.bt - .065) / .065); }
      if (j.pop) { e = EYE.squeeze; m = MOUTH.wave; } else if (held) { e = EYE.dot; m = MOUTH.o; } else if (j.joy) { e = EYE.sparkle; m = MOUTH.open; open = 1; } else if (this.mood > .5 && gx === null) { e = EYE.sad; m = MOUTH.wave; } else if (this.mood < -.5) { e = EYE.happy; m = MOUTH.open; }
      if (gx !== null && gx !== undefined && !held) { const dx = gx - j.x, dy = gy - j.y, l = Math.hypot(dx, dy) || 1; ox = dx / l; oy = dy / l; } else if (!held) { ox = Math.sin(t * .4 + j.seed * 20) * .5; }
      face = faceId(e, m);
    }
    j.ox = lerp(j.ox || 0, ox, 1 - Math.exp(-dt * 9)); j.oy = lerp(j.oy || 0, oy, 1 - Math.exp(-dt * 9));
    let c = j.c; if (j.tint) c = [0, 1, 2].map(k => lerp(c[k], j.tint[k], .86)); if (j.dim) { const g = c[0] * .3 + c[1] * .5 + c[2] * .2; c = c.map(v => lerp(v, g * .5 + .42, .62)); }
    if (j.s > .01) this.jel.push({ x: j.x, y: j.y, z: j.z, scale: j.s, sq, lx, ly, puff: j.puff, c, a: 1, icon: j.icon, face, seed: j.seed, mode: j.mode, gx: j.ox, gy: j.oy, open, flash: j.flash + (j.joy ? .1 + .08 * Math.sin(t * 12) : 0) });
  }
  stepPartner(dt, d, gx, gy) {
    const p = this.partner; if (!p) return; if (this.show || this.pn) { const T = this.show || this.ph; this.pn = this.pn || { ...this.ph }; const e = 1 - Math.exp(-dt * 6.5); for (const k of ['x', 'y', 'z', 's']) this.pn[k] += (T[k] - this.pn[k]) * e; if (!this.show && Math.abs(T.s - this.pn.s) < .01) this.pn = null; } const h = this.pn || this.ph; let x = h.x, y = h.y, z = h.z, s = h.s; const f = this.flight;
    if (f) { const a = f.path[f.k], b = f.path[f.k + 1]; f.t += dt; const k = Math.min(1, f.t / b[2]), e = f.k === 0 || f.k === f.path.length - 2 ? k * k * (3 - 2 * k) : k; x = lerp(a[0], b[0], e); y = lerp(a[1], b[1], e) + (f.k === 0 || f.k === f.path.length - 2 ? Math.sin(k * 3.1416) * 1.8 : 0); z = 1.4; s = h.s * (f.k === 0 ? 1 - k * .22 : f.k === f.path.length - 2 ? .78 + k * .22 : .78); f.onPass?.(x, y, f.k); if (k >= 1) { f.k++; f.t = 0; if (f.k >= f.path.length - 1) { this.flight = null; p.squish(-4); f.done?.(); } } }
    p.root.position.set(x, y, z); p.root.scale.setScalar(s); p.root.rotation.set(.2, this.pside * -.12, 0);
    if (d) p.look(clamp((gx - x) / 4, -1, 1), clamp((gy - y - .6) / 4, -1, 1)); p.update(dt);
  }
}
