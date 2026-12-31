// 친구와 가구를 미리 정밀하게 굽는다 → assets/m/*.bin
//   node tools/build-mesh.mjs            전부
//   node tools/build-mesh.mjs f          친구만      node tools/build-mesh.mjs f mochi pudding   몇 명만
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
const DRAFT = !!process.env.DRAFT;   // 빚어 보는 중에는 대충 빨리
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.env.MESH_OUT || root + '/assets/m';
// f: 말랑하게 변형되므로 촘촘하게, p: 움직이지 않으니 모양만 지키면 된다
const SET = { f: { res: 92, err: .0011, lmax: .058, wc: .0065, wa: .004, wn: .006, relax: 3 }, p: { res: 84, err: .0032, lmax: 9, wc: .012, wa: .009, wn: .012, relax: 0 } };
if (isMainThread) {
  const [kind, ...ids] = process.argv.slice(2), { SHAPES } = await import('../js/gfx/shapes.js'), { PROPS } = await import('../js/gfx/props.js'), t0 = Date.now(); fs.mkdirSync(OUT, { recursive: true });
  const jobs = [...(kind === 'p' ? [] : Object.keys(SHAPES).map(i => ['f', i])), ...(kind === 'f' ? [] : Object.keys(PROPS).map(i => ['p', i]))].filter(([, i]) => !ids.length || ids.includes(i)), log = []; let k = 0;
  await Promise.all(Array.from({ length: Math.min(os.cpus().length, jobs.length) }, () => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: 1 }), next = () => { const j = jobs[k++]; if (j) w.postMessage(j); else { w.terminate(); ok(); } }; w.on('message', (r) => { log.push(r); next(); }); w.on('error', no); next(); })));
  let v = 0, t = 0, b = 0; for (const r of log.sort((a, b) => a.n < b.n ? -1 : 1)) { v += r.v; t += r.t; b += r.b; if (process.env.V || ids.length) console.log(r.n.padEnd(20), `${r.v0}→${r.v}점`, r.t + '면', (r.b / 1024).toFixed(1) + 'KB', r.ms + 'ms'); } console.log(`${log.length}개  점 ${v}  면 ${t}  ${(b / 1024).toFixed(0)}KB  ${((Date.now() - t0) / 1000).toFixed(1)}초`);
  if (!ids.length && !kind) for (const f of fs.readdirSync(OUT)) if (!jobs.some(([a, i]) => f === a + '-' + i + '.bin')) fs.unlinkSync(OUT + '/' + f);
} else {
  const { field, mesh, snapTo } = await import('../js/gfx/sdf.js'), { dresser, assemble } = await import('../js/gfx/bake.js'), { decimate, relax, order } = await import('./lib/decimate.mjs'), { pack, unpack } = await import('../js/gfx/pack.js'), { SHAPES } = await import('../js/gfx/shapes.js'), { PROPS } = await import('../js/gfx/props.js'), { partsOf, loadProps } = await import('../js/gfx/sculpt.js'); await loadProps();
  parentPort.on('message', ([kind, id]) => {
    const t0 = Date.now(), def = (kind === 'f' ? SHAPES : PROPS)[id], C = { ...SET[kind], ...def.lod }, parts = partsOf(kind, id); let v0 = 0; if (DRAFT) { C.res *= .62; C.err *= 1.6; C.relax = 1; }
    const list = parts.map((part) => {
      const f = field(part.prims, part.disp), d = dresser(part, parts, true), m = mesh(f, Math.round(C.res * Math.min(part.res || 1, 2.4))), n = m.pos.length / 3, na = 7, attr = new Float64Array(n * na); v0 += n;
      for (let v = 0; v < n; v++) { const a = [m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2], m.nor[v * 3], m.nor[v * 3 + 1], m.nor[v * 3 + 2]], c = d.color(...a); for (let k = 0; k < 3; k++) { attr[v * na + k] = c[k] * C.wc; attr[v * na + 3 + k] = a[3 + k] * C.wn; } attr[v * na + 6] = d.rough(...a) * C.wa; }
      const o = decimate({ pos: m.pos, idx: m.idx, attr, na }, { err: C.err * (part.err || 1), lmax: part.bone === 'top' || part.cast === false ? C.lmax * 1.9 : C.lmax }), nor = new Float32Array(o.pos.length), snap = () => { for (let v = 0; v < o.pos.length; v += 3) snapTo(f, o.pos, nor, v); }; snap(); for (let i = 0; i < C.relax; i++) { relax(o.pos, o.idx, nor); snap(); } if (!C.relax) relax(o.pos, o.idx, nor, { move: 0 });
      if (process.env.V > 1) console.log(id, part.c, o.pos.length / 3); return { part, pos: o.pos, nor, idx: o.idx, d };
    });
    const m = order(assemble(def, list)), z = zlib.gzipSync(pack(m), { level: 9 }); fs.writeFileSync(`${OUT}/${kind}-${id}.bin`, z);
    const q = zlib.gunzipSync(z), u = unpack(q.buffer.slice(q.byteOffset, q.byteOffset + q.length)); if (u.index.some((x, i) => x !== m.index[i]) || u.aCol.some((x, i) => Math.abs(x - m.aCol[i]) > 2) || u.aMat.some((x, i) => x !== m.aMat[i]) || u.aB1.some((x, i) => x !== m.aB1[i]) || u.position.some((x, i) => Math.abs(x - m.position[i]) > 2e-3)) throw new Error('파일이 되돌려지지 않아요: ' + id);
    parentPort.postMessage({ n: kind + '-' + id, v0, v: m.position.length / 3, t: m.index.length / 3, b: z.length, ms: Date.now() - t0 });
  });
}
