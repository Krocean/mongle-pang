// 친구들을 빚는 법. 디저트 + 동물 = 말랑한 친구.
// 굽기(tools/build-mesh.mjs, bake.worker.js)에서만 읽는다. 앞쪽 +z, 바닥 y=0
import { field, sph, ell, sup, cap, box, cyl, tor, rev, spiral, patch, band, rim, raw, mixc, rgb, sstep, clamp } from './sdf.js';

const { sin, cos, abs, hypot, atan2, PI, max, min } = Math, part = (c, prims, o = {}) => ({ c, prims, ...o }), FACE = { face: true };
const tint = (c, hex, k) => mixc(c, rgb(hex), clamp(k)), ring = (n, f, a0 = 0) => Array.from({ length: n }, (_, i) => f(a0 + i / n * PI * 2, i));
const hash = (a, b = 0, c = 0) => { const s = sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
// 부드러운 얼룩 (칠과 무늬용)
const soft = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = sstep(0, 1, x - i), v = sstep(0, 1, y - j), w = sstep(0, 1, z - k), l = (a, b, t) => a + (b - a) * t, h = (a, b, c) => hash(i + a, j + b, k + c); return l(l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v), l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v), w); };

// 옆모습들 [높이, 반지름]. 제 무게에 살짝 퍼진 곡선이라 가만히 있어도 말랑해 보인다
const DOME = [[0, 0], [0, .5], [.018, .71], [.08, .9], [.185, .985], [.31, 1], [.45, .965], [.59, .878], [.73, .728], [.86, .5], [.955, .25], [1, 0]];
const EGG = [[0, 0], [0, .42], [.018, .62], [.08, .825], [.19, .955], [.32, 1], [.46, .972], [.6, .885], [.74, .74], [.87, .51], [.96, .25], [1, 0]];
const CUP = [[0, 0], [0, .8], [.02, .92], [.075, .985], [.17, 1], [.4, .945], [.65, .865], [.83, .8], [.92, .74], [.975, .62], [1, .42], [1, 0]];
const lathe = (P) => (w, h, d = w, o = {}) => rev([0, 0, 0], P.map(([y, r]) => [y * h, r * w]), { sz: d / w, ...o });
const bun = lathe(DOME), egg = lathe(EGG), cup = lathe(CUP);

const cheeks = (x = .3, y = .27, z = .22, r = .2, k = .2) => sph([x, y, z], r, { mir: 1, k });
const feet = (x = .19, z = .4, r = .095, c, y = .05) => ell([x, y, z], [r, r * .62, r * 1.15], { mir: 1, k: .035, c, rot: [0, 12, 0] });
const paws = (x = .36, y = .24, z = .36, r = .07, c) => ell([x, y, z], [r * .9, r * 1.12, r], { mir: 1, k: .06, bone: 'arm', c, rot: [18, 24, 16] });
// 몸을 빙 두르는 방향(각도)으로 잰 타원: 옆구리까지 이어지는 하얀 배 무늬도 가장자리가 또렷하다 (y: 높이, ry: 세로, ra: 가로 각도, a0: 좌우로 벌어진 각도)
const fan = (y, ry, ra, a0 = 0, o = {}) => raw([0, y, .25], .5, (px, py, pz) => (hypot((abs(atan2(px, pz)) - a0) / ra, (py - y) / ry) - 1) * min(ry, ra * .45), { ...o, hx: [.45, ry, .4] });
// 귀 안쪽: 귀 모양을 따라 살짝 도톰하게 덧댄 분홍 조각 (skin: 몸을 이루는 도형들, at: 가운데, r: [폭, 길이], tilt: 기울기)
const lining = (skin, at, r, tilt, c = '#FFA9BC', o = {}) => part(c, [patch(skin, [ell([at[0], at[1], .1], [r[0], r[1], .3], { rot: [0, 0, -tilt] })], .011, { mir: o.one ? 0 : 1, z0: o.z0 ?? 0 })], { gloss: .2, ground: false, cast: false, ao: .72, rig: skin, res: 1, ...o });
const nose = (y, z, r = [.042, .03, .026], c = '#4A2C35') => part(c, [ell([0, y, z], r, { k: 0 })], { gloss: .95, ground: false, cast: false, ao: .8 }), MUZ = { face: true, ground: false, cast: false, ao: .86 };
const glow = (c, y, hex, k = .5, h = .32) => tint(c, hex, (1 - sstep(0, h, y)) * k);   // 바닥에서 되비친 따뜻한 색
const leafy = (n, y, r, len, w, o = {}) => ring(n, (a) => ell([sin(a) * r, y, cos(a) * r + (o.z || 0)], [w, .017, len], { rot: [o.tilt ?? 16, a * 180 / PI, 0], k: .025 }), o.a0 || 0);

// 붕어빵 비늘: 볼록볼록 겹친 비늘 하나의 가운데가 1, 틈이 0
const scales = (x, y) => { const u = (x + .47) * 10.4, i = Math.floor(u + .5), v = (y - .4) * 8.4 + (i & 1) * .5, r = hypot((u - i) * 1.02, (v - Math.round(v)) * 1.06); return sstep(.6, .12, r); }, scaly = (x, y) => sstep(-.07, -.13, x) * sstep(-.44, -.37, x) * sstep(.31, .24, abs(y - .4));

// 그 자리(x, z)에서 위에서 떨어뜨리면 닿는 높이
const drop = (f, x, z) => { let y = 1.5; for (let i = 0; i < 90 && y > 0; i++) { const d = f(x, y, z); if (d < .002) break; y -= max(d * .7, .002); } return y; };

const F = {
  // 1. 모찌 — 주인공. 귀를 손으로 쭉 뽑아 올린 하얀 찹쌀떡 고양이
  mochi: () => { const body = [bun(.55, .8, .5), cheeks(.32, .26, .2, .22), cap([.235, .65, .0], [.33, .845, -.01], .15, .058, { mir: 1, k: .1, bone: 'ear' }), cap([.33, .84, -.01], [.372, .925, -.02], .05, .024, { mir: 1, k: .05, bone: 'ear' })]; return [
    part('#FFF9F1', [...body, paws(.33, .215, .4, .07), feet(.185, .41, .1), cap([.2, .14, -.38], [.5, .2, -.34], .085, .068, { k: .08, bone: 'tail' }), cap([.5, .2, -.34], [.585, .38, -.26], .068, .05, { k: .06, bone: 'tail' })], { ...FACE, gloss: .2, paint: (x, y, z, c) => glow(c, y, '#FFDCC8', .55, .3) }),
    lining(body, [.313, .795], [.043, .1], 26),
  ]; },
  // 2. 푸딩 — 캐러멜이 흘러내리는 커스터드 강아지
  pudding: () => [
    part('#FFE08C', [cup(.52, .7, .49), paws(.355, .2, .385, .066), feet(.19, .43, .1), cap([0, .16, -.44], [.04, .32, -.58], .075, .062, { k: .06, bone: 'tail' })], { ...FACE, gloss: .5, paint: (x, y, z, c) => tint(glow(c, y, '#FFC55C', .7, .4), '#FFEFB8', sstep(.3, .62, y) * .5) }),
    part('#A9571F', [rev([0, 0, 0], [[.6, 0], [.6, .34], [.63, .43], [.68, .425], [.72, .37], [.742, .26], [.748, 0]], { sz: .94 }), ...[[.02, .085, .062], [.52, .045, .05], [1.02, .2, .07], [1.75, .1, .055], [2.4, .22, .066], [3.1, .12, .06], [3.9, .2, .07], [4.6, .09, .055], [5.3, .15, .066], [5.8, .05, .05]].map(([a, l, r]) => cap([sin(a) * .4, .645, cos(a) * .375], [sin(a) * (.42 + l * .16), .64 - l, cos(a) * (.395 + l * .16)], r * .92, r, { k: .06 }))], { gloss: 1, err: 1.5, ground: false, paint: (x, y, z, c) => mixc([.55, .25, .07], [.8, .45, .17], sstep(.42, .74, y)) }),
    part('#F4B84F', [cap([.38, .6, .02], [.545, .43, .07], .1, .135, { mir: 1, k: .06, bone: 'ear' }), ell([.565, .37, .085], [.1, .14, .075], { mir: 1, k: .06, bone: 'ear', rot: [0, 0, 14] })], { gloss: .5, ground: false, paint: (x, y, z, c) => tint(c, '#E2953A', sstep(.5, .24, y) * .6) }),
    nose(.328, .46, [.044, .031, .028]),
    part('#FFFDF6', [ell([.02, .765, .02], [.125, .05, .12], { k: .04 }), ell([.03, .815, .02], [.085, .045, .082], { k: .035 }), ell([.035, .855, .02], [.045, .035, .045], { k: .03 })], { gloss: .5, bone: 'top', ground: false }),
    part('#FF4A62', [sph([.045, .925, .025], .065)], { gloss: 1, bone: 'top', ground: false }), part('#7DB35F', [cap([.045, .98, .02], [.1, 1.06, .0], .011, .013, { k: 0 })], { gloss: .4, bone: 'top', ground: false }),
  ],
  // 3. 딸기 — 한쪽 귀가 접힌 딸기우유 토끼
  berry: () => { const body = [bun(.525, .78, .485), cheeks(.31, .26, .2, .21), cap([-.15, .64, -.03], [-.2, 1.12, -.06], .105, .088, { k: .08, bone: 'earL' }), cap([.15, .64, -.03], [.2, .96, -.04], .105, .09, { k: .08, bone: 'earR' }), cap([.2, .96, -.04], [.385, .87, .06], .09, .082, { k: .05, bone: 'earR' })]; return [
    part('#FFC6D4', [...body, paws(.33, .21, .39, .068), feet(.185, .4, .098), sph([0, .2, -.47], .12, { k: .05, bone: 'tail', c: '#FFFFFF' })], { ...FACE, gloss: .3, paint: (x, y, z, c) => tint(c, '#FFFBF6', sstep(.56, .2, y - z * .06) * .94) }),
    lining(body, [-.178, .945], [.046, .175], -6, '#FF8FAA', { one: 1, z0: -.02 }), lining(body, [.18, .835], [.046, .085], 9, '#FF8FAA', { one: 1 }),
    part('#5DBB78', [ell([0, .795, .06], [.06, .03, .06], { k: .03 }), ...leafy(5, .79, .1, .085, .042, { z: .06, tilt: 26 }), cap([0, .8, .06], [.03, .885, .05], .02, .016, { k: .02 })], { gloss: .5, bone: 'top', ground: false, paint: (x, y, z, c) => tint(c, '#93D98A', sstep(.79, .84, y) * .6) }),
  ]; },
  // 4. 말차 — 우유 거품을 이고 있는 개구리
  matcha: () => [
    part('#A6CF7C', [rev([0, 0, 0], DOME.map(([y, r]) => [y * .68, r * .575]), { sz: .88 }), cheeks(.36, .27, .18, .22), sph([.232, .635, .1], .15, { mir: 1, k: .075 }), ell([.25, .055, .43], [.12, .05, .1], { mir: 1, k: .03 }), ...[-.09, 0, .09].map(d => sph([.25 + d, .045, .5 - abs(d) * .25], .046, { mir: 1, k: .03 })), ell([.42, .17, .3], [.075, .11, .085], { mir: 1, k: .05, bone: 'arm', rot: [10, 20, 14] })],
      { ...FACE, gloss: .45, paint: (x, y, z, c) => { c = tint(c, '#C3E29A', sstep(.35, .7, y) * .5); return tint(c, '#FCFBEA', sstep(.29, .2, hypot(x * .98, (y - .2) * 1.12)) * sstep(.18, .36, z) * .95); } }),
    part('#FFFCF3', [ell([0, .7, -.06], [.2, .09, .2], { k: 0 }), ell([.01, .775, -.06], [.155, .07, .15], { k: .045 }), ell([-.005, .845, -.055], [.1, .055, .1], { k: .04 }), cap([0, .88, -.05], [.03, .935, -.04], .042, .014, { k: .04 }), cap([.03, .72, .1], [.045, .655, .17], .06, .045, { k: .05 }), cap([-.07, .72, .09], [-.085, .675, .15], .05, .04, { k: .045 })], { gloss: .35, bone: 'top', ground: false, paint: (x, y, z, c, nx, ny) => tint(c, '#93BE63', sstep(.5, .72, soft(x * 24, y * 24, z * 24) + ny * .16) * sstep(.76, .84, y) * .8) }),
  ],
  // 5. 인절미 — 콩고물에 구른 네모 리트리버
  injeolmi: () => [
    part('#F0CB8C', [sup([0, .385, 0], [.505, .375, .455], 3.5), ell([0, .19, 0], [.545, .19, .49], { k: .2 }), box([0, -.13, 0], [2, .14, 2], .01, { op: 's', k: .09 }), paws(.35, .2, .4, .075), feet(.2, .41, .108), cap([.05, .2, -.42], [.16, .5, -.52], .1, .085, { k: .07, bone: 'tail' })], { ...FACE, gloss: .08, speck: .62, disp: (x, y, z) => (soft(x * 16, y * 16, z * 16) - .5) * .012 + (soft(x * 5, y * 5, z * 5) - .5) * .02, res: .85, paint: (x, y, z, c) => { const n = soft(x * 6 + 3, y * 6, z * 6); c = tint(c, '#FFF0D2', sstep(.5, .8, n) * .5); return tint(glow(c, y, '#DDA653', .5), '#E6B76C', sstep(.45, .2, n) * .28); } }),
    part('#FFF3DE', [ell([0, .315, .415], [.17, .115, .11], { k: 0 }), ell([.07, .3, .455], [.085, .07, .075], { mir: 1, k: .05 })], { ...MUZ, gloss: .14 }),
    part('#D3924A', [cap([.36, .67, .02], [.525, .5, .07], .095, .125, { mir: 1, k: .06, bone: 'ear' }), ell([.55, .4, .085], [.085, .15, .1], { mir: 1, k: .07, bone: 'ear', rot: [0, 0, 8] })], { gloss: .1, speck: .4, fuzz: .15, paint: (x, y, z, c) => tint(c, '#E9B977', sstep(.45, .7, y) * .7) }),
    nose(.372, .518, [.052, .037, .03]),
  ],
  // 6. 임자 — 식빵 굽는 자세의 까만 고양이
  sesame: () => { const body = [bun(.565, .715, .52), cheeks(.32, .24, .22, .22), cap([.245, .59, .0], [.335, .775, -.01], .15, .05, { mir: 1, k: .085, bone: 'ear' })]; return [
    part('#4E485E', [...body, ell([.16, .085, .47], [.105, .075, .1], { mir: 1, k: .03, c: '#FFF7EE' }), cap([-.1, .1, -.44], [-.5, .1, -.28], .085, .085, { k: .07, bone: 'tail' }), cap([-.5, .1, -.28], [-.6, .095, .08], .085, .08, { k: .06, bone: 'tail' }), cap([-.6, .095, .08], [-.47, .095, .37], .08, .062, { k: .06, bone: 'tail' })], { ...FACE, gloss: .28, speck: .22, sharp: 60, paint: (x, y, z, c) => tint(c, '#6A6380', sstep(.35, .7, y) * .45 * (z > .4 && y < .2 ? 0 : 1)) }),
    lining(body, [.314, .703], [.04, .078], 26, '#F294AE'), nose(.322, .518, [.03, .021, .018], '#FF9DB2'),
  ]; },
  // 7. 붕이 — 갓 구운 붕어빵. 꼬리 쪽을 한 입 먹혔다
  bungeo: () => [
    part('#EDAE58', [ell([.12, .37, 0], [.455, .355, .345], {}), ell([-.16, .39, 0], [.3, .24, .25], { k: .12 }), ell([.12, .12, 0], [.32, .11, .28], { k: .12 }), box([0, -.13, 0], [2, .14, 2], .01, { op: 's', k: .06 }), cap([-.42, .42, 0], [-.64, .65, 0], .1, .1, { k: .08, bone: 'tail' }), cap([-.42, .38, 0], [-.63, .155, 0], .1, .1, { k: .08, bone: 'tail' }), ell([-.53, .4, 0], [.11, .15, .095], { k: .06, bone: 'tail' }), sph([-.735, .41, .02], .11, { op: 's', k: .02 }), ...[-.06, .06, .18, .3].map((x, i) => sph([x, .69 - i * .012 - (i === 0 ? .03 : 0), 0], .068, { k: .05, bone: 'top' })), ell([.12, .2, .315], [.12, .055, .05], { rot: [0, 0, -26], k: .035, bone: 'armR' })],
      { ...FACE, gloss: .42, disp: (x, y, z) => (scales(x, y) - .45) * .02 * scaly(x, y) * sstep(.02, .1, abs(z)), res: 1.05,
        paint: (x, y, z, c, nx, ny, nz) => { const az = abs(nz); let k = sstep(.5, .05, az) * .55 + sstep(.6, .0, scales(x, y)) * scaly(x, y) * .5 * sstep(.2, .5, az); if (x < -.5) k += sstep(.3, .05, abs(sin(atan2(y - .4, -x - .22) * 7))) * .4; c = tint(c, '#FFD992', sstep(.36, .0, hypot(x - .2, y - .42)) * .6); return tint(c, '#A9601F', min(k, .8)); } }),
    part('#7E2B33', [ell([-.62, .41, .0], [.075, .085, .08], { k: 0, bone: 'tail' }), sph([-.655, .455, .045], .038, { k: .025, bone: 'tail' }), sph([-.665, .375, .045], .036, { k: .025, bone: 'tail' }), sph([-.65, .415, -.05], .036, { k: .025, bone: 'tail' })], { gloss: .85 }),
  ],
  // 8. 두쫀이 — 카카오 후드를 뒤집어쓴 두더지. 후드 안쪽은 피스타치오
  dujjon: () => { const hood = [bun(.565, .79, .52), cheeks(.33, .24, .16, .22)], hole = [ell([0, .385, .5], [.302, .252, .4])]; return [
    part('#FFEEDC', [patch(hood, [ell([0, .385, .4], [.335, .285, .5])], -.014)], { ...FACE, gloss: .28, ao: .7, cast: false, paint: (x, y, z, c) => tint(c, '#FFD9C2', sstep(.28, .15, y) * .6) }),
    part('#B2CF62', [rim(hood, hole, .034)], { gloss: .3, err: 2, ao: .75, cast: false, disp: (x, y, z) => (soft(x * 26, y * 26, z * 26) - .45) * .022, res: 1.1, paint: (x, y, z, c) => tint(tint(c, '#86A83E', soft(x * 18, y * 18, z * 18) * .6), '#F0E3A8', sstep(.55, .8, soft(x * 22 + 9, y * 22, z * 22)) * .8) }),
    part('#634030', [...hood, ell([0, .385, .5], [.302, .252, .4], { op: 's', k: .02 }), sph([.3, .7, -.02], .125, { mir: 1, k: .06, bone: 'ear' }), feet(.19, .41, .105)], { gloss: .05, speck: .6, paint: (x, y, z, c) => tint(tint(c, '#7E5542', soft(x * 7, y * 7, z * 7) * .7), '#4A2C1D', sstep(.2, 0, y) * .45) }),
    part('#B7D368', [ell([.303, .705, .092], [.068, .068, .03], { mir: 1, k: 0, bone: 'ear' })], { gloss: .2, bone: null, ground: false }),
    part('#FFB3A6', [ell([.345, .19, .43], [.07, .085, .06], { mir: 1, k: 0, bone: 'arm', rot: [16, 24, 14] }), ...[-.038, 0, .038].map(d => sph([.345 + d, .115, .465 - abs(d) * .3], .026, { mir: 1, k: .022, bone: 'arm' }))], { gloss: .3, ground: false }),
    nose(.342, .503, [.044, .033, .03], '#FF8C93'),
  ]; },
  // 9. 머랭이 — 딸기 롤케이크를 등에 진 달팽이
  meringue: () => [
    part('#FFEBDA', [rev([0, 0, .2], DOME.map(([y, r]) => [y * .5, r * .36]), { sz: .84 }), cheeks(.2, .19, .34, .15, .12), ell([0, .075, -.12], [.36, .085, .56], { k: .12 }), cap([0, .06, -.55], [0, .05, -.75], .08, .03, { k: .08 }), box([0, -.13, 0], [2, .14, 2], .01, { op: 's', k: .05 }), cap([.13, .42, .22], [.18, .6, .24], .04, .032, { mir: 1, k: .05, bone: 'ear' }), sph([.185, .625, .245], .06, { mir: 1, k: .03, bone: 'ear' }), ell([.25, .12, .46], [.05, .06, .05], { mir: 1, k: .035, bone: 'arm' })], { ...FACE, gloss: .5, paint: (x, y, z, c) => tint(glow(c, y, '#FFCDB6', .55, .22), '#FFB7C6', sstep(.58, .66, y) * .8) }),
    part('#F6D9A8', [cyl([0, .57, -.2], .46, .25, .1, { rot: [90, 0, 0] })], { gloss: .1, bone: 'top', disp: (x, y, z) => (soft(x * 24, y * 24, z * 24) - .5) * .008, paint: (x, y, z, c, nx, ny, nz) => tint(tint(c, '#D99B53', sstep(.38, .46, hypot(x, y - .57)) * .75 * (1 - abs(nz) * .6)), '#FFF3D8', soft(x * 18, y * 18, z * 18) * .35) }),
    part('#FF8FA8', [spiral([0, .57, -.16], .05, .128, .03, .235, 2.75, { rot: [0, 0, 25] })], { gloss: .5, bone: 'top', err: 3, ground: false, cast: false, ao: .8 }),
    part('#FFFFFF', [...[[-.1, .1], [.06, .14], [.2, .06]].map(([x, d], i) => ell([x + .02, 1.04 - abs(x) * .22, -.18 + (i - 1) * .02], [.12, .06, .15], { k: .05 }))], { gloss: .45, bone: 'top', ground: false, ao: .75 }),
    part('#FF4F68', [ell([.05, 1.13, -.15], [.085, .1, .085], { rot: [0, 0, -14] })], { gloss: .95, speck: .3, bone: 'top', ground: false }), part('#5DBB78', leafy(4, 1.225, .035, .05, .024, { z: -.15, tilt: 20 }).map(q => ({ ...q, f: ((g) => (x, y, z) => g(x - .075, y, z))(q.f), p: [q.p[0] + .075, q.p[1], q.p[2]] })), { gloss: .5, bone: 'top', ground: false }),
  ],
  // 10. 찹쌀이 — 볼이 빵빵한 과일찹쌀떡 햄스터. 속에 딸기가 비친다
  chapssal: () => [
    part('#FFF3EE', [bun(.51, .745, .47), sph([.33, .275, .2], .245, { mir: 1, k: .13 }), sph([.268, .655, .0], .105, { mir: 1, k: .05, bone: 'ear' }), ell([.13, .215, .48], [.062, .07, .055], { mir: 1, k: .035, bone: 'arm', rot: [20, -20, -20] }), feet(.18, .4, .09)],
      { ...FACE, gloss: .3, paint: (x, y, z, c, nx, ny, nz) => { const r = hypot(x, (y - .6) * 1.05, z - .05); c = tint(c, '#FF7C93', sstep(.36, .12, r) * sstep(.5, .66, y) * .85); c = glow(c, y, '#FFD6CF', .5); return tint(c, '#FFAFBE', sstep(.075, .03, hypot(abs(x) - .272, y - .665)) * sstep(.2, .6, nz) * .9); } }),
    part('#FF4560', [ell([0, .175, .565], [.082, .085, .075], {}), ell([0, .12, .56], [.045, .05, .045], { k: .05 })], { gloss: .9, speck: .35, ground: false, solid: 1 }), part('#5DBB78', leafy(4, .25, .03, .045, .02, { z: .56, tilt: 10 }), { gloss: .5, ground: false }),
    part('#5DBB78', [ell([0, .75, -.0], [.05, .026, .05], { k: .02 }), ...leafy(4, .752, .08, .075, .034, { tilt: 20, a0: .4 }), cap([0, .76, 0], [-.02, .84, -.01], .017, .014, { k: .015 })], { gloss: .5, bone: 'top', ground: false, paint: (x, y, z, c) => tint(c, '#93D98A', sstep(.75, .8, y) * .6) }),
  ],
  // 11. 깐루 — 망고와 자몽을 이고 있는 병아리
  kanlu: () => [
    part('#FFD45C', [egg(.485, .8, .46), cheeks(.27, .24, .2, .2), ell([.462, .35, .04], [.07, .15, .13], { mir: 1, k: .05, bone: 'ear', rot: [0, 0, 24] }), cap([0, .28, -.4], [0, .42, -.54], .09, .035, { k: .07, bone: 'tail' }), cap([.05, .26, -.4], [.09, .38, -.54], .07, .03, { mir: 1, k: .05, bone: 'tail' })], { ...FACE, gloss: .3, fuzz: .18, paint: (x, y, z, c) => tint(tint(c, '#FFF3BE', sstep(.38, .14, y) * .8), '#FFC03E', sstep(.55, .8, y) * .5) }),
    part('#FF8E32', [ell([0, .378, .462], [.082, .038, .075], { k: .02 }), ell([0, .352, .452], [.055, .028, .055], { k: .012 }), ...[-.05, 0, .05].map(d => cap([.15, .03, .36], [.15 + d, .022, .47 - abs(d) * .4], .03, .026, { mir: 1, k: .025 }))], { gloss: .6, cast: false, ao: .75 }),
    part('#FFFDF2', [ell([0, .775, .0], [.26, .06, .245], {}), ell([.12, .795, .08], [.12, .055, .11], { k: .06 }), ell([-.13, .79, .05], [.12, .055, .12], { k: .06 }), cap([.2, .76, .12], [.235, .67, .15], .04, .032, { k: .05 }), cap([-.12, .76, .2], [-.13, .69, .235], .038, .03, { k: .05 })], { gloss: .65, bone: 'top', ground: false, cast: false, ao: .78 }),
    part('#FFA62E', [box([-.075, .87, .06], [.062, .055, .06], .024, { rot: [12, 24, 10] }), box([.095, .862, -.05], [.056, .05, .055], .022, { rot: [-8, 40, -12] })], { gloss: .9, bone: 'top', ground: false, ao: .7 }),
    part('#FF6F7F', [ell([.09, .875, .11], [.085, .038, .042], { rot: [0, 24, 22] }), ell([-.02, .925, -.02], [.075, .034, .04], { rot: [0, -40, -8] })], { gloss: .85, bone: 'top', ground: false, ao: .7 }),
    part('#FFFFFF', [[.02, .855, .16], [.19, .84, .04], [-.17, .845, -.05], [-.17, .845, .13], [.0, .85, -.14]].map(p => sph(p, .031)), { gloss: 1, bone: 'top', ground: false, ao: .85, cast: false }),
  ],
  // 12. 소금이 — 소금빵을 등에 진 거북이
  sogeum: () => { const bread = [ell([0, .4, -.12], [.565, .37, .42], {}), ell([0, .3, -.12], [.64, .17, .24], { k: .14 }), box([0, .0, 0], [2, .14, 2], .02, { op: 's', k: .07 })], ridge = (x, y, z) => { const a = clamp(atan2(y - .16, x) / PI), t = abs(sin((a * 5 + .5) * PI)); return (Math.pow(t, .55) - .72) * .062 * sstep(.14, .3, y); }, top = field(bread, ridge); return [
    part('#AFDB92', [rev([0, 0, .26], DOME.map(([y, r]) => [y * .54, r * .355]), { sz: .86 }), cheeks(.2, .19, .36, .15, .12), ell([0, .1, -.05], [.42, .1, .4], { k: .1 }), box([0, -.13, 0], [2, .14, 2], .01, { op: 's', k: .05 }), ell([.36, .08, .33], [.13, .078, .12], { mir: 1, k: .05, bone: 'arm', rot: [0, 30, 0] }), ell([.36, .075, -.3], [.12, .07, .12], { mir: 1, k: .05 }), cap([0, .1, -.42], [0, .15, -.6], .055, .025, { k: .04, bone: 'tail' })], { ...FACE, gloss: .4, paint: (x, y, z, c) => tint(glow(c, y, '#EDF7C8', .7, .22), '#C9EBA4', sstep(.3, .5, y) * .5) }),
    part('#E6A54E', bread,
      { gloss: .55, bone: 'top', err: 1.8, disp: ridge,
        paint: (x, y, z, c) => { const a = clamp(atan2(y - .16, x) / PI), t = abs(sin((a * 5 + .5) * PI)); c = tint(c, '#FFE7AE', sstep(.62, .1, t) * .8 * sstep(.14, .3, y)); c = tint(c, '#BE702A', sstep(.4, .74, y) * .4 * t); return tint(c, '#FFEBBE', sstep(.3, .16, y) * .7); } }),
    part('#FFFFFF', [[-.12, .08], [.05, -.02], [.2, .1], [-.27, .0], [-.02, .17], [.13, -.2], [.33, .04], [-.4, .1], [-.16, -.16], [.26, -.1], [-.33, .17]].map(([x, z], i) => box([x, drop(top, x, z - .12) + .008, z - .12], [.02, .017, .02], .005, { rot: [i * 40, i * 63, i * 25] })), { gloss: .9, bone: 'top', err: 3, ground: false, cast: false, ao: .9, solid: 1 }),
  ]; },
  // 13. 귤바 — 귤을 얹은 카피바라. 세상 느긋함
  gyulba: () => [
    part('#C6936A', [sup([0, .39, 0], [.47, .37, .45], 2.9), ell([0, .19, 0], [.53, .19, .49], { k: .2 }), box([0, -.13, 0], [2, .14, 2], .01, { op: 's', k: .09 }), ell([.27, .71, -.04], [.08, .085, .06], { mir: 1, k: .05, bone: 'ear', c: '#A8754E' }), ell([.31, .13, .43], [.08, .1, .08], { mir: 1, k: .04, bone: 'arm', c: '#A0704B' }), feet(.17, .43, .1, '#A0704B', .045)], { ...FACE, gloss: .1, fuzz: .32, paint: (x, y, z, c) => tint(glow(c, y, '#A9744C', .5), '#DDAE84', sstep(.45, .75, y) * .45) }),
    part('#DDB38C', [sup([0, .345, .41], [.235, .165, .19], 2.7), ell([.1, .275, .52], [.12, .08, .08], { mir: 1, k: .06 })], { ...MUZ, gloss: .16, fuzz: .15, paint: (x, y, z, c) => tint(c, '#C4946C', sstep(.38, .5, y) * .5) }),
    part('#54342A', [ell([.075, .418, .594], [.026, .02, .016], { mir: 1 })], { gloss: .5, ground: false }),
    part('#FF9A2B', [ell([0, .865, .02], [.165, .135, .165], {}), ell([0, 1.03, .02], [.05, .05, .05], { op: 's', k: .06 })], { gloss: .55, bone: 'top', ground: false, disp: (x, y, z) => -max(0, soft(x * 70, y * 70, z * 70) - .62) * .012, paint: (x, y, z, c) => tint(tint(c, '#FFC04A', sstep(.86, 1, y) * .6), '#F47A1E', sstep(.84, .74, y) * .5) }),
    part('#57B06A', [ell([.075, 1.03, .02], [.095, .018, .045], { rot: [0, 20, 20] }), cap([0, .975, .02], [-.005, 1.04, .02], .017, .014, { k: .01 })], { gloss: .6, bone: 'top', ground: false }),
  ],
  // 14. 우유 — 배를 깔고 누운 우유 물범
  uyu: () => [
    part('#FBFCFF', [rev([0, 0, .1], DOME.map(([y, r]) => [y * .62, r * .52]), { sz: .92 }), ell([0, .18, -.26], [.38, .19, .48], { k: .18 }), cap([0, .11, -.6], [0, .1, -.78], .14, .08, { k: .12 }), cheeks(.32, .22, .3, .2, .16), ell([.5, .085, .22], [.2, .055, .12], { mir: 1, k: .07, bone: 'arm', rot: [0, -24, -12] }), ell([.13, .12, -.86], [.1, .045, .16], { mir: 1, k: .06, bone: 'tail', rot: [16, 26, 0] }), box([0, -.13, 0], [2, .14, 2], .01, { op: 's', k: .05 })], { ...FACE, gloss: .5, speck: .06, paint: (x, y, z, c) => tint(c, '#DDE8F8', sstep(.3, .02, y) * .75) }),
    part('#FFFFFF', [ell([.056, .27, .592], [.072, .052, .045], { mir: 1, k: .03 })], { ...MUZ, gloss: .3 }), nose(.312, .622, [.038, .027, .024]),
    part('#5B4A55', [...[0, 1].map(i => sph([.075 + i * .03, .275 - i * .018, .638 - i * .012], .0065, { mir: 1, k: 0 }))], { gloss: .3, ground: false, solid: 1, res: .7 }),
    part('#5FBAF3', [cyl([.02, .65, .06], .125, .05, .028, { rot: [6, 0, -8] }), cyl([.014, .607, .06], .16, .022, .016, { rot: [6, 0, -8], k: .012 })], { gloss: .6, bone: 'top', ground: false, disp: (x, y, z) => y > .625 && y < .69 ? max(0, cos(atan2(z - .06, x - .02) * 16)) * .007 : 0, res: .9 }),
    part('#FFFFFF', [ell([.026, .7, .062], [.08, .008, .08], { rot: [6, 0, -8] })], { gloss: .4, bone: 'top', ground: false, res: .8, ao: .95 }),
  ],
  // 15. 솜솜 — 막대에서 막 떼어 낸 솜사탕 양
  somsom: () => [
    part('#FFD3EA', [ell([0, .43, -.02], [.4, .37, .36], {}), ...ring(9, (a, i) => sph([sin(a) * .4, .27 + (i % 2) * .07, cos(a) * .29 - .09], .15 + (i % 3) * .015, { k: .05 }), .35), ...ring(7, (a, i) => sph([sin(a) * .33, .56 + (i % 2) * .05, cos(a) * .26 - .05], .15, { k: .05 })), ...ring(4, (a) => sph([sin(a) * .15, .72, cos(a) * .13 - .02], .135, { k: .05 }), .5), sph([.02, .8, 0], .1, { k: .05 }), box([0, -.05, 0], [2, .14, 2], .01, { op: 's', k: .05 })],
      { gloss: .02, fuzz: 1, err: 1.5, disp: (x, y, z) => (soft(x * 11, y * 11, z * 11) - .5) * .03 + sin(y * 26 + atan2(z, x) * 3) * .006, res: .95, paint: (x, y, z, c) => { const k = sstep(-.34, .34, x * .62 + (y - .42) + (soft(x * 4, y * 4, z * 4) - .5) * .3); return mixc(mixc([.7, .83, 1], [.86, .8, 1], sstep(0, .5, k)), [1, .79, .9], sstep(.4, 1, k)); } }),
    part('#FFF1E4', [ell([0, .378, .262], [.278, .232, .222], {}), ell([.33, .43, .22], [.115, .055, .06], { mir: 1, k: .05, bone: 'ear', rot: [0, -20, -20] })], { ...FACE, gloss: .28, paint: (x, y, z, c, nx, ny, nz) => tint(c, '#FFB4C6', sstep(.31, .37, abs(x)) * sstep(.1, .5, nz) * .8) }),
    part('#FFE3EE', [sph([.0, .585, .345], .088, {}), sph([.13, .572, .325], .082, { k: .025 }), sph([-.13, .572, .325], .082, { k: .025 }), sph([.232, .515, .29], .068, { k: .025 }), sph([-.232, .515, .29], .068, { k: .025 })], { gloss: .02, fuzz: 1, disp: (x, y, z) => (soft(x * 14, y * 14, z * 14) - .5) * .022, ground: false }),
    part('#8E6A78', [ell([.16, .05, .24], [.075, .06, .085], { mir: 1 }), ell([.17, .05, -.18], [.07, .055, .08], { mir: 1 })], { gloss: .3 }),
  ],
  // 16. 포포 — 포도젤리 문어. 다리 끝이 돌돌 말렸다
  popo: () => [
    part('#B793FF', [rev([0, 0, 0], [[.12, 0], [.12, .3], [.16, .4], [.27, .47], [.42, .492], [.56, .455], [.68, .36], [.765, .2], [.79, 0]], { sz: .92 }), cheeks(.3, .33, .2, .18, .14), ...ring(8, (a) => cap([sin(a) * .27, .19, cos(a) * .25], [sin(a) * .47, .085, cos(a) * .44], .125, .092, { k: .07 }), PI / 8), ...ring(8, (a) => cap([sin(a) * .47, .085, cos(a) * .44], [sin(a + .16) * .585, .125, cos(a + .16) * .545], .088, .05, { k: .04 }), PI / 8)], { ...FACE, gloss: .9, paint: (x, y, z, c) => tint(tint(c, '#CFAEFF', sstep(.2, .06, y) * .6), '#9C7CF6', sstep(.4, .8, y) * .6) }),
    part('#8FBF5A', [cap([0, .775, 0], [.015, .88, -.01], .03, .026, { k: .02 }), cap([.015, .88, -.01], [.09, .91, -.02], .026, .024, { k: .02 }), ell([-.09, .82, .03], [.12, .018, .08], { rot: [10, 24, -16], k: .015 })], { gloss: .5, bone: 'top', ground: false, opaque: 1 }),
  ],
  // 17. 소다 — 소다젤리 고래. 물줄기까지 젤리
  soda: () => [
    part('#6CC6F7', [rev([0, 0, .04], DOME.map(([y, r]) => [y * .68, r * .56]), { sz: .94 }), cap([0, .24, -.36], [0, .42, -.66], .2, .085, { k: .16, bone: 'tail' }), ell([.17, .53, -.74], [.18, .055, .11], { mir: 1, k: .06, bone: 'tail', rot: [0, 28, 24] }), ell([.56, .14, .14], [.17, .055, .115], { mir: 1, k: .07, bone: 'arm', rot: [0, -16, -26] })], { ...FACE, gloss: .9, paint: (x, y, z, c) => tint(tint(c, '#F2FBFF', sstep(.25, .1, y - z * .12) * .9), '#49AEEF', sstep(.35, .66, y) * .5) }),
    part('#CFEFFF', [cap([0, .66, -.03], [0, .8, -.03], .036, .042, { k: .03 }), cap([0, .8, -.03], [.115, .86, -.03], .042, .05, { mir: 1, k: .04 }), sph([.15, .825, -.03], .05, { mir: 1, k: .04 }), sph([.06, .955, -.01], .034), sph([-.09, .985, -.04], .024)], { gloss: 1, bone: 'top', ground: false }),
  ],
  // 18. 밤이 — 윤기 나는 밤 모자를 쓴 곰
  bami: () => [
    part('#D9A777', [bun(.54, .78, .5), cheeks(.32, .25, .2, .21), sph([.4, .6, -.02], .125, { mir: 1, k: .05, bone: 'ear' }), paws(.34, .21, .39, .078), feet(.195, .4, .108)], { ...FACE, gloss: .12, fuzz: .3, paint: (x, y, z, c, nx, ny, nz) => { c = tint(glow(c, y, '#B9804E', .5), '#FFF0D8', sstep(.27, .14, hypot(x * .85, (y - .14) * 1.1)) * sstep(.2, .36, z) * .75); return tint(c, '#FFC9A6', sstep(.085, .04, hypot(abs(x) - .405, y - .61)) * sstep(.2, .6, nz) * .9); } }),
    part('#6B3419', [rev([0, 0, 0], [[.5, 0], [.5, .36], [.525, .435], [.58, .435], [.68, .37], [.78, .245], [.86, .115], [.93, .04], [.985, .018], [1.0, 0]], { sz: .94 })], { gloss: 1, ground: false, paint: (x, y, z, c) => { const a = atan2(x, z); c = tint(c, '#9A5229', sstep(.3, .9, soft(a * 9, y * 2.5, 1)) * .55); return tint(c, '#D9A870', sstep(.565, .53, y) * .85); } }),
    part('#FFF2DF', [ell([0, .3, .452], [.13, .088, .08], {})], { ...MUZ, gloss: .16 }), nose(.336, .53, [.044, .031, .027]),
  ],
  // 19. 호빵이 — 정수리에 주름이 모인 호빵 판다
  hobbang: () => { const body = [bun(.555, .765, .51), cheeks(.32, .24, .2, .21)], fold = (x, z) => { const r = hypot(x, z), a = atan2(x, z); return abs(sin(a * 4 + r * 9)); }; return [
    part('#FFF9F0', body, { ...FACE, gloss: .22, disp: (x, y, z) => { const r = hypot(x, z); return y > .5 ? (fold(x, z) - .55) * .035 * sstep(.3, .12, r) * sstep(.0, .04, r) - .04 * sstep(.05, 0, r) : 0; }, paint: (x, y, z, c) => tint(glow(c, y, '#FFE0C8', .55), '#F0D3B4', y > .5 ? sstep(.5, 0, fold(x, z)) * sstep(.3, .1, hypot(x, z)) * .6 : 0) }),
    part('#6B5866', [patch(body, [ell([.202, .412, .4], [.105, .135, .3], { rot: [0, 0, 30] })], .012, { mir: 1 })], { face: true, gloss: .2, ground: false, cast: false, ao: .85, res: 1.2 }),
    part('#54424E', [sph([.31, .67, -.02], .13, { mir: 1, k: .02, bone: 'ear' }), ell([.47, .15, .32], [.095, .135, .1], { mir: 1, k: .02, bone: 'arm', rot: [10, 26, 26] }), feet(.2, .45, .118)], { gloss: .22, fuzz: .12 }),
    part('#FF7383', [band(body, .222, .056), sph([.2, .212, .53], .068, { k: .03 }), box([.25, .11, .555], [.058, .098, .03], .028, { rot: [-8, 24, 10], k: .03 }), box([.148, .105, .57], [.053, .09, .029], .026, { rot: [-8, 14, -10], k: .03 })], { gloss: .06, fuzz: .5, err: 2.5, ground: false, cast: false, ao: .72, disp: (x, y, z) => sin(atan2(x, z) * 46 + (y - .222) * 30) * .0055, res: 1.05 }),
  ]; },
  // 20. 별이 — 뾰족한 데가 하나도 없는 별사탕
  byeol: () => [
    part('#FFDB66', [ell([0, .43, 0], [.35, .33, .3], {}), cap([0, .5, 0], [0, .84, 0], .2, .1, { k: .13, bone: 'top' }), cap([.12, .5, 0], [.46, .575, 0], .19, .1, { mir: 1, k: .13, bone: 'arm' }), cap([.1, .32, 0], [.29, .1, .02], .2, .115, { mir: 1, k: .13 }), cheeks(.18, .36, .16, .17, .16), box([0, -.12, 0], [2, .13, 2], .01, { op: 's', k: .03 })], { ...FACE, gloss: .8, speck: .16, paint: (x, y, z, c) => { const r = hypot(x, y - .44); return tint(tint(c, '#FF9FBE', sstep(.32, .52, r) * .85), '#FFF4C2', sstep(.36, .08, r) * .65); } }),
  ],
  // 21. 구마 — 껍질을 까다 만 군고구마 닥스훈트
  guma: () => [
    part('#FFCB5E', [egg(.42, .89, .4), cheeks(.23, .43, .2, .17, .15), ell([0, .42, .37], [.13, .095, .1], { k: .07 })], { ...FACE, gloss: .55, paint: (x, y, z, c) => tint(tint(c, '#FFE79C', sstep(.5, .85, y) * .6), '#F0A030', sstep(.7, .85, soft(x * 7, y * 5, z * 7)) * .4) }),
    part('#8A4468', [egg(.468, .93, .448), box([0, .885, 0], [2, .5, 2], .02, { op: 's', k: .025 }), ...ring(7, (a, i) => sph([sin(a) * .47, .41 + (i % 2) * .05, cos(a) * .45], .085 + (i % 3) * .02, { op: 's', k: .045 }), .3), feet(.17, .37, .1), cap([0, .16, -.38], [.03, .34, -.54], .07, .045, { k: .05, bone: 'tail' })], { gloss: .16, disp: (x, y, z) => (soft(x * 9, y * 14, z * 9) - .5) * .016, paint: (x, y, z, c) => tint(tint(c, '#5E2A48', soft(x * 8, y * 13, z * 8) * .75), '#C77BA0', sstep(.3, .42, y) * .45) }),
    part('#E8B25A', [ell([-.33, .3, .36], [.075, .11, .035], { rot: [30, -44, 14] }), ell([.4, .33, .22], [.06, .1, .035], { rot: [20, 60, -14] })], { gloss: .3, ground: false, paint: (x, y, z, c, nx, ny, nz) => tint(c, '#8A4468', sstep(.1, .5, nz * .6 + abs(nx) * .5) * .9) }),
    part('#A9652F', [cap([.27, .74, .02], [.415, .58, .06], .085, .115, { mir: 1, k: .05, bone: 'ear' }), ell([.45, .47, .075], [.08, .15, .095], { mir: 1, k: .06, bone: 'ear', rot: [0, 0, 6] })], { gloss: .2, fuzz: .15, paint: (x, y, z, c) => tint(c, '#C98246', sstep(.5, .74, y) * .6) }),
    nose(.468, .468, [.05, .037, .032]),
  ],
  // 22. 도도 — 딸기 도넛을 쓴 다람쥐
  dodo: () => { const body = [bun(.525, .765, .485), cheeks(.31, .25, .2, .21), cap([.3, .6, -.02], [.385, .745, -.03], .12, .062, { mir: 1, k: .06, bone: 'ear' }), cap([.385, .745, -.03], [.42, .82, -.04], .058, .02, { mir: 1, k: .05, bone: 'ear' })]; return [
    part('#EBA56C', [...body, paws(.24, .2, .43, .062), feet(.185, .4, .1)], { ...FACE, gloss: .14, fuzz: .22, paint: (x, y, z, c) => tint(c, '#FFF4E2', sstep(.35, .27, hypot(x * .92, (y - .2) * 1.05)) * sstep(.12, .3, z) * .95) }),
    lining(body, [.368, .705], [.04, .072], 30, '#FFD2AC', { fuzz: .2 }),
    part('#D3834A', [cap([.12, .14, -.38], [.4, .3, -.46], .13, .19, { k: .1, bone: 'tail' }), sph([.52, .55, -.42], .21, { k: .14, bone: 'tail' }), sph([.42, .82, -.38], .17, { k: .1, bone: 'tail' }), sph([.24, .84, -.36], .1, { k: .08, bone: 'tail' })], { gloss: .04, fuzz: .7, err: 2, disp: (x, y, z) => (soft(x * 12, y * 12, z * 12) - .5) * .02, paint: (x, y, z, c) => tint(tint(c, '#FFE6C4', sstep(.62, .95, y) * .8), '#A8623A', sstep(.09, .03, abs(hypot(x - .3, y - .62) - .2)) * .5) }),
    part('#EDBB7E', [tor([.01, .765, .03], .175, .098, { rot: [14, 0, -5] })], { gloss: .25, bone: 'top', ground: false }),
    part('#FF93B5', [tor([.01, .79, .036], .175, .1, { rot: [14, 0, -5] }), ...[[.3, .245, .056], [1.5, .26, .046], [2.6, .245, .05], [-.7, .255, .056], [-1.9, .255, .046]].map(([a, r, q]) => sph([sin(a) * r + .01, .752 - cos(a) * .05, cos(a) * r + .036], q, { k: .05 }))], { gloss: .8, err: 1.4, bone: 'top', ground: false, ao: .5 }),
    ...['#FFFFFF', '#FFE16B', '#8FD8FF', '#A9E8B0'].map((c, k) => part(c, ring(5, (a, i) => { const r = .175 + (hash(i, k) - .5) * .11, b = a + k * .32 + hash(k, i) * .3, y = .79 + Math.sqrt(max(0, .01 - (r - .175) ** 2)) - cos(b) * r * .24 - sin(b) * r * .09, t = hash(i + 3, k) * PI; return cap([sin(b) * r + .01 - cos(t) * .018, y, cos(b) * r + .036 - sin(t) * .018], [sin(b) * r + .01 + cos(t) * .018, y, cos(b) * r + .036 + sin(t) * .018], .0095, .0095); }), { gloss: .6, bone: 'top', ground: false, solid: 1, err: 2.5, ao: .85, cast: false })),
  ]; },
  // 23. 빙수 — 눈꽃 얼음을 이고 있는 펭귄
  bingsu: () => { const body = [egg(.5, .82, .465), cheeks(.27, .25, .2, .2)]; return [
    part('#6B92D6', [...body, cap([.43, .42, .02], [.565, .2, .06], .08, .065, { mir: 1, k: .05, bone: 'arm' }), cap([0, .12, -.42], [0, .16, -.54], .08, .035, { k: .06 })], { ...FACE, gloss: .5, paint: (x, y, z, c) => tint(glow(c, y, '#4E74BC', .5), '#93B6EE', sstep(.4, .8, y) * .5) }),
    part('#FFFEFB', [patch(body, [fan(.44, .185, .46, .345), fan(.2, .275, .84, 0, { k: .05 })], .012)], { ...FACE, gloss: .34, res: 2, cast: false, ao: .5, paint: (x, y, z, c) => glow(c, y, '#E4ECFB', .7, .25) }),
    part('#FFAE35', [ell([0, .395, .462], [.062, .034, .062], {}), ell([0, .372, .454], [.042, .024, .045], { k: .012 }), ...[-.055, 0, .055].map(d => cap([.16, .03, .36], [.16 + d, .025, .49 - abs(d) * .4], .036, .032, { mir: 1, k: .03 }))], { gloss: .6, cast: false, ao: .75 }),
    part('#FCFEFF', [ell([0, .8, -.01], [.325, .085, .305], {}), ell([0, .875, -.01], [.24, .1, .225], { k: .06 }), ell([.01, .955, -.01], [.13, .07, .125], { k: .06 }), ...ring(6, (a, i) => sph([sin(a) * .29, .765, cos(a) * .27 - .01], .06 + (i % 2) * .015, { k: .04 }))], { gloss: .1, fuzz: .55, bone: 'top', err: 2.5, ground: false, ao: .6, disp: (x, y, z) => (soft(x * 20, y * 20, z * 20) - .5) * .016 + (soft(x * 44, y * 44, z * 44) - .5) * .006, paint: (x, y, z, c) => tint(c, '#D6EAFF', soft(x * 9, y * 9, z * 9) * .5) }),
    part('#7E2E3B', [ell([-.13, .925, .12], [.065, .042, .05]), ell([-.05, .945, .145], [.06, .04, .046], { k: .015 }), ell([-.1, .975, .085], [.056, .036, .05], { k: .015 }), ell([-.02, .985, .1], [.05, .034, .044], { k: .015 })], { gloss: .85, bone: 'top', ground: false }),
    part('#FFF6F8', [box([.12, .945, .1], [.045, .04, .045], .02, { rot: [10, 30, 14] }), box([.17, .895, .15], [.042, .038, .042], .02, { rot: [-10, 50, -8] })], { gloss: .3, bone: 'top', ground: false }), part('#FF4560', [sph([.04, 1.065, .0], .062)], { gloss: 1, bone: 'top', ground: false }),
  ]; },
  // ─── 시크릿 ───
  // 24. 달토 — 오로라빛 달떡 토끼
  moonbunny: () => [
    part('#F1EAFF', [bun(.53, .785, .49), cheeks(.31, .26, .2, .21), ell([.185, .93, -.04], [.105, .29, .085], { mir: 1, k: .08, bone: 'ear', rot: [0, 0, -12] }), paws(.33, .21, .39, .068), feet(.185, .4, .098), sph([0, .2, -.47], .13, { k: .05, bone: 'tail' })], { ...FACE, gloss: .85 }),
    part('#FFC2E0', [ell([.188, .93, .028], [.055, .205, .03], { mir: 1, bone: 'ear', rot: [0, 0, -12] })], { gloss: .4, cast: false, ao: .9 }),
    part('#FFE27E', [ell([0, .615, .395], [.088, .088, .045], { rot: [-32, 0, 0] }), ell([.042, .64, .4], [.07, .07, .3], { op: 's', k: .012, rot: [-32, 0, 0] })], { gloss: .95, ground: false, glow: .4, ao: .85, cast: false }),
    part('#FFEFA8', [[.115, .665, .36, .02], [-.105, .655, .37, .016], [.0, .755, .27, .014]].map(([x, y, z, r]) => sph([x, y, z], r)), { gloss: .9, glow: .6, ground: false, res: .8, solid: 1 }),
  ],
  // 25. 말랭이 — 정수리만 살짝 구운 마시멜로 유령
  mallang: () => [
    part('#FFFCF8', [rev([0, 0, 0], [[.05, 0], [.05, .3], [.09, .42], [.2, .475], [.36, .472], [.52, .455], [.66, .415], [.77, .33], [.835, .19], [.85, 0]], { sz: .92, n: 2.2 }), ...ring(7, (a) => ell([sin(a) * .36, .095, cos(a) * .33], [.13, .1, .13], { k: .05, bone: 'tail' }), .22), box([0, -.1, 0], [2, .11, 2], .01, { op: 's', k: .02 }), cap([.42, .36, .14], [.545, .425, .23], .085, .068, { mir: 1, k: .07, bone: 'arm' })],
      { ...FACE, gloss: .16, paint: (x, y, z, c) => { const n = soft(x * 6, y * 6, z * 6), k = sstep(.62, .84, y + (n - .5) * .14); c = tint(c, '#F6CD92', k * .85); c = tint(c, '#C98945', sstep(.76, .9, y + (n - .5) * .2) * .75); return tint(c, '#EFE3FF', sstep(.4, .02, y) * .55); } }),
  ],
  // 26. 하트모찌 — 편지와 함께 오는 특별한 친구
  heart: () => [
    part('#FF9DBC', [ell([.205, .585, 0], [.262, .25, .3], { mir: 1, rot: [0, 0, -34], k: .03 }), ell([0, .4, .02], [.345, .25, .335], { k: .12 }), ell([0, .185, .01], [.2, .185, .245], { k: .16 }), ell([0, .98, 0], [.075, .27, .6], { op: 's', k: .11 }), cheeks(.24, .335, .17, .16, .14), box([0, -.12, 0], [2, .13, 2], .01, { op: 's', k: .05 }), cap([.36, .36, .16], [.475, .33, .27], .075, .062, { mir: 1, k: .06, bone: 'arm' }), feet(.125, .2, .098)], { ...FACE, gloss: .95, paint: (x, y, z, c) => tint(tint(c, '#FFD0E0', sstep(.25, .05, y) * .7), '#FF7EA8', sstep(.45, .8, y) * .55) }),
    part('#FFFFFF', [ell([.335, .845, .13], [.1, .066, .046], { rot: [0, 10, 14] }), ell([.155, .885, .13], [.1, .066, .046], { rot: [0, 10, -34] }), sph([.248, .858, .155], .042, { k: .012 }), cap([.262, .835, .165], [.33, .75, .235], .024, .031, { k: .02 }), cap([.24, .835, .165], [.21, .74, .245], .024, .031, { k: .02 })], { gloss: .45, bone: 'top', ground: false, opaque: 1, paint: (x, y, z, c, nx, ny, nz) => tint(c, '#FFDCE8', sstep(.075, .03, hypot(x - .248, y - .858)) * .8) }),
  ],
};
// 가구는 필요할 때만 읽는다. 돌려주는 것: 가구 정보(이름표, 크기, 눌러 펴기)
let furn = null; export const friendParts = (id) => F[id]();
export async function loadProps() { const [a, b] = await Promise.all([import('./props.js'), import('./furniture.js')]); furn = b.furnitureParts; return a.PROPS; }
export const partsOf = (kind, id) => kind === 'f' ? F[id]() : furn(id);
