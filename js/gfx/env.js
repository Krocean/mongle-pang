// 모든 재질이 함께 쓰는 빛. 시간대에 따라 색이 바뀐다.
import * as THREE from '../../vendor/three.slim.js';
import { rgb, mixc } from './sdf.js';

THREE.ColorManagement.enabled = false;   // UI(CSS)와 같은 색 공간에서 그려서 색이 정확히 맞는다

const v = (a) => ({ value: new THREE.Vector3(a[0], a[1], a[2]) });
export const ENV = {
  uniforms: {
    uTime: { value: 0 },
    uKey: v([-.42, .72, .62]), uKeyCol: v([1, 1, 1]), uShade: v([.86, .74, .84]),
    uSky: v([1, 1, 1]), uGround: v([1, .8, .8]), uRim: v([1, 1, 1]), uAoTint: v([.72, .5, .6]),
  },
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
const cur = {};
export function applyTime(name, t = 1) {
  const T = TIMES[name]; if (!T) return; ENV.name = name;
  const U = ENV.uniforms, set = (u, hex) => { const c = rgb(hex), k = u.value; const m = mixc([k.x, k.y, k.z], c, t); k.set(m[0], m[1], m[2]); };
  set(U.uKeyCol, T.key); set(U.uShade, T.shade); set(U.uRim, T.rim); set(U.uAoTint, T.ao); set(U.uGround, T.ground); set(U.uSky, T.sky[1]);
  cur.sky = T.sky; return T;
}
export const skyNow = () => cur.sky || TIMES.day.sky;

export const NOISE = /* glsl */`
vec3 hash33(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vnoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  float a = hash33(i).x, b = hash33(i+vec3(1,0,0)).x, c = hash33(i+vec3(0,1,0)).x, d = hash33(i+vec3(1,1,0)).x;
  float e = hash33(i+vec3(0,0,1)).x, g = hash33(i+vec3(1,0,1)).x, h = hash33(i+vec3(0,1,1)).x, k = hash33(i+vec3(1,1,1)).x;
  return mix(mix(mix(a,b,f.x),mix(c,d,f.x),f.y), mix(mix(e,g,f.x),mix(h,k,f.x),f.y), f.z); }
`;
