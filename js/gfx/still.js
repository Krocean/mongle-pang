// 움직이지 않는 것(방, 가구, 하늘)은 한 번만 그려 사진처럼 들고 있는다.
// 카메라가 멈추면 색과 깊이를 찍어 두고, 그다음부터는 사진 한 장 위에 움직이는 것(친구, 눈, 반짝이)만 그린다.
// 단둘이 볼 때는 사진의 먼 곳을 부드럽게 흐려서 눈이 친구 얼굴로 간다.
//   층 0 = 늘 새로 그리는 것 / 층 1 = 사진에 찍히는 것 / 층 2 = 사진에 찍히지만 깊이는 남기지 않는 것(하늘, 창밖)
import * as THREE from '../../vendor/three-slim.js';
export const LIVE = 0, STILL = 1, FLAT = 2;
const M = new THREE.Matrix4(), S = new THREE.Vector2(), TRI = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g; };
const pass = (uniforms, fragmentShader, more = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'precision highp float; precision highp sampler2D;' + fragmentShader, ...more });

export class Still {
  // swap(켜기): 깊이를 찍는 동안 재질을 가벼운 것으로 바꿔 끼우는 함수. 없으면 모두 같은 재질로 찍는다(점을 셰이더가 옮기는 젤리는 그러면 모양이 망가진다)
  constructor(scene, swap = (on) => { scene.overrideMaterial = on ? this.bare : null; }) {
    this.scene = scene; this.swap = swap; this.on = false; this.calm = 0; this.key = this.shot = NaN; this.now = new Float64Array(16); this.at = new Float64Array(16); this.w = this.h = 0; this.soft = 0; this.want = 0; this.far = 1; this.sharp = false;
    this.u = { uC: { value: null }, uD: { value: null }, uS: { value: null }, uK: { value: 0 }, uZ: { value: new THREE.Vector4() }, uPx: { value: new THREE.Vector2() }, uOn: { value: 0 } };   // uOn: 지금 사진 위에 그리는 중인지
    const LIN = 'float far(float d){ return uZ.x / (uZ.y - d); } float coc(float d){ return smoothstep(uZ.z, uZ.w, far(d)); }';
    this.quad = new THREE.Mesh(TRI(), pass(this.u, `uniform sampler2D uC, uD, uS; uniform float uK; uniform vec4 uZ; uniform vec2 uPx; ${LIN}
      void main(){ ivec2 p = ivec2(gl_FragCoord.xy); float d = texelFetch(uD, p, 0).r; vec3 c = texelFetch(uC, p, 0).rgb; if (uK > .004) c = mix(c, texture2D(uS, gl_FragCoord.xy * uPx).rgb, coc(d) * uK); gl_FragColor = vec4(c, 1.); gl_FragDepth = d; }`, { depthFunc: THREE.AlwaysDepth }));
    this.quad.frustumCulled = false; this.quad.renderOrder = -20; this.quad.visible = false; scene.add(this.quad);
    this.bare = new THREE.ShaderMaterial({ colorWrite: false, vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }' });
    // 흐리기: 뒤쪽 색만 모아서(가까운 물건 색이 번지지 않게) 절반 크기로 두 번 훑는다
    this.bu = { uT: { value: null }, uD: this.u.uD, uZ: this.u.uZ, uV: { value: new THREE.Vector2() }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 1 } };
    this.blur = pass(this.bu, `uniform sampler2D uT, uD; uniform vec4 uZ; uniform vec2 uV, uPx; uniform float uFirst; ${LIN}
      void main(){ vec2 u = gl_FragCoord.xy * uPx; vec3 s = vec3(0.); float t = 0., a = 0., n = 0.;
        for (int i = -8; i < 9; i++) { vec2 q = u + uV * float(i); vec4 c = texture2D(uT, q); float g = exp(-float(i*i) / 26.), k = uFirst > .5 ? coc(texture2D(uD, q).r) : c.a; s += c.rgb * g * (k + .002); t += g * (k + .002); a += g * k; n += g; }
        gl_FragColor = vec4(s / t, a / n); }`, { depthTest: false, depthWrite: false });
    this.post = new THREE.Scene(); this.full = new THREE.Mesh(TRI(), this.blur); this.full.frustumCulled = false; this.post.add(this.full); this.pc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  free() { for (const k of ['col', 'rt', 'b1', 'b2']) { this[k]?.depthTexture?.dispose(); this[k]?.dispose(); this[k] = null; } this.w = this.h = 0; this.shot = NaN; this.on = this.quad.visible = false; this.u.uC.value = this.u.uD.value = this.u.uS.value = null; }
  size(gl) {
    gl.getDrawingBufferSize(S); if (S.x === this.w && S.y === this.h) return; this.free(); const w = this.w = S.x, h = this.h = S.y, near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
    this.col = new THREE.FramebufferTexture(w, h); this.col.minFilter = this.col.magFilter = THREE.LinearFilter; this.rt = new THREE.WebGLRenderTarget(w, h, { ...near, format: THREE.RedFormat, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); this.u.uC.value = this.col; this.u.uD.value = this.rt.depthTexture; this.u.uPx.value.set(1 / w, 1 / h);
  }
  // 사진 한 장 찍기: 색은 화면에 그린 것을 그대로 복사하고(가장자리가 매끈하다), 깊이는 모양만 한 번 더 그려서 얻는다
  shoot(gl, cam) {
    this.size(gl); const s = this.scene; this.quad.visible = false; cam.layers.mask = 1 << STILL | 1 << FLAT; gl.render(s, cam); gl.copyFramebufferToTexture(this.col);
    cam.layers.mask = 1 << STILL; this.swap(true); gl.setRenderTarget(this.rt); gl.render(s, cam); this.swap(false); gl.setRenderTarget(null);
    const n = cam.near, f = cam.far; this.u.uZ.value.set(f * n / (f - n), f / (f - n), this.far + .9, this.far + 4.6); this.sharp = false;
  }
  bokeh(gl) {
    const w = this.w >> 1, h = this.h >> 1; if (!this.b1) { const o = { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; this.b1 = new THREE.WebGLRenderTarget(w, h, o); this.b2 = new THREE.WebGLRenderTarget(w, h, o); }
    const B = this.bu, r = h / 844 * 1.15; B.uPx.value.set(1 / w, 1 / h); B.uT.value = this.col; B.uFirst.value = 1; B.uV.value.set(r / w, 0); gl.setRenderTarget(this.b1); gl.render(this.post, this.pc); B.uT.value = this.b1.texture; B.uFirst.value = 0; B.uV.value.set(0, r / h); gl.setRenderTarget(this.b2); gl.render(this.post, this.pc); gl.setRenderTarget(null); this.u.uS.value = this.b2.texture; this.sharp = true;
  }
  // key: 사진 속 물건들의 상태 번호. 카메라와 번호가 세 번 연달아 같으면 찍고, 달라지면 그 순간부터 다시 다 그린다
  render(gl, cam, key, dt) {
    this.u.uOn.value = 0;
    const e = M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements; let same = key === this.key, hit = key === this.shot; for (let i = 0; i < 16; i++) { if (e[i] !== this.now[i]) same = false; if (e[i] !== this.at[i]) hit = false; this.now[i] = e[i]; } this.key = key; this.calm = same ? this.calm + 1 : 0;
    gl.getDrawingBufferSize(S); if (S.x !== this.w || S.y !== this.h) hit = false; if (!hit && this.calm > 2) { this.shoot(gl, cam); this.shot = key; this.at.set(this.now); hit = true; this.soft = 0; }
    this.on = this.quad.visible = hit; if (hit) { if (this.want && !this.sharp) this.bokeh(gl); this.soft += Math.sign(this.want - this.soft) * Math.min(Math.abs(this.want - this.soft), dt * (this.want ? 2.6 : 9)); const k = this.soft; this.u.uK.value = k * k * (3 - 2 * k); } else this.soft = 0;
    this.u.uOn.value = +hit; cam.layers.mask = hit ? 1 << LIVE : 7; gl.render(this.scene, cam); cam.layers.mask = 7;
  }
}
