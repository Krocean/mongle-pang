// 화면 넘기기: 크림이 스르륵 덮였다가 걷힌다
import { h, root } from './ui.js';
import { sleep } from '../core/util.js';
import { audio } from '../audio/audio.js';
let el = null, busy = false;
export const moving = () => busy;
export async function wipe(fn, { quick = false } = {}) {
  if (busy) return; busy = true; el = el || h('div.wipe', { html: '<svg viewBox="0 0 100 200" preserveAspectRatio="none"><path fill="#FFF3EE" d="M0 12C12 0 22 0 34 9S58 18 70 8 92 0 100 10V190C90 200 80 200 68 191S42 182 30 192 8 200 0 190Z"/></svg><div class="wm"><i></i><i></i><b></b><b></b></div>' }); document.getElementById('app').append(el); void el.offsetWidth;
  el.className = 'wipe go'; audio.noise?.(.35, { f: 900, g: .05, q: .4, to: 300 }); await sleep(quick ? 260 : 330); const t = setTimeout(() => el.classList.add('wait'), 260); try { await fn(); } catch (e) { console.error(e); } clearTimeout(t); await sleep(60); el.classList.remove('wait'); el.classList.add('out'); await sleep(360); el.className = 'wipe'; el.remove(); busy = false;
}
// 화면 전체를 쓰는 페이지 (3D 위에 덮는 종이)
export function page(cls, ...kids) { const e = h('div.page.' + cls, {}, kids); root().append(e); return e; }
