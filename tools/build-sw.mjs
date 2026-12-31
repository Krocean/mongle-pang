// sw.js 안의 파일 목록을 지금 폴더 내용으로 갱신: node tools/build-sw.mjs
// (목록이 낡아도 게임은 돌아간다. 오프라인에서 미리 챙겨둘 파일 이름일 뿐이다.)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), list = [];
const walk = (d) => { for (const f of fs.readdirSync(path.join(root, d)).sort()) { const p = d ? d + '/' + f : f; if (fs.statSync(path.join(root, p)).isDirectory()) walk(p); else if (!/og\.jpg$/.test(p)) list.push(p); } };
for (const d of ['js', 'css', 'vendor', 'assets']) walk(d); const sw = path.join(root, 'sw.js'), s = fs.readFileSync(sw, 'utf8'); fs.writeFileSync(sw, s.replace(/\/\*목록\*\/[\s\S]*?\/\*끝\*\//, `/*목록*/${JSON.stringify(['./', 'manifest.webmanifest', ...list]).replace(/","/g, '", "')}/*끝*/`)); console.log(list.length + '개');
