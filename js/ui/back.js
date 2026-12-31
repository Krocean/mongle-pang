// 안드로이드 뒤로가기: 맨 위에 열린 것부터 하나씩 닫는다. 집에서 더 닫을 게 없으면 한 번 더 눌렀을 때 나간다
// (아이폰은 뒤로가기 버튼이 없고, 기록을 쌓으면 화면 가장자리 쓸기가 놀이를 방해해서 켜지 않는다)
import { topLayer, toast } from './ui.js';
import { at } from './routes.js';
import { moving } from './nav.js';
import * as play from './play.js';

const last = (sel) => { const l = document.querySelectorAll(sel); return l[l.length - 1]; };
const press = (sel) => { const e = last(sel); if (e) e.click(); return !!e; };
export function back() {
  if (moving()) return true;
  if (press('.dg.in .dgskip') || press('.dg.in')) return true;   // 이야기: 건너뛰기, 짧은 이야기는 다음 줄
  if (press('.lwrap.in .ldone .btn')) return true;   // 편지: 봉투를 안 열었으면 안 읽은 채로 둔다
  const L = topLayer(), mk = last('.mk .mki > .rb'); if (mk && !(L && mk.compareDocumentPosition(L.el) & Node.DOCUMENT_POSITION_FOLLOWING)) { mk.click(); return true; }   // 편지 만들기 (그 위에 카드가 없을 때)
  if (L) { L.close(); return true; }
  if (press('.deco.in .dhead .btn') || press('.rb.bk.in')) return true;   // 방 꾸미기, 친구와 단둘이
  const p = at() === 'play' && play.current; if (p) { p.back ? p.back() : play.pause(); return true; }
  return press('.booth .htop > .rb:first-child, .gacha .htop > .rb:first-child, .jr .htop > .rb:first-child');
}
export function initBack() {
  if (!/Android/i.test(navigator.userAgent)) return;
  let on = !!(history.state && history.state.m), hash = location.hash; const arm = () => { if (on) return; on = true; hash = location.hash; try { history.pushState({ m: 1 }, ''); } catch (e) {} };
  addEventListener('touchend', arm, true); addEventListener('click', (e) => e.isTrusted && arm(), true);
  addEventListener('popstate', (e) => { if (location.hash !== hash) return; if (e.state && e.state.m) { on = true; return; } if (!on) return; on = false; if (back()) arm(); else toast('한 번 더 누르면 나가요', 'home'); });
}
