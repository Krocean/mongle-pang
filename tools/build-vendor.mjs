// vendor/three.slim.js 재생성 스크립트 (개발용 — 게임 실행에는 필요 없음)
//   npm i three esbuild && node tools/build-vendor.mjs
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
await build({
  entryPoints: [path.join(root, 'tools/three-slim.entry.js')],
  outfile: path.join(root, 'vendor/three.slim.js'),
  bundle: true, minify: true, format: 'esm', target: ['es2020', 'safari15'],
  nodePaths: [path.join(process.cwd(), 'node_modules')],
  banner: { js: '/*! three.js (MIT) https://threejs.org — 몽글팡에서 쓰는 부분만 묶음 */' },
  legalComments: 'none',
});
console.log('vendor/three.slim.js 완료');
