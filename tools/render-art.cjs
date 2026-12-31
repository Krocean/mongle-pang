// 친구 스티커와 가구 미리보기를 assets/img 에 저장: node tools/render-art.cjs <서버주소> [f|p] [부분/전체]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const [, , base = 'http://localhost:8123', kind = 'f', part = '0/1', only = ''] = process.argv, [i0, n] = part.split('/').map(Number), dir = path.join(__dirname, '../assets/img', kind); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log('오류', e.message)); await p.goto(base + '/tools/art.html'); await p.waitForFunction('window.ready'); const ids = await p.evaluate('window.ids'); let jobs = kind === 'f' ? ids.f.flatMap(id => [0, 1, 2, 3].map(v => [id, v])) : ids.p.map(id => [id]); if (only) jobs = jobs.filter(j => only.split(',').includes(j[0])); jobs = jobs.filter((_, k) => k % n === i0); let bytes = 0;
  for (const [id, v] of jobs) { const u = await p.evaluate(([k, id, v]) => k === 'f' ? window.friend(id, v) : window.prop(id), [kind, id, v]); const buf = Buffer.from(u.split(',')[1], 'base64'); bytes += buf.length; fs.writeFileSync(path.join(dir, kind === 'f' ? `${id}-${v}.webp` : `${id}.webp`), buf); } console.log(kind, part, jobs.length + '장', Math.round(bytes / 1024) + 'KB'); await b.close();
})();
