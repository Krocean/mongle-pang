// 친구와 가구를 주문하면 구워서 돌려주는 대장간
import { bake } from './bake.js';
import { SHAPES } from './shapes.js';
import { Figure, hasGeometry, putGeometry, figureGeometry } from './figure.js';
let w = null, alive = false, dead = false, seq = 1; const jobs = new Map(), wait = new Map();
function boot() { if (w || dead) return; try { w = new Worker(new URL('./bake.worker.js', import.meta.url), { type: 'module' }); w.onmessage = (e) => { alive = true; const { n, m, err } = e.data, j = jobs.get(n); if (!j) return; jobs.delete(n); if (m) j.ok(m); else j.no(err); }; w.onerror = () => fail(); setTimeout(() => { if (!alive) fail(); }, 3500); } catch (e) { dead = true; } }
function fail() { if (dead) return; dead = true; try { w && w.terminate(); } catch (e) {} w = null; for (const [n, j] of jobs) { jobs.delete(n); j.local(); } }
let chain = Promise.resolve();
async function local(kind, id, res) { chain = chain.then(() => new Promise(r => setTimeout(r, 12))); await chain; let def = SHAPES[id]; if (kind !== 'f') def = (await import('./props.js')).PROPS[id]; return bake(def, res); }
export function forge(kind, id, res) {
  const key = kind + id + ':' + res; if (hasGeometry(id, res)) return Promise.resolve(putGeometry(id, res)); if (wait.has(key)) return wait.get(key); boot();
  const p = new Promise((ok, no) => { if (dead) { local(kind, id, res).then(ok, no); return; } const n = seq++; jobs.set(n, { ok, no: () => local(kind, id, res).then(ok, no), local: () => local(kind, id, res).then(ok, no) }); w.postMessage({ n, kind, id, res }); }).then((m) => { wait.delete(key); return putGeometry(id, res, m); });
  wait.set(key, p); return p;
}
// 급할 땐 바로, 아니면 워커에서
export async function friend(id, { res = 40, skin = null } = {}) { await forge('f', id, res); return new Figure(SHAPES[id], { res, skin: skin ?? (SHAPES[id].skin || 0) }); }
export function friendNow(id, { res = 40, skin = null } = {}) { figureGeometry(SHAPES[id], res); return new Figure(SHAPES[id], { res, skin: skin ?? (SHAPES[id].skin || 0) }); }
