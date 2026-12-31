// 방울, 껍질 조각, 별사탕, 반짝이. 전부 인스턴싱 두 번으로 끝낸다.
import * as THREE from '../../vendor/three-slim.js';
import { ENV } from './env.js';
import { rgb } from './sdf.js';

const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);

// ---------- 입체 알갱이 (젤리 방울 / 왁스 조각 / 별사탕) ----------
export class Bits {
  constructor(max = 260) {
    this.max = max; this.list = [];
    const src = new THREE.IcosahedronGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', src.getAttribute('position')); g.setAttribute('normal', src.getAttribute('position'));
    this.a = {}; for (const k of ['iPos', 'iCol', 'iRot']) { const b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); this.a[k] = b; }
    this.geo = g; g.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({ transparent: true, uniforms: { ...ENV.uniforms }, vertexShader: /* glsl */`
      attribute vec4 iPos, iCol, iRot; varying vec3 vN, vP; varying vec4 vC; varying float vK;
      void main(){ vec3 p = position, n = normal; float k = iRot.w; vK = k;
        if (k > .5 && k < 1.5) { p.z *= .16; p.xy *= 1. + .35*sin(vec2(iRot.x*9., iRot.y*7.) + p.yx*3.); n = normalize(vec3(n.xy*.3, n.z)); }
        if (k > 1.5) { float a = atan(p.y, p.x), s = 1. + .3*cos(a*5.); p.xy *= s; p.z *= .62; n = normalize(vec3(n.xy, n.z*1.4)); }
        float cx = cos(iRot.x), sx = sin(iRot.x), cy = cos(iRot.y), sy = sin(iRot.y), cz = cos(iRot.z), sz = sin(iRot.z);
        mat3 m = mat3(cz,sz,0.,-sz,cz,0.,0.,0.,1.) * mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy) * mat3(1.,0.,0.,0.,cx,sx,0.,-sx,cx);
        p = m * p; n = m * n; vP = position; vC = iCol; vec4 w = modelMatrix * vec4(iPos.xyz + p*iPos.w, 1.); vN = normalize(mat3(modelMatrix)*n); gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: /* glsl */`
      precision highp float; uniform vec3 uKeyCol, uShade; varying vec3 vN, vP; varying vec4 vC; varying float vK;
      void main(){ vec3 N = normalize(vN); vec3 c = vC.rgb, deep = pow(c, vec3(1.7)), lite = mix(c, vec3(1.), .5); vec3 col;
        if (vK < .5) { col = mix(mix(c,deep,.5), lite, smoothstep(-.6,.8,dot(N, normalize(vec3(.55,-.8,.3))))); col = mix(col, vec3(1.), smoothstep(.9,.96,dot(N, normalize(vec3(-.4,.55,.75))))); }
        else { float w = smoothstep(-.4,.8,dot(N, normalize(vec3(-.42,.72,.62)))); col = c * mix(uShade, vec3(1.), w); col += pow(max(dot(N, normalize(vec3(-.3,.5,.8))),0.), 22.) * .45; }
        gl_FragColor = vec4(col * mix(vec3(1.), uKeyCol, .2), vC.a); }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  // kind 0 방울 / 1 껍질 / 2 별사탕
  add(o) { if (this.list.length >= this.max) this.list.shift(); this.list.push({ vx: 0, vy: 0, vz: 0, g: 16, r: .1, life: .7, t: 0, kind: 0, rx: rnd(6), ry: rnd(6), rz: rnd(6), sx: rnd(-7, 7), sy: rnd(-7, 7), sz: rnd(-5, 5), drag: .6, floor: null, ...o }); }
  burst(x, y, z, col, n = 7, pow = 4.4, r = .1) { for (let i = 0; i < n; i++) { const a = rnd(6.283), s = pow * rnd(.35, 1); this.add({ x: x + Math.cos(a) * .2, y: y + Math.sin(a) * .2, z, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 1.4, vz: rnd(1, 5), r: r * rnd(.45, 1.25), c: col, life: rnd(.38, .72) }); } }
  shards(x, y, z, n = 9, pow = 4, r = .13, col = [1, .975, .94]) { for (let i = 0; i < n; i++) { const a = rnd(6.283), s = pow * rnd(.3, 1); this.add({ kind: 1, x: x + Math.cos(a) * .3, y: y + Math.sin(a) * .3, z, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 1.6, vz: rnd(1, 5), r: r * rnd(.5, 1.3), c: col, life: rnd(.55, .95), g: 19 }); } }
  update(dt) {
    const P = this.a.iPos.array, C = this.a.iCol.array, T = this.a.iRot.array; let n = 0;
    for (let i = this.list.length - 1; i >= 0; i--) { const o = this.list[i]; o.t += dt; if (o.t >= o.life) this.list.splice(i, 1); }
    for (const o of this.list) {
      if (o.t < 0) continue;
      if (o.home) { const k = Math.min(1, o.t / o.life), e = k * k * (3 - 2 * k), q = 1 - e; o.x = o.x0 * q * q + o.mx * 2 * q * e + o.home[0] * e * e; o.y = o.y0 * q * q + o.my * 2 * q * e + o.home[1] * e * e; o.z = o.z0 + Math.sin(k * 3.14) * 1.5; }
      else { const d = Math.exp(-o.drag * dt); o.vx *= d; o.vy = o.vy * d - o.g * dt; o.vz -= 9 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.floor != null && o.y < o.floor + o.r) { o.y = o.floor + o.r; o.vy *= -.35; o.vx *= .7; o.vz *= .7; o.sx *= .4; o.sy *= .4; o.sz *= .4; } else if (o.z < .05 && o.floor == null) { o.z = .05; o.vz *= -.3; } }
      o.rx += o.sx * dt; o.ry += o.sy * dt; o.rz += o.sz * dt; const k = o.t / o.life, s = o.r * (o.home ? 1 : k > .62 ? 1 - (k - .62) / .38 : Math.min(1, o.t * 18)), j = n++ * 4;
      P[j] = o.x; P[j + 1] = o.y; P[j + 2] = o.z; P[j + 3] = Math.max(.0001, s); C[j] = o.c[0]; C[j + 1] = o.c[1]; C[j + 2] = o.c[2]; C[j + 3] = 1; T[j] = o.rx; T[j + 1] = o.ry; T[j + 2] = o.rz; T[j + 3] = o.kind;
    }
    this.geo.instanceCount = n; for (const k in this.a) this.a[k].needsUpdate = true;
  }
  // 별사탕이 목적지로 포르르 날아가는 연출
  fly(x, y, to, n = 3, col = [1, .82, .35], done) { for (let i = 0; i < n; i++) { const a = rnd(6.283); this.add({ kind: 2, x, y, z: 1, x0: x, y0: y, z0: 1, mx: x + Math.cos(a) * 2.2, my: y + Math.sin(a) * 2.2 + 1, home: to, r: .2, c: col, life: .62 + i * .07, t: -i * .05 }); } if (done) setTimeout(done, 620); }
}

// ---------- 납작한 빛 (고리 / 번짐 / 반짝 / 하트) ----------
export const SPR = { glow: 0, ring: 1, spark: 2, heart: 3, dot: 4, zzz: 5, note: 6 };
export class Sprites {
  constructor(max = 120, additive = false) {
    this.max = max; this.list = []; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = {}; for (const k of ['iPos', 'iCol', 'iRot']) { const b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); this.a[k] = b; }
    this.geo = g; g.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: /* glsl */`
      attribute vec4 iPos, iCol, iRot; varying vec2 vU; varying vec4 vC; varying vec2 vS;
      void main(){ vU = position.xy; vC = iCol; vS = iRot.yz; float c = cos(iRot.x), s = sin(iRot.x); vec4 w = viewMatrix * modelMatrix * vec4(iPos.xyz, 1.); w.xy += mat2(c,s,-s,c) * position.xy * iPos.w; gl_Position = projectionMatrix * w; }`, fragmentShader: /* glsl */`
      precision highp float; varying vec2 vU; varying vec4 vC; varying vec2 vS;
      float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p-a, d = b-a; return length(q - d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
      void main(){ float r = length(vU), a = 0.; int k = int(vS.x + .5);
        if (k == 0) a = pow(max(1.-r,0.), 2.);
        else if (k == 1) a = smoothstep(vS.y, vS.y*.45, abs(r - (.96 - vS.y))) ;
        else if (k == 2) { vec2 q = abs(vU); a = smoothstep(.05,.0, q.x*q.y - .012*(1.-r)) * smoothstep(1.,.2,r); a = max(a, smoothstep(.26,.0,r)); }
        else if (k == 3) { vec2 p = vU*1.12; p.y = -p.y; p.y += .12; p.x = abs(p.x); float d = p.y + p.x > .0 && false ? 0. : 0.; vec2 q = vec2(p.x, -p.y); q.y += .55; float h = (q.x + q.y > 1.) ? sqrt(dot(q-vec2(.25,.75), q-vec2(.25,.75))) - sqrt(2.)/4. : sqrt(min(dot(q-vec2(0.,1.),q-vec2(0.,1.)), dot(q-.5*max(q.x+q.y,0.), q-.5*max(q.x+q.y,0.)))) * sign(q.x-q.y); a = smoothstep(.03,-.03,h); }
        else if (k == 4) a = smoothstep(1.,.86,r);
        else if (k == 5) { float d = min(min(seg(vU,vec2(-.5,.5),vec2(.5,.5)), seg(vU,vec2(.5,.5),vec2(-.5,-.5))), seg(vU,vec2(-.5,-.5),vec2(.5,-.5))); a = smoothstep(.2,.12,d); }
        else { float d = min(length((vU - vec2(-.28,-.5))*vec2(1.,1.25)) - .22, seg(vU, vec2(-.1,-.45), vec2(-.1,.6)) - .0); d = min(d, seg(vU, vec2(-.1,.6), vec2(.42,.3))); a = smoothstep(.12,.04,d); }
        a *= vC.a; if (a < .004) discard; gl_FragColor = vec4(vC.rgb, a); }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
  }
  // curve(k)→{s,a} 로 크기/투명도. 없으면 살짝 커지며 사라진다
  add(o) { if (this.list.length >= this.max) this.list.shift(); this.list.push({ t: 0, life: .5, k: 0, x: 0, y: 0, z: .9, s0: .2, s1: 1, a: 1, w: .12, rot: 0, vr: 0, vx: 0, vy: 0, c: [1, 1, 1], ...o }); }
  ring(x, y, col, s = .95, z = .9) { this.add({ k: SPR.ring, x, y, z, s0: s * .35, s1: s, c: col, life: .34, w: .16, a: .9 }); }
  sparkle(x, y, n = 5, r = .7, col = [1, 1, 1], z = 1) { for (let i = 0; i < n; i++) { const a = rnd(6.283), d = r * rnd(.3, 1); this.add({ k: SPR.spark, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, z, s0: .02, s1: rnd(.12, .3), pop: true, c: col, life: rnd(.35, .8), t: -rnd(.22), rot: rnd(1.5) }); } }
  hearts(x, y, n = 4, col = [1, .45, .6], z = 1, s = .2) { for (let i = 0; i < n; i++) this.add({ k: SPR.heart, x: x + rnd(-.4, .4), y: y + rnd(0, .3), z, vx: rnd(-.35, .35), vy: rnd(.7, 1.5), s0: s * .3, s1: s * rnd(.7, 1.2), hold: true, c: col, life: rnd(.8, 1.4), t: -i * .09, rot: rnd(-.3, .3) }); }
  update(dt) {
    const P = this.a.iPos.array, C = this.a.iCol.array, T = this.a.iRot.array; let n = 0;
    for (let i = this.list.length - 1; i >= 0; i--) { const o = this.list[i]; o.t += dt; if (o.t >= o.life) { if (o.loop) { o.t = 0; o.loop(o); } else this.list.splice(i, 1); } }
    for (const o of this.list) {
      if (o.t < 0) continue; const k = o.t / o.life, e = 1 - (1 - k) ** 3, j = n++ * 4; o.x += o.vx * dt; o.y += o.vy * dt; o.rot += o.vr * dt;
      let s = o.s0 + (o.s1 - o.s0) * e, a = o.a * (1 - k) ** .8; if (o.pop) { s = o.s1 * Math.sin(k * 3.1416); a = o.a; } if (o.hold) { s = o.s0 + (o.s1 - o.s0) * Math.min(1, k * 5); a = o.a * Math.min(1, (1 - k) * 2.4); } if (o.fade) { s = o.s1; a = o.a * Math.sin(k * 3.1416); }
      P[j] = o.x; P[j + 1] = o.y; P[j + 2] = o.z; P[j + 3] = s; C[j] = o.c[0]; C[j + 1] = o.c[1]; C[j + 2] = o.c[2]; C[j + 3] = a; T[j] = o.rot; T[j + 1] = o.k; T[j + 2] = o.w;
    }
    this.geo.instanceCount = n; for (const k in this.a) this.a[k].needsUpdate = true;
  }
}

// ---------- 배경 하늘 ----------
export class Backdrop {
  constructor() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.u = { uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector3() }, uPat: { value: 0 }, uPulse: { value: 0 }, uAsp: { value: .5 }, uTime: ENV.uniforms.uTime };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthWrite: false, uniforms: this.u, vertexShader: 'varying vec2 vU; void main(){ vU = position.xy*.5+.5; gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: /* glsl */`
      precision highp float; varying vec2 vU; uniform vec3 uA, uB, uC; uniform float uPat, uPulse, uAsp, uTime;
      float blob(vec2 p, vec2 c, float r){ return smoothstep(r, 0., length(p - c)); }
      void main(){ vec2 p = vec2(vU.x*uAsp, vU.y); vec3 c = mix(uC, uB, smoothstep(0., .52, vU.y)); c = mix(c, uA, smoothstep(.45, 1., vU.y));
        c = mix(c, mix(uA, vec3(1.), .5), blob(p, vec2(.12 + .05*sin(uTime*.13), .72), .42) * .4); c = mix(c, mix(uC, vec3(1.), .4), blob(p, vec2(.42 + .04*sin(uTime*.17+2.), .3), .4) * .4);
        if (uPat > .5) { vec2 g = p * 26.; g = mat2(.707,-.707,.707,.707)*g; vec2 f = fract(g)-.5; float d = smoothstep(.13,.09,length(f)); c = mix(c, vec3(1.), d*.14); }
        c += uPulse * .1 * smoothstep(1., .2, length(vU - .5)); float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453); c += (n-.5)/255.;
        gl_FragColor = vec4(c, 1.); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10;   // 맨 뒤에 있지만 맨 나중에: 앞에 가려진 곳은 아예 칠하지 않는다
    this.to = null;
  }
  set(sky, now = false) { this.to = sky.map(rgb); if (now) ['uA', 'uB', 'uC'].forEach((k, i) => this.u[k].value.set(...this.to[i])); }
  // moving: 하늘색이 아직 바뀌는 중인지
  update(dt) { if (!this.to) return; const e = 1 - Math.exp(-dt * 2.4); let far = 0; ['uA', 'uB', 'uC'].forEach((k, i) => { const v = this.u[k].value, t = this.to[i]; far = Math.max(far, Math.abs(t[0] - v.x), Math.abs(t[1] - v.y), Math.abs(t[2] - v.z)); v.x += (t[0] - v.x) * e; v.y += (t[1] - v.y) * e; v.z += (t[2] - v.z) * e; }); this.moving = far > .002; this.u.uPulse.value *= Math.exp(-dt * 5); }
}
