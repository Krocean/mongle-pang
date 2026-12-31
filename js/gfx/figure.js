// 말랑 피규어: 빚은 메시 + 표정 + 스프링 물리.
// 꾹 누르면 들어가고, 잡아당기면 찹쌀떡처럼 늘어나고, 놓으면 띠용— 하고 돌아온다.
import * as THREE from '../../vendor/three.slim.js';
import { rgb, mixc, clamp } from './sdf.js';
import { bake } from './bake.js';
import { ENV, NOISE } from './env.js';
import { EYE, MOUTH } from './face.js';
export { EYE, MOUTH };

// ---------- 스프링 ----------
export class Spring {
  constructor(k = 180, c = 12, x = 0) { this.k = k; this.c = c; this.x = x; this.v = 0; this.t = x; }
  step(dt) {
    const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += (-this.k * (this.x - this.t) - this.c * this.v) * h; this.x += this.v * h; }
    return this.x;
  }
  kick(v) { this.v += v; }
  snap(x) { this.x = this.t = x; this.v = 0; }
}

// ---------- 표정 아틀라스 ----------
const CELL = 192, COLS = 8, ROWS = 4;
const INK = '#3B2530';

function drawEye(c, id) {
  c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = INK; c.fillStyle = INK; c.lineWidth = 15;
  const oval = (rx, ry, y = 0) => { c.beginPath(); c.ellipse(0, y, rx, ry, 0, 0, 7); c.fill(); };
  const shine = (x, y, r, a = 1) => { c.fillStyle = `rgba(255,255,255,${a})`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  switch (id) {
    case 0: oval(37, 45); shine(-12, -17, 12.5); shine(12, 16, 6, .75); break;
    case 1: c.beginPath(); c.moveTo(-38, 2); c.quadraticCurveTo(0, 16, 38, 2); c.stroke(); break;
    case 2: c.lineWidth = 17; c.beginPath(); c.moveTo(-42, 20); c.quadraticCurveTo(-26, -26, 0, -26); c.quadraticCurveTo(26, -26, 42, 20); c.stroke(); break;
    case 3: c.beginPath(); c.moveTo(-42, -6); c.quadraticCurveTo(0, 34, 42, -6); c.stroke(); break;
    case 4: oval(37, 42, 4); shine(-10, -8, 11); shine(9, 24, 14, .55); c.fillStyle = INK; c.beginPath(); c.moveTo(-50, -14); c.quadraticCurveTo(-8, -52, 48, -46); c.lineWidth = 9; c.stroke(); break;
    case 5: {
      oval(52, 58); const g = c.createRadialGradient(0, 30, 4, 0, 24, 46); g.addColorStop(0, 'rgba(255,190,214,.95)'); g.addColorStop(1, 'rgba(255,190,214,0)');
      c.fillStyle = g; c.beginPath(); c.ellipse(0, 10, 46, 46, 0, 0, 7); c.fill(); shine(-17, -23, 18); shine(19, 14, 10); shine(-16, 24, 6.5, .9); break;
    }
    case 6: c.fillStyle = '#FF5C8D'; c.beginPath(); c.moveTo(0, 46); c.bezierCurveTo(-74, -2, -50, -58, 0, -24); c.bezierCurveTo(50, -58, 74, -2, 0, 46); c.fill(); shine(-22, -20, 9, .9); break;
    case 7: c.lineWidth = 17; c.beginPath(); c.moveTo(-32, -34); c.lineTo(28, 0); c.lineTo(-32, 34); c.stroke(); break;
    case 8: c.fillStyle = '#FFB52E'; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 26 : 58, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.lineWidth = 12; c.strokeStyle = '#FFB52E'; c.stroke(); c.fill(); shine(-12, -14, 9, .95); break;
    case 9: // 느긋하게 반쯤 감은 눈: 바깥쪽이 처져야 졸려 보인다
      oval(36, 41, 6); shine(-9, 6, 9); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(-70, 12); c.quadraticCurveTo(-6, -26, 60, -10); c.lineTo(60, -80); c.lineTo(-70, -80); c.fill();
      c.globalCompositeOperation = 'source-over'; c.strokeStyle = INK; c.lineWidth = 12; c.beginPath(); c.moveTo(-46, 7); c.quadraticCurveTo(-6, -21, 40, -11); c.stroke(); break;
    case 15: // 까만 털 친구의 달님 눈 (밝고 어두움이 뒤집혀서 그려진다)
      oval(44, 50); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(1, 2, 29, 37, 0, 0, 7); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(-10, -13, 11, 0, 7); c.fill(); c.beginPath(); c.arc(11, 17, 5.5, 0, 7); c.fill(); break;
    case 10: c.lineWidth = 16; c.beginPath(); c.moveTo(-38, -22); c.quadraticCurveTo(0, -6, 38, -22); c.stroke(); c.fillStyle = '#7CC8FF'; c.beginPath(); c.moveTo(-15, -8); c.lineTo(15, -8); c.lineTo(20, 64); c.quadraticCurveTo(0, 82, -20, 64); c.closePath(); c.fill(); shine(-5, 30, 6, .8); break;
    case 11: oval(36, 43, 4); shine(-10, -6, 11); c.strokeStyle = INK; c.lineWidth = 15; c.beginPath(); c.moveTo(-46, -50); c.lineTo(34, -30); c.stroke(); break;
    case 12: c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, 0, 50, 56, 0, 0, 7); c.fill(); c.lineWidth = 9; c.stroke(); c.fillStyle = INK; oval(17, 20); break;
    case 13: c.lineWidth = 10; c.beginPath(); for (let i = 0; i < 60; i++) { const a = i / 60 * 5.2 * Math.PI, r = 5 + i * .78; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke(); break;
    case 14: c.lineWidth = 15; c.beginPath(); c.moveTo(-36, 0); c.lineTo(36, 0); c.stroke(); break;
  }
}
function drawMouth(c, id) {
  c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = INK; c.fillStyle = INK; c.lineWidth = 12;
  const tongue = '#FF8FA8', inner = '#8E3B52';
  switch (id) {
    case 16: c.beginPath(); c.moveTo(-46, -6); c.quadraticCurveTo(-42, 22, -20, 20); c.quadraticCurveTo(-2, 18, 0, -8); c.quadraticCurveTo(2, 18, 20, 20); c.quadraticCurveTo(42, 22, 46, -6); c.stroke(); break;
    case 17: c.beginPath(); c.moveTo(-34, -8); c.quadraticCurveTo(0, 26, 34, -8); c.stroke(); break;
    case 18: c.fillStyle = inner; c.beginPath(); c.moveTo(-42, -20); c.quadraticCurveTo(0, -8, 42, -20); c.quadraticCurveTo(44, 48, 0, 50); c.quadraticCurveTo(-44, 48, -42, -20); c.closePath(); c.fill(); c.save(); c.clip(); c.fillStyle = tongue; c.beginPath(); c.ellipse(0, 46, 30, 24, 0, 0, 7); c.fill(); c.restore(); c.lineWidth = 10; c.stroke(); break;
    case 19: c.beginPath(); c.moveTo(-26, 0); c.lineTo(26, 0); c.stroke(); break;
    case 20: c.beginPath(); c.moveTo(-32, 14); c.quadraticCurveTo(0, -20, 32, 14); c.stroke(); break;
    case 21: c.beginPath(); c.moveTo(-46, 4); c.bezierCurveTo(-32, -18, -18, 22, 0, 2); c.bezierCurveTo(16, -18, 30, 20, 46, 0); c.stroke(); break;
    case 22: c.fillStyle = inner; c.beginPath(); c.ellipse(0, 4, 17, 21, 0, 0, 7); c.fill(); c.lineWidth = 9; c.stroke(); break;
    case 23: c.fillStyle = inner; c.beginPath(); c.moveTo(-42, -12); c.quadraticCurveTo(-38, 14, -20, 12); c.quadraticCurveTo(-3, 10, 0, -12); c.quadraticCurveTo(3, 10, 20, 12); c.quadraticCurveTo(38, 14, 42, -12); c.stroke(); c.beginPath(); c.moveTo(-24, 13); c.quadraticCurveTo(0, 2, 24, 13); c.quadraticCurveTo(26, 58, 0, 60); c.quadraticCurveTo(-26, 58, -24, 13); c.fill(); c.save(); c.clip(); c.fillStyle = tongue; c.beginPath(); c.ellipse(0, 56, 20, 18, 0, 0, 7); c.fill(); c.restore(); c.lineWidth = 9; c.stroke(); break;
    case 24: c.beginPath(); c.moveTo(-10, -26); c.bezierCurveTo(26, -30, 24, 0, -4, 0); c.bezierCurveTo(26, 0, 26, 30, -10, 26); c.stroke(); break;
    case 25: c.fillStyle = tongue; c.beginPath(); c.moveTo(-15, 6); c.lineTo(17, 6); c.quadraticCurveTo(20, 46, 1, 46); c.quadraticCurveTo(-18, 46, -15, 6); c.fill(); c.lineWidth = 8; c.stroke(); c.lineWidth = 12; c.beginPath(); c.moveTo(-36, -8); c.quadraticCurveTo(0, 26, 36, -8); c.stroke(); break;
    case 26: c.fillStyle = 'rgba(160,215,255,.95)'; c.beginPath(); c.moveTo(20, 8); c.quadraticCurveTo(42, 44, 26, 54); c.quadraticCurveTo(8, 48, 20, 8); c.fill(); c.beginPath(); c.moveTo(-34, -6); c.quadraticCurveTo(0, 24, 34, -6); c.stroke(); break;
    case 27: c.beginPath(); c.moveTo(-26, 16); c.quadraticCurveTo(-6, 8, 0, -12); c.quadraticCurveTo(6, 8, 26, 16); c.stroke(); break;
    case 28: c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-44, -14); c.quadraticCurveTo(0, 2, 44, -14); c.quadraticCurveTo(38, 30, 0, 32); c.quadraticCurveTo(-38, 30, -44, -14); c.closePath(); c.fill(); c.lineWidth = 10; c.stroke(); break;
    case 29: c.beginPath(); c.moveTo(-26, 4); c.quadraticCurveTo(-12, -14, 0, 4); c.quadraticCurveTo(12, 20, 26, 4); c.stroke(); break;
    case 30: c.beginPath(); c.moveTo(-17, -4); c.quadraticCurveTo(0, 12, 17, -4); c.stroke(); break;
  }
}
let atlas = null;
export function faceAtlas() {
  if (atlas) return atlas;
  const cv = document.createElement('canvas'); cv.width = CELL * COLS; cv.height = CELL * ROWS;
  const c = cv.getContext('2d');
  for (let i = 0; i < 32; i++) {
    c.save(); c.translate((i % COLS + .5) * CELL, (Math.floor(i / COLS) + .5) * CELL); c.scale(CELL / 192, CELL / 192);
    if (i < 16) drawEye(c, i); else drawMouth(c, i);
    c.restore();
  }
  atlas = new THREE.CanvasTexture(cv);
  atlas.flipY = false; atlas.premultiplyAlpha = true;
  atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.magFilter = THREE.LinearFilter;
  atlas.anisotropy = 4;
  return atlas;
}

// ---------- 메시 굽기 ----------
const geoCache = new Map();
export function toGeometry(m) {
  const g = new THREE.BufferGeometry(), at = (n, k, norm) => g.setAttribute(n, new THREE.BufferAttribute(m[n], k, norm));
  at('position', 3); at('normal', 3); at('aCol', 3, true); at('aMat', 4, true); at('aB1', 4, true); at('aB2', 4, true);
  g.setIndex(new THREE.BufferAttribute(m.index, 1)); g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}
export const hasGeometry = (id, res) => geoCache.has(id + ':' + res);
export const putGeometry = (id, res, m) => { const k = id + ':' + res; if (!geoCache.has(k)) geoCache.set(k, toGeometry(m)); return geoCache.get(k); };
export function figureGeometry(def, res = 46) { return geoCache.get(def.id + ':' + res) || putGeometry(def.id, res, bake(def, res)); }

// ---------- 셰이더 ----------
const VERT = /* glsl */`
attribute vec3 aCol; attribute vec4 aMat; attribute vec4 aB1; attribute vec4 aB2;
uniform vec3 uEarP, uArmP, uTailP, uTopP;
uniform vec3 uEarR, uEarL, uArmR, uArmL, uTail, uTop;
uniform vec2 uSquash; uniform vec3 uLean; uniform float uH;
uniform vec4 uPoke; uniform vec3 uPull; uniform float uDent;
uniform float uBreath;
varying vec3 vObj, vN, vV, vCol, vW; varying vec4 vMat; varying vec2 vEx;
vec3 rotv(vec3 p, vec3 piv, vec3 r, float w){
  float a = length(r) * w; if (a < 1e-4) return p;
  vec3 k = normalize(r), q = p - piv; float c = cos(a), s = sin(a);
  return piv + q*c + cross(k,q)*s + k*dot(k,q)*(1.-c);
}
vec3 deform(vec3 p){
  p = rotv(p, uEarP, uEarR, aB1.x);
  p = rotv(p, vec3(-uEarP.x,uEarP.yz), uEarL, aB1.y);
  p = rotv(p, uArmP, uArmR, aB1.z);
  p = rotv(p, vec3(-uArmP.x,uArmP.yz), uArmL, aB1.w);
  p = rotv(p, uTailP, uTail, aB2.x);
  p = rotv(p, uTopP, uTop, aB2.y);
  // 잡아당기기 / 누르기
  vec3 d = p - uPoke.xyz; float q = dot(d,d) / (uPoke.w*uPoke.w);
  float f = exp(-q*.9);
  p += uPull * f;
  p += normalize(d + 1e-4) * uDent * q * exp(-q*.75) * .55;
  // 숨쉬기 + 눌림: 부피가 유지되는 것처럼 옆으로 퍼진다
  float y = clamp(p.y / uH, 0., 1.2);
  float belly = sin(3.14159 * clamp(y*.86+.06, 0., 1.));
  p.xz *= uSquash.x * (1. + (1.-uSquash.y)*.42*belly + uBreath*.022*belly);
  p.y *= uSquash.y * (1. + uBreath*.012);
  // 젤리처럼 기울고 비틀림
  float yy = y*y*.7 + y*.3;
  p.x += uLean.x * yy; p.z += uLean.y * yy;
  float a = uLean.z * y, c = cos(a), s = sin(a);
  p.xz = mat2(c,-s,s,c) * p.xz;
  return p;
}
void main(){
  vec3 p = position, n = normal;
  vec3 t = normalize(abs(n.y) < .9 ? cross(n, vec3(0.,1.,0.)) : cross(n, vec3(1.,0.,0.))), b = cross(n, t);
  float e = .006;
  vec3 P = deform(p), T = deform(p + t*e) - P, Bt = deform(p + b*e) - P;
  vec3 N = normalize(cross(T, Bt)); if (dot(N, n) < -.5) N = -N;
  vObj = p; vCol = aCol; vMat = aMat; vEx = aB2.zw;
  vec4 w = modelMatrix * vec4(P, 1.); vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * N); vV = cameraPosition - w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */`
precision highp float;
uniform vec3 uKey, uKeyCol, uShade, uSky, uGround, uRim, uAoTint; uniform float uTime;
uniform sampler2D uFace;
uniform vec4 uEyeR, uEyeL;      // xy 중심, zw 반크기
uniform vec2 uEyeId; uniform vec4 uMouth; uniform float uMouthId;
uniform vec4 uBlush; uniform vec3 uBlushC; uniform float uBlushA;
uniform float uSkin; uniform vec3 uSpeckC; uniform float uSpeckS; uniform vec3 uSss; uniform float uGlow, uFade; uniform vec3 uTint;
uniform float uFaceZ, uFaceX, uInv;
varying vec3 vObj, vN, vV, vCol, vW; varying vec4 vMat; varying vec2 vEx;
${NOISE}
vec4 cell(float id, vec2 uv){
  vec2 q = clamp(uv, .015, .985); float c = mod(id, 8.), r = floor(id/8.);
  vec4 t = texture2D(uFace, (vec2(c, r) + q) / vec2(8., 4.));
  vec2 m = step(vec2(0.), uv) * step(uv, vec2(1.)); return t * m.x * m.y;
}
void main(){
  vec3 N = normalize(vN), V = normalize(vV), L = normalize(uKey);
  vec3 base = vCol * uTint; float gloss = vMat.x, ao = vEx.x;
  float ndv = max(dot(N,V), 0.);

  // 콩가루, 흑임자, 딸기씨 같은 알갱이
  if (vMat.y > .01) {
    vec3 q = vObj * uSpeckS, c = floor(q); float s = 0.;
    vec3 h = hash33(c);
    float r = mix(.16,.42,h.x) * step(1.-vMat.y, h.y);
    s = 1. - smoothstep(r*.6, r, length(fract(q) - .3 - .4*h));
    base = mix(base, uSpeckC, s*.8);
  }
  if (uSkin > 1.5 && uSkin < 2.5) { float g = vnoise(vObj*90.)*.6 + vnoise(vObj*190.)*.4; N = normalize(N + (vec3(vnoise(vObj*150.), vnoise(vObj*150.+7.), vnoise(vObj*150.+19.))-.5)*.55); base *= .93 + g*.14; }

  // 얼굴
  float blush = 0.;
  if (vMat.z > .5 && vObj.z > uFaceZ) {
    vec2 e = abs(vec2(abs(vObj.x - uFaceX) - uBlush.x, vObj.y - uBlush.y)) / uBlush.zw;
    blush = (1. - smoothstep(.25, 1., length(e))) * uBlushA;
    base = mix(base, uBlushC, blush*.72);
  }

  float nl = dot(N, L);
  float w = smoothstep(-.5, .78, nl);
  vec3 sh = mix(uShade, mix(vec3(1.), uSss, .34), .46);                             // 그늘은 회색이 아니라 속살 색으로
  vec3 col = base * mix(sh, vec3(1.), w) * uKeyCol * .965;
  float white = smoothstep(.55, .95, dot(base, vec3(.33)));                          // 하얀 친구들은 빛을 아껴서 볼륨을 살린다
  col += base * uSss * exp(-pow((nl + .05) / .4, 2.)) * mix(.2, .05, white);
  col += base * (uSky * max(N.y, 0.) * mix(.11, .035, white) + uGround * max(-N.y, 0.) * .14);
  col *= mix(uAoTint, vec3(1.), smoothstep(-.05, .9, ao));

  vec3 H = normalize(L + V); float nh = max(dot(N,H), 0.);
  float fr = pow(1. - ndv, 3.);
  // 젤리 하이라이트: 창문이 비친 듯한 길쭉한 빛 하나와 작은 점 하나
  vec2 hv = N.xy - vec2(-.40, .56); hv = mat2(.78,-.62,.62,.78) * hv;
  float win = 1. - smoothstep(.62, 1., length(hv / vec2(.27, .125)));
  vec2 hd = N.xy - vec2(-.68, .2); float dotl = 1. - smoothstep(.6, 1., length(hd / vec2(.07, .075)));
  float hl = (win * .85 + dotl * .7) * smoothstep(.35, .9, ao) * smoothstep(.05, .3, N.z);

  if (uSkin < .5) {                                  // 0 비닐 토이
    col += uKeyCol * (pow(nh, mix(8., 30., gloss)) * mix(.03, .2, gloss) * mix(1., .55, white) + hl * smoothstep(.4, 1., gloss) * .5);
    col = mix(col, uRim, fr * mix(.34, .12, white) * (.5 + .5*w));
    col = mix(col, col * sh, fr * white * .55);      // 흰 몸은 가장자리를 살짝 눌러 윤곽을 잡는다
  } else if (uSkin < 1.5) {                          // 1 투명 젤리
    vec3 deep = pow(base, vec3(1.75)) * 1.03, light = mix(base, vec3(1.), .38);
    float core = smoothstep(.05, 1., ndv);
    vec3 j = mix(light, deep, core * .58);
    float back = max(dot(-normalize(vec3(L.xy, .2)), N), 0.);
    j += light * pow(back, 2.) * .42;                // 반대편으로 모이는 빛
    vec3 q = vObj*7. + V*.5; vec3 c = floor(q), h = hash33(c);
    float bub = smoothstep(.16, .1, abs(length(fract(q)-.35-.3*h) - .12*h.y)) * step(.74, h.z) * core;
    j += bub * .24;
    j = mix(j, vec3(1.), hl);
    col = mix(j, vec3(1.), fr * .42); col *= mix(vec3(1.), uAoTint, (1.-ao)*.4); col *= mix(vec3(1.), uKeyCol, .8);
  } else if (uSkin < 2.5) {                          // 2 보송 플로킹
    col = mix(col, mix(base, vec3(1.), .5), pow(1.-ndv, 1.7) * .7);
  } else {                                           // 3 오로라 펄
    float t = ndv*1.9 + vObj.y*.8 + N.x*.45 + uTime*.1;
    vec3 ir = .5 + .5*cos(6.2831*(t + vec3(0.,.33,.67)));
    col = mix(col, mix(vec3(1.), ir, .5), .26 + fr*.5);
    vec3 q = vObj*46.; vec3 c = floor(q), h = hash33(c);
    float gl = step(.9, h.x) * (1.-smoothstep(.12,.3,length(fract(q)-.5))) * pow(.5+.5*sin(uTime*3.+h.y*40.+dot(V,vec3(30.))), 6.);
    col += gl * 1.1 + hl * .75;
  }

  if (vMat.z > .5 && vObj.z > uFaceZ) {
    vec4 f = cell(uEyeId.x, vec2((vObj.x - uEyeR.x) / uEyeR.z, -(vObj.y - uEyeR.y) / uEyeR.w) * .5 + .5);
    f += cell(uEyeId.y, vec2(-(vObj.x - uEyeL.x) / uEyeL.z, -(vObj.y - uEyeL.y) / uEyeL.w) * .5 + .5);
    vec4 m = cell(uMouthId, vec2((vObj.x - uMouth.x) / uMouth.z, -(vObj.y - uMouth.y) / uMouth.w) * .5 + .5);
    f = f + m * (1. - f.a);
    if (uInv > .5) { float lum = dot(f.rgb, vec3(.33)) / max(f.a, .01); f.rgb = mix(vec3(1.,.93,.78) * f.a, f.rgb * vec3(.25,.16,.2), smoothstep(.45, .9, lum)); }
    col = col * (1. - f.a) + f.rgb * mix(uShade, vec3(1.), .75);
  }
  col += vCol * vEx.y * uGlow;
  gl_FragColor = vec4(col, uFade);
}`;

const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

export class Figure {
  constructor(def, { res = 46, skin = 0 } = {}) {
    this.def = def; this.id = def.id;
    const f = { y: .42, ex: .19, eh: .062, ew: .052, my: .345, ms: .062, bx: .3, by: .345, bw: .085, bh: .05, z: .05, ...def.face };
    this.f = f; this.H = def.h || .9;
    const pv = { ear: [.28, .72, 0], arm: [.36, .26, .3], tail: [0, .2, -.45], top: [0, .8, 0], ...def.piv };
    const c = rgb(def.parts[0].c || '#ffffff');
    this.u = {
      ...ENV.uniforms, uFace: { value: faceAtlas() },
      uEarP: { value: V3(pv.ear) }, uArmP: { value: V3(pv.arm) }, uTailP: { value: V3(pv.tail) }, uTopP: { value: V3(pv.top) },
      uEarR: { value: V3([0, 0, 0]) }, uEarL: { value: V3([0, 0, 0]) }, uArmR: { value: V3([0, 0, 0]) }, uArmL: { value: V3([0, 0, 0]) }, uTail: { value: V3([0, 0, 0]) }, uTop: { value: V3([0, 0, 0]) },
      uSquash: { value: new THREE.Vector2(1, 1) }, uLean: { value: V3([0, 0, 0]) }, uH: { value: this.H },
      uPoke: { value: new THREE.Vector4(0, 9, 0, .2) }, uPull: { value: V3([0, 0, 0]) }, uDent: { value: 0 }, uBreath: { value: 0 },
      uEyeR: { value: new THREE.Vector4() }, uEyeL: { value: new THREE.Vector4() }, uEyeId: { value: new THREE.Vector2(0, 0) },
      uMouth: { value: new THREE.Vector4() }, uMouthId: { value: 16 },
      uBlush: { value: new THREE.Vector4(f.bx, f.by, f.bw, f.bh) }, uBlushC: { value: V3(rgb(def.blush || '#FF9DB0')) }, uBlushA: { value: def.blushA ?? .85 },
      uSkin: { value: skin }, uSpeckC: { value: V3(rgb(def.speckC || '#ffffff')) }, uSpeckS: { value: def.speckS || 14 },
      uSss: { value: V3(rgb(def.sss || '#FFB8A0')) }, uGlow: { value: 0 }, uFade: { value: 1 }, uTint: { value: V3([1, 1, 1]) }, uFaceZ: { value: f.z }, uFaceX: { value: f.cx || 0 }, uInv: { value: def.inv || 0 },
    };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG });
    this.mesh = new THREE.Mesh(figureGeometry(def, res), this.mat);
    this.mesh.frustumCulled = false; this.mesh.userData.figure = this;
    this.root = new THREE.Group(); this.root.add(this.mesh);
    this.sq = new Spring(210, 9, 1); this.lx = new Spring(150, 8); this.lz = new Spring(150, 8); this.tw = new Spring(120, 9);
    this.px = new Spring(230, 9); this.py = new Spring(230, 9); this.pz = new Spring(230, 9); this.dent = new Spring(230, 10);
    this.earR = new Spring(140, 7); this.earL = new Spring(140, 7); this.armR = new Spring(120, 10); this.armL = new Spring(120, 10); this.tail = new Spring(70, 5); this.top = new Spring(130, 6);
    this.gx = new Spring(90, 16); this.gy = new Spring(90, 16);
    this.y = 0; this.vy = 0; this.t = Math.random() * 20; this.seed = Math.random();
    this.blinkAt = 1.5 + Math.random() * 3; this.blinkT = 0;
    this.mood = 'idle'; this.face = null; this.faceT = 0; this.grabbed = false; this.speed = 1;
    this.baseEye = def.eye ?? EYE.dot; this.baseMouth = def.mouth ?? MOUTH.cat; this.earRest = 0; this.armRest = 0;
    this.update(0);
  }
  set skin(v) { this.u.uSkin.value = v; }
  // 기분: 오래 유지되는 상태
  setMood(m) { this.mood = m; return this; }
  // 표정: 잠깐 지었다가 돌아오는 것
  express(eye, mouth, sec = 1.2) { this.face = { eye: EYE[eye] ?? null, mouth: MOUTH[mouth] ?? null, eye2: null }; this.faceT = sec; return this; }
  wink(sec = .7) { this.face = { eye: this.baseEye, eye2: EYE.happy, mouth: MOUTH.smile }; this.faceT = sec; return this; }
  hop(v = 2.6) { if (this.y <= .001) { this.vy = v; this.sq.x = Math.min(this.sq.x, .86); this.sq.kick(3.2); } return this; }
  squish(v = -3) { this.sq.kick(v); return this; }
  wiggle(v = 6) { this.lx.kick(v * (Math.random() < .5 ? 1 : -1)); this.tw.kick(v * .6); return this; }
  spin() { this.tw.kick(22); return this; }
  wave() { this.waveT = 1.1; return this; }
  cheer(sec = .9) { this.cheerT = sec; return this; }
  look(x, y) { this.gx.t = clamp(x, -1, 1); this.gy.t = clamp(y, -1, 1); return this; }
  // 만지기 (좌표는 피규어 로컬)
  grab(p, r = .2) { this.grabbed = true; this.u.uPoke.value.set(p.x, p.y, p.z, r); this.px.v = this.py.v = this.pz.v = 0; return this; }
  pull(x, y, z, dent = 0) { this.px.snap(x); this.py.snap(y); this.pz.snap(z); this.dent.snap(dent); }
  release() { if (!this.grabbed) return 0; this.grabbed = false; const m = Math.hypot(this.px.x, this.py.x, this.pz.x); this.px.t = this.py.t = this.pz.t = this.dent.t = 0; this.sq.kick(-m * 7); this.lx.kick(this.px.x * 9); return m; }

  update(dt) {
    dt = Math.min(dt, .05) * this.speed; this.t += dt;
    const { u, f } = this, t = this.t, m = this.mood;
    // 점프
    if (this.y > 0 || this.vy > 0) {
      this.vy -= 13 * dt; this.y += this.vy * dt;
      this.sq.t = 1 + clamp(this.vy * .035, -.06, .12);
      if (this.y <= 0) { this.y = 0; this.sq.t = 1; this.sq.kick(clamp(this.vy * 1.15, -7, 0)); this.earR.kick(-this.vy * 2.4); this.earL.kick(-this.vy * 2.4); this.top.kick(this.vy * 1.5); this.vy = 0; this.onLand && this.onLand(); }
    }
    // 살아있는 느낌
    const calm = m === 'sleep' ? .55 : 1;
    u.uBreath.value = Math.sin(t * 2.1 * calm + this.seed * 6) * (m === 'sleep' ? 1.9 : 1);
    if (m === 'happy' && this.y === 0 && !this.grabbed && Math.sin(t * 3.2 + this.seed * 9) > .985) this.hop(1.25);
    if (m === 'worry') this.lx.t = Math.sin(t * 17) * .012; else this.lx.t = Math.sin(t * .9 + this.seed * 7) * .014;
    this.earRest = m === 'sad' || m === 'worry' || m === 'sleep' ? .32 : 0;
    if (Math.random() < dt * .22) (Math.random() < .5 ? this.earR : this.earL).kick(3.5);
    this.earR.t = this.earL.t = this.earRest;
    this.tail.t = Math.sin(t * (m === 'happy' || m === 'love' ? 9 : 1.7)) * (m === 'happy' || m === 'love' ? .38 : .16);
    let arm = this.armRest;
    if (this.cheerT > 0) { this.cheerT -= dt; arm = 1.9 + Math.sin(t * 22) * .28; }
    this.armR.t = this.armL.t = arm;
    if (this.waveT > 0) { this.waveT -= dt; this.armR.t = 2.05 + Math.sin(t * 17) * .45; }

    const sq = this.sq.step(dt), sy = clamp(sq, .45, 1.6);
    u.uSquash.value.set(1 / Math.sqrt(sy), sy);
    u.uLean.value.set(clamp(this.lx.step(dt), -.6, .6), clamp(this.lz.step(dt), -.6, .6), clamp(this.tw.step(dt), -1.4, 1.4));
    u.uPull.value.set(this.px.step(dt), this.py.step(dt), this.pz.step(dt)); u.uDent.value = this.dent.step(dt);
    const er = this.earR.step(dt), el = this.earL.step(dt), jiggle = this.lx.x * .8;
    u.uEarR.value.set(0, 0, -er - jiggle); u.uEarL.value.set(0, 0, el - jiggle);
    const ar = this.armR.step(dt), al = this.armL.step(dt);
    u.uArmR.value.set(-ar * .35, 0, ar); u.uArmL.value.set(-al * .35, 0, -al);
    u.uTail.value.set(0, this.tail.step(dt), 0); this.top.t = 0; const tp = this.top.step(dt); u.uTop.value.set(tp * .1, 0, -this.lx.x * 1.2 + tp * .05);
    this.mesh.position.y = this.y;

    // 표정 결정
    if (this.faceT > 0) { this.faceT -= dt; if (this.faceT <= 0) this.face = null; }
    let eye = this.baseEye, mouth = this.baseMouth, eye2 = null, blink = true;
    if (m === 'happy') { eye = this.baseEye; mouth = MOUTH.open; }
    else if (m === 'love') { eye = EYE.happy; mouth = this.baseMouth === MOUTH.cat ? MOUTH.cat : MOUTH.smile; blink = false; }
    else if (m === 'sad') { eye = EYE.sad; mouth = MOUTH.sad; }
    else if (m === 'worry') { eye = EYE.sad; mouth = MOUTH.wave; }
    else if (m === 'sleep') { eye = EYE.sleep; mouth = MOUTH.small; blink = false; }
    else if (m === 'proud') { eye = EYE.happy; mouth = MOUTH.smile; blink = false; }
    else if (m === 'wow') { eye = EYE.sparkle; mouth = MOUTH.open; }
    else if (m === 'tired') { eye = EYE.tired; mouth = MOUTH.flat; }
    if (this.grabbed) { const s = Math.hypot(this.px.x, this.py.x, this.pz.x); if (s > .1) { eye = s > .26 ? EYE.squeeze : EYE.wide; mouth = s > .26 ? MOUTH.wave : MOUTH.o; blink = false; } }
    if (this.face) { if (this.face.eye != null) { eye = this.face.eye; blink = eye === EYE.dot; } if (this.face.mouth != null) mouth = this.face.mouth; eye2 = this.face.eye2; }
    // 깜빡임
    this.blinkAt -= dt; if (this.blinkAt < 0) { this.blinkT = .15; this.blinkAt = Math.random() < .18 ? .22 : 2 + Math.random() * 3.6; }
    let open = 1; if (this.blinkT > 0) { this.blinkT -= dt; if (blink) open = Math.max(.08, Math.abs(this.blinkT - .075) / .075); }
    const gx = this.gx.step(dt) * .034, gy = this.gy.step(dt) * .026;
    const k = eye === EYE.sparkle || eye === EYE.wide ? 1.12 : 1, S = 96 / 46;
    const cx = f.cx || 0;
    u.uEyeR.value.set(cx - f.ex + gx, f.y + gy, f.ew * S * k, f.eh * S * k * open);
    u.uEyeL.value.set(cx + f.ex + gx, f.y + gy, f.ew * S * k, f.eh * S * k * open);
    // R은 화면 왼쪽(캐릭터 오른쪽 눈). 표정은 좌우 대칭으로 그려진다
    u.uEyeId.value.set(eye, eye2 ?? eye);
    u.uMouth.value.set(cx + gx * .8, f.my + gy * .7, f.ms * 2, f.ms * 2); u.uMouthId.value = mouth;
  }
  dispose() { this.mat.dispose(); this.root.removeFromParent(); }
}
export { mixc };
