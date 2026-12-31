// 방 꾸미기: 고르면 바로 방에 놓여 본다. 마음에 들면 데려온다.
import { h, btn, rb, icon, toast, boing, $, root } from './ui.js';
import { audio, haptic } from '../audio/audio.js';
import { S, save } from '../core/store.js';
import { PROPS, SLOTS, WALLS, FLOORS, defaults } from '../gfx/props.js';
import { FRIENDS, ORDER } from '../data/friends.js';
import { CHAPTERS } from '../data/stages.js';
import * as M from '../game/meta.js';
import { comma } from '../core/util.js';
import { syncPals, fimg } from './home.js';
let D = null;
export const decoOpen = () => D && D.el;
const LIST = { ...Object.fromEntries(Object.keys(SLOTS).map(k => [k, SLOTS[k].name])), wall: '벽지', floor: '바닥' };
const itemsOf = (s) => s === 'wall' ? Object.entries(WALLS).map(([id, w]) => ({ id, ...w })) : s === 'floor' ? Object.entries(FLOORS).map(([id, w]) => ({ id, ...w })) : Object.values(PROPS).filter(p => p.slot === s);
export const hasItem = (it) => (!it.price && !it.prize) || S.room.own.includes(it.id);
const now = (s) => S.room.set[s] || defaults[s];
export function openDeco(w, slot = 'friends', done) {
  if (D) return; D = { w, done, slot, pick: null }; const e = D.el = h('div.deco.on', {}, h('div.dhead', {}, D.tt = h('h2'), h('div.grow'), D.cd = h('span.pill', { html: icon('candy') + `<b>${comma(S.candy)}</b>` }), btn('btn sm mint', icon('check') + '완성', () => closeDeco())), D.tabs = h('div.dtabs.scroll'), D.list = h('div.dlist.scroll'), D.buy = h('div.dbuy'));
  const tab = (k, name) => h('button', { type: 'button', on: { click: () => { audio.tap(); haptic('tick'); revert(); show(k); } } }, name); D.tabs.append(tab('friends', '사는 친구'), ...Object.keys(LIST).map(k => tab(k, LIST[k]))); root().append(e); requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add('in'))); show(slot); audio.open();
}
function revert() { if (D.pick) { D.w.dress(S.room.set, true); D.pick = null; } }
function show(k) {
  D.slot = k; D.w.edit = SLOTS[k] ? k : null; const ks = ['friends', ...Object.keys(LIST)]; [...D.tabs.children].forEach((b, i) => { b.classList.toggle('on2', ks[i] === k); if (ks[i] === k) D.tabs.scrollTo({ left: b.offsetLeft - 120, behavior: 'smooth' }); }); D.tt.textContent = k === 'friends' ? '누구랑 살까?' : LIST[k]; D.list.innerHTML = ''; D.buy.innerHTML = '';
  if (k === 'friends') { D.buy.append(h('p', {}, `같이 살 친구 ${S.room.here.length}/6`)); ORDER.filter(id => S.friends[id]).forEach(id => { const b = h('button.ditem', { type: 'button', html: fimg(id) + `<b>${FRIENDS[id].name}</b>`, on: { click: () => { const L = S.room.here, i = L.indexOf(id); if (i >= 0) { if (L.length < 2) { toast('한 명은 있어야 덜 심심해요', 'heart'); return; } L.splice(i, 1); } else { if (L.length >= 6) { toast('여섯 명이면 집이 꽉 차요', 'home'); audio.nope(); return; } L.push(id); } audio.pop(3, 5, 1); haptic('light'); boing(b); save(); syncPals(); b.classList.toggle('sel', L.includes(id)); $('p', D.buy).textContent = `같이 살 친구 ${L.length}/6`; } } }); b.classList.toggle('sel', S.room.here.includes(id)); D.list.append(b); }); return; }
  for (const it of itemsOf(k)) {
    const own = hasItem(it), ch = it.prize && CHAPTERS.find(c => c.prize === it.id), th = k === 'wall' || k === 'floor' ? `<i class="sw p${it.pat} ${k}" style="--a:${it.a};--b:${it.b}"></i>` : `<img src="assets/img/p/${it.id}.webp" alt="" draggable="false">`;
    const b = h('button.ditem', { type: 'button', html: th + `<b>${it.name}</b>` + (own ? '' : ch ? `<em class="lk">${icon('map')}${ch.name}</em>` : `<em>${icon('candy')}${it.price}</em>`), on: { click: () => choose(k, it, b, ch) } }); b.dataset.id = it.id; b.classList.toggle('sel', now(k) === it.id); b.classList.toggle('own', own); D.list.append(b);
  }
}
function choose(k, it, b, ch) {
  audio.squish(1.2); haptic('light'); boing(b); [...D.list.children].forEach(c => c.classList.toggle('sel', c === b)); D.buy.innerHTML = ''; D.w.dress({ ...S.room.set, [k]: it.id }, true);
  if (hasItem(it)) { S.room.set[k] = it.id; D.pick = null; save(); return; } D.pick = it;
  if (ch) { D.buy.append(h('p', {}, `${ch.name} 여행을 마치면 받을 수 있어요`)); return; }
  D.buy.append(btn('btn wide butter', `${it.name} 데려오기 <span class="cost">${icon('candy')}${it.price}</span>`, (e, q) => { if (!M.spend(it.price)) { toast(`별사탕이 ${it.price - S.candy}개 모자라요`, 'candy'); audio.nope(); return; } S.room.own.push(it.id); S.room.set[k] = it.id; D.pick = null; save(true); audio.win(); audio.say('new'); haptic('win'); $('b', D.cd).textContent = comma(S.candy); D.w.edit = null; const s = SLOTS[k]; if (s) D.w.spr.sparkle(s.at[0], s.at[1] + .6, 18, 1.1, [1, .92, .6], s.at[2] + .8); D.w.pals.forEach((p, i) => setTimeout(() => { p.f.hop(3.4); p.f.express('happy', 'open', 1); }, i * 90)); show(k); }));
}
export function closeDeco(force) { if (!D) return; if (!force) revert(); const d = D; D = null; d.w.edit = null; d.el.classList.remove('in'); setTimeout(() => d.el.remove(), 340); if (!force) { audio.back(); d.done && d.done(); } }
