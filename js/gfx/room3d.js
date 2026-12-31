// 몽글 하우스: 케이크 한 조각 위에 지은 방. 창밖은 진짜 시간과 계절을 따라간다.
import * as THREE from '../../vendor/three-slim.js';
import { ENV, NOISE, TIMES, grain } from './env.js';
import { rgb } from './sdf.js';
import { Spring, skins } from './figure.js';
import { forge, friend } from './forge.js';
import { PROPS, SLOTS, WALLS, FLOORS, defaults } from './props.js';
import { Backdrop, Sprites, Bits, SPR } from './fx.js';
import { Still, LIVE, STILL, FLAT } from './still.js';
import { clamp, lerp, easeBack } from '../core/util.js';

const RW = 3.35, RD = 3.1, WH = 4.95, FS = 1.34;            // 방 반너비, 반깊이, 벽 높이, 친구 크기
const lamp = { uLamp: { value: new THREE.Vector4(1.42, .9, -2.3, 0) }, uLampC: { value: new THREE.Vector3(1, .78, .5) }, uNight: { value: 0 } };
const LAMP = /* glsl */`uniform vec4 uLamp; uniform vec3 uLampC; uniform float uNight;
vec3 lampLight(vec3 w, vec3 n){ vec3 d = uLamp.xyz - w; float r = length(d); return uLampC * uLamp.w * (max(dot(n, d/r), 0.)*.75 + .25) / (1. + r*r*.42); }`;

const PROP_V = /* glsl */`
  attribute vec4 aN, aCol, aMat, aB2; varying vec3 vN, vV, vW, vO; varying vec4 vC, vM; varying float vE; uniform float uGrow;
  void main(){ vC = aCol; vM = aMat; vE = aB2.z; vO = position; vec3 p = position; p.xz *= mix(.6, 1., uGrow) * (2. - uGrow); p.y *= uGrow; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * aN.xyz); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const PROP_F = /* glsl */`
  precision highp float; precision mediump sampler3D; uniform vec3 uKey, uKeyCol, uShade, uSky, uGround, uRim, uAoTint; uniform float uHi, uTime; uniform sampler3D uNz; varying vec3 vN, vV, vW, vO; varying vec4 vC, vM; varying float vE; ${LAMP}
  void main(){ vec3 N = normalize(vN), V = normalize(vV), L = normalize(uKey), b = vC.rgb; float g = vM.x, w = smoothstep(-.5, .8, dot(N, L)), ndv = max(dot(N, V), 0.), white = smoothstep(.6, .95, dot(b, vec3(.33))), fz = smoothstep(.5, .9, vM.w);
    if (fz > .01) { float f = texture(uNz, vO*5.).g; b *= 1. + (f*.17 - .085)*fz; }                // 천과 털은 결이 보인다
    vec3 sh = mix(uShade, mix(vec3(1.), b, .4), .4), c = b * mix(sh, vec3(1.), w) * uKeyCol; c += b * uSky * max(N.y, 0.) * mix(.1, .03, white) + b * uGround * max(-N.y, 0.) * .12; c *= mix(uAoTint, vec3(1.), smoothstep(-.05, .9, vC.a)); c += b * lampLight(vW, N) * .9;
    float nh = max(dot(N, normalize(L+V)), 0.); c += uKeyCol * pow(nh, mix(10., 60., g)) * mix(.02, .34, g) * (1. - uNight*.4) * (1. - fz); vec2 hv = N.xy - vec2(-.4,.56); hv = mat2(.78,-.62,.62,.78)*hv; c = mix(c, vec3(1.), (1. - smoothstep(.55, 1., length(hv/vec2(.24,.11)))) * smoothstep(.55, 1., g) * .6);
    c = mix(c, uRim * mix(b, vec3(1.), .5), pow(1.-ndv, 3.) * (.3 + fz*.2)); c = mix(c, min(vec3(1.), b * 1.12 + .1), vE * (.12 + uNight * .8)); c = mix(c, vec3(1.), uHi * (.25 + .12*sin(uTime*6.)));
    gl_FragColor = vec4(c, 1.); }`;
export function propMaterial(extra = {}) { return new THREE.ShaderMaterial({ uniforms: { ...ENV.uniforms, ...lamp, uNz: { value: grain() }, uGrow: { value: 1 }, uHi: { value: 0 }, ...extra }, vertexShader: PROP_V, fragmentShader: PROP_F }); }

const SHELL_V = 'varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }';
const WALL_F = /* glsl */`precision highp float; varying vec3 vW, vN; uniform vec3 uA, uB, uKey, uKeyCol, uShade, uAoTint; uniform float uPat, uTime; ${LAMP}
  float hrt(vec2 p){ p.x = abs(p.x); p.y += .25; if (p.x + p.y > 1.) return length(p - vec2(.25,.75)) - .3535; return sqrt(min(dot(p-vec2(0.,1.),p-vec2(0.,1.)), dot(p-.5*max(p.x+p.y,0.),p-.5*max(p.x+p.y,0.)))) * sign(p.x-p.y); }
  void main(){ vec3 N = normalize(vN); vec2 u = abs(N.z) > .5 ? vW.xy : vW.zy; vec3 c = uA; float inside = step(.3, abs(N.z)*step(0., N.z) + abs(N.x)*step(vW.y, ${(WH - .02).toFixed(2)}));
    if (uPat < 1.5) c = mix(uA, uB, smoothstep(.47,.5,abs(fract(u.x*1.7)-.5)*2.));
    else if (uPat < 2.5) { vec2 g = u*2.; g.x += mod(floor(g.y),2.)*.5; vec2 f = fract(g)-.5; c = mix(uA, uB, smoothstep(.03,-.03,hrt(f*4.4+vec2(0.,-.02)))*.8); }
    else if (uPat < 3.5) { vec2 f = step(.5, fract(u*1.6)); c = mix(uA, uB, (f.x+f.y)*.42); }
    else if (uPat < 4.5) { vec2 g = u*2.4; g.x += mod(floor(g.y),2.)*.5; c = mix(uA, uB, smoothstep(.15,.12,length(fract(g)-.5))); }
    else { vec2 g = u*1.7, i = floor(g), f = fract(g)-.5; float h = fract(sin(dot(i,vec2(12.98,78.23)))*43758.5); float a = atan(f.y,f.x), r = length(f)*(1.-.3*cos(a*5.+h*6.)); c = mix(uA, uB, step(.45,h)*smoothstep(.13,.1,r)*.62); }
    if (u.y < .62) { c = mix(vec3(1.,.985,.965), uA, .12); c *= 1. - .07*smoothstep(.03,.0,abs(u.y-.5)) - .05*smoothstep(.02,.0,abs(fract(u.x*1.05)-.5)*.95)*step(u.y,.5); } c = mix(c, vec3(1.,.985,.965), smoothstep(.03,.0,abs(u.y-.64)-.05));
    if (N.y > .5 || (N.z > .5 && abs(vW.x) > ${(RW - .01).toFixed(2)})) c = mix(vec3(1.,.985,.96), uA, .18);
    float ao = mix(.76,1.,smoothstep(0.,.75,vW.y)) * mix(.84,1.,smoothstep(0.,.8,${RW.toFixed(2)}-abs(vW.x))); if (abs(N.x) > .5) ao = mix(.76,1.,smoothstep(0.,.75,vW.y)) * mix(.84,1.,smoothstep(0.,.8,vW.z+${RD.toFixed(2)}));
    float w = abs(N.x) > .5 ? .72 : .97; c *= mix(uShade, vec3(1.), w) * uKeyCol * mix(uAoTint, vec3(1.), ao); c += uA * lampLight(vW, N) * .85; gl_FragColor = vec4(c, 1.); }`;
const FLOOR_F = /* glsl */`precision highp float; varying vec3 vW, vN; uniform vec3 uA, uB, uKeyCol, uShade, uAoTint, uSun; uniform float uPat, uTime, uSunK, uSlide; uniform sampler2D uSh; ${LAMP}${NOISE}
  float rr(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
  void main(){ vec2 u = vW.xz; vec3 c = uA; 
    if (uPat < 1.5) { float row = floor(u.y*1.55); vec2 g = vec2(u.x*.52 + mod(row,2.)*.5 + row*.13, u.y*1.55); vec2 f = fract(g); float h = fract(sin(dot(floor(g),vec2(12.98,78.23)))*43758.5); c = mix(uA, uB, h*.42 + vnoise(vec3(u.x*2.,u.y*16.,h*9.))*.22); float e = min(min(f.x,1.-f.x)*1.9, min(f.y,1.-f.y)*.64); c = mix(uB*.86, c, smoothstep(.0,.028,e)); }
    else if (uPat < 2.5) { vec2 g = u*1.35, f = fract(g)-.5; float k = mod(floor(g.x)+floor(g.y),2.); c = mix(uA,uB,k); c = mix(vec3(1.,.985,.97), c, smoothstep(.49,.465,max(abs(f.x),abs(f.y)))); }
    else if (uPat < 3.5) { vec2 g = mat2(.707,-.707,.707,.707)*u*1.7, f = fract(g)-.5; float d = max(abs(f.x),abs(f.y)); c = mix(uB, uA, smoothstep(.32,.45,d)); c = mix(c, uA*1.12, smoothstep(.46,.5,d)*.6); }
    else { float n = vnoise(vec3(u*1.1,1.))*.6 + vnoise(vec3(u*28.,3.))*.4; c = mix(uB,uA,n); }
    float sh = texture2D(uSh, vec2(u.x/9.6+.5, .5-u.y/9.6)).r; c *= mix(vec3(1.), uAoTint*1.05, sh*.62);
    float ao = smoothstep(0.,1.15,u.y+${RD.toFixed(2)}) * smoothstep(0.,.8,${RW.toFixed(2)}-abs(u.x)); c *= mix(mix(uAoTint,vec3(1.),.35), vec3(1.), ao);
    c *= mix(uShade,vec3(1.),.94)*uKeyCol; vec2 p = u - vec2(.95+uSlide,.35); p.x -= (p.y)*(.42+uSlide*.4); float win = smoothstep(.09,-.05,rr(p,vec2(.72,1.05),.5)); win *= 1. - smoothstep(.05,.02,abs(p.x))*.75; win *= 1.-smoothstep(.06,.025,abs(p.y))*.75; c += uSun*win*uSunK*(1.-sh*.7)*mix(vec3(1.),uA,.5);
    c += uA*lampLight(vW+vec3(0.,.02,0.), vec3(0.,1.,0.)); gl_FragColor = vec4(c,1.); }`;
const CAKE_F = /* glsl */`precision highp float; varying vec3 vW, vN; uniform vec3 uKeyCol, uShade; ${NOISE}
  void main(){ vec3 N = normalize(vN); float y = -vW.y, a = abs(N.x) > abs(N.z) ? vW.z : vW.x; vec3 sp = mix(vec3(.98,.86,.64), vec3(.93,.75,.5), vnoise(vec3(vW*9.))*.8); float por = smoothstep(.72,.85,vnoise(vW*vec3(16.,20.,16.))); sp *= 1. - por*.13; vec3 cr = vec3(1.,.985,.965);
    float w = sin(a*3.)*.012; vec3 c = sp; float m = smoothstep(.02,.0,abs(y-.52+w)-.15); vec3 mid = cr; float s = fract(a*1.05+.2)-.5, r = length(vec2(s*1.0, (y-.52)*2.6)); vec3 be = mix(vec3(1.,.93,.92), vec3(.98,.36,.45), smoothstep(.12,.33,r)); mid = mix(mid, be, smoothstep(.385,.37,r)); c = mix(c, mid, m); c = mix(c, cr, smoothstep(.0,.05,y-1.02)); 
    c *= mix(uShade, vec3(1.), abs(N.z) > .5 ? .95 : .68) * uKeyCol * mix(1., .9, smoothstep(.3,1.2,y)); gl_FragColor = vec4(c,1.); }`;
const GLASS_F = /* glsl */`precision highp float; varying vec2 vU; uniform vec3 uA, uB, uC; uniform float uNight, uTime, uSeason, uRound, uOn; uniform highp sampler2D uD; ${NOISE}
  float bl(vec2 p, vec2 c, float r){ return smoothstep(r, r*.8, length(p-c)); }
  void main(){ vec2 p = vU*2.-1.; if (uRound > .5 && length(p) > 1.) discard; vec3 c = mix(uC, uB, smoothstep(0.,.5,vU.y)); c = mix(c, uA, smoothstep(.4,1.,vU.y));
    if (uNight > .5) { vec2 g = vU*9., i = floor(g); vec3 h = hash33(vec3(i,3.)); float s = smoothstep(.1,.0,length(fract(g)-.2-.6*h.xy))*step(.6,h.z)*(.5+.5*sin(uTime*2.+h.x*30.)); c += s; float m = bl(p,vec2(.42,.45),.26)*(1.-bl(p,vec2(.52,.53),.22)); c = mix(c, vec3(1.,.95,.75), m); }
    else { float x = p.x + uTime*.02; for (int k=0;k<3;k++){ float f = float(k); vec2 q = vec2(mod(x*(1.+f*.2)+f*1.1+1.6,3.2)-1.6, p.y-.15-f*.27); float d = max(bl(q,vec2(0.),.2), max(bl(q,vec2(.2,-.04),.15), bl(q,vec2(-.2,-.05),.14))); c = mix(c, vec3(1.), d*.8); } }
    float hill = -.62 + sin(p.x*2.2+1.)*.09; vec3 hc = uSeason > 3.5 ? vec3(.95,.97,1.) : uSeason > 2.5 ? vec3(.95,.72,.5) : vec3(.62,.83,.62); hc = mix(hc, vec3(.35,.32,.55), uNight*.7); c = mix(c, hc, smoothstep(.02,-.02,p.y-hill));
    if (uSeason > .5) { for (int k=0;k<3;k++){ float f = float(k)+1.; vec2 g = vec2(p.x*(3.+f), p.y*(3.+f) + uTime*(.35+f*.12)); g.x += sin(g.y*1.3+f*2.)*.35; vec2 i = floor(g); vec3 h = hash33(vec3(i,f*7.)); float s = smoothstep(.13,.07,length((fract(g)-.25-.5*h.xy)*(uSeason>3.5?vec2(1.):vec2(1.,1.8))))*step(.42,h.z); vec3 pc = uSeason > 3.5 ? vec3(1.) : uSeason > 2.5 ? vec3(.93,.52,.3) : vec3(1.,.77,.84); c = mix(c, pc, s*.9); } }
    c = mix(c, vec3(1.), smoothstep(.12,.0,abs(p.x+p.y*.6+.5)-.05)*.16); float a = 1.; if (uOn > .5) { ivec2 q = ivec2(gl_FragCoord.xy); float z = gl_FragCoord.z; a = (step(z, texelFetch(uD, q+ivec2(1,0), 0).r) + step(z, texelFetch(uD, q-ivec2(1,0), 0).r) + step(z, texelFetch(uD, q+ivec2(0,1), 0).r) + step(z, texelFetch(uD, q-ivec2(0,1), 0).r)) * .25; } gl_FragColor = vec4(c, a); }`;

export const season = (d = new Date()) => { const m = d.getMonth() + 1; return m === 12 || m <= 2 ? 4 : m <= 5 ? 1 : m <= 8 ? 0 : 3; };
const near = (x, t, e, eps) => { x += (t - x) * e; return Math.abs(t - x) < eps ? t : x; };   // 부드럽게 다가가다 거의 닿으면 딱 붙는다
const V = (h) => { const c = rgb(h); return new THREE.Vector3(c[0], c[1], c[2]); };

// 시곗바늘과 사진처럼 빛을 받지 않는 것
export const plain = (c, map = null) => new THREE.ShaderMaterial({ uniforms: { uC: { value: V(c) }, uT: { value: map }, uM: { value: map ? 1 : 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'precision mediump float; varying vec2 vU; uniform vec3 uC; uniform sampler2D uT; uniform float uM; void main(){ gl_FragColor = vec4(uC * mix(vec3(1.), texture2D(uT, vU).rgb, uM), 1.); }' });
// 친구 발밑 그림자
const disc = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC: ENV.uniforms.uAoTint, uK: { value: 1 } }, vertexShader: 'varying vec2 vU; void main(){ vU = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'precision mediump float; varying vec2 vU; uniform vec3 uC; uniform float uK; void main(){ float a = smoothstep(1.,.15,length(vU)); gl_FragColor = vec4(uC*.7, a*.5*uK); }' });
class Pal {                                                  // 방에 사는 친구 하나
  constructor(fig, x, z, w) { fig.onLand = (v) => w.land(this, v); this.f = fig; this.id = fig.id; this.x = x; this.z = z; this.y = 0; this.yaw = 0; this.ty = 0; this.wait = 1 + Math.random() * 3; this.path = null; this.seat = null; this.s = 0; this.born = 0; this.busy = 0; }
}

export class RoomWorld {
  constructor() {
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(22, .5, 1, 200); this.back = new Backdrop(); this.back.mesh.layers.set(FLAT); this.scene.add(this.back.mesh); this.t = 0; this.still = new Still(this.scene); this.rev = 0;
    this.air = new Sprites(26); this.air.mesh.renderOrder = -8; this.air.mesh.material.depthTest = true; this.scene.add(this.air.mesh); this.room = new THREE.Group(); this.scene.add(this.room);
    this.spr = new Sprites(90); this.scene.add(this.spr.mesh); this.bits = new Bits(120); this.scene.add(this.bits.mesh); this.blob = new Sprites(12); this.blob.mesh.material.depthTest = true; this.blob.mesh.renderOrder = 1; this.blobs = [];
    const E = ENV.uniforms, su = { uKey: E.uKey, uKeyCol: E.uKeyCol, uShade: E.uShade, uAoTint: E.uAoTint, uTime: E.uTime, ...lamp };
    this.wu = { ...su, uA: { value: V('#FFE3DA') }, uB: { value: V('#FFF1EA') }, uPat: { value: 1 } }; this.fu = { ...su, uA: { value: V('#F4D9B8') }, uB: { value: V('#E6C096') }, uPat: { value: 1 }, uSh: { value: null }, uSun: { value: V('#FFF3C9') }, uSunK: { value: .2 }, uSlide: { value: 0 } };
    const mat = (f, u) => new THREE.ShaderMaterial({ vertexShader: SHELL_V, fragmentShader: f, uniforms: u });
    const rrs = (w, h, r) => { const s = new THREE.Shape(); s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.absarc(w - r, -h + r, r, -Math.PI / 2, 0); s.lineTo(w, h - r); s.absarc(w - r, h - r, r, 0, Math.PI / 2); s.lineTo(-w + r, h); s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); s.lineTo(-w, -h + r); s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5); return s; };
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(RW * 2, RD * 2 + .3), mat(FLOOR_F, this.fu)); floor.rotation.x = -Math.PI / 2; floor.position.set(0, .001, .15); floor.layers.set(STILL); this.room.add(floor);
    const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(rrs(RW + .2, RD + .32, .45), { depth: 1.12, bevelEnabled: false, curveSegments: 8 }), mat(CAKE_F, su)); slab.rotation.x = Math.PI / 2; slab.position.set(0, -.004, .12); slab.layers.set(STILL); this.room.add(slab);
    const wm = mat(WALL_F, this.wu), bw = new THREE.Mesh(new THREE.BoxGeometry(RW * 2 + .4, WH, .24), wm); bw.position.set(0, WH / 2, -RD - .12); bw.layers.set(STILL); this.room.add(bw);
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(2.7, 0); sh.quadraticCurveTo(2.75, 1.3, 1.9, 2.2); sh.quadraticCurveTo(1.0, 3.1, .95, WH - .5); sh.quadraticCurveTo(.93, WH, .5, WH); sh.lineTo(0, WH); const sg = new THREE.ExtrudeGeometry(sh, { depth: .2, bevelEnabled: false, curveSegments: 12 });
    for (const s of [-1, 1]) { const m = new THREE.Mesh(sg, wm); m.rotation.y = -Math.PI / 2; m.position.set(s > 0 ? RW + .2 : -RW, 0, -RD - .2); m.layers.set(STILL); this.room.add(m); }
    const gg = new THREE.PlaneGeometry(2, 2); this.gu = { uA: { value: V('#9FD8FA') }, uB: { value: V('#D3EFFC') }, uC: { value: V('#FFF6E4') }, uNight: lamp.uNight, uTime: E.uTime, uSeason: { value: season() }, uRound: { value: 0 }, uOn: this.still.u.uOn, uD: this.still.u.uD }; this.glass = new THREE.Mesh(gg, new THREE.ShaderMaterial({ transparent: true, uniforms: this.gu, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: GLASS_F })); this.glass.layers.mask = 1 << LIVE | 1 << FLAT; this.glass.renderOrder = -9; this.room.add(this.glass);
    this.tw = new THREE.Mesh(new THREE.PlaneGeometry(RW * 2, WH - .7), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.wu, vertexShader: 'varying vec2 vP; void main(){ vec4 w = modelMatrix*vec4(position,1.); vP = w.xy; gl_Position = projectionMatrix*viewMatrix*w; }', fragmentShader: `precision highp float; varying vec2 vP; uniform vec3 uB; uniform float uTime;
      void main(){ vec2 g = vP*1.7, i = floor(g), f = fract(g)-.5; float h = fract(sin(dot(i,vec2(12.98,78.23)))*43758.5); if (h < .45) discard; float a = atan(f.y,f.x), r = length(f)*(1.-.3*cos(a*5.+h*6.)), k = .5+.5*sin(uTime*1.5+h*40.); gl_FragColor = vec4(mix(uB, vec3(1.), .4), k*k*(smoothstep(.13,.1,r)*.7 + smoothstep(.34,.0,length(f))*.22)); }` })); this.tw.position.set(0, WH / 2 + .35, -RD + .012); this.tw.renderOrder = -7; this.tw.visible = false; this.room.add(this.tw);
    this.shadowGeo(); this.items = {}; this.pals = []; this.want = {}; this.yawT = 0; this.pitT = 0; this.yaw = new Spring(60, 14); this.pit = new Spring(60, 14); this.focus = null; this.fk = 0; this.cam = null; this.cb = {}; this.anchors = {}; this.edit = null; this.free = { t: 90, b: 230 };
    for (let i = 0; i < 16; i++) this.air.add({ k: SPR.glow, fade: true, x: Math.random() * 14 - 7, y: Math.random() * 16 - 7, z: -9, s1: .5 + Math.random() * 1.3, a: .28, life: 8 + Math.random() * 8, t: Math.random() * 8, vy: .12, loop: (o) => { o.x = Math.random() * 14 - 7; o.y = Math.random() * 14 - 8; } });
    for (const [id, at, r] of [['machine', [-.52, 0, -2.52], 0], ['icing', [0, WH + .02, -RD - .1], 0], ['drip', [0, .0, RD + .42], 0], ['cookie', null, 0]]) this.fixed(id, at, r);
  }
  // 셰이더를 한꺼번에 맡긴다. 그래야 휴대폰이 여러 개를 동시에 만들고, 그동안 화면도 멈추지 않는다
  warm(prepare) {
    const g = new THREE.Group(), geo = (...n) => { const q = new THREE.BufferGeometry(); for (const k of n) q.setAttribute(k, new THREE.Float32BufferAttribute(new Float32Array(9), 3)); return q; }, a = geo('position'), b = geo('position', 'normal');   // 법선이 있는 모양과 없는 모양은 셰이더가 따로 만들어진다
    this.hot = [[a, propMaterial()], [a, skins()[0]], [a, this.shMat], [a, this.still.bare], [a, this.still.blur], [b, disc()], [b, plain('#fff')], [b, this.blur]].map(([q, m]) => { g.add(new THREE.Mesh(q, m)); return m; });
    this.scene.add(g); const p = prepare(this.scene, this.camera); g.removeFromParent(); return p;
  }
  // ---------- 그림자 굽기: 위에서 한 번 찍고 두 번 번지게 ----------
  shadowGeo() {
    const o = { depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter }; this.rA = new THREE.WebGLRenderTarget(320, 320, o); this.rB = new THREE.WebGLRenderTarget(320, 320, o); this.fu.uSh.value = this.rA.texture; this.shScene = new THREE.Scene(); this.shCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.shCam.layers.enableAll();
    this.shMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, vertexShader: 'varying float vY; void main(){ vec4 w = modelMatrix*vec4(position,1.); vY = w.y; vec2 p = w.xz + vec2(.3,-.22)*min(w.y,1.6)*vec2(1.,-1.); gl_Position = vec4(p.x/4.8, -p.y/4.8, .5, 1.); }', fragmentShader: 'precision mediump float; varying float vY; void main(){ gl_FragColor = vec4(vec3(1.), 1.); }' });
    this.blur = new THREE.ShaderMaterial({ depthTest: false, uniforms: { uT: { value: null }, uD: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 vU; void main(){ vU = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: 'precision mediump float; varying vec2 vU; uniform sampler2D uT; uniform vec2 uD; void main(){ float s=0., t=0.; for(int i=-7;i<8;i++){ float w=exp(-float(i*i)/18.); s+=texture2D(uT,vU+uD*float(i)).r*w; t+=w; } gl_FragColor=vec4(vec3(s/t),1.); }' });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blur); this.quad.frustumCulled = false;
  }
  bakeShadow(gl) {
    const s = this.shScene, old = []; for (const k in this.items) { const it = this.items[k]; if (it.def.wall || it.def.flat || it.dead) continue; old.push([it.mesh, it.mesh.parent, it.mesh.material]); } if (this.mach) old.push([this.mach, this.mach.parent, this.mach.material]);
    for (const [m] of old) { m.material = this.shMat; s.add(m); m.updateMatrixWorld(true); } const c0 = gl.getClearColor(new THREE.Color()), a0 = gl.getClearAlpha(); gl.setClearColor(0, 1); gl.setRenderTarget(this.rA); gl.clear(); gl.render(s, this.shCam);
    for (const [m, p, mt] of old) { m.material = mt; p.add(m); } s.clear(); s.add(this.quad);
    for (let i = 0; i < 2; i++) { this.blur.uniforms.uT.value = this.rA.texture; this.blur.uniforms.uD.value.set((i ? 2.4 : 1.1) / 320, 0); gl.setRenderTarget(this.rB); gl.render(s, this.shCam); this.blur.uniforms.uT.value = this.rB.texture; this.blur.uniforms.uD.value.set(0, (i ? 2.4 : 1.1) / 320); gl.setRenderTarget(this.rA); gl.render(s, this.shCam); } s.clear(); gl.setRenderTarget(null); gl.setClearColor(c0, a0); this.dirty = false; this.rev++;
  }
  async fixed(id, at, r) { const g = await forge('p', id), m = new THREE.Mesh(g, propMaterial()); if (at) m.position.set(...at); m.rotation.y = r; if (id === 'machine') { m.scale.setScalar(1.08); this.mach = m; this.machU = m.material.uniforms; } if (id === 'cookie') { this.cookie = m; m.scale.setScalar(1.15); m.visible = false; this.placeCookie(); } m.layers.set(STILL); this.room.add(m); this.dirty = true; }
  placeCookie() { const t = this.items.table; if (this.cookie && t) { const a = SLOTS.table.at; this.cookie.position.set(a[0] + .22, t.def.top || .45, a[2] + .3); } }

  // ---------- 꾸미기 ----------
  dress(sel, now) {
    const s = { ...defaults, ...sel }, w = WALLS[s.wall] || WALLS.w_peach, f = FLOORS[s.floor] || FLOORS.f_wood; this.wu.uA.value.copy(V(w.a)); this.wu.uB.value.copy(V(w.b)); this.wu.uPat.value = w.pat; this.fu.uA.value.copy(V(f.a)); this.fu.uB.value.copy(V(f.b)); this.fu.uPat.value = f.pat; this.tw.visible = w.pat > 4; this.rev++;
    return Promise.all(Object.keys(SLOTS).map((slot, i) => this.put(slot, s[slot], now ? 0 : i * .05)));
  }
  async put(slot, id, delay = 0) {
    if (this.want[slot] === id && this.items[slot]) return; this.want[slot] = id; const def = PROPS[id]; if (!def) { this.drop(slot); return; } const g = await forge('p', id); if (this.want[slot] !== id) return; this.drop(slot);
    const S = SLOTS[slot], m = new THREE.Mesh(g, propMaterial()), it = { mesh: m, def, k: 0, t: -delay, slot, live: true }; m.position.set(...S.at); m.rotation.y = S.rot * Math.PI / 180; if (def.lie) { m.rotation.order = 'YXZ'; m.rotation.x = -Math.PI / 2; m.scale.set(1.16, 1.16, 1); } if (def.wall) m.position.z += .1; m.material.uniforms.uGrow.value = 0; m.userData.item = it; this.room.add(m); this.items[slot] = it; this.dirty = true;
    if (slot === 'window') { const [a, b, y] = def.glass; this.glass.scale.set(a, b, 1); this.glass.position.set(S.at[0], S.at[1] + (y || 0) * .55, S.at[2] + .03); this.gu.uRound.value = def.round ? 1 : 0; if (id === 'win_arch') { this.glass.scale.set(.62, .84, 1); this.glass.position.y = S.at[1] + .17; } }
    if (slot === 'table') this.placeCookie(); if (slot === 'lamp') this.setLamp(); if (def.clock) this.clock(it); if (def.photo) this.photo(it); if (def.poster && !this.posterTex) this.cb.poster?.();
  }
  drop(slot) { const o = this.items[slot]; if (o) { o.mesh.removeFromParent(); o.mesh.material.dispose(); delete this.items[slot]; this.dirty = true; } }
  setLamp() { this.rev++; const it = this.items.lamp; if (!it) return; const l = it.def.light, a = SLOTS.lamp.at; lamp.uLamp.value.set(a[0] + l[0], a[1] + l[1], a[2] + l[2] + .5, lamp.uNight.value > .5 && this.lampOn !== false ? .62 : 0); }
  toggleLamp() { this.lampOn = this.lampOn === false; this.setLamp(); return this.lampOn; }
  clock(it) { const hand = (w, l, c, z) => { const g = new THREE.BoxGeometry(w, l, .02); g.translate(0, l / 2 - .02, 0); const m = new THREE.Mesh(g, plain(c)); m.position.z = z; it.mesh.add(m); return m; }; it.hh = hand(.035, .17, '#4A2F3C', .1); it.mh = hand(.024, .25, '#FF7DA2', .115); }
  photo(it) { const [a, b] = it.def.photo; if (it.ph) { it.ph.removeFromParent(); it.ph.material.dispose(); it.ph = null; } const map = it.def.poster ? this.posterTex : this.photoTex; if (!map) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(a * 2, b * 2), plain(this.night ? '#c3b8e2' : '#ffffff', map)); m.position.z = it.def.poster ? .045 : .07; m.layers.set(it.live ? LIVE : STILL); it.mesh.add(m); it.ph = m; this.rev++; }
  setPhoto(img, k = 'photoTex') { this[k]?.dispose(); const t = this[k] = img ? new THREE.Texture(img) : null; if (t) { t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; } for (const k in this.items) if (this.items[k].def.photo) this.photo(this.items[k]); }
  time(name) { this.rev++; const T = TIMES[name]; this.back.set(name === 'day' ? ['#BDE3FB', '#FFE3EB', '#FFF0DF'] : T.sky, true); ['uA', 'uB', 'uC'].forEach((k, i) => this.gu[k].value.copy(V(T.sky[i]))); lamp.uNight.value = name === 'night' ? 1 : 0; const sun = { dawn: ['#FFE1C9', .16, .5], day: ['#FFF3C9', .2, 0], sunset: ['#FFB070', .32, .75], night: ['#B9C4FF', .1, -.4] }[name]; this.fu.uSun.value.copy(V(sun[0])); this.fu.uSunK.value = sun[1]; this.fu.uSlide.value = sun[2]; this.night = name === 'night'; this.setLamp(); const ph = this.items.frame?.ph; if (ph) ph.material.uniforms.uC.value.copy(V(this.night ? '#c3b8e2' : '#ffffff')); document.documentElement.style.setProperty('--hud', this.night ? '#fff' : '#4A2F3C'); }

  // ---------- 친구들 ----------
  async invite(list, skins = {}) {
    const keep = new Set(list); for (const p of this.pals.slice()) if (!keep.has(p.id)) { p.f.root.removeFromParent(); this.pals.splice(this.pals.indexOf(p), 1); }
    // 자리는 친구들이 다 오기 전에 미리 정해 둔다: 둘은 침대와 소파에, 나머지는 바닥에 널찍하게
    const res = [], at = list.map((id, i) => { if (this.pals.some(q => q.id === id)) return null; const k = [0, this.night ? 'bed' : 'sofa', this.night ? 'sofa' : 0, this.night ? 0 : 'bed'][i], s = k && !this.pals.some(q => q.seat === k) && this.seatOf(k); if (s) return { ...s, seat: k }; const [x, z] = i || this.pals.length ? this.spot(null, res) : [-.1, 1.5]; res.push({ x, z }); return { x, z }; });
    await Promise.all(list.map(async (id, i) => { let p = this.pals.find(q => q.id === id); if (p) { if (skins[id] != null) p.f.skin = skins[id]; return; } const f = await friend(id, { skin: skins[id] }); if (this.pals.find(q => q.id === id) || !keep.has(id)) return; const a = at[i]; p = new Pal(f, a.x, a.z, this); if (a.seat && !this.pals.some(q => q.seat === a.seat)) { p.seat = a.seat; p.y = a.y; p.wait = 8 + Math.random() * 8; } p.born = this.t + i * .12; f.root.scale.setScalar(.001); this.room.add(f.root); this.pals.push(p); if (this.night && i % 2 && this.pals.length > 1) this.doze(p); }));
  }
  doze(p) { p.sleep = true; p.f.setMood('sleep'); p.wait = 1e9; }
  // 가구에 안 걸리면서 친구들 사이가 가장 널찍한 자리
  spot(me, more = []) { let b = [0, .8], bd = -1; for (let i = 0; i < 60; i++) { const x = -1.75 + Math.random() * 3.6, z = -.85 + Math.random() * 3.4; if (!this.clear(x, z, me, true)) continue; let d = 2 + Math.random() * .5; for (const p of [...this.pals, ...more]) if (p !== me && !p.seat) d = Math.min(d, Math.hypot(x - (p.tx ?? p.x), (z - (p.tz ?? p.z)) * .85)); if (d > bd) { bd = d; b = [x, z]; } } return b; }
  behind(x, z) { return [[1.72, 1.28, 1.15], [-2.32, 1.72, 1]].some(([a, b, r]) => b - z > -.3 && b - z < 2.1 && Math.abs(x - a) < r); }
  clear(x, z, me, alone) { const ob = [[1.72, 1.28, 1.15], [-2.32, 1.72, 1.0], [2.12, -1.02, 1.15], [-1.98, -2.02, 1.55], [-.52, -2.52, .9], [-2.76, -.12, .75]]; return ob.every(([a, b, r]) => Math.hypot(x - a, z - b) > r) && (alone || this.pals.every(p => p === me || Math.hypot(x - (p.tx ?? p.x), z - (p.tz ?? p.z)) > 1.3)); }
  ray(px, py) { const c = this.camera, n = new THREE.Vector3(px / this.W * 2 - 1, 1 - py / this.H * 2, .5).unproject(c), o = c.position.clone(); return { o, d: n.sub(o).normalize() }; }
  hitItem(px, py) { const R = new THREE.Raycaster(); R.layers.enableAll(); R.set(this.ray(px, py).o, this.ray(px, py).d); const ms = Object.values(this.items).map(i => i.mesh); if (this.mach) ms.push(this.mach); if (this.cookie && this.cookie.visible) { const b = new THREE.Sphere(this.cookie.position.clone().add(new THREE.Vector3(0, .1, 0)), .34); if (R.ray.intersectsSphere(b)) return 'cookie'; } const h = R.intersectObjects(ms, false)[0]; if (!h) return null; return h.object === this.mach ? 'machine' : h.object.userData.item.slot; }
  // 3D 위치 → 화면 좌표 (배지와 말풍선용)
  screen(x, y, z) { const v = new THREE.Vector3(x, y, z).project(this.camera); return [(v.x + 1) / 2 * this.W, (1 - v.y) / 2 * this.H]; }
  headOf(p) { return this.screen(p.x, p.y + (p.f.mesh.position.y + Math.max(p.f.H * 1.12, p.f.tall + .04)) * FS, p.z); }   // 체리나 귤처럼 머리에 얹은 것 위까지
  look(p) { this.focus = p; if (p) { p.path = null; p.wait = 1e9; p.ty = 0; if (p.sleep) { p.sleep = false; p.f.setMood('idle'); } if (this.behind(p.x, p.z)) { let b = null, bd = 9; for (let x = -1.3; x < .9; x += .2) for (let z = .3; z < 2.5; z += .2) { const d = Math.hypot(x - p.x, z - p.z); if (d < bd && !this.behind(x, z) && this.clear(x, z, p, true)) { b = { x, z, y: 0 }; bd = d; } } if (b) { p.path = b; p.tx = b.x; p.tz = b.z; p.seat = null; } } } else for (const q of this.pals) { if (q.wait > 1e6 && !q.sleep) q.wait = 2 + Math.random() * 2; } }

  // p가 g로 가는 길이 지금 가까이 보고 있는 친구 앞을 가리는지
  veil(p, g) { const F = this.focus; if (!F || F === p) return false; const fx = F.path ? F.path.x : F.x, fz = F.path ? F.path.z : F.z; for (let k = .25; k <= 1; k += .15) if (Math.abs(lerp(p.x, g.x, k) - fx) < 1.35 && lerp(p.z, g.z, k) > fz - .4) return true; return false; }
  // 단둘이 이야기할 땐 앞을 가린 친구들이 슬쩍 비켜 준다
  clearFor(p) { const px = p.path ? p.path.x : p.x, pz = p.path ? p.path.z : p.z; for (const q of this.pals) { if (q === p) continue; if (q.path && this.veil(q, q.path)) { q.path = null; q.tx = q.tz = undefined; q.wait = 2; } if (q.seat) continue; const dx = q.x - px, dz = q.z - pz; if (Math.abs(dx) < 1.35 && dz > -.5) { const s = dx >= 0 ? 1 : -1; let x = clamp(px + s * 1.5, -2.6, 2.6), z = clamp(q.z - .9, -1.2, 2.2); if (Math.abs(x - px) < 1.2) x = clamp(px - s * 1.5, -2.6, 2.6); q.path = { x, z, y: 0 }; q.tx = x; q.tz = z; } q.ty = clamp(Math.atan2(px - q.x, Math.max(.3, pz - q.z + 1)) * .7, -.8, .8); } }
  // ---------- 들어 옮기기 ----------
  pal(f) { return this.pals.find(p => p.f === f) || null; }
  // 그 자리에 무엇이 있는지: 가구의 윗면 높이(아무것도 없으면 0)
  under(x, z) { let y = 0; for (const k of ['bed', 'sofa', 'table', 'toy', 'plant', 'lamp']) { const it = this.items[k]; if (!it) continue; const b = it.box || (it.box = new THREE.Box3().setFromObject(it.mesh)); if (x > b.min.x - .3 && x < b.max.x + .3 && z > b.min.z - .3 && z < b.max.z + .3) y = Math.max(y, Math.min(1.05, b.max.y)); } return y; }
  lift(p) { p.path = p.go = null; p.tx = p.tz = undefined; p.seat = null; p.air = 1; if (p.sleep) { p.sleep = false; p.f.setMood('idle'); p.wait = 3; } }
  // 손끝(w)에 잡은 자리(a)가 오도록 옮긴다. 가구 위를 지날 땐 알아서 더 높이 든다
  carry(p, w, a, e) { const c = Math.cos(p.yaw), n = Math.sin(p.yaw), ox = (a.x * c + a.z * n) * FS, oz = (a.z * c - a.x * n) * FS; p.x += (clamp(w.x - ox, -2.65, 2.65) - p.x) * e; p.z += (clamp(w.z - oz, -2.1, 2.5) - p.z) * e; p.ty = 0; return Math.max(0, this.under(p.x, p.z) - p.y) / FS; }
  // 놓은 자리에 앉힌다: 침대·소파면 그 위에, 친구 머리 위면 통 튕겨서 옆으로, 가구에 걸리면 가까운 빈자리로
  settle(p) {
    p.air = 0; p.wait = 3 + Math.random() * 4; for (const k of ['bed', 'sofa']) { const s = this.seatOf(k); if (s && Math.hypot(s.x - p.x, s.z - p.z) < .85 && !this.pals.some(q => q !== p && q.seat === k)) { this.fall(p, s.y); p.go = { x: s.x, z: s.z }; p.seat = k; p.wait = 9; return k; } }
    const q = this.pals.find(q => q !== p && !q.air && Math.hypot(q.x - p.x, q.z - p.z) < .62); if (q) { this.fall(p, q.y + q.f.H * FS * .82); p.go = { x: q.x, z: q.z }; p.bump = q; return 'pal'; }
    const g = this.clear(p.x, p.z, p) ? null : this.near(p.x, p.z, p); this.fall(p, 0); if (g) p.go = { x: g[0], z: g[1] }; return null;
  }
  fall(p, y) { p.f.y = Math.max(.02, p.f.y - (y - p.y) / FS); p.y = y; }
  near(x, z, p) { let b = null, bd = 9; for (let a = -1.9; a < 2.1; a += .2) for (let c = -.9; c < 2.5; c += .2) { const d = Math.hypot(a - x, c - z); if (d < bd && this.clear(a, c, p)) { b = [a, c]; bd = d; } } return b || [0, .8]; }
  seatOf(k) { const def = PROPS[this.want[k]], seat = def && def.seat; if (!seat) return null; const S = SLOTS[k], a = S.rot * Math.PI / 180, [sx, sy, sz] = seat; return { x: S.at[0] + sx * Math.cos(a) + sz * Math.sin(a), z: S.at[2] - sx * Math.sin(a) + sz * Math.cos(a), y: sy }; }
  land(p, v) { const q = p.bump; if (q) { p.bump = null; q.f.squish(-5.5); q.f.express('squeeze', 'wave', .7); const g = this.near(p.x, p.z, p); p.path = { x: g[0], z: g[1], y: 0 }; p.tx = g[0]; p.tz = g[1]; } if (v > 3) this.cb.land?.(p, v); }

  resize(W, H) { this.W = W; this.H = H; const c = this.camera; c.aspect = W / H; c.updateProjectionMatrix(); this.back.u.uAsp.value = W / H; this.cam = null; }
  enter() { this.dirty = true; } leave() { this.still.free(); }
  update(dt) {
    this.t += dt; const t = this.t; this.back.update(dt); this.air.update(dt); if (this.dirty && this.gl) this.bakeShadow(this.gl);
    let key = this.rev; for (const k in this.items) { const it = this.items[k]; it.t += dt; const u = it.mesh.material.uniforms; if (it.k < 1 && it.t > 0) { it.k = Math.min(1, it.k + dt * 2.6); u.uGrow.value = it.k >= 1 ? 1 : easeBack(it.k, 2.2); } u.uHi.value = this.edit === k ? 1 : 0; if (it.hh) { const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60; it.mh.rotation.z = -m / 60 * 6.2832; it.hh.rotation.z = -(d.getHours() % 12 + m / 60) / 12 * 6.2832; } if (it.def.sway) it.mesh.rotation.z = Math.sin(t * .8) * .02; if (it.nudge) { const n = it.nudge; n.step(dt); if (Math.abs(n.x) < .002 && Math.abs(n.v) < .03) n.x = n.v = 0; const k = 1 + n.x * .06; it.def.lie ? it.mesh.scale.set(1.16 * k, 1.16 * k, 1) : it.mesh.scale.setScalar(k); }
      const live = it.k < 1 || this.edit === k || !!it.def.sway || !!(it.nudge && (it.nudge.x || it.nudge.v)); if (live !== it.live) { it.live = live; it.mesh.layers.set(live ? LIVE : STILL); it.ph?.layers.set(live ? LIVE : STILL); } key = key * 2 + +live; }
    const rdy = !!this.ready && !this.focus; if (this.mach && this.mach.live !== rdy) { this.mach.live = rdy; this.mach.layers.set(rdy ? LIVE : STILL); } this.key = (key * 2 + +rdy) * 2 + +!!(this.cookie && this.cookie.visible);
    if (this.mach) { const k = rdy ? Math.max(0, Math.sin(t * 2.2)) ** 8 : 0; this.mach.rotation.z = Math.sin(t * 34) * .035 * k; this.mach.scale.set(1.08, 1.08 * (1 + k * .02), 1.08); }
    if (this.cookie) this.cookie.visible = !!this.treat;
    // 친구들의 하루
    for (const p of this.pals) this.live(p, dt, t);
    // 카메라
    const fr = this.fr = this.fr || { ...this.free }, fe = 1 - Math.exp(-dt * 7); fr.t = near(fr.t, this.free.t, fe, .06); fr.b = near(fr.b, this.free.b, fe, .06); const H = this.H, W = this.W, c = this.camera, f = c.fov * Math.PI / 180, hh = Math.tan(f / 2), avail = H - fr.t - fr.b; this.yaw.t = this.yawT; this.pit.t = this.pitT; this.yaw.step(dt); this.pit.step(dt); for (const q of [this.yaw, this.pit]) if (Math.abs(q.x - q.t) < 2e-4 && Math.abs(q.v) < 2e-3) q.snap(q.t); const ya = this.yaw.x, pi = .47 + this.pit.x;
    const Dw = 3.5 / (hh * c.aspect), Dh = 4.25 / hh * (H / avail), D = Math.max(Dw, Dh); let tx = 0, ty = 1.85, tz = 0, d = D * (this.zoomIn ? 1 : 1), yaw = ya, pit = pi, off = (fr.t + avail / 2 - H / 2);
    const Z = this.edit && SLOTS[this.edit] ? SLOTS[this.edit].at : null; this.zk = near(this.zk || 0, Z ? 1 : 0, 1 - Math.exp(-dt * 4), 6e-4); if (Z) { const q = this.zq = this.zq || [...Z]; for (let i = 0; i < 3; i++) q[i] = near(q[i], Z[i], 1 - Math.exp(-dt * 5), 1e-3); } if (this.zk > .001 && this.zq) { const q = this.zq, k = this.zk * .34; tx = q[0] * k; ty = lerp(ty, q[1] + .5, k); d *= 1 - k * .5; } const F = this.focus || (this.still.on && this.still.soft > .04 ? this.lf : null); this.fk = near(this.fk, F ? 1 : 0, 1 - Math.exp(-dt * 5.5), 5e-4); if (F) { this.lf = F; } this.still.want = this.focus ? 1 : 0; const k = this.fk; if (k > .001 && this.lf) { const q = this.lf; const fd = Math.max(1.2 / (hh * c.aspect), 1.16 / hh * (H / (H - 380)));   // 양옆에 볼을 쭉 당길 자리를 남긴다
 tx = lerp(tx, q.x, k); ty = lerp(ty, q.y + .56 * FS, k); tz = lerp(tz, q.z, k); d = lerp(D, fd, k); yaw = lerp(yaw, 0, k); pit = lerp(pit, .3, k); off = lerp(off, -(this.fo ?? 70), k); }
    c.position.set(tx + Math.sin(yaw) * Math.cos(pit) * d, ty + Math.sin(pit) * d, tz + Math.cos(yaw) * Math.cos(pit) * d); c.near = Math.max(.5, d - 12); c.far = d + 26; c.lookAt(tx, ty, tz); c.setViewOffset(W, H, 0, -off, W, H); c.updateMatrixWorld(); this.still.far = d;
    this.spr.update(dt); this.bits.update(dt); this.cb.frame?.(dt);
  }
  render(gl, dt) { this.still.render(gl, this.camera, this.key, dt); }
  // 아무 일도 없으면 화면을 절반만 그려도 된다 (배터리)
  idle() { return this.still.on && !this.bits.list.length && this.spr.list.every(o => o.k === SPR.zzz) && this.pals.every(p => !p.path && !p.go && !p.air && p.s >= 1 && p.f.y <= .001 && p.f.vy <= 0 && Math.abs(p.ty - p.yaw) < .02); }
  live(p, dt, t) {
    const f = p.f; if (t < p.born) return; p.s = Math.min(1, p.s + dt * 2.8); if (p.s < 1 && !p.pop) { p.pop = 1; f.sq.kick(5); this.spr.sparkle(p.x, .7, 6, .7, [1, .92, .7], p.z + .5); }
    if (p.air) p.y += (0 - p.y) * (1 - Math.exp(-dt * 9)); if (p.go) { const e = 1 - Math.exp(-dt * 11); p.x += (p.go.x - p.x) * e; p.z += (p.go.z - p.z) * e; if (Math.hypot(p.go.x - p.x, p.go.z - p.z) < .01) p.go = null; }
    p.wait -= dt; if (!p.path && p.wait < 0 && !f.grabbed && f.y <= .001) {
      const r = Math.random(), it = ['sofa', 'bed'][Math.random() * 2 | 0], seat = this.seatOf(it);
      if (r < .16 && seat && !p.seat && !this.pals.some(q => q.seat === it)) p.path = { ...seat, seat: it };
      else if (r < .62) { const [x, z] = this.spot(p); if (this.clear(x, z, p)) p.path = { x, z, y: 0 }; else p.wait = 2; } else if (r < .72) { f.wave(); f.express('happy', 'open', 1.2); p.wait = 3; } else if (r < .8) { f.express('happy', 'yawn', 1.6); p.wait = 3.5; } else if (r < .88) { f.spin(); f.hop(3); p.wait = 3; } else { const o = this.pals.find(q => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < 1.9); if (o) { p.ty = Math.atan2(o.x - p.x, o.z - p.z) * .6; o.ty = Math.atan2(p.x - o.x, p.z - o.z) * .6; f.hop(2); o.f.hop(2.4); f.express('happy', 'cat', 1.6); o.f.express('happy', 'smile', 1.6); this.spr.hearts((p.x + o.x) / 2, 1.2, 3, [1, .5, .65], (p.z + o.z) / 2 + .6, .15); p.back = 1.8; } p.wait = 4; }
      if (p.path && this.veil(p, p.path)) { p.path = null; p.wait = 1 + Math.random() * 2; }
      if (p.path) { p.tx = p.path.x; p.tz = p.path.z; p.seat = null; }
    }
    if (p.back) { p.back -= dt; if (p.back <= 0) { p.back = 0; for (const q of this.pals) q.ty *= .2; } }
    if (p.path) { const dx = p.path.x - p.x, dz = p.path.z - p.z, d = Math.hypot(dx, dz), last = d < .62; p.ty = clamp(Math.atan2(dx, dz), -1.1, 1.1); if (f.y <= .001 && f.vy <= 0) { if (f.grabbed) { p.path = null; p.tx = p.tz = undefined; p.wait = 2; } else if (d < .05) { p.x = p.path.x; p.z = p.path.z; p.y = p.path.y; p.seat = p.path.seat || null; p.path = null; p.tx = p.tz = undefined; p.ty = this.focus === p ? 0 : (Math.random() - .5) * .5; p.wait = this.focus === p ? 1e9 : 3 + Math.random() * 6; } else { f.hop(last && p.path.y > p.y ? 4.2 : last ? 2.4 : 2.6); p.hx = p.x; p.hz = p.z; p.hy = p.y; const s = Math.min(1, .55 / d); p.nx = p.x + dx * s; p.nz = p.z + dz * s; p.ny = s >= 1 || last ? p.path.y : 0; if (last) { p.nx = p.path.x; p.nz = p.path.z; } p.hv = f.vy; } } if (f.y > .001 || f.vy > 0) { const k = clamp(1 - (f.vy + p.hv) / (2 * p.hv)); p.x = lerp(p.hx, p.nx, k); p.z = lerp(p.hz, p.nz, k); p.y = lerp(p.hy, p.ny, k); } }
    if (p.sleep && Math.random() < dt * .7) this.spr.add({ k: SPR.zzz, hold: true, x: p.x + .35, y: p.y + 1.15, z: p.z + .4, vx: .16, vy: .4, s0: .05, s1: .13, a: .9, life: 1.7, c: [.75, .7, 1] });
    p.yaw += (p.ty - p.yaw) * (1 - Math.exp(-dt * 7)); f.root.position.set(p.x, p.y, p.z); f.root.rotation.set(0, p.yaw, 0); f.root.scale.setScalar(FS * easeBack(p.s, 2)); f.update(dt);
    if (!p.sh) { p.sh = new THREE.Mesh(this.shG || (this.shG = new THREE.CircleGeometry(1, 24)), disc()); p.sh.rotation.x = -Math.PI / 2; p.sh.renderOrder = 1; f.root.add(p.sh); } p.sh.position.set(.04, .018 - 0, .02); const g = Math.max(.3, 1 - f.mesh.position.y * .8); p.sh.position.x = .04 + f.mesh.position.x; p.sh.scale.set(.62 * g, .5 * g, 1); p.sh.material.uniforms.uK.value = g;
  }
}
