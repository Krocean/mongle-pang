// 오늘의 몽글: 온 세상이 같은 서른 조각. 둘이서 겨루는 도전장도 보낼 수 있다.
import { h, btn, icon, sheet, card, toast, $ } from './ui.js';
import { audio, haptic } from '../audio/audio.js';
import { S, pack } from '../core/store.js';
import { FRIENDS } from '../data/friends.js';
import * as M from '../game/meta.js';
import { comma, dateLabel, pad2, WEEK, sleep, josa } from '../core/util.js';
import { fimg } from './home.js';
import { go } from './routes.js';
import { stars } from './result.js';
let VS = null; export const vs = () => VS;
const star3 = (k) => h('span.st3', { html: stars(k) });
export function openDaily(month) {
  const t = M.today(), d = M.dailyOf(t), run = S.run.daily && S.run.daily.day === t, body = h('div'), L = sheet('오늘의 몽글', body); let [y, m] = (month || t).split('-').map(Number);
  const cal = h('div.dcal'), draw = () => { cal.innerHTML = ''; const first = new Date(y, m - 1, 1).getDay(), n = new Date(y, m, 0).getDate(); let got = 0; const g = h('div.dgrid', {}, WEEK.map(w => h('em', {}, w)), Array.from({ length: first }, () => h('span'))); for (let i = 1; i <= n; i++) { const k = `${y}-${pad2(m)}-${pad2(i)}`, r = M.dailyOf(k); if (r) got++; g.append(h('span' + (k === t ? '.now' : '') + (r ? '.got' : ''), { html: r ? fimg(S.partner, r.k > 2 ? 3 : r.k > 1 ? 1 : 0) : `<small>${i}</small>` })); } const mv = (o) => { m += o; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } audio.tick(); draw(); }; cal.append(h('div.dmon', {}, btn('mv', icon('back'), () => mv(-1), '지난달'), h('b', {}, `${y}년 ${m}월`), h('small', {}, `도장 ${got}개`), btn('mv', icon('next'), () => mv(1), '다음 달')), g); };
  body.append(...[h('div.dtop', {}, h('div.dpic', { html: fimg(S.partner, d ? (d.k > 2 ? 3 : 1) : 0) }), h('div.grow', {}, h('small', {}, dateLabel(t)), h('b', {}, d ? `${comma(d.s)}점` : '서른 조각의 하루'), d ? star3(d.k) : h('p', {}, '오늘은 모두가 똑같은 조각을 받아요. 광고 없이, 하루 종일 열려 있어요.'))), VS && VS.d === t ? h('div.rvs', { html: `${icon('crown')}<b>${VS.n || '누군가'}의 도전장 · ${comma(VS.s)}점</b>` }) : null,
    h('div.dgoal', {}, [[1, '끝까지'], [2, comma(M.DAILY[0]) + '점'], [3, comma(M.DAILY[1]) + '점']].map(([k, w]) => h('div' + (d && d.k >= k ? '.on2' : ''), {}, star3(k), h('small', {}, w)))), h('div.rfoot', {}, btn('btn lg wide butter', run ? '이어하기' : d ? '한 번 더 도전' : '시작하기', () => go('daily', 'start')), d ? btn('btn lav wide', icon('share') + '도전장 보내기', () => sendVs(t, d.s)) : null), cal].filter(Boolean)); draw();
}
const url = (day, s) => { const b = location.href.split('#')[0]; return `${b}#vs=${pack({ d: day, s, n: M.you() })}`; };
export function sendVs(day, score) {
  let L; const link = url(day, score), who = M.you(), txt = `${who ? who + '의 ' : ''}몽글팡 도전장! 오늘의 몽글 ${comma(score)}점. 똑같은 서른 조각으로 넘어볼래?`; L = card([h('div', { html: fimg(S.partner, 1, 'mid') }), h('h2', {}, '도전장 보내기'), h('p', {}, '링크를 받은 사람은 똑같은 조각 서른 개로 겨뤄요. 진 사람이 붕어빵 사기, 어때요?'), h('div.btns', {}, btn('btn lav wide', icon('share') + '링크 보내기', async () => { const { shareText } = await import('./share.js'); if (await shareText(txt, link)) L.close(); }), btn('btn cream wide', icon('camera') + '점수 카드 만들기', async () => { L.close(); toast('카드를 만들고 있어요', 'camera'); const d = M.dailyOf(day), { scoreCard } = await import('./cards.js'), { shareImage } = await import('./share.js'); shareImage(await scoreCard({ title: '오늘의 몽글', score, id: S.partner, stars: d ? d.k : 1, note: '똑같은 서른 조각, 넘어볼래?', sky: ['#D9CCFF', '#FFDDE8', '#FFF1D6'] }), 'mongle-daily.png', txt + '\n' + link); }))], { soft: true });
}
export function receiveVs(v) {
  if (!v || typeof v.s !== 'number' || !/^\d{4}-\d\d-\d\d$/.test(v.d || '')) return; VS = { d: v.d, s: Math.max(0, Math.min(99999, v.s | 0)), n: String(v.n || '').slice(0, 12) }; const n = VS.n || '누군가', t = M.today(), mine = M.dailyOf(v.d), same = v.d === t; let L; audio.open();
  L = card([h('div', { html: fimg('bungeo', 1, 'mid') }), h('h2', {}, `${n}의 도전장!`), h('p', { html: `${same ? '오늘' : dateLabel(v.d)}의 몽글 <b>${comma(VS.s)}점</b><br>똑같은 서른 조각으로 넘어볼까요?${mine && mine.s ? `<br><small>내 기록 ${comma(mine.s)}점</small>` : ''}` }), h('div.btns', {}, btn('btn wide', '도전!', () => { L.close(); go('daily', { vs: VS }); }), btn('btn cream wide', '나중에', () => L.close()))], {});
}
