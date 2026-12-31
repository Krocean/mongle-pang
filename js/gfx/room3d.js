// 몽글 하우스: 케이크 한 조각 위에 지은 방. 창밖은 진짜 시간과 계절을 따라간다.
import * as THREE from '../../vendor/three.slim.js';
import { ENV, NOISE, skyNow, TIMES } from './env.js';
import { rgb, mixc } from './sdf.js';
import { Spring } from './figure.js';
import { forge, friend } from './forge.js';
import { PROPS, SLOTS, WALLS, FLOORS, defaults } from './props.js';
import { Backdrop, Sprites, Bits, SPR } from './fx.js';
import { clamp, lerp, easeBack } from '../core/util.js';

const RW = 3.35, RD = 3.1, WH = 4.95, FS = 1.14;            // 방 반너비, 반깊이, 벽 높이, 친구 크기
const lamp = { uLamp: { value: new THREE.Vector4(1.42, .9, -2.3, 0) }, uLampC: { value: new THREE.Vector3(1, .78, .5) }, uNight: { value: 0 } };
const LAMP = /* glsl */`uniform vec4 uLamp; uniform vec3 uLampC; uniform float uNight;
vec3 lampLight(vec3 w, vec3 n){ vec3 d = uLamp.xyz - w; float r = length(d); return uLampC * uLamp.w * (max(dot(n, d/r), 0.)*.75 + .25) / (1. + r*r*.42); }`;

export function propMaterial(extra = {}) {
  return new THREE.ShaderMaterial({ uniforms: { ...ENV.uniforms, ...lamp, uGrow: { value: 1 }, uHi: { value: 0 }, ...extra }, vertexShader: /* glsl */`
    attribute vec3 aCol; attribute vec4 aMat, aB2; varying vec3 vC, vN, vV, vW, vO; varying vec4 vM; varying vec2 vE; uniform float uGrow;
    void main(){ vC = aCol; vM = aMat; vE = aB2.zw; vO = position; vec3 p = position; p.xz *= mix(.6, 1., uGrow) * (2. - uGrow*1.) ; p.y *= uGrow; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: /* glsl */`
    precision highp float; uniform vec3 uKey, uKeyCol, uShade, uSky, uGround, uRim, uAoTint; uniform float uHi, uTime; varying vec3 vC, vN, vV, vW, vO; varying vec4 vM; varying vec2 vE; ${LAMP}${NOISE}
    void main(){ vec3 N = normalize(vN), V = normalize(vV), L = normalize(uKey); vec3 b = vC; float g = vM.x, w = smoothstep(-.5, .8, dot(N, L)), ndv = max(dot(N,V),0.), white = smoothstep(.6,.95,dot(b,vec3(.33)));
      if (vM.w > .8) { float f = vnoise(vO*70.)*.6 + vnoise(vO*150.)*.4; b *= .92 + f*.15; }
      vec3 sh = mix(uShade, mix(vec3(1.), b, .4), .4); vec3 c = b * mix(sh, vec3(1.), w) * uKeyCol; c += b * uSky * max(N.y, 0.) * mix(.1, .03, white) + b * uGround * max(-N.y, 0.) * .12; c *= mix(uAoTint, vec3(1.), smoothstep(-.05, .9, vE.x)); c += b * lampLight(vW, N) * .9;
      float nh = max(dot(N, normalize(L+V)), 0.); c += uKeyCol * pow(nh, mix(10., 60., g)) * mix(.02, .34, g) * (1. - uNight*.4); vec2 hv = N.xy - vec2(-.4,.56); hv = mat2(.78,-.62,.62,.78)*hv; c = mix(c, vec3(1.), (1.-smoothstep(.55,1.,length(hv/vec2(.24,.11)))) * smoothstep(.55,1.,g) * .6);
      c = mix(c, uRim * mix(b, vec3(1.), .5), pow(1.-ndv, 3.) * .3); c = mix(c, min(vec3(1.), b * 1.12 + .1), vE.y * (.12 + uNight * .8)); c = mix(c, vec3(1.), uHi * (.25 + .12*sin(uTime*6.)));
      gl_FragColor = vec4(c, 1.); }` });
}

const SHELL_V = 'varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }';
const WALL_F = /* glsl */`precision highp float; varying vec3 vW, vN; uniform vec3 uA, uB, uKey, uKeyCol, uShade, uAoTint; uniform float uPat, uTime; ${LAMP}
  float hrt(vec2 p){ p.x = abs(p.x); p.y += .25; if (p.x + p.y > 1.) return length(p - vec2(.25,.75)) - .3535; return sqrt(min(dot(p-vec2(0.,1.),p-vec2(0.,1.)), dot(p-.5*max(p.x+p.y,0.),p-.5*max(p.x+p.y,0.)))) * sign(p.x-p.y); }
  void main(){ vec3 N = normalize(vN); vec2 u = abs(N.z) > .5 ? vW.xy : vW.zy; vec3 c = uA; float inside = step(.3, abs(N.z)*step(0., N.z) + abs(N.x)*step(vW.y, ${(WH - .02).toFixed(2)}));
    if (uPat < 1.5) c = mix(uA, uB, smoothstep(.47,.5,abs(fract(u.x*1.7)-.5)*2.));
    else if (uPat < 2.5) { vec2 g = u*2.; g.x += mod(floor(g.y),2.)*.5; vec2 f = fract(g)-.5; c = mix(uA, uB, smoothstep(.03,-.03,hrt(f*4.4+vec2(0.,-.02)))*.8); }
    else if (uPat < 3.5) { vec2 f = step(.5, fract(u*1.6)); c = mix(uA, uB, (f.x+f.y)*.42); }
    else if (uPat < 4.5) { vec2 g = u*2.4; g.x += mod(floor(g.y),2.)*.5; c = mix(uA, uB, smoothstep(.15,.12,length(fract(g)-.5))); }
    else { vec2 g = u*1.7, i = floor(g), f = fract(g)-.5; float h = fract(sin(dot(i,vec2(12.98,78.23)))*43758.5); float a = atan(f.y,f.x), r = length(f)*(1.-.3*cos(a*5.+h*6.)); c = mix(uA, uB, step(.45,h)*smoothstep(.13,.1,r)*(.6+.4*sin(uTime*1.5+h*40.))); }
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
const GLASS_F = /* glsl */`precision highp float; varying vec2 vU; uniform vec3 uA, uB, uC; uniform float uNight, uTime, uSeason, uRound; ${NOISE}
  float bl(vec2 p, vec2 c, float r){ return smoothstep(r, r*.8, length(p-c)); }
  void main(){ vec2 p = vU*2.-1.; if (uRound > .5 && length(p) > 1.) discard; vec3 c = mix(uC, uB, smoothstep(0.,.5,vU.y)); c = mix(c, uA, smoothstep(.4,1.,vU.y));
    if (uNight > .5) { vec2 g = vU*9., i = floor(g); vec3 h = hash33(vec3(i,3.)); float s = smoothstep(.1,.0,length(fract(g)-.2-.6*h.xy))*step(.6,h.z)*(.5+.5*sin(uTime*2.+h.x*30.)); c += s; float m = bl(p,vec2(.42,.45),.26)*(1.-bl(p,vec2(.52,.53),.22)); c = mix(c, vec3(1.,.95,.75), m); }
    else { float x = p.x + uTime*.02; for (int k=0;k<3;k++){ float f = float(k); vec2 q = vec2(mod(x*(1.+f*.2)+f*1.1+1.6,3.2)-1.6, p.y-.15-f*.27); float d = max(bl(q,vec2(0.),.2), max(bl(q,vec2(.2,-.04),.15), bl(q,vec2(-.2,-.05),.14))); c = mix(c, vec3(1.), d*.8); } }
    float hill = -.62 + sin(p.x*2.2+1.)*.09; vec3 hc = uSeason > 3.5 ? vec3(.95,.97,1.) : uSeason > 2.5 ? vec3(.95,.72,.5) : vec3(.62,.83,.62); hc = mix(hc, vec3(.35,.32,.55), uNight*.7); c = mix(c, hc, smoothstep(.02,-.02,p.y-hill));
    if (uSeason > .5) { for (int k=0;k<3;k++){ float f = float(k)+1.; vec2 g = vec2(p.x*(3.+f), p.y*(3.+f) + uTime*(.35+f*.12)); g.x += sin(g.y*1.3+f*2.)*.35; vec2 i = floor(g); vec3 h = hash33(vec3(i,f*7.)); float s = smoothstep(.13,.07,length((fract(g)-.25-.5*h.xy)*(uSeason>3.5?vec2(1.):vec2(1.,1.8))))*step(.42,h.z); vec3 pc = uSeason > 3.5 ? vec3(1.) : uSeason > 2.5 ? vec3(.93,.52,.3) : vec3(1.,.77,.84); c = mix(c, pc, s*.9); } }
    c = mix(c, vec3(1.), smoothstep(.12,.0,abs(p.x+p.y*.6+.5)-.05)*.16); gl_FragColor = vec4(c,1.); }`;

export const season = (d = new Date()) => { const m = d.getMonth() + 1; return m === 12 || m <= 2 ? 4 : m <= 5 ? 1 : m <= 8 ? 0 : 3; };
const V = (h) => { const c = rgb(h); return new THREE.Vector3(c[0], c[1], c[2]); };

class Pal {                                                  // 방에 사는 친구 하나
  constructor(fig, x, z) { this.f = fig; this.id = fig.id; this.x = x; this.z = z; this.y = 0; this.yaw = 0; this.ty = 0; this.wait = 1 + Math.random() * 3; this.path = null; this.seat = null; this.s = 0; this.born = 0; this.busy = 0; }
}

export class RoomWorld {
  constructor() {
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(22, .5, 1, 200); this.back = new Backdrop(); this.scene.add(this.back.mesh); this.t = 0;
    this.air = new Sprites(26); this.air.mesh.renderOrder = -8; this.scene.add(this.air.mesh); this.room = new THREE.Group(); this.scene.add(this.room);
    this.spr = new Sprites(90); this.scene.add(this.spr.mesh); this.bits = new Bits(120); this.scene.add(this.bits.mesh); this.blob = new Sprites(12); this.blob.mesh.material.depthTest = true; this.blob.mesh.renderOrder = 1; this.blobs = [];
    const E = ENV.uniforms, su = { uKey: E.uKey, uKeyCol: E.uKeyCol, uShade: E.uShade, uAoTint: E.uAoTint, uTime: E.uTime, ...lamp };
    this.wu = { ...su, uA: { value: V('#FFE3DA') }, uB: { value: V('#FFF1EA') }, uPat: { value: 1 } }; this.fu = { ...su, uA: { value: V('#F4D9B8') }, uB: { value: V('#E6C096') }, uPat: { value: 1 }, uSh: { value: null }, uSun: { value: V('#FFF3C9') }, uSunK: { value: .2 }, uSlide: { value: 0 } };
    const mat = (f, u) => new THREE.ShaderMaterial({ vertexShader: SHELL_V, fragmentShader: f, uniforms: u });
    const rrs = (w, h, r) => { const s = new THREE.Shape(); s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.absarc(w - r, -h + r, r, -Math.PI / 2, 0); s.lineTo(w, h - r); s.absarc(w - r, h - r, r, 0, Math.PI / 2); s.lineTo(-w + r, h); s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); s.lineTo(-w, -h + r); s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5); return s; };
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(RW * 2, RD * 2 + .3), mat(FLOOR_F, this.fu)); floor.rotation.x = -Math.PI / 2; floor.position.set(0, .001, .15); this.room.add(floor);
    const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(rrs(RW + .2, RD + .32, .45), { depth: 1.12, bevelEnabled: false, curveSegments: 8 }), mat(CAKE_F, su)); slab.rotation.x = Math.PI / 2; slab.position.set(0, -.004, .12); this.room.add(slab);
    const wm = mat(WALL_F, this.wu), bw = new THREE.Mesh(new THREE.BoxGeometry(RW * 2 + .4, WH, .24), wm); bw.position.set(0, WH / 2, -RD - .12); this.room.add(bw);
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(2.7, 0); sh.quadraticCurveTo(2.75, 1.3, 1.9, 2.2); sh.quadraticCurveTo(1.0, 3.1, .95, WH - .5); sh.quadraticCurveTo(.93, WH, .5, WH); sh.lineTo(0, WH); const sg = new THREE.ExtrudeGeometry(sh, { depth: .2, bevelEnabled: false, curveSegments: 12 });
    for (const s of [-1, 1]) { const m = new THREE.Mesh(sg, wm); m.rotation.y = -Math.PI / 2; m.position.set(s > 0 ? RW + .2 : -RW, 0, -RD - .2); this.room.add(m); }
    const gg = new THREE.PlaneGeometry(2, 2); this.gu = { uA: { value: V('#9FD8FA') }, uB: { value: V('#D3EFFC') }, uC: { value: V('#FFF6E4') }, uNight: lamp.uNight, uTime: E.uTime, uSeason: { value: season() }, uRound: { value: 0 } }; this.glass = new THREE.Mesh(gg, new THREE.ShaderMaterial({ uniforms: this.gu, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: GLASS_F })); this.room.add(this.glass);
    this.shadowGeo(); this.items = {}; this.pals = []; this.want = {}; this.yawT = 0; this.pitT = 0; this.yaw = new Spring(60, 14); this.pit = new Spring(60, 14); this.focus = null; this.fk = 0; this.cam = null; this.cb = {}; this.anchors = {}; this.edit = null; this.free = { t: 90, b: 230 };
    for (let i = 0; i < 16; i++) this.air.add({ k: SPR.glow, fade: true, x: Math.random() * 14 - 7, y: Math.random() * 16 - 7, z: -9, s1: .5 + Math.random() * 1.3, a: .28, life: 8 + Math.random() * 8, t: Math.random() * 8, vy: .12, loop: (o) => { o.x = Math.random() * 14 - 7; o.y = Math.random() * 14 - 8; } });
    for (const [id, at, r] of [['machine', [-.52, 0, -2.52], 0], ['icing', [0, WH + .02, -RD - .1], 0], ['drip', [0, .0, RD + .42], 0], ['cookie', null, 0]]) this.fixed(id, at, r);
  }
  // ---------- 그림자 굽기: 위에서 한 번 찍고 두 번 번지게 ----------
  shadowGeo() {
    const o = { depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter }; this.rA = new THREE.WebGLRenderTarget(320, 320, o); this.rB = new THREE.WebGLRenderTarget(320, 320, o); this.fu.uSh.value = this.rA.texture; this.shScene = new THREE.Scene(); this.shCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.shMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, vertexShader: 'varying float vY; void main(){ vec4 w = modelMatrix*vec4(position,1.); vY = w.y; vec2 p = w.xz + vec2(.3,-.22)*min(w.y,1.6)*vec2(1.,-1.); gl_Position = vec4(p.x/4.8, -p.y/4.8, .5, 1.); }', fragmentShader: 'precision mediump float; varying float vY; void main(){ gl_FragColor = vec4(vec3(1.), 1.); }' });
    this.blur = new THREE.ShaderMaterial({ depthTest: false, uniforms: { uT: { value: null }, uD: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 vU; void main(){ vU = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: 'precision mediump float; varying vec2 vU; uniform sampler2D uT; uniform vec2 uD; void main(){ float s=0., t=0.; for(int i=-7;i<8;i++){ float w=exp(-float(i*i)/18.); s+=texture2D(uT,vU+uD*float(i)).r*w; t+=w; } gl_FragColor=vec4(vec3(s/t),1.); }' });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blur); this.quad.frustumCulled = false;
  }
  bakeShadow(gl) {
    const s = this.shScene, old = []; for (const k in this.items) { const it = this.items[k]; if (it.def.wall || it.def.flat || it.dead) continue; old.push([it.mesh, it.mesh.parent, it.mesh.material]); } if (this.mach) old.push([this.mach, this.mach.parent, this.mach.material]);
    for (const [m] of old) { m.material = this.shMat; s.add(m); m.updateMatrixWorld(true); } const c0 = gl.getClearColor(new THREE.Color()), a0 = gl.getClearAlpha(); gl.setClearColor(0, 1); gl.setRenderTarget(this.rA); gl.clear(); gl.render(s, this.shCam);
    for (const [m, p, mt] of old) { m.material = mt; p.add(m); } s.clear(); s.add(this.quad);
    for (let i = 0; i < 2; i++) { this.blur.uniforms.uT.value = this.rA.texture; this.blur.uniforms.uD.value.set((i ? 2.4 : 1.1) / 320, 0); gl.setRenderTarget(this.rB); gl.render(s, this.shCam); this.blur.uniforms.uT.value = this.rB.texture; this.blur.uniforms.uD.value.set(0, (i ? 2.4 : 1.1) / 320); gl.setRenderTarget(this.rA); gl.render(s, this.shCam); } s.clear(); gl.setRenderTarget(null); gl.setClearColor(c0, a0); this.dirty = false;
  }
  async fixed(id, at, r) { const g = await forge('p', id, id === 'icing' || id === 'drip' ? 34 : 40), m = new THREE.Mesh(g, propMaterial()); if (at) m.position.set(...at); m.rotation.y = r; if (id === 'machine') { m.scale.setScalar(1.08); this.mach = m; this.machU = m.material.uniforms; } if (id === 'cookie') { this.cookie = m; m.scale.setScalar(1.15); m.visible = false; this.placeCookie(); } this.room.add(m); this.dirty = true; }
  placeCookie() { const t = this.items.table; if (this.cookie && t) { const a = SLOTS.table.at; this.cookie.position.set(a[0] - .02, (t.def.top || .45) + .0, a[2] + .3); } }

  // ---------- 꾸미기 ----------
  dress(sel, now) {
    const s = { ...defaults, ...sel }, w = WALLS[s.wall] || WALLS.w_peach, f = FLOORS[s.floor] || FLOORS.f_wood; this.wu.uA.value.copy(V(w.a)); this.wu.uB.value.copy(V(w.b)); this.wu.uPat.value = w.pat; this.fu.uA.value.copy(V(f.a)); this.fu.uB.value.copy(V(f.b)); this.fu.uPat.value = f.pat;
    return Promise.all(Object.keys(SLOTS).map((slot, i) => this.put(slot, s[slot], now ? 0 : i * .05)));
  }
  async put(slot, id, delay = 0) {
    if (this.want[slot] === id && this.items[slot]) return; this.want[slot] = id; const def = PROPS[id]; if (!def) { this.drop(slot); return; } const g = await forge('p', id, 40); if (this.want[slot] !== id) return; this.drop(slot);
    const S = SLOTS[slot], m = new THREE.Mesh(g, propMaterial()), it = { mesh: m, def, k: 0, t: -delay, slot }; m.position.set(...S.at); m.rotation.y = S.rot * Math.PI / 180; if (def.lie) { m.rotation.order = 'YXZ'; m.rotation.x = -Math.PI / 2; m.scale.set(1.16, 1.16, 1); } if (def.wall) m.position.z += .1; m.material.uniforms.uGrow.value = 0; m.userData.item = it; this.room.add(m); this.items[slot] = it; this.dirty = true;
    if (slot === 'window') { const [a, b, y] = def.glass; this.glass.scale.set(a, b, 1); this.glass.position.set(S.at[0], S.at[1] + (y || 0) * .55, S.at[2] + .03); this.gu.uRound.value = def.round ? 1 : 0; if (id === 'win_arch') { this.glass.scale.set(.62, .84, 1); this.glass.position.y = S.at[1] + .17; } }
    if (slot === 'table') this.placeCookie(); if (slot === 'lamp') this.setLamp(); if (def.clock) this.clock(it); if (def.photo && this.photoTex) this.photo(it);
  }
  drop(slot) { const o = this.items[slot]; if (o) { o.mesh.removeFromParent(); o.mesh.material.dispose(); delete this.items[slot]; this.dirty = true; } }
  setLamp() { const it = this.items.lamp; if (!it) return; const l = it.def.light, a = SLOTS.lamp.at; lamp.uLamp.value.set(a[0] + l[0], a[1] + l[1], a[2] + l[2] + .5, lamp.uNight.value > .5 && this.lampOn !== false ? .62 : 0); }
  toggleLamp() { this.lampOn = this.lampOn === false; this.setLamp(); return this.lampOn; }
  clock(it) { const hand = (w, l, c, z) => { const g = new THREE.BoxGeometry(w, l, .02); g.translate(0, l / 2 - .02, 0); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c })); m.position.z = z; it.mesh.add(m); return m; }; it.hh = hand(.035, .17, '#4A2F3C', .1); it.mh = hand(.024, .25, '#FF7DA2', .115); }
  photo(it) { const [a, b] = it.def.photo; if (it.ph) { it.ph.removeFromParent(); it.ph.material.dispose(); it.ph = null; } if (!this.photoTex) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(a * 2, b * 2), new THREE.MeshBasicMaterial({ map: this.photoTex, color: this.night ? '#c3b8e2' : '#ffffff' })); m.position.z = .07; it.mesh.add(m); it.ph = m; }
  setPhoto(img) { this.photoTex?.dispose(); const t = this.photoTex = img ? new THREE.Texture(img) : null; if (t) { t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; } for (const k in this.items) if (this.items[k].def.photo) this.photo(this.items[k]); }
  time(name) { const T = TIMES[name]; this.back.set(name === 'day' ? ['#BDE3FB', '#FFE3EB', '#FFF0DF'] : T.sky, true); ['uA', 'uB', 'uC'].forEach((k, i) => this.gu[k].value.copy(V(T.sky[i]))); lamp.uNight.value = name === 'night' ? 1 : 0; const sun = { dawn: ['#FFE1C9', .16, .5], day: ['#FFF3C9', .2, 0], sunset: ['#FFB070', .32, .75], night: ['#B9C4FF', .1, -.4] }[name]; this.fu.uSun.value.copy(V(sun[0])); this.fu.uSunK.value = sun[1]; this.fu.uSlide.value = sun[2]; this.night = name === 'night'; this.setLamp(); const ph = this.items.frame?.ph; if (ph) ph.material.color.set(this.night ? '#c3b8e2' : '#ffffff'); document.documentElement.style.setProperty('--hud', this.night ? '#fff' : '#4A2F3C'); }

  // ---------- 친구들 ----------
  async invite(list, skins = {}) {
    const keep = new Set(list); for (const p of this.pals.slice()) if (!keep.has(p.id)) { p.f.root.removeFromParent(); this.pals.splice(this.pals.indexOf(p), 1); }
    await Promise.all(list.map(async (id, i) => { let p = this.pals.find(q => q.id === id); if (p) { if (skins[id] != null) p.f.skin = skins[id]; return; } const f = await friend(id, { res: 36, skin: skins[id] }); if (this.pals.find(q => q.id === id) || !keep.has(id)) return; const [x, z] = this.spot(); p = new Pal(f, x, z); p.born = this.t + i * .12; f.root.scale.setScalar(.001); this.room.add(f.root); this.pals.push(p); if (this.night && i % 2 && this.pals.length > 1) this.doze(p); }));
  }
  doze(p) { p.sleep = true; p.f.setMood('sleep'); p.wait = 1e9; }
  spot() { for (let i = 0; i < 40; i++) { const x = -1.75 + Math.random() * 3.6, z = -.75 + Math.random() * 3.3; if (this.clear(x, z)) return [x, z]; } return [0, .8]; }
  behind(x, z) { return [[1.72, 1.28, 1.15], [-2.32, 1.72, 1]].some(([a, b, r]) => b - z > -.3 && b - z < 2.1 && Math.abs(x - a) < r); }
  clear(x, z, me, alone) { const ob = [[1.72, 1.28, 1.15], [-2.32, 1.72, 1.0], [2.12, -1.02, 1.15], [-1.98, -2.02, 1.55], [-.52, -2.52, .9], [-2.76, -.12, .75]]; return ob.every(([a, b, r]) => Math.hypot(x - a, z - b) > r) && (alone || this.pals.every(p => p === me || Math.hypot(x - (p.tx ?? p.x), z - (p.tz ?? p.z)) > 1.02)); }
  hitPal(px, py) {                                          // 화면 좌표 → 친구와 닿은 지점
    const r = this.ray(px, py); let best = null, bd = 1e9; for (const p of this.pals) { const c = new THREE.Vector3(p.x, p.y + p.f.y * FS + .44 * FS, p.z), R = .56 * FS, oc = r.o.clone().sub(c), b = oc.dot(r.d), q = oc.lengthSq() - R * R, D = b * b - q; if (D < 0) continue; const t = -b - Math.sqrt(D); if (t < bd) { bd = t; best = { p, w: r.o.clone().addScaledVector(r.d, t) }; } } return best;
  }
  ray(px, py) { const c = this.camera, n = new THREE.Vector3(px / this.W * 2 - 1, 1 - py / this.H * 2, .5).unproject(c), o = c.position.clone(); return { o, d: n.sub(o).normalize() }; }
  local(p, w) { return p.f.mesh.worldToLocal(w.clone()); }
  hitItem(px, py) { const R = new THREE.Raycaster(); R.set(this.ray(px, py).o, this.ray(px, py).d); const ms = Object.values(this.items).map(i => i.mesh); if (this.mach) ms.push(this.mach); if (this.cookie && this.cookie.visible) { const b = new THREE.Sphere(this.cookie.position.clone().add(new THREE.Vector3(0, .1, 0)), .34); if (R.ray.intersectsSphere(b)) return 'cookie'; } const h = R.intersectObjects(ms, false)[0]; if (!h) return null; return h.object === this.mach ? 'machine' : h.object.userData.item.slot; }
  // 3D 위치 → 화면 좌표 (배지와 말풍선용)
  screen(x, y, z) { const v = new THREE.Vector3(x, y, z).project(this.camera); return [(v.x + 1) / 2 * this.W, (1 - v.y) / 2 * this.H]; }
  headOf(p) { return this.screen(p.x, p.y + p.f.y * FS + p.f.H * FS * 1.12, p.z); }
  look(p) { this.focus = p; if (p) { p.path = null; p.wait = 1e9; p.ty = 0; if (p.sleep) { p.sleep = false; p.f.setMood('idle'); } if (this.behind(p.x, p.z)) { let b = null, bd = 9; for (let x = -1.3; x < .9; x += .2) for (let z = .3; z < 2.5; z += .2) { const d = Math.hypot(x - p.x, z - p.z); if (d < bd && !this.behind(x, z) && this.clear(x, z, p, true)) { b = { x, z, y: 0 }; bd = d; } } if (b) { p.path = b; p.tx = b.x; p.tz = b.z; p.seat = null; } } } else for (const q of this.pals) { if (q.wait > 1e6 && !q.sleep) q.wait = 2 + Math.random() * 2; } }

  // 단둘이 이야기할 땐 앞을 가린 친구들이 슬쩍 비켜 준다
  clearFor(p) { const px = p.path ? p.path.x : p.x, pz = p.path ? p.path.z : p.z; for (const q of this.pals) { if (q === p || q.seat) continue; const dx = q.x - px, dz = q.z - pz; if (Math.abs(dx) < 1.25 && dz > -.5) { const s = dx >= 0 ? 1 : -1; let x = clamp(px + s * 1.5, -2.6, 2.6), z = clamp(q.z - .9, -1.2, 2.2); if (Math.abs(x - px) < 1.2) x = clamp(px - s * 1.5, -2.6, 2.6); q.path = { x, z, y: 0 }; q.tx = x; q.tz = z; } q.ty = clamp(Math.atan2(px - q.x, Math.max(.3, pz - q.z + 1)) * .7, -.8, .8); } }
  resize(W, H) { this.W = W; this.H = H; const c = this.camera; c.aspect = W / H; c.updateProjectionMatrix(); this.back.u.uAsp.value = W / H; this.cam = null; }
  enter() { this.dirty = true; } leave() { }
  update(dt) {
    this.t += dt; const t = this.t; this.back.update(dt); this.air.update(dt); if (this.dirty && this.gl) this.bakeShadow(this.gl);
    for (const k in this.items) { const it = this.items[k]; it.t += dt; const u = it.mesh.material.uniforms; if (it.k < 1 && it.t > 0) { it.k = Math.min(1, it.k + dt * 2.6); u.uGrow.value = it.k >= 1 ? 1 : easeBack(it.k, 2.2); } u.uHi.value = this.edit === k ? 1 : 0; if (it.hh) { const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60; it.mh.rotation.z = -m / 60 * 6.2832; it.hh.rotation.z = -(d.getHours() % 12 + m / 60) / 12 * 6.2832; } if (it.def.sway) it.mesh.rotation.z = Math.sin(t * .8) * .02; if (it.nudge) { it.nudge.step(dt); const k = 1 + it.nudge.x * .06; it.def.lie ? it.mesh.scale.set(1.16 * k, 1.16 * k, 1) : it.mesh.scale.setScalar(k); } }
    if (this.mach) { const k = this.ready ? Math.max(0, Math.sin(t * 2.2)) ** 8 : 0; this.mach.rotation.z = Math.sin(t * 34) * .035 * k; this.mach.scale.set(1.08, 1.08 * (1 + k * .02), 1.08); }
    // 친구들의 하루
    for (const p of this.pals) this.live(p, dt, t);
    // 카메라
    const fr = this.fr = this.fr || { ...this.free }, fe = 1 - Math.exp(-dt * 7); fr.t += (this.free.t - fr.t) * fe; fr.b += (this.free.b - fr.b) * fe; const H = this.H, W = this.W, c = this.camera, f = c.fov * Math.PI / 180, hh = Math.tan(f / 2), avail = H - fr.t - fr.b; this.yaw.t = this.yawT; this.pit.t = this.pitT; const ya = this.yaw.step(dt), pi = .47 + this.pit.step(dt);
    const Dw = 3.72 / (hh * c.aspect), Dh = 4.25 / hh * (H / avail), D = Math.max(Dw, Dh); let tx = 0, ty = 1.85, tz = 0, d = D * (this.zoomIn ? 1 : 1), yaw = ya, pit = pi, off = (fr.t + avail / 2 - H / 2);
    const Z = this.edit && SLOTS[this.edit] ? SLOTS[this.edit].at : null; this.zk = (this.zk || 0) + ((Z ? 1 : 0) - (this.zk || 0)) * (1 - Math.exp(-dt * 4)); if (Z) { const q = this.zq = this.zq || [...Z]; for (let i = 0; i < 3; i++) q[i] += (Z[i] - q[i]) * (1 - Math.exp(-dt * 5)); } if (this.zk > .001 && this.zq) { const q = this.zq, k = this.zk * .34; tx = q[0] * k; ty = lerp(ty, q[1] + .5, k); d *= 1 - k * .5; } const F = this.focus; this.fk += ((F ? 1 : 0) - this.fk) * (1 - Math.exp(-dt * 5.5)); if (F) { this.lf = F; } const k = this.fk; if (k > .001 && this.lf) { const q = this.lf; const fd = Math.max(1.12 / (hh * c.aspect), 1.12 / hh * (H / (H - 380))); tx = lerp(tx, q.x, k); ty = lerp(ty, q.y + .56 * FS, k); tz = lerp(tz, q.z, k); d = lerp(D, fd, k); yaw = lerp(yaw, 0, k); pit = lerp(pit, .3, k); off = lerp(off, -(this.fo ?? 70), k); }
    c.position.set(tx + Math.sin(yaw) * Math.cos(pit) * d, ty + Math.sin(pit) * d, tz + Math.cos(yaw) * Math.cos(pit) * d); c.near = Math.max(.5, d - 12); c.far = d + 26; c.lookAt(tx, ty, tz); c.setViewOffset(W, H, 0, -off, W, H); c.updateMatrixWorld();
    this.spr.update(dt); this.bits.update(dt); this.cb.frame?.(dt);
  }
  live(p, dt, t) {
    const f = p.f; if (t < p.born) return; p.s = Math.min(1, p.s + dt * 2.8); if (p.s < 1 && !p.pop) { p.pop = 1; f.sq.kick(5); this.spr.sparkle(p.x, .7, 6, .7, [1, .92, .7], p.z + .5); }
    p.wait -= dt; if (!p.path && p.wait < 0 && !f.grabbed) {
      const r = Math.random(), it = ['sofa', 'bed'][Math.random() * 2 | 0], seat = this.items[it]?.def.seat;
      if (r < .16 && seat && !p.seat && !this.pals.some(q => q.seat === it)) { const S = SLOTS[it], a = S.rot * Math.PI / 180, [sx, sy, sz] = seat; p.path = { x: S.at[0] + sx * Math.cos(a) + sz * Math.sin(a), z: S.at[2] - sx * Math.sin(a) + sz * Math.cos(a), y: sy, seat: it }; }
      else if (r < .62) { const [x, z] = this.spot(); if (this.clear(x, z, p)) p.path = { x, z, y: 0 }; else p.wait = 1; } else if (r < .72) { f.wave(); f.express('happy', 'open', 1.2); p.wait = 3; } else if (r < .8) { f.express('happy', 'yawn', 1.6); p.wait = 3.5; } else if (r < .88) { f.spin(); f.hop(3); p.wait = 3; } else { const o = this.pals.find(q => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < 1.9); if (o) { p.ty = Math.atan2(o.x - p.x, o.z - p.z) * .6; o.ty = Math.atan2(p.x - o.x, p.z - o.z) * .6; f.hop(2); o.f.hop(2.4); f.express('happy', 'cat', 1.6); o.f.express('happy', 'smile', 1.6); this.spr.hearts((p.x + o.x) / 2, 1.2, 3, [1, .5, .65], (p.z + o.z) / 2 + .6, .15); p.back = 1.8; } p.wait = 4; }
      if (p.path) { p.tx = p.path.x; p.tz = p.path.z; p.seat = null; }
    }
    if (p.back) { p.back -= dt; if (p.back <= 0) { p.back = 0; for (const q of this.pals) q.ty *= .2; } }
    if (p.path) { const dx = p.path.x - p.x, dz = p.path.z - p.z, d = Math.hypot(dx, dz), last = d < .62; p.ty = clamp(Math.atan2(dx, dz), -1.1, 1.1); if (f.y <= .001 && f.vy <= 0) { if (d < .05) { p.x = p.path.x; p.z = p.path.z; p.y = p.path.y; p.seat = p.path.seat || null; p.path = null; p.tx = p.tz = undefined; p.ty = this.focus === p ? 0 : (Math.random() - .5) * .5; p.wait = this.focus === p ? 1e9 : 3 + Math.random() * 6; } else { f.hop(last && p.path.y > p.y ? 4.2 : last ? 2.4 : 2.6); p.hx = p.x; p.hz = p.z; p.hy = p.y; const s = Math.min(1, .55 / d); p.nx = p.x + dx * s; p.nz = p.z + dz * s; p.ny = s >= 1 || last ? p.path.y : 0; if (last) { p.nx = p.path.x; p.nz = p.path.z; } p.hv = f.vy; } } if (f.y > .001 || f.vy > 0) { const k = clamp(1 - (f.vy + p.hv) / (2 * p.hv)); p.x = lerp(p.hx, p.nx, k); p.z = lerp(p.hz, p.nz, k); p.y = lerp(p.hy, p.ny, k); } }
    if (p.sleep && Math.random() < dt * .7) this.spr.add({ k: SPR.zzz, hold: true, x: p.x + .35, y: p.y + 1.15, z: p.z + .4, vx: .16, vy: .4, s0: .05, s1: .13, a: .9, life: 1.7, c: [.75, .7, 1] });
    p.yaw += (p.ty - p.yaw) * (1 - Math.exp(-dt * 7)); f.root.position.set(p.x, p.y, p.z); f.root.rotation.set(0, p.yaw, 0); f.root.scale.setScalar(FS * easeBack(p.s, 2)); f.update(dt);
    if (!p.sh) { p.sh = new THREE.Mesh(this.shG || (this.shG = new THREE.CircleGeometry(1, 24)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC: ENV.uniforms.uAoTint, uK: { value: 1 } }, vertexShader: 'varying vec2 vU; void main(){ vU = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'precision mediump float; varying vec2 vU; uniform vec3 uC; uniform float uK; void main(){ float a = smoothstep(1.,.15,length(vU)); gl_FragColor = vec4(uC*.7, a*.5*uK); }' })); p.sh.rotation.x = -Math.PI / 2; p.sh.renderOrder = 1; f.root.add(p.sh); } p.sh.position.set(.04, .018 - 0, .02); const g = Math.max(.3, 1 - f.y * .8); p.sh.scale.set(.62 * g, .5 * g, 1); p.sh.material.uniforms.uK.value = g;
  }
}
