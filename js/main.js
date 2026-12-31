// 몽글팡 시작점
import { load, S, save, isNew, unpack } from './core/store.js';
import { initView, view } from './gfx/view.js';
import { applyTime } from './gfx/env.js';
import { audio } from './audio/audio.js';
import { go, goHome, at } from './ui/routes.js';
import * as play from './ui/play.js';
import * as home from './ui/home.js';
import { toast, card, h, btn, topLayer, closeAll, app } from './ui/ui.js';
import './ui/flow.js';
import { dayKey } from './core/util.js';

load(); const boot = document.getElementById('boot'), gl = document.getElementById('gl'), hash = location.hash;
applyTime(home.timeName());
const done = () => { boot.classList.add('out'); setTimeout(() => boot.remove(), 700); };

// 손끝은 지금 보이는 화면으로
const P = { play: play.pointer, home: home.pointer };
export const onPointer = (name, fn) => { P[name] = fn; };
window.__route = (name, fn) => onPointer(name, fn);
let pid = null; const T = { pointerdown: 'down', pointermove: 'move', pointerup: 'up', pointercancel: 'cancel' };
for (const t in T) gl.addEventListener(t, (e) => {
  if (t === 'pointerdown') { audio.unlock(); if (pid !== null) return; pid = e.pointerId; try { gl.setPointerCapture(pid); } catch (x) {} } else if (e.pointerId !== pid) return;
  if (t === 'pointerup' || t === 'pointercancel') pid = null; const f = P[at()] || P.intro; f && f(T[t], e.clientX, e.clientY, e.pointerType !== 'mouse');
});
document.addEventListener('touchmove', (e) => { if (!e.target.closest?.('.scroll')) e.preventDefault(); }, { passive: false }); document.addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('dblclick', (e) => e.preventDefault()); document.addEventListener('contextmenu', (e) => { if (!e.target.closest?.('.savepic,textarea,input')) e.preventDefault(); });
document.addEventListener('visibilitychange', () => { audio.suspend(document.hidden); if (document.hidden && at() === 'play') play.pause(); else if (!document.hidden && at() === 'home' && S.seenDay && S.seenDay !== dayKey()) goHome(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') { const l = topLayer(); if (l) l.close(); else if (at() === 'play') play.pause(); else if (at() && at() !== 'home') goHome(); } });

async function start() {
  if (!initView(gl)) { document.getElementById('boot-t').textContent = '이 브라우저에서는 3D를 그릴 수 없어요. 사파리나 크롬에서 열어주세요.'; return; }
  if (hash.startsWith('#make')) { done(); (await import('./ui/make.js')).openMaker(); return; }
  let gift = null; if (hash.startsWith('#gift=')) try { gift = unpack(hash.slice(6).split('&')[0]); } catch (e) { setTimeout(() => toast('선물 링크가 중간에 잘린 것 같아요. 다시 받아보세요', 'gift'), 3000); }
  if (hash) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  if (isNew()) { const m = await import('./ui/intro.js'); await m.showIntro({ gift, ready: done }); return; }
  await goHome({ greet: !gift }); done(); if (gift) setTimeout(async () => (await import('./ui/letters.js')).receiveGift(gift), 1200);
  if (hash.startsWith('#vs=')) try { const v = unpack(hash.slice(4)); (await import('./ui/daily.js')).receiveVs(v); } catch (e) {}
}
start().catch((e) => { console.error(e); document.getElementById('boot-t') && (document.getElementById('boot-t').textContent = '앗, 반죽이 엎어졌어요. 새로고침해 주세요.'); });
if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude/.test(location.host)) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
window.__m = { get S() { return S; }, view, audio, go, at, play, home, save };
