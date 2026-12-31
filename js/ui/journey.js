// 여행: 여섯 동네의 지도. 친구를 만나러 구불구불 걸어간다.
import { h, btn, rb, icon, card, toast, boing, $, root, app } from './ui.js';
import { audio, haptic } from '../audio/audio.js';
import { S, save } from '../core/store.js';
import { view } from '../gfx/view.js';
import { CHAPTERS, STAGES, stageOf, goalText } from '../data/stages.js';
import { FRIENDS } from '../data/friends.js';
import { PROPS } from '../gfx/props.js';
import { JELLY_HEX } from '../gfx/jelly.js';
import * as M from '../game/meta.js';
import { clamp, rng, josa } from '../core/util.js';
import { board, cv } from './mini.js';
import { dialog } from './dialog.js';
import { fimg } from './home.js';
import { go, goHome } from './routes.js';
import { stars } from './result.js';
let J = null;
// 길 위의 자리들 (가로, 세로 0~1). 아래에서 위로 올라간다
const P = [[.2, .94], [.5, .88], [.8, .82], [.66, .7], [.34, .65], [.16, .53], [.42, .44], [.74, .39], [.8, .25], [.48, .17]];
export function showJourney(ch) {
  const late = CHAPTERS.find(c => M.endingLeft(c.id)); view.rest = true; J = { ch: clamp(ch || late?.id || M.current().ch, 1, 6) }; J.el = h('div.jr.on'); root().prepend(J.el); audio.bgm('home'); draw();
  let x0 = null; J.el.addEventListener('pointerdown', (e) => { x0 = e.clientX; }); J.el.addEventListener('pointerup', (e) => { if (x0 != null && Math.abs(e.clientX - x0) > 70) turn(e.clientX < x0 ? 1 : -1); x0 = null; }); hello(700);
}
export function leaveJourney() { if (!J) return; view.rest = false; J.el.remove(); J = null; }
const open = (ch) => ch === 1 || M.unlocked(`${ch}-1`);
async function story(c) { S.stage.story['o' + c.id] = 1; save(); await dialog(c.open, { art: true }); if (J) boing($('.jn.cur', J.el) || J.el, 'pin'); }
function turn(d) { const n = J.ch + d; if (n < 1 || n > 6) return; audio.paper(); haptic('light'); J.ch = n; draw(d); hello(600); }
// 동네에 들어서면: 지나쳐 버린 마지막 이야기가 먼저, 아니면 처음 온 날의 이야기
function hello(ms) { const n = J.ch, left = M.endingLeft(n); if (left || (open(n) && !S.stage.story['o' + n])) setTimeout(() => J && J.ch === n && (left ? ending(n) : story(CHAPTERS[n - 1])), ms); }
let telling = false;
export async function ending(ch, onGift) {
  if (telling || !M.endingLeft(ch)) return; telling = true; const c = CHAPTERS[ch - 1], F = FRIENDS[c.friend]; await dialog(c.end, { art: true }); telling = false; const r = M.chapterReward(ch); audio.secret(); audio.say(r.isNew ? 'new' : 'love'); haptic('win'); onGift?.(); let L;
  L = card([h('div.chgift', { html: `${fimg(c.friend, 1)}<img class="fi" src="assets/img/p/${c.prize}.webp" alt="">` }), h('h2', {}, `${c.name} 여행 끝!`), h('p', { html: `<b>${F.name}</b>${r.isNew ? josa(F.name, '이/가').slice(F.name.length) + ' 새 식구가 됐어요' : josa(F.name, '과/와').slice(F.name.length) + ' 더 친해졌어요'}<br><b>${PROPS[c.prize].name}</b>${josa(PROPS[c.prize].name, '을/를').slice(PROPS[c.prize].name.length)} 선물 받았어요<br>${icon('ball')} 왁뿌볼 한 개도 챙겼어요` }), h('div.btns', {}, btn('btn wide', '집에 데려가기', () => { L.go = 1; L.close(); }), ch < 6 ? btn('btn cream wide', '다음 동네로', () => { L.go = 2; L.close(); }) : null)], { onClose: () => { app.resting = false; if (L.go === 2) go('journey', ch + 1); else { if (!S.room.here.includes(c.friend) && S.room.here.length < 6) S.room.here.push(c.friend); save(); goHome(); } } });
}

// 동네 풍경: 언덕 세 겹과 그 동네의 물건들
const DECO = {
  1: (x, y, s, r) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-9 0C-16 8-6 22 0 24 6 22 16 8 9 0 4-4-4-4-9 0Z" fill="#FF6E8E"/><path d="M-9-1C-5-7 5-7 9-1 4 3-4 3-9-1Z" fill="#5FC08A"/><g fill="#FFE3A0"><circle cx="-5" cy="7" r="1.200"/><circle cx="4" cy="6" r="1.200"/><circle cx="0" cy="12" r="1.200"/><circle cx="-4" cy="15" r="1.100"/><circle cx="5" cy="14" r="1.100"/></g></g>`,
  2: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0-10C11-10 15 2 12 9L0 14-12 9C-15 2-11-10 0-10Z" fill="#FFC4B4"/><path d="M0-9V12M-6-7-4 11M6-7 4 11" stroke="#F09C8C" stroke-width="1.600" stroke-linecap="round" fill="none"/></g>`,
  3: (x, y, s, r) => r < .5 ? `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-3" y="6" width="6" height="14" rx="3" fill="#B98A62"/><circle cy="-4" r="15" fill="#7CCB9B"/><circle cx="-9" cy="4" r="9" fill="#8ED6AA"/><circle cx="9" cy="4" r="9" fill="#6EC08E"/></g>` : `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 14C-14 8-12-10 8-14 14 4 8 12 0 14Z" fill="#9ADBA9"/><path d="M-2 12C0 2 4-6 7-12" stroke="#fff9" stroke-width="1.600" fill="none"/></g>`,
  4: (x, y, s, r) => `<g transform="translate(${x} ${y}) scale(${s}) rotate(${r * 60})"><path d="M0-13C2-4 4-2 13 0 4 2 2 4 0 13-2 4-4 2-13 0-4-2-2-4 0-13Z" fill="${r < .5 ? '#FFE08A' : '#FFC9E0'}"/></g>`,
  5: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-14 0C-8-10 6-10 12-1L19-7C21-8 22-6 21-4L19 0 21 5C22 7 20 8 19 7L12 2C6 10-8 10-14 0Z" fill="#EFAA58"/><circle cx="-8" cy="-2" r="1.600" fill="#5A3A2C"/><path d="M-1-5C2-2 2 2-1 5M5-4C7-1 7 1 5 4" stroke="#C67C33" stroke-width="1.700" fill="none" stroke-linecap="round"/></g>`,
  6: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-14 10C-24 10-22-4-12-4-10-15 7-16 10-5 21-6 22 10 12 10Z" fill="#fff" opacity=".92"/></g>`,
};
const HILL = { 1: ['#CDEBB5', '#B5DF9E', '#9BD08B'], 2: ['#FFE9BE', '#FFDFA3', '#9ED9F5'], 3: ['#C3E8CC', '#A4DAB4', '#86C99C'], 4: ['#7D70BE', '#6A5DAE', '#574B9A'], 5: ['#FFD9BC', '#F6C09D', '#E8A987'], 6: ['#E3E8FF', '#D3DBFF', '#C0CCFA'] };
function scene(c, W, H, pad = 0) {
  const r = rng(c.id * 77), H3 = HILL[c.id], a0 = -Math.ceil(pad / W * 4 + .1) * W / 4, hill = (y, amp, col, k) => { let d = `M${a0 - W / 4} ${y}`; for (let x = a0; x <= W + pad + W / 4; x += W / 4) d += ` S${x - W / 8} ${y + Math.sin(x * .02 + k) * amp - amp * .6} ${x} ${y + Math.sin(x * .013 + k * 2) * amp}`; return `<path d="${d} V${H + 200} H${a0 - W / 4}Z" fill="${col}"/>`; };
  const pts = P.map(([x, y]) => [x * W, y * H]); let d = `M${-20 - pad} ${H * .985} Q${pts[0][0] * .4 - pad * .3} ${H * .99} ${pts[0].join(' ')}`; for (let i = 0; i < pts.length - 1; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], q = pts[i + 1], e = pts[Math.min(pts.length - 1, i + 2)]; d += ` C${b[0] + (q[0] - a[0]) / 5.5} ${b[1] + (q[1] - a[1]) / 5.5} ${q[0] - (e[0] - b[0]) / 5.5} ${q[1] - (e[1] - b[1]) / 5.5} ${q.join(' ')}`; }
  let deco = ''; const wide = 1 + pad * 2 / W; for (let i = 0; i < 40 * wide && deco.length < 9000 * wide; i++) { const x = r() * (W + pad * 2) - pad, y = H * (.1 + r() * .88), near = Math.min(...pts.map(p => Math.hypot((p[0] - x), (p[1] - y) * 1.1))); if (near < 58) continue; deco += DECO[c.id](x, y, .55 + r() * .75, r()); }
  return `<svg class="jbg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${hill(H * .2, 22, H3[0], 1)}${hill(H * .48, 26, H3[1], 2.4)}${hill(H * .76, 22, H3[2], 4)}<g opacity=".9">${deco}</g><path d="${d}" stroke="#fff" stroke-width="25" fill="none" stroke-linecap="round" opacity=".88"/><path d="${d}" stroke="${c.hue}" stroke-width="3.500" fill="none" stroke-linecap="round" stroke-dasharray="1 13" opacity=".6"/></svg>`;
}
function draw(dir = 0) {
  const c = CHAPTERS[J.ch - 1], ok = open(J.ch), list = STAGES.filter(s => s.ch === J.ch), cur = M.current(), F = FRIENDS[c.friend], dark = c.theme.dark, e = J.el; e.innerHTML = ''; e.style.background = `linear-gradient(${c.theme.sky.join(',')})`; e.classList.toggle('dark', !!dark);
  const top = view.safe.t + (view.H < 700 ? 108 : 128), bot = view.safe.b + 90, W = Math.min(view.W, 520), H = view.H - top - bot, map = h('div.jmap' + (dir ? (dir > 0 ? '.fr' : '.fl') : ''), { style: { top: top + 'px', height: H + 'px', width: W + 'px' } }); map.innerHTML = scene(c, W, H, (view.W - W) / 2);
  list.forEach((s, i) => { const un = ok && M.unlocked(s.id), k = M.starsOf(s.id), now = un && !k && s.id === cur.id, [x, y] = P[i]; const b = h('button.jn' + (k ? '.done' : now ? '.cur' : '.lock') + (i === 9 ? '.last' : i === 4 ? '.mid' : ''), { type: 'button', style: { left: x * W + 'px', top: y * H + 'px', '--c': c.hue, '--s': c.soft }, html: `<b>${un ? s.no : icon('lock')}</b>` + (k ? `<span class="jst">${stars(k)}</span>` : '') + (i === 4 && !k ? `<span class="jg">${icon('gift')}</span>` : '') + (now ? `<span class="jme">${fimg(S.partner, 1)}</span>` : ''), on: { click: () => { audio.unlock(); if (!un) { audio.nope(); boing(b); toast(ok ? '앞 정거장부터 차근차근!' : `${CHAPTERS[J.ch - 2].name}을 먼저 다녀와요`, 'lock'); return; } audio.tap(); haptic('light'); boing(b); setTimeout(() => stage(s.id), 120); } } }); b.setAttribute('aria-label', `${s.label}${k ? `, 별 ${k}개` : ''}`); map.append(b); });
  const left = M.endingLeft(J.ch), done = M.chapterDone(J.ch) && !left, met = M.owned(c.friend), pal = h('button.jpal' + (view.H - view.safe.t - view.safe.b < 830 ? '.side' : ''), { type: 'button', style: { left: P[9][0] * W + 'px', top: P[9][1] * H + 'px' }, html: ok || met ? fimg(c.friend, done ? 1 : 0) : `<span class="sil">${fimg(c.friend)}</span>`, on: { click: () => { audio.squish(1); boing(pal); if (left) ending(J.ch); else if (done) dialog([...c.open, ...c.end], { art: true }); else if (ok) story(c); } } }); map.append(pal);
  e.append(map, h('div.htop', {}, rb('back', () => goHome({ greet: false }), '집으로'), h('div.grow'), h('span.pill', { html: `${icon('star')}<b>${M.totalStars(J.ch)}<small>/30</small></b>` })),
    h('div.jhead', {}, btn('jmv', icon('back'), () => turn(-1), '앞 동네'), h('div', {}, h('small', {}, `${J.ch}번째 동네`), h('h1', {}, c.name), h('p', {}, ok ? `${F.name} · ${c.line}` : '아직 안개에 싸여 있어요')), btn('jmv', icon('next'), () => turn(1), '다음 동네')),
    h('div.jfoot', {}, h('div.jprize', { html: `<img src="assets/img/p/${c.prize}.webp" alt=""><div><small>${done ? '받은 선물' : '여행이 끝나면'}</small><b>${PROPS[c.prize].name}</b></div>` }), left ? btn('btn', '이야기 마저 보기', () => ending(J.ch)) : ok && !done ? btn('btn mint', '출발!', () => stage((list.find(s => !M.starsOf(s.id)) || list[0]).id)) : done ? h('span.chip', { html: icon('check') + '여행 완료' }) : h('span.chip', { html: icon('lock') + '준비 중' })));
  e.querySelector('.jhead').firstChild.style.visibility = J.ch > 1 ? '' : 'hidden'; e.querySelector('.jhead').lastChild.style.visibility = J.ch < 6 ? '' : 'hidden'; if (!ok) map.classList.add('fog'); [...map.querySelectorAll('.jst .ic')].forEach(i => i.classList.add('in'));
}
// 출발 카드: 지도 그림, 목표, 별 기준
export function stage(id) {
  const s = stageOf(id), k = M.starsOf(id), W = 178, [c, g] = cv(W, W), pal = s.colors, cells = [...s.map.join('')].map((ch, i) => ch === '.' ? null : { c: JELLY_HEX[pal[(+ch >= 1 && +ch <= 6 ? +ch - 1 : (i * 7 + (i >> 3) * 3) % pal.length) % pal.length]], k: ch === 'W' ? 1 : ch === 'F' ? 2 : 0 }), hue = CHAPTERS[s.ch - 1].hue; board(g, 0, 0, W, cells.map(c => c), { fruit: hue, r: .06 }); let L;
  L = card([h('h2', {}, s.label), h('div.rstars', { html: stars(k), style: { marginTop: '-4px' } }), h('div.rboard', {}, c), h('div.rgoals', { style: { margin: '4px 0 2px' } }, s.goals.map(([t, n]) => h('span.goal', { html: icon(t === 'fruit' ? s.fruit : t) + `<span>${goalText(t, n, s)}</span>` }))), h('p.jpar', { html: `${stars(3)}<span>조각 ${s.par[0]}개 안에</span>` }), h('div.btns', {}, btn('btn lg wide mint', k ? '다시 가기' : '출발!', () => go('stage', id)))], { soft: true }); [...L.el.querySelectorAll('.rstars .ic')].forEach((x, i) => setTimeout(() => x.classList.add('in'), 160 + i * 90));
}
