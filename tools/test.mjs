// 규칙 시험: node tools/test.mjs   (화면 없이, 30초 안팎)
// 공정함 · 이어하기 · 오늘의 몽글 · 여행 · 뽑기 약속 · 출석 · 편지 · 저장 · 예전 기록 이사 · 오프라인 목록
import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), box = new Map(); let full = false;
globalThis.localStorage = { getItem: (k) => box.has(k) ? box.get(k) : null, setItem: (k, v) => { if (full && k === 'mongle3-pics' && v.length > 2000) throw new Error('quota'); box.set(k, String(v)); }, removeItem: (k) => box.delete(k) };
const { Run } = await import('../js/game/run.js'), { SHAPES, solve, sweep, R, messy } = await import('../js/game/logic.js'), st = await import('../js/core/store.js'), M = await import('../js/game/meta.js'), U = await import('../js/core/util.js');
const { FRIENDS, ORDER, SKILLS } = await import('../js/data/friends.js'), { STAGES, CHAPTERS, stageOf } = await import('../js/data/stages.js');
let bad = 0, n = 0; const test = (name, f) => { n++; const t = performance.now(); try { f(); console.log(`통과  ${name}  ${((performance.now() - t) / 1000).toFixed(1)}초`); } catch (e) { bad++; console.log(`실패  ${name}\n      ${e.message.split('\n').slice(0, 6).join('\n      ')}`); } };
const today = U.dayKey(), clean = () => { box.clear(); st.reset(); return st.S; };
// 그럭저럭 두는 사람
const bot = (run, r, noise = 14) => { const [lo, hi] = run.bits; let b = null, bv = 1e9; run.tray.forEach((p, i) => { if (!p) return; const s = SHAPES[p.s]; for (let q = 0; q < s.lo.length; q++) { if ((lo & s.lo[q]) || (hi & s.hi[q])) continue; const k = sweep(lo | s.lo[q], hi | s.hi[q]), v = messy(R.lo, R.hi) - k * k * 5 - s.n * .5 + r() * noise; if (v < bv) { bv = v; b = [i, s.pos[q] & 7, s.pos[q] >> 3]; } } }); return b; };

test('세 조각에는 언제나 길이 있다 (일반 판, 점수가 높아도)', () => {
  let sets = 0; for (let g = 0; g < 70; g++) { const r = U.rng(g * 31 + 7), run = new Run({ seed: g * 7717 + 3 }); if (g % 3 === 0) run.score = 60000; while (run.pieces < 400) { if (run.tray.every(Boolean)) { sets++; const [lo, hi] = run.bits; assert.ok(solve(lo, hi, run.tray.map(p => p.s), 5e6), `판 ${g}, ${run.sets}번째 세트에 길이 없다`); } const m = bot(run, r, 6 + g % 5 * 6); if (!m) break; run.place(...m); } }
  assert.ok(sets > 1500, `세트가 너무 적다: ${sets}`); console.log(`      확인한 세트 ${sets}개`);
});
test('판을 닫았다 열어도 똑같이 이어진다', () => {
  for (let g = 0; g < 12; g++) { const r = U.rng(g + 1), a = new Run({ seed: g * 97 + 1 }); for (let i = 0; i < 23; i++) { const m = bot(a, r); if (!m) break; a.place(...m); } const b = Run.load(JSON.parse(JSON.stringify(a)), () => null), q = U.rng(5), w = U.rng(5); for (let i = 0; i < 25; i++) { const x = bot(a, q), y = bot(b, w); assert.deepEqual(x, y); if (!x) break; a.place(...x); b.place(...y); assert.equal(a.freeze(), b.freeze()); } }
});
test('줄을 지우면 정확히 그 칸만 비고 점수는 줄지 않는다', () => {
  const r = U.rng(9), run = new Run({ seed: 11 }); for (let i = 0; i < 200; i++) { const m = bot(run, r); if (!m) break; const before = run.board.filter(Boolean).length, sc = run.score, sz = SHAPES[run.tray[m[0]].s].n, ev = run.place(...m), after = run.board.filter(Boolean).length; assert.equal(after, before + sz - new Set(ev.cleared.map(c => c.at ?? c.q ?? c.i ?? c)).size - 0, `조각 ${i}`); assert.ok(run.score >= sc + sz); for (let y = 0; y < 8; y++) assert.ok(!run.board.slice(y * 8, y * 8 + 8).every(c => c && c.k === 0), '꽉 찬 줄이 남았다'); }
});
test('오늘의 몽글은 누구에게나 같은 서른 조각', () => {
  for (let d = 0; d < 30; d++) { const day = U.addDays(today, d), seq = [0, 1].map((w) => { const run = new Run({ mode: 'daily', day }), r = U.rng(w + 1), out = []; for (;;) { if (run.tray.every(Boolean)) out.push(...run.tray.map(p => p.s)); const m = bot(run, r, 4 + w * 20); if (!m) break; run.place(...m); } return out; }), k = Math.min(seq[0].length, seq[1].length); assert.deepEqual(seq[0].slice(0, k), seq[1].slice(0, k), day); assert.ok(Math.max(...seq.map(s => s.length)) <= 30); }
});
test('여행 60곳: 처음부터 꽉 찬 줄이 없고, 목표를 다 채울 만큼 재료가 있다', () => {
  assert.equal(STAGES.length, 60); for (const { id } of STAGES) { const s = stageOf(id); assert.equal(s.map.length, 8, s.id); s.map.forEach(l => { assert.equal(l.length, 8, s.id); assert.ok(l.includes('.'), `${s.id} 가로줄이 꽉 찼다`); }); for (let x = 0; x < 8; x++) assert.ok(s.map.some(l => l[x] === '.'), `${s.id} 세로줄이 꽉 찼다`); assert.ok(s.par[0] < s.par[1], s.id); const run = new Run({ mode: 'stage', stage: s }), [lo, hi] = run.bits; assert.ok(solve(lo, hi, run.tray.map(p => p.s), 5e6), `${s.id} 첫 세트`); }
  for (const c of CHAPTERS) assert.ok(FRIENDS[c.friend], c.name);
});
test('친구 스물여섯: 스킬, 대사, 그림이 모두 있다', () => {
  assert.equal(ORDER.length, 26); for (const id of ORDER) { const f = FRIENDS[id]; assert.ok(SKILLS[f.skill], id); for (const k of ['name', 'kind', 'job', 'mbti', 'bday', 'intro']) assert.ok(f[k], `${id}.${k}`); assert.equal(f.T.length, 2, id); for (let v = 0; v < 4; v++) assert.ok(fs.existsSync(`${root}/assets/img/f/${id}-${v}.webp`), `${id}-${v}.webp`); }
});
test('왁뿌볼 약속: 새 친구는 세 번 안에, 시크릿은 서른 번 안에', () => {
  const need = []; for (let t = 0; t < 250; t++) { const S = clean(), r = U.rng(t * 7 + 1); S.candy = 1e6; let dry = 0, noSec = 0, k = 0; while (k < 400) { const set = M.pool(1).every(M.owned) ? 2 : 1, some = M.pool(set).some(id => !M.owned(id)), sec = M.secrets().some(id => !M.owned(id)); const d = M.draw(set, r); k++; dry = d.isNew ? 0 : dry + 1; noSec = d.secret ? 0 : noSec + 1; if (some) assert.ok(dry < 3 || d.secret, `새 친구가 ${dry}번째 안 나왔다`); if (sec) assert.ok(noSec < 30, '시크릿 약속'); if ([...M.pool(1), ...M.pool(2)].every(M.owned)) break; } need.push(k); } need.sort((a, b) => a - b); console.log(`      스물셋을 다 만나기까지 ${need[25]} / ${need[125]} / ${need[225]}개 (빠른 10% / 보통 / 느린 10%)`); assert.ok(need[225] < 75);
});
test('별사탕은 음수가 되지 않고, 모자라면 뽑을 수 없다', () => { const S = clean(); S.candy = 99; assert.equal(M.draw(1), null); assert.equal(S.candy, 99); S.ball.tix = 1; assert.ok(M.draw(1)); assert.equal(S.candy, 99); assert.equal(M.spend(100), false); });
test('출석: 하루 한 번, 이불이 하루를 지켜주고, 오래 쉬면 1일부터 다시', () => { const S = clean(); assert.equal(M.attend().n, 1); assert.equal(M.attend(), null); S.streak.last = U.addDays(today, -2); S.streak.blanket = 1; S.streak.n = 4; const a = M.attend(); assert.equal(a.n, 5); assert.equal(a.used, 1); S.streak.last = U.addDays(today, -9); S.streak.blanket = 0; const b = M.attend(); assert.equal(b.n, 1); assert.ok(b.broke > 0 && b.sorry > 0); });
test('미션: 세 개, 상은 한 번씩만', () => { const S = clean(); S.runs = 9; const l = M.missions(); assert.equal(l.length, 3); for (const q of l) M.track(q.k, q.n); assert.ok(M.missions().every(q => q.done)); const c = S.candy; l.forEach((_, i) => { assert.ok(M.claim(i) > 0); assert.equal(M.claim(i), 0); }); assert.ok(M.claim('all') > 0); assert.equal(M.claim('all'), 0); assert.equal(S.candy, c + M.MISSION * 3 + M.ALLCLEAR); });
test('미션: 받기를 깜빡하고 자정이 지나도 별사탕은 남는다', () => {
  const yest = U.addDays(today, -1), late = (f) => { const S = clean(); S.runs = 9; const l = M.missions(), c = S.candy; f(l); const paid = S.candy - c; S.mission.day = yest; M.missions(); return [paid, S.candy - c - paid, S.mission.late || 0]; };
  assert.deepEqual(late(() => {}), [0, 0, 0]); assert.deepEqual(late(l => M.track(l[0].k, l[0].n)), [0, 20, 20]); assert.deepEqual(late(l => { l.forEach(q => M.track(q.k, q.n)); }), [0, 100, 100]);
  assert.deepEqual(late(l => { l.forEach(q => M.track(q.k, q.n)); M.claim(0); M.claim(1); }), [40, 60, 60]); assert.deepEqual(late(l => { l.forEach(q => M.track(q.k, q.n)); [0, 1, 2, 'all'].forEach(i => M.claim(i)); }), [100, 0, 0]);
});
test('오늘의 몽글: 자정을 넘겨 끝내도 상을 받고, 오래된 날은 도장만', () => {
  const end = (d) => { const S = clean(), r = new Run({ mode: 'daily', day: U.addDays(today, d) }); r.score = 500; const o = M.finishRun(r, 'daily', true); return [o.parts.some(p => p[0] === '오늘의 몽글'), !!M.dailyOf(r.day)]; };
  assert.deepEqual(end(0), [true, true]); assert.deepEqual(end(-1), [true, true]); assert.deepEqual(end(-3), [false, true]);
});
test('동네의 마지막 이야기: 지나쳐도 남아 있고, 선물은 한 번만', () => {
  for (const c of CHAPTERS) {
    const S = clean(), id = c.id + '-10', win = () => { const r = new Run({ stage: stageOf(id), seed: 3 }); r.pieces = 40; return M.finishRun(r, 'stage', true); };
    assert.equal(M.endingLeft(c.id), false); assert.equal(win().chapter, c.id); assert.ok(M.endingLeft(c.id), '깼는데 이야기가 없다'); assert.ok(!S.room.own.includes(c.prize)); assert.ok(!win().chapter); assert.ok(M.endingLeft(c.id), '다시 깨면 이야기가 사라진다');
    const t = S.ball.tix || 0, a = M.chapterReward(c.id); assert.ok(a.isNew || c.friend === S.partner); assert.ok(S.friends[c.friend] && S.room.own.includes(c.prize)); assert.equal(S.ball.tix, t + 1); assert.equal(M.endingLeft(c.id), false);
    const own = S.room.own.length; M.chapterReward(c.id); assert.equal(S.ball.tix, t + 1); assert.equal(S.room.own.length, own);
  }
});
test('편지 선물: 날짜 봉인, 합치기, 다시 누르기, 다른 사람 편지', () => {
  const S = clean(), d = U.addDays(today, -299), one = { n: '지우', f: '민수', d, b: today.slice(5), l: [{ t: '바로', b: '안녕' }, { t: '백일', b: '축하', o: 'D400' }, { t: '생일', b: '축', o: 'b' }, { t: '힘든 날', b: '토닥', o: 'm' }, { t: '빈 편지', b: '   ' }] };
  assert.ok(M.acceptGift(one).isNew); assert.equal(M.dday(), 300); let box = M.mailbox().filter(l => l.gift); assert.equal(box.length, 4); assert.deepEqual(box.filter(l => l.locked).map(l => l.title).sort(), ['백일', '힘든 날']); assert.ok(M.giftKnown(one)); assert.deepEqual(M.opensToday().map(l => l.title), ['생일']);
  const c = S.candy; assert.equal(M.acceptGift(one).add.length, 0); assert.equal(S.candy, c, '두 번 받지 않는다'); M.acceptGift({ ...one, l: [{ t: '둘째', b: '새 편지' }] }); assert.equal(M.mailbox().filter(l => l.gift).length, 5);
  M.acceptGift({ n: '우리 딸', f: '엄마', d: '2002-01-01', l: [{ t: '딸에게', b: '밥 먹었니' }, { t: '만 일', b: '축', o: 'D10000' }] }); assert.equal(S.gift.f, '민수'); assert.equal(S.gift.d, d); box = M.mailbox(); assert.equal(box.find(l => l.title === '딸에게').from, '엄마'); assert.equal(box.find(l => l.title === '만 일').at, U.addDays('2002-01-01', 9999));
  S.mood[today] = { m: 'blue', t: '' }; assert.deepEqual(M.moodLetters(today).map(l => l.title), ['힘든 날']); const l = M.moodLetters(today)[0]; M.readLetter(l); assert.equal(M.moodLetters(today).length, 0); for (const junk of [null, 5, {}, { l: 3 }, { l: 'x' }]) assert.equal(M.acceptGift(junk), false);
});
test('코드: 한글·이모지·긴 편지가 그대로 돌아오고, 잘린 코드는 알아챈다', () => { const o = { a: '가나다 라마바 "따옴표" \\ 줄\n바꿈 💌🫧 <3', b: '사랑해 '.repeat(300), c: [1, 2.5, null, true] }, k = st.pack(o); assert.deepEqual(st.unpack(k), o); assert.match(k, /^[\w-]+$/); assert.ok(k.length < 900, `너무 길다 ${k.length}`); for (const q of [.2, .5, .9]) assert.throws(() => st.unpack(k.slice(0, k.length * q | 0))); assert.throws(() => st.unpack('안녕하세요')); });
test('백업하고 되돌려도 기록이 같고, 이 기기의 사진은 남는다', () => { const S = clean(); S.candy = 777; S.name = '지우'; M.meet('pudding'); S.mood[today] = { m: 'love', t: '좋은 날' }; S.strips = [{ id: 1, d: today, im: 'x' }]; const code = st.backup(), want = JSON.stringify({ ...S, run: {}, strips: [] }); st.reset(); st.S.strips = [{ id: 9 }]; st.restore(code); assert.equal(JSON.stringify({ ...st.S, run: {}, strips: [] }), want); assert.equal(st.S.strips[0].id, 9); assert.throws(() => st.restore('3abc')); });
test('저장 공간이 모자라면 오래된 사진부터 비운다', () => { const S = clean(); S.strips = [1, 2, 3, 4].map(i => ({ id: i, im: 'x'.repeat(700) })); full = true; st.savePics(); full = false; assert.deepEqual(S.strips.map(s => s.id), [1, 2]); });
test('예전 몽글팡 기록이 이사 온다', () => { box.clear(); box.set('mgp-best', '3280'); box.set('mgp-calm', '1'); box.set('mgp-meta', JSON.stringify({ candy: 145, streak: { count: 6, lastDay: U.addDays(today, -1), blankets: 1 }, daily: { stamps: { '2026-12': [28, 29] }, results: { '2026-12-28': 1240 } }, mood: { day: '2026-12-30', value: '몰라요' } })); const S = st.load(); assert.equal(S.best, 3280); assert.equal(S.candy, 205); assert.equal(S.streak.n, 6); assert.equal(S.opt.calm, 1); assert.deepEqual(S.mood, {}); assert.deepEqual(M.dailyOf('2026-12-28'), { s: 1240, k: 1 }); assert.ok(M.dailyOf('2026-12-29')); });
test('깨진 저장도 열린다', () => { for (const raw of ['{', 'null', '[]', '{"v":3}', '{"v":3,"partner":"없는친구","friends":{},"room":{"here":["x"]},"candy":-5,"letters":7,"mood":{"2026-01-01":{"m":"?"}}}', '{"v":3,"candy":null,"best":"많이"}']) { box.clear(); box.set('mongle3', raw); const S = st.load(); assert.ok(S.friends.mochi, raw); assert.ok(S.friends[S.partner]); assert.ok(S.candy >= 0 && S.best >= 0); assert.ok(Array.isArray(S.letters)); assert.ok(S.room.here.length); } });
test('이름에 특수문자가 있어도 안전하다', () => { assert.equal(U.esc('민수<3 & "나"'), '민수&lt;3 &amp; &quot;나&quot;'); });
globalThis.document ??= { documentElement: {}, body: {} }; globalThis.getComputedStyle ??= () => ({ getPropertyValue: () => '0' });
for (const [name, ms, want, most] of [
  ['빠른 폰은 언제나 가장 선명하게', () => 16.7, 2, 0], ['느린 폰은 해상도를 낮춰서 부드럽게', (d) => 12 + 8 * d * d, 1.25, 1], ['중간 폰은 중간 해상도로', (d) => d > 1.7 ? 26 : d > 1.5 ? 18 : 16.7, 1.625, 2],
  ['저전력 모드(30프레임 제한)에서는 괜히 흐려지지 않게', () => 33.3, 2, 2], ['뜨거워져서 느려지면 그때 낮추기', (d, i) => i < 60 ? 16.7 : 14 + 9 * d * d, 1.25, 1]]) {
  const { view, tune } = await import('../js/gfx/view.js?' + encodeURIComponent(name)); test('화질: ' + name, () => { let ch = 0, d = 2; Object.assign(view, { dpr: 2, dprCap: 2, gl: { domElement: { parentElement: { clientWidth: 390, clientHeight: 844 } }, setPixelRatio() {}, setSize() {} } }); for (let i = 0; i < 300; i++) { tune(ms(view.dpr, i)); if (view.dpr !== d) { d = view.dpr; ch++; } } assert.equal(view.dpr, want); assert.ok(ch <= most, `해상도가 ${ch}번 바뀌었다`); });
}
test('오프라인 파일 목록이 지금 폴더와 같다', () => { const list = JSON.parse(/\/\*목록\*\/([\s\S]*?)\/\*끝\*\//.exec(fs.readFileSync(root + '/sw.js', 'utf8'))[1]), real = []; const walk = (d) => { for (const f of fs.readdirSync(path.join(root, d))) { const p = d + '/' + f; if (fs.statSync(path.join(root, p)).isDirectory()) walk(p); else if (!/og\.jpg$/.test(p)) real.push(p); } }; ['js', 'css', 'vendor', 'assets'].forEach(walk); assert.deepEqual(list.filter(f => f !== './' && f !== 'manifest.webmanifest').sort(), real.sort(), 'node tools/build-sw.mjs 를 다시 돌리세요'); });
console.log(bad ? `\n${n}개 가운데 ${bad}개 실패` : `\n${n}개 모두 통과`); process.exit(bad ? 1 : 0);
