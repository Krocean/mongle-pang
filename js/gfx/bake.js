// 정의(def) → 메시 배열. 화면과 무관한 순수 계산이라 워커에서도, Node에서도 돌아간다.
// 평소에는 tools/build-mesh.mjs가 미리 정밀하게 구워 둔 파일(assets/m)을 읽고, 그럴 수 없는 폰에서만 여기서 바로 굽는다.
import { field, mesh, influences, occlusion, thin, sky, rgb, clamp } from './sdf.js';

const u8 = (a) => { const o = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) o[i] = clamp(a[i]) * 255 + .5; return o; };
const s16 = (a) => { const o = new Int16Array(a.length); for (let i = 0; i < a.length; i++) o[i] = Math.round(clamp(a[i], -1, 1) * 32767); return o; };

// 한 부분의 색·재질·뼈대를 아무 점에서나 물어볼 수 있게 해 둔다. hid: 다른 부분 속에 얼마나 깊이 파묻혔는지
// 팔이나 귀처럼 움직이는 도형은 남을 가려 주는 셈에서 뺀다. 팔을 들면 그 뒤가 드러난다
// part.rig: 이 도형들의 뼈대를 그대로 따라 움직인다(귀 안쪽 조각)
// part.cast=false: 남에게 그늘을 드리우지 않는다(주둥이, 눈가 무늬)  part.ao: 아무리 그늘져도 이보다는 밝게
export function dresser(part, parts, fine) {
  const L = field(part.prims).prims, pc = rgb(part.c || '#ffffff'), cols = L.map(q => q.c ? rgb(q.c) : pc), one = L.every(q => !q.c), boned = (part.rig || L).some(q => q.bone), g = part.ground !== false, W = parts.filter(p => p === part || p.cast !== false).map(p => field(p.prims, p.disp)), RL = part.rig ? field(part.rig).prims : L, whole = (x, y, z) => { let d = 9; for (const f of W) d = Math.min(d, f(x, y, z)); return d; }, lo = part.ao || 0, F = parts.filter(p => p !== part).map(p => ({ f: field(p.prims) })), still = parts.filter(p => p !== part).map(p => ({ q: p.bone ? p.prims : p.prims.filter(q => !q.bone), m: (p.bone || '') === (part.bone || '') ? .015 : .1 })).filter(p => p.q.some(q => q.op !== 's')).map(p => ({ f: field(p.q), m: p.m }));
  const hid = (x, y, z) => { if (boned && !part.bone) { const b = bones(x, y, z); if (Math.max(b.earR, b.earL, b.armR, b.armL, b.tail, b.top) > .02) return -1; } let d = -9; for (const { f, m } of still) d = Math.max(d, -f(x, y, z) - m); return d; }, touch = (x, y, z) => F.some(({ f }) => f(x, y, z) < .003);
  const color = (x, y, z, nx, ny, nz) => { let c = pc; if (!one) { const w = influences(L, x, y, z, part.sharp || 30); c = [0, 0, 0]; for (let i = 0; i < w.length; i++) for (let k = 0; k < 3; k++) c[k] += cols[i][k] * w[i]; } return (part.paint && part.paint(x, y, z, c, nx, ny, nz)) || c; };
  const rough = (x, y, z, nx, ny, nz) => Math.max(lo, touch(x, y, z) ? .6 : occlusion(whole, x, y, z, nx, ny, nz, g)), shade = (x, y, z, nx, ny, nz) => !fine ? rough(x, y, z, nx, ny, nz) : touch(x, y, z) ? -1 : Math.max(lo, Math.pow(sky(whole, x, y, z, nx, ny, nz, g), .8));
  const bones = (x, y, z) => { const b = { earR: 0, earL: 0, armR: 0, armL: 0, tail: 0, top: 0 }; if (part.bone) b[part.bone] = 1; else if (boned) influences(RL, x, y, z, part.bend || 14).forEach((w, i) => { if (RL[i].bone) b[RL[i].bone] += w; }); return b; };
  return { color, shade, rough, bones, hid, thin: (x, y, z, nx, ny, nz) => part.solid ? 0 : thin(whole, x, y, z, nx, ny, nz, part.sigma) };
}
// 점들 → 셰이더가 읽는 묶음. aN = 법선 + 얇기, aCol = 색 + 그늘, aMat = 광택/알갱이/얼굴/보송, aB1 = 귀·팔, aB2 = 꼬리/머리 위/빛/젤리 아님
export function assemble(def, list) {
  const P = [], N = [], C = [], M = [], B1 = [], B2 = [], I = [];
  for (const { part, pos, nor, idx, d } of list) {
    const off = P.length / 3, n = pos.length / 3, ao = new Float32Array(n);
    for (let v = 0; v < n * 3; v += 3) {
      const a = [pos[v], pos[v + 1], pos[v + 2], nor[v], nor[v + 1], nor[v + 2]], c = d.color(...a), b = d.bones(a[0], a[1], a[2]); ao[v / 3] = d.shade(...a);
      P.push(a[0], a[1], a[2]); N.push(a[3], a[4], a[5], d.thin(...a)); C.push(c[0], c[1], c[2], 0); M.push(part.gloss ?? .3, part.speck || 0, part.face ? 1 : 0, part.fuzz ?? 0); B1.push(b.earR, b.earL, b.armR, b.armL); B2.push(b.tail, b.top, part.glow || 0, part.opaque || 0);
    }
    // 맞닿아 파묻힌 점의 그늘은 보이는 이웃에게서 옮겨 온다. 안 그러면 이음매에 시커먼 띠가 생긴다
    for (let k = 0; k < 12; k++) { const s = new Float32Array(n), c = new Uint16Array(n); let left = 0; for (let t = 0; t < idx.length; t += 3) for (let e = 0; e < 3; e++) { const a = idx[t + e], b = idx[t + (e + 1) % 3]; if (ao[a] < 0 && ao[b] >= 0) { s[a] += ao[b]; c[a]++; } if (ao[b] < 0 && ao[a] >= 0) { s[b] += ao[a]; c[b]++; } } for (let v = 0; v < n; v++) if (ao[v] < 0) { if (c[v]) ao[v] = s[v] / c[v]; else left++; } if (!left) break; }
    for (let v = 0; v < n; v++) C[(off + v) * 4 + 3] = ao[v] < 0 ? .7 : ao[v];
    for (let t = 0; t < idx.length; t += 3) { const q = [idx[t], idx[t + 1], idx[t + 2]]; if (q.every(v => d.hid(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]) > 0)) continue; I.push(q[0] + off, q[1] + off, q[2] + off); }   // 속에 파묻혀 절대 안 보이는 면은 버린다
  }
  // 러그처럼 납작한 것: 두툼하게 빚은 다음 눌러서 편다
  if (def.flatten) for (let i = 0, j = 0; i < P.length; i += 3, j += 4) { const k = def.flatten, x = N[j], y = N[j + 1], z = N[j + 2] / k, l = Math.hypot(x, y, z) || 1; P[i + 2] *= k; N[j] = x / l; N[j + 1] = y / l; N[j + 2] = z / l; N[j + 3] = 0; }
  return { position: new Float32Array(P), normal: s16(N), aCol: u8(C), aMat: u8(M), aB1: u8(B1), aB2: u8(B2), index: P.length / 3 > 65535 ? new Uint32Array(I) : new Uint16Array(I) };
}
export function bake(def, parts, res = 40) { return assemble(def, parts.map((part) => ({ part, ...mesh(field(part.prims, part.disp), Math.round(res * (part.res || 1))), d: dresser(part, parts, false) }))); }
