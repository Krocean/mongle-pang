// 젤리: 한 조각이 통째로 이어진 말랑한 한 덩어리. 칸마다 볼록하고, 줄이 지워지면 이음매가 톡 끊어진다.
import * as THREE from '../../vendor/three-slim.js';
import { ENV } from './env.js';
import { faceAtlas } from './faceart.js';
import { rgb } from './sdf.js';

export const SLANT = .24;                                   // 아래에서 살짝 올려다본 듯한 두께감
// 맛마다 세 가지 톤: 두꺼운 속, 기본, 빛이 빠져나가는 얇은 쪽
const TONE = [['#EE4F7E', '#FF8DAB', '#FFD9E3'], ['#8560EC', '#B79DFB', '#EADFFF'], ['#2BAA7F', '#79DBAF', '#D8FAE5'], ['#F59616', '#FFCB57', '#FFF3C2'], ['#2D8FEA', '#7AC8FB', '#DAF4FF'], ['#EF6540', '#FFA37C', '#FFE4D2']];
export const JELLY_HEX = TONE.map(t => t[1]), JELLY = JELLY_HEX.map(rgb);
export const JELLY_NAME = ['딸기', '포도', '메론', '망고', '소다', '자몽'];
export const ICON = { heart: 0, star: 1, clover: 2, flower: 3, drop: 4, slice: 5, candy: 6, berry: 7, shell: 8, leaf: 9, fish: 10, cloud: 11, none: 15 };

// ---------- 모양 ----------
// 정육면체 겉면의 점만 넘기고, 볼록한 모양과 이음매는 셰이더가 빚는다
export function jellyGeometry(seg = 8) {
  const P = [], F = [], I = [], bend = (u) => Math.sign(u) * (1 - (1 - Math.abs(u)) ** 1.25), flat = Array.from({ length: seg + 1 }, (_, i) => bend(i / seg * 2 - 1)), wall = [-1, -.1, .42, .74, 1];
  for (const [n, U, V, us, vs] of [[[0, 0, 1], [1, 0, 0], [0, 1, 0], flat, flat], ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => [[x, y, 0], [-y, x, 0], [0, 0, 1], flat, wall])]) {
    const off = P.length / 3, w = us.length;
    for (const v of vs) for (const u of us) { P.push(...[0, 1, 2].map(k => n[k] + U[k] * u + V[k] * v)); F.push(...n); }
    for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < w - 1; i++) { const k = off + j * w + i; I.push(k, k + 1, k + w + 1, k, k + w + 1, k + w); }
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(F, 3)); g.setIndex(I); return g;
}

// ---------- 속에 든 것들 ----------
let icons = null;
export function iconAtlas() {
  if (icons) return icons;
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S * 4; const c = cv.getContext('2d');
  const at = (i, f) => { c.save(); c.translate((i % 4 + .5) * S, (Math.floor(i / 4) + .5) * S); c.scale(S / 128, S / 128); c.lineJoin = c.lineCap = 'round'; f(); c.restore(); };
  const W = '#fff', fill = (col) => { c.fillStyle = col; c.fill(); }, dot = (x, y, r, col) => { c.beginPath(); c.arc(x, y, r, 0, 7); fill(col); };
  const heart = (s) => { c.beginPath(); c.moveTo(0, 36 * s); c.bezierCurveTo(-62 * s, -4 * s, -40 * s, -50 * s, 0, -19 * s); c.bezierCurveTo(40 * s, -50 * s, 62 * s, -4 * s, 0, 36 * s); };
  const star = (R, r, n = 5) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const q = i % 2 ? r : R, a = -Math.PI / 2 + i * Math.PI / n; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); };
  at(0, () => { heart(1); fill(W); });
  at(1, () => { star(33, 19); c.lineWidth = 11; c.strokeStyle = W; c.stroke(); fill(W); });
  at(2, () => { for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2 + Math.PI / 4); c.translate(0, -20); heart(.46); fill(W); c.restore(); } });
  at(3, () => { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 - 1.57; dot(Math.cos(a) * 21, Math.sin(a) * 21, 16.5, W); } c.globalCompositeOperation = 'destination-out'; dot(0, 0, 9.5, W); });
  at(4, () => { c.beginPath(); c.moveTo(0, -42); c.bezierCurveTo(10, -18, 30, -4, 30, 14); c.arc(0, 14, 30, 0, Math.PI); c.bezierCurveTo(-30, -4, -10, -18, 0, -42); fill(W); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.ellipse(-11, 17, 6, 11, .5, 0, 7); c.fill(); });
  at(5, () => { dot(0, 0, 37, W); c.globalCompositeOperation = 'destination-out'; c.lineWidth = 5.5; c.beginPath(); c.arc(0, 0, 29, 0, 7); c.stroke(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4 + .2; c.beginPath(); c.moveTo(Math.cos(a) * 29, Math.sin(a) * 29); c.lineTo(-Math.cos(a) * 29, -Math.sin(a) * 29); c.stroke(); } });
  at(6, () => { const g = c.createRadialGradient(-8, -10, 4, 0, 0, 46); g.addColorStop(0, '#FFFBE0'); g.addColorStop(.5, '#FFE070'); g.addColorStop(1, '#FFB52E'); star(41, 27, 8); c.lineWidth = 9; c.strokeStyle = g; c.stroke(); fill(g); dot(-12, -14, 7, 'rgba(255,255,255,.95)'); });
  at(7, () => { c.beginPath(); c.moveTo(0, 46); c.bezierCurveTo(-52, 14, -46, -26, -14, -24); c.quadraticCurveTo(0, -26, 14, -24); c.bezierCurveTo(46, -26, 52, 14, 0, 46); const g = c.createLinearGradient(-20, -30, 20, 44); g.addColorStop(0, '#FF6A7F'); g.addColorStop(1, '#E32B51'); fill(g); [[-18, -4], [0, -10], [18, -4], [-10, 12], [10, 12], [0, 27]].forEach(([x, y]) => { c.beginPath(); c.ellipse(x, y, 2.6, 4, 0, 0, 7); fill('#FFE9A0'); }); for (let i = -2; i < 3; i++) { c.save(); c.translate(0, -25); c.rotate(i * .62); c.beginPath(); c.ellipse(0, -9, 6.5, 14, 0, 0, 7); fill('#59B877'); c.restore(); } c.beginPath(); c.ellipse(-20, -8, 5, 10, .6, 0, 7); fill('rgba(255,255,255,.45)'); });
  at(8, () => { c.beginPath(); c.moveTo(0, 40); c.bezierCurveTo(-16, 34, -56, 8, -36, -18); c.quadraticCurveTo(-22, -42, 0, -40); c.quadraticCurveTo(22, -42, 36, -18); c.bezierCurveTo(56, 8, 16, 34, 0, 40); const g = c.createLinearGradient(0, -40, 0, 40); g.addColorStop(0, '#FFF3EA'); g.addColorStop(1, '#FFB4A6'); fill(g); c.strokeStyle = '#F08E86'; c.lineWidth = 4; for (const x of [-26, -13, 0, 13, 26]) { c.beginPath(); c.moveTo(0, 34); c.quadraticCurveTo(x * .9, 4, x, -26 + Math.abs(x) * .28); c.stroke(); } c.beginPath(); c.ellipse(0, 38, 15, 7, 0, 0, 7); fill('#FFC7B8'); });
  at(9, () => { c.rotate(.6); c.beginPath(); c.moveTo(0, -46); c.quadraticCurveTo(38, -8, 0, 44); c.quadraticCurveTo(-38, -8, 0, -46); const g = c.createLinearGradient(-20, 0, 20, 0); g.addColorStop(0, '#8FCB63'); g.addColorStop(1, '#4E9A45'); fill(g); c.strokeStyle = '#E6F6CF'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, -30); c.lineTo(0, 50); for (const y of [-12, 4, 20]) { c.moveTo(0, y + 8); c.lineTo(13, y - 4); c.moveTo(0, y + 8); c.lineTo(-13, y - 4); } c.stroke(); });
  at(10, () => { c.rotate(-.25); c.beginPath(); c.ellipse(-6, 0, 34, 23, 0, 0, 7); c.moveTo(22, 0); c.lineTo(47, -21); c.quadraticCurveTo(38, 0, 47, 21); c.closePath(); const g = c.createLinearGradient(0, -24, 0, 24); g.addColorStop(0, '#FFCB7C'); g.addColorStop(1, '#D8893A'); fill(g); c.strokeStyle = '#A9652A'; c.lineWidth = 3.4; for (const [x, y] of [[-2, -9], [-2, 5], [11, -2]]) { c.beginPath(); c.arc(x, y, 7, -1.3, 1.3); c.stroke(); } dot(-23, -4, 4.4, '#4A2A1C'); });
  at(11, () => { c.beginPath(); c.arc(-20, 8, 19, 0, 7); c.arc(20, 10, 17, 0, 7); c.arc(-3, -10, 24, 0, 7); c.rect(-22, 8, 44, 19); const g = c.createLinearGradient(0, -34, 0, 30); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#D4E2FF'); fill(g); dot(-12, -2, 3.4, '#6E7FB0'); dot(9, -2, 3.4, '#6E7FB0'); c.strokeStyle = '#6E7FB0'; c.lineWidth = 3; c.beginPath(); c.arc(-1.5, 3, 5, .3, 2.84); c.stroke(); });
  icons = new THREE.CanvasTexture(cv); icons.flipY = false; icons.premultiplyAlpha = true; icons.generateMipmaps = true; icons.minFilter = THREE.LinearMipmapLinearFilter; icons.anisotropy = 4;
  return icons;
}

// ---------- 재질 ----------
const VERT = /* glsl */`
attribute vec4 iPos, iDef, iCol, iKind, iFx, iLnk, iDia, iJa, iJb; uniform vec3 uDeep[6], uMid[6], uGlow[6];
varying vec3 vN, vL, vDeep, vMid, vGlow; varying vec4 vK, vF;
const float A = .467, R = .27, T = .33, HH = .4;
float vale(float x){ x = clamp((x - .2) / .3, 0., 1.); return x*x*(3. - 2.*x); }
vec3 raw;
vec3 form(vec3 c){
  bvec2 m = lessThan(c.xy, vec2(0.)); vec2 k = vec2(m.x ? iLnk.z : iLnk.x, m.y ? iLnk.w : iLnk.y);          // 이쪽 변이 옆 칸과 이어진 정도
  vec2 a = mix(vec2(A), vec2(.503), k), r = max(R * (1. - k), .001), X = abs(c.xy) * a, b = min(X, a - r), o = clamp(k, 0., 1.);
  float Z = c.z * HH, rz = c.z > 0. ? T : .14, iz = clamp(Z, .14 - HH, HH - T);
  vec3 d = vec3((X - b) / r * (1. - o), (Z - iz) / rz); d /= max(length(d), .0001);
  vec2 p = mix(b, X, o) + d.xy * r, u = p / a; float z = iz + d.z * rz + HH;
  z += .11 * mix(1. - u.x*u.x, 1., k.x) * mix(1. - u.y*u.y, 1., k.y) * smoothstep(.55, 1., z / .8);           // 가운데가 볼록
  float wx = vale(p.x) * k.x, wy = vale(p.y) * k.y; z *= 1. - .2 * (1. - (1. - wx) * (1. - wy));              // 칸과 칸 사이는 잘록
  float D = m.x ? (m.y ? iDia.z : iDia.y) : (m.y ? iDia.w : iDia.x); vec2 f = clamp((p - .24) / .27, 0., 1.); f *= f * f;
  p += (1. - o) * u * mix(vec2(wy, wx) * -.065, vec2(f.y * k.y, f.x * k.x) * .1, D);                            // 바깥쪽은 잘록, 꺾인 안쪽은 살이 차오른다
  float l = 1. - clamp(length(p - .503) / .3, 0., 1.); z *= 1. - .3 * l * l * k.x * k.y * (1. - D);
  p *= mix(vec2(1.), vec2(-1.), vec2(m));
  raw = vec3(p, z / .8); vec2 near = k * smoothstep(0., .5, abs(p));
  p += (m.x ? iJb.xy : iJa.xy) * near.x + (m.y ? iJb.zw : iJa.zw) * near.y;                                    // 옆 칸이 밀리면 이음매도 따라 늘어난다
  float s = iDef.x, q = iDef.w / sqrt(max(s, .2)), t = z / .8;
  p *= mix(vec2(q), vec2(1.), clamp(near, 0., 1.)); z *= s * (.55 + .45 * iDef.w); return vec3(p + iDef.yz * t * t, z);
}
void main(){
  vec3 c = position, U = abs(normal.z) > .5 ? vec3(1., 0., 0.) : vec3(-normal.y, normal.x, 0.), V = abs(normal.z) > .5 ? vec3(0., 1., 0.) : vec3(0., 0., 1.);
  vec3 a = form(c + U*.03), b = form(c + V*.03), p = form(c); vN = normalize(cross(a - p, b - p)); vL = raw;
  vec4 w = modelMatrix * vec4(iPos.xyz + p * iPos.w, 1.); int i = int(iCol.x + .5), j = int(iCol.y + .5); float k = iCol.z;
  float w1 = i == j ? 0. : k * (1. - k) * 2.2;                                                               // 다른 색으로 물드는 도중에는 탁해지지 않게 하얗게 지나간다
  vMid = mix(mix(uMid[i], uMid[j], k), vec3(1.), w1); vDeep = mix(mix(uDeep[i], uDeep[j], k), uGlow[j], w1); vGlow = mix(mix(uGlow[i], uGlow[j], k), vec3(1.), w1);
  if (iCol.w > .01) { float l = dot(vMid, vec3(.3, .5, .2)); vMid = mix(vMid, vec3(l*.45 + .44), iCol.w*.62); vDeep = mix(vDeep, vec3(l*.4 + .36), iCol.w*.62); vGlow = mix(vGlow, vec3(l*.3 + .66), iCol.w*.62); }
  vK = iKind; vF = iFx; gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const JELLY_GLSL = /* glsl */`
vec4 iconAt(sampler2D t, float id, vec2 uv){ id = floor(id + .5); vec2 q = clamp(uv, .03, .97); vec2 m = step(vec2(.0), uv) * step(uv, vec2(1.)); return texture2D(t, (vec2(mod(id,4.), floor(id/4.)) + q) / 4.) * m.x * m.y; }
vec4 faceAt(sampler2D t, float id, vec2 uv){ id = floor(id + .5); vec2 q = clamp(uv, .015, .985); vec2 m = step(vec2(0.), uv) * step(uv, vec2(1.)); return texture2D(t, (vec2(mod(id, 8.), floor(id/8.)) + q) / vec2(8., 4.)) * m.x * m.y; }
`;
const FRAG = /* glsl */`
precision highp float;
uniform vec3 uKeyCol, uShade, uRim; uniform float uSlant; uniform sampler2D uFace, uIcon;
varying vec3 vN, vL, vDeep, vMid, vGlow; varying vec4 vK, vF;
${JELLY_GLSL}
void main(){
  vec3 N = normalize(vN), V = normalize(vec3(0., -uSlant, 1.)); vec2 q = vL.xy; float h = vL.z, nv = max(dot(N, V), 0.), top = smoothstep(.12, .62, N.z);
  // 빛은 왼쪽 위로 들어와 젤리를 지나 오른쪽 아래로 빠져나간다. 두꺼운 속은 진하고 얇은 쪽은 환하다
  float g = dot(N.xy, vec2(.52, -.85));
  vec3 c = mix(vMid, vDeep, .1 + .55 * smoothstep(.02, .7, -g));
  c = mix(c, vGlow, smoothstep(-.05, .7, g) * .82);
  c = mix(c, vGlow, .3 * smoothstep(.4, .0, length(q - vec2(.07, -.1))));
  vec3 w = mix(mix(vMid, vDeep, .6), mix(vMid, vGlow, .72), smoothstep(.6, .06, h)); c = mix(w, c, top);
  // 속에 박힌 과일: 깊이만큼 어긋나 보이고, 칸마다 조금씩 돌아가 있다
  if (vK.x < 14.5 && (vK.y < .5 || vK.w > 1.5)) {
    float big = vK.w > 1.5 ? .34 : .25, a = (vK.z - .5) * (vK.w > 1.5 ? .3 : .9); vec2 p = q + vec2(0., uSlant * .13) - (vK.w > 1.5 ? vec2(0.) : vec2(fract(vK.z * 7.3) - .5, fract(vK.z * 13.7) - .5) * .06);
    p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p; vec2 iu = vec2(p.x, -p.y) / big * .5 + .5; vec4 sh = iconAt(uIcon, vK.x, iu - vec2(.05, .07)), ic = iconAt(uIcon, vK.x, iu);
    c = mix(c, vDeep, sh.a * .34 * top); if (vK.w > 1.5) c = c * (1. - ic.a * .97 * top) + ic.rgb * .97 * top; else c = mix(c, mix(vGlow, vec3(1.), .55), ic.a * .72 * top);
  }
  // 왁스 코팅: 하얗고 매끈한 껍질에 하트 도장
  if (vK.w > .5 && vK.w < 1.5) {
    vec3 x = mix(vec3(1., .985, .955), vGlow, .22) * mix(mix(uShade, vec3(1.), .45), vec3(1.), smoothstep(.8, -.2, g)); x = mix(x * mix(vec3(.96, .93, .92), vGlow, .3), x, top);
    float ring = 1. - smoothstep(.012, .04, abs(length(q) - .235)); x = mix(x, x * .93, ring * top); vec4 s2 = iconAt(uIcon, 0., vec2(q.x, -q.y) / .19 * .5 + .5); x = mix(x, mix(vMid, vec3(1.), .25), s2.a * .75 * top); c = mix(c, x, .95);
  }
  // 창문이 비친 자국과 테두리에 맺힌 빛
  float rim = pow(1. - nv, 3.); c = mix(c, mix(vGlow, uRim, .7), rim * .7 * smoothstep(.0, .3, N.z));
  vec2 b0 = q - vec2(-.27, .285), b1 = vec2(.21, .055); float s1 = smoothstep(.052, .03, length(b0 - b1 * clamp(dot(b0, b1) / dot(b1, b1), 0., 1.)) + .012 * smoothstep(-.1, .2, b0.x)), s2 = smoothstep(.034, .018, length(q - vec2(-.335, .165)));
  float s3 = smoothstep(1., .1, length((N.xy - vec2(-.3, .42)) * vec2(1.9, 2.3))), s4 = smoothstep(1., .3, length((N.xy - vec2(.3, -.6)) * vec2(2.2, 5.)));
  c = mix(c, vec3(1.), max(s3 * .3, s4 * .42) * top); c = mix(c, vec3(1.), max(s1 * .95, s2 * .9) * top);
  // 표정
  if (vK.y > .5) {
    vec2 f = q - vF.xy * .035 - vec2(0., .0); float ex = .165; vec2 er = vec2(.092, .104) * 2.09; float id = floor(vK.y - .5), eye = mod(id, 32.), mouth = floor(id / 32.);
    vec2 b = abs(vec2(abs(f.x) - .285, f.y + .09)) / vec2(.085, .058); c = mix(c, mix(vMid, vec3(1., .35, .47), .6), (1. - smoothstep(.2, 1., length(b))) * .62 * top);
    vec4 a = faceAt(uFace, eye, vec2((f.x + ex) / er.x, -(f.y - .015) / (er.y * max(vF.z, .08))) * .5 + .5); a += faceAt(uFace, eye, vec2(-(f.x - ex) / er.x, -(f.y - .015) / (er.y * max(vF.z, .08))) * .5 + .5);
    vec4 m = faceAt(uFace, mouth, vec2(f.x / .19, -(f.y + .1) / .19) * .5 + .5); a += m * (1. - a.a); a *= smoothstep(.3, .6, N.z); c = c * (1. - a.a * .95) + a.rgb * .95;
  }
  c *= mix(vec3(1.), uKeyCol, .2);                                                                           // 밤에도 젤리는 등불처럼 맑은 색을 지킨다
  c = mix(c, c * mix(uShade, vec3(1.), .45), smoothstep(.22, 0., h) * .6 * (1. - top)); c = mix(c, vec3(1.), clamp(vF.w, 0., 1.) * .75);
  gl_FragColor = vec4(c, 1.);
}`;

const KEYS = ['iPos', 'iDef', 'iCol', 'iKind', 'iFx', 'iLnk', 'iDia', 'iJa', 'iJb'];
export class Jellies {
  // from: 모양과 재질을 같이 쓸 다른 묶음
  constructor(max = 180, from = null) {
    this.max = max; this.geo = from ? new THREE.InstancedBufferGeometry() : jellyGeometry(); if (from) { for (const k of ['position', 'normal']) this.geo.setAttribute(k, from.geo.getAttribute(k)); this.geo.setIndex(from.geo.index); } this.n = 0; this.at = {}; this.buf = [];
    for (const k of KEYS) { const b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(k, b); this.at[k] = b.array; this.buf.push(b); }
    const tone = (k) => ({ value: TONE.map(t => new THREE.Vector3(...rgb(t[k]))) });
    this.mat = from ? from.mat : new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...ENV.uniforms, uDeep: tone(0), uMid: tone(1), uGlow: tone(2), uSlant: { value: SLANT }, uFace: { value: faceAtlas() }, uIcon: { value: iconAtlas() } } });
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.geo.instanceCount = 0;
  }
  // 색 없이 깊이만 남기는 재질
  get bare() { return this._bare || (this._bare = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }', uniforms: this.mat.uniforms })); }
  begin() { this.n = 0; }
  // j: 젤리 한 칸(board3d.js의 Jel). j.out.face = 눈 + 입*32 + 1, 0이면 없음
  push(j) {
    if (this.n >= this.max || j.s <= .01) return; const { sq, lx, ly, face, open, flash } = j.out, i = this.n++ * 4, { iPos, iDef, iCol, iKind, iFx, iLnk, iDia, iJa, iJb } = this.at, k = j.link, o = j.joint;
    iPos[i] = j.x; iPos[i + 1] = j.y; iPos[i + 2] = j.z; iPos[i + 3] = j.s; iDef[i] = sq; iDef[i + 1] = lx; iDef[i + 2] = ly; iDef[i + 3] = j.puff;
    iCol[i] = j.ci; iCol[i + 1] = j.tint < 0 ? j.ci : j.tint; iCol[i + 2] = j.tk > .995 ? 1 : j.tk; iCol[i + 3] = j.dim; iKind[i] = j.icon; iKind[i + 1] = face; iKind[i + 2] = j.seed; iKind[i + 3] = j.mode;
    iFx[i] = j.ox; iFx[i + 1] = j.oy; iFx[i + 2] = open; iFx[i + 3] = flash; for (let q = 0; q < 4; q++) { iLnk[i + q] = k[q]; iDia[i + q] = j.dia[q]; iJa[i + q] = o[q]; iJb[i + q] = o[q + 4]; }
  }
  end() { this.geo.instanceCount = this.n; for (const b of this.buf) { b.clearUpdateRanges(); b.addUpdateRange(0, this.n * 4); b.needsUpdate = true; } }
}
