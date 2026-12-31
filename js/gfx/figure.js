// 말랑 피규어: 빚은 메시 + 유리구슬 눈 + 진짜로 말랑한 몸.
// 손가락이 닿으면 그 자리가 안으로 들어가고 옆이 부풀고, 당기면 늘어나며 목이 가늘어지고, 놓으면 재료에 맞는 속도로 돌아온다(feel.js)
import * as THREE from '../../vendor/three-slim.js';
import { rgb, mixc, clamp, sstep } from './sdf.js';
import { ENV, grain } from './env.js';
import { EYE, MOUTH } from './face.js';
import { FEEL } from './feel.js';
import { faceAtlas } from './faceart.js';
export { EYE, MOUTH, faceAtlas };

// ---------- 스프링 ----------
export class Spring {
  constructor(k = 180, c = 12, x = 0) { this.k = k; this.c = c; this.x = x; this.v = 0; this.t = x; }
  step(dt) { const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { this.v += (-this.k * (this.x - this.t) - this.c * this.v) * h; this.x += this.v * h; } return this.x; }
  kick(v) { this.v += v; }
  snap(x) { this.x = this.t = x; this.v = 0; }
}
const TAU = Math.PI * 2, hz = ([f, z], x = 0) => new Spring((TAU * f) ** 2, 2 * z * TAU * f, x);   // 초당 f번 출렁이는 스프링

// ---------- 메시 창고 ----------
const geos = new Map();
export function toGeometry(m) {
  const g = new THREE.BufferGeometry(), at = (n, src, k, norm) => g.setAttribute(n, new THREE.BufferAttribute(m[src], k, norm));
  at('position', 'position', 3); at('aN', 'normal', 4, true); at('aCol', 'aCol', 4, true); at('aMat', 'aMat', 4, true); at('aB1', 'aB1', 4, true); at('aB2', 'aB2', 4, true);
  g.setIndex(new THREE.BufferAttribute(m.index, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
export const hasGeometry = (k) => geos.has(k), getGeometry = (k) => geos.get(k), putGeometry = (k, m) => { if (!geos.has(k)) geos.set(k, toGeometry(m)); return geos.get(k); };

// ---------- 셰이더 ----------
const VERT = /* glsl */`
attribute vec4 aN, aCol, aMat, aB1, aB2;
uniform vec3 uEarP, uArmP, uTailP, uTopP, uEarR, uEarL, uArmR, uArmL, uTail, uTop, uMid;
uniform vec4 uC[3], uP[3], uG[3], uPr, uSq, uBend, uRip, uEyeC, uK; uniform float uH, uTwist, uFloor, uWave; uniform vec3 uKey; precision mediump sampler3D; uniform sampler3D uNz;
varying vec3 vObj, vN, vV; varying vec4 vCol, vMat, vX; varying vec2 vD;
void bone(inout vec3 p, inout vec3 n, vec3 piv, vec3 r, float w){
  if (w < .004) return; float a = length(r) * w; if (a < 1e-4) return;
  vec3 k = normalize(r); float c = cos(a), s = sin(a); p -= piv; p = p*c + cross(k,p)*s + k*dot(k,p)*(1.-c) + piv; n = n*c + cross(k,n)*s + k*dot(k,n)*(1.-c);
}
// 당기면 따라오고, 가운데는 가늘어진다
vec3 pull(vec3 d, vec4 G, float R){ float q = dot(d,d) / (R*R), g = inversesqrt(1. + q*.6); g = g*g*g; vec3 a = normalize(G.xyz); return G.xyz*g - (d - a*dot(d,a)) * G.w * 4.*g*(1.-g) * smoothstep(5., 1., sqrt(q)); }
vec3 soft(vec3 p, vec3 n){
  float side = p.x < uEyeC.x ? -1. : 1.; vec2 E = vec2(uEyeC.x + side*uEyeC.z, uEyeC.y); float eye = smoothstep(2.1, 1., distance(p.xy, E) / uEyeC.w);
  for (int i = 0; i < 3; i++) {
    float R = uC[i].w; if (R <= 0.) continue;
    vec3 d = p - uC[i].xyz; float q = dot(d,d) / (R*R), s = sqrt(q);
    float f = inversesqrt(1. + q); f = f*f*f;                                      // 손끝에서 깔때기처럼 넓게 꺼진다
    vec3 P = uP[i].xyz; float rim = exp(-(s-1.75)*(s-1.75)*2.4);
    vec3 e = d - P * (dot(d,P) / (dot(P,P) + 1e-6));                                // 누르는 방향에 수직인 쪽으로는 밀려난다
    p += P*f - P*rim*uP[i].w + e * length(P) * q * exp(-q*.8) * .9;
    if (dot(uG[i].xyz, uG[i].xyz) > 1e-6) {
      vec3 D = pull(d, uG[i], R); if (eye > 0.) D = mix(D, pull(vec3(E, p.z) - uC[i].xyz, uG[i], R), eye); p += D;   // 볼은 늘어나도 눈은 모양 그대로 따라간다
    }
  }
  if (uRip.w != 0.) { float r = distance(p, uRip.xyz); p += n * uRip.w * sin(r*17. - uWave) * exp(-r*2.2); }
  float y = p.y / uH, y1 = clamp(y, 0., 1.), foot = smoothstep(-.02, .3, y);
  vec3 m = p - uMid; float t = dot(m, uPr.xyz); p += (-uPr.xyz*t + (m - uPr.xyz*t)*.45) * uPr.w * foot;   // 꾹 누르면 옆으로 퍼진다
  float lam = uSq.x + uSq.y * cos(3.14159*y1), belly = sin(3.14159 * clamp(y1*.88 + .07, 0., 1.));
  float rad = inversesqrt(clamp(lam, .35, 2.6)); p.xz *= 1. + (rad - 1.) * (.5 + .8*belly) + (uSq.z + uSq.w*.02) * belly;
  p.y = uH * (uSq.x*y + uSq.y*(sin(3.14159*y1)*.3183 - max(y-1., 0.))) * (1. + uSq.w*.01);
  float h = min(y, 1.35), b1 = h*(.3 + .7*h), b2 = sin(min(h, 1.2)*4.) * .5;
  p.xz += uBend.xy*b1 + uBend.zw*b2; p.y -= dot(uBend.xy, uBend.xy) * h * .3;
  float a = uTwist * h, c = cos(a), s2 = sin(a); p.xz = mat2(c,-s2,s2,c) * p.xz;
  if (p.y < uFloor) p.y = uFloor + (p.y - uFloor)*.12;
  return p;
}
void main(){
  vec3 p = position, n = aN.xyz;
  if (aB1.x + aB1.y > .004) { bone(p, n, uEarP, uEarR, aB1.x); bone(p, n, vec3(-uEarP.x, uEarP.yz), uEarL, aB1.y); }
  if (aB1.z + aB1.w > .004) { bone(p, n, uArmP, uArmR, aB1.z); bone(p, n, vec3(-uArmP.x, uArmP.yz), uArmL, aB1.w); }
  if (aB2.x + aB2.y > .004) { bone(p, n, uTailP, uTail, aB2.x); bone(p, n, uTopP, uTop, aB2.y); }
  n = normalize(n); vec3 t = normalize(abs(n.y) < .9 ? cross(n, vec3(0.,1.,0.)) : cross(n, vec3(1.,0.,0.))), b = cross(n, t);
  vec3 P = soft(p, n), N = cross(soft(p + t*.008, n) - P, soft(p + b*.008, n) - P); if (dot(N, n) < 0.) N = -N;
  vD = vec2(0.); for (int i = 0; i < 3; i++) if (uC[i].w > 0.) { vec3 d = p - uC[i].xyz; float R = uC[i].w, q = dot(d,d) / (R*R); vD.x += length(uP[i].xyz) * exp(-q*1.1); }
  vec4 w = modelMatrix * vec4(P, 1.); vObj = position; vCol = aCol; vMat = aMat; vX = vec4(max(aN.w, 0.), aB2.z, aB2.w, uK.x > .01 ? uK.x * .13 * smoothstep(.42, .72, textureLod(uNz, position * 1.7, 0.).r) : 0.);
  vN = normalize(mat3(modelMatrix) * N); vD.y = dot(vN - normalize(mat3(modelMatrix) * n), uKey); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
}`;

const HEAD = /* glsl */`
precision highp float; precision mediump sampler3D;
uniform vec3 uKey, uKeyCol, uShade, uSky, uGround, uRim, uAoTint, uSss, uTint, uSpeckC, uIris, uInk, uBlushC; uniform float uTime, uSkin, uSpeckS, uGlow, uFaceZ, uFaceX, uMouthId; uniform sampler2D uFace; uniform sampler3D uNz;
uniform vec4 uEyeR, uEyeL, uLidR, uLidL, uEyeX, uMouth, uBlush, uK; uniform vec3 uFc; uniform vec2 uBlushA;
varying vec3 vObj, vN, vV; varying vec4 vCol, vMat, vX; varying vec2 vD;   // vX: 얇기, 스스로 빛나는 정도, 불투명한 장식, 쌀가루
// 창가에서 들어온 빛이 표면에 맺힌 모양. 진짜 반사 방향으로 계산하니 출렁이면 빛도 미끄러진다
const vec3 WD = vec3(-.46, .86, .22), WX = vec3(.431, 0., .902), WY = vec3(.776, .51, -.371);
float pane(vec3 R, float g){ float z = dot(R, WD); if (z < .05) return 0.; vec2 q = vec2(dot(R, WX), dot(R, WY)) / z, b = abs(q) - vec2(.25,.36); float d = length(max(b, 0.)) + min(max(b.x, b.y), 0.) - .1, w = mix(.95, .045, g); return 1. - smoothstep(-w*.55, w, d); }
vec4 cell(float id, vec2 uv){ vec2 q = clamp(uv, .015, .985); vec4 t = texture2D(uFace, (vec2(mod(id, 8.), floor(id/8.)) + q) / vec2(8., 4.)); vec2 m = step(vec2(0.), uv) * step(uv, vec2(1.)); return t * m.x * m.y; }
// 유리구슬 눈. p: 눈 반지름이 1인 좌표(바깥쪽이 +x), h: 빛이 맺히는 자리, px: 화면 한 점의 크기
vec4 bead(vec2 p, vec4 L, vec2 h, float px){
  float x = clamp(p.x, -1., 1.), x2 = x*x, e = sqrt(max(0., 1.-x2)), th = .2 * sqrt(max(0., 1.-x2*x2*x2)), yc = mix(-.34 + .5*x2, .36 - .78*x2, L.y);
  float top = mix(yc + th, e, L.x), bot = mix(yc - th, -e, L.x), cut = 1.08 - L.z*1.5 - L.w*x*.55 - x2*L.z*.55, op = smoothstep(.3, .75, L.x);
  bot = max(bot, mix(-1.3, -.34 - .22*x2, L.y*L.x)); top = min(top, cut);
  float m = clamp((top - p.y)/px + .5, 0., 1.) * clamp((p.y - bot)/px + .5, 0., 1.) * clamp((1.02 - abs(p.x))/px + .5, 0., 1.);
  float r = length(p), low = smoothstep(.35, -1., p.y) * (1. - .4*x2); vec3 c = mix(uInk*.62, uIris, low*.8); c = mix(c, uIris*1.12, smoothstep(uEyeX.w, uEyeX.w + .09, r)); c = mix(c, uInk*.5, smoothstep(.86, 1., r)*.6);
  c = mix(c, mix(uIris, vec3(1.,.74,.83), .75), uEyeX.z * smoothstep(-.05, -.75, p.y) * smoothstep(1., .55, r));
  float k = 1. - smoothstep(.7, 1., length((p - h) / vec2(.345, .37))), k2 = 1. - smoothstep(.62, 1., length((p - vec2(-h.x*1.15, -h.y*.92)) / vec2(.15, .16))), k3 = uEyeX.z * (1. - smoothstep(.6, 1., length((p - vec2(h.x*1.1, -h.y*1.05)) / .12)));
  c = mix(c, vec3(1.), max(k, max(k2*.85, k3)) * op); c = mix(uFc, c, op);
  float ln = smoothstep(.12, .3, L.z) * clamp((.105*sqrt(max(0., 1.-p.x*p.x*.72)) - abs(p.y - cut + .03 + max(abs(p.x)-1., 0.)*.5))/px + .5, 0., 1.) * clamp((1.16 - abs(p.x))/px + .5, 0., 1.); c = mix(c, uFc, ln); m = max(m, ln);
  return vec4(c*m, m);
}
// 손자국의 그늘과 결: 쉴 때보다 빛을 등지면 어둡게, 마주 보면 밝게. 하얀 몸도 파인 자리가 보인다
vec3 dent(vec3 c){ vec3 k = mix(uSss*uSss, uShade, .35); k /= max(k.r, .01); return c * mix(vec3(1.), k*.96, clamp(vD.x*2.6 + max(-vD.y, 0.)*.8, 0., .62)) * (1. + clamp(vD.y, 0., .3)*.25); }
// 얼굴 전체를 살갗 위에 얹는다. 눈과 입이 없는 자리는 아무 계산도 하지 않는다
vec3 face(vec3 col, vec3 N, vec3 V, vec3 L, vec3 lit){
  float px = fwidth(vObj.y) * 1.2; if (vMat.z < .5 || vObj.z < uFaceZ) return col;
  vec2 a = (vObj.xy - uEyeR.xy) / uEyeR.zw, b = (vObj.xy - uEyeL.xy) / uEyeL.zw, u = vec2(vObj.x - uMouth.x, uMouth.y - vObj.y) / uMouth.zw;
  bool A = abs(a.x) < 1.6 && abs(a.y) < 1.9, B = abs(b.x) < 1.6 && abs(b.y) < 1.9; if (!A && !B && max(abs(u.x), abs(u.y)) > 1.25) return col;
  vec4 f = vec4(0.); if (A || B) {
    vec3 H = normalize(L + V), T = normalize(vec3(N.z, 0., -N.x)); vec2 h = vec2(dot(H, T), dot(H, cross(N, T))) * vec2(1.2, 1.1);
    vec2 hal = smoothstep(vec2(1.5), vec2(.95), vec2(length(a), length(b))) * vec2(uLidR.x, uLidL.x); col *= 1. - .1 * max(hal.x, hal.y) * step(uEyeX.x, -.5);
    if (A) f = uEyeX.x < -.5 ? bead(vec2(-a.x, a.y), uLidR, vec2(-h.x, h.y), px / uEyeR.w) : cell(uEyeX.x, vec2(a.x, -a.y) * .31 + .5);
    if (B) f += uEyeX.y < -.5 ? bead(b, uLidL, h, px / uEyeL.w) : cell(uEyeX.y, vec2(-b.x, -b.y) * .31 + .5);
  }
  vec4 m = cell(uMouthId, u * .5 + .5); if (uFc.r > .5) { float lum = dot(m.rgb, vec3(.33)) / max(m.a, .01); m.rgb = mix(uFc * m.a, m.rgb, smoothstep(.2, .3, lum)); }
  f = f + m * (1. - f.a); return col * (1. - f.a) + f.rgb * lit;
}
float cheek(){ if (vMat.z < .5 || vObj.z < uFaceZ) return 0.; vec2 e = vec2(abs(vObj.x - uFaceX) - uBlush.x, vObj.y - uBlush.y) / uBlush.zw; return exp(-dot(e, e) * 1.9) * uBlushA.x; }
`;
const FRAG = HEAD + /* glsl */`
void main(){
  vec3 N = normalize(vN), V = normalize(vV), L = normalize(uKey), b = vCol.rgb * uTint; float g = vMat.x, ao = vCol.a, thin = vX.x, fz = vMat.w;
  if (uSkin > 1.5 && uSkin < 2.5) { fz = 1.; g = 0.; }
  // 콩가루, 흑임자, 딸기씨 같은 알갱이
  if (vMat.y > .01) { vec4 s = texture(uNz, vObj * uSpeckS * .25); b = mix(b, uSpeckC, (1. - smoothstep(.12 + .2*s.a, .2 + .26*s.a, s.b)) * step(1. - vMat.y, fract(s.a * 3.7)) * .85); }
  if (fz > .02) { vec4 f = texture(uNz, vObj * 9.); N = normalize(N + (vec3(f.g, f.r, 1. - f.g) - .5) * fz * .42); b *= 1. - fz*.09 + f.g*fz*.18; }
  b = mix(b, vec3(1.), vX.w);                                                                            // 살짝 묻은 쌀가루
  float ch = cheek(); b = mix(b, uBlushC, ch * uBlushA.y);

  float nl = dot(N, L), ndv = max(dot(N, V), 0.), w = smoothstep(-.6, .82, nl), white = smoothstep(.62, .95, dot(b, vec3(.33))), fr = 1. - ndv;
  vec3 sh = mix(uShade, mix(vec3(1.), uSss, .42), .5), c = b * mix(sh, vec3(1.), w) * uKeyCol * .975;   // 그늘은 회색이 아니라 속살 색으로
  c += b * uSss * exp(-pow((nl + .02) / .42, 2.)) * mix(.17, .05, white) * uK.z;                          // 빛과 그늘이 만나는 자리로 번지는 속살
  c = mix(c, (b*.45 + .55) * uSss * uKeyCol, thin * .42 * uK.z * (1. - .55*w));                           // 얇은 귀 끝, 발끝은 빛이 비친다
  c += b * (uSky * max(N.y, 0.) * mix(.11, .03, white) + uGround * max(-N.y, 0.) * .16);
  c *= mix(mix(uAoTint, uSss * .92, .35), vec3(1.), smoothstep(-.05, .92, ao));
  float back = pow(fr, 2.4) * smoothstep(-.4, .7, dot(N, vec3(.66, .22, -.72))); c += mix(uRim, uSss, .4) * back * (.2 + .5*thin) * mix(1., .45, white);   // 뒤에서 넘어오는 빛
  c = mix(c, mix(b, vec3(1.), .55), pow(fr, 1.7) * (uK.x*.34 + fz*.5) * (.45 + .55*w));                  // 가루와 보풀은 가장자리가 뽀얗다
  if (uSkin > 2.5) {                                                                                    // 오로라 펄
    float t = ndv*1.9 + vObj.y*.8 + N.x*.45 + uTime*.1; vec3 ir = .5 + .5*cos(6.2831*(t + vec3(0.,.33,.67))); c = mix(c, mix(vec3(1.), ir, .5), .26 + pow(fr, 3.)*.5); vec4 s = texture(uNz, vObj*9.); c += (1. - smoothstep(.1, .28, s.b)) * step(.62, s.a) * pow(.5 + .5*sin(uTime*3. + s.a*90. + dot(V, vec3(30.))), 6.) * .9; g = max(g, .7);
  }
  vec3 R = reflect(-V, N); float gl = max(g, uK.y);
  c += uKeyCol * pane(R, gl) * mix(.05, .6, gl*gl) * smoothstep(.25, .85, ao) * (1. - fz);
  c = mix(c, uRim, pow(fr, 4.) * mix(.05, .42, gl) * (.4 + .6*w) * (1. - fz));
  c = face(dent(c), normalize(vN), V, L, mix(uShade, vec3(1.), .8) * uKeyCol); c += vCol.rgb * vX.y * uGlow; gl_FragColor = vec4(c, 1.);
}`;
// 투명 젤리: 빛이 얼마나 두꺼운 데를 지나왔는지로 색이 정해진다. 가장자리는 옅고 가운데는 진하다
const CLEAR = HEAD + /* glsl */`
uniform float uH; const vec4 BUB[4] = vec4[4](vec4(.2,.8,.0,.036), vec4(-.38,.25,-.1,.042), vec4(.36,.18,-.06,.03), vec4(-.13,.86,-.04,.024));
void main(){
  vec3 N = normalize(vN), V = normalize(vV), L = normalize(uKey), b = vCol.rgb * uTint; float ao = vCol.a, thin = vX.x, ch = cheek(); b = mix(b, uBlushC, ch * uBlushA.y * .8);
  float ndv = max(dot(N, V), 0.), nl = dot(N, L), fr = 1. - ndv, deep = mix(.38, 1.62, (1. - thin*.75) * smoothstep(0., .92, ndv)); vec3 I = refract(-V, N, .74);
  vec3 bg = mix(mix(uGround, vec3(1.), .55), mix(uSky, vec3(1.), .6), smoothstep(-.6, .6, I.y)) * 1.06, c = pow(max(b, .02), vec3(deep)) * bg;
  c = mix(c, b * mix(mix(uShade, vec3(1.), .4), vec3(1.), smoothstep(-.5, .8, nl)), .3);
  float ca = pow(max(dot(I, normalize(vec3(.42,-.62,-.66))), 0.), 5.); c += mix(b, vec3(1.), .45) * ca * .5 * smoothstep(1., .35, vObj.y / .9);   // 반대편 아래로 모이는 빛
  for (int i = 0; i < 4; i++) { vec4 q = BUB[i]; vec3 d = q.xyz*vec3(1., uH, 1.) - vObj; float t = dot(d, I), r = length(d - I*t) / q.w; if (t > 0. && r < 1.) c += (smoothstep(.45, .95, r) * smoothstep(1., .9, r) * .26 + smoothstep(.34, .2, length((d - I*t) / q.w - vec3(.35,-.4,0.)*1.)) * .5) * smoothstep(.1, .6, ndv); }   // 속에 갇힌 공기 방울. 돌려 보면 안쪽에서 따로 움직인다
  c *= mix(mix(uAoTint, b, .6), vec3(1.), smoothstep(-.2, .8, ao)); c += b * uSss * thin * .18; c *= mix(vec3(1.), uKeyCol, .85);
  if (vX.z > .01) c = mix(c, vCol.rgb * mix(mix(uShade, vec3(1.), .35), vec3(1.), smoothstep(-.5, .7, nl)) * mix(uAoTint, vec3(1.), smoothstep(-.1, .8, ao)) * uKeyCol, vX.z);
  c = mix(c, vec3(1.), pow(fr, 3.2) * .5 * (1. - vX.z*.7)); vec3 R = reflect(-V, N); c = mix(c, vec3(1.), pane(R, .93) * .86 * smoothstep(.45, .85, ao) * (1. - vX.z*.8)); c += pane(reflect(-V, normalize(vec3(-N.x, -N.y, N.z*1.1))), .8) * .16;
  c = face(dent(c), N, V, L, mix(uShade, vec3(1.), .85) * uKeyCol); c += vCol.rgb * vX.y * uGlow; gl_FragColor = vec4(c, 1.);
}`;

const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]), V4 = (a = 0, b = 0, c = 0, d = 0) => new THREE.Vector4(a, b, c, d);
// 눈 모양표: o 뜬 정도, s 웃음(아래 눈꺼풀), z 졸림, w 기울기(+ 처짐), k 크기, sp 반짝임. cell이 있으면 손그림 눈
const LOOK = { 1: { o: 0 }, 2: { o: 0, s: 1 }, 3: { o: 0 }, 4: { w: .5, z: .13, k: 1.03, sp: .25 }, 5: { k: 1.16, sp: 1 }, 6: { cell: 6 }, 7: { cell: 7 }, 8: { cell: 8 }, 9: { z: .36, w: .3 }, 10: { cell: 10 }, 11: { z: .3, w: -.6 }, 12: { k: 1.17 }, 13: { cell: 13 }, 14: { o: 0, s: .44 } };
// 셰이더를 미리 만들어 두려고 재질만 꺼낸다
export const skins = () => [FRAG, CLEAR].map(f => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: f }));
export class Figure {
  constructor(def, geo, { skin = 0 } = {}) {
    this.def = def; this.id = def.id; this.H = def.h || .9; this.feel = FEEL[def.feel] || FEEL.chap;
    const f = this.f = { y: .4, ex: .2, eh: .068, ew: .058, my: .335, ms: .058, bx: .315, by: .33, bw: .075, bh: .045, z: .05, cx: 0, ...def.face }, pv = { ear: [.28, .72, 0], arm: [.36, .26, .3], tail: [0, .2, -.45], top: [0, .8, 0], ...def.piv }, z3 = () => ({ value: V3([0, 0, 0]) }), a4 = () => ({ value: [V4(), V4(), V4()] });
    const dark = !!def.inv; this.u = {
      ...ENV.uniforms, ...ENV.skin, uFace: { value: faceAtlas() }, uNz: { value: grain() }, uEarP: { value: V3(pv.ear) }, uArmP: { value: V3(pv.arm) }, uTailP: { value: V3(pv.tail) }, uTopP: { value: V3(pv.top) }, uMid: { value: V3([0, this.H * .4, 0]) },
      uEarR: z3(), uEarL: z3(), uArmR: z3(), uArmL: z3(), uTail: z3(), uTop: z3(), uC: a4(), uP: a4(), uG: a4(), uPr: { value: V4(0, 0, 1, 0) }, uSq: { value: V4(1) }, uBend: { value: V4() }, uRip: { value: V4() }, uWave: { value: 0 }, uH: { value: this.H }, uTwist: { value: 0 }, uFloor: { value: 0 },
      uEyeC: { value: V4(f.cx, f.y, f.ex, Math.min(Math.max(f.ew, f.eh) * 1.2, f.ex / 2.1)) }, uEyeR: { value: V4() }, uEyeL: { value: V4() }, uLidR: { value: V4(1) }, uLidL: { value: V4(1) }, uEyeX: { value: V4(-1, -1, 0, def.pupil ?? 1.2) }, uIris: { value: V3(rgb(def.iris || '#7D4A3E')) }, uInk: { value: V3(rgb('#3A2029')) }, uFc: { value: V3(rgb(dark ? '#FFF0DA' : def.line || '#3A2029')) },
      uMouth: { value: V4() }, uMouthId: { value: 16 }, uBlush: { value: V4(f.bx, f.by, f.bw, f.bh) }, uBlushC: { value: V3(rgb(def.blush || '#FF9DB0')) }, uBlushA: { value: new THREE.Vector2(1, def.blushA ?? .72) },
      uSkin: { value: 0 }, uSpeckC: { value: V3(rgb(def.speckC || '#ffffff')) }, uSpeckS: { value: def.speckS || 14 }, uSss: { value: V3(rgb(def.sss || '#FFB8A0')) }, uGlow: { value: 0 }, uFaceZ: { value: f.z }, uFaceX: { value: f.cx }, uTint: { value: V3([1, 1, 1]) }, uK: { value: V4(def.powder || 0, def.shine || 0, def.lucent ?? 1, 0) },
    };
    if (!geo.userData.tall) { const P = geo.getAttribute('position'); let y = 0; for (let i = 0; i < P.count; i++) if (P.getX(i) > -.12) y = Math.max(y, P.getY(i)); geo.userData.tall = y; }
    this.tall = geo.userData.tall; this.mesh = new THREE.Mesh(geo, null); this.skin = skin; this.mesh.frustumCulled = false; this.mesh.userData.figure = this; this.root = new THREE.Group(); this.root.add(this.mesh);
    const F = this.feel; this.sq = hz(F.s, 1); this.s2 = hz([F.s[0] * 1.55, F.s[1] * 1.15]); this.lx = hz(F.b); this.lz = hz(F.b); this.l2x = hz([F.b[0] * 2.05, F.b[1] * 1.1]); this.l2z = hz([F.b[0] * 2.05, F.b[1] * 1.1]); this.tw = hz([F.b[0] * .95, F.b[1] * 1.5]); this.pr = hz([F.s[0], F.s[1] * 1.3]);
    this.earR = new Spring(150, 7); this.earL = new Spring(135, 6.6); this.armR = new Spring(130, 10); this.armL = new Spring(130, 10); this.tail = new Spring(70, 5); this.top = hz([3.2, .1]); this.topz = hz([3.2, .1]); this.gx = new Spring(120, 19); this.gy = new Spring(120, 19);
    this.con = [0, 1, 2].map(() => ({ on: false, age: 9, hold: 0, p: V3([0, 0, 0]), n: V3([0, 0, 1]), a: 0, va: 0, pl: 0, want: 0, u: [0, 0, 0], v: [0, 0, 0], q: [0, 0, 0], w: [0, 0, 0] }));
    this.y = 0; this.vy = 0; this.lift = 0; this.hung = 0; this.hk = 0; this.sh = 0; this.sv = 0; this.dx = 0; this.t = Math.random() * 20; this.seed = Math.random(); this.speed = 1; this.rip = 0; this.wv = 0; this.bl = 1; this.shy = 0;
    this.blinkAt = 1 + Math.random() * 3; this.blinkT = 9; this.burst = 0; this.mood = 'idle'; this.face = null; this.faceT = 0; this.baseEye = def.eye ?? EYE.dot; this.baseMouth = def.mouth ?? MOUTH.cat; this.armRest = 0; this.reach = def.reach ?? 1;
    this.e = [{ o: 1, s: 0, z: 0, w: 0, k: 1, cell: -1, id: -1, sw: 0 }, { o: 1, s: 0, z: 0, w: 0, k: 1, cell: -1, id: -1, sw: 0 }]; this.sp = 0; this.mId = this.baseMouth; this.mSw = 0; this.update(0);
  }
  set skin(v) { const k = v === 1 ? 'clear' : 'soft'; this.u.uSkin.value = v; if (this.kind === k) return; this.kind = k; this.mat?.dispose(); this.mat = this.mesh.material = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: v === 1 ? CLEAR : FRAG }); }
  get grabbed() { return this.con.some(c => c.on); }
  // 기분: 오래 유지되는 상태 / 표정: 잠깐 지었다가 돌아오는 것
  setMood(m) { this.mood = m; return this; }
  express(eye, mouth, sec = 1.2) { this.face = { eye: EYE[eye] ?? null, mouth: MOUTH[mouth] ?? null, eye2: null }; this.faceT = sec; return this; }
  wink(sec = .7) { this.face = { eye: this.baseEye, eye2: EYE.happy, mouth: MOUTH.smile }; this.faceT = sec; return this; }
  // 연달아 세 번 깜빡: 좋아한다는 신호
  flutter() { this.burst = 2; this.blinkT = 0; return this; }
  hop(v = 2.6) { if (this.y <= .001 && !this.hung) { this.vy = v; this.sq.x = Math.min(this.sq.x, .86); this.sq.kick(3); this.s2.kick(-v * .5); } return this; }
  squish(v = -3) { this.sq.kick(v); this.s2.kick(v * .55); return this; }
  wiggle(v = 6) { const s = Math.random() < .5 ? 1 : -1; this.lx.kick(v * s); this.l2x.kick(-v * s * .7); this.tw.kick(v * .5); return this; }
  spin() { this.tw.kick(20); return this; }
  wave() { this.waveT = 1.1; return this; }
  cheer(sec = .9) { this.cheerT = sec; return this; }
  look(x, y) { this.gx.t = clamp(x, -1, 1); this.gy.t = clamp(y, -1, 1); return this; }
  ripple(p, a = 1) { this.rip = Math.max(this.rip, a * this.feel.rip * .03); this.wv = 0; this.u.uRip.value.set(p.x, p.y, p.z, 0); return this; }

  // ---------- 손끝 ----------
  // 세상의 직선(o에서 d 방향)이 몸 어디에 닿는지. 돌려주는 건 몸 좌표의 점과 바깥 방향
  pick(o, d) {
    const m = this.mesh; m.updateWorldMatrix(true, false); const inv = this._i || (this._i = new THREE.Matrix4()); inv.copy(m.matrixWorld).invert(); const a = this._a = (this._a || V3([0, 0, 0])).copy(o).applyMatrix4(inv), b = this._b = (this._b || V3([0, 0, 0])).copy(o).add(d).applyMatrix4(inv).sub(a), s = m.geometry.boundingSphere, L = b.length(); b.multiplyScalar(1 / L);
    const cx = s.center.x - a.x, cy = s.center.y - a.y, cz = s.center.z - a.z, tc = cx * b.x + cy * b.y + cz * b.z; if (cx * cx + cy * cy + cz * cz - tc * tc > (s.radius * 1.04) ** 2) return null;
    const P = m.geometry.attributes.position.array, I = m.geometry.index.array; let bt = 1e9, bi = -1;
    for (let i = 0; i < I.length; i += 3) { const A = I[i] * 3, B = I[i + 1] * 3, C = I[i + 2] * 3, x = P[A], y = P[A + 1], z = P[A + 2], e1x = P[B] - x, e1y = P[B + 1] - y, e1z = P[B + 2] - z, e2x = P[C] - x, e2y = P[C + 1] - y, e2z = P[C + 2] - z, px = b.y * e2z - b.z * e2y, py = b.z * e2x - b.x * e2z, pz = b.x * e2y - b.y * e2x, D = e1x * px + e1y * py + e1z * pz; if (D < 1e-9) continue; const tx = a.x - x, ty = a.y - y, tz = a.z - z, u = tx * px + ty * py + tz * pz; if (u < 0 || u > D) continue; const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = b.x * qx + b.y * qy + b.z * qz; if (v < 0 || u + v > D) continue; const t = (e2x * qx + e2y * qy + e2z * qz) / D; if (t > 0 && t < bt) { bt = t; bi = i; } }
    if (bi < 0) return null; const N = m.geometry.attributes.aN.array, k = I[bi] * 4, k1 = I[bi + 1] * 4, k2 = I[bi + 2] * 4; return { p: V3([a.x + b.x * bt, a.y + b.y * bt, a.z + b.z * bt]), n: V3([N[k] + N[k1] + N[k2], N[k + 1] + N[k1 + 1] + N[k2 + 1], N[k + 2] + N[k1 + 2] + N[k2 + 2]]).normalize(), t: bt / L };
  }
  // 손가락 하나가 닿음 → 자국 번호. depth는 누르는 깊이(1이면 보통)
  press(p, n, depth = 1) { let k = -1, old = -1; this.con.forEach((c, i) => { if (!c.on && c.age > old) { old = c.age; k = i; } }); if (k < 0) return -1; const c = this.con[k]; Object.assign(c, { on: true, age: 0, hold: 0, a: 0, va: 0, pl: 0, want: depth }); c.p.copy(p); c.n.copy(n); c.u.fill(0); c.v.fill(0); c.q.fill(0); c.w.fill(0); this.last = c; return k; }
  slide(k, p, n) { const c = this.con[k]; if (!c) return; c.p.copy(p); c.n.lerp(n, .35).normalize(); }
  // 꼬집어 당기는 동안에는 누르지 않는다. 누르는 힘이 남으면 몸이 옆으로 찌그러져 볼이 안 늘어난다
  pinch(k, on) { const c = this.con[k]; if (c) c.want = on ? 0 : 1; }
  tug(k, x, y, z) { const c = this.con[k]; if (c) { c.w[0] = x; c.w[1] = y; c.w[2] = z; } }
  // 몸이 늘고 눌린 지금, 원래 높이 y였던 점이 어디 있는지
  at(y) { const k = y / this.H, c = clamp(k, 0, 1); return this.H * (this.sq.x * k + this.s2.x * (Math.sin(Math.PI * c) * .3183 - Math.max(k - 1, 0))); }
  // 들려 있는 동안 손끝이 옆으로 움직인 속도. 잡은 자리(높이 y)는 그대로 있고 아래쪽이 한 박자 늦게 따라 흔들린다
  swing(y, v) { const h = clamp(y / this.H, .3, 1.2); this.sh = h * (.3 + .7 * h); this.sv = v; }
  // 손을 뗀다. 얼마나 당겨져 있었는지 돌려준다
  free(k) { const c = this.con[k]; if (!c || !c.on) return 0; c.on = false; c.age = 0; const m = Math.hypot(...c.u); c.a -= c.pl; for (let i = 0; i < 3; i++) c.u[i] -= c.q[i]; if (this.feel.rip) this.ripple(c.p, .5 + m * 2 + c.a * 6); if (this.hung && !this.con.some(o => o.on)) { this.y = this.lift; this.vy = 0; this.hung = 0; this.lift = 0; this.sv = 0; } return m; }

  update(dt) {
    dt = Math.min(dt, .05) * this.speed; this.t += dt; const { u, f, feel: F } = this, t = this.t, m = this.mood, warm = m === 'happy' || m === 'love';
    if (!this.hung && (this.y > 0 || this.vy > 0)) {
      this.vy -= 13 * dt; this.y += this.vy * dt; this.sq.t = 1 + clamp(this.vy * .03, -.05, .1);
      if (this.y <= 0) { const v = -this.vy; this.y = 0; this.vy = 0; this.sq.t = 1; this.sq.kick(-Math.min(6.5, v * 1.1)); this.s2.kick(-Math.min(6, v * 1.25)); this.lx.kick((Math.random() - .5) * v * .25); this.earR.kick(v * 2.3); this.earL.kick(v * 2.1); this.top.kick(-v * 1.2); if (F.rip) this.ripple(V3([0, .1, .2]), v * .5); this.onLand && this.onLand(v); }
    } else this.sq.t = 1;
    // 손가락 자국과 당김. 자국은 '바로 튕기는 몫'과 '천천히 차오르는 몫'으로 나뉜다
    let bx = 0, bz = 0, sy = 0, pw = 0, pnx = 0, pny = 0, pnz = 0, far = 0; const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n, kc = (TAU * F.c[0]) ** 2, cc = 2 * F.c[1] * TAU * F.c[0], shut = [0, 0];
    this.con.forEach((c, i) => {
      c.age += dt; const C = u.uC.value[i]; if (c.on) {
        c.hold += dt; const lim = .115 * F.soft * c.want * (1 + .55 * (1 - Math.exp(-c.hold / .55))), e = 1 - Math.exp(-dt * 24); c.a += (lim - c.a) * e; c.pl += (c.a * F.set - c.pl) * (1 - Math.exp(-dt * 2.6)); for (let k = 0; k < 3; k++) { c.v[k] = (c.w[k] - c.u[k]) * 20; c.u[k] += (c.w[k] - c.u[k]) * e; c.q[k] += (c.u[k] * F.set * .3 - c.q[k]) * (1 - Math.exp(-dt * 2)); } c.va = 0;
      } else if (C.w > 0) { for (let j = 0; j < n; j++) { c.va += (-kc * c.a - cc * c.va) * h; c.a += c.va * h; for (let k = 0; k < 3; k++) { c.v[k] += (-kc * c.u[k] - cc * c.v[k]) * h; c.u[k] += c.v[k] * h; } } const e = Math.exp(-dt / F.tau); c.pl *= e; for (let k = 0; k < 3; k++) c.q[k] *= e; }
      const add = c.on ? 0 : 1, a = c.a + c.pl * add, x = c.u[0] + c.q[0] * add, y = c.u[1] + c.q[1] * add, z = c.u[2] + c.q[2] * add, l = Math.hypot(x, y, z); if (!c.on && (Math.abs(a) < 6e-4 && l < .002 && Math.abs(c.va) < .02 || c.age > 9)) { C.w = 0; return; }
      if (!c.on && C.w === 0) return; far = Math.max(far, c.on ? l : 0); C.set(c.p.x, c.p.y, c.p.z, .15 + Math.min(.05, Math.abs(a) * .3) + Math.min(.12, l * .16)); const inw = this.hung ? 0 : a * (1 - clamp(l * 2.2, 0, .85)); u.uP.value[i].set(-c.n.x * inw, -c.n.y * inw, -c.n.z * inw, .3); u.uG.value[i].set(x, y, z, clamp(l * .62, 0, .5));
      const hy = clamp(c.p.y / this.H, .15, 1); bx += -c.n.x * inw * .9 * hy + x * .3; bz += -c.n.z * inw * .5 * hy + z * .3; sy += -Math.max(0, c.n.y) * inw * 1.5 - inw * .25 + (y > 0 ? y * .24 : y * .2); if (c.on) { pw += inw; pnx += c.n.x * inw; pny += c.n.y * inw; pnz += c.n.z * inw; const near = (s) => sstep(.235, .11, Math.hypot(c.p.x - f.cx - s * f.ex, (c.p.y - f.y) * 1.1)) * clamp(inw * 14); shut[0] = Math.max(shut[0], near(-1)); shut[1] = Math.max(shut[1], near(1)); }
    });
    this.pr.t = Math.min(.42, pw * 2.1); if (pw > .004) { const l = Math.hypot(pnx, pny, pnz) || 1, v = u.uPr.value, e = 1 - Math.exp(-dt * 14); v.x += (pnx / l - v.x) * e; v.y += (pny / l - v.y) * e; v.z += (pnz / l - v.z) * e; const q = Math.hypot(v.x, v.y, v.z) || 1; v.x /= q; v.y /= q; v.z /= q; } u.uPr.value.w = clamp(this.pr.step(dt), -.3, .5);
    // 살아 있는 느낌: 숨, 흔들림, 귀 쫑긋
    const calm = m === 'sleep' ? .5 : 1, br = Math.sin(t * 2.1 * calm + this.seed * 6) * (m === 'sleep' ? 2 : 1); if (m === 'happy' && this.y === 0 && !this.grabbed && Math.sin(t * 3.2 + this.seed * 9) > .985) this.hop(1.25);
    this.lx.t = (m === 'worry' ? Math.sin(t * 17) * .012 : Math.sin(t * .9 + this.seed * 7) * .014) + (this.hung ? clamp(this.sv * .085, -.42, .42) + Math.sin(t * 6.6) * .03 : clamp(bx, -.5, .5)); this.lz.t = clamp(bz, -.4, .4); this.sq.t += this.hung ? .2 : clamp(sy, -.38, .3); this.s2.t = this.hung ? -.17 : clamp(sy * .35, -.1, .06); this.tw.t = this.hung ? Math.sin(t * 5.2) * .16 : 0;
    const s = clamp(this.sq.step(dt), .42, 1.7), s2 = clamp(this.s2.step(dt), -.32, .32), ox = this.lx.v, lx = clamp(this.lx.step(dt), -.7, .7), lz = clamp(this.lz.step(dt), -.6, .6); this.l2x.kick(-(this.lx.v - ox) * .42); this.l2z.kick(-lz * .02); u.uSq.value.set(s, s2, clamp((1 - s) * .16, -.05, .12), br); u.uBend.value.set(lx, lz, clamp(this.l2x.step(dt), -.3, .3), clamp(this.l2z.step(dt), -.3, .3)); u.uTwist.value = clamp(this.tw.step(dt), -1.4, 1.4);
    if (this.rip > .0004) { this.rip *= Math.exp(-dt * 3.4); this.wv += dt * 34; u.uRip.value.w = Math.min(.03, this.rip); u.uWave.value = this.wv; } else u.uRip.value.w = 0;
    // 귀, 팔, 꼬리, 머리 위 장식은 몸보다 한 박자 늦게 따라온다
    const droop = m === 'sad' || m === 'worry' || m === 'sleep' ? .32 : 0; if (Math.random() < dt * .22) (Math.random() < .5 ? this.earR : this.earL).kick(3.5); this.earR.t = droop - clamp(this.vy * .05, -.25, .25) + (this.hung ? .25 : 0); this.earL.t = this.earR.t; this.earR.kick(this.lx.v * dt * 26); this.earL.kick(-this.lx.v * dt * 26);
    this.tail.t = Math.sin(t * (warm ? 9 : 1.7)) * (warm ? .38 : .16); let arm = this.armRest, wag = 0; if (this.cheerT > 0) { this.cheerT -= dt; arm = 1.9 + Math.sin(t * 22) * .28; } else if (this.hung) { arm = 1.15; wag = Math.sin(t * 15) * .5; } this.armR.t = (arm + wag) * this.reach; this.armL.t = (arm - wag) * this.reach; if (this.waveT > 0) { this.waveT -= dt; this.armR.t = (2.05 + Math.sin(t * 17) * .45) * this.reach; }
    u.uEarR.value.set(0, 0, -this.earR.step(dt)); u.uEarL.value.set(0, 0, this.earL.step(dt)); const ar = this.armR.step(dt), al = this.armL.step(dt); u.uArmR.value.set(-ar * .35, 0, ar); u.uArmL.value.set(-al * .35, 0, -al); u.uTail.value.set(0, this.tail.step(dt), 0); this.topz.kick(-this.lx.v * dt * 30); this.top.kick(this.sq.v * dt * 9); u.uTop.value.set(clamp(this.top.step(dt), -.35, .35) * .4, 0, clamp(this.topz.step(dt), -.45, .45));
    this.hk += ((this.hung ? 1 : 0) - this.hk) * (1 - Math.exp(-dt * 12)); if (!this.hung) this.dx *= Math.exp(-dt * 7); this.mesh.position.set(this.dx - lx * this.sh * this.hk, this.hung ? this.lift : this.y, 0); u.uFloor.value = -this.mesh.position.y;

    // ---------- 표정 ----------
    if (this.faceT > 0) { this.faceT -= dt; if (this.faceT <= 0) this.face = null; }
    let eye = this.baseEye, mouth = this.baseMouth, eye2 = null;
    if (m === 'happy') mouth = MOUTH.open; else if (m === 'love') { eye = EYE.happy; mouth = this.baseMouth === MOUTH.cat ? MOUTH.cat : MOUTH.smile; } else if (m === 'sad') { eye = EYE.sad; mouth = MOUTH.sad; } else if (m === 'worry') { eye = EYE.sad; mouth = MOUTH.wave; } else if (m === 'sleep') { eye = EYE.sleep; mouth = MOUTH.small; } else if (m === 'proud') { eye = EYE.happy; mouth = MOUTH.smile; } else if (m === 'wow') { eye = EYE.sparkle; mouth = MOUTH.open; } else if (m === 'tired') { eye = EYE.tired; mouth = MOUTH.flat; }
    if (far > .1) { eye = far > .5 ? EYE.squeeze : EYE.wide; mouth = far > .5 ? MOUTH.wave : MOUTH.o; } if (this.hung) { eye = EYE.wide; mouth = MOUTH.o; }
    if (this.face) { if (this.face.eye != null) eye = this.face.eye; if (this.face.mouth != null) mouth = this.face.mouth; eye2 = this.face.eye2; }
    if (this.baseMouth === MOUTH.none && !this.def.beak) mouth = MOUTH.none;
    // 깜빡임. 가끔은 연달아
    this.blinkAt -= dt; if (this.blinkAt < 0) { this.blinkT = 0; if (!this.burst) this.burst = Math.random() < .2 ? 1 + (Math.random() * 2 | 0) : 0; this.blinkAt = 2 + Math.random() * 3.4; } this.blinkT += dt; const bt = this.blinkT, lid = bt < .06 ? 1 - bt / .06 : bt < .085 ? 0 : bt < .18 ? (bt - .085) / .095 : 1; if (bt > .22 && this.burst > 0) { this.burst--; this.blinkT = 0; }
    const ez = 1 - Math.exp(-dt * 21), tgt = [eye, eye2 ?? eye]; let spk = 0; this.e.forEach((e, i) => {
      const L = LOOK[tgt[i]] || {}, cell = L.cell ?? -1; if (cell !== e.cell && e.sw <= 0) e.sw = .11; if (e.sw > 0) { e.sw -= dt; if (e.sw < .055) e.cell = cell; }
      e.o += ((L.o ?? 1) - e.o) * ez; e.s += ((L.s ?? 0) - e.s) * ez; e.z += ((L.z ?? 0) - e.z) * ez; e.w += ((L.w ?? 0) - e.w) * ez; e.k += ((L.k ?? 1) - e.k) * ez; spk = Math.max(spk, L.sp || 0); e.fold = e.sw > 0 ? Math.max(.08, Math.abs(e.sw - .055) / .055) : 1;
      const open = e.o * lid * (1 - shut[i] * .96); (i ? u.uLidL : u.uLidR).value.set(open, Math.max(e.s, shut[i] * .75), e.z, e.w);
    }); this.sp += (spk - this.sp) * ez;
    const gx = this.gx.step(dt) * .03, gy = this.gy.step(dt) * .022, [R, L] = this.e, cx = f.cx, X = u.uEyeX.value; u.uEyeR.value.set(cx - f.ex + gx, f.y + gy, f.ew * R.k, f.eh * R.k * R.fold); u.uEyeL.value.set(cx + f.ex + gx, f.y + gy, f.ew * L.k, f.eh * L.k * L.fold); X.x = R.cell; X.y = L.cell; X.z = this.sp;
    if (mouth !== this.mId && this.mSw <= 0) this.mSw = .1; let my = 1; if (this.mSw > 0) { this.mSw -= dt; if (this.mSw < .05) this.mId = mouth; my = Math.max(.25, Math.abs(this.mSw - .05) / .05); } u.uMouth.value.set(cx + gx * .8, f.my + gy * .7, f.ms * 2, f.ms * 2 * my); u.uMouthId.value = this.mId;
    this.shy += ((warm || pw > .02 ? 1 : 0) - this.shy) * (1 - Math.exp(-dt * 3)); u.uBlushA.value.x = 1 + this.shy * .35;
  }
  dispose() { this.mat.dispose(); this.root.removeFromParent(); }
}
export { mixc };
