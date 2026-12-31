// 친구들의 생김새. 디저트 + 동물 = 말랑한 친구.
// 단위: 몸통 반지름 약 0.5, 바닥 y=0, 앞쪽 +z
import { sph, ell, sup, cap, box, cyl, tor, spiral, mixc, rgb, sstep } from './sdf.js';
import { EYE, MOUTH } from './face.js';

const part = (c, prims, o = {}) => ({ c, prims, ...o });
const FACE = { face: true };

// 찹쌀떡 몸통: 아래로 갈수록 푹 퍼진다
const body = (w = .52, h = .4, d = .46, n = 2.2, y = h) => [
  sup([0, y + .02, 0], [w * .95, h, d * .95], Math.min(n, 2.06)), ell([0, .49, 0], [w * .8, .33, d * .82], { k: .14 }), ell([0, .225, .01], [w * 1.04, .215, d * 1.03], { k: .13 }), box([0, -.13, 0], [2, .14, 2], .01, { op: 's', k: .12 }),
];
const feet = (x = .21, z = .35, r = .1, c) => ell([x, .055, z], [r, .065, r * 1.15], { mir: 1, k: .05, c });
const arms = (x = .43, y = .27, z = .27, c, r = .068) => cap([x - .02, y + .02, z], [x + .005, y - .045, z + .075], r, r * .96, { mir: 1, k: .07, bone: 'arm', c });
const catEar = (x = .27, y = .7, c) => cap([x - .015, y + .03, 0], [x + .06, y + .215, -.015], .125, .042, { mir: 1, k: .075, bone: 'ear', c });
const catEarIn = (x = .27, y = .7, c = '#FFB3C1') => part(c, [cap([x - .008, y + .05, .078], [x + .053, y + .18, .032], .06, .017, { mir: 1, k: .02, bone: 'ear' })], { gloss: .1 });
const roundEar = (x = .3, y = .74, r = .125, c, z = 0) => ell([x, y, z], [r, r, r * .62], { mir: 1, k: .07, bone: 'ear', c });
const roundEarIn = (x = .3, y = .74, r = .07, c = '#FFC2C2', z = .062) => part(c, [ell([x, y, z], [r, r, .03], { mir: 1, k: 0, bone: 'ear' })], { gloss: .1 });
const nose = (y = .395, z = .5, r = [.042, .03, .025], c = '#4A2F38') => part(c, [ell([0, y, z], r, { k: 0 })], { gloss: .9, ground: false });
const grad = (lo, hi, y0 = 0, y1 = .8) => { lo = rgb(lo); hi = rgb(hi); return (x, y, z, c) => mixc(lo, hi, sstep(y0, y1, y)); };
const warm = (tint, amt = .5, y1 = .34) => { tint = rgb(tint); return (x, y, z, c) => mixc(c, tint, (1 - sstep(0, y1, y)) * amt); };

export const SHAPES = {
  // 1. 모찌 — 주인공. 하얀 찹쌀떡 고양이
  mochi: {
    h: .86, blush: '#FF9FB2', sss: '#FFC0A8', piv: { ear: [.29, .68, 0], arm: [.43, .3, .26], tail: [.05, .16, -.4] },
    face: { y: .435, ex: .185, my: .372, ms: .058, bx: .315, by: .358 },
    parts: [
      part('#FFF9F0', [...body(.53, .385, .47, 2.2), catEar(.275, .69), arms(), feet(), cap([.04, .15, -.42], [.27, .3, -.56], .085, .07, { k: .08, bone: 'tail' })], { ...FACE, gloss: .34, paint: warm('#FFE2D2', .6) }),
      catEarIn(.275, .69),
    ],
  },
  // 2. 푸딩 — 캐러멜 모자 쓴 강아지
  pudding: {
    h: .84, blush: '#FF9A70', sss: '#FFC25A', piv: { ear: [.4, .6, .02], tail: [0, .2, -.45], top: [0, .7, 0] },
    face: { y: .4, ex: .175, my: .315, ms: .05, bx: .31, by: .315 },
    parts: [
      part('#FFE29A', [sup([0, .37, 0], [.45, .37, .42], 2.8), ell([0, .18, 0], [.53, .19, .49], { k: .28 }), box([0, -.12, 0], [2, .14, 2], .01, { op: 's', k: .09 }), arms(.45, .22, .28), feet(.2, .37), cap([0, .15, -.44], [0, .28, -.6], .08, .07, { k: .06, bone: 'tail' })], { ...FACE, gloss: .62, paint: warm('#FFCB66', .7) }),
      part('#B86A30', [ell([0, .655, 0], [.41, .11, .385], { k: 0 }), ell([.19, .57, .33], [.075, .12, .07], { k: .09 }), ell([-.27, .56, .24], [.08, .15, .08], { k: .09 }), ell([-.05, .6, .38], [.07, .08, .06], { k: .09 }), ell([.36, .57, .02], [.07, .1, .1], { k: .08 }), ell([-.36, .6, -.05], [.06, .08, .1], { k: .08 })], { gloss: 1, bone: null, ground: false, paint: (x, y, z, c) => mixc([.6, .3, .1], [.86, .53, .25], sstep(.45, .76, y)) }),
      part('#F3BD63', [cap([.36, .6, .06], [.53, .43, .1], .1, .115, { mir: 1, k: .03, bone: 'ear' })], { gloss: .5, ground: false }),
      nose(.36, .455),
      part('#FFFDF6', [sph([0, .8, 0], .075, { k: .05 }), ell([0, .755, 0], [.12, .045, .12], { k: .05 })], { gloss: .5, bone: 'top', ground: false }),
      part('#FF5B6E', [sph([.01, .885, .01], .062)], { gloss: 1, bone: 'top', ground: false }),
    ],
    mouth: MOUTH.smile,
  },
  // 3. 딸기 — 딸기우유 토끼
  berry: {
    h: .82, blush: '#FF7C97', sss: '#FF9BB0', speckC: '#FFE9A8', speckS: 11, piv: { ear: [.17, .72, -.02], arm: [.42, .28, .26], top: [0, .76, 0] },
    face: { y: .42, ex: .18, my: .345, ms: .05, bx: .31, by: .34 },
    parts: [
      part('#FFD3DE', [...body(.5, .385, .455, 2.3), cap([.16, .7, -.03], [.225, 1.13, -.07], .1, .085, { mir: 1, k: .09, bone: 'ear' }), arms(.42, .26), feet(.2, .34), sph([0, .2, -.47], .11, { k: .06, bone: 'tail', c: '#FFFFFF' })], { ...FACE, gloss: .38, paint: (x, y, z, c) => mixc(c, [1, .985, .97], sstep(.5, .16, y + z * -.1) * .85) }),
      part('#FF8FAB', [cap([.168, .78, .055], [.225, 1.1, .008], .048, .042, { mir: 1, k: 0, bone: 'ear' })], { gloss: .1 }),
      part('#6CC28A', [ell([0, .835, .05], [.05, .03, .05], { k: .03 }), ...[0, 72, 144, 216, 288].map(a => ell([Math.sin(a / 57.3) * .1, .825, .04 + Math.cos(a / 57.3) * .1], [.04, .022, .085], { rot: [18, a, 0], k: .03 })), cap([0, .84, .04], [.02, .93, .04], .02, .016, { k: .02 })], { gloss: .45, bone: 'top', ground: false }),
    ],
    mouth: MOUTH.tri,
  },
  // 4. 말차 — 말차라떼 개구리
  matcha: {
    h: .84, blush: '#F79C7C', sss: '#D8E87A', speckC: '#7FA85A', speckS: 26, piv: { ear: [.22, .74, .1], arm: [.44, .28, .28], top: [0, .8, 0] },
    face: { y: .735, ex: .235, ew: .048, eh: .056, my: .46, ms: .075, bx: .35, by: .47, z: .1 },
    parts: [
      part('#A9CC83', [...body(.54, .36, .47, 2.3), sph([.235, .72, .1], .145, { mir: 1, k: .09 }), arms(.45, .24, .28), ell([.27, .05, .34], [.15, .05, .16], { mir: 1, k: .04 })], { ...FACE, gloss: .42, paint: (x, y, z, c) => { const b = sstep(.42, .25, Math.hypot(x * .9, (y - .17) * 1.25)) * sstep(.15, .35, z); return mixc(c, [.985, .98, .87], b * .92); } }),
      part('#FFFBEF', [ell([0, .79, -.03], [.2, .075, .2], { k: 0 }), ell([.07, .845, .0], [.12, .07, .12], { k: .07 }), ell([-.07, .835, -.04], [.11, .07, .11], { k: .07 }), ell([0, .9, -.02], [.075, .06, .075], { k: .07 })], { gloss: .25, bone: 'top', ground: false, speck: .16 }),
    ],
    mouth: MOUTH.smile,
  },
  // 5. 인절미 — 콩가루 묻힌 리트리버
  injeolmi: {
    h: .84, blush: '#F5996B', sss: '#FFBE6B', speckC: '#D09A55', speckS: 38, piv: { ear: [.37, .68, .02], arm: [.44, .28, .26], tail: [0, .22, -.42] },
    face: { y: .47, ex: .2, my: .315, ms: .055, bx: .35, by: .36 },
    parts: [
      part('#F2CB8E', [sup([0, .4, 0], [.5, .39, .455], 3.3), ell([0, .17, 0], [.54, .18, .5], { k: .2 }), box([0, -.12, 0], [2, .14, 2], .01, { op: 's', k: .1 }), arms(.45, .25), feet(.22, .36, .11), cap([0, .2, -.42], [.02, .46, -.6], .1, .07, { k: .07, bone: 'tail' })], { ...FACE, gloss: .16, speck: .5, paint: warm('#E2AE63', .5) }),
      part('#FFF1D8', [ell([0, .345, .41], [.17, .115, .11], { k: 0 })], { face: true, gloss: .16, ground: false }),
      part('#DDA35A', [cap([.37, .69, .03], [.51, .45, .1], .1, .125, { mir: 1, k: .03, bone: 'ear' })], { gloss: .16, speck: .4 }),
      nose(.4, .515, [.05, .036, .03]),
    ],
    mouth: MOUTH.tongue,
  },
  // 6. 흑임자 — 까만 고양이
  sesame: {
    h: .86, blush: '#FF8FA6', blushA: .6, sss: '#7A6A9A', speckC: '#F5EBDD', speckS: 20, inv: 1, piv: { ear: [.29, .68, 0], arm: [.43, .3, .26], tail: [.05, .16, -.4] },
    face: { y: .44, ex: .19, ew: .054, eh: .062, my: .36, ms: .055, bx: .325, by: .355 },
    eye: EYE.moon,
    parts: [
      part('#5B5568', [...body(.52, .39, .465, 2.4), catEar(.275, .7), arms(), feet(.21, .35, .1, '#F6EFE6'), cap([.04, .15, -.42], [-.26, .34, -.56], .08, .065, { k: .08, bone: 'tail' })], { ...FACE, gloss: .3, speck: .2, paint: (x, y, z, c) => { const b = sstep(.25, .13, Math.hypot(x, (y - .13) * .9)) * sstep(.2, .35, z); return mixc(c, [.97, .94, .9], b); } }),
      catEarIn(.275, .7, '#F29DB0'),
    ],
  },
  // 7. 붕어빵 — 겨울 골목의 스타
  bungeo: {
    h: .8, blush: '#F0764A', sss: '#FFB04A', piv: { tail: [-.36, .42, 0], top: [.05, .7, 0], arm: [.2, .26, .24] },
    face: { y: .455, ex: .15, my: .365, ms: .05, bx: .265, by: .37, z: .02, cx: .12 },
    parts: [
      part('#E9AC5C', [ell([.1, .4, 0], [.44, .345, .3], {}), ell([-.14, .41, 0], [.3, .24, .22], { k: .12 }), ell([.1, .13, 0], [.3, .1, .25], { k: .12 }), box([0, -.13, 0], [2, .14, 2], .01, { op: 's', k: .06 }),
        cap([-.42, .44, 0], [-.63, .66, 0], .075, .1, { k: .08, bone: 'tail' }), cap([-.42, .42, 0], [-.63, .2, 0], .075, .1, { k: .08, bone: 'tail' }), ell([-.52, .43, 0], [.1, .15, .075], { k: .06, bone: 'tail' }),
        cap([-.04, .69, 0], [.2, .725, 0], .07, .045, { k: .08, bone: 'top' }), ell([.13, .24, .26], [.1, .05, .05], { rot: [0, 0, -30], k: .03 })],
        { ...FACE, gloss: .5, res: 1.7, paint: (x, y, z, c, nx, ny, nz) => {
          const az = Math.abs(nz); let k = sstep(.62, .1, az) * .5;                       // 바삭하게 탄 테두리
          if (x < -.08 && x > -.46 && az > .4) { const u = (x + .5) * 11.5, row = Math.floor(u), v = (y - .42) * 9.5 + (row & 1) * .5; const du = u - row - .1, dv = v - Math.round(v); k += sstep(.16, .05, Math.abs(Math.hypot(du, dv * 1.15) - .62)) * .55; }
          if (x < -.5) k += sstep(.3, .05, Math.abs(Math.sin(Math.atan2(y - .43, -x - .22) * 8))) * .45;
          if (y > .7 && x > -.1) k += sstep(.3, .05, Math.abs(Math.sin(x * 34))) * .4;
          return mixc(c, [.66, .36, .14], Math.min(k, .8));
        } }),
      part('#7A2E33', [ell([-.6, .43, .02], [.07, .06, .07], { k: 0, bone: 'tail' }), sph([-.625, .475, .045], .034, { k: .03, bone: 'tail' }), sph([-.63, .39, .05], .03, { k: .03, bone: 'tail' })], { gloss: .8 }),
    ],
    mouth: MOUTH.o,
  },
  // 8. 두쫀이 — 카카오 후드를 뒤집어쓴 쿠키 두더지
  dujjon: {
    h: .84, blush: '#FF9A86', sss: '#FFB27A', speckC: '#B0805A', speckS: 30, piv: { ear: [.3, .72, 0], arm: [.4, .26, .3], top: [0, .8, 0] },
    face: { y: .425, ex: .15, my: .335, ms: .045, bx: .235, by: .345, bw: .068 },
    parts: [
      part('#FFF3E2', [sph([0, .4, .03], .395, {})], { ...FACE, gloss: .3 }),
      part('#B9CF6A', [sup([0, .41, 0], [.505, .4, .465], 2.2), box([0, -.12, 0], [2, .16, 2], .01, { op: 's', k: .08 }), ell([0, .4, .5], [.282, .222, .34], { op: 's', k: .02 })], { gloss: .35, speck: .4, res: 1.3 }),
      part('#6E4934', [sup([0, .41, 0], [.535, .42, .495], 2.2), ell([0, .22, 0], [.55, .22, .5], { k: .2 }), box([0, -.13, 0], [2, .14, 2], .01, { op: 's', k: .1 }), ell([0, .4, .52], [.335, .27, .32], { op: 's', k: .045 }), feet(.22, .35, .1), arms(.43, .2, .28, undefined, .072)], { gloss: .06, speck: .7, res: 1.3 }),
      part('#6E4934', [roundEar(.31, .765, .115)], { gloss: .06, speck: .7 }), roundEarIn(.31, .765, .064, '#B9CF6A', .058),
      nose(.38, .43, [.036, .026, .025], '#F08A8A'),
    ],
    mouth: MOUTH.small,
  },
  // 9. 머랭이 — 머랭롤 등에 진 달팽이
  meringue: {
    h: .72, blush: '#FF9AAE', sss: '#FFC9B8', piv: { ear: [.17, .5, .16], arm: [.3, .2, .38], top: [0, .55, -.2] },
    face: { y: .335, ex: .155, my: .262, ms: .045, bx: .255, by: .265, bw: .07, z: .2 },
    parts: [
      part('#FFE9D6', [ell([0, .27, .2], [.345, .265, .27], {}), ell([0, .09, -.05], [.4, .1, .55], { k: .14 }), box([0, -.12, 0], [2, .14, 2], .01, { op: 's', k: .06 }), cap([.15, .48, .2], [.2, .66, .2], .034, .03, { mir: 1, k: .04, bone: 'ear' }), sph([.2, .685, .2], .055, { mir: 1, k: .03, bone: 'ear' }), arms(.29, .17, .37, undefined, .055)], { ...FACE, gloss: .5, paint: warm('#FFD0BA', .5, .2) }),
      part('#FFFDF8', [cyl([0, .57, -.17], .43, .23, .07, { rot: [90, 0, 0] })], { gloss: .1, bone: 'top', res: 1.1, paint: (x, y, z, c, nx, ny, nz) => { const n = Math.sin(x * 31 + y * 7) * Math.sin(y * 27 + z * 19); return mixc(c, [.96, .86, .74], Math.max(0, n) * .32 * (1 - Math.abs(nz))); } }),
      part('#FF93A9', [spiral([0, .57, -.13], .055, .118, .021, .205, 2.75, { rot: [0, 0, 25] })], { gloss: .55, bone: 'top', res: 1.7, ground: false }),
      part('#FF5B70', [ell([.17, 1.0, -.12], [.075, .085, .075], { rot: [0, 0, -14] })], { gloss: .9, bone: 'top', ground: false }),
    ],
    mouth: MOUTH.smile,
  },
  // 10. 찹쌀이 — 볼 빵빵 과일찹쌀떡 햄스터
  chapssal: {
    h: .84, blush: '#FF7F98', sss: '#FFB5B5', speckC: '#FFE7A0', speckS: 12, piv: { ear: [.29, .7, 0], arm: [.2, .22, .42], top: [0, .76, 0] },
    face: { y: .45, ex: .15, my: .375, ms: .042, bx: .33, by: .35, bw: .1, bh: .065 },
    parts: [
      part('#FFF4F1', [...body(.5, .39, .45, 2.2), sph([.3, .3, .2], .24, { mir: 1, k: .16 }), cap([.16, .23, .42], [.08, .26, .47], .065, .055, { mir: 1, k: .04, bone: 'arm' }), feet(.19, .36, .09)], { ...FACE, gloss: .5, paint: (x, y, z, c) => mixc(c, [1, .8, .82], sstep(.62, .82, y) * .5 + (1 - sstep(0, .3, y)) * .3) }),
      part('#FFE9E6', [roundEar(.3, .735, .1)], { gloss: .4 }), roundEarIn(.3, .735, .056, '#FF9FB0', .05),
      part('#FF4F68', [ell([0, .835, -.02], [.17, .15, .16], {})], { gloss: .85, speck: .28, bone: 'top', ground: false, paint: (x, y, z, c) => mixc(c, [1, .8, .78], sstep(.8, .7, y) * .5) }),
      part('#6CC28A', [0, 90, 180, 270].map(a => ell([Math.sin(a / 57.3) * .06, .975, -.02 + Math.cos(a / 57.3) * .06], [.03, .015, .06], { rot: [20, a, 0], k: .02 })), { gloss: .4, bone: 'top', ground: false }),
    ],
    mouth: MOUTH.tri,
  },
  // 11. 깐루 — 망고 병아리
  kanlu: {
    h: .88, blush: '#FF8A5C', sss: '#FFCB4A', piv: { ear: [.44, .42, 0], tail: [0, .3, -.42], top: [0, .8, 0] },
    face: { y: .5, ex: .185, my: .3, ms: .001, bx: .3, by: .405 },
    parts: [
      part('#FFD768', [sph([0, .43, 0], .43), ell([0, .27, .01], [.48, .26, .45], { k: .16 }), box([0, -.13, 0], [2, .14, 2], .01, { op: 's', k: .1 }), ell([.46, .36, 0], [.075, .165, .13], { mir: 1, k: .06, bone: 'ear', rot: [0, 0, 20] }), cap([0, .3, -.4], [0, .43, -.54], .09, .04, { k: .07, bone: 'tail' })], { ...FACE, gloss: .3, paint: (x, y, z, c) => mixc(mixc(c, [1, .945, .68], sstep(.34, .12, y) * .75), [1, .76, .33], sstep(.6, .85, y) * .45) }),
      part('#FF9A3D', [ell([0, .445, .43], [.075, .04, .07], { k: .02 }), ell([0, .418, .42], [.05, .028, .055], { k: .01 }), ell([.13, .03, .33], [.085, .03, .1], { mir: 1, k: .02 })], { gloss: .6 }),
      part('#FFF9EC', [ell([0, .84, 0], [.24, .07, .23], {}), ell([.09, .87, .05], [.12, .065, .12], { k: .06 }), ell([-.1, .86, .02], [.11, .06, .12], { k: .06 })], { gloss: .5, bone: 'top', ground: false }),
      part('#FF7E8E', [ell([.1, .945, .07], [.1, .04, .05], { rot: [0, 25, 24] }), ell([-.11, .92, .09], [.085, .036, .045], { rot: [0, -40, -16] })], { gloss: .8, bone: 'top', ground: false }),
      part('#FFFFFF', [sph([-.01, .925, .14], .03), sph([.19, .885, .12], .027), sph([-.2, .885, -.02], .03), sph([.02, .945, 0], .03)], { gloss: 1, bone: 'top', ground: false, res: .9 }),
    ],
    mouth: MOUTH.none,
  },
  // 12. 소금이 — 소금빵 등껍질 거북이
  sogeum: {
    h: .78, blush: '#F59A7A', sss: '#E2E07A', speckC: '#FFFFFF', speckS: 13, piv: { arm: [.4, .16, .3], tail: [0, .1, -.4], top: [0, .4, -.1] },
    face: { y: .36, ex: .15, my: .285, ms: .05, bx: .245, by: .29, bw: .07, z: .2 },
    parts: [
      part('#B9D9A0', [ell([0, .3, .24], [.32, .28, .28], {}), ell([0, .1, 0], [.42, .11, .42], { k: .1 }), box([0, -.12, 0], [2, .14, 2], .01, { op: 's', k: .05 }), ell([.38, .08, .28], [.13, .075, .13], { mir: 1, k: .05, bone: 'arm' }), ell([.34, .07, -.28], [.11, .07, .12], { mir: 1, k: .05 }), cap([0, .1, -.4], [0, .13, -.56], .05, .025, { k: .04, bone: 'tail' })], { ...FACE, gloss: .4, paint: warm('#E8F1C4', .6, .24) }),
      part('#E0A050', [ell([0, .45, -.12], [.53, .35, .42], {}), ell([0, .73, -.1], [.2, .09, .4], { k: .05 }), ell([.24, .66, -.1], [.12, .12, .4], { mir: 1, k: .03 }), ell([.42, .47, -.1], [.12, .13, .36], { mir: 1, k: .03 }), box([0, .05, 0], [2, .15, 2], .02, { op: 's', k: .05 })], { gloss: .55, res: 1.1, speck: .22, bone: 'top', paint: (x, y, z, c, nx) => { const r = Math.abs(Math.sin(Math.atan2(y - .35, x) * 5.2)); return mixc(mixc(c, [1, .83, .5], sstep(.5, .1, r) * .55), [.7, .4, .16], sstep(.5, .8, y) * .35); } }),
    ],
    mouth: MOUTH.smile,
  },
  // 13. 귤바 — 귤 얹은 카피바라. 세상 느긋함
  gyulba: {
    h: .84, blush: '#F08C62', blushA: .7, sss: '#F0B080', piv: { ear: [.27, .74, -.02], arm: [.38, .2, .32], top: [0, .8, .04] },
    face: { y: .565, ex: .235, ew: .04, eh: .046, my: .3, ms: .046, bx: .345, by: .46, bw: .075 },
    parts: [
      part('#C99A70', [sup([0, .41, 0], [.45, .4, .44], 2.7), ell([0, .22, 0], [.5, .22, .47], { k: .2 }), box([0, -.13, 0], [2, .14, 2], .01, { op: 's', k: .1 }), ell([.27, .765, -.02], [.075, .085, .055], { mir: 1, k: .05, bone: 'ear', c: '#A8754E' }), arms(.37, .18, .34, '#A8754E', .065), feet(.2, .36, .1, '#A8754E')], { ...FACE, gloss: .16, paint: warm('#B0805A', .45) }),
      part('#DDB48C', [sup([0, .385, .38], [.225, .165, .185], 2.6)], { face: true, gloss: .2, ground: false, paint: (x, y, z, c) => mixc(c, [.62, .42, .31], sstep(.45, .53, y) * sstep(.42, .55, z) * .75) }),
      part('#5A3A2E', [ell([.07, .455, .553], [.024, .018, .015], { mir: 1 })], { gloss: .4, ground: false }),
      part('#FF9F35', [ell([0, .895, .03], [.155, .128, .155], {})], { gloss: .6, bone: 'top', ground: false, paint: (x, y, z, c) => mixc(c, [1, .74, .28], sstep(.9, 1.02, y) * .5) }),
      part('#5FB36F', [ell([.055, 1.035, .03], [.08, .016, .04], { rot: [0, 20, 16] }), cap([0, 1.0, .03], [.0, 1.05, .03], .014, .012)], { gloss: .5, bone: 'top', ground: false }),
    ],
    eye: EYE.tired, mouth: MOUTH.flat,
  },
  // 14. 우유 — 우유 물범
  uyu: {
    h: .66, blush: '#FFA2B6', sss: '#C9DDF5', speckC: '#C9D3E3', speckS: 6, piv: { arm: [.42, .16, .16], tail: [0, .12, -.5], top: [0, .68, .05] },
    face: { y: .4, ex: .2, ew: .05, eh: .056, my: .3, ms: .045, bx: .33, by: .315, z: .12 },
    parts: [
      part('#FBFCFF', [ell([0, .345, .1], [.47, .345, .42], {}), ell([0, .2, -.22], [.36, .2, .46], { k: .2 }), box([0, -.12, 0], [2, .14, 2], .01, { op: 's', k: .08 }), ell([.47, .11, .2], [.19, .055, .115], { mir: 1, k: .07, bone: 'arm', rot: [0, -20, -12] }), ell([.12, .14, -.68], [.1, .05, .15], { mir: 1, k: .07, bone: 'tail', rot: [20, 24, 0] })], { ...FACE, gloss: .5, speck: .06, paint: warm('#DCE6F6', .8, .3) }),
      part('#FFFFFF', [ell([.05, .325, .5], [.062, .046, .04], { mir: 1, k: .03 })], { face: true, gloss: .3, ground: false }),
      nose(.365, .525, [.034, .025, .022]),
      part('#6EC1F5', [cyl([0, .715, .06], .115, .055, .03), ell([0, .67, .06], [.17, .03, .17], { k: .02 })], { gloss: .5, bone: 'top', ground: false }),
      part('#FFFFFF', [sph([0, .79, .06], .036)], { gloss: .5, bone: 'top', ground: false }),
    ],
    mouth: MOUTH.tri,
  },
  // 15. 솜솜 — 솜사탕 양
  somsom: {
    h: .88, blush: '#FF97B4', sss: '#FFC8E4', piv: { ear: [.34, .5, .2], arm: [.3, .1, .3], top: [0, .8, 0] },
    face: { y: .42, ex: .14, my: .35, ms: .042, bx: .225, by: .352, bw: .065, z: .15 },
    parts: [
      part('#FFD9EC', [sph([0, .44, 0], .36), ...[[0, .8, .02, .16], [.22, .74, .02, .16], [-.22, .74, .02, .16], [.38, .56, 0, .17], [-.38, .56, 0, .17], [.42, .34, .02, .17], [-.42, .34, .02, .17], [.3, .17, .1, .16], [-.3, .17, .1, .16], [0, .13, .18, .15], [0, .66, -.25, .2], [.24, .45, -.3, .2], [-.24, .45, -.3, .2], [0, .24, -.32, .2], [.13, .8, .15, .12], [-.12, .79, .16, .12]].map(([x, y, z, r]) => sph([x, y, z], r, { k: .06 })), box([0, -.12, 0], [2, .14, 2], .01, { op: 's', k: .05 })],
        { gloss: .04, fuzz: 1, res: 1.1, paint: (x, y, z, c) => mixc([.76, .86, 1], [1, .82, .92], sstep(-.35, .3, x * .55 + (y - .42))) }),
      part('#FFF0E2', [ell([0, .4, .2], [.265, .225, .24], {}), ell([.32, .47, .17], [.115, .05, .06], { mir: 1, k: .05, bone: 'ear', rot: [0, 0, -18] })], { ...FACE, gloss: .3 }),
      part('#8C6A74', [ell([.16, .045, .24], [.07, .06, .08], { mir: 1 })], { gloss: .3 }),
    ],
    mouth: MOUTH.tri,
  },
  // 16. 포포 — 포도젤리 문어
  popo: {
    h: .84, blush: '#FF86B8', sss: '#C99BFF', piv: { arm: [.36, .16, .2], top: [0, .82, 0] }, skin: 1,
    face: { y: .49, ex: .185, my: .4, ms: .05, bx: .3, by: .405 },
    parts: [
      part('#B79BF2', [ell([0, .53, 0], [.47, .39, .43], {}), ell([0, .3, 0], [.4, .18, .37], { k: .15 }), ...[20, 65, 115, 160, 205, 250, 295, 340].map(a => { const s = Math.sin(a / 57.3), c = Math.cos(a / 57.3); return cap([s * .27, .2, c * .25], [s * .5, .065, c * .46], .12, .07, { k: .07 }); })], { ...FACE, gloss: .8, res: 1.05 }),
      part('#FFD25E', [sph([.0, .94, .02], .05), ...[0, 120, 240].map(a => sph([Math.sin(a / 57.3) * .055, .905, .02 + Math.cos(a / 57.3) * .055], .04, { k: .03 }))], { gloss: .9, bone: 'top', ground: false }),
    ],
    mouth: MOUTH.o,
  },
  // 17. 소다 — 소다젤리 고래
  soda: {
    h: .76, blush: '#FF9DB8', sss: '#8FD6FF', piv: { arm: [.42, .2, .15], tail: [0, .3, -.45], top: [0, .74, -.05] }, skin: 1,
    face: { y: .4, ex: .235, my: .31, ms: .055, bx: .36, by: .315, z: .1 },
    parts: [
      part('#86CDF6', [ell([0, .37, .02], [.52, .37, .47], {}), cap([0, .3, -.35], [0, .5, -.68], .19, .08, { k: .14, bone: 'tail' }), ell([.16, .6, -.74], [.17, .05, .1], { mir: 1, k: .06, bone: 'tail', rot: [0, 28, 20] }), ell([.52, .17, .12], [.17, .05, .11], { mir: 1, k: .07, bone: 'arm', rot: [0, -15, -22] }), box([0, -.12, 0], [2, .14, 2], .01, { op: 's', k: .08 })], { ...FACE, gloss: .8, paint: (x, y, z, c) => mixc(c, [.95, .99, 1], sstep(.3, .12, y - z * .12) * .85) }),
      part('#DFF4FF', [cap([0, .74, -.06], [0, .84, -.06], .03, .04, { k: .03 }), ell([.075, .9, -.06], [.07, .045, .05], { mir: 1, k: .04, rot: [0, 0, 24] })], { gloss: 1, bone: 'top', ground: false }),
    ],
    mouth: MOUTH.smile,
  },
  // 18. 밤이 — 밤 모자 쓴 곰
  bami: {
    h: .86, blush: '#F08C5E', sss: '#E8A060', piv: { ear: [.36, .66, 0], arm: [.44, .28, .27], top: [0, .7, 0] },
    face: { y: .42, ex: .185, my: .3, ms: .042, bx: .33, by: .34 },
    parts: [
      part('#D9A878', [...body(.51, .385, .46, 2.3), roundEar(.4, .67, .115), arms(.44, .25), feet(.21, .35, .105)], { ...FACE, gloss: .2, fuzz: .6, paint: warm('#C08A58', .5) }),
      part('#7A4326', [ell([0, .71, -.01], [.39, .19, .37], {}), cap([0, .8, -.01], [.02, .985, -.02], .16, .03, { k: .14 }), ell([0, .5, 0], [.6, .1, .6], { op: 's', k: .05 })], { gloss: .95, bone: null, ground: false, paint: (x, y, z, c) => mixc(c, [.62, .36, .2], sstep(.72, .6, y) * .5) }),
      part('#FFF0DC', [ell([0, .335, .43], [.125, .085, .075], {})], { face: true, gloss: .2, ground: false }),
      nose(.365, .5, [.042, .03, .026]), roundEarIn(.4, .67, .06, '#FFD2B0', .058),
    ],
    mouth: MOUTH.tri,
  },
  // 19. 호빵 — 김 모락모락 호빵 판다
  hobbang: {
    h: .84, blush: '#FF9A9A', sss: '#FFC9B0', piv: { ear: [.33, .72, 0], arm: [.44, .28, .27], top: [0, .8, 0] },
    face: { y: .475, ex: .175, ew: .034, eh: .042, my: .4, ms: .044, bx: .325, by: .395 },
    parts: [
      part('#FFFAF2', [...body(.53, .385, .475, 2.15)], { ...FACE, gloss: .3, paint: warm('#FFE2CE', .5) }),
      part('#75616E', [ell([.19, .462, .37], [.1, .125, .1], { mir: 1, rot: [0, 0, 30] })], { face: true, gloss: .3, ground: false }),
      part('#5E4A55', [roundEar(.34, .735, .12), arms(.455, .22, .28, undefined, .078), feet(.21, .37, .105)], { gloss: .3 }),
      part('#FFF1E4', [...[0, 60, 120, 180, 240, 300].map(a => cap([Math.sin(a / 57.3) * .035, .845, Math.cos(a / 57.3) * .035], [Math.sin(a / 57.3) * .16, .8, Math.cos(a / 57.3) * .16], .04, .022, { k: .03 }))], { gloss: .2, ground: false }),
      part('#FF7482', [tor([0, .275, .0], .497, .068, { k: .02 }), box([.25, .16, .475], [.062, .11, .035], .028, { rot: [-8, 26, 8], k: .02 }), sph([.22, .275, .475], .075, { k: .03 })], { gloss: .1, ground: false }),
    ],
    mouth: MOUTH.cat,
  },
  // 20. 별이 — 별사탕
  byeol: {
    h: .92, blush: '#FF8FA8', sss: '#FFE07A', piv: { arm: [.4, .5, .1], top: [0, .8, 0] }, skin: 0,
    face: { y: .5, ex: .15, my: .425, ms: .048, bx: .265, by: .43, bw: .07, z: .05 },
    parts: [
      part('#FFDD74', [sph([0, .46, 0], .31), cap([0, .5, 0], [0, .93, 0], .21, .07, { k: .1, bone: 'top' }), cap([.1, .52, 0], [.5, .62, 0], .19, .07, { mir: 1, k: .1, bone: 'arm' }), cap([.08, .38, 0], [.3, .075, .02], .19, .085, { mir: 1, k: .1 }), sph([0, .46, .2], .19, { k: .16 }), sph([0, .46, -.2], .2, { k: .16 })], { ...FACE, gloss: .85, paint: (x, y, z, c) => mixc(mixc(c, [1, .72, .78], sstep(.3, .52, Math.hypot(x, y - .48)) * .75), [1, .95, .75], sstep(.35, .1, Math.hypot(x, y - .48)) * .5) }),
    ],
    mouth: MOUTH.open,
  },
  // 21. 구마 — 군고구마 닥스훈트
  guma: {
    h: .92, blush: '#F2855E', sss: '#FFC35A', piv: { ear: [.3, .72, .02], arm: [.36, .3, .28], tail: [0, .16, -.36] },
    face: { y: .59, ex: .16, my: .435, ms: .045, bx: .285, by: .5 },
    parts: [
      part('#FFD071', [sup([0, .47, 0], [.4, .47, .38], 2.3), sph([0, .5, .31], .11, { k: .1 })], { ...FACE, gloss: .3, paint: (x, y, z, c) => mixc(c, [1, .87, .56], sstep(.55, .85, y) * .4) }),
      part('#8E4A6B', [sup([0, .44, 0], [.445, .45, .425], 2.3), box([0, .84, 0], [2, .4, 2], .02, { op: 's', k: .03 }), sph([.2, .44, .3], .1, { op: 's', k: .05 }), sph([-.24, .43, .22], .1, { op: 's', k: .05 }), sph([0, .44, .42], .12, { op: 's', k: .05 }), sph([.4, .45, 0], .1, { op: 's', k: .05 }), sph([-.42, .45, 0], .08, { op: 's', k: .05 }), box([0, -.12, 0], [2, .14, 2], .01, { op: 's', k: .07 }), feet(.18, .36, .1), cap([0, .16, -.36], [0, .3, -.54], .07, .04, { k: .05, bone: 'tail' })], { gloss: .2, res: 1.15, paint: (x, y, z, c) => mixc(c, [.42, .2, .3], Math.max(0, Math.sin(x * 23 + y * 13) * Math.sin(y * 31)) * .4) }),
      part('#B9763F', [cap([.31, .76, .02], [.45, .52, .08], .095, .115, { mir: 1, k: .03, bone: 'ear' })], { gloss: .2 }),
      nose(.52, .425, [.046, .034, .03]),
    ],
    mouth: MOUTH.smile,
  },
  // 22. 도도 — 딸기 도넛 쓴 다람쥐
  dodo: {
    h: .84, blush: '#FF8F7A', sss: '#FFB07A', speckC: '#FFE27A', speckS: 9, piv: { ear: [.34, .66, 0], arm: [.4, .26, .3], tail: [0, .15, -.4], top: [0, .74, 0] },
    face: { y: .41, ex: .17, my: .335, ms: .046, bx: .3, by: .335 },
    parts: [
      part('#E8A873', [...body(.48, .375, .44, 2.3), arms(.41, .25), feet(.2, .34)], { ...FACE, gloss: .22, paint: (x, y, z, c) => { const b = sstep(.36, .22, Math.hypot(x * .95, (y - .2) * 1.05)) * sstep(.1, .3, z); return mixc(c, [1, .95, .86], b * .9); } }),
      part('#CF8650', [cap([.12, .16, -.4], [.42, .55, -.42], .16, .2, { k: .1, bone: 'tail' }), sph([.3, .78, -.36], .17, { k: .14, bone: 'tail' })], { gloss: .1, fuzz: 1, paint: (x, y, z, c) => mixc(c, [1, .88, .7], sstep(.6, .9, y) * .7) }),
      part('#F0C48E', [tor([0, .825, .04], .2, .11, { rot: [22, 0, 0] })], { gloss: .3, bone: 'top', ground: false }),
      part('#FF9DBB', [tor([0, .86, .055], .2, .108, { rot: [22, 0, 0] })], { gloss: .95, speck: .32, bone: 'top', ground: false }),
      part('#E8A873', [cap([.33, .66, .0], [.42, .86, -.02], .095, .035, { mir: 1, k: .04, bone: 'ear' })], { gloss: .2 }), part('#FFD9BC', [cap([.338, .68, .06], [.41, .82, .03], .045, .014, { mir: 1, bone: 'ear' })], { gloss: .1 }),
    ],
    mouth: MOUTH.grin,
  },
  // 23. 빙수 — 팥빙수 펭귄
  bingsu: {
    h: .9, blush: '#FF8FA8', sss: '#9FC4F0', piv: { arm: [.42, .46, .02], top: [0, .82, 0], ear: [0, 0, 0] },
    face: { y: .51, ex: .16, my: .42, ms: .001, bx: .265, by: .43, bw: .068 },
    parts: [
      part('#6E8FC9', [sup([0, .43, 0], [.45, .43, .42], 2.3), ell([0, .17, 0], [.48, .18, .45], { k: .2 }), box([0, -.12, 0], [2, .14, 2], .01, { op: 's', k: .08 }), cap([.42, .47, .02], [.52, .23, .08], .075, .06, { mir: 1, k: .05, bone: 'arm' })], { ...FACE, gloss: .5, res: 1.05, paint: (x, y, z, c) => {
        const a = Math.min(Math.hypot((x - .15) / .2, (y - .5) / .175), Math.hypot((x + .15) / .2, (y - .5) / .175), Math.hypot(x / .34, (y - .25) / .3));
        return mixc(c, [1, .995, .98], sstep(1.03, .93, a) * (z > 0 ? 1 : 0)); } }),
      part('#FFB23E', [ell([0, .45, .425], [.055, .032, .06], {}), ell([.15, .03, .34], [.11, .035, .13], { mir: 1 })], { gloss: .6 }),
      part('#FDFEFF', [ell([0, .84, -.01], [.31, .09, .29], {}), ell([0, .92, -.01], [.2, .1, .19], { k: .08 })], { gloss: .15, bone: 'top', ground: false, paint: (x, y, z, c) => mixc(c, [.8, .9, 1], Math.max(0, Math.sin(x * 60) * Math.sin(z * 55 + y * 40)) * .4) }),
      part('#8C3A44', [ell([-.11, .94, .1], [.07, .04, .05]), ell([-.03, .965, .12], [.06, .04, .045], { k: .02 }), ell([-.09, .985, .05], [.055, .035, .05], { k: .02 })], { gloss: .8, bone: 'top', ground: false }),
      part('#FF4F68', [sph([.08, 1.04, .02], .06)], { gloss: 1, bone: 'top', ground: false }),
    ],
    mouth: MOUTH.none,
  },
  // ─── 시크릿 ───
  // 24. 달토끼 — 오로라 펄
  moonbunny: {
    h: .84, blush: '#FFA0C8', sss: '#D8C8FF', skin: 3, piv: { ear: [.17, .72, -.02], arm: [.42, .28, .26], top: [0, .8, 0] },
    face: { y: .42, ex: .18, my: .345, ms: .048, bx: .31, by: .34 },
    parts: [
      part('#F1EAFF', [...body(.5, .385, .455, 2.2), ell([.2, .95, -.05], [.1, .28, .075], { mir: 1, k: .09, bone: 'ear', rot: [0, 0, -13] }), arms(.42, .26), feet(.2, .34), sph([0, .2, -.47], .12, { k: .06, bone: 'tail' })], { ...FACE, gloss: .8 }),
      part('#FFC7E2', [ell([.203, .95, .012], [.052, .2, .03], { mir: 1, bone: 'ear', rot: [0, 0, -13] })], { gloss: .3 }),
      part('#FFE58A', [sph([0, .665, .415], .078), sph([.035, .69, .455], .066, { op: 's', k: .008 })], { gloss: .9, ground: false, glow: .5, res: .8 }),
    ],
    mouth: MOUTH.tri,
  },
  // 25. 말랭이 — 마시멜로 유령
  mallang: {
    h: .92, blush: '#FFA8C0', sss: '#E0D8FF', piv: { arm: [.42, .4, .16], tail: [0, .2, 0] },
    face: { y: .56, ex: .17, ew: .05, eh: .066, my: .455, ms: .045, bx: .3, by: .47 },
    parts: [
      part('#FFFFFF', [sup([0, .52, 0], [.44, .42, .41], 2.2), ell([0, .3, 0], [.47, .24, .44], { k: .2 }), ...[0, 60, 120, 180, 240, 300].map(a => ell([Math.sin(a / 57.3) * .31, .12, Math.cos(a / 57.3) * .29], [.15, .12, .15], { k: .06, bone: 'tail' })), box([0, -.1, 0], [2, .11, 2], .01, { op: 's', k: .03 }), cap([.42, .42, .14], [.53, .47, .22], .085, .065, { mir: 1, k: .07, bone: 'arm' })], { ...FACE, gloss: .5, paint: (x, y, z, c) => mixc(c, [.86, .82, 1], sstep(.4, .02, y) * .7) }),
    ],
    mouth: MOUTH.open,
  },
  // 26. 하트모찌 — 편지와 함께 오는 특별한 친구
  heart: {
    h: .92, blush: '#FF5F8F', sss: '#FF9FBE', skin: 1, piv: { arm: [.44, .4, .2], top: [0, .8, 0] },
    face: { y: .475, ex: .165, my: .395, ms: .05, bx: .29, by: .4 },
    parts: [
      part('#FF9CBB', [ell([.225, .645, 0], [.265, .27, .3], { mir: 1, rot: [0, 0, -24], k: .05 }), ell([0, .42, .02], [.4, .27, .35], { k: .22 }), ell([0, .17, 0], [.25, .16, .26], { k: .2 }), ell([0, 1.02, 0], [.085, .24, .6], { op: 's', k: .14 }), cap([.42, .4, .2], [.48, .33, .28], .075, .065, { mir: 1, k: .06, bone: 'arm' }), feet(.16, .22, .1)], { ...FACE, gloss: .9 }),
    ],
    mouth: MOUTH.cat,
  },
};
for (const id in SHAPES) SHAPES[id].id = id;
