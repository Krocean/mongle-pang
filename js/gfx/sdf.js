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

// 돌아간 타원체가 실제로 차지하는 크기 (격자를 알뜰하게 쓰려고)
const reachOf = (r, rot) => { if (!rot) return r; const m = invRot(rot); return [0, 1, 2].map(i => sqrt((m[i] * r[0]) ** 2 + (m[3 + i] * r[1]) ** 2 + (m[6 + i] * r[2]) ** 2)); };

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
    ...o, p, ext: max(a, b, c), hx: reachOf(r, o.rot), f: place(p, o.rot, (x, y, z) => {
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
    ...o, p, ext: max(a, b, c) * 1.15, R: Math.hypot(a, b, c), f: place(p, o.rot, (x, y, z) => {
      const q = pow(pow(abs(x / a), n) + pow(abs(y / b), n) + pow(abs(z / c), n), inv);
      return (q - 1) * m * (q > 1 ? 1 : 0.9);
    }),
  });
};

// a→b로 이어지는 캡슐, 양끝 반지름이 다를 수 있음
export const cap = (a, b, r1, r2 = r1, o = {}) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], bb = bx * bx + by * by + bz * bz || 1e-6;
  return base({
    ...o, p: a, tip: b, ext: sqrt(bb) + max(r1, r2), hx: [0, 0, 0].fill(max(r1, r2)), f: (x, y, z) => {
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
export const tor = (p, R, r, o = {}) => { const sz = o.sz || 1; return base({
  ...o, p, ext: R + r, f: place(p, o.rot, (x, y, z) => {
    const l = sqrt(x * x + z * z / (sz * sz)) || 1e-6, g = sqrt(x * x + z * z / (sz ** 4)) / l, q = (l - R) / (g || 1);   // 타원 고리도 굵기가 고르게
    return sqrt(q * q + y * y) - r;
  }),
}); };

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

// 옆모습 선(아래→위, [높이, 반지름])을 그려 돌려 빚는다. 푹 퍼진 찹쌀떡 같은 몸통은 이걸로 만든다
// o.sz: 앞뒤 납작함, o.sx: 좌우 늘림, o.n: 단면의 네모난 정도(2=동그라미)
export const rev = (p, pts, o = {}) => {
  const sz = o.sz || 1, sx = o.sx || 1, n = o.n || 2, m = pts.length, lo = min(...pts.map(q => q[0])), hi = max(...pts.map(q => q[0])), R = max(...pts.map(q => q[1])) * 1.02, st = .0125, PAD = .3; let G = null, nx = 0, ny = 0;
  // 선까지의 거리를 격자에 한 번 적어 두고 부드럽게 읽는다. 실제로 굽기 전에는 만들지 않는다
  const make = () => {
    const at = (i) => i < 0 ? [pts[-i][0], -pts[-i][1]] : i >= m ? [pts[2 * m - 2 - i][0], -pts[2 * m - 2 - i][1]] : pts[i], L = [], S = 14;
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < S; j++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), t = j / S, h = (k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); L.push([h(0), max(h(1), 0)]); } L.push([pts[m - 1][0], pts[m - 1][1]]);
    nx = Math.ceil((R + PAD) / st) + 4; ny = Math.ceil((hi - lo + PAD * 2) / st) + 4; G = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const r = (i - 1) * st, y = lo - PAD + (j - 1) * st; let best = 1e9, c = 0;
      for (let q = 0; q < L.length - 1; q++) { const ay = L[q][0], ax = L[q][1], dy = L[q + 1][0] - ay, dx = L[q + 1][1] - ax, qx = abs(r) - ax, qy = y - ay, t = clamp((qx * dx + qy * dy) / (dx * dx + dy * dy || 1e-12)), ex = qx - dx * t, ey = qy - dy * t; best = min(best, ex * ex + ey * ey); if ((ay > y) !== (ay + dy > y) && abs(r) < ax + dx * (y - ay) / dy) c ^= 1; }
      G[i + j * nx] = sqrt(best) * (c ? -1 : 1);
    }
  };
  const w = (t) => { const a = t * t, b = a * t; return [(-b + 3 * a - 3 * t + 1) / 6, (3 * b - 6 * a + 4) / 6, (-3 * b + 3 * a + 3 * t + 1) / 6, b / 6]; };
  const f2 = (r, y) => { if (!G) make(); const u = clamp(r / st + 1, 1, nx - 3.001), v = clamp((y - lo + PAD) / st + 1, 1, ny - 3.001), i = u | 0, j = v | 0, a = w(u - i), b = w(v - j); let s = 0; for (let q = 0; q < 4; q++) { const o = (j - 1 + q) * nx + i - 1; s += b[q] * (a[0] * G[o] + a[1] * G[o + 1] + a[2] * G[o + 2] + a[3] * G[o + 3]); } const ox = r - (u - 1) * st, oy = y - (lo - PAD + (v - 1) * st); return s + sqrt(ox * ox + oy * oy); };
  return base({ ...o, p: [p[0], p[1] + (lo + hi) / 2, p[2]], ext: max(R * max(sx, sz), (hi - lo) / 2), R: Math.hypot(R * max(sx, sz), (hi - lo) / 2), f: place(p, o.rot, (x, y, z) => { x /= sx; z /= sz; const r = n === 2 ? sqrt(x * x + z * z) : pow(pow(abs(x), n) + pow(abs(z), n), 1 / n); return f2(r, y) * min(1, sx, sz); }) });
};

// 아무 거리함수나 도형으로 (p: 가운데, R: 넉넉한 반지름)
export const raw = (p, R, f, o = {}) => base({ ...o, p, ext: R, R, f });
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
// 살갗 위에 딱 맞게 덧대는 조각: skin(몸을 이루는 도형들) 표면에서 mask(도형들) 안쪽만 t만큼 도톰하게
export const patch = (skin, mask, t = .012, o = {}) => {
  const S = field(skin), M = field(mask), z0 = o.z0 ?? .03, [a, b] = bounds(S.prims), [c, d] = bounds(M.prims), lo = [0, 1, 2].map(i => max(a[i], c[i], i === 2 ? z0 : -9) - .01), hi = [0, 1, 2].map(i => min(b[i], d[i]) + .01), p = lo.map((v, i) => (v + hi[i]) / 2), hx = lo.map((v, i) => (hi[i] - v) / 2);
  return { ...raw(p, max(...hx), (x, y, z) => smax(smax(S(x, y, z) - t, M(x, y, z), .012), z0 - z, .02), { ...o, hx }), R: Math.hypot(...hx) };
};
// 살갗을 따라 도는 띠(목도리)와, 살갗에 뚫린 구멍의 테두리
export const band = (skin, y0, r, o = {}) => { const S = field(skin); return raw([0, y0, 0], .85, (x, y, z) => sqrt(S(x, y, z) ** 2 + (y - y0) ** 2) - r, o); };
export const rim = (skin, hole, r, o = {}) => { const S = field(skin), H = field(hole); return raw([0, .4, .3], .8, (x, y, z) => sqrt(S(x, y, z) ** 2 + H(x, y, z) ** 2) - r, o); };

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

// disp: 표면에 새기는 무늬(비늘, 빵 결, 주름). 양수면 도톰해진다
export function field(prims, disp = null) {
  const L = expand(prims), n = L.length;
  const fs = L.map(q => q.f), ks = L.map(q => q.k), sub = L.map(q => q.op === 's'), C = L.map(q => q.tip ? [(q.p[0] + q.tip[0]) / 2, (q.p[1] + q.tip[1]) / 2, (q.p[2] + q.tip[2]) / 2] : q.p), R = L.map(q => q.R ?? q.ext * 1.02);
  const f = (x, y, z) => {
    let d = 1e3;
    for (let i = 0; i < n; i++) {
      const k = ks[i], c = C[i], ax = x - c[0], ay = y - c[1], az = z - c[2], far = (sub[i] ? k - d : d + k) + R[i]; if (far < 0 || ax * ax + ay * ay + az * az > far * far) { if (i || sub[i]) continue; }   // 멀어서 영향이 없는 도형은 건너뛴다
      const e = fs[i](x, y, z);
      if (sub[i]) {
        const h = max(k - abs(-e - d), 0) / k;
        d = max(d, -e) + h * h * k * 0.25;
      } else {
        const h = k > 0 ? max(k - abs(d - e), 0) / k : 0;
        d = min(d, e) - h * h * k * 0.25;
      }
    }
    return disp && d < .08 ? d - disp(x, y, z) : d;
  };
  f.prims = L;
  return f;
}

function bounds(L) {
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const q of L) {
    if (q.op === 's') continue;
    for (const c of q.tip ? [q.p, q.tip] : [q.p]) for (let i = 0; i < 3; i++) {
      const e = q.hx ? q.hx[i] : q.ext; lo[i] = min(lo[i], c[i] - e); hi[i] = max(hi[i], c[i] + e);
    }
  }
  return [lo, hi];
}

// 점 하나를 표면에 딱 붙이고, 그 자리의 법선을 구한다
export function snapTo(f, pos, nor, v, s = .02) {
  const h = 0.004; let x = pos[v], y = pos[v + 1], z = pos[v + 2], gx = 0, gy = 1, gz = 0;
  for (let it = 0; it < 3; it++) {
    const d = f(x, y, z);
    gx = f(x + h, y, z) - f(x - h, y, z); gy = f(x, y + h, z) - f(x, y - h, z); gz = f(x, y, z + h) - f(x, y, z - h);
    const g2 = gx * gx + gy * gy + gz * gz || 1e-9, g = sqrt(g2);
    if (it < 2) { const st = clamp(d / (g / (2 * h)), -s, s) / g; x -= gx * st; y -= gy * st; z -= gz * st; }
    gx /= g; gy /= g; gz /= g;
  }
  pos[v] = x; pos[v + 1] = y; pos[v + 2] = z; nor[v] = gx; nor[v + 1] = gy; nor[v + 2] = gz;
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
  const pos = new Float32Array(P), nor = new Float32Array(P.length);
  for (let v = 0; v < pos.length; v += 3) snapTo(f, pos, nor, v, s);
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

// 고르게 흩어진 방향들 (피보나치 반구). 미리 구울 때만 쓰는 정밀한 계산용
const HEMI = (n) => Array.from({ length: n }, (_, i) => { const u = (i + .5) / n, r = sqrt(u), a = i * 2.399963; return [r * cos(a), r * sin(a), sqrt(1 - u)]; });
const H24 = HEMI(24), H14 = HEMI(14);
const frame = (x, y, z) => { const s = z < 0 ? -1 : 1, a = -1 / (s + z), b = x * y * a; return [[1 + s * x * x * a, s * b, -s * x], [b, s + y * y * a, -y]]; };
// 빛이 반대편까지 지나갈 수 있는 정도: 귀 끝처럼 얇으면 1, 몸통처럼 두꺼우면 0
export function thin(f, x, y, z, nx, ny, nz, sigma = .15) {
  const [t, b] = frame(-nx, -ny, -nz); let s = 0;
  for (const h of H14) { const c = h[2] * .8 + .2, k = h[0] * .8, q = h[1] * .8, l = 1 / sqrt(c * c + k * k + q * q), dx = (t[0] * k + b[0] * q - nx * c) * l, dy = (t[1] * k + b[1] * q - ny * c) * l, dz = (t[2] * k + b[2] * q - nz * c) * l; let d = .012; for (let i = 0; i < 24 && d < .8; i++) { const v = -f(x + dx * d, y + dy * d, z + dz * d); if (v < .002) break; d += max(v * .9, .01); } s += exp(-d / sigma); }
  return clamp(s / H14.length * 1.15);
}
// 하늘이 얼마나 보이는지 24방향으로 세어 본다
export function sky(f, x, y, z, nx, ny, nz, ground = true, far = .55) {
  const [t, b] = frame(nx, ny, nz); let s = 0;
  for (const h of H24) { const dx = t[0] * h[0] + b[0] * h[1] + nx * h[2], dy = t[1] * h[0] + b[1] * h[1] + ny * h[2], dz = t[2] * h[0] + b[2] * h[1] + nz * h[2]; let d = .02, v = 1; for (let i = 0; i < 22 && d < far; i++) { let e = f(x + dx * d, y + dy * d, z + dz * d); if (ground) e = min(e, y + dy * d + .012); if (e < .003) { v = d / far; v *= v; break; } d += max(e, .012); } s += v; }
  return clamp(s / H24.length);
}
