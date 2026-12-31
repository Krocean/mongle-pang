// 젤리 큐브: 말랑한 네모 한 알. 속에 하트·별·꽃이 들어 있다.
import * as THREE from '../../vendor/three.slim.js';
import { ENV, NOISE } from './env.js';
import { faceAtlas } from './figure.js';
import { rgb } from './sdf.js';

export const SLANT = .24;                                   // 아래에서 살짝 올려다본 듯한 두께감
export const JELLY = ['#FF7DA2', '#A98DF8', '#63D3A6', '#FFC348', '#5FBBF8', '#FF9A6C'].map(rgb);
export const JELLY_NAME = ['딸기', '포도', '메론', '망고', '소다', '자몽'];
export const JELLY_HEX = ['#FF7DA2', '#A98DF8', '#63D3A6', '#FFC348', '#5FBBF8', '#FF9A6C'];
export const ICON = { heart: 0, star: 1, clover: 2, flower: 3, drop: 4, slice: 5, candy: 6, berry: 7, shell: 8, leaf: 9, fish: 10, cloud: 11, none: 15 };

// ---------- 모양 ----------
export function jellyGeometry(seg = 7, segZ = 4) {
  const P = [], Nn = [], I = [], a = .455, H = .8, r = .2;
  const S = (x, y, z) => {                                  // x,y,z ∈ [-1,1] 큐브 표면 → 말랑한 표면
    const h = H / 2, X = x * a, Y = y * a, Z = z * h, rx = r, rz = .24;
    const ix = Math.max(-a + rx, Math.min(a - rx, X)), iy = Math.max(-a + rx, Math.min(a - rx, Y)), iz = Math.max(-h + rz * .5, Math.min(h - rz, Z));
    let dx = X - ix, dy = Y - iy, dz = Z - iz; const rzz = dz > 0 ? rz : rz * .5; dx /= rx; dy /= rx; dz /= rzz;
    const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    let px = ix + dx * rx, py = iy + dy * rx, pz = iz + dz * rzz + h;
    const t = pz / H, taper = 1.03 - t * t * .055 + Math.sin(t * 3.1) * .022;   // 아래가 살짝 통통
    const dome = Math.max(0, t - .5) * 2 * (1 - (px / a) ** 2) * (1 - (py / a) ** 2) * .1;
    return [px * taper, py * taper, pz + dome];
  };
  const faces = [[[0, 0, 1], [1, 0, 0], [0, 1, 0], seg, seg], [[1, 0, 0], [0, 1, 0], [0, 0, 1], seg, segZ], [[-1, 0, 0], [0, -1, 0], [0, 0, 1], seg, segZ], [[0, 1, 0], [-1, 0, 0], [0, 0, 1], seg, segZ], [[0, -1, 0], [1, 0, 0], [0, 0, 1], seg, segZ]];
  const bend = (u) => Math.sin(u * Math.PI / 2) * .72 + u * .28;                // 모서리 쪽을 촘촘하게
  for (const [n, U, V, su, sv] of faces) {
    const off = P.length / 3, at = (u, v) => S(n[0] + U[0] * u + V[0] * v, n[1] + U[1] * u + V[1] * v, n[2] + U[2] * u + V[2] * v);
    for (let j = 0; j <= sv; j++) for (let i = 0; i <= su; i++) {
      const u = bend(i / su * 2 - 1), v = bend(j / sv * 2 - 1), e = .02, p = at(u, v);
      const A = at(Math.min(1, u + e), v), B = at(Math.max(-1, u - e), v), C = at(u, Math.min(1, v + e)), D = at(u, Math.max(-1, v - e));
      const t1 = [A[0] - B[0], A[1] - B[1], A[2] - B[2]], t2 = [C[0] - D[0], C[1] - D[1], C[2] - D[2]];
      let nx = t1[1] * t2[2] - t1[2] * t2[1], ny = t1[2] * t2[0] - t1[0] * t2[2], nz = t1[0] * t2[1] - t1[1] * t2[0]; const l = Math.hypot(nx, ny, nz) || 1;
      P.push(...p); Nn.push(nx / l, ny / l, nz / l);
    }
    for (let j = 0; j < sv; j++) for (let i = 0; i < su; i++) { const k = off + j * (su + 1) + i; I.push(k, k + 1, k + su + 2, k, k + su + 2, k + su + 1); }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setIndex(I);
  return g;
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
attribute vec4 iPos, iDef, iCol, iKind, iFx;
varying vec3 vN, vL, vW; varying vec4 vC, vK, vF;
void main(){
  float s = iDef.x, q = 1. / sqrt(max(s, .2)) * iDef.w;
  vec3 p = position; float t = p.z / .8;
  p.xy *= q; p.z *= s * (.55 + .45*iDef.w);
  p.xy += iDef.yz * t * t;
  vec3 n = vec3(normal.xy * s, normal.z / max(s,.3)); n.z -= dot(iDef.yz, normal.xy) * t * 1.6;
  vL = vec3(position.xy, t); vN = normalize(n);
  vec4 w = modelMatrix * vec4(iPos.xyz + p * iPos.w, 1.); vW = w.xyz;
  vC = iCol; vK = iKind; vF = iFx;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const JELLY_GLSL = /* glsl */`
vec4 iconAt(sampler2D t, float id, vec2 uv){ id = floor(id + .5); vec2 q = clamp(uv, .03, .97); vec2 m = step(vec2(.0), uv) * step(uv, vec2(1.)); return texture2D(t, (vec2(mod(id,4.), floor(id/4.)) + q) / 4.) * m.x * m.y; }
vec4 faceAt(sampler2D t, float id, vec2 uv){ id = floor(id + .5); vec2 q = clamp(uv, .015, .985); vec2 m = step(vec2(0.), uv) * step(uv, vec2(1.)); return texture2D(t, (vec2(mod(id, 8.), floor(id/8.)) + q) / vec2(8., 4.)) * m.x * m.y; }
`;
const FRAG = /* glsl */`
precision highp float;
uniform vec3 uKeyCol, uShade, uRim; uniform float uTime, uSlant; uniform sampler2D uFace, uIcon;
varying vec3 vN, vL, vW; varying vec4 vC, vK, vF;
${NOISE}${JELLY_GLSL}
void main(){
  vec3 N = normalize(vN), V = normalize(vec3(0., -uSlant, 1.));
  float ndv = max(dot(N, V), 0.), top = smoothstep(.35, .92, N.z), h = vL.z; vec2 q = vL.xy;
  vec3 c = vC.rgb, deep = pow(c, vec3(1.8)) * 1.04, lite = mix(c, vec3(1.), .5);
  // 빛은 왼쪽 위로 들어와 오른쪽 아래에 모인다. 젤리가 젤리로 보이는 이유
  float g = dot(q, vec2(.56, -.83));
  float inside = smoothstep(-.5, .6, g);
  vec3 j = mix(mix(c, deep, .62), mix(c, lite, .72), inside);
  float core = 1. - smoothstep(.1, .62, length(q * vec2(1., 1.) + vec2(.05, -.05)));
  j = mix(j, mix(c, deep, .35), core * .3);
  vec3 sd = mix(mix(c, deep, .85), mix(c, lite, .62), smoothstep(.75, .05, h)) * mix(vec3(1.), uShade, .28);
  sd = mix(sd, lite, smoothstep(.2, 1., dot(N.xy, vec2(.56, -.83))) * smoothstep(.55, .1, h) * .5);
  vec3 col = mix(sd, j, top);

  // 속에 박힌 모양 (깊이만큼 어긋나 보인다)
  vec2 par = q - V.xy / V.z * .16 * (1. - .5*h);
  if (vK.x < 14.5) {
    float big = vK.w > 1.5 ? .33 : .235; vec2 iu = vec2(par.x, -par.y) / big * .5 + .5; iu.y -= vK.y > .5 ? .0 : 0.;
    float hide = vK.y > .5 && vK.w < 1.5 ? 0. : 1.;
    vec4 sh = iconAt(uIcon, vK.x, iu - vec2(.05, .07)), ic = iconAt(uIcon, vK.x, iu);
    col = mix(col, deep * .82, sh.a * .3 * top * hide);
    if (vK.w > 1.5) col = col * (1. - ic.a * .96 * top) + ic.rgb * .96 * top;
    else col = mix(col, mix(lite, vec3(1.), .55), ic.a * .68 * top * hide);
  }
  // 기포
  vec3 bq = vec3(q * 5.2, h * 2.) + vK.z * 17.; vec3 bc = floor(bq), bh = hash33(bc);
  float bub = smoothstep(.13, .06, abs(length(fract(bq).xy - .3 - .4*bh.xy) - .1*bh.y)) * step(.78, bh.z);
  col += bub * .2 * top;

  // 왁스 코팅: 하얗고 매끈한 껍질
  if (vK.w > .5 && vK.w < 1.5) {
    float n = vnoise(vec3(q * 5., vK.z * 9.)); vec3 wax = mix(vec3(1., .975, .94), mix(vec3(1.), c, .35), .22 + n * .22);
    wax *= mix(mix(vec3(1.), uShade, .75), vec3(1.), top * .75 + inside * .25); wax += pow(max(dot(N, normalize(vec3(-.42, .6, .72))), 0.), 26.) * .3;
    vec2 e = abs(q); float seal = 1. - smoothstep(.0, .035, abs(length(q) - .23)); wax = mix(wax, wax * .93, seal * top); vec4 s2 = iconAt(uIcon, 0., vec2(q.x, -q.y) / .17 * .5 + .5); wax = mix(wax, mix(wax * .9, c, .3), s2.a * .8 * top);
    col = mix(col, wax, .93);
  }

  // 테두리에 맺힌 빛, 창문 비친 하이라이트
  float fr = pow(1. - ndv, 2.2); col = mix(col, mix(lite, uRim, .6), fr * .55 * smoothstep(-.1, .5, N.z));
  vec2 hp = q - vec2(-.235, .275); float r1 = 1. - smoothstep(.55, 1., length(vec2(hp.x + hp.y * .82, hp.y - hp.x * .82) * vec2(4.6, 9.)));
  vec2 hd = q - vec2(-.335, .1); float r2 = 1. - smoothstep(.5, 1., length(hd * 22.));
  vec2 lp = q - vec2(.25, -.29); float r3 = 1. - smoothstep(.2, 1., length(vec2(lp.x + lp.y, lp.y - lp.x) * vec2(3., 11.)));
  float sp = pow(max(dot(N, normalize(vec3(-.5, .62, .6))), 0.), 40.);
  col = mix(col, vec3(1.), clamp(r1 * .9 + r2 * .8 + sp * .55, 0., 1.) * top); col = mix(col, mix(lite, vec3(1.), .5), r3 * .55 * top);

  // 표정
  if (vK.y > .5) {
    vec2 f = q - vF.xy * .035; float ex = .155; vec2 er = vec2(.082, .092) * 2.09;
    float id = floor(vK.y - .5); float eye = mod(id, 32.), mouth = floor(id / 32.);
    vec4 a = faceAt(uFace, eye, vec2((f.x + ex) / er.x, -(f.y - .015) / (er.y * max(vF.z, .08))) * .5 + .5);
    a += faceAt(uFace, eye, vec2(-(f.x - ex) / er.x, -(f.y - .015) / (er.y * max(vF.z, .08))) * .5 + .5);
    vec4 m = faceAt(uFace, mouth, vec2(f.x / .185, -(f.y + .115) / .185) * .5 + .5); a += m * (1. - a.a);
    vec2 b = abs(vec2(abs(f.x) - .265, f.y + .085)) / vec2(.075, .05); col = mix(col, mix(c, vec3(1., .35, .45), .55), (1. - smoothstep(.3, 1., length(b))) * .5 * top);
    a *= smoothstep(.6, .8, N.z); col = col * (1. - a.a * .94) + a.rgb * .94;
  }
  col *= mix(vec3(1.), uKeyCol, .85); col = mix(col, col * mix(uShade, vec3(1.), .5), smoothstep(.3, 0., h) * .5 * (1.-top));
  col = mix(col, vec3(1.), clamp(vF.w, 0., 1.) * .75);
  gl_FragColor = vec4(col, vC.a);
}`;

export class Jellies {
  constructor(max = 180) {
    this.max = max; this.geo = jellyGeometry(); this.n = 0;
    this.at = {}; for (const k of ['iPos', 'iDef', 'iCol', 'iKind', 'iFx']) { const b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(k, b); this.at[k] = b.array; this['_' + k] = b; }
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, uniforms: { ...ENV.uniforms, uSlant: { value: SLANT }, uFace: { value: faceAtlas() }, uIcon: { value: iconAtlas() } } });
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false;
  }
  begin() { this.n = 0; }
  // o: {x,y,z,scale, sq,lx,ly,puff, c:[r,g,b], a, icon, face(0|eye+mouth*32+1), seed, mode, gx,gy,open,flash}
  push(o) {
    if (this.n >= this.max) return; const i = this.n++ * 4, { iPos, iDef, iCol, iKind, iFx } = this.at;
    iPos[i] = o.x; iPos[i + 1] = o.y; iPos[i + 2] = o.z; iPos[i + 3] = o.scale;
    iDef[i] = o.sq; iDef[i + 1] = o.lx; iDef[i + 2] = o.ly; iDef[i + 3] = o.puff;
    iCol[i] = o.c[0]; iCol[i + 1] = o.c[1]; iCol[i + 2] = o.c[2]; iCol[i + 3] = o.a;
    iKind[i] = o.icon; iKind[i + 1] = o.face; iKind[i + 2] = o.seed; iKind[i + 3] = o.mode;
    iFx[i] = o.gx; iFx[i + 1] = o.gy; iFx[i + 2] = o.open; iFx[i + 3] = o.flash;
  }
  end() { this.geo.instanceCount = this.n; for (const k of ['iPos', 'iDef', 'iCol', 'iKind', 'iFx']) this['_' + k].needsUpdate = true; }
}
