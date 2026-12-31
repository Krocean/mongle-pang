// 말랑한 것들을 빚는 조형 엔진.
// 도형(구, 타원체, 캡슐…)을 거리함수(SDF)로 부드럽게 이어 붙인 뒤 표면만 뽑아 메시로 만든다.
// 외부 3D 모델 파일이 하나도 없는 이유가 이 파일이다.

const { abs, max, min, sqrt, cos, sin, PI, exp, pow } = Math;
const D2R = PI / 180;

// ---------- 색 ----------
export function rgb(hex) {
  if (Array.isArray(hex)) return hex;
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
}
export const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------- 회전 ----------
function invRot(rot) {
  // XYZ 오일러(도) → 월드에서 로컬로 되돌리는 3x3
  const a = rot[0] * D2R, b = rot[1] * D2R, c = rot[2] * D2R;
  const cx = cos(a), sx = sin(a), cy = cos(b), sy = sin(b), cz = cos(c), sz = sin(c);
  // R = Rz * Ry * Rx, 역행렬은 전치
  const m = [
    cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx,
    sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx,
    -sy, cy * sx, cy * cx,
  ];
  return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
}

function place(p, rot, f) {
  const [px, py, pz] = p;
  if (!rot || (!rot[0] && !rot[1] && !rot[2])) return (x, y, z) => f(x - px, y - py, z - pz);
  const m = invRot(rot);
  return (x, y, z) => {
    x -= px; y -= py; z -= pz;
    return f(m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z);
  };
}

// ---------- 기본 도형 ----------
// 공통 옵션: k(이어붙임 부드러움), rot([x,y,z]도), bone(흔들릴 부위), mir(좌우 대칭), op('s' = 파내기), c(색)
const base = (o) => ({ k: 0.08, op: 'u', bone: null, ...o });

export const sph = (p, r, o = {}) => base({ ...o, p, f: place(p, null, (x, y, z) => sqrt(x * x + y * y + z * z) - r), ext: r });

export const ell = (p, r, o = {}) => {
  const [a, b, c] = r, ia = 1 / a, ib = 1 / b, ic = 1 / c;
  return base({
    ...o, p, ext: max(a, b, c), f: place(p, o.rot, (x, y, z) => {
      const x1 = x * ia, y1 = y * ib, z1 = z * ic;
      const k0 = sqrt(x1 * x1 + y1 * y1 + z1 * z1);
      const x2 = x1 * ia, y2 = y1 * ib, z2 = z1 * ic;
      const k1 = sqrt(x2 * x2 + y2 * y2 + z2 * z2);
      return k1 < 1e-6 ? -min(a, b, c) : k0 * (k0 - 1) / k1;
    }),
  });
};

// 찹쌀떡처럼 살짝 네모난 타원체 (n이 클수록 네모)
export const sup = (p, r, n = 3, o = {}) => {
  const [a, b, c] = r, m = min(a, b, c), inv = 1 / n;
  return base({
    ...o, p, ext: max(a, b, c) * 1.15, f: place(p, o.rot, (x, y, z) => {
      const q = pow(pow(abs(x / a), n) + pow(abs(y / b), n) + pow(abs(z / c), n), inv);
      return (q - 1) * m * (q > 1 ? 1 : 0.9);
    }),
  });
};

// a→b로 이어지는 캡슐, 양끝 반지름이 다를 수 있음
export const cap = (a, b, r1, r2 = r1, o = {}) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], bb = bx * bx + by * by + bz * bz || 1e-6;
  return base({
    ...o, p: a, tip: b, ext: sqrt(bb) + max(r1, r2), f: (x, y, z) => {
      x -= a[0]; y -= a[1]; z -= a[2];
      const h = clamp((x * bx + y * by + z * bz) / bb);
      const dx = x - bx * h, dy = y - by * h, dz = z - bz * h;
      return sqrt(dx * dx + dy * dy + dz * dz) - (r1 + (r2 - r1) * h);
    },
  });
};

export const box = (p, h, r = 0.05, o = {}) => base({
  ...o, p, ext: sqrt(h[0] * h[0] + h[1] * h[1] + h[2] * h[2]), f: place(p, o.rot, (x, y, z) => {
    const qx = abs(x) - h[0] + r, qy = abs(y) - h[1] + r, qz = abs(z) - h[2] + r;
    const mx = max(qx, 0), my = max(qy, 0), mz = max(qz, 0);
    return sqrt(mx * mx + my * my + mz * mz) + min(max(qx, qy, qz), 0) - r;
  }),
});

// 세로 원기둥 (r: 반지름, h: 반높이, e: 모서리 둥글기)
export const cyl = (p, r, h, e = 0.03, o = {}) => base({
  ...o, p, ext: sqrt(r * r + h * h), f: place(p, o.rot, (x, y, z) => {
    const qx = sqrt(x * x + z * z) - r + e, qy = abs(y) - h + e;
    const mx = max(qx, 0), my = max(qy, 0);
    return min(max(qx, qy), 0) + sqrt(mx * mx + my * my) - e;
  }),
});

// 눕힌 도넛 (y축 기준)
export const tor = (p, R, r, o = {}) => base({
  ...o, p, ext: R + r, f: place(p, o.rot, (x, y, z) => {
    const q = sqrt(x * x + z * z) - R;
    return sqrt(q * q + y * y) - r;
  }),
});

// 롤케이크 옆면 같은 소용돌이 (xy 평면, z로 두께)
export const spiral = (p, r0, pitch, thick, hz, turns, o = {}) => base({
  ...o, p, ext: r0 + pitch * turns + hz, f: place(p, o.rot, (x, y, z) => {
    const r = sqrt(x * x + y * y), a = Math.atan2(y, x) / (2 * PI);
    let best = 9;
    for (let i = -1; i <= turns; i++) {
      const t = i + a; if (t < 0 || t > turns) continue;
      best = min(best, abs(r - (r0 + pitch * t)));
    }
    const d2 = best - thick, dz = abs(z) - hz;
    return min(max(d2, dz), 0) + sqrt(max(d2, 0) ** 2 + max(dz, 0) ** 2) - 0.012;
  }),
});

// ---------- 합치기 ----------
function expand(prims) {
  const out = [];
  for (const q of prims) {
    if (!q) continue;
    if (!q.mir) { out.push(q); continue; }
    const f = q.f, bone = q.bone;
    const two = bone === 'ear' ? ['earR', 'earL'] : bone === 'arm' ? ['armR', 'armL'] : [bone, bone];
    out.push({ ...q, bone: two[0] });
    out.push({ ...q, bone: two[1], p: [-q.p[0], q.p[1], q.p[2]], tip: q.tip && [-q.tip[0], q.tip[1], q.tip[2]], f: (x, y, z) => f(-x, y, z) });
  }
  return out;
}

export function field(prims) {
  const L = expand(prims), n = L.length;
  const fs = L.map(q => q.f), ks = L.map(q => q.k), sub = L.map(q => q.op === 's');
  const f = (x, y, z) => {
    let d = 1e3;
    for (let i = 0; i < n; i++) {
      const e = fs[i](x, y, z), k = ks[i];
      if (sub[i]) {
        const h = max(k - abs(-e - d), 0) / k;
        d = max(d, -e) + h * h * k * 0.25;
      } else {
        const h = k > 0 ? max(k - abs(d - e), 0) / k : 0;
        d = min(d, e) - h * h * k * 0.25;
      }
    }
    return d;
  };
  f.prims = L;
  return f;
}

function bounds(L) {
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const q of L) {
    if (q.op === 's') continue;
    for (const c of q.tip ? [q.p, q.tip] : [q.p]) for (let i = 0; i < 3; i++) {
      const e = q.tip ? q.ext - 0 : q.ext;
      lo[i] = min(lo[i], c[i] - (q.tip ? min(e, 0.4) : e)); hi[i] = max(hi[i], c[i] + (q.tip ? min(e, 0.4) : e));
    }
  }
  return [lo, hi];
}

// ---------- 표면 뽑기 (Surface Nets) ----------
export function mesh(f, res = 44, pad = 0.06) {
  const [lo, hi] = bounds(f.prims);
  const size = max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) + pad * 2;
  const s = size / res;
  const nx = Math.ceil((hi[0] - lo[0] + pad * 2) / s) + 1, ny = Math.ceil((hi[1] - lo[1] + pad * 2) / s) + 1, nz = Math.ceil((hi[2] - lo[2] + pad * 2) / s) + 1;
  const ox = lo[0] - pad, oy = lo[1] - pad, oz = lo[2] - pad;
  const V = new Float32Array(nx * ny * nz).fill(1);
  const id = (i, j, k) => i + nx * (j + ny * k);

  // 표면 근처만 촘촘히 계산: 4칸 블록의 중심 거리로 건너뛴다
  const B = 4, reach = s * B * 0.95;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(ox + (i + B / 2) * s, oy + (j + B / 2) * s, oz + (k + B / 2) * s);
    const far = abs(c) > reach * 1.35;
    const ie = min(i + B, nx), je = min(j + B, ny), ke = min(k + B, nz);
    for (let kk = k; kk < ke; kk++) for (let jj = j; jj < je; jj++) for (let ii = i; ii < ie; ii++) {
      V[id(ii, jj, kk)] = far ? c : f(ox + ii * s, oy + jj * s, oz + kk * s);
    }
  }

  const vid = new Int32Array(nx * ny * nz).fill(-1), P = [];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  const c = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0;
    for (let q = 0; q < 8; q++) { c[q] = V[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (c[q] < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) {
      if ((m >> a & 1) === (m >> b & 1)) continue;
      const t = c[a] / (c[a] - c[b]);
      x += (a & 1) + ((b & 1) - (a & 1)) * t;
      y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t;
      z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++;
    }
    vid[id(i, j, k)] = P.length / 3;
    P.push(ox + (i + x / n) * s, oy + (j + y / n) * s, oz + (k + z / n) * s);
  }

  const I = [];
  const quad = (a, b, c2, d, flip) => { if (flip) I.push(a, c2, b, a, d, c2); else I.push(a, b, c2, a, c2, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v0 = V[id(i, j, k)] < 0;
    if (v0 !== V[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !v0);
    if (v0 !== V[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], !v0);
    if (v0 !== V[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !v0);
  }

  // 진짜 표면으로 당기고 법선은 기울기에서 — 저해상도여도 매끈해 보이는 비결
  const pos = new Float32Array(P), nor = new Float32Array(P.length), h = 0.004;
  for (let v = 0; v < pos.length; v += 3) {
    let x = pos[v], y = pos[v + 1], z = pos[v + 2], gx = 0, gy = 1, gz = 0;
    for (let it = 0; it < 3; it++) {
      const d = f(x, y, z);
      gx = f(x + h, y, z) - f(x - h, y, z); gy = f(x, y + h, z) - f(x, y - h, z); gz = f(x, y, z + h) - f(x, y, z - h);
      const g2 = gx * gx + gy * gy + gz * gz || 1e-9, g = sqrt(g2);
      if (it < 2) { const st = clamp(d / (g / (2 * h)), -s, s) / g; x -= gx * st; y -= gy * st; z -= gz * st; }
      gx /= g; gy /= g; gz /= g;
    }
    pos[v] = x; pos[v + 1] = y; pos[v + 2] = z;
    nor[v] = gx; nor[v + 1] = gy; nor[v + 2] = gz;
  }
  return { pos, nor, idx: I };
}

// ---------- 부위별 색/뼈 가중치 ----------
export function influences(L, x, y, z, sharp = 26) {
  const w = []; let t = 0;
  for (const q of L) { const e = q.op === 's' ? 0 : exp(-max(q.f(x, y, z), -0.02) * sharp); w.push(e); t += e; }
  for (let i = 0; i < w.length; i++) w[i] /= t || 1;
  return w;
}

// 주변이 막힌 정도(앰비언트 오클루전). ground=true면 바닥 접촉 그늘도 포함
export function occlusion(f, x, y, z, nx, ny, nz, ground = true) {
  let o = 0, w = 1;
  for (let i = 1; i <= 5; i++) {
    const h = 0.035 * i * 1.35;
    const px = x + nx * h, py = y + ny * h, pz = z + nz * h;
    let d = f(px, py, pz);
    if (ground) d = min(d, py + 0.02);
    o += max(0, h - d) * w; w *= 0.72;
  }
  return clamp(1 - o * 2.6, 0, 1);
}
