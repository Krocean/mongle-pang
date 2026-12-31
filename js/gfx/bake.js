// 정의(def) → 메시 배열. 화면과 무관한 순수 계산이라 워커에서도 돌아간다.
import { field, mesh, influences, occlusion, rgb, clamp } from './sdf.js';

const u8 = (a) => { const o = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) o[i] = clamp(a[i]) * 255 + .5; return o; };

export function bake(def, res = 46) {
  const parts = def.parts;
  const whole = field(parts.flatMap(p => p.prims));
  const P = [], N = [], C = [], M = [], B1 = [], B2 = [], I = [];
  for (const part of parts) {
    const f = field(part.prims), L = f.prims;
    const m = mesh(f, Math.round(res * (part.res || 1)));
    const off = P.length / 3, pc = rgb(part.c || '#ffffff');
    const cols = L.map(q => q.c ? rgb(q.c) : pc), one = L.every(q => !q.c), boned = L.some(q => q.bone);
    for (let v = 0; v < m.pos.length; v += 3) {
      const x = m.pos[v], y = m.pos[v + 1], z = m.pos[v + 2], nx = m.nor[v], ny = m.nor[v + 1], nz = m.nor[v + 2];
      let col = pc;
      if (!one) {
        const w = influences(L, x, y, z, part.sharp || 30); col = [0, 0, 0];
        for (let i = 0; i < w.length; i++) { col[0] += cols[i][0] * w[i]; col[1] += cols[i][1] * w[i]; col[2] += cols[i][2] * w[i]; }
      }
      if (part.paint) col = part.paint(x, y, z, col, nx, ny, nz) || col;
      const b = { earR: 0, earL: 0, armR: 0, armL: 0, tail: 0, top: 0 };
      if (part.bone) b[part.bone] = 1;
      else if (boned) { const wb = influences(L, x, y, z, 14); for (let i = 0; i < wb.length; i++) if (L[i].bone) b[L[i].bone] += wb[i]; }
      const ao = occlusion(whole, x, y, z, nx, ny, nz, part.ground !== false);
      P.push(x, y, z); N.push(nx, ny, nz); C.push(col[0], col[1], col[2]);
      M.push(part.gloss ?? .3, part.speck || 0, part.face ? 1 : 0, part.fuzz ?? .25);
      B1.push(b.earR, b.earL, b.armR, b.armL); B2.push(b.tail, b.top, ao, part.glow || 0);
    }
    for (const i of m.idx) I.push(i + off);
  }
  // 러그처럼 납작한 것: 두툼하게 빚은 다음 눌러서 편다
  if (def.flatten) for (let i = 0; i < P.length; i += 3) { const k = def.flatten, x = N[i], y = N[i + 1], z = N[i + 2] / k, l = Math.hypot(x, y, z) || 1; P[i + 2] *= k; N[i] = x / l; N[i + 1] = y / l; N[i + 2] = z / l; }
  return {
    position: new Float32Array(P), normal: new Float32Array(N), aCol: u8(C), aMat: u8(M), aB1: u8(B1), aB2: u8(B2),
    index: P.length / 3 > 65535 ? new Uint32Array(I) : new Uint16Array(I),
  };
}
