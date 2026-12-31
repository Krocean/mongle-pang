// 미션, 출석, 운세, 설정
import { h, btn, icon, sheet, card, toast, boing, ask } from './ui.js';
import { audio, haptic } from '../audio/audio.js';
import { S, save, backup, restore, reset, pack, unpack } from '../core/store.js';
import { FRIENDS } from '../data/friends.js';
import { PROMISE } from '../data/text.js';
import * as M from '../game/meta.js';
import { fimg, refresh, room } from './home.js';
import { copy, BASE } from './share.js';
import { comma, esc } from '../core/util.js';
import { goHome } from './routes.js';

// ---------- 미션 ----------
export function openMissions() {
  const body = h('div'), L = sheet('오늘의 미션', body, { onClose: () => refresh() });
  const draw = () => {
    body.innerHTML = ''; const list = M.missions(), all = list.every(q => q.got), got = S.mission.got.includes('all');
    list.forEach((q, i) => { const e = h('div.ms' + (q.got ? '.done' : ''), {}, h('i.mi', { html: icon(q.icon) }), h('div.grow', {}, h('b', {}, q.text), h('div.bar', {}, h('i', { style: { width: Math.max(3, q.at / q.n * 100) + '%' } })), h('small', {}, q.got ? '완료!' : `${comma(q.at)} / ${comma(q.n)}`)), q.got ? h('span.stampd', { html: fimg('mochi', 1) }) : q.done ? btn('btn sm butter', `받기 ${icon('candy')}${M.MISSION}`, () => { M.claim(i); audio.candy(4); audio.say('good'); haptic('win'); draw(); }) : h('span.pay', { html: icon('candy') + M.MISSION })); body.append(e); });
    body.append(h('div.ms.all' + (got ? '.done' : ''), {}, h('i.mi', { html: icon('gift') }), h('div.grow', {}, h('b', {}, '미션 모두 완료 선물'), h('small', {}, got ? '오늘은 다 했어요. 내일 아침에 새로 와요' : `${list.filter(q => q.got).length} / 3`)), got ? h('span.stampd', { html: fimg('mochi', 3) }) : all ? btn('btn sm', `받기 ${icon('candy')}${M.ALLCLEAR}`, () => { M.claim('all'); audio.win(); audio.say('best'); haptic('win'); draw(); }) : h('span.pay', { html: icon('candy') + M.ALLCLEAR })), h('p.note', {}, '미션을 못 해도 괜찮아요. 사라지는 건 없어요.'));
  }; draw();
}

// ---------- 출석 ----------
export function openAttend(res) {
  const n = S.streak.n, k = (n - 1) % 7, body = h('div', {}, h('div.streak', {}, h('b', {}, String(n)), h('span', {}, '일째 함께')), h('div.week', {}, M.WEEKGIFT.map((g, i) => h('div.wd' + (i <= k ? '.on2' : '') + (i === k && res ? '.now' : '') + (i === 6 ? '.wide' : ''), {}, h('small', {}, `${i + 1}일`), i <= k ? h('span', { html: fimg('mochi', i % 3 === 0 ? 1 : 0) }) : h('span', { html: icon(g === 'tix' ? 'ball' : 'candy') }), h('em', {}, g === 'tix' ? '왁뿌볼' : `+${g}`)))),
    h('p.note', { html: `${icon('sofa')} 모찌 이불 <b>${S.streak.blanket}장</b> · 하루 못 와도 이불이 출석을 지켜줘요` })); return sheet(res ? '오늘도 왔네요!' : '출석', body, res ? { onClose: res.done } : {});
}

// ---------- 운세 쿠키 ----------
export function openFortune() {
  const f = M.fortune(), done = f.opened; let hits = 0, L; const ck = h('button.cookie', { type: 'button', html: '<i class="a"></i><i class="b"></i>' }), slip = h('div.slip'), tip = h('p.ctip', {}, done ? '' : '톡톡, 세 번 두드려 보세요');
  const reveal = (quick) => { ck.classList.add('open'); ck.parentElement?.classList.add('op'); requestAnimationFrame(() => ck.parentElement?.classList.add('op')); slip.innerHTML = `<small>오늘의 말랑 운세</small><b>${f.text}</b><p>${f.tip}</p><div class="lk3"><span><i style="background:${f.hex}"></i>${f.color}</span><span>${icon('cookie')}${f.dessert}</span><span>${fimg(f.friend)}${FRIENDS[f.friend].name}</span></div>`; slip.classList.add('in'); tip.textContent = done ? '오늘 운세는 벌써 봤어요. 내일 새로 구워둘게요' : ''; if (!quick) setTimeout(() => tip.append(h('span', { html: `${icon('candy')} 별사탕 15개를 같이 받았어요` })), 900); };
  ck.addEventListener('click', () => { if (ck.classList.contains('open')) return; audio.unlock(); hits++; boing(ck); audio.crack(hits > 2); haptic(hits > 2 ? 'pop' : 'mid'); ck.style.setProperty('--gap', hits * 2 + 'px'); if (hits >= 3) { M.openFortune(); audio.paper(); audio.candy(4); reveal(); const w = room(); if (w.cookie) w.cookie.visible = false; refresh(); } });
  L = card([h('h2', {}, '운세 쿠키'), h('div.cwrap', {}, ck, slip), tip, h('div.btns', {}, btn('btn cream wide', '닫기', () => L.close()))], { soft: true }); L.el.classList.add('fcard'); if (done) reveal(true);
}

// ---------- 설정 ----------
export function openSettings() {
  const o = S.opt, tg = (k, ic, name, sub) => { const b = h('button.tgl' + (o[k] ? '.on2' : ''), { type: 'button', on: { click: () => { o[k] = o[k] ? 0 : 1; b.classList.toggle('on2', !!o[k]); audio.unlock(); audio.apply(); audio.tap(); haptic('mid'); save(); if (k === 'voice' && o[k]) audio.say('hi'); } } }, h('i', { html: icon(ic) }), h('div.grow', {}, h('b', {}, name), sub && h('small', {}, sub)), h('span.sw2')); return b; };
  const row = (ic, name, fn, sub) => btn('srow', `${icon(ic)}<span class="grow"><b>${name}</b>${sub ? `<small>${sub}</small>` : ''}</span>${icon('next')}`, fn, name);
  const body = h('div.set', {}, h('h3', {}, '소리와 손맛'), tg('bgm', 'moon', '배경음악'), tg('sfx', 'sound', '효과음'), tg('voice', 'heart', '친구 목소리'), tg('haptic', 'vib', '진동', '아이폰은 iOS 버전에 따라 안 될 수 있어요'), tg('calm', 'leaf', '잔잔 모드', '화면 흔들림과 반짝임을 줄여요'),
    h('h3', {}, '나'), row('heart', '부르는 이름', rename, esc(M.you()) || '아직 안 정했어요'), row('mail', '편지 선물 만들기', async () => { (await import('./make.js')).openMaker({ back: () => {} }); }, '친구에게 편지를 담아 보내요'), row('gift', '받은 편지 넣기', () => giftCode(), '카톡으로 받은 링크를 붙여넣어요'), row('home', '홈 화면에 추가하기', installGuide, '앱처럼 열리고, 기록도 더 안전해요'),
    h('h3', {}, '기록'), row('save', '기록 옮기기', moveData, '새 폰으로 이사 갈 때'), row('shine', '모찌의 약속', () => { card([h('div', { html: fimg('mochi', 0, 'mid') }), h('h2', {}, '모찌의 약속'), h('p', {}, PROMISE)], { soft: true }); }), row('retry', '처음부터 시작하기', wipeAll),
    h('p.note', {}, '기록은 전부 이 기기에만 저장돼요. 광고도, 결제도 없어요.'), h('p.note.cr', {}, '글꼴 Bagel Fat One · 나눔스퀘어라운드 · Gaegu'));
  sheet('설정', body, { onClose: () => refresh() });
}
export function askName(first) { return new Promise(ok => { const i = h('input.txt', { maxLength: 10, placeholder: '이름이나 별명', value: M.you(), enterKeyHint: 'done' }); let L; const done = () => { S.name = i.value.trim().slice(0, 10); save(true); L.close(); }; i.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { i.blur(); done(); } }); L = card([h('div', { html: fimg('mochi', 1, 'mid') }), h('h2', {}, first ? '뭐라고 부르면 돼?' : '부르는 이름'), h('p', {}, '친구들이 이렇게 불러줄게요'), i, h('div.btns', {}, btn('btn wide', '이렇게 불러줘', done), first ? btn('btn cream wide', '나중에 알려줄게', () => L.close()) : null)], { onClose: () => ok(S.name || ''), soft: !first }); }); }
const rename = async () => { await askName(); toast(M.you() ? `앞으로 ${M.you()}(이)라고 부를게요` : '이름을 비웠어요', 'heart'); };
// ---------- 붙여넣기: 편지든 기록이든 알아서 알아본다 ----------
const strip = (t) => t.trim().replace(/^[\s\S]*#(gift|save)=/, '').split(/[\s&]/)[0];
async function take(text, { fresh, gift, close, done }) {
  const code = strip(text); let o; try { o = unpack(code); if (!(o.v === 3 && o.friends) && !Array.isArray(o.l)) throw 0; } catch (e) { audio.nope(); toast('코드가 끝까지 다 들어왔는지 봐주세요', 'save'); return; }
  const again = (g) => { if (g) history.replaceState(null, '', location.pathname + location.search + '#gift=' + pack(g)); location.reload(); };   // 첫 화면에서는 새로 열어서 받는다
  if (o.v !== 3) { if (fresh) return again(o); if (M.giftKnown(o)) { toast('이미 받은 편지예요. 편지함에 잘 있어요', 'mail'); return; } close(); (await import('./letters.js')).receiveGift(o, done); done && done(); return; }
  const has = `친구 ${Object.keys(o.friends).length}명, 별사탕 ${comma(o.candy || 0)}개가 들어 있어요.`; if (!await ask(fresh ? '이 기록으로 이어서 할까요?' : '이 기록으로 바꿀까요?', fresh ? has : `${has} 지금 기기의 기록은 사라져요.`, fresh ? '이어서 하기' : '바꾸기', '취소')) return;
  restore(code); if (fresh) return again(gift); close(); toast('이사 완료!', 'home'); goHome();
}
function pasteBox(label, o) {   // 버튼 한 번이면 끝. 안 되는 브라우저에서는 칸에 직접
  const i = h('textarea.txt', { rows: 3, placeholder: '여기에 붙여넣기', 'aria-label': '붙여넣는 칸' }), use = () => { if (i.value.trim()) return take(i.value, o); audio.nope(); toast('붙여넣은 내용이 없어요', 'save'); }, can = !!(navigator.clipboard && navigator.clipboard.readText);
  return [can && btn('btn mint wide', icon('save') + '복사한 것 붙여넣기', async () => { let t = ''; try { t = await navigator.clipboard.readText(); } catch (e) { i.focus(); toast('칸을 길게 눌러서 붙여넣어 주세요', 'save'); return; } i.value = t.trim(); use(); }), i, btn(`btn ${can ? 'cream' : 'mint'} wide`, label, use)];
}
export function giftCode(done) { let L; L = card([h('div', { html: fimg('mochi', 1, 'mid') }), h('h2', {}, '받은 편지 넣기'), h('p', {}, '카톡으로 받은 링크나 코드를 복사해 오면 편지함으로 배달해 드려요.'), h('div.btns', {}, pasteBox('편지 받기', { close: () => L.close(), done }))], { soft: true }); }
// 아이폰 홈 화면 앱은 편지함도 기록도 따로다. 사파리로 온 편지를 앱에 건네주는 방법
export const iosWeb = () => IOS && !standalone();
export function toApp(g, after) {
  let L; L = card([h('div', { html: fimg('mochi', 1, 'mid') }), h('h2', {}, '홈 화면 앱에서 받기'), h('p', {}, '홈 화면 앱은 편지함이 따로 있어요. 편지를 복사해서 가져가면 돼요.'), h('ol.steps', {}, ['아래 버튼으로 편지를 복사해요', '홈 화면에서 몽글팡을 열어요', '편지함 맨 아래 "받은 편지 넣기"를 눌러요'].map(t => h('li', {}, t))), h('div.btns', {}, btn('btn wide', icon('mail') + '편지 복사하기', async () => { const ok = await copy(`${BASE()}#gift=${pack(g)}`); toast(ok ? '복사했어요. 이제 홈 화면에서 몽글팡을 열어주세요' : '복사가 안 돼요. 카톡에서 링크를 길게 눌러 복사해 주세요', 'mail'); }), btn('btn cream wide', '닫기', () => L.close()))], { soft: true, onClose: () => after && after() });
}
// 첫 화면이 나왔는데 하던 기록이 있는 사람
export function had(gift) {
  if (!iosWeb()) return bring(gift); let L; const to = (fn) => () => { L.close(); fn(gift); };
  L = card([h('div', { html: fimg('mochi', 1, 'mid') }), h('h2', {}, '홈 화면에 몽글팡이 있나요?'), h('p', {}, '아이폰은 홈 화면 앱의 기록을 따로 간직해요. 홈 화면에서 열면 하던 그대로예요.'), h('div.btns', {}, gift && btn('btn wide', icon('mail') + '이 편지를 앱으로 가져가기', to(toApp)), btn('btn cream wide', '기록 코드로 이어서 하기', to(bring)), btn('btn cream wide', '닫기', () => L.close()))], { soft: true });
}
function bring(gift) { let L; L = card([h('h2', {}, '하던 기록 불러오기'), h('p', {}, '하던 몽글팡의 설정에서 "기록 옮기기"를 눌러 코드를 복사한 다음, 여기에 붙여넣어 주세요.'), h('div.btns', {}, pasteBox('이어서 하기', { fresh: true, gift, close: () => L.close() }), btn('btn cream wide', '닫기', () => L.close()))], { soft: true }); }
const UA = navigator.userAgent, IOS = /iphone|ipad|ipod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1), KAKAO = /kakaotalk/i.test(UA);
export const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
export const canInstall = () => !standalone() && !KAKAO && (IOS || !!window.__inst);
export function installGuide(after) {
  const fin = typeof after === 'function' ? after : null; if (standalone()) { toast('이미 홈 화면에서 열었어요', 'home'); fin?.(); return; } const inst = window.__inst, st = KAKAO ? ['오른쪽 아래(또는 위) 메뉴에서 "다른 브라우저로 열기"를 눌러요', IOS ? '사파리에서 공유 버튼을 눌러요' : '크롬 메뉴(점 세 개)를 눌러요', '"홈 화면에 추가"를 골라요'] : IOS ? ['사파리의 공유 버튼을 눌러요. 안 보이면 아래쪽 점 세 개 안에 있어요', '조금 내려서 "홈 화면에 추가"를 눌러요', '오른쪽 위 "추가"를 누르면 끝!'] : ['크롬 오른쪽 위 메뉴(점 세 개)를 눌러요', '"홈 화면에 추가"나 "앱 설치"를 눌러요'];
  // 아이폰은 사파리와 홈 화면 앱의 저장 공간이 따로다. 안내가 떠 있는 동안만 주소에 기록을 실어서, 추가한 앱이 이어받게 한다.
  if (IOS && !S.seen.inst) { S.seen.inst = 1; save(true); }
  let undo = null; if (IOS && !KAKAO) try { const code = backup(), l = document.querySelector('link[rel=manifest]'), path = location.pathname + location.search; if (code.length < 30000) { l?.remove(); history.replaceState(null, '', path + '#save=' + code); undo = () => { if (l) document.head.append(l); history.replaceState(null, '', path); }; } } catch (e) {}
  let L; L = card([h('div', { html: fimg('mochi', 1, 'mid') }), h('h2', {}, '홈 화면에 두기'), h('p', {}, IOS ? '사파리는 한동안 안 열면 기록을 지울 수 있어요. 홈 화면에 두면 앱처럼 열리고, 훨씬 안전해요.' : '앱처럼 바로 열리고, 인터넷이 없어도 놀 수 있어요.'), inst ? null : h('ol.steps', {}, st.map(t => h('li', {}, t))), undo && h('p.note', {}, '이 안내를 켜둔 채로 추가하면 지금 기록이 따라가요(네컷 사진은 빼고요). 그다음부터는 홈 화면에서 열어주세요.'), h('div.btns', {}, inst && btn('btn wide', '지금 추가하기', async () => { try { inst.prompt(); await inst.userChoice; window.__inst = null; } catch (e) {} L.close(); }), btn('btn cream wide', inst ? '나중에' : '닫기', () => L.close()))].filter(Boolean), { soft: true, onClose: () => { undo?.(); fin?.(); } });
}
function moveData() {
  let L; const out = h('textarea.txt', { rows: 3, readOnly: true, value: '' }), box = pasteBox('이 코드로 불러오기', { close: () => L.close() });
  L = card([h('h2', {}, '기록 옮기기'), h('p', {}, '코드를 복사해서 새 폰에 붙여넣으면 친구들이 그대로 따라와요. (네컷 사진은 못 가져가요)'), h('div.btns', {}, btn('btn wide', icon('share') + '내 기록 코드 복사', async () => { const c = backup(); out.value = c; const ok = await copy(c); toast(ok ? '복사했어요. 나와의 채팅에 붙여두세요' : '아래 코드를 길게 눌러 복사해 주세요', 'save'); if (!ok) out.parentNode || box.find(Boolean).before(out); }), box)], { soft: true });
}
async function wipeAll() { if (!await ask('처음부터 시작할까요?', '친구들과 편지, 다이어리가 모두 사라져요. 되돌릴 수 없어요.', '모두 지우기', '아니요, 그냥 둘래요', { danger: true })) return; if (!await ask('정말 정말로요?', '모찌가 조금 울 것 같아요.', '네, 지울게요', '안 지울래요', { danger: true })) return; reset(); location.reload(); }
