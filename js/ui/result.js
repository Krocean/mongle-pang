// 한 판이 끝난 뒤: 숫자보다 먼저, 친구의 한마디
import { h, btn, rb, icon, card, toast, boing, count, speak, $, root, app, topLayer } from './ui.js';
import { audio, haptic } from '../audio/audio.js';
import { S, save } from '../core/store.js';
import { view } from '../gfx/view.js';
import { FRIENDS } from '../data/friends.js';
import { MATE } from '../data/text.js';
import { VOICE } from '../data/theme.js';
import { CHAPTERS, nextStage, goalText } from '../data/stages.js';
import { toBits, sweep, R, SHAPES } from '../game/logic.js';
import { KIND } from '../game/run.js';
import * as M from '../game/meta.js';
import { pick, comma, sleep, clamp, josa, dateLabel, addDays, esc } from '../core/util.js';
import { board, cv } from './mini.js';
import { fimg } from './home.js';
import { go, goHome } from './routes.js';
import { leavePlay, startPlay } from './play.js';
import { PROPS } from '../gfx/props.js';

const LINE = {
  daily: { 3: ['별 세 개! 오늘은 네가 주인공이야.', '오늘 치 귀여움, 만점!'], 2: ['오늘도 도장 쾅! 잘했어.', '별 두 개나! 간식 먹자.'], 1: ['오늘도 해냈다. 그게 제일 대단해.', '도장 쾅! 내일도 여기서 만나.'] },
  win: { 3: ['별 세 개!! 이건 액자감이야.', '완벽해… 나 박수 치다 손 늘어났어.'], 2: ['도착! 손끝이 야무지네.', '잘했어! 다음 데도 가보자.'], 1: ['도착했다! 돌아온 길도 예뻤어.', '왔다 왔다! 결국 왔어!'] },
  lose: ['아깝다! 진짜 조금 남았었는데.', '괜찮아. 길은 아까 봐뒀어.', '한 번만 더 해보자. 이번엔 돼.'],
};
export function showResult(p, won, answer) {
  const { run, mode } = p, out = M.finishRun(run, mode, won), F = p.f; app.resting = true; const e = h('div.result'), say = h('div.say.up.rsay'), st = p.stage, tag = (t, c = '') => h('div.rtag.mid' + c, {}, t);
  const stat = (ic, v, n) => h('div.rst', {}, h('i', { html: icon(ic) }), h('b', {}, v), h('small', {}, n)), cnt = h('b.rscore', {}, '0'), body = h('div.rpanel.on'); let main = [], foot = [];
  const again = (o) => { app.resting = false; go(mode === 'stage' ? 'stage' : mode, o); };
  // ----- 상 -----
  const cd = h('b', {}, '+0'), pay = h('div.rpay', {}, h('i', { html: icon('candy') }), cd, h('small', {}, out.parts.map(([w, n]) => `${w} ${n}`).join(' · '))), g = S.gauge / M.GAUGE, b = M.bond(S.partner);
  const meters = h('div.rmeters', {}, h('div', {}, h('i', { html: icon('gift') }), h('div.grow', {}, h('div.bar', {}, h('i', { style: { width: g * 100 + '%' } })), h('small', {}, `선물 상자까지 ${M.GAUGE - S.gauge}줄`))), h('div', {}, h('i', { html: icon('heart') }), h('div.grow', {}, h('div.bar', {}, h('i', { style: { width: b.k * 100 + '%' } })), h('small', {}, `${F.name}${josa(F.name, '과/와').slice(F.name.length)} +${out.xp}`))));
  const ans = answer && answer.plan && !won ? btn('rans', `${icon('shine')}이런 길이 있었어요`, () => replay(answer)) : null;
  if (mode === 'classic') {
    main = [tag(out.best ? '최고 기록!' : pick(['수고했어요', '좋은 판이었어요', '손맛 어땠어요?']), out.best ? '' : '.dup'), cnt, h('p.rsub', { html: `${icon('crown')}최고 ${comma(S.best)}` }), h('div.rstats', {}, stat('line', comma(run.lines), '지운 줄'), stat('combo', run.maxCombo, '최고 콤보'), stat('plus', run.pieces, '놓은 조각'))];
    foot = [M.canDraw() && S.runs > 1 ? h('div.row.gap', {}, btn('btn grow', '한 판 더', () => again({ fresh: 1 })), btn('btn butter grow', `${icon('ball')}왁뿌볼`, () => { app.resting = false; go('gacha'); })) : btn('btn lg wide', '한 판 더', () => again({ fresh: 1 })), h('div.row.gap', {}, btn('btn cream sm grow', icon('home') + '집으로', home), btn('btn cream sm grow', icon('share') + '자랑하기', () => brag(p, out)))];
  } else if (mode === 'daily') {
    const d = M.dailyOf(run.day) || { s: run.score, k: out.stars }, wk = Array.from({ length: 7 }, (_, i) => addDays(run.day, i - 6)); let vs = null;
    if (p.vs) { const df = run.score - p.vs.s, n = p.vs.n || '상대'; vs = h('div.rvs' + (df > 0 ? '.w' : ''), { html: df > 0 ? `${icon('crown')}<b>${esc(josa(n, '을/를'))} ${comma(df)}점 차로 이겼어요!</b>` : df === 0 ? `${icon('heart')}<b>${esc(josa(n, '과/와'))} 똑같은 점수예요. 천생연분?</b>` : `${icon('combo')}<b>${esc(n)}에게 ${comma(-df)}점 모자라요. 한 번 더?</b>` }); }
    main = [tag(won ? '오늘의 몽글 완료' : '오늘의 도장 쾅', won ? '' : '.dup'), h('div.rstars', { html: stars(out.stars) }), cnt, h('p.rsub', {}, out.first ? dateLabel(run.day) : out.improved ? `지난 기록 ${comma(out.prev)}점을 넘었어요!` : `오늘 최고는 ${comma(d.s)}점`), vs, h('div.rweek', {}, wk.map(k => { const r = M.dailyOf(k); return h('div' + (k === run.day ? '.now' : ''), {}, h('span', { html: r ? fimg(S.partner, r.k > 2 ? 3 : r.k > 1 ? 1 : 0) : '' }), h('small', {}, +k.slice(8))); }))];
    foot = [btn('btn lav lg wide', icon('share') + '도전장 보내기', () => challenge(run.day, Math.max(run.score, d.s))), h('div.row.gap', {}, btn('btn cream sm grow', icon('home') + '집으로', home), btn('btn cream sm grow', icon('retry') + '한 번 더', () => again('start')))];
  } else {
    const nx = nextStage(st.id), [a, b2] = st.par, gl = run.goals.map(q => h('span.goal' + (q.got >= q.n ? '.ok' : ''), { html: icon(q.t === 'fruit' ? st.fruit : q.t) + `<span>${q.got >= q.n ? icon('check') : `${comma(q.got)} / ${comma(q.n)}`}</span>` }));
    if (won) {
      main = [tag(`${st.label} 도착!`), h('div.rstars.big', { html: stars(out.stars) }), h('p.rsub', {}, `조각 ${run.pieces}개로 도착했어요` + (out.stars < 3 ? ` · 별 ${out.stars + 1}개는 ${out.stars === 2 ? a : b2}개까지` : '')), out.tix && h('div.rvs.w', { html: `${icon('ball')}<b>중간 지점 선물! 왁뿌볼 한 개</b>` })];
      const guide = S.guide === 1; foot = [guide ? btn('btn butter lg wide', `${icon('ball')}친구 깨우러 가기`, () => { S.guide = 2; save(); app.resting = false; go('gacha'); }) : out.chapter ? btn('btn lg wide', '이야기 마저 보기', () => chapterEnd(p, out.chapter)) : nx ? btn('btn mint lg wide', '다음 곳으로', () => { app.resting = false; nx.ch !== st.ch ? go('journey', nx.ch) : go('stage', nx.id); }) : btn('btn lg wide', '지도로', map), h('div.row.gap', {}, btn('btn cream sm grow', icon('map') + '지도', map), out.stars < 3 ? btn('btn cream sm grow', icon('retry') + '별 더 모으기', () => again(st.id)) : btn('btn cream sm grow', icon('home') + '집으로', home))];
    } else { main = [tag('거의 다 왔어요', '.dup'), h('p.rsub', { style: { marginTop: '10px' } }, st.label), h('div.rgoals', {}, gl), h('p.rtip', {}, '여행은 몇 번이든 다시 갈 수 있어요. 하트도, 기다림도 없어요.')]; foot = [btn('btn lg wide', icon('retry') + '다시 가보기', () => again(st.id)), h('div.row.gap', {}, btn('btn cream sm grow', icon('map') + '지도', map), btn('btn cream sm grow', icon('home') + '집으로', home))]; }
  }
  function home() { app.resting = false; goHome({ greet: false }); } function map() { app.resting = false; go('journey', st.ch); }
  if (mode === 'classic' && p.w.night !== undefined && ans) main.push(ans); body.append(...main.filter(Boolean), out.candy ? pay : '', meters, h('div.rfoot', {}, foot)); e.append(say, body); root().append(e); p.rel = e;
  // ----- 무대: 친구가 종이 위에 올라선다 -----
  const H = body.offsetHeight, top = view.H - H, room = top - view.safe.t - 20, bb = p.fig.mesh.geometry.boundingBox, FT = 25; let tall = clamp(room * .6, 84, view.H * .24); const side = room < FT + tall * bb.max.y + 72, cx = view.W / 2 - (side ? view.W * .2 : 0);
  if (side) { tall = clamp((room - 18) / bb.max.y * .92, 72, 150); const l = cx + tall * bb.max.x * .94 + 6; say.classList.remove('up'); say.classList.add('sd'); say.style.left = l + 'px'; say.style.maxWidth = view.W - l - 12 + 'px'; say.style.bottom = H + FT + tall * .4 + 'px'; }   // 낮은 화면: 머리 위에 자리가 없으면 말풍선은 옆으로
  else say.style.bottom = H + FT + tall * bb.max.y + 5 + 'px'; p.w.celebrate(true, top - FT, tall, cx); const leave = p.end; p.endResult = () => { e.classList.remove('in'); setTimeout(() => e.remove(), 200); };
  requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add('in')));
  const text = out.best ? pick(MATE.best) : mode === 'daily' ? pick(LINE.daily[out.stars]) : mode === 'stage' ? (won ? pick(LINE.win[out.stars]) : pick(LINE.lose)) : pick(MATE.over); setTimeout(() => { if (!e.isConnected) return; speak(say, M.fill(text), VOICE[F.id] || 1, 0); p.fig.express('happy', 'open', 1.6); p.fig.wave(); }, 420);
  if (mode !== 'stage') { cnt._n = 0; setTimeout(() => { count(cnt, run.score, 900); for (let i = 0; i < 9; i++) setTimeout(() => e.isConnected && audio.tick(), i * 95); }, 350); }
  const si = [...body.querySelectorAll('.rstars .ic')]; si.forEach((s, i) => setTimeout(() => { if (!e.isConnected) return; s.classList.add('in'); if (i < (out.stars || 0)) { audio.star(i + 1); haptic('mid'); p.w.spr.sparkle((i - 1) * 1.6, (p.w.by - top) / p.w.cell + .4, 8, 1.1, [1, .88, .45]); } }, 700 + i * 260));
  if (out.best || out.stars === 3) setTimeout(() => { if (!e.isConnected) return; audio.win(); haptic('win'); p.w.finale(); p.fig.spin(); p.fig.cheer(1.6); if (out.best) audio.say('best'); }, 1250); else if (won) audio.say('good'); setTimeout(() => { if (e.isConnected && out.candy) { cd._n = 0; countPlus(cd, out.candy); audio.candy(Math.min(6, 2 + out.candy / 12 | 0)); boing(pay, 'pin'); } }, 1100);
}
const countPlus = (el, to) => { const t0 = performance.now(), f = (t) => { const k = Math.min(1, (t - t0) / 700); el.textContent = '+' + Math.round(to * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
export const stars = (k) => [1, 2, 3].map(i => icon(i <= k ? 'star' : 'starOff')).join('');

// ---------- 이런 길이 있었어요 ----------
export function frames(ans) {   // 정답을 한 수씩: {cells, ghost}
  const cells = ans.board.map(c => c && { ...c }), out = [{ cells: cells.map(c => c && { ...c }), k: 0 }], tray = ans.tray.filter(Boolean).map(t => ({ ...t }));
  ans.plan.forEach((m, k) => { const s = SHAPES[m.s], i = tray.findIndex(t => t.s === m.s), t = tray.splice(i, 1)[0], put = s.cells.map(([a, b]) => (m.y + b) * 8 + m.x + a); put.forEach((at, q) => { cells[at] = { c: t.c, k: t.k[q] || 0 }; }); out.push({ cells: cells.map(c => c && { ...c }), put, k: k + 1 }); const [lo, hi] = toBits(cells); if (sweep(lo, hi)) { const rows = R.rows, cols = R.cols, gone = []; for (let q = 0; q < 64; q++) if (cells[q] && ((rows >> (q >> 3) & 1) || (cols >> (q & 7) & 1))) { if (cells[q].k === KIND.wax) cells[q].k = 0; else { cells[q] = null; } gone.push(q); } out.push({ cells: cells.map(c => c && { ...c }), gone, k: k + 1 }); } }); return out;
}
export function replay(ans) {
  const fr = frames(ans), W = 252, [c, g] = cv(W, W), cap = h('p', {}, '받았던 순간으로 돌아가 볼게요'); let i = 0, L; const draw = () => { const f = fr[i], o = {}; g.clearRect(0, 0, W, W); const { s, pad } = board(g, 0, 0, W, f.cells, o); if (f.put) { g.strokeStyle = '#FF6E95'; g.lineWidth = 3; for (const q of f.put) { g.beginPath(); g.roundRect ? g.roundRect(pad + (q & 7) * s + 2, pad + (q >> 3) * s + 2, s - 4, s - 4, s * .22) : g.rect(pad + (q & 7) * s + 2, pad + (q >> 3) * s + 2, s - 4, s - 4); g.stroke(); } } if (f.gone) { g.fillStyle = 'rgba(255,214,120,.65)'; for (const q of f.gone) { g.beginPath(); g.arc(pad + ((q & 7) + .5) * s, pad + ((q >> 3) + .5) * s, s * .34, 0, 7); g.fill(); } } cap.textContent = f.k ? `${f.k}번째 조각${f.gone ? ', 줄이 톡!' : ''}` : '받았던 순간'; if (f.gone) audio.pop(3, 8, f.k); else if (f.put) audio.land(4); };
  L = card([h('h2', {}, '이런 길이 있었어요'), h('div.rboard', {}, c), cap, h('div.btns', {}, btn('btn wide', '알겠어!', () => L.close()))], { soft: true, onClose: () => clearInterval(t) }); draw(); const t = setInterval(() => { i = (i + 1) % (fr.length + 1); if (i === fr.length) return; draw(); }, 1050);
}

// ---------- 동네의 마지막 이야기와 선물 ----------
async function chapterEnd(p, ch) {
  const c = CHAPTERS[ch - 1], { dialog } = await import('./dialog.js'); p.rel.classList.add('dimmed'); p.w.celebrate(false); p.w.placePartner && (p.w.show = { x: 0, y: -99, z: 2, s: .01 }); await dialog(c.end, { art: true }); const r = M.chapterReward(ch), F = FRIENDS[c.friend]; audio.secret(); audio.say(r.isNew ? 'new' : 'love'); haptic('win'); p.w.finale(); let L;
  L = card([h('div.chgift', { html: `${fimg(c.friend, 1)}<img class="fi" src="assets/img/p/${c.prize}.webp" alt="">` }), h('h2', {}, `${c.name} 여행 끝!`), h('p', { html: `<b>${F.name}</b>${r.isNew ? josa(F.name, '이/가').slice(F.name.length) + ' 새 식구가 됐어요' : josa(F.name, '과/와').slice(F.name.length) + ' 더 친해졌어요'}<br><b>${PROPS[c.prize].name}</b>${josa(PROPS[c.prize].name, '을/를').slice(PROPS[c.prize].name.length)} 선물 받았어요<br>${icon('ball')} 왁뿌볼 한 개도 챙겼어요` }), h('div.btns', {}, btn('btn wide', '집에 데려가기', () => { L.go = 1; L.close(); }), ch < 6 ? btn('btn cream wide', '다음 동네로', () => { L.go = 2; L.close(); }) : null)], { onClose: () => { app.resting = false; if (L.go === 2) go('journey', ch + 1); else { if (!S.room.here.includes(c.friend) && S.room.here.length < 6) S.room.here.push(c.friend); save(); goHome(); } } });
}

// ---------- 자랑 카드 / 도전장 ----------
async function brag(p, out) { const { scoreCard } = await import('./cards.js'); toast('카드를 만들고 있어요', 'camera'); const c = await scoreCard({ title: out.best ? '최고 기록!' : '몽글팡 한 판', score: p.run.score, id: S.partner, best: out.best, stats: [['지운 줄', comma(p.run.lines)], ['최고 콤보', p.run.maxCombo], ['놓은 조각', p.run.pieces]] }); const { shareImage } = await import('./share.js'); shareImage(c, 'mongle-score.png', `몽글팡 ${comma(p.run.score)}점!`); }
export async function challenge(day, score) { (await import('./daily.js')).sendVs(day, score); }
