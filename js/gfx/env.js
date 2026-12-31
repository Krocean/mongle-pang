// 모든 재질이 함께 쓰는 빛. 시간대에 따라 색이 바뀐다.
import * as THREE from '../../vendor/three-slim.js';
import { rgb, mixc } from './sdf.js';

THREE.ColorManagement.enabled = false;   // UI(CSS)와 같은 색 공간에서 그려서 색이 정확히 맞는다

const v = (a) => ({ value: new THREE.Vector3(a[0], a[1], a[2]) });
export const ENV = {
  uniforms: {
    uTime: { value: 0 },
    uKey: v([-.42, .72, .62]), uKeyCol: v([1, 1, 1]), uShade: v([.86, .74, .84]),
    uSky: v([1, 1, 1]), uGround: v([1, .8, .8]), uRim: v([1, 1, 1]), uAoTint: v([.72, .5, .6]),
  },
  // 친구들 살결에 닿는 빛
  skin: { uKeyCol: v([1, 1, 1]), uShade: v([.86, .74, .84]), uSky: v([1, 1, 1]), uGround: v([1, .8, .8]), uRim: v([1, 1, 1]), uAoTint: v([.72, .5, .6]) },
  name: '',
};

// 하늘 3색(위/중간/아래) + 빛 색. 하루가 지나면 게임도 같이 저문다.
export const TIMES = {
  dawn:  { sky: ['#B9C8F7', '#FBD3E0', '#FFF0DC'], key: '#FFF4EA', shade: '#D9BBD6', rim: '#FFF3EC', ao: '#B07E9C', ground: '#FFC9C0' },
  day:   { sky: ['#9FD8FA', '#D3EFFC', '#FFF6E4'], key: '#FFFFFF', shade: '#DDC3DA', rim: '#FFFFFF', ao: '#B98AA2', ground: '#FFD9C9' },
  sunset:{ sky: ['#A79BE8', '#FFB3BE', '#FFDDA8'], key: '#FFF0DA', shade: '#CFA5C4', rim: '#FFE6C9', ao: '#A06A8E', ground: '#FFB79E' },
  night: { sky: ['#2C2A5E', '#5A4C94', '#A07FB8'], key: '#E9DEFF', shade: '#A491C9', rim: '#D9CBFF', ao: '#6B5596', ground: '#B093D6' },
};
export function timeOfDay(d = new Date()) {
  const h = d.getHours() + d.getMinutes() / 60;
  return h < 5 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : h < 19.6 ? 'sunset' : 'night';
}
// 밤에도 친구들은 방보다 따뜻하게: 하얀 찹쌀떡이 스탠드 불빛을 받은 살결로 보이고, 테두리에만 달빛이 남는다
const SKIN = { night: { key: '#FFF2E6', shade: '#CFA4BF', rim: '#E6DAFF', ao: '#A06F90', ground: '#E8AFC0', sky: ['', '#A08BD0'] } };
const cur = {};
export function applyTime(name, t = 1) {
  const T = TIMES[name]; if (!T) return; ENV.name = name;
  const U = ENV.uniforms, set = (u, hex) => { const c = rgb(hex), k = u.value; const m = mixc([k.x, k.y, k.z], c, t); k.set(m[0], m[1], m[2]); };
  for (const [W, C] of [[U, T], [ENV.skin, SKIN[name] || T]]) { set(W.uKeyCol, C.key); set(W.uShade, C.shade); set(W.uRim, C.rim); set(W.uAoTint, C.ao); set(W.uGround, C.ground); set(W.uSky, C.sky[1]); }
  cur.sky = T.sky; return T;
}
export const skyNow = () => cur.sky || TIMES.day.sky;

// 결을 만드는 3차원 무늬 한 장: 빨강=큰 얼룩, 초록=고운 결, 파랑=알갱이까지의 거리, 투명=알갱이마다 다른 값
// 픽셀마다 난수를 계산하는 대신 한 번 만들어 두고 읽기만 한다
let nz = null;
export function grain() {
  if (nz) return nz; const S = 32, N = S * S * S, d = new Uint8Array(N * 4), f = new Float32Array(N).fill(9), at = (x, y, z) => (x & 31) + ((y & 31) << 5) + ((z & 31) << 10); let q = 7; const R = () => (q = q * 16807 % 2147483647) / 2147483647;
  const val = (P, amp, ch) => { const G = Float32Array.from({ length: P * P * P }, R), k = P / S, s = (a) => a * a * (3 - 2 * a), g = (x, y, z) => G[(x % P) + (y % P) * P + (z % P) * P * P]; for (let z = 0, i = 0; z < S; z++) { const c = z * k, C = c | 0, w = s(c - C); for (let y = 0; y < S; y++) { const b = y * k, B = b | 0, v = s(b - B); for (let x = 0; x < S; x++, i++) { const a = x * k, A = a | 0, u = s(a - A), l = (p, r, t) => p + (r - p) * t; ch[i] += amp * l(l(l(g(A, B, C), g(A + 1, B, C), u), l(g(A, B + 1, C), g(A + 1, B + 1, C), u), v), l(l(g(A, B, C + 1), g(A + 1, B, C + 1), u), l(g(A, B + 1, C + 1), g(A + 1, B + 1, C + 1), u), v), w); } } } };
  const a = new Float32Array(N), b = new Float32Array(N); val(4, .68, a); val(8, .32, a); for (let i = 0; i < N; i++) b[i] = R(); 
  for (let k = 0; k < 64; k++) { const cx = ((k & 3) + .2 + R() * .6) * 8, cy = ((k >> 2 & 3) + .2 + R() * .6) * 8, cz = ((k >> 4) + .2 + R() * .6) * 8, v = 30 + R() * 225 | 0; for (let z = -6; z <= 6; z++) for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const X = Math.floor(cx) + x, Y = Math.floor(cy) + y, Z = Math.floor(cz) + z, a = X + .5 - cx, b = Y + .5 - cy, c = Z + .5 - cz, r = Math.sqrt(a * a + b * b + c * c) / 6, i = at(X, Y, Z); if (r < f[i]) { f[i] = r; d[i * 4 + 3] = v; } } }
  for (let i = 0; i < N; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = Math.min(1, f[i]) * 255; }
  nz = new THREE.Data3DTexture(d, S, S, S); nz.format = THREE.RGBAFormat; nz.type = THREE.UnsignedByteType; nz.wrapS = nz.wrapT = nz.wrapR = THREE.RepeatWrapping; nz.minFilter = THREE.LinearMipmapLinearFilter; nz.magFilter = THREE.LinearFilter; nz.generateMipmaps = true; nz.unpackAlignment = 1; nz.needsUpdate = true; return nz;
}

export const NOISE = /* glsl */`
vec3 hash33(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vnoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  float a = hash33(i).x, b = hash33(i+vec3(1,0,0)).x, c = hash33(i+vec3(0,1,0)).x, d = hash33(i+vec3(1,1,0)).x;
  float e = hash33(i+vec3(0,0,1)).x, g = hash33(i+vec3(1,0,1)).x, h = hash33(i+vec3(0,1,1)).x, k = hash33(i+vec3(1,1,1)).x;
  return mix(mix(mix(a,b,f.x),mix(c,d,f.x),f.y), mix(mix(e,g,f.x),mix(h,k,f.x),f.y), f.z); }
`;
