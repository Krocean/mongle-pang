// 배포하기 전에 한 번: node tools/build-sw.mjs   (고칠 게 남았는지만 보려면 --check)
//  파일마다 내용으로 만든 짧은 표(v)를 붙인다. 표가 같은 파일은 폰에 저장된 것을 바로 쓰고, 바뀐 파일만 새로 받는다.
//  1) index.html: 판 번호, 코드의 표(importmap), 처음부터 한꺼번에 받을 코드와 가구   2) sw.js: 판 번호와 전체 파일의 표
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { defaults } from '../js/gfx/props.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), read = (f) => fs.readFileSync(path.join(root, f)), mark = (b, n = 7) => crypto.createHash('sha1').update(b).digest('hex').slice(0, n);
const put = (s, a, b, text) => { const i = s.indexOf(a), j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) throw Error('표시가 없어요: ' + a); return s.slice(0, i + a.length) + text + s.slice(j); };
const list = { 'manifest.webmanifest': mark(read('manifest.webmanifest')) }, walk = (d) => { for (const f of fs.readdirSync(path.join(root, d)).sort()) { const p = d + '/' + f; if (fs.statSync(path.join(root, p)).isDirectory()) walk(p); else if (!/og\.jpg$/.test(p)) list[p] = mark(read(p)); } };
for (const d of ['js', 'css', 'vendor', 'assets']) walk(d); const v = (p) => `${p}?v=${list[p]}`;
// main.js가 바로 쓰는 코드(나중에 부르는 import()는 빼고)를 따라가며 모은다
const seen = new Set(), dig = (f) => { if (seen.has(f)) return; seen.add(f); for (const [, m] of read(f).toString().matchAll(/^\s*(?:import|export)\s[^;]*?from\s+'(\.[^']+)'/gm)) dig(path.posix.join(path.posix.dirname(f), m)); };
dig('js/main.js'); const code = [...seen].filter(f => f !== 'js/main.js').sort((a, b) => /three/.test(b) - /three/.test(a)), all = Object.keys(list).filter(f => /^(js|vendor)\/.*\.js$/.test(f) && !/main\.js|worker\.js/.test(f));
let html = read('index.html').toString(), sw = read('sw.js').toString();
html = put(html, '<!--코드-->', '<!--끝-->', `<script type="importmap">{"imports":${JSON.stringify(Object.fromEntries(all.map(f => ['./' + f, './' + v(f)])))}}</script>` + code.map(f => `<link rel="modulepreload" href="${v(f)}">`).join(''));
html = put(html, '<!--모양-->', '<!--끝-->', ['fonts', 'style', 'home', 'pages'].map(f => `<link rel="stylesheet" href="${v(`css/${f}.css`)}">`).join('')); html = put(html, '<!--시작-->', '<!--끝-->', `<script type="module" src="${v('js/main.js')}"></script>`);
html = put(html, '/*가구*/', '/*끝*/', JSON.stringify(Object.fromEntries(Object.entries(defaults).filter(([k]) => k !== 'wall' && k !== 'floor'))));
const ver = mark(JSON.stringify(list) + put(html, 'data-v="', '"', '') + put(put(sw, '/*판*/', '/*끝*/', ''), '/*목록*/', '/*끝*/', ''), 10); html = put(html, 'data-v="', '"', ver); sw = put(put(sw, '/*판*/', '/*끝*/', JSON.stringify(ver)), '/*목록*/', '/*끝*/', JSON.stringify(list).replace(/","/g, '", "'));
const old = [read('index.html').toString() === html, read('sw.js').toString() === sw]; if (process.argv.includes('--check')) { if (!old.every(Boolean)) { console.error('파일 표가 낡았어요. node tools/build-sw.mjs 를 다시 돌리세요.'); process.exit(1); } } else { fs.writeFileSync(path.join(root, 'index.html'), html); fs.writeFileSync(path.join(root, 'sw.js'), sw); }
console.log(`판 ${ver}: 전체 ${Object.keys(list).length}개, 첫 화면 코드 ${code.length}개`);
