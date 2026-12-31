// 왁뿌볼: 왁스 껍질을 손으로 눌러 부수고 안에 든 친구를 만난다.
// 껍질은 구면 보로노이 조각 44개. 조각마다 두께가 있고, 금이 가고, 떨어지고, 굴러간다.
// 조각의 위치·회전은 유니폼 배열로 넘긴다. (정점 셰이더에서 텍스처를 읽으면 사파리 계열에서 친구 얼굴 그림과 뒤바뀌는 일이 있었다)
import * as THREE from '../../vendor/three-slim.js';
import { NOISE, ENV, applyTime } from './env.js';
import { rgb } from './sdf.js';
import { Spring } from './figure.js';
import { Backdrop, Sprites, Bits, SPR } from './fx.js';
import { rng, lerp, clamp } from '../core/util.js';
const V3 = THREE.Vector3, N = 44, RAD = 1, TH = .085;

// 구 위의 씨앗들 → 이등분면으로 잘라 조각 다각형 만들기
function cells(seed) {
  const r = rng(seed), P = []; for (let i = 0; i < N; i++) { const y = 1 - (i + .5) / N * 2, a = i * 2.39996 + r() * .5, q = Math.sqrt(1 - y * y); P.push(new V3(Math.cos(a) * q + (r() - .5) * .22, y + (r() - .5) * .2, Math.sin(a) * q + (r() - .5) * .22).normalize()); }
  return P.map((c, i) => {
    const u = new V3(Math.abs(c.y) > .9 ? 1 : 0, Math.abs(c.y) > .9 ? 0 : 1, 0).cross(c).normalize(), v = c.clone().cross(u); let poly = [[-1.4, -1.4], [1.4, -1.4], [1.4, 1.4], [-1.4, 1.4]];
    P.forEach((q, j) => { if (i === j || c.dot(q) < .1) return; const nx = c.x - q.x, ny = c.y - q.y, nz = c.z - q.z, A = nx * u.x + ny * u.y + nz * u.z, B = nx * v.x + ny * v.y + nz * v.z, D = nx * c.x + ny * c.y + nz * c.z, f = (p) => A * p[0] + B * p[1] + D, out = []; for (let k = 0; k < poly.length; k++) { const a = poly[k], b = poly[(k + 1) % poly.length], fa = f(a), fb = f(b); if (fa >= 0) out.push(a); if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } poly = out; });
    const at = (p) => c.clone().addScaledVector(u, p[0]).addScaledVector(v, p[1]).normalize(); const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
    return { c: at([cx, cy]), poly: poly.map(p => [p[0] - cx, p[1] - cy]), at: (p) => at([p[0] + cx, p[1] + cy]) };
  });
}
function shellGeo(seed) {
  const cs = cells(seed), pos = [], nor = [], sid = [], edge = [], cen = [], idx = [];
  cs.forEach((s, id) => {
    // 가장자리를 살짝 삐뚤빼뚤하게
    const rim = []; for (let k = 0; k < s.poly.length; k++) { const a = s.poly[k], b = s.poly[(k + 1) % s.poly.length], m = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) * 11)); for (let q = 0; q < m; q++) { const t = q / m; rim.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
    const M = rim.length, RG = 4; const put = (d, rad, n, e) => { pos.push(d.x * rad, d.y * rad, d.z * rad); nor.push(n.x, n.y, n.z); sid.push(id); edge.push(e); cen.push(s.c.x, s.c.y, s.c.z); };
    for (const inn of [0, 1]) { const o = pos.length / 3, rad = inn ? RAD - TH : RAD; const d0 = s.at([0, 0]); put(d0, rad, inn ? d0.clone().negate() : d0, inn); for (let g = 1; g <= RG; g++) for (const p of rim) { const t = g / RG, d = s.at([p[0] * t, p[1] * t]), rr = rad - (g === RG && !inn ? .012 : 0); put(d, rr, inn ? d.clone().negate() : d, inn); }
      for (let k = 0; k < M; k++) { const a = o + 1 + k, b = o + 1 + (k + 1) % M; inn ? idx.push(o, b, a) : idx.push(o, a, b); for (let g = 0; g < RG - 1; g++) { const p = o + 1 + g * M + k, q = o + 1 + g * M + (k + 1) % M, P = p + M, Q = q + M; inn ? idx.push(p, q, P, q, Q, P) : idx.push(p, P, q, q, P, Q); } } }
    const o = pos.length / 3; for (let k = 0; k < M; k++) { const p = rim[k], q = rim[(k + 1) % M], A = s.at(p), B = s.at(q), n = B.clone().sub(A).cross(A).normalize().negate(); if (n.dot(A.clone().sub(s.c)) < 0) n.negate(); put(A, RAD - .012, n, .5); put(B, RAD - .012, n, .5); put(A, RAD - TH, n, .5); put(B, RAD - TH, n, .5); const j = o + k * 4; idx.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aId', new THREE.Float32BufferAttribute(sid, 1)); g.setAttribute('aE', new THREE.Float32BufferAttribute(edge, 1)); g.setAttribute('aC', new THREE.Float32BufferAttribute(cen, 3)); g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1)); return { g, cs };
}
const VERT = /* glsl */`
precision highp float; attribute float aId, aE; attribute vec3 aC; uniform vec4 uS[${N * 2}]; uniform vec4 uDent; uniform vec2 uSq; uniform float uTime; varying vec3 vN, vP, vW, vV; varying float vE, vK;
vec3 qrot(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
void main(){ int b = int(aId+.5); vec4 p = uS[b], q = uS[b + ${N}]; float k = p.w; vK = k; vE = aE; vP = position; vec3 c = aC * ${(RAD - TH * .5).toFixed(3)}; vec3 o = position - c; o *= 1. - .055*clamp(k,0.,1.); vec3 x = qrot(q, o) + c + p.xyz; vec3 n = qrot(q, normal);
  float gone = step(1.5, k); vec3 d = normalize(x + 1e-4); float w = (1.-gone) * exp(-pow(length(d - uDent.xyz)*2.1, 2.)); x -= d * uDent.w * w; x.y = mix((x.y + 1.) * uSq.y - 1., x.y, gone); x.xz *= mix(uSq.x, 1., gone); 
  vec4 W = modelMatrix * vec4(x, 1.); vW = W.xyz; vN = normalize(mat3(modelMatrix) * n); vV = cameraPosition - W.xyz; gl_Position = projectionMatrix * viewMatrix * W; }`;
const FRAG = /* glsl */`
precision highp float; uniform vec3 uKey, uKeyCol, uShade, uRim, uA, uB, uC, uLeakC; uniform float uTime, uLeak; varying vec3 vN, vP, vW, vV; varying float vE, vK; ${NOISE}
void main(){ vec3 N = normalize(vN), V = normalize(vV), L = normalize(uKey); vec3 p = vP; float s = vnoise(p*2.1 + vnoise(p*1.7)*2.4); float m = smoothstep(.32,.68, s), h = smoothstep(.44,.5,s)*smoothstep(.58,.5,s); vec3 b = mix(uA, uB, m); b = mix(b, uC, h*.75);
  float sp = smoothstep(.86,.93, vnoise(p*17.)); if (vE > .2) b = mix(b, vec3(1.,.985,.965), vE > .7 ? .55 : .72);
  float w = smoothstep(-.55,.85,dot(N,L)), ndv = max(dot(N,V),0.); vec3 c = b * mix(mix(uShade, vec3(1.), .35), vec3(1.), w) * uKeyCol; float back = pow(max(dot(V,-L),0.),2.); c += b*.10*back + b*.06;
  float fine = vnoise(p*60.)*.5+.5; float nh = max(dot(N,normalize(L+V)),0.); c += uKeyCol*pow(nh,26.)*.3*mix(1.,.5,vE); vec2 hv = N.xy-vec2(-.42,.52); hv = mat2(.78,-.62,.62,.78)*hv; c = mix(c, vec3(1.), (1.-smoothstep(.45,1.,length(hv/vec2(.26,.13))))*.55*(1.-vE)); c += sp*.22*(1.-vE);
  c = mix(c, uRim*mix(b,vec3(1.),.6), pow(1.-ndv,2.6)*.42); if (vE > .2) c = mix(c, uLeakC, uLeak*(vE > .7 ? .75 : .55)); gl_FragColor = vec4(c,1.); }`;

export class BallWorld {
  constructor() {
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(24, .5, .5, 80); this.back = new Backdrop(); this.scene.add(this.back.mesh); this.t = 0; this.cb = {};
    this.glow = new Sprites(8); this.glow.mesh.renderOrder = -6; this.scene.add(this.glow.mesh); this.root = new THREE.Group(); this.scene.add(this.root);
    // 케이크 접시
    const pt = []; for (const [x, y] of [[0, -.2], [1.1, -.2], [1.46, -.13], [1.56, -.03], [1.5, .0], [1.38, -.05], [1.05, -.1], [0, -.1]]) pt.push(new THREE.Vector2(x, y)); const pm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...ENV.uniforms, uSh: { value: 1 }, uTint: { value: new V3(1, .99, .97) } }, vertexShader: 'varying vec3 vN,vP,vV; void main(){ vP = position; vec4 w = modelMatrix*vec4(position,1.); vN = normalize(mat3(modelMatrix)*normal); vV = cameraPosition-w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }', fragmentShader: `precision highp float; uniform vec3 uKey,uKeyCol,uShade,uAoTint,uTint; uniform float uSh; varying vec3 vN,vP,vV; void main(){ vec3 N = normalize(vN), V = normalize(vV); if(dot(N,V)<0.) N=-N; float r = length(vP.xz), a = atan(vP.z,vP.x); vec3 b = mix(uTint, vec3(1.,.72,.8), smoothstep(.02,.0,abs(r-1.3)-.02)*.8); float sc = smoothstep(.055,.03,length(vec2(fract(a*3.8197)-.5, (r-1.42)*4.))); b = mix(b, vec3(1.,.6,.72), sc*.7); vec3 c = b*mix(uShade,vec3(1.),smoothstep(-.5,.8,dot(N,normalize(uKey))))*uKeyCol; c *= mix(mix(vec3(1.),uAoTint,.62*uSh), vec3(1.), smoothstep(.25,1.15,r)); c += pow(max(dot(N,normalize(normalize(uKey)+V)),0.),50.)*.35; gl_FragColor = vec4(c,1.); }` });
    this.plate = new THREE.Mesh(new THREE.LatheGeometry(pt, 64), pm); this.plate.position.y = -1; this.root.add(this.plate); this.pu = pm.uniforms;
    this.data = new Float32Array(N * 2 * 4);
    this.u = { ...ENV.uniforms, uS: { value: this.data }, uDent: { value: new THREE.Vector4(0, 0, 1, 0) }, uSq: { value: new THREE.Vector2(1, 1) }, uA: { value: new V3() }, uB: { value: new V3() }, uC: { value: new V3() }, uLeak: { value: 0 }, uLeakC: { value: new V3(1, .95, .8) } };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide }); this.ball = new THREE.Group(); this.root.add(this.ball); this.mesh = null;
    this.spr = new Sprites(120); this.scene.add(this.spr.mesh); this.bits = new Bits(160); this.scene.add(this.bits.mesh); this.dent = new Spring(260, 13); this.sq = new Spring(240, 8, 1); this.ry = new Spring(70, 12); this.rx = new Spring(70, 12); this.state = 'idle'; this.open = 0; this.cy = -.12;
  }
  colors([a, b, c]) { for (const [k, v] of [['uA', a], ['uB', b], ['uC', c]]) { const q = rgb(v); this.u[k].value.set(...q); } this.shardCol = rgb(a); }
  theme(sky, now) { this.back.set(sky, now); }
  // 새 볼 준비: 위에서 데굴 떨어진다
  load(seed, cols, fig) {
    if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.removeFromParent(); } if (this.fig) this.fig.root.removeFromParent(); const { g, cs } = shellGeo(seed); this.cs = cs; this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.ball.add(this.mesh); this.colors(cols);
    this.sh = cs.map((c) => ({ k: 0, kt: 0, p: new V3(), v: new V3(), q: new THREE.Quaternion(), w: new V3(), c: c.c, gone: false, t: 0 })); this.open = 0; this.left = N; this.state = 'drop'; this.fall = 5.5; this.fv = 0; this.bounce = 0; this.u.uLeak.value = 0; this.spinY = 0; this.fig = fig || null; if (fig) { this.root.add(fig.root); fig.root.position.set(0, -1.06, 0); fig.root.scale.setScalar(1.5); fig.setMood('sleep'); fig.root.visible = false; this.measure(fig); } this.write();
  }
  measure(f) { const g = f.mesh.geometry; g.computeBoundingBox(); f.wide = Math.max(g.boundingBox.max.x, -g.boundingBox.min.x); }
  setFigure(fig) { this.measure(fig); if (this.fig) this.fig.root.removeFromParent(); this.fig = fig; this.root.add(fig.root); fig.root.position.set(0, -1.06, 0); fig.root.scale.setScalar(1.5); fig.setMood('sleep'); }
  write() { const d = this.data; this.sh.forEach((s, i) => { const j = i * 4, m = (N + i) * 4; d[j] = s.p.x; d[j + 1] = s.p.y; d[j + 2] = s.p.z; d[j + 3] = s.gone ? 2 : s.k; d[m] = s.q.x; d[m + 1] = s.q.y; d[m + 2] = s.q.z; d[m + 3] = s.q.w; }); }
  hit(px, py) { const c = this.camera, n = new V3(px / this.W * 2 - 1, 1 - py / this.H * 2, .5).unproject(c), o = c.position, d = n.sub(o).normalize(), q = o.clone().sub(this.ball.getWorldPosition(new V3())), b = q.dot(d), D = b * b - q.lengthSq() + 1.04; if (D < 0) return null; const w = o.clone().addScaledVector(d, -b - Math.sqrt(D)); return this.ball.worldToLocal(w).normalize(); }
  hover(l) { this.u.uDent.value.set(l.x, l.y, l.z, this.u.uDent.value.w); this.dent.t = .09; }
  // 누르기: 가까운 조각에 금이 가고, 이미 금 간 조각은 떨어진다. 돌려주는 값은 {crack, fall, left}
  press(l, power = 1) {
    if (this.state !== 'ready') return null; this.u.uDent.value.set(l.x, l.y, l.z, 0); this.dent.kick(3.2 * power); this.sq.kick(-2.4 * power); this.ry.kick(l.x * -1.6); this.rx.kick(l.y * 1.2); const near = this.sh.map((s, i) => ({ s, i, d: s.gone ? 9 : s.c.distanceTo(l) })).sort((a, b) => a.d - b.d); let crack = 0, fall = 0;
    // 가까운 조각부터: 이미 금 간 건 떨어지고, 그 둘레엔 새로 금이 간다
    const live = near.filter(n => !n.s.gone), reach = Math.max(.78, (live[0]?.d || 0) + .5), max = Math.round(4 * power);
    for (const { s, d } of live) { if (d > reach) break; if (s.kt > .5 && fall < max) { this.drop(s, l); fall++; } else if (s.kt < 1 && crack < 7) { s.kt = Math.min(1, s.kt + (crack < 3 ? 1 : crack < 5 ? .75 : .4)); crack++; } }
    if (!fall && !crack && live[0]) { this.drop(live[0].s, live[0].s.c); fall++; } this.left = this.sh.filter(s => !s.gone).length; this.open = 1 - this.left / N; return { crack, fall, left: this.left, open: this.open };
  }
  drop(s, l, boom = 0) { s.gone = true; s.t = 0; const d = s.c.clone().applyQuaternion(this.ball.quaternion); s.v.copy(s.c).multiplyScalar(1.1 + boom * 3.4 + Math.random() * .9); s.v.y += 1 + boom * 2.6 + Math.random() * 1.2; s.w.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(9 + boom * 9); this.bits.shards(d.x, d.y + this.ball.position.y, d.z + .15, boom ? 1 : 3, 2.4, .06, this.shardCol); }
  // 마지막: 팡!
  burst(col = [1, .95, .8]) { this.state = 'burst'; this.u.uLeakC.value.set(...col); for (const s of this.sh) if (!s.gone) this.drop(s, null, 1); this.left = 0; const f = this.fig; for (let k = 0; k < 3; k++) this.spr.ring(0, 0, k === 1 ? col : [1, 1, 1], 2.6 + k * 1.2, 1.2); this.spr.sparkle(0, .1, 34, 2.1, col, 1.4); this.spr.add({ k: SPR.glow, x: 0, y: 0, z: 1.3, s0: 1.2, s1: 6, a: .95, life: .5, c: [1, 1, 1] }); if (f) { f.setMood('idle'); f.root.visible = true; f.hop(4.6); f.express('sparkle', 'open', 2.2); f.cheer(1.4); } }
  enter() { this.old = ENV.name; applyTime('day'); } leave() { if (this.old) applyTime(this.old); }   // 분홍 접시 위에서는 밤에도 제 색으로 보이게
  resize(W, H) { this.W = W; this.H = H; const c = this.camera; c.aspect = W / H; c.updateProjectionMatrix(); this.back.u.uAsp.value = W / H; this.cb.size?.(); }
  // 세상의 y0~y1이 화면의 top~bot 사이에 들어오도록 거리와 높이를 정한다
  frameTo(y0, y1, top, bot) { const h2 = Math.tan(this.camera.fov * Math.PI / 360), D = Math.max(1.78 / (h2 * this.W / this.H), 2.9 / h2), ppu = this.H / 2 / (h2 * D * 1.02), z = this.zoom = Math.max(1, (y1 - y0) * ppu / Math.max(60, bot - top)); this.cy = (y0 + y1) / 2 - (this.H / 2 - (top + bot) / 2) / (ppu / z * .98); }
  idle() { return (this.state === 'ready' || this.state === 'show') && !this.held && !this.bits.list.length && !this.spr.list.length && !(this.fig && (this.fig.y > .001 || this.fig.grabbed)); }
  update(dt) {
    this.t += dt; const t = this.t; this.back.update(dt); this.glow.update(dt);
    if (this.state === 'drop') { this.fv -= 20 * dt; this.fall += this.fv * dt; if (this.fall <= 0) { this.fall = 0; const v = -this.fv; this.sq.kick(-Math.min(6, v * .55)); this.cb.land?.(v); if (v > 2.4 && this.bounce < 2) { this.fv = v * .36; this.bounce++; } else { this.fv = 0; this.state = 'ready'; this.cb.ready?.(); } } }
    const sq = this.sq.step(dt), y = clamp(sq, .7, 1.3); this.u.uSq.value.set(1 / Math.sqrt(y), y); this.u.uDent.value.w = this.dent.step(dt); this.ball.position.y = this.fall || 0; if (this.state === 'ready' && !this.held && !this.open && !this.stay) this.spinY += dt * .1; this.ball.rotation.set(this.rx.step(dt) * .1, this.spinY + this.ry.step(dt) * .1 + (this.fall || 0) * .5, 0);
    if (this.sh) { let dirty = false; for (const s of this.sh) { if (s.gone) { if (s.t < 4) { s.t += dt; s.v.y -= 12 * dt; s.p.addScaledVector(s.v, dt); const wx = s.p.y + s.c.y; if (wx < -.98 && s.v.y < 0) { const rr = Math.hypot(s.p.x + s.c.x, s.p.z + s.c.z); if (rr < 1.55 && s.t < 3) { s.p.y = -.98 - s.c.y; s.v.y *= -.32; s.v.x *= .7; s.v.z *= .7; s.w.multiplyScalar(.55); } } const a = s.w.length() * dt; if (a > 1e-4) s.q.premultiply(new THREE.Quaternion().setFromAxisAngle(s.w.clone().normalize(), a)); if (s.t > 2.6) s.p.y -= dt * 3; dirty = true; } } else if (s.k !== s.kt) { s.k += (s.kt - s.k) * (1 - Math.exp(-dt * 26)); if (Math.abs(s.k - s.kt) < .01) s.k = s.kt; dirty = true; } } if (dirty) this.write(); }
    const L = this.u.uLeak; L.value += ((this.leak || 0) * (.75 + .25 * Math.sin(t * 6)) - L.value) * (1 - Math.exp(-dt * 6)); if (this.leak && this.state === 'ready' && Math.random() < dt * 7 * this.leak) { const s = this.sh.filter(s => s.gone || s.k > .5)[Math.random() * 9 | 0]; if (s) { const p = s.c.clone().applyQuaternion(this.ball.quaternion); if (p.z > 0) this.spr.add({ k: SPR.spark, x: p.x, y: p.y, z: p.z + .4, vx: p.x * .5, vy: .6 + p.y * .4, s0: .02, s1: .15 + Math.random() * .12, pop: true, life: .7, c: this.leakC || [1, .9, .5] }); } }
    const f = this.fig; if (f) { const out = this.state === 'burst' || this.state === 'show'; if (!out) { f.root.visible = this.open > .02; const wd = Math.min(1, .86 / (f.wide || .62)), sc = Math.min(1.3, 1.5 / f.H); f.root.scale.set(sc * wd, sc, sc * wd); f.root.position.y = -.9; f.root.rotation.y = 0; } else { f.root.position.y = lerp(f.root.position.y, -1.06, 1 - Math.exp(-dt * 8)); this.fs = lerp(this.fs ?? 1.42, this.showS || 1.62, 1 - Math.exp(-dt * 4)); f.root.scale.setScalar(this.fs); } f.update(dt); } if (this.state !== 'burst' && this.state !== 'show') this.fs = undefined;
    const c = this.camera, h2 = Math.tan(c.fov * Math.PI / 360), zz = this.zz = lerp(this.zz ?? 1, this.zoom || 1, 1 - Math.exp(-dt * 5)), D = Math.max(1.78 / (h2 * c.aspect), 2.9 / h2) * zz; this.cyy = lerp(this.cyy ?? this.cy, this.cy, 1 - Math.exp(-dt * 5)); c.position.set(Math.sin(t * .3) * .12, this.cyy + D * .2, D); c.lookAt(0, this.cyy, 0); this.pu.uSh.value = clamp(1 - (this.fall || 0) * .4); this.spr.update(dt); this.bits.update(dt); this.cb.frame?.(dt);
  }
}
