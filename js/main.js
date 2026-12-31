// 몽글팡 시작점
import { load, S, save, isNew, unpack, restore } from './core/store.js';
import { initView, view, prepare } from './gfx/view.js';
import { applyTime } from './gfx/env.js';
import { audio } from './audio/audio.js';
import { go, goHome, at } from './ui/routes.js';
import * as play from './ui/play.js';
import * as home from './ui/home.js';
import { toast, card, h, btn, topLayer, closeAll } from './ui/ui.js';
import { hold } from './ui/flow.js';
import { initBack } from './ui/back.js';
import { dayKey } from './core/util.js';

load(); const boot = document.getElementById('boot'), gl = document.getElementById('gl'), hash = location.hash;
applyTime(home.timeName());
const done = () => { boot.classList.add('out'); setTimeout(() => boot.remove(), 700); };

// 손끝은 지금 보이는 화면으로
const P = { play: play.pointer, home: home.pointer };
export const onPointer = (name, fn) => { P[name] = fn; };
window.__route = (name, fn) => onPointer(name, fn);
let pid = null, sid = null; const T = { pointerdown: 'down', pointermove: 'move', pointerup: 'up', pointercancel: 'cancel' };
for (const t in T) gl.addEventListener(t, (e) => {
  const f = P[at()] || P.intro, end = t === 'pointerup' || t === 'pointercancel', say = (k, id) => f && f(k, e.clientX, e.clientY, e.pointerType !== 'mouse', id), grab = () => { try { gl.setPointerCapture(e.pointerId); } catch (x) {} };
  if (t !== 'pointermove') view.touch = !end || (e.pointerId === sid ? pid : sid) !== null;                    // 만지는 동안에는 화면을 더 매끄럽게
  if (e.pointerId === sid) { if (end) sid = null; say(T[t], 1); return; }                                   // 두 번째 손가락: 친구를 만지는 화면에서만
  if (t === 'pointerdown') { audio.unlock(); if (pid !== null) { if (!e.isPrimary) { if (f && f.multi && sid === null) { sid = e.pointerId; grab(); say('down', 1); } return; } say('cancel', 0); } pid = e.pointerId; grab(); } else if (e.pointerId !== pid) return;
  if (end) pid = null; say(T[t], 0);
});
document.addEventListener('touchmove', (e) => { if (!e.target.closest?.('.scroll')) e.preventDefault(); }, { passive: false }); document.addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('dblclick', (e) => e.preventDefault()); document.addEventListener('contextmenu', (e) => { if (!e.target.closest?.('.savepic,textarea,input')) e.preventDefault(); });
document.addEventListener('visibilitychange', () => { audio.suspend(document.hidden); if (document.hidden && at() === 'play') play.pause(); else if (!document.hidden && at() === 'home' && S.seenDay && S.seenDay !== dayKey()) goHome(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') { const l = topLayer(); if (l) l.close(); else if (at() === 'play') play.pause(); else if (at() && at() !== 'home') goHome(); } });

initBack();
// 이미 켜져 있는 앱에서 편지·도전장 링크를 누르면 주소만 바뀐다. 새로 열어서 받는다
addEventListener('hashchange', () => { if (/^#(gift|vs|go|make)/.test(location.hash)) { save(true); location.reload(); } });

// 카카오톡 안에서는 기록이 따로 저장된다. 진짜 브라우저로 한 번만 권한다
const kakao = () => new Promise(ok => { done(); const ios = /iPhone|iPad/i.test(navigator.userAgent); let L; L = card([h('div', { html: '<img class="fi mid" src="assets/img/f/mochi-1.webp" alt="">' }), h('h2', {}, `${ios ? '사파리' : '크롬'}에서 만나요`), h('p', {}, '카카오톡 안에서 열면 기록이 여기에만 남아요. 밖에서 열면 홈 화면에 추가할 수도 있고, 기록도 더 안전해요.'), h('div.btns', {}, btn('btn wide', '밖에서 열기', () => { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href); setTimeout(() => toast(`안 열리면 ${ios ? '오른쪽 아래' : '오른쪽 위'} 메뉴에서 "다른 브라우저로 열기"를 눌러주세요`), 1800); }), btn('btn cream wide', '그냥 여기서 할래요', () => { S.seen.kk = 1; save(); L.close(); }))], { onClose: ok }); });
// 그래픽 연결이 끝내 돌아오지 않으면: 저장하고 한 번은 알아서 새로 연다. 금방 또 그러면 물어본다
view.onDead = () => { save(true); let last = 0; try { last = +sessionStorage.getItem('mongle3-gl') || 0; sessionStorage.setItem('mongle3-gl', Date.now()); } catch (e) {} if (Date.now() - last > 6e4) { location.reload(); return; } closeAll(); card([h('div', { html: '<img class="fi mid" src="assets/img/f/mochi-2.webp" alt="">' }), h('h2', {}, '화면이 깜빡 졸았어요'), h('p', {}, '기록은 잘 저장해 뒀어요. 다시 열면 이어서 할 수 있어요.'), h('div.btns', {}, btn('btn wide', '다시 열기', () => location.reload()))], {}); };
async function start() {
  if (!initView(gl)) { document.getElementById('boot-t').textContent = '이 브라우저에서는 3D를 그릴 수 없어요. 사파리나 크롬에서 열어주세요.'; return; }
  if (hash.startsWith('#make')) { done(); (await import('./ui/make.js')).openMaker(); return; }
  if (/KAKAOTALK/i.test(navigator.userAgent) && !S.seen.kk) await kakao();
  let moved = false; if (hash.startsWith('#save=') && isNew()) try { restore(hash.slice(6)); moved = true; } catch (e) {}   // 사파리 → 홈 화면 앱 이사
  let gift = null, cut = false; const torn = () => cut && setTimeout(() => toast('링크가 중간에 잘렸어요. 다시 받아보세요', 'gift'), 1200); if (hash.startsWith('#gift=')) try { gift = unpack(hash.slice(6).split('&')[0]); } catch (e) { cut = true; }
  if (hash) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  if (gift && !isNew()) { const { giftKnown } = await import('./game/meta.js'); if (giftKnown(gift)) gift = null; }
  if (isNew()) { const m = await import('./ui/intro.js'); await m.showIntro({ gift, ready: done }); torn(); return; }
  const vs = hash.startsWith('#vs='); if (gift || vs) hold(true);
  await goHome({ greet: !gift && !vs, boot: true }); done(); torn(); if (moved) setTimeout(() => toast('기록도 같이 이사 왔어요', 'home'), 900); if (gift) setTimeout(async () => { try { await (await import('./ui/letters.js')).receiveGift(gift, () => hold(false)); } catch (e) { hold(false); } }, 1200);
  const to = /^#go=(classic|daily|photo)$/.exec(hash); if (to) setTimeout(() => at() === 'home' && go(to[1]), 500);
  if (vs) { try { (await import('./ui/daily.js')).receiveVs(unpack(hash.slice(4))); } catch (e) { toast('도전장 링크가 중간에 잘린 것 같아요', 'gift'); } hold(false); }
}
// 한가할 때 퍼즐 화면을 미리 데워 둔다. 그래야 '퍼즐 하기'를 누르자마자 시작된다
const quiet = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 5000 }) : setTimeout(f, 120));
const warm = () => { if (at() !== 'home' || view.lost) return; play.world().warm(prepare); quiet(() => { import('./ui/result.js'); import('./ui/gacha.js'); }); };
start().then(() => setTimeout(() => quiet(warm), 2400)).catch((e) => { console.error(e); document.getElementById('boot-t') && (document.getElementById('boot-t').textContent = '앗, 반죽이 엎어졌어요. 새로고침해 주세요.'); });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw')) && !/claude/.test(location.host)) addEventListener('load', async () => { try { await navigator.serviceWorker.register('sw.js'); const r = await navigator.serviceWorker.ready; setTimeout(() => r.active && r.active.postMessage({ fill: document.documentElement.dataset.v }), 9000); } catch (e) {} });
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__inst = e; });
window.__m = { get S() { return S; }, view, audio, go, at, play, home, save };
