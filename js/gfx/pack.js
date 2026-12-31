// 구운 메시를 작은 파일로 접고 펴기 (gzip은 바깥에서).
// 삼각형은 '방금 그린 변에 이어 붙는다'는 점을, 점은 '이웃으로 짐작한 자리와의 차이'만 적는다. 한 점이 8바이트 남짓이 된다
const zz = (d) => (d << 1) ^ (d >> 31), uz = (u) => (u >>> 1) ^ -(u & 1), PB = 2047, NB = 511, B = ['aCol', 'aMat', 'aB1', 'aB2'];
const FIFO = () => ({ e: [], v: [], edge(a, b, c) { this.e.unshift([a, b, c]); if (this.e.length > 15) this.e.pop(); }, vert(v) { this.v.unshift(v); if (this.v.length > 14) this.v.pop(); } });
const oct = (x, y, z) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= s; y /= s; if (z < 0) { const a = (1 - Math.abs(y)) * (x < 0 ? -1 : 1), b = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = a; y = b; } return [Math.round((x + 1) / 2 * NB), Math.round((y + 1) / 2 * NB)]; };
// 이웃 셋(x, y, 맞은편 w)으로 새 점의 값을 짐작한다
const guess = (a, R, v, para) => { const x = R[v * 3]; if (x < 0) return v ? a[v - 1] : 0; const y = R[v * 3 + 1]; return para ? a[x] + a[y] - a[R[v * 3 + 2]] : a[x] + a[y] >> 1; };

export function pack(m) {
  const nv = m.position.length / 3, ni = m.index.length, lo = [1e9, 1e9, 1e9]; let ext = 0; for (let k = 0; k < 3; k++) { let h = -1e9; for (let i = k; i < nv * 3; i += 3) { lo[k] = Math.min(lo[k], m.position[i]); h = Math.max(h, m.position[i]); } ext = Math.max(ext, h - lo[k]); }
  const code = [], raw = [], num = (d) => { while (d > 127) { raw.push(d & 127 | 128); d >>>= 7; } raw.push(d); }, R = new Int32Array(nv * 3).fill(-1), Q = FIFO(); let next = 0;
  for (let i = 0; i < ni; i += 3) {
    let t = [m.index[i], m.index[i + 1], m.index[i + 2]], hit = -1; for (let k = 0; k < Q.e.length && hit < 0; k++) for (let r = 0; r < 3; r++) if (t[r] === Q.e[k][0] && t[(r + 1) % 3] === Q.e[k][1]) { hit = k; t = [t[r], t[(r + 1) % 3], t[(r + 2) % 3]]; break; }
    if (hit >= 0) { const [x, y, z] = t, w = Q.e[hit][2]; let c = Q.v.indexOf(z) + 1 || 15; if (z === next) { c = 0; R[z * 3] = x; R[z * 3 + 1] = y; R[z * 3 + 2] = w; next++; Q.vert(z); } code.push(hit << 4 | c); if (c === 15) num(next - z); }
    else { code.push(0xf0); for (const v of t) { num(next - v); if (v === next) next++; Q.vert(v); } }
    const [a, b, c] = t; Q.edge(b, a, c); Q.edge(c, b, a); Q.edge(a, c, b); t.forEach((v, k) => { m.index[i + k] = v; });
  }
  const S = [], wide = (get, para) => { const a = Int32Array.from({ length: nv }, (_, v) => get(v)), p = new Uint8Array(nv), q = new Uint8Array(nv); for (let v = 0; v < nv; v++) { const u = zz(a[v] - guess(a, R, v, para)); p[v] = u; q[v] = u >> 8; } S.push(p, q); }, byte = (get) => { const a = Int32Array.from({ length: nv }, (_, v) => get(v)), p = new Uint8Array(nv); for (let v = 0; v < nv; v++) p[v] = zz((a[v] - guess(a, R, v)) << 24 >> 24); S.push(p); };
  for (let k = 0; k < 3; k++) wide((v) => Math.round((m.position[v * 3 + k] - lo[k]) / ext * PB), true); const O = Array.from({ length: nv }, (_, v) => oct(m.normal[v * 4], m.normal[v * 4 + 1], m.normal[v * 4 + 2])); wide((v) => O[v][0]); wide((v) => O[v][1]);
  byte((v) => m.normal[v * 4 + 3] >> 10); for (const n of B) for (let k = 0; k < 4; k++) byte((v) => n === 'aCol' && k === 3 ? m[n][v * 4 + k] >> 1 : m[n][v * 4 + k]);
  const head = new DataView(new ArrayBuffer(32)); [nv, ni, code.length, raw.length].forEach((x, k) => head.setUint32(k * 4, x, true)); [...lo, ext].forEach((x, k) => head.setFloat32(16 + k * 4, x, true));
  const all = new Uint8Array(32 + code.length + raw.length + S.length * nv); all.set(new Uint8Array(head.buffer)); all.set(code, 32); all.set(raw, 32 + code.length); S.forEach((s, k) => all.set(s, 32 + code.length + raw.length + k * nv)); return all;
}
export function unpack(buf) {
  const h = new DataView(buf), nv = h.getUint32(0, true), ni = h.getUint32(4, true), nc = h.getUint32(8, true), nr = h.getUint32(12, true), ext = h.getFloat32(28, true), u = new Uint8Array(buf, 32); let r = nc, next = 0, at = nc + nr;
  const index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), R = new Int32Array(nv * 3).fill(-1), E = new Int32Array(48), W = new Int32Array(16), num = () => { let d = 0, s = 0, b; do { b = u[r++]; d |= (b & 127) << s; s += 7; } while (b > 127); return d; };
  // 최근 변 15개와 점 14개를 고리 모양 배열에 담아 두고 되짚는다 (배열을 밀어내지 않아서 훨씬 빠르다)
  let eh = 0, vh = 0; const fresh = () => { const v = next - num(); if (v === next) next++; vh = vh + 1 & 15; W[vh] = v; return v; };
  for (let i = 0, k = 0; i < ni; i += 3) {
    const c = u[k++], e = c >> 4; let x, y, z;
    if (e < 15) { const q = (eh - e & 15) * 3, f = c & 15; x = E[q]; y = E[q + 1]; if (!f) { z = next++; R[z * 3] = x; R[z * 3 + 1] = y; R[z * 3 + 2] = E[q + 2]; vh = vh + 1 & 15; W[vh] = z; } else z = f < 15 ? W[vh - f + 1 & 15] : next - num(); }
    else { x = fresh(); y = fresh(); z = fresh(); }
    index[i] = x; index[i + 1] = y; index[i + 2] = z; let q = (eh = eh + 1 & 15) * 3; E[q] = y; E[q + 1] = x; E[q + 2] = z; q = (eh = eh + 1 & 15) * 3; E[q] = z; E[q + 1] = y; E[q + 2] = x; q = (eh = eh + 1 & 15) * 3; E[q] = x; E[q + 1] = z; E[q + 2] = y;
  }
  const a = new Int32Array(nv), wide = (para) => { for (let v = 0; v < nv; v++) a[v] = guess(a, R, v, para) + uz(u[at + v] | u[at + nv + v] << 8); at += nv * 2; return a; }, byte = () => { for (let v = 0; v < nv; v++) a[v] = guess(a, R, v) + uz(u[at + v]) & 255; at += nv; return a; };
  const position = new Float32Array(nv * 3), normal = new Int16Array(nv * 4), out = { position, normal, index }; for (let k = 0; k < 3; k++) { const lo = h.getFloat32(16 + k * 4, true), s = ext / PB; wide(true); for (let v = 0; v < nv; v++) position[v * 3 + k] = lo + a[v] * s; }
  const p = Int32Array.from(wide()); wide(); for (let v = 0; v < nv; v++) { let x = p[v] / NB * 2 - 1, y = a[v] / NB * 2 - 1; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const t = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = t; } const l = 32767 / Math.sqrt(x * x + y * y + z * z); normal[v * 4] = x * l; normal[v * 4 + 1] = y * l; normal[v * 4 + 2] = z * l; }
  byte(); for (let v = 0; v < nv; v++) normal[v * 4 + 3] = Math.min(32767, a[v] * 1057); for (const n of B) { const o = out[n] = new Uint8Array(nv * 4); for (let k = 0; k < 4; k++) { byte(); const s = n === 'aCol' && k === 3 ? 1 : 0; for (let v = 0; v < nv; v++) o[v * 4 + k] = s ? a[v] * 255 / 127 : a[v]; } } return out;
}
