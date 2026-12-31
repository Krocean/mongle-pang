// 친구와 가구를 주문하면 가져다주는 대장간.
// 1순위: 미리 정밀하게 구워 둔 파일(assets/m). 못 읽으면 2순위: 워커에서 바로 굽기. 그것도 안 되면 3순위: 이 자리에서 굽기
import { SHAPES } from './shapes.js';
import { unpack } from './pack.js';
import { Figure, hasGeometry, getGeometry, putGeometry } from './figure.js';
let w = null, alive = false, dead = false, seq = 1; const jobs = new Map(), wait = new Map(), ROUGH = { f: 38, p: 36 };
function boot() { if (w || dead) return; try { w = new Worker(new URL('./bake.worker.js', import.meta.url), { type: 'module' }); w.onmessage = (e) => { alive = true; const { n, m, err } = e.data, j = jobs.get(n); if (!j) return; jobs.delete(n); if (m) j.ok(m); else j.no(err); }; w.onerror = () => fail(); setTimeout(() => { if (!alive) fail(); }, 3500); } catch (e) { dead = true; } }
function fail() { if (dead) return; dead = true; try { w && w.terminate(); } catch (e) {} w = null; for (const [n, j] of jobs) { jobs.delete(n); j.local(); } }
let chain = Promise.resolve();
async function local(kind, id) { chain = chain.then(() => new Promise(r => setTimeout(r, 12))); await chain; const { bake } = await import('./bake.js'), S = await import('./sculpt.js'); let def = SHAPES[id]; if (kind !== 'f') def = (await S.loadProps())[id]; return bake(def, S.partsOf(kind, id), ROUGH[kind]); }
const rough = (kind, id) => { boot(); return new Promise((ok, no) => { const here = () => local(kind, id).then(ok, no); if (dead) { here(); return; } const n = seq++; jobs.set(n, { ok, no: here, local: here }); w.postMessage({ n, kind, id, res: ROUGH[kind] }); }); };
const early = globalThis.__pre || {};   // index.html이 게임 코드보다 먼저 받기 시작한 파일들
async function ready(kind, id) { const k = kind + '-' + id, e = early[k]; delete early[k]; const r = (e && await e) || await fetch(new URL(`../../assets/m/${k}.bin`, import.meta.url)); if (!r.ok) throw 0; return unpack(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
export function forge(kind, id) {
  const key = kind + '-' + id; if (hasGeometry(key)) return Promise.resolve(getGeometry(key)); if (wait.has(key)) return wait.get(key);
  const p = ready(kind, id).catch(() => rough(kind, id)).then((m) => { wait.delete(key); return putGeometry(key, m); }, (e) => { wait.delete(key); throw e; }); wait.set(key, p); return p;
}
export async function friend(id, { skin = null } = {}) { return new Figure(SHAPES[id], await forge('f', id), { skin: skin ?? (SHAPES[id].skin || 0) }); }
