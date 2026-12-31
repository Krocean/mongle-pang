// 눈에 안 띄는 삼각형을 줄인다: 가까운 두 점을 하나로 합쳐도 모양·색·그늘이 안 변하는 곳부터 차례로 합치기 (이차 오차 방식)
// 말랑하게 변형되는 몸통은 너무 듬성해지면 안 되므로 lmax로 가장 긴 변을 제한한다
export function decimate({ pos, idx, attr, na }, { err = .001, lmax = 9, len = 2e-5 } = {}) {
  const nv = pos.length / 3, P = Float64Array.from(pos), F = Int32Array.from(idx), nf = F.length / 3, dead = new Uint8Array(nf), gone = new Uint8Array(nv), ver = new Int32Array(nv);
  const VF = Array.from({ length: nv }, () => []); for (let t = 0; t < nf; t++) for (let k = 0; k < 3; k++) VF[F[t * 3 + k]].push(t);
  const Q = new Float64Array(nv * 10), W = new Float64Array(nv), S = new Float64Array(nv * na), S2 = new Float64Array(nv), n = [0, 0, 0];
  const cross = (a, b, c) => { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; n[0] = uy * vz - uz * vy; n[1] = uz * vx - ux * vz; n[2] = ux * vy - uy * vx; return Math.hypot(n[0], n[1], n[2]); };
  for (let t = 0; t < nf; t++) {
    const a = F[t * 3], b = F[t * 3 + 1], c = F[t * 3 + 2], l = cross(a, b, c); if (l < 1e-14) continue; const w = l / 6, x = n[0] / l, y = n[1] / l, z = n[2] / l, d = -(x * P[a * 3] + y * P[a * 3 + 1] + z * P[a * 3 + 2]), q = [x * x, x * y, x * z, x * d, y * y, y * z, y * d, z * z, z * d, d * d];
    for (const v of [a, b, c]) { for (let k = 0; k < 10; k++) Q[v * 10 + k] += q[k] * w; W[v] += w; }
  }
  for (let v = 0; v < nv; v++) for (let k = 0; k < na; k++) { const a = attr[v * na + k]; S[v * na + k] = a * W[v]; S2[v] += a * a * W[v]; }
  const q = new Float64Array(10), ev = (x, y, z) => q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
  const best = [0, 0, 0];
  const cost = (a, b) => {
    for (let k = 0; k < 10; k++) q[k] = Q[a * 10 + k] + Q[b * 10 + k]; const w = W[a] + W[b] || 1e-12, ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], bx = P[b * 3], by = P[b * 3 + 1], bz = P[b * 3 + 2], L = (ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2; let e = 1e9;
    const go = (x, y, z) => { const c = ev(x, y, z); if (c < e) { e = c; best[0] = x; best[1] = y; best[2] = z; } };
    const r = q[0] * (q[4] * q[7] - q[5] * q[5]) - q[1] * (q[1] * q[7] - q[5] * q[2]) + q[2] * (q[1] * q[5] - q[4] * q[2]), s = Math.cbrt(Math.abs(r)); if (s > w * 1e-2) { const A = -q[3], B = -q[6], C = -q[8], x = (A * (q[4] * q[7] - q[5] * q[5]) - q[1] * (B * q[7] - q[5] * C) + q[2] * (B * q[5] - q[4] * C)) / r, y = (q[0] * (B * q[7] - q[5] * C) - A * (q[1] * q[7] - q[5] * q[2]) + q[2] * (q[1] * C - B * q[2])) / r, z = (q[0] * (q[4] * C - B * q[5]) - q[1] * (q[1] * C - B * q[2]) + A * (q[1] * q[5] - q[4] * q[2])) / r; const mx = (ax + bx) / 2, my = (ay + by) / 2, mz = (az + bz) / 2; if ((x - mx) ** 2 + (y - my) ** 2 + (z - mz) ** 2 < L) go(x, y, z); }
    go((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); if (e > 1e-12) { go(ax, ay, az); go(bx, by, bz); }
    let sa = 0; for (let k = 0; k < na; k++) { const t = S[a * na + k] + S[b * na + k]; sa += t * t; } const va = Math.max(0, (S2[a] + S2[b] - sa / w) / w);
    return Math.max(0, e) / w + va + L * len;
  };
  // 힙
  const H = []; const up = (i) => { const e = H[i]; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= e[0]) break; H[i] = H[p]; i = p; } H[i] = e; }, push = (e) => { H.push(e); up(H.length - 1); }, pop = () => { const r = H[0], e = H.pop(); if (H.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= e[0]) break; H[i] = H[c]; i = c; } H[i] = e; } return r; };
  const T = err * err, near = (v) => { const s = new Set(); for (const t of VF[v]) for (let k = 0; k < 3; k++) { const u = F[t * 3 + k]; if (u !== v) s.add(u); } return s; };
  const add = (a, b) => { const c = cost(a, b); if (c <= T) push([c, a, b, ver[a], ver[b], best[0], best[1], best[2]]); };
  for (let t = 0; t < nf; t++) for (let k = 0; k < 3; k++) { const a = F[t * 3 + k], b = F[t * 3 + (k + 1) % 3]; if (a < b) add(a, b); }
  const flips = (v, o, x, y, z) => { for (const t of VF[v]) { const i = F[t * 3] === v ? 0 : F[t * 3 + 1] === v ? 1 : 2, b = F[t * 3 + (i + 1) % 3], c = F[t * 3 + (i + 2) % 3]; if (b === o || c === o) continue; const l0 = cross(v, b, c), n0 = [n[0], n[1], n[2]]; const ux = P[b * 3] - x, uy = P[b * 3 + 1] - y, uz = P[b * 3 + 2] - z, vx = P[c * 3] - x, vy = P[c * 3 + 1] - y, vz = P[c * 3 + 2] - z, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l1 = Math.hypot(nx, ny, nz); if (l1 < 1e-12) return true; if (l0 > 1e-12 && (n0[0] * nx + n0[1] * ny + n0[2] * nz) < .35 * l0 * l1) return true; const m = Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, (ux - vx) ** 2 + (uy - vy) ** 2 + (uz - vz) ** 2); if (l1 / m < .12) return true; } return false; };
  const lm = lmax * lmax;
  while (H.length) {
    const [, a, b, va, vb, x, y, z] = pop(); if (gone[a] || gone[b] || ver[a] !== va || ver[b] !== vb) continue;
    const A = near(a), B = near(b); let c = 0, bad = false; for (const u of A) if (B.has(u)) c++; if (c !== 2) continue;
    for (const s of [A, B]) for (const u of s) { if (u === a || u === b) continue; if ((P[u * 3] - x) ** 2 + (P[u * 3 + 1] - y) ** 2 + (P[u * 3 + 2] - z) ** 2 > lm) { bad = true; break; } } if (bad || flips(a, b, x, y, z) || flips(b, a, x, y, z)) continue;
    P[a * 3] = x; P[a * 3 + 1] = y; P[a * 3 + 2] = z; for (let k = 0; k < 10; k++) Q[a * 10 + k] += Q[b * 10 + k]; for (let k = 0; k < na; k++) S[a * na + k] += S[b * na + k]; S2[a] += S2[b]; W[a] += W[b]; gone[b] = 1; ver[a]++;
    for (const t of VF[b]) { const i = t * 3; if (F[i] === a || F[i + 1] === a || F[i + 2] === a) { dead[t] = 1; for (let k = 0; k < 3; k++) { const u = F[i + k]; if (u !== b) VF[u] = VF[u].filter(j => j !== t); } } else { for (let k = 0; k < 3; k++) if (F[i + k] === b) F[i + k] = a; VF[a].push(t); } } VF[b] = [];
    for (const u of near(a)) { ver[u] += 0; add(Math.min(a, u), Math.max(a, u)); }
  }
  const map = new Int32Array(nv).fill(-1), op = [], oi = []; for (let t = 0; t < nf; t++) if (!dead[t]) for (let k = 0; k < 3; k++) { const v = F[t * 3 + k]; if (map[v] < 0) { map[v] = op.length / 3; op.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } oi.push(map[v]); }
  return { pos: new Float32Array(op), idx: oi };
}

// 삼각형을 고르게: 더 둥근 쪽으로 대각선을 바꾸고, 점을 이웃의 가운데로 살살 민다 (표면 위로 되돌리는 건 부르는 쪽에서)
export function relax(pos, idx, nor, { flip = true, move = .5 } = {}) {
  const nv = pos.length / 3, F = idx, at = (v) => [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]];
  if (flip) {
    const E = new Map(), key = (a, b) => a < b ? a * 1e6 + b : b * 1e6 + a, links = new Set(); for (let t = 0; t < F.length; t += 3) for (let k = 0; k < 3; k++) { const a = F[t + k], b = F[t + (k + 1) % 3], q = key(a, b), e = E.get(q); if (e) e.push(t); else E.set(q, [t]); links.add(q); }
    const ang = (p, a, b) => { const u = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], v = [b[0] - p[0], b[1] - p[1], b[2] - p[2]]; return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(...u) * Math.hypot(...v) || 1)))); };
    const nrm = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return n.map(x => x / l); };
    const used = new Set();
    for (const [, ts] of E) {
      if (ts.length !== 2 || used.has(ts[0]) || used.has(ts[1])) continue; const [s, t] = ts; let a, b, c, d; for (let k = 0; k < 3; k++) { const x = F[s + k], y = F[s + (k + 1) % 3], z = F[s + (k + 2) % 3]; const T = [F[t], F[t + 1], F[t + 2]]; if (T.includes(x) && T.includes(y)) { a = x; b = y; c = z; d = T.find(q => q !== x && q !== y); } }
      if (a == null || d == null || links.has(key(c, d))) continue; const A = at(a), B = at(b), C = at(c), D = at(d); if (ang(C, A, B) + ang(D, A, B) <= Math.PI + .02) continue; const n0 = nrm(A, B, C), n1 = nrm(B, A, D); if (n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2] < .9) continue; const m0 = nrm(C, D, B), m1 = nrm(D, C, A); if (m0[0] * n0[0] + m0[1] * n0[1] + m0[2] * n0[2] < .8 || m1[0] * n0[0] + m1[1] * n0[1] + m1[2] * n0[2] < .8) continue;
      F[s] = c; F[s + 1] = d; F[s + 2] = b; F[t] = d; F[t + 1] = c; F[t + 2] = a; used.add(s); used.add(t); links.add(key(c, d)); links.delete(key(a, b));
    }
  }
  if (move) { const sx = new Float64Array(nv * 3), c = new Int32Array(nv); for (let t = 0; t < F.length; t += 3) for (let k = 0; k < 3; k++) { const a = F[t + k], b = F[t + (k + 1) % 3]; for (let q = 0; q < 3; q++) sx[a * 3 + q] += pos[b * 3 + q]; c[a]++; } for (let v = 0; v < nv; v++) { if (!c[v]) continue; const d = [0, 1, 2].map(q => sx[v * 3 + q] / c[v] - pos[v * 3 + q]), n = [nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]], k = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; for (let q = 0; q < 3; q++) pos[v * 3 + q] += (d[q] - n[q] * k) * move; } }
}

// 그래픽 카드가 좋아하는 순서로 삼각형과 점을 줄 세운다 (Forsyth 방식). 파일도 더 잘 눌린다
export function order(m) {
  const I = m.index, nf = I.length / 3, nv = m.position.length / 3, SZ = 32, live = new Int32Array(nv), at = Array.from({ length: nv }, () => []); for (let i = 0; i < I.length; i++) { live[I[i]]++; at[I[i]].push(i / 3 | 0); }
  const cpos = new Int32Array(nv).fill(-1), sc = (v) => { if (!live[v]) return -1; let s = 0; const p = cpos[v]; if (p >= 0) s = p < 3 ? .75 : Math.pow(1 - (p - 3) / (SZ - 3), 1.5); return s + 2 / Math.sqrt(live[v]); }, vs = Float64Array.from({ length: nv }, (_, v) => sc(v)), done = new Uint8Array(nf), ts = new Float64Array(nf); for (let t = 0; t < nf; t++) ts[t] = vs[I[t * 3]] + vs[I[t * 3 + 1]] + vs[I[t * 3 + 2]];
  let cache = [], out = [], scan = 0; for (let n = 0; n < nf; n++) {
    let b = -1, bs = -1; for (const v of cache) for (const t of at[v]) if (!done[t] && ts[t] > bs) { bs = ts[t]; b = t; } if (b < 0) { while (done[scan]) scan++; b = scan; }
    done[b] = 1; const tri = [I[b * 3], I[b * 3 + 1], I[b * 3 + 2]]; out.push(...tri); for (const v of tri) { live[v]--; at[v] = at[v].filter(t => t !== b); } const next = [...tri, ...cache.filter(v => !tri.includes(v))], drop = next.splice(SZ); for (const v of drop) cpos[v] = -1; next.forEach((v, i) => { cpos[v] = i; }); cache = next; for (const v of [...next, ...drop]) { const s = sc(v), d = s - vs[v]; vs[v] = s; for (const t of at[v]) ts[t] += d; }
  }
  const map = new Int32Array(nv).fill(-1); let k = 0; const idx = out.map(v => map[v] < 0 ? map[v] = k++ : map[v]), re = (a, c) => { const o = new a.constructor(k * c); for (let v = 0; v < nv; v++) if (map[v] >= 0) for (let q = 0; q < c; q++) o[map[v] * c + q] = a[v * c + q]; return o; };
  return { position: re(m.position, 3), normal: re(m.normal, 4), aCol: re(m.aCol, 4), aMat: re(m.aMat, 4), aB1: re(m.aB1, 4), aB2: re(m.aB2, 4), index: k > 65535 ? new Uint32Array(idx) : new Uint16Array(idx) };
}
