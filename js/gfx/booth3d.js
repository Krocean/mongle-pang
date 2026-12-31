// 몽글네컷 부스: 배경지 앞에 친구들을 세우고, 컷마다 구도를 바꿔 찍는다
import * as THREE from '../../vendor/three.slim.js';
import { ENV, applyTime } from './env.js';
import { rgb } from './sdf.js';
import { Sprites, SPR } from './fx.js';
import { Spring } from './figure.js';
import { snap } from './snap.js';
import { view } from './view.js';
import { clamp, lerp, pick } from '../core/util.js';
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

// 컷마다 다른 구도. n명일 때 i번째 친구가 설 자리 {x,y,z,ry,rz,s}
const spread = (n, i) => n === 1 ? 0 : n === 2 ? (i - .5) * 1.06 : (i - 1) * 1.0;
export const CUTS = {
  stand: { z: 1, f: (n, i) => ({ x: spread(n, i), y: 0, z: n === 3 && i === 1 ? .22 : 0, ry: -spread(n, i) * .22, rz: 0, s: 1 }) },
  close: { z: 1.42, cy: .1, f: (n, i) => ({ x: spread(n, i) * .8, y: 0, z: n === 3 && i === 1 ? -.25 : 0, ry: -spread(n, i) * .2, rz: spread(n, i) * -.16, s: 1 }) },
  jump: { z: .92, cy: .22, hop: 1, f: (n, i) => ({ x: spread(n, i) * 1.05, y: 0, z: 0, ry: spread(n, i) * .1, rz: (i - (n - 1) / 2) * -.1, s: 1 }) },
  peek: { z: 1.2, f: (n, i) => ({ x: spread(n, i) * .94, y: -.42, z: .2, ry: 0, rz: (i % 2 ? -1 : 1) * .06, s: 1 }) },
  lean: { z: 1.12, f: (n, i) => ({ x: spread(n, i) * .9 + (n === 1 ? -.22 : -.04), y: 0, z: 0, ry: .22, rz: n === 1 ? .3 : .2 - i * .04, s: 1 }) },
  tower: { z: .8, cy: .3, f: (n, i, H) => n === 1 ? { x: .24, y: 0, z: 0, ry: -.5, rz: -.1, s: 1.1 } : i === 1 ? { x: n === 3 ? -.28 : 0, y: H[0] * .8, z: .02, ry: 0, rz: .07, s: .8 } : i === 0 ? { x: n === 3 ? -.28 : 0, y: 0, z: 0, ry: 0, rz: 0, s: 1 } : { x: .78, y: 0, z: .1, ry: -.4, rz: -.05, s: .95 } },
  big: { z: 1, f: (n, i) => n === 1 ? { x: .1, y: -.36, z: 1.35, ry: -.25, rz: .1, s: 1 } : i === 0 ? { x: -.62, y: -.42, z: 1.15, ry: .35, rz: -.1, s: 1 } : { x: .3 + (i - 1) * .72, y: 0, z: -.35, ry: -.25, rz: 0, s: .9 } },
  back: { z: 1.02, f: (n, i) => ({ x: spread(n, i), y: 0, z: 0, ry: i % 2 ? -2.5 : 2.5, rz: 0, s: 1 }) },
};
// 세로 컷은 앞줄·뒷줄로 겹쳐 서서 화면을 꽉 채운다
const row = (n, i) => n === 1 ? { x: 0, y: 0, z: 0 } : n === 2 ? (i ? { x: .3, y: .56, z: -.5 } : { x: -.27, y: 0, z: .25 }) : [{ x: -.47, y: 0, z: .25 }, { x: .47, y: 0, z: .2 }, { x: 0, y: .6, z: -.55 }][i];
const TALL = {
  stand: { z: 1.02, cy: .3, f: (n, i) => ({ ...row(n, i), ry: i % 2 ? -.18 : .18, rz: 0, s: 1 }) },
  close: { z: 1.3, cy: .26, f: (n, i) => ({ ...row(n, i), ry: i % 2 ? -.12 : .12, rz: i % 2 ? -.12 : .12, s: 1 }) },
  jump: { z: .94, cy: .42, hop: 1, f: (n, i) => ({ ...row(n, i), ry: 0, rz: i % 2 ? -.14 : .1, s: 1 }) },
  peek: { z: 1.05, cy: .42, f: (n, i) => i === 0 ? { x: n === 1 ? 0 : -.12, y: -.52, z: .25, ry: .1, rz: .05, s: 1.15 } : i === 1 ? { x: .12, y: 1.62, z: 0, ry: 0, rz: Math.PI + .08, s: 1 } : { x: .98, y: .42, z: .1, ry: -.2, rz: 1.35, s: .9 } },
  lean: { z: 1.12, cy: .3, f: (n, i) => ({ ...row(n, i), x: row(n, i).x - .1, ry: .3, rz: .24, s: 1 }) },
  tower: { z: .95, cy: .4, f: (n, i, H) => n === 1 ? { x: .12, y: 0, z: 0, ry: -.5, rz: -.1, s: 1.15 } : { x: (i % 2 ? .06 : -.03), y: i === 0 ? 0 : i === 1 ? H[0] * .78 : H[0] * .78 + H[1] * .6, z: -i * .06, ry: i % 2 ? -.15 : .1, rz: i % 2 ? .06 : -.03, s: [1, .8, .6][i] } },
  big: { z: 1, cy: .34, f: (n, i) => n === 1 ? { x: .06, y: -.3, z: 1.3, ry: -.2, rz: .12, s: 1 } : i === 0 ? { x: -.2, y: -.34, z: 1.2, ry: .2, rz: -.08, s: 1 } : { x: n === 2 ? .3 : i === 1 ? -.36 : .42, y: .66, z: -.45, ry: 0, rz: i % 2 ? .06 : -.06, s: .95 } },
  back: { z: 1.02, cy: .3, f: (n, i) => ({ ...row(n, i), ry: i % 2 ? -2.5 : 2.6, rz: 0, s: 1 }) },
};
const FACE = [['happy', 'open'], ['heart', 'smile'], ['sparkle', 'cat'], ['happy', 'kiss'], ['squeeze', 'open'], ['happy', 'tongue'], ['happy', 'cat'], ['moon', 'smile'], ['sparkle', 'open'], ['star', 'open'], ['dot', 'o']];
export class BoothWorld {
  constructor() {
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(22, 1, .5, 60); this.t = 0; this.figs = []; this.cb = {}; this.cut = 'stand';
    this.bu = { uA: { value: new V3() }, uB: { value: new V3() }, uPat: { value: 0 }, uTime: ENV.uniforms.uTime, uAsp: { value: 1.33 }, uR: { value: new THREE.Vector4(0, 0, 1, 1) }, uPhoto: { value: 0 }, uPA: { value: 1 }, uFlip: { value: 0 }, uTex: { value: null } };
    this.bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.bu, vertexShader: VERT, fragmentShader: FRAG, depthWrite: false })); this.bg.frustumCulled = false; this.bg.renderOrder = -10; this.scene.add(this.bg);
    this.shg = new THREE.PlaneGeometry(1, 1); this.spr = new Sprites(90); this.scene.add(this.spr.mesh); this.zm = new Spring(60, 13, 1); this.cy = new Spring(60, 13, 0); this.flash = 0; this.back(0);
  }
  back(i) { const [, a, b, p] = BACKS[i]; this.bi = i; this.bu.uA.value.set(...rgb(a)); this.bu.uB.value.set(...rgb(b)); this.bu.uPat.value = p; this.dark = i > 7; this.figs.forEach(f => f.sh && f.sh.material.uniforms.uC.value.set(...(this.dark ? [.1, .06, .18] : [.55, .3, .4]))); }
  photo(img, flip) { const u = this.bu; if (u.uTex.value) { u.uTex.value.dispose(); u.uTex.value = null; } if (!img) { u.uPhoto.value = 0; return; } const t = new THREE.Texture(img); t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; u.uTex.value = t; u.uPA.value = (img.width || img.naturalWidth) / (img.height || img.naturalHeight); u.uFlip.value = flip ? 1 : 0; u.uPhoto.value = 1; }
  get hasPhoto() { return this.bu.uPhoto.value > .5; }
  setFigs(list) { for (const f of this.figs) { f.fig.root.removeFromParent(); f.sh.removeFromParent(); } this.figs = list.map((fig, i) => { const sh = new THREE.Mesh(this.shg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC: { value: new V3(.55, .3, .4) }, uA: { value: .5 } }, vertexShader: SHV, fragmentShader: SHF })); sh.rotation.x = -Math.PI / 2; this.scene.add(fig.root, sh); const g = fig.mesh.geometry; const o = { fig, sh, h: g.boundingBox.max.y, w: g.boundingBox.max.x, p: null }; fig.hop(2.6 + i * .3); return o; }); this.back(this.bi); this.pose(this.cut, true); }
  // 구도 잡기
  pose(name, now) { this.cut = name; const tall = this.vf && this.vf.w < this.vf.h && !this.hasPhoto, c = this.cs = (tall ? TALL : CUTS)[name], n = this.figs.length, H = this.figs.map(f => f.h); this.tall = tall; this.figs.forEach((f, i) => { const q = f.to = c.f(n, i, H), w = Math.max(.86, f.w / .56); if (n > 1 && !tall) q.x *= Math.min(1.12, w); if (this.hasPhoto) { q.y -= .16; q.s *= .74; q.x *= .9; q.x += (n === 1 ? .52 : .1); q.z = 0; } if (now || !f.p) f.p = { ...q }; f.face = pick(FACE); f.fig.squish(-3); }); const wd = tall ? (n === 1 ? 1.22 : n === 2 ? 1 : .9) : n === 1 ? 1.12 : n === 2 ? 1 : .82; this.zm.t = c.z * wd * (this.hasPhoto ? .92 : 1); this.cy.t = (c.cy || 0) * (tall && n === 1 ? .3 : 1); if (now) { this.zm.snap(this.zm.t); this.cy.snap(this.cy.t); } }
  // 찰칵 직전: 표정과 팔
  act() { const c = this.cs; this.figs.forEach((f, i) => { const [e, m] = f.face; if (!f.held) f.fig.express(e, m, 2.4); const r = Math.random(); if (r < .4) f.fig.cheer(2.2); else if (r < .62) f.fig.wave(); else if (r < .75) f.fig.wink(2.4); if (c.hop) setTimeout(() => f.fig.hop(3.7 + i * .25), 60); else if (Math.random() < .4) f.fig.squish(-3); }); }
  // 뷰파인더 자리 (화면 px)
  frame(r) { this.vf = r; this.fit(); }
  fit() { if (!this.vf || !this.W) return; const r = this.vf, c = this.camera; c.aspect = r.w / r.h; c.setViewOffset(r.w, r.h, -r.x, -r.y, this.W, this.H); c.updateProjectionMatrix(); this.bu.uAsp.value = r.w / r.h; this.bu.uR.value.set(r.x / this.W, 1 - (r.y + r.h) / this.H, r.w / this.W, r.h / this.H); }
  resize(W, H) { this.W = W; this.H = H; this.cb.size?.(); this.fit(); }
  shoot(w, h) { const c = this.camera, u = this.bu.uR.value, o = u.clone(); c.clearViewOffset(); c.updateProjectionMatrix(); u.set(0, 0, 1, 1); this.spr.mesh.visible = false; const im = snap(this.scene, c, w, h, '#ffffff'); this.spr.mesh.visible = true; u.copy(o); this.fit(); return im; }
  px(v) { const q = v.clone().project(this.camera); return [(q.x + 1) / 2 * this.W, (1 - q.y) / 2 * this.H]; }
  hit(x, y) { let b = null, bd = 1e9; for (const f of this.figs) { const r = f.fig.root, s = r.scale.x, a = this.px(new V3(r.position.x, r.position.y + f.h * .45 * s, r.position.z)), e = this.px(new V3(r.position.x + .55 * s, r.position.y + f.h * .45 * s, r.position.z)), R = Math.abs(e[0] - a[0]) * 1.15, d = Math.hypot(x - a[0], y - a[1]); if (d < R && d / R < bd) { bd = d / R; b = { f, k: .55 * s / Math.max(1, Math.abs(e[0] - a[0])) / s, dx: (x - a[0]), dy: (y - a[1]) }; } } return b; }
  update(dt) {
    this.t += dt; const k = 1 - Math.exp(-dt * 7); const z = this.zm.step(dt), cy = this.cy.step(dt);
    for (const f of this.figs) { const p = f.p, q = f.to, r = f.fig.root; for (const a in q) p[a] = lerp(p[a], q[a], k); r.position.set(p.x, p.y, p.z); r.rotation.set(0, p.ry, p.rz); r.scale.setScalar(p.s); f.fig.look(clamp(-p.x * .3, -.5, .5), .1); f.fig.update(dt); const up = Math.max(0, p.y) + f.fig.y, sk = clamp(1 - up * .8); f.sh.position.set(p.x, .004, p.z + .02); const w = (f.w * 2.5) * p.s * (1 + up * .4); f.sh.scale.set(w, w * .62, 1); f.sh.material.uniforms.uA.value = this.hasPhoto ? 0 : .62 * sk * (p.y < -.05 ? 0 : 1); }
    const c = this.camera, D = 5.9 / z, asp = c.aspect || 1.33, wide = this.tall ? 1.24 : Math.max(1, 1.3 / asp), y = .47 + cy; c.position.set(0, y + D * wide * .15, D * wide); c.lookAt(0, y, 0); this.spr.update(dt); this.cb.frame?.(dt);
  }
  enter() { this.old = ENV.name; applyTime('day'); } leave() { if (this.old) applyTime(this.old); this.photo(null); }
}
