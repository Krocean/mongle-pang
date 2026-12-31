// 퍼즐 화면의 3D: 실리콘 몰드 판, 젤리, 손끝 드래그, 터지는 맛.
import * as THREE from '../../vendor/three-slim.js';
import { SHAPES } from '../game/logic.js';
import { KIND } from '../game/run.js';
import { Spring, EYE, MOUTH } from './figure.js';
import { Jellies, JELLY, ICON, SLANT } from './jelly.js';
import { Bits, Sprites, Backdrop, SPR } from './fx.js';
import { Still, STILL, FLAT } from './still.js';
import { clamp, lerp } from '../core/util.js';
import { ENV } from './env.js';
import { rgb } from './sdf.js';

const FACES = [[EYE.dot, MOUTH.cat], [EYE.dot, MOUTH.smile], [EYE.dot, MOUTH.small], [EYE.dot, MOUTH.o], [EYE.happy, MOUTH.cat], [EYE.dot, MOUTH.tri], [EYE.dot, MOUTH.tongue], [EYE.line, MOUTH.small]];
const faceId = (e, m) => e + m * 32 + 1;
const cx = (i) => (i & 7) - 3.5, cy = (i) => 3.5 - (i >> 3);
let seed = 1;

const RR = 'float rr(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q,0.)) + min(max(q.x,q.y),0.) - r; }', PLANE = 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const BASE_FRAG = /* glsl */`
precision highp float; varying vec2 vP; uniform sampler2D uOcc; uniform vec3 uBase, uDent, uShadow, uShade, uKeyCol;
${RR}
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
      float d = rr(f, vec2(.462), .19), fill = smoothstep(.014, -.014, d);
      float up = smoothstep(.0, -.2, rr(f - vec2(.05, -.075), vec2(.46), .2));          // 위쪽 안그늘
      vec3 dent = mix(uDent * .925, uDent, up); dent = mix(dent, mix(uDent, vec3(1.), .75), smoothstep(-.1, 0., d) * smoothstep(-.1, .5, dot(f, normalize(vec2(.5, -.86)))) * .9);
      float chk = mod(id.x + id.y, 2.); dent *= 1. - chk * .012;
      c = mix(c, dent, fill);
    }
    // 젤리를 통과해 바닥에 모인 색깔 빛. 밝은 판에서는 색이 곱해지고, 어두운 판에서는 빛이 더해진다(어두운 데 곱하면 갈색으로 탁해진다)
    vec4 k = texture2D(uOcc, (g + vec2(-.3, .38)) / 8.), k2 = texture2D(uOcc, g / 8.); vec3 kc = k.rgb / max(k.a, .02);
    float edge = smoothstep(.22, -.06, max(abs(p.x), abs(p.y)) - 4.08), near = smoothstep(.0, .75, k.a), lite = smoothstep(.45, .8, dot(uDent, vec3(.34))); kc = mix(kc, vec3(1., .64, .84), smoothstep(.0, .5, kc.r - kc.b) * .55 * (1. - lite));
    c = mix(c, mix(1. - (1. - c) * (1. - kc * .3), c * mix(vec3(1.), kc, .55), lite), near * .5 * edge);
    c = mix(c, mix(1. - (1. - c) * (1. - kc * .62), mix(kc, vec3(1.), .42), lite), smoothstep(.35, .95, k.a) * (1. - smoothstep(.2, .8, k2.a)) * .5 * edge);
    c = mix(c, c * mix(uShade, vec3(1.), .3), smoothstep(.3, .6, k2.a) * .4);
    o = mix(o, vec4(c * mix(vec3(1.), uKeyCol, .8), 1.), in0);
  }
  gl_FragColor = o;
}`;
// 놓을 자리(r), 지워질 줄(g), 힌트(b) 표시. 판 위에 얹는 얇은 막이라 표시가 없을 때는 그리지 않는다.
// 어두운 판에서는 더 밝고 두껍게 덮는다. 옅게 덮으면 바탕의 보라가 비쳐서 노랑과 주황이 갈색이 된다
const MARK_FRAG = /* glsl */`
precision highp float; varying vec2 vP; uniform sampler2D uFx; uniform vec3 uGhost, uDent; uniform float uTime;
${RR}
vec4 over(vec4 o, vec3 c, float k){ k = clamp(k, 0., 1.); return o * (1. - k) + vec4(c * k, k); }
void main(){
  vec2 g = vP + 4., id = floor(g), f = fract(g) - .5; vec4 fx = texture2D(uFx, (id + .5) / 8.), o = vec4(0.); if (fx.r + fx.g + fx.b < .01) discard;
  float d = rr(f, vec2(.462), .19), fill = smoothstep(.014, -.014, d), dark = smoothstep(.8, .45, dot(uDent, vec3(.34)));
  if (fx.g > .01) o = over(o, mix(uGhost, vec3(1.), .5), fill * fx.g * (.35 + .3 * (.5 + .5*sin(uTime*7. - (id.x + id.y)*.55))));
  if (fx.r > .01) { o = over(o, mix(uGhost, vec3(1.), .16 * dark), fill * fx.r * (mix(.42, .8, dark) + .08*sin(uTime*5.))); o = over(o, mix(uGhost, vec3(1.), .1 * dark), smoothstep(.05, .0, abs(d + .05)) * fx.r * mix(.65, .9, dark)); }
  if (fx.b > .01) { o = over(o, mix(uGhost, vec3(1.), .72 * dark), fill * fx.b * .28); o = over(o, mix(uGhost, vec3(1.), .1 * dark), smoothstep(.045, .02, abs(d + .06)) * step(0., sin(atan(f.y, f.x)*14. + uTime*3.)) * fx.b * .95); }
  gl_FragColor = o;
}`;

const SIDE = [[1, 0], [0, 1], [-1, 0], [0, -1]];               // 오른쪽, 위, 왼쪽, 아래
class Jel {
  constructor(c, k, face, fruit, pid = 0) {
    this.c = JELLY[c]; this.ci = c; this.kind = k; this.seed = Math.random(); this.id = seed++;
    this.icon = k === KIND.fruit ? fruit : k === KIND.candy ? ICON.candy : c; this.mode = k === KIND.wax ? 1 : k ? 2 : 0;
    this.face = face ? 1 + Math.floor(Math.random() * FACES.length) : 0; if (this.mode) this.face = 0;
    this.x = this.y = 0; this.z = 0; this.s = 1; this.ss = 1; this.a = 1; this.flash = 0; this.puff = 1;
    this.sq = new Spring(330, 13, 1); this.lx = new Spring(210, 11); this.ly = new Spring(210, 11);
    this.blink = 1 + Math.random() * 5; this.joy = 0; this.ox = this.oy = 0; this.tint = -1; this.tk = 0; this.dyed = 0; this.dim = 0;
    this.pid = pid; this.nb = [null, null, null, null]; this.link = [0, 0, 0, 0]; this.dia = [0, 0, 0, 0]; this.lv = [0, 0, 0, 0]; this.joint = [0, 0, 0, 0, 0, 0, 0, 0]; this.dead = 0; this.calm = 0; this.out = { sq: 1, lx: 0, ly: 0, face: 0, open: 1, flash: 0 };   // 같은 조각의 옆 칸, 이어진 정도, 이음매가 밀린 만큼
  }
}

export class BoardWorld {
  constructor() {
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(20, .5, 1, 300);
    this.back = new Backdrop(); this.back.u.uTime = { value: 0 }; this.back.mesh.layers.set(FLAT); this.scene.add(this.back.mesh);
    this.occ = new Float32Array(64 * 4); this.fxv = new Float32Array(64 * 4);
    const tex = (f) => { const t = new THREE.DataTexture(new Uint8Array(256), 8, 8, THREE.RGBAFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = f; t.needsUpdate = true; return t; };
    this.occT = tex(THREE.LinearFilter); this.fxT = tex(THREE.NearestFilter);
    this.bu = { ...ENV.uniforms, uOcc: { value: this.occT }, uFx: { value: this.fxT }, uBase: { value: new THREE.Vector3(1, .96, .95) }, uDent: { value: new THREE.Vector3(.97, .9, .91) }, uGhost: { value: new THREE.Vector3(1, .5, .6) }, uShadow: { value: new THREE.Vector3(.5, .25, .4) } };
    this.rig = new THREE.Group(); this.scene.add(this.rig);
    const flat = (w, h, order, layer, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: PLANE, ...o })); m.renderOrder = order; m.layers.set(layer); this.rig.add(m); return m; };
    flat(11, 11, -5, FLAT, { uniforms: this.bu, fragmentShader: BASE_FRAG }); this.mark = flat(8, 8, -4, 0, { uniforms: this.bu, fragmentShader: MARK_FRAG, premultipliedAlpha: true }); this.mark.visible = false;
    // 판 모양의 깊이만 남기는 막: 판에 가려질 배경은 칠하지 않고, 떠다니는 방울도 판 뒤로 숨는다
    const P = [0, 0, 0], I = [], sg = new THREE.BufferGeometry(); for (let i = 0; i < 28; i++) { const a = (i % 7 / 6 + Math.floor(i / 7)) * Math.PI / 2, x = Math.cos(a), y = Math.sin(a), q = Math.floor(i / 7); P.push((q % 3 ? -3.64 : 3.64) + x * .63, (q < 2 ? 3.64 : -3.64) + y * .63, 0); I.push(0, i + 1, (i + 1) % 28 + 1); } sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setIndex(I);
    const slab = new THREE.Mesh(sg, new THREE.ShaderMaterial({ colorWrite: false, vertexShader: PLANE, fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }' })); slab.position.z = -.01; slab.layers.set(STILL); this.rig.add(slab);
    // 조각이 놓이는 유리 접시 세 개
    this.pu = { uSize: { value: new THREE.Vector2(4, 1.6) }, uCol: this.bu.uBase, uShadow: this.bu.uShadow };
    this.plate = flat(12, 5, -6, FLAT, { uniforms: this.pu, fragmentShader: `precision highp float; varying vec2 vP; uniform vec2 uSize; uniform vec3 uCol, uShadow; ${RR}
      void main(){ float w = uSize.x * 2. / 3.; vec2 p = vP; p.x = p.x - w * clamp(floor(p.x / w + .5), -1., 1.); vec2 b = vec2(w * .5 - .1, uSize.y - .06); float d = rr(p, b, .62), s = smoothstep(.5, -.3, rr(p - vec2(.0, -.16), b, .7));
        vec4 o = vec4(uShadow, s * .16); float f = smoothstep(.02, -.02, d); vec3 c = mix(uCol, vec3(1.), .35); float rim = smoothstep(-.12, -.02, d); c = mix(c, vec3(1.), rim * smoothstep(-.4, 1., p.y / b.y)); c = mix(c, uShadow, (1. - smoothstep(0., .5, -d)) * .05);
        o = mix(o, vec4(c, .62 + rim * .3), f); gl_FragColor = o; }` });
    this.jel = new Jellies(190); this.rig.add(this.jel.mesh); this.set = new Jellies(64, this.jel); this.set.mesh.layers.set(STILL); this.rig.add(this.set.mesh);   // set: 사진에 담아 둘 멈춘 젤리
    this.still = new Still(this.scene, (on) => { this.set.mesh.material = on ? this.jel.bare : this.jel.mat; }); this.kept = null; this.rev = 0; this.shot = -9; this.busy = true;
    this.bits = new Bits(280); this.rig.add(this.bits.mesh); this.spr = new Sprites(140); this.rig.add(this.spr.mesh);
    this.cast = new Sprites(10); this.cast.mat.depthTest = true; this.rig.add(this.cast.mesh); for (let i = 0; i < 9; i++) this.cast.add({ k: SPR.glow, z: .95, life: 1e9, a: 0 });   // 들고 있는 조각의 그림자
    this.air = new Sprites(20); this.air.mat.depthTest = true; this.air.mesh.renderOrder = -4.5; this.scene.add(this.air.mesh);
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
    this.back.u.uAsp.value = W / H; this.slotX = [-1, 0, 1].map(k => k * (tw / cell - .56) / 3); this.slotY = (this.by - this.ty) / cell; this.tscale = (s) => Math.min(.74, (tw / 3 - 32) / cell / Math.max(s.w, 3), tray * .8 / cell / Math.max(s.h, 3)); this.plate.position.set(0, this.slotY, -.02); this.pu.uSize.value.set(tw / cell / 2 - .28, tray / cell / 2); this.slots.forEach((s, i) => { if (s) s.ts = this.tscale(s.s); });
    this.onLayout?.({ cell, top: this.top, size, by: this.by, ty: this.ty, tray, pt, head });
    this.rev++; if (this.partner) this.placePartner();
  }
  leave() { this.still.free(); }
  // 퍼즐에 들어오기 전에 셰이더를 미리 만든다
  warm(prepare) { const m = new THREE.Mesh(this.jel.geo, this.jel.bare); this.scene.add(m); const p = prepare(this.scene, this.camera); m.removeFromParent(); return p; }
  render(gl, dt) { this.still.render(gl, this.camera, this.busy ? NaN : this.rev, dt); }
  px(x, y) { return [this.bx + x * this.cell, this.by - y * this.cell]; }
  wx(px, py) { return [(px - this.bx) / this.cell, (this.by - py) / this.cell]; }
  theme(t) { this.rev++; this.night = !!t.dark; this.back.set(t.sky, t.now); document.documentElement.style.setProperty('--hud', t.dark ? '#fff' : '#4A2F3C'); document.documentElement.style.setProperty('--hudw', t.dark ? '#4B3F7D' : '#fff'); const s = (u, h) => u.value.set(...rgb(h)); s(this.bu.uBase, t.base); s(this.bu.uDent, t.dent); s(this.bu.uShadow, t.shadow); const sh = rgb(t.shadow); this.cast.list.forEach(o => { o.c = sh; }); this.fruit = ICON[t.fruit || 'berry']; this.back.u.uPat.value = t.pat ? 1 : 0; }

  // ---------- 상태 맞추기 ----------
  // 같은 조각에서 나온 이웃끼리 이어 붙이고, 자리가 멀어진 이웃은 끊는다
  tie(now = false) {
    this.cells.forEach((j, i) => { if (j) for (let q = 0; q < 4; q++) { const n = j.nb[q], [dx, dy] = SIDE[q]; if (n && !n.dead && !n.pop && this.cells[i + dx - dy * 8] !== n) this.cut(j, q); } });
    this.cells.forEach((j, i) => { if (!j || !j.pid) return; for (const [q, n] of [[0, (i & 7) < 7 ? i + 1 : -1], [3, i < 56 ? i + 8 : -1]]) { const o = n < 0 ? null : this.cells[n]; if (!o || o.pid !== j.pid) continue; j.nb[q] = o; o.nb[(q + 2) % 4] = j; if (now) j.link[q] = o.link[(q + 2) % 4] = 1; } });
  }
  load(run, enter = true) {
    this.run = run; this.dying = []; this.later = []; this.drag = null; this.clearGhost(); this.fxv.fill(0);
    run.board.forEach((c, i) => { const o = this.cells[i] = c ? new Jel(c.c, c.k, c.f, this.fruit, c.p) : null; if (o) { o.x = cx(i); o.y = cy(i); if (enter) { o.s = 0; o.ss = 0; this.at(.15 + ((i & 7) + (i >> 3)) * .035, () => { o.ss = 1; o.sq.kick(4); }); } } });
    this.tie(true); this.fillTray(enter ? .3 : 0);
  }
  at(sec, f) { this.later.push({ t: this.t + sec, f }); }
  fillTray(delay = 0) {
    this.run.tray.forEach((p, i) => {
      this.slots[i] = null; if (!p) return; const s = SHAPES[p.s], sl = { p, s, jels: s.cells.map((c, q) => new Jel(p.c, p.k[q] || 0, q === p.f, this.fruit)), ts: this.tscale(s), born: this.t + delay + i * .085, x: this.slotX[i], y: this.slotY, ok: true, wig: 0 };
      s.cells.forEach(([a, b], q) => SIDE.forEach(([dx, dy], e) => { const at = (x, y) => s.cells.findIndex(c => c[0] === a + x && c[1] === b - y), n = at(dx, dy), [fx, fy] = SIDE[(e + 1) % 4]; if (n >= 0) { sl.jels[q].nb[e] = sl.jels[n]; sl.jels[q].link[e] = 1; } if ((n >= 0 || at(fx, fy) >= 0) && at(dx + fx, dy + fy) >= 0) sl.jels[q].dia[e] = 1; }));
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
    if (pv.n) for (let i = 0; i < 64; i++) if ((pv.rows >> (i >> 3) & 1) || (pv.cols >> (i & 7) & 1)) { this.fxv[i * 4 + 1] = 1; const j = this.cells[i]; if (j) { j.joy = 1; j.tint = d.s.p.c; } }
    this.cb.aim?.(pv);
  }
  clearGhost(keep) { if (!keep) this.gkey = ''; this.ghost = null; for (let i = 0; i < 64; i++) { this.fxv[i * 4] = this.fxv[i * 4 + 1] = 0; const j = this.cells[i]; if (j) j.joy = 0; } }
  hint(cells, col) { for (let i = 0; i < 64; i++) this.fxv[i * 4 + 2] = 0; if (cells) { for (const i of cells) this.fxv[i * 4 + 2] = 1; if (col != null) this.bu.uGhost.value.set(...JELLY[col]); } }

  // ---------- 연출 ----------
  shake(p) { if (this.calm) return; this.shx.kick((Math.random() - .5) * p); this.shy.kick(-p * .6); }
  ripple(x, y, pow = 5, r = 3.4) { this.cells.forEach((j, i) => { if (!j) return; const dx = cx(i) - x, dy = cy(i) - y, d = Math.hypot(dx, dy); if (d > r || d < .01) return; this.at(d * .028, () => { const f = pow * (1 - d / r); j.sq.kick(-f); j.lx.kick(dx / d * f * .55); j.ly.kick(dy / d * f * .55); }); }); }
  played(ev, i) {                                             // 내려놓기
    const s = this.slots[i]; this.slots[i] = null; const n = ev.placed.length; let mx = 0, my = 0; const dead = new Set(ev.cleared.map(c => c.i));
    ev.placed.forEach((at, q) => { const j = s.jels[q]; j.pid = ev.pid; j.dim = 0; j.tx = cx(at); j.ty = cy(at); j.tz = 0; j.fly = 1; j.ss = 1; mx += j.tx / n; my += j.ty / n; if (!dead.has(at) || ev.cracked.some(c => c.i === at)) this.cells[at] = j; else { this.dying.push(j); j.at = at; } j.home = at; });
    this.at(.075, () => { s.jels.forEach(j => { j.sq.kick(-7.5); }); this.ripple(mx, my, 5.2, 3.2); this.cb.land?.(n); });
    if (ev.n) this.burst(ev, .085, mx, my);
    if (ev.newSet) this.at(ev.n ? .32 : .14, () => this.fillTray());
    this.at(.2, () => this.checkSlots());
  }
  burst(ev, t0 = 0, mx = 0, my = 0, step = .021) {
    const order = ev.cleared.slice().sort((a, b) => a.d - b.d), big = ev.n || 1;
    order.forEach((c, k) => { let j = this.cells[c.i]; const d = this.dying.find(o => o.at === c.i && !o.pop); if (d) j = d; else if (j) { this.dying.push(j); this.cells[c.i] = null; } if (!j) return; j.pop = this.t + t0 + .05 + c.d * step * (this.calm ? 1.6 : 1); j.pre = this.t + t0; j.k = k; j.tot = order.length; j.big = big; j.dyed = j.tk > .05 ? 1 : 0; });   // 미리보기 색은 터질 때까지 입고 있는다
    ev.cracked.forEach((c) => this.at(t0 + .05 + c.d * step, () => { const j = this.cells[c.i]; if (!j) return; j.mode = 0; j.kind = 0; j.flash = .7; j.sq.kick(-8); this.bits.shards(cx(c.i), cy(c.i), .7, 10, 4.2); this.cb.crack?.(c.i); }));
    this.at(t0 + .05, () => { this.shake(1.6 + big * 1.5); this.back.u.uPulse.value = Math.min(1, .25 + big * .25); for (let r = 0; r < 8; r++) { if (ev.rows >> r & 1) this.beam(0, 3.5 - r, 0); if (ev.cols >> r & 1) this.beam(r - 3.5, 0, 1); } });
    if (ev.perfect) this.at(t0 + .3, () => this.finale());
  }
  beam(x, y, v) { for (let i = 0; i < 8; i++) this.spr.add({ k: SPR.glow, x: v ? x : i - 3.5, y: v ? i - 3.5 : y, z: .8, s0: .5, s1: 1.05, a: .55, life: .3, t: -i * .008, c: [1, 1, 1] }); }
  finale() { for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, s = 4 + Math.random() * 9; this.bits.add({ kind: Math.random() < .5 ? 2 : 0, x: 0, y: 0, z: 1, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 5, vz: 4 * Math.random(), r: .1 + Math.random() * .14, c: JELLY[i % 6], life: 1.2 + Math.random() * .7, g: 13 }); } this.spr.sparkle(0, 0, 22, 4.4); this.spr.add({ k: SPR.ring, s0: .5, s1: 6, life: .7, w: .06, c: [1, 1, 1] }); }
  popJel(j) {
    j.dead = 1; const col = j.dyed ? JELLY[j.tint] : j.c, n = this.calm ? 3 : j.big > 2 ? 8 : 6, own = j.dyed && j.tint !== j.ci ? n >> 1 : 0, pw = 3.6 + j.big * .5; this.bits.burst(j.x, j.y, .55, col, n - own, pw, .15); if (own) this.bits.burst(j.x, j.y, .55, j.c, own, pw, .15);   // 물든 젤리는 원래 색도 반쯤 튀어나온다
    this.spr.ring(j.x, j.y, col.map(v => v * .5 + .5), .85); if (Math.random() < .5) this.spr.sparkle(j.x, j.y, 1, .4); if (j.kind === KIND.fruit) this.cb.fruit?.(j.x, j.y); if (j.kind === KIND.candy) this.cb.candy?.(j.x, j.y); this.cb.pop?.(j.k, j.tot, j.big);
  }
  resync() { this.run.board.forEach((c, i) => { const j = this.cells[i]; if (!c && j) { this.cells[i] = null; j.gone = 1; this.dying.push(j); } else if (c && !j) { const o = this.cells[i] = new Jel(c.c, c.k, c.f, this.fruit, c.p); o.x = cx(i); o.y = cy(i); o.s = 0; o.sq.kick(5); } }); this.tie(); this.fillTray(.05); }
  tumble(moves, t0) { this.at(t0, () => { const src = moves.map(([a]) => this.cells[a]); moves.forEach(([a]) => { this.cells[a] = null; }); moves.forEach(([a, b], k) => { const j = src[k]; if (!j) return; this.cells[b] = j; j.tx = cx(b); j.ty = cy(b); j.fall = 1; j.vy = 0; }); this.tie(); }); }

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
    this.outK = lerp(this.outK || 0, this.out || 0, 1 - Math.exp(-dt * 5)); if (Math.abs(this.outK - (this.out || 0)) < .001) this.outK = this.out || 0;
    const at = this.rig.position, ax = this.shx.step(dt) * .03, ay = this.shy.step(dt) * .03 - this.outK * this.outK * this.H / this.cell * 1.05; let busy = this.back.moving || this.back.u.uPulse.value > .004; if (Math.abs(ax - at.x) + Math.abs(ay - at.y) > 2e-4) { busy = true; at.set(ax, ay, 0); }
    const J = this.jel; J.begin(); const fx = 1 - Math.exp(-dt * 17);
    const d = this.drag; let gx = 0, gy = 0;
    if (d) { d.k = Math.min(1, d.k + dt * 9); const e = 1 - Math.exp(-dt * 34), ox = d.x, oy = d.y; d.x += (d.tx - d.x) * e; d.y += (d.ty - d.y) * e; d.vx = lerp(d.vx, (d.x - ox) / dt, .3); d.vy = lerp(d.vy, (d.y - oy) / dt, .3); d.spot = d.k > .5 ? this.aim(d) : null; this.setGhost(d); gx = d.x; gy = d.y + d.lift; }
    // 판 위의 젤리
    for (let i = 0; i < 64; i++) {
      const j = this.cells[i], o = i * 4; if (j) this.stepJel(j, dt, t);
      const on = j && !j.fly ? Math.min(1, j.s) : 0, c = j ? j.c : null; this.occ[o + 3] += (on - this.occ[o + 3]) * fx; if (c) { const w = j.mode === 1 ? .7 : 0; for (let k = 0; k < 3; k++) this.occ[o + k] += (c[k] * (1 - w) + w - this.occ[o + k]) * .4; }
    }
    for (let k = this.dying.length - 1; k >= 0; k--) { const j = this.dying[k]; if (j.gone) { j.dead = 1; j.s -= dt * 7; if (j.s <= 0) { this.dying.splice(k, 1); continue; } } else if (j.pop && t >= j.pop) { this.popJel(j); this.dying.splice(k, 1); continue; } this.stepJel(j, dt, t); }
    // 받침 위 조각
    this.slots.forEach((s, i) => {
      if (!s) return; const held = d && d.s === s, S = held ? lerp(s.ts, .97, 1 - (1 - d.k) ** 3) : s.ts, bx = held ? lerp(this.slotX[i], d.x, Math.min(1, d.k * 1.7)) : this.slotX[i], by = held ? lerp(this.slotY, d.y + d.lift * d.k, Math.min(1, d.k * 1.7)) : this.slotY + Math.sin(t * 1.7 + i * 2) * .035, born = t > s.born;
      s.jels.forEach((j, q) => {
        const [a, b] = s.s.cells[q], x = bx + (a - (s.s.w - 1) / 2) * S, y = by - (b - (s.s.h - 1) / 2) * S, far = Math.hypot(a - (s.s.w - 1) / 2, b - (s.s.h - 1) / 2), e = 1 - Math.exp(-dt * (held ? 60 - far * 11 : 15));
        j.x += (x - j.x) * e; j.y += (y - j.y) * e; j.z += ((held ? 1.1 : 0) - j.z) * (1 - Math.exp(-dt * 20)); j.ss = born ? S : 0; j.s += (j.ss - j.s) * (1 - Math.exp(-dt * (held ? 26 : 13)));
        j.lx.t = held ? clamp(-d.vx * .011, -.22, .22) : 0; j.ly.t = held ? clamp(-d.vy * .011, -.22, .22) : 0; j.dim += ((s.ok ? 0 : 1) - j.dim) * (1 - Math.exp(-dt * 12));
      });
    });
    // 자리를 모두 옮긴 뒤에 그려야 이음매가 어긋나지 않는다
    for (const j of this.cells) if (j) this.emit(j, dt, t, d ? gx : null, gy, false); for (const j of this.dying) this.emit(j, dt, t, null, 0, false);
    for (const s of this.slots) if (s) for (const j of s.jels) this.emit(j, dt, t, d && d.s === s ? 0 : null, 0, d && d.s === s);
    // 판과 젤리 그림자에 쓰는 작은 그림 두 장. 달라졌을 때만 다시 보낸다
    const ot = this.occT.image.data, ft = this.fxT.image.data, F = this.fxs || (this.fxs = new Float32Array(256)), fe = 1 - Math.exp(-dt * 26); let od = false, fd = false, mark = false; const put = (T, i, v) => { v = Math.round(clamp(v) * 255); if (T[i] === v) return false; T[i] = v; return true; };
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const a = (y * 8 + x) * 4, b = ((7 - y) * 8 + x) * 4; for (let k = 0; k < 4; k++) { od = put(ot, b + k, k < 3 ? this.occ[a + k] * this.occ[a + 3] : this.occ[a + 3]) || od; F[a + k] += (this.fxv[a + k] - F[a + k]) * fe; fd = put(ft, b + k, F[a + k]) || fd; mark = mark || ft[b + k] > 0; } }
    if (od) this.occT.needsUpdate = busy = true; if (fd) this.fxT.needsUpdate = true; this.mark.visible = mark;
    this.keep(busy); const K = this.kept; this.cells.forEach((j, i) => { if (j && !(K && K[i])) J.push(j); }); for (const j of this.dying) J.push(j); for (const s of this.slots) if (s) for (const j of s.jels) J.push(j);
    J.end(); this.cast.list.forEach((o, q) => { const j = d && d.s.jels[q]; o.a = j ? d.k * .3 : 0; if (j) { o.x = j.x + .1; o.y = j.y - .42; o.s0 = o.s1 = .8; } }); this.cast.update(dt);
    this.stepPartner(dt, d, gx, gy); this.bits.update(dt); this.spr.update(dt); this.cb.frame?.(dt);
  }
  // 멈춘 젤리는 배경, 판과 함께 사진 한 장에 담아 두고(still.js) 움직이는 칸만 새로 그린다. 표정이 있는 칸은 늘 살아 있으니 담지 않는다
  keep(busy) {
    const C = this.cells, t = this.t; let calm = 0, all = 0; C.forEach(j => { if (!j) return; j.calm = this.rest(j) ? j.calm + 1 : 0; if (!j.face) all++; if (j.calm > 3) calm++; });
    if (this.kept && this.kept.some((j, i) => j && (C[i] !== j || !j.calm))) this.kept = null;
    if (!this.kept && calm && t - this.shot > .3 || this.kept && calm > this.kept.n + 5 && t - this.shot > 1) { this.kept = C.map(j => j && j.calm > 3 ? j : null); this.kept.n = calm; this.shot = t; }
    if (this.kept !== this.was) { this.was = this.kept; this.rev++; const S = this.set; S.begin(); this.kept?.forEach(j => j && S.push(j)); S.end(); }
    this.busy = busy || !this.kept && all > 0;   // 담을 칸이 아직 안 정해졌으면 찍지 않고 기다린다
  }
  rest(j) {
    const q = (p, x) => Math.abs(p.x - x) < .0015 && Math.abs(p.v) < .03; if (j.face || j.fly || j.fall || j.pop || j.gone || j.joy || j.flash > .001 || j.tk > .003 || j.dim > .003 || Math.abs(j.s - 1) > .002 || !q(j.sq, 1) || !q(j.lx, 0) || !q(j.ly, 0)) return false;
    for (let i = 0; i < 4; i++) if (Math.abs(j.link[i] - (j.nb[i] ? 1 : 0)) > .003 || Math.min(Math.abs(j.dia[i]), Math.abs(1 - j.dia[i])) > .003 || Math.abs(j.joint[i * 2]) > .002 || Math.abs(j.joint[i * 2 + 1]) > .002) return false; return true;
  }
  // 아무 일도 없으면(어디에 놓을지 고민하는 동안) 화면을 절반만 그려도 된다
  idle() { const p = this.partner; return !this.drag && !this.flight && !this.dying.length && !this.later.length && !this.bits.list.length && !this.spr.list.length && Math.abs(this.outK - (this.out || 0)) < .01 && (!p || p.y <= .001 && p.vy <= 0); }
  stepJel(j, dt, t) {
    if (j.fly) { const e = 1 - Math.exp(-dt * 42); j.x += (j.tx - j.x) * e; j.y += (j.ty - j.y) * e; j.z += (0 - j.z) * e; if (Math.hypot(j.tx - j.x, j.ty - j.y) < .02) { j.fly = 0; j.x = j.tx; j.y = j.ty; j.z = 0; } }
    else if (j.fall) { j.vy = (j.vy || 0) - 62 * dt; j.y += j.vy * dt; if (j.y <= j.ty) { j.y = j.ty; j.sq.kick(clamp(j.vy * .55, -9, 0)); j.vy = 0; j.fall = 0; } }
    if (!j.gone) j.s += ((j.fly ? 1 : j.ss) - j.s) * (1 - Math.exp(-dt * 22));
    let amp = 0; if (j.joy) amp = Math.sin(t * 22 + j.seed * 9) * .035; j.lx.t = amp; j.ly.t = j.joy ? Math.cos(t * 19 + j.seed * 7) * .03 : 0; j.sq.t = j.joy ? 1.07 : 1;
    if (j.pop) { const k = clamp((t - j.pre) / Math.max(.05, j.pop - j.pre)); j.flash = k * k * .8; j.puff = 1 + k * .1; j.sq.t = 1 - k * .3; }
    else j.flash = Math.max(0, j.flash - dt * 3.2);
  }
  cut(j, q) { j.nb[q] = null; j.lx.kick(-SIDE[q][0] * 4); j.ly.kick(-SIDE[q][1] * 4); j.sq.kick(2.4); }
  // 이어진 옆 칸과 출렁임을 나누고, 옆 칸이 사라지면 이음매가 톡 끊어지며 되튄다
  bond(j, dt) {
    const e = 1 - Math.exp(-dt * 18); let m = 0, sx = 0, sv = 0, xx = 0, xv = 0, yx = 0, yv = 0;
    for (let q = 0; q < 4; q++) {
      const n = j.nb[q], [dx, dy] = SIDE[q]; let on = false;
      if (n) {
        const wax = j.mode === 1 || n.mode === 1, big = j.s > .2; on = !n.dead && !wax;
        if (on) { j.joint[q * 2] = big ? clamp(((n.x - j.x) / j.s - dx) * .5, -.35, .35) : 0; j.joint[q * 2 + 1] = big ? clamp(((n.y - j.y) / j.s - dy) * .5, -.35, .35) : 0; m++; sx += n.sq.x; sv += n.sq.v; xx += n.lx.x; xv += n.lx.v; yx += n.ly.x; yv += n.ly.v; }
        else if (!wax) this.cut(j, q);
      }
      if (on) { j.link[q] += (1 - j.link[q]) * e; j.lv[q] = 0; } else if (j.link[q] || j.lv[q]) { j.lv[q] += (-520 * j.link[q] - 15 * j.lv[q]) * Math.min(dt, .02); j.link[q] = Math.max(-.32, j.link[q] + j.lv[q] * Math.min(dt, .02)); if (Math.abs(j.link[q]) + Math.abs(j.lv[q]) < .01) j.link[q] = j.lv[q] = 0; }
    }
    if (m) { const c = .5 * e; j.sq.x += (sx / m - j.sq.x) * c; j.sq.v += (sv / m - j.sq.v) * c; j.lx.x += (xx / m - j.lx.x) * c; j.lx.v += (xv / m - j.lx.v) * c; j.ly.x += (yx / m - j.ly.x) * c; j.ly.v += (yv / m - j.ly.v) * c; }
    for (let q = 0; q < 4; q++) { const w = (q + 1) % 4, a = j.nb[q], b = j.nb[w], o = a && a.nb[w] || b && b.nb[q]; j.dia[q] += ((o && !o.dead && o.mode !== 1 ? 1 : 0) - j.dia[q]) * e; }
  }
  emit(j, dt, t, gx, gy, held) {
    this.bond(j, dt);
    const sq = clamp(j.sq.step(dt), .35, 1.7), lx = clamp(j.lx.step(dt), -.4, .4), ly = clamp(j.ly.step(dt), -.4, .4); let face = 0, ox = 0, oy = 0, open = 1;
    if (j.face) {
      let [e, m] = FACES[j.face - 1]; j.blink -= dt; if (j.blink < 0) { j.blink = 2.2 + Math.random() * 5; j.bt = .13; } if (j.bt > 0) { j.bt -= dt; if (e === EYE.dot) open = clamp(Math.abs(j.bt - .065) / .065, .1, 1); }
      if (j.pop) { e = EYE.squeeze; m = MOUTH.wave; } else if (held) { e = EYE.dot; m = MOUTH.o; } else if (j.joy) { e = EYE.sparkle; m = MOUTH.open; open = 1; } else if (this.mood > .5 && gx === null) { e = EYE.sad; m = MOUTH.wave; } else if (this.mood < -.5) { e = EYE.happy; m = MOUTH.open; }
      if (gx !== null && gx !== undefined && !held) { const dx = gx - j.x, dy = gy - j.y, l = Math.hypot(dx, dy) || 1; ox = dx / l; oy = dy / l; } else if (!held) { ox = Math.sin(t * .4 + j.seed * 20) * .5; }
      face = faceId(e, m);
    }
    j.ox = lerp(j.ox || 0, ox, 1 - Math.exp(-dt * 9)); j.oy = lerp(j.oy || 0, oy, 1 - Math.exp(-dt * 9));
    j.tk += ((j.joy || j.dyed ? 1 : 0) - j.tk) * (1 - Math.exp(-dt * 24)); const o = j.out; o.sq = sq; o.lx = lx; o.ly = ly; o.face = face; o.open = open; o.flash = j.flash + (j.joy ? .1 + .08 * Math.sin(t * 12) : 0);
  }
  stepPartner(dt, d, gx, gy) {
    const p = this.partner; if (!p) return; if (this.show || this.pn) { const T = this.show || this.ph; this.pn = this.pn || { ...this.ph }; const e = 1 - Math.exp(-dt * 6.5); for (const k of ['x', 'y', 'z', 's']) this.pn[k] += (T[k] - this.pn[k]) * e; if (!this.show && Math.abs(T.s - this.pn.s) < .01) this.pn = null; } const h = this.pn || this.ph; let x = h.x, y = h.y, z = h.z, s = h.s; const f = this.flight;
    if (f) { const a = f.path[f.k], b = f.path[f.k + 1]; f.t += dt; const k = Math.min(1, f.t / b[2]), e = f.k === 0 || f.k === f.path.length - 2 ? k * k * (3 - 2 * k) : k; x = lerp(a[0], b[0], e); y = lerp(a[1], b[1], e) + (f.k === 0 || f.k === f.path.length - 2 ? Math.sin(k * 3.1416) * 1.8 : 0); z = 1.4; s = h.s * (f.k === 0 ? 1 - k * .22 : f.k === f.path.length - 2 ? .78 + k * .22 : .78); f.onPass?.(x, y, f.k); if (k >= 1) { f.k++; f.t = 0; if (f.k >= f.path.length - 1) { this.flight = null; p.squish(-4); f.done?.(); } } }
    p.root.position.set(x, y, z); p.root.scale.setScalar(s); p.root.rotation.set(.2, this.pside * -.12, 0);
    if (d) p.look(clamp((gx - x) / 4, -1, 1), clamp((gy - y - .6) / 4, -1, 1)); p.update(dt);
  }
}
