// 줄 세우기: 출석, 편지, 레벨업 같은 소식을 하나씩 차례로 보여준다
import { h, btn, card, toast, icon, topLayer, app } from './ui.js';
import { audio, haptic } from '../audio/audio.js';
import { S, save } from '../core/store.js';
import * as M from '../game/meta.js';
import { FRIENDS, ORDER } from '../data/friends.js';
import { moving } from './nav.js';
import { at } from './routes.js';
import { fimg, home, refresh } from './home.js';
import { josa, diffDays, sleep } from '../core/util.js';
const Q = []; let busy = false, quiet = 0;
export const later = (fn, wait = 0) => { Q.push({ fn, wait }); };
let held = false; export const hold = (v) => { held = v; quiet = 0; };   // 선물처럼 먼저 보여야 할 것이 있을 때
const calm = () => !held && (at() === 'home' || app.resting) && !topLayer() && !moving() && !document.hidden;
async function pump() { if (busy || !Q.length) return; if (!calm()) { quiet = 0; return; } quiet += 380; if (quiet < Q[0].wait) return; quiet = 0; busy = true; try { await Q.shift().fn(); } catch (e) { console.error(e); } busy = false; }
setInterval(pump, 380);
const load = async (m) => { const r = await m; while (!calm()) await sleep(300); return r; };   // 받아 오는 사이 다른 화면으로 갔다면 집에 돌아올 때까지 기다린다

M.onNews((n) => {
  if (n.t === 'mission' && n.q) { toast(`미션 완료! ${n.q.text}`, 'mission'); audio.star(3); }
  if (n.t === 'lv') later(() => levelUp(n.id, n.lv));
});
const UP = { 2: ['편지가 도착했어요', '편지함에서 읽어볼 수 있어요', 'mail'], 3: ['플로킹 옷이 열렸어요', '보송보송한 촉감으로 갈아입혀 보세요', 'hanger'], 4: ['속마음 편지가 왔어요', '이 정도면 비밀 아는 사이예요', 'mail'], 5: ['펄 옷과 반짝씰을 받았어요', '세상에 하나뿐인 사이가 됐어요', 'starI'] };
function levelUp(id, lv) { return new Promise(ok => { const n = FRIENDS[id].name, [t, s, ic] = UP[lv]; let L; audio.win(); haptic('win'); L = card([h('div', { html: fimg(id, lv === 5 ? 3 : 1, 'mid') }), h('div.hh.c', { html: [1, 2, 3, 4, 5].map(i => `<span class="${i === lv ? 'pophh' : ''}">${icon(i <= lv ? 'heart' : 'heartLine')}</span>`).join('') }), h('h2', {}, `${josa(n, '과/와')} 더 친해졌어요`), h('p', { html: `<b>${M.BOND[lv - 1]}</b>가 되었어요<br>${icon(ic)} ${t}<br><small>${s}</small>` }), h('div.btns', {}, btn('btn wide', '좋아!', () => L.close()))], { soft: true, onClose: () => ok() }); }); }

// 부수다 말고 닫힌 볼: 누가 나왔는지 꼭 알려준다
export function missed(o) {
  S.ball.open = null; save(); const F = FRIENDS[o.id]; if (!F || !S.friends[o.id]) return; later(() => new Promise(ok => { let L; audio.win(); haptic('win'); setTimeout(() => audio.say(o.n ? 'new' : 'hi'), 350);
    L = card([h('div', { html: fimg(o.id, 1, 'mid') }), h('h2', {}, `아까 그 볼은 ${F.name}!`), h('p', {}, o.n ? '문이 닫혀서 인사를 못 했대요. 먼저 집에 와서 기다리고 있었어요!' : '이미 아는 사이라 더 반가웠대요. 친밀도가 올랐어요.'), h('div.btns', {}, btn('btn wide', '반가워!', () => L.close()))], { soft: true, onClose: () => ok() }); }), 500);
}

// 하루의 시작
export function morning() {
  const last = S.seenDay || '', gap = last ? diffDays(last, M.today()) : 0; S.seenDay = M.today(); const H = home(); if (H) H.gap = gap; save();
  const a = M.attend(), sea = M.seasonal(), bd = ORDER.filter(id => S.friends[id] && M.isBirthday(id));
  if (H && sea.length) H.line = sea[0].d.hi; else if (H && bd.length) H.line = bd[0] === 'mochi' ? '오늘 내 생일이야! 케이크 먹자!' : `오늘 ${FRIENDS[bd[0]].name} 생일이래! 간식 주면 친밀도가 두 배야.`;
  if (a) later(() => new Promise(async ok => { const { openAttend } = await load(import('./panels.js')); audio.stamp(); openAttend({ ...a, done: ok }); setTimeout(() => { audio.candy(4); haptic('win'); if (a.used) toast(`못 온 날은 모찌 이불 ${a.used}장이 지켜줬어요`, 'sofa'); else if (a.broke) toast('괜찮아요. 다시 1일째부터! 별사탕 20개를 더 넣었어요', 'candy'); else if (a.gift === 'tix') toast('왁뿌볼 한 개를 받았어요!', 'ball'); else if (a.blanket) toast('5일 연속! 모찌 이불을 한 장 받았어요', 'sofa'); else toast(`별사탕 ${a.candy}개를 받았어요`, 'candy'); }, 900); }), 1500);
  M.missions(); const late = S.mission.late; if (late) { S.mission.late = 0; save(); later(() => { toast(`깜빡한 미션 별사탕 ${late}개, 챙겨뒀어요`, 'candy'); refresh(); return sleep(2000); }); }
  const an = M.anniv(); if (H && an) H.line = `오늘 ${josa(S.gift.f || '그 사람', '과/와')} 만난 지 ${an}이래! 축하해!`; for (const l of M.opensToday()) later(() => new Promise(async ok => { (await load(import('./letters.js'))).arrive(l, ok); }), 700);
  if (sea.length) later(() => { toast('편지함에 편지와 별사탕이 와 있어요', 'mail'); refresh(); return sleep(1600); });
  if (gap > 0 && S.runs > 2 && !S.seen.inst) later(async () => { const { installGuide, canInstall } = await load(import('./panels.js')); if (!canInstall()) return; S.seen.inst = 1; save(); await new Promise(ok => installGuide(ok)); }, 1600);
}
