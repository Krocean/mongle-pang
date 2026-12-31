// 이야기 상자: 한 줄씩, 톡 치면 다음
import { h, $, root } from './ui.js';
import { audio, haptic } from '../audio/audio.js';
import { FRIENDS } from '../data/friends.js';
import { VOICE } from '../data/theme.js';
import { fill } from '../game/meta.js';
// lines: [[친구id, 대사, 표정번호?]] · art: 스티커 그림을 같이 보여줄지
export function dialog(lines, { art = false, onLine, skip = true } = {}) {
  return new Promise((ok) => {
    let i = -1, typing = null, full = ''; const nm = h('b'), tx = h('p'), pic = h('div.dgart'), box = h('div.dg.on', {}, art && pic, h('div.dgbox', {}, nm, tx, h('i.dgn'))), sk = skip && lines.length > 2 ? h('button.dgskip', { type: 'button', on: { click: (e) => { e.stopPropagation(); audio.tap(); end(); } } }, '건너뛰기') : null; if (sk) box.lastChild.append(sk);
    const end = () => { clearInterval(typing); box.classList.remove('in'); setTimeout(() => box.remove(), 260); ok(); };
    const next = () => { if (typing) { clearInterval(typing); typing = null; tx.textContent = full; box.classList.add('wait'); return; } i++; if (i >= lines.length) return end(); const [id, t, v = i % 2] = lines[i]; full = fill(t); nm.textContent = FRIENDS[id]?.name || ''; tx.textContent = ''; box.classList.remove('wait'); if (art) { pic.innerHTML = `<img src="assets/img/f/${id}-${v === 2 ? 2 : v ? 1 : 0}.webp" alt="">`; pic.dataset.id = id; } audio.babble(full, VOICE[id] || 1); onLine && onLine(i, id); let k = 0; typing = setInterval(() => { k++; tx.textContent = full.slice(0, k); if (k >= full.length) { clearInterval(typing); typing = null; box.classList.add('wait'); } }, 32); };
    box.addEventListener('click', () => { audio.unlock(); haptic('tick'); next(); }); root().append(box); requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('in'))); next();
  });
}
