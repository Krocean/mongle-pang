// 몽글네컷 부스: 배경지 앞에 친구들을 세우고, 컷마다 구도를 바꿔 찍는다
import * as THREE from '../../vendor/three-slim.js';
import { ENV, applyTime } from './env.js';
import { Sprites } from './fx.js';
import { Spring } from './figure.js';
import { snap } from './snap.js';
import { clamp, lerp, pick } from '../core/util.js';
import { rgb } from './sdf.js';
const V3 = THREE.Vector3;
// 배경지: [이름, 바탕색, 무늬색, 무늬(0 민무늬 1 줄 2 하트 3 물방울 4 체크 5 별 6 구름 7 꽃 8 커튼)]
export const BACKS = [['복숭아', '#FFD3DC', '#FFBBCB', 8], ['우유', '#FFFDF9', '#F4E6E4', 0], ['딸기 체크', '#FFF3F4', '#FF9DB3', 4], ['하늘', '#BFE2FB', '#FFFFFF', 6], ['라벤더', '#DCD0FA', '#FFFFFF', 5], ['버터', '#FFE9A8', '#FFFFFF', 3], ['민트', '#C6EEDC', '#FFFFFF', 7], ['사랑', '#FFB9C9', '#FFFFFF', 2], ['밤', '#3D3A72', '#FFE08A', 5], ['초코', '#6B4A3E', '#8A6353', 1]];
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, .9999, 1.); }';
const FRAG = /* glsl */`precision highp float; uniform vec3 uA, uB; uniform float uPat, uTime, uAsp, uPhoto, uPA, uFlip; uniform vec4 uR; uniform sampler2D uTex; varying vec2 vUv;
float heart(vec2 p){ p.y -= .06; p.x = abs(p.x); float a = length(p - vec2(.17,.12)) - .19, b = max(dot(p, vec2(.707,-.707)) - .17, -(p.y) - .62 + 0.*p.x); vec2 q = p - vec2(0.,-.2); b = max(abs(q.x)*.72 + abs(q.y) - .34, q.y - .3); return min(a, b); }
float star(vec2 p, float r){ float a = atan(p.x, p.y) / 6.2831853 * 5.; a = abs(fract(a + .5) - .5) * 2.; return length(p) - r * mix(1., .56, a); }
void main(){ vec2 u = (vUv - uR.xy) / uR.zw;               // 뷰파인더 기준 0~1
  if (uPhoto > .5) { vec2 q = u; q.x = mix(q.x, 1.-q.x, uFlip); float fa = uAsp, pa = uPA; vec2 s = fa > pa ? vec2(1., pa/fa) : vec2(fa/pa, 1.); q = (q - .5) * s + .5; gl_FragColor = vec4(texture2D(uTex, clamp(q, 0., 1.)).rgb, 1.); return; }
  vec2 p = (u - .5) * vec2(uAsp, 1.); vec3 c = uA; float k = 0.; vec2 g; 
  if (uPat < .5) k = 0.; else if (uPat < 1.5) k = step(.5, fract(p.x*7.)); else if (uPat < 2.5) { g = p*6.5; g.x += step(1., mod(floor(g.y), 2.))*.5; k = 1. - smoothstep(0., .04, heart(fract(g)-.5)); } else if (uPat < 3.5) { g = p*8.; g.x += step(1., mod(floor(g.y), 2.))*.5; k = 1. - smoothstep(.2, .23, length(fract(g)-.5)); }
  else if (uPat < 4.5) { g = step(.5, fract(p*6.)); k = (g.x + g.y) * .5; } else if (uPat < 5.5) { g = p*6.; g.x += step(1., mod(floor(g.y), 2.))*.5; vec2 id = floor(g); float h = fract(sin(dot(id, vec2(12.9,78.2)))*43758.5); k = (1. - smoothstep(0., .03, star(fract(g)-.5, .12 + h*.16))) * (.6+.4*sin(uTime*2.+h*20.)); }
  else if (uPat < 6.5) { g = p*vec2(3.2,4.4); g.x += step(1., mod(floor(g.y), 2.))*.5 + uTime*.03; vec2 q = fract(g)-.5; q.y *= .75; k = 1. - smoothstep(.13,.17, min(length(q-vec2(0.,.05)), min(length(q-vec2(-.16,-.02)) + .03, length(q-vec2(.16,-.02)) + .03))); k *= step(-.1, q.y) ; }
  else if (uPat < 7.5) { g = p*6.; g.x += step(1., mod(floor(g.y), 2.))*.5; vec2 q = fract(g)-.5; float a = atan(q.y,q.x); k = 1. - smoothstep(0.,.03, length(q) - .2 - .06*cos(a*5.)); k *= smoothstep(.06,.09,length(q)); } else { float w = p.x*13.; k = .5 + .5*sin(w + sin(p.y*2.)*.5); k = k*.9; }
  c = mix(uA, uB, k * (uPat > 7.5 ? .8 : .85)); c *= mix(1., .93, smoothstep(.3, .95, length((u-.5)*vec2(1.,.9))) ); c += (1. - smoothstep(0., .75, length((u - vec2(.5,.62))*vec2(1.,1.1)))) * .05; float fl = smoothstep(.2, .02, u.y); c = mix(c, mix(uA, uB, .35), fl * .55); gl_FragColor = vec4(c, 1.); }`;
const SHV = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', SHF = 'precision highp float; uniform vec3 uC; uniform float uA; varying vec2 vUv; void main(){ float d = length(vUv-.5)*2.; gl_FragColor = vec4(uC, uA * pow(max(1.-d,0.),1.4)); }';

// 컷마다 다른 구도. 사진은 친구들 크기를 재서 꽉 차게 잡는다(aim)
//  p 카메라가 내려다보는 각도, m [옆, 위, 아래] 여백, z 확대, pin 아랫변에 붙여 자른다
//  f(n명, i번째, W 몸 너비, H 키, M 입 높이) → {x,y,z,rx,ry,rz,s} 그리고 cut 이 높이 아래는 사진 밖
const beside = (n, i, W, k = .9) => n === 1 ? 0 : n === 2 ? (i ? W[1] : -W[0]) * k : i === 1 ? 0 : (W[1] + W[i]) * (i ? k : -k) * .94;
const turn = (n, i) => n === 1 ? 0 : (i - (n - 1) / 2) * (n === 2 ? 1 : .8);
export const CUTS = {
  stand: { p: .15, m: [.07, .2, .16], f: (n, i, W) => ({ x: beside(n, i, W), z: n === 3 && i === 1 ? .22 : 0, ry: -turn(n, i) * .24 }) },
  close: { p: .12, m: [-.1, .06, .02], f: (n, i, W) => ({ x: beside(n, i, W, .8), z: n === 3 && i === 1 ? -.25 : 0, ry: -turn(n, i) * .2, rz: turn(n, i) * -.18 }) },
  jump: { p: .02, m: [.08, .1, .2], hop: 1, f: (n, i, W) => ({ x: beside(n, i, W, .94), ry: turn(n, i) * .12, rz: turn(n, i) * -.2 }) },
  peek: { p: .1, m: [.05, .24, 0], pin: 1, f: (n, i, W, H, M) => ({ x: beside(n, i, W), rz: (i % 2 ? -1 : 1) * .07, cut: M[i] - .15 }) },
  high: { p: .62, m: [.03, .12, .1], f: (n, i, W) => ({ x: beside(n, i, W, .84), z: n === 3 && i === 1 ? -.5 : 0, rx: -.42, ry: -turn(n, i) * .14, rz: turn(n, i) * -.1 }) },
  tower: { p: .12, m: [.06, .1, .08], f: (n, i, W, H) => n === 1 ? { rx: -.08, ry: -.5, rz: -.12 } : i === 1 ? { y: H[0] * .8, z: .02, rz: .07, s: .8 } : i ? { x: W[0] + W[2] * .8, z: .1, ry: -.4, rz: -.05, s: .95 } : {} },
  big: { p: .1, m: [.04, .14, 0], pin: 1, f: (n, i, W, H, M) => i ? { x: W[0] * 1.14 + W[1] * .62 + (i - 1) * (W[1] + (W[2] || 0)) * .72, z: -.5, ry: -.25, s: .84, cut: .1 } : { z: n === 1 ? 0 : 1, ry: n === 1 ? -.2 : .25, rz: n === 1 ? .1 : -.08, s: 1.25, cut: M[0] - .13 } },
  back: { p: .16, m: [.08, .2, .18], f: (n, i, W) => ({ x: beside(n, i, W), ry: i % 2 ? -2.6 : 2.6 }) },
};
// 네모 컷은 앞줄과 뒷줄로 서서 살짝 내려다보고 찍는다
const rows = (n, i, W) => n === 1 ? {} : n === 2 ? (i ? { x: W[1] * .54, z: -1.3 } : { x: -W[0] * .36, z: .25 }) : i < 2 ? { x: (i ? W[1] : -W[0]) * .76, z: .25 } : { z: -1.5 };
const TALL = {
  stand: { p: .56, m: [.06, .13, .1], f: (n, i, W) => ({ ...rows(n, i, W), rx: -.32, ry: i % 2 ? -.16 : .16 }) },
  close: { p: .42, m: [-.1, .04, .02], f: (n, i, W) => ({ ...rows(n, i, W), rx: -.24, ry: i % 2 ? -.12 : .12, rz: i % 2 ? -.12 : .12 }) },
  jump: { p: .3, m: [.06, .06, .14], hop: 1, f: (n, i, W) => ({ ...rows(n, i, W), rz: i % 2 ? -.14 : .1 }) },
  peek: { p: .04, m: [.04, 0, 0], pin: 1, f: (n, i, W, H, M) => { const c = (k) => M[k] - .15, lo = n > 2 ? Math.max(c(0), c(2)) : c(0), w = n > 2 ? (W[0] + W[2]) * 1.86 : 2 * Math.max(W[0], W[1] || 0), all = n < 2 ? 0 : Math.max(w / .77, H[0] - lo + H[1] - c(1) + .1); return i === 1 ? { x: n > 2 ? 0 : .06, y: lo + all + c(1), rz: Math.PI + .08, cut: c(1) } : { x: n > 2 ? (i ? W[2] : -W[0]) * .86 : n > 1 ? -.05 : 0, y: lo - c(i), rz: i ? -.05 : .06, cut: c(i) }; } },
  high: { p: .82, m: [.02, .06, .05], f: (n, i, W) => ({ ...rows(n, i, W), z: n === 1 ? 0 : (rows(n, i, W).z || 0) * .78, rx: -.56, ry: i % 2 ? -.1 : .1, rz: i % 2 ? -.08 : .06 }) },
  tower: { p: .1, m: [.06, .08, .07], f: (n, i, W, H) => n === 1 ? { rx: -.08, ry: -.5, rz: -.12 } : { x: i % 2 ? .06 : -.03, y: i === 0 ? 0 : i === 1 ? H[0] * .78 : H[0] * .78 + H[1] * .6, z: -i * .06, ry: i % 2 ? -.15 : .1, rz: i % 2 ? .06 : -.03, s: [1, .8, .6][i] } },
  big: { p: .3, m: [.02, .12, 0], pin: 1, f: (n, i, W, H, M) => i ? { x: n === 2 ? W[1] * .66 : (i === 1 ? -W[1] : W[2]) * .86, z: -1.75, rx: -.22, rz: i % 2 ? .06 : -.06, s: .95, cut: .3 } : { x: n === 2 ? -.16 : 0, z: n === 1 ? 0 : .9, rx: -.16, ry: .2, rz: -.08, s: 1.12, cut: M[0] - .13 } },
  back: { p: .46, m: [.07, .13, .12], f: (n, i, W) => ({ ...rows(n, i, W), ry: i % 2 ? -2.6 : 2.6 }) },
};
const SEAT = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 }, TAN = Math.tan(11 * Math.PI / 180);
const FACE = [['happy', 'open'], ['heart', 'smile'], ['sparkle', 'cat'], ['happy', 'kiss'], ['squeeze', 'open'], ['happy', 'tongue'], ['happy', 'cat'], ['moon', 'smile'], ['sparkle', 'open'], ['star', 'open'], ['dot', 'o']];
export class BoothWorld {
  constructor() {
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(22, 1, .5, 60); this.t = 0; this.figs = []; this.cb = {}; this.cut = 'stand';
    this.bu = { uA: { value: new V3() }, uB: { value: new V3() }, uPat: { value: 0 }, uTime: ENV.uniforms.uTime, uAsp: { value: 1.33 }, uR: { value: new THREE.Vector4(0, 0, 1, 1) }, uPhoto: { value: 0 }, uPA: { value: 1 }, uFlip: { value: 0 }, uTex: { value: null } };
    this.bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.bu, vertexShader: VERT, fragmentShader: FRAG, depthWrite: false })); this.bg.frustumCulled = false; this.bg.renderOrder = -10; this.scene.add(this.bg);
    this.shg = new THREE.PlaneGeometry(1, 1); this.spr = new Sprites(90); this.scene.add(this.spr.mesh); this.cam = [6, 0, .47, .15].map(v => new Spring(60, 13, v)); this.flash = 0; this.back(0);
  }
  back(i) { const [, a, b, p] = BACKS[i]; this.bi = i; this.bu.uA.value.set(...rgb(a)); this.bu.uB.value.set(...rgb(b)); this.bu.uPat.value = p; this.dark = i > 7; this.figs.forEach(f => f.sh && f.sh.material.uniforms.uC.value.set(...(this.dark ? [.1, .06, .18] : [.55, .3, .4]))); }
  photo(img, flip) { const u = this.bu; if (u.uTex.value) { u.uTex.value.dispose(); u.uTex.value = null; } if (!img) { u.uPhoto.value = 0; return; } const t = new THREE.Texture(img); t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; u.uTex.value = t; u.uPA.value = (img.width || img.naturalWidth) / (img.height || img.naturalHeight); u.uFlip.value = flip ? 1 : 0; u.uPhoto.value = 1; }
  get hasPhoto() { return this.bu.uPhoto.value > .5; }
  setFigs(list) { for (const f of this.figs) { f.fig.root.removeFromParent(); f.sh.removeFromParent(); } this.figs = list.map((fig, i) => { const sh = new THREE.Mesh(this.shg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC: { value: new V3(.55, .3, .4) }, uA: { value: .5 } }, vertexShader: SHV, fragmentShader: SHF })); sh.rotation.x = -Math.PI / 2; this.scene.add(fig.root, sh); const g = fig.mesh.geometry; const o = { fig, sh, h: g.boundingBox.max.y, w: g.boundingBox.max.x, p: null }; fig.hop(2.6 + i * .3); return o; }); this.back(this.bi); this.pose(this.cut, true); }
  // 구도 잡기
  pose(name, now) {
    this.cut = name; const W = this.figs.map(f => Math.min(.72, f.w)), H = this.figs.map(f => f.h), M = this.figs.map(f => f.fig.f.my);
    this.figs.forEach((f, i) => { f.face = pick(FACE); f.fig.squish(-3); f.to = null; }); this.W3 = W; this.H3 = H; this.M3 = M; this.aim(now);
  }
  // 카메라 자리: 친구들 모서리를 사진 위에 찍어 보고, 여백만 남도록 다가가거나 물러난다. 내 사진을 넣었으면 얼굴을 가리지 않게 아래쪽에 선다
  aim(now) {
    const n = this.figs.length, own = this.hasPhoto, asp = this.vf ? this.vf.w / this.vf.h : 1.33, c = this.cs = (asp < 1 && !own ? TALL : CUTS)[this.cut], pts = []; if (!n) return;
    this.figs.forEach((f, i) => {
      const q = f.to = { ...SEAT, ...c.f(n, i, this.W3, this.H3, this.M3) }, lo = q.cut ?? .04, w = this.W3[i], h = this.H3[i], co = Math.cos(q.rz), si = Math.sin(q.rz), cut = q.cut; delete q.cut; if (now || !f.p) f.p = { ...q };
      for (const [x, y] of [[-1, Math.max(lo, h * .3)], [1, Math.max(lo, h * .3)], [-.66, 1], [.66, 1], [-.8, lo], [.8, lo]]) { const X = x * w * q.s, Y = (y === 1 ? h : y) * q.s, z = q.z + Math.sin(q.rx) * Y + (y === lo ? cut ? .45 : .2 : 0) * q.s; pts.push([q.x + X * co - Y * si, q.y + X * si + Y * co * Math.cos(q.rx), z]); if (c.hop) pts.push([q.x, q.y + h * q.s + .58, q.z]); }
    });
    const [ms, mt, mb] = own ? [[.46, .12, .04][n - 1], .92, .05] : c.m, low = own || c.pin, sp = Math.sin(c.p), cp = Math.cos(c.p); let D = 6, x = 0, y = .4;
    for (let k = 0; k < 24; k++) {
      let l = 9, r = -9, b = 9, t = -9; for (const [X, Y, Z] of pts) { const d = D - (Y - y) * sp - Z * cp, u = (X - x) / d, v = ((Y - y) * cp - Z * sp) / d; l = Math.min(l, u); r = Math.max(r, u); b = Math.min(b, v); t = Math.max(t, v); }
      const kw = (r - l) / (2 * TAN * asp * (1 - ms)), kh = (t - b) / (TAN * (2 - mt - mb)), m = Math.max(kw, kh), free = TAN * (2 - mt - mb) - (t - b) / m, wide = (r - l) / 2 / m, side = own && wide < TAN * asp * .6 ? TAN * asp * .93 - wide : 0; x += ((l + r) / 2 - side) * D * .7; y += (b / m + TAN * (1 - mb) - (low ? 0 : free * .46)) * m * D / cp * .6; D = clamp(D * (1 + (m - 1) * .7), 2.6, 12);
    }
    this.cam.forEach((s, i) => { s.t = [D, x, y, c.p][i]; if (now) s.snap(s.t); });
  }
  // 찰칵 직전: 표정과 팔
  act() { const c = this.cs; this.figs.forEach((f, i) => { const [e, m] = f.face; if (!f.fig.grabbed) f.fig.express(e, m, 2.4); const r = Math.random(); if (r < .4) f.fig.cheer(2.2); else if (r < .62) f.fig.wave(); else if (r < .75) f.fig.wink(2.4); if (c.hop) setTimeout(() => f.fig.hop(3.7 + i * .2), 190 - i * 14); else if (!c.pin && Math.random() < .4) f.fig.squish(-3); }); }
  // 뷰파인더 자리 (화면 px)
  frame(r) { this.vf = r; this.fit(); }
  fit() { if (!this.vf || !this.W) return; const r = this.vf, c = this.camera; c.aspect = r.w / r.h; c.setViewOffset(r.w, r.h, -r.x, -r.y, this.W, this.H); c.updateProjectionMatrix(); this.bu.uAsp.value = r.w / r.h; this.aim(); this.bu.uR.value.set(r.x / this.W, 1 - (r.y + r.h) / this.H, r.w / this.W, r.h / this.H); }
  resize(W, H) { this.W = W; this.H = H; this.cb.size?.(); this.fit(); }
  shoot(w, h) { const c = this.camera, u = this.bu.uR.value, o = u.clone(); c.clearViewOffset(); c.updateProjectionMatrix(); u.set(0, 0, 1, 1); this.spr.mesh.visible = false; const im = snap(this.scene, c, w, h, '#ffffff'); this.spr.mesh.visible = true; u.copy(o); this.fit(); return im; }
  idle() { return !this.spr.list.length && this.cam.every(s => Math.abs(s.t - s.x) < .004) && this.figs.every(f => f.fig.y <= .001 && f.fig.vy <= 0); }
  px(v) { const q = v.clone().project(this.camera); return [(q.x + 1) / 2 * this.W, (1 - q.y) / 2 * this.H]; }
  update(dt) {
    this.t += dt; const k = 1 - Math.exp(-dt * 7), [D, x, y, a] = this.cam.map(s => s.step(dt));
    for (const f of this.figs) { const p = f.p, q = f.to, r = f.fig.root; for (const a in q) p[a] = lerp(p[a], q[a], k); r.position.set(p.x, p.y, p.z); r.rotation.set(p.rx, p.ry, p.rz); r.scale.setScalar(p.s); if (!f.fig.grabbed) f.fig.look(clamp((x - p.x) * .3, -.5, .5), .1 + a * .5); f.fig.update(dt); const mp = f.fig.mesh.position, up = Math.max(0, p.y) + mp.y, sk = clamp(1 - up * .8); f.sh.position.set(p.x + mp.x * p.s, .004, p.z + .02); const w = (f.w * 2.5) * p.s * (1 + up * .4); f.sh.scale.set(w, w * .62, 1); f.sh.material.uniforms.uA.value = this.hasPhoto ? 0 : .62 * sk * (p.y < -.05 ? 0 : 1); }
    const c = this.camera; c.position.set(x, y + D * Math.sin(a), D * Math.cos(a)); c.lookAt(x, y, 0); this.spr.update(dt); this.cb.frame?.(dt);
  }
  enter() { this.old = ENV.name; applyTime('day'); } leave() { if (this.old) applyTime(this.old); this.photo(null); }
}
