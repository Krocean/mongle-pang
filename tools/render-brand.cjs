// 앱 아이콘·공유 그림·포춘쿠키 굽기: node tools/render-brand.cjs <서버주소>
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const base = process.argv[2] || 'http://localhost:8123', dir = path.join(__dirname, '../assets/img'), b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log('오류', e.message)); await p.goto(base + '/tools/brand.html'); await p.waitForFunction('window.ready'); const only = process.argv[3];
  const put = (n, u) => { const f = Buffer.from(u.split(',')[1], 'base64'); fs.writeFileSync(path.join(dir, n), f); console.log(n, Math.round(f.length / 1024) + 'KB'); };
  const shrink = (u, s) => p.evaluate(([u, s]) => new Promise(ok => { const i = new Image(); i.onload = () => { let src = i, w = i.width; while (w / 2 >= s) { const c = document.createElement('canvas'); c.width = c.height = w / 2; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w / 2, w / 2); src = c; w /= 2; } const c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, s, s); ok(c.toDataURL('image/png')); }; i.src = u; }), [u, s]);
  if (only === 'cookie') { put('cookie.webp', await p.evaluate('window.cookie()')); await b.close(); return; }
  const a = await p.evaluate('window.appicon(false)'), m = await p.evaluate('window.appicon(true)'); for (const s of [180, 192, 512]) put(`icon-${s}.png`, await shrink(a, s)); put('icon-mask.png', await shrink(m, 512)); put('og.jpg', await p.evaluate('window.og()')); put('cookie.webp', await p.evaluate('window.cookie()')); await b.close();
})();
