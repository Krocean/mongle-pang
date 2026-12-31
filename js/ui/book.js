// 도감과 띠부씰 앨범, 친구 프로필
import { h, btn, rb, icon, sheet, card, toast, boing, $ } from './ui.js';
import { audio, haptic } from '../audio/audio.js';
import { S, save } from '../core/store.js';
import { FRIENDS, ORDER, SKILLS } from '../data/friends.js';
import { CHAPTERS } from '../data/stages.js';
import * as M from '../game/meta.js';
import { comma, diffDays, josa } from '../core/util.js';
import { fimg, home, syncPals, refresh } from './home.js';
import { go, at } from './routes.js';
const SETS = [[1, '디저트 가게'], [2, '겨울 골목'], ['s', '시크릿'], ['gift', '선물로 온 친구']];
const full = (id) => [0, 1, 2, 3].every(v => S.stick[`${id}:${v}`]);
export function openBook(tab = 'pal') {
  const body = h('div'), have = ORDER.filter(M.owned).length, L = sheet('도감', body, { onClose: () => refresh() }); const tabs = h('div.gtabs', {}, [['pal', `친구 ${have}/${ORDER.length}`], ['stk', `띠부씰 ${Object.keys(S.stick).length}/${ORDER.length * 4}`]].map(([k, t]) => h('button' + (k === tab ? '.on2' : ''), { type: 'button', on: { click: (e) => { audio.paper(); [...tabs.children].forEach(b => b.classList.toggle('on2', b === e.currentTarget)); draw(k); } } }, t))), box = h('div'); body.append(tabs, box);
  const draw = (t) => { box.innerHTML = ''; (t === 'pal' ? pals : album)(box, L); }; draw(tab); return L;
}
function pals(box) {
  for (const [set, name] of SETS) { const list = ORDER.filter(id => FRIENDS[id].set === set), n = list.filter(M.owned).length; box.append(h('h3.bkh', {}, name, h('small', {}, `${n} / ${list.length}`)), h('div.bkg', {}, list.map(id => { const own = M.owned(id), f = S.friends[id]; return h('button.bkc' + (own ? '' : '.no') + (set === 's' ? '.sec' : ''), { type: 'button', html: `${fimg(id, own && f.lv >= 5 ? 3 : 0)}<b>${own ? FRIENDS[id].name : '???'}</b>` + (own ? `<span class="bkl">${icon('heart')}${f.lv}</span>` : ''), on: { click: (e) => { audio.tap(); haptic('light'); boing(e.currentTarget); own ? openProfile(id) : hint(id); } } }); }))); }
}
function hint(id) { const F = FRIENDS[id], c = CHAPTERS.find(c => c.friend === id), t = F.set === 'gift' ? '누군가 마음을 담아 보낸 선물 링크로만 만날 수 있어요' : F.set === 's' ? '왁뿌볼에서 아주 가끔 나와요. 늦어도 서른 번 안에는 꼭!' : `왁뿌볼 "${M.SERIES[F.set].name}"에서 자고 있어요${c ? `. 여행 "${c.name}" 끝에서도 만날 수 있어요` : ''}`; let L; L = card([h('div.hint', { html: fimg(id, 0, 'mid') }), h('h2', {}, '아직 못 만난 친구'), h('p', {}, t), h('div.btns', {}, F.set !== 'gift' ? btn('btn wide', icon('ball') + '왁뿌볼 보러 가기', () => { L.close(); go('gacha'); }) : btn('btn cream wide', '기다려볼게요', () => L.close()))], { soft: true }); }
// ---------- 띠부씰 앨범 ----------
function album(box) {
  box.append(h('p.note', { style: { margin: '10px 4px 12px' } }, '한 친구의 씰 네 장을 다 모으면 별사탕 30개! 모은 씰은 네컷과 다이어리에 붙일 수 있어요.'));
  for (const id of ORDER) { const own = [0, 1, 2, 3].filter(v => S.stick[`${id}:${v}`]); if (!own.length && !M.owned(id)) continue; const done = full(id), paid = S.seen['stk:' + id], row = h('div.alb' + (done ? '.full' : ''), {}, h('div.albn', {}, h('b', {}, FRIENDS[id].name), done && !paid ? btn('btn sm butter', `${icon('candy')}30`, (e, b) => { S.seen['stk:' + id] = 1; M.earn(30); audio.candy(5); audio.say('good'); haptic('win'); b.replaceWith(h('small', {}, '완성!')); }) : h('small', {}, done ? '완성!' : `${own.length}/4`)), h('div.albs', {}, [0, 1, 2, 3].map(v => { const n = S.stick[`${id}:${v}`] || 0; return h('button.slot' + (n ? '' : '.no') + (v === 3 && n ? '.holo' : ''), { type: 'button', html: n ? `${fimg(id, v)}${n > 1 ? `<u>×${n}</u>` : ''}` : `<small>${M.STICK[v]}</small>`, on: { click: () => n && big(id, v, n) } }); }))); box.append(row); }
}
function big(id, v, n) { audio.peel(); haptic('light'); let L; L = card([h('div.bigs' + (v === 3 ? '.holo' : ''), { html: fimg(id, v) }), h('h2', {}, `${FRIENDS[id].name} ${M.STICK[v]}`), h('p', {}, `${n}장 가지고 있어요`), h('div.btns', {}, btn('btn cream wide', '예쁘다', () => { audio.say('hehe'); L.close(); }))], { soft: true }); }
// ---------- 프로필: 다이어리에 끼워둔 문답지처럼 ----------
export function openProfile(id) {
  const F = FRIENDS[id], f = S.friends[id]; if (!f) return hint(id); const b = M.bond(id), poses = [0, 1, 2, 3].filter(v => S.stick[`${id}:${v}`]); let i = 0, L; const pic = h('button.pfpic', { type: 'button', html: fimg(id, poses[0] || 0), on: { click: () => { i = (i + 1) % poses.length; pic.innerHTML = fimg(id, poses[i] || 0); boing(pic); audio.squish(1.2); audio.say(['hi', 'hehe', 'malang'][i % 3]); haptic('light'); } } });
  const row = (k, v) => h('div', {}, h('dt', {}, k), h('dd', {}, v)), dd = diffDays(f.got, M.today()) + 1, here = () => S.room.here.includes(id), live = btn('btn cream sm grow', '', async () => { if (here()) { if (S.room.here.length < 2) { toast('한 명은 집에 있어야 해요', 'home'); return; } S.room.here = S.room.here.filter(x => x !== id); } else { if (S.room.here.length >= 6) { toast('집에는 여섯 명까지 놀 수 있어요', 'home'); return; } S.room.here.push(id); } save(); txt(); if (at() === 'home') syncPals(); }); const txt = () => { live.innerHTML = icon('home') + (here() ? '집에서 놀고 있어요' : '집으로 부르기'); }; txt(); const sk = SKILLS[F.skill];
  L = sheet(`${F.name}의 문답지`, h('div.pf', {}, h('div.pftop', {}, pic, h('div.grow', {}, h('div.hh', { html: [1, 2, 3, 4, 5].map(q => icon(q <= b.lv ? 'heart' : 'heartLine')).join('') }), h('b', {}, M.BOND[b.lv - 1]), h('div.bar', {}, h('i', { style: { width: Math.max(4, b.k * 100) + '%' } })), h('small', {}, b.lv >= 5 ? '세상에 하나뿐인 사이' : `다음까지 ${b.left}`))), h('p.pfi', {}, F.intro),
    h('dl', {}, row('정체', F.kind), row('하는 일', F.job), row('MBTI', F.mbti), row('좋아하는 것', F.like), row('생일', F.bday), row('만난 날', `${+f.got.slice(5, 7)}월 ${+f.got.slice(8)}일 · 함께 ${comma(dd)}일째`), row('퍼즐 스킬', h('span', { html: `<b>${sk.name}</b> ${sk.desc}` }))), h('div.row.gap', { style: { marginTop: '16px' } }, live, S.partner === id ? h('span.chip.mate', { html: icon('heart') + '내 짝꿍' }) : btn('btn sm grow', '짝꿍 하기', (e, x) => { S.partner = id; save(); audio.say('ok'); audio.win(); haptic('win'); x.replaceWith(h('span.chip.mate', { html: icon('heart') + '내 짝꿍' })); toast(`이제 ${josa(F.name, '이/가')} 퍼즐을 도와줘요`, 'heart'); }))));
}
