// 이미지 만들고 자랑하기: 공유창 → 저장 → 꾹 눌러 저장, 되는 방법으로
import { h, btn, card, toast, icon } from './ui.js';
import { audio } from '../audio/audio.js';
export const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
export async function fonts(...txt) { const t = txt.join('') + '0123456789'; try { await Promise.all([['400 40px "Bagel Fat One"'], ['700 30px NSR'], ['800 30px NSR'], ['700 30px Gaegu']].map(([f]) => document.fonts.load(f, t))); } catch (e) {} }
export const toBlob = (c, type = 'image/png', q = .92) => new Promise(ok => c.toBlob(ok, type, q));
export async function shareImage(c, name, text = '') {
  const blob = await toBlob(c), file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  saveCard(blob, name); return false;
}
export function saveCard(blob, name) {
  const url = URL.createObjectURL(blob), img = h('img.savepic', { src: url, alt: name }); let L; L = card([h('h2', {}, '사진이 나왔어요'), img, h('p', {}, '사진을 꾹 누르면 저장할 수 있어요'), h('div.btns', {}, btn('btn wide', icon('save') + '저장하기', () => { try { const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); toast('저장이 안 되면 사진을 꾹 눌러주세요', 'save'); } catch (e) { toast('사진을 꾹 눌러 저장해 주세요', 'save'); } }), btn('btn cream wide', '닫기', () => L.close()))], { soft: true, onClose: () => setTimeout(() => URL.revokeObjectURL(url), 2000) });
}
export async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch (e) { const t = h('textarea', { value: text, style: { position: 'fixed', opacity: 0 } }); document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (x) {} t.remove(); return ok; } }
export async function shareText(text, url) { if (navigator.share) { try { await navigator.share({ text, url }); return true; } catch (e) { if (e.name === 'AbortError') return false; } } const ok = await copy(text + (url ? '\n' + url : '')); toast(ok ? '복사했어요. 카톡에 붙여넣기 하세요' : '복사가 안 돼요. 길게 눌러 복사해 주세요', 'share'); return ok; }
export const BASE = () => /claude/.test(location.host) ? 'https://krocean.github.io/mongle-pang/' : location.origin + location.pathname.replace(/index\.html$/, '');   // 미리보기에서 만든 링크도 진짜 집으로
