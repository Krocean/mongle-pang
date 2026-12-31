// 가구 이름표: 놓는 자리, 값, 크기, 앉는 높이, 불빛 자리. 모양은 furniture.js에서 빚어 assets/m에 구워 둔다.
// 단위는 친구 키가 약 0.9, 바닥 y=0, 앞이 +z.
const P = {
  // ── 침대 ──
  bed_mochi: { slot: 'bed', name: '찹쌀떡 이불 침대', price: 0, w: 1.12, d: .92, seat: [.25, .62, .12] },
  bed_toast: { slot: 'bed', name: '식빵 침대', price: 280, w: 1.12, d: .92, seat: [.25, .62, .12] },
  bed_cloud: { slot: 'bed', name: '구름 침대', price: 0, prize: 1, w: 1.2, d: .98, seat: [.25, .64, .12] },
  // ── 러그 ──
  rug_heart: { slot: 'rug', name: '하트 러그', price: 0, flat: 1, flatten: .1, w: 1.2, d: 1.1, lie: 1 },
  rug_berry: { slot: 'rug', name: '딸기 러그', price: 0, prize: 1, flat: 1, flatten: .1, w: 1.2, d: 1.2, lie: 1 },
  rug_egg: { slot: 'rug', name: '계란프라이 러그', price: 160, flat: 1, flatten: .1, w: 1.3, d: 1.1, lie: 1 },
  // ── 소파 ──
  sofa_macaron: { slot: 'sofa', name: '마카롱 소파', price: 0, w: .86, d: .7, seat: [0, .5, .1] },
  sofa_marsh: { slot: 'sofa', name: '마시멜로 빈백', price: 180, w: .82, d: .76, seat: [0, .5, .12] },
  sofa_peach: { slot: 'sofa', name: '복숭아 소파', price: 340, w: .9, d: .74, seat: [0, .5, .14] },
  // ── 테이블 ──
  table_wood: { slot: 'table', name: '좌식 티 테이블', price: 0, w: .66, d: .66, top: .42 },
  table_kotatsu: { slot: 'table', name: '귤 코타츠', price: 0, prize: 1, w: .82, d: .82, top: .45 },
  table_cake: { slot: 'table', name: '생크림 케이크 테이블', price: 360, w: .7, d: .7, top: .5 },
  // ── 조명 ──
  lamp_mush: { slot: 'lamp', name: '버섯 조명', price: 0, w: .4, d: .4, light: [0, .78, .1] },
  lamp_moon: { slot: 'lamp', name: '달님 조명', price: 220, w: .38, d: .38, light: [0, 1.05, .1] },
  lamp_tulip: { slot: 'lamp', name: '튤립 조명', price: 0, prize: 1, w: .36, d: .36, light: [.06, 1.1, .1] },
  // ── 식물 ──
  plant_mon: { slot: 'plant', name: '월세 화분', price: 0, w: .34, d: .34 },
  plant_tulip: { slot: 'plant', name: '튤립 다발', price: 110, w: .34, d: .34 },
  plant_tree: { slot: 'plant', name: '꼬마 트리', price: 200, w: .42, d: .42, light: [0, .9, .3] },
  // ── 창문 (벽) ──
  win_arch: { slot: 'window', name: '아치 창문', price: 0, wall: 1, glass: [.62, .82, .3] },
  win_round: { slot: 'window', name: '쿠키 창문', price: 200, wall: 1, glass: [.66, .66, 0], round: 1 },
  win_flower: { slot: 'window', name: '꽃 상자 창문', price: 320, wall: 1, glass: [.72, .7, 0] },
  // ── 벽 장식 ──
  frame_clock: { slot: 'frame', name: '토끼 시계', price: 0, wall: 1, clock: 1 },
  frame_photo: { slot: 'frame', name: '네컷 액자', price: 90, wall: 1, photo: [.27, .8] },
  frame_poster: { slot: 'frame', name: '디저트 도감 포스터', price: 70, wall: 1, photo: [.5, .68], poster: 1 },
  // ── 선반 (벽) ──
  shelf_book: { slot: 'shelf', name: '책 선반', price: 0, wall: 1 },
  shelf_jar: { slot: 'shelf', name: '별사탕 유리병 선반', price: 0, prize: 1, wall: 1 },
  shelf_doll: { slot: 'shelf', name: '미니 피규어 선반', price: 240, wall: 1 },
  // ── 장난감 ──
  toy_bear: { slot: 'toy', name: '커다란 곰인형', price: 0, w: .52, d: .46 },
  toy_lp: { slot: 'toy', name: '레코드플레이어', price: 170, w: .5, d: .44, spin: 1 },
  toy_cake: { slot: 'toy', name: '3단 생일 케이크', price: 210, w: .44, d: .44, light: [0, 1, .1] },
  // ── 천장 ──
  hang_flag: { slot: 'hang', name: '삼각 가랜드', price: 0, wall: 1 },
  hang_star: { slot: 'hang', name: '별 모빌', price: 0, prize: 1, wall: 1, sway: 1 },
  hang_light: { slot: 'hang', name: '꼬마전구', price: 230, wall: 1, light: [0, -.4, .4] },
  // ── 고정 소품 ──
  machine: { slot: '_', name: '왁스볼 뽑기', w: .5, d: .46 },
  mailbox: { slot: '_', name: '편지함', w: .3, d: .28 },
  cookie: { slot: '_', name: '운세 쿠키', w: .2, d: .16 },
  icing: { slot: '_', name: '크림' },
  drip: { slot: '_', name: '크림 드립' },
};
for (const id in P) P[id].id = id;
export const PROPS = P;
export const SLOTS = {
  bed: { name: '침대', at: [-1.98, 0, -2.02], rot: 0 }, sofa: { name: '소파', at: [2.12, 0, -1.02], rot: -34 }, table: { name: '테이블', at: [1.72, 0, 1.28], rot: 0 }, rug: { name: '러그', at: [-.12, .012, .85], rot: 0 }, lamp: { name: '조명', at: [1.42, 0, -2.6], rot: 0 },
  plant: { name: '식물', at: [-2.76, 0, -.12], rot: 14 }, toy: { name: '장난감', at: [-2.32, 0, 1.72], rot: 26 }, window: { name: '창문', at: [.42, 3.3, -3.02], rot: 0 }, frame: { name: '벽 장식', at: [-1.7, 3.0, -3.02], rot: 0 }, shelf: { name: '선반', at: [2.35, 2.5, -3.06], rot: 0 }, hang: { name: '천장', at: [0, 4.72, -2.7], rot: 0 },
};
export const WALLS = { w_peach: { name: '복숭아 줄무늬', price: 0, a: '#FFE3DA', b: '#FFF1EA', pat: 1 }, w_heart: { name: '크림 하트', price: 90, a: '#FFF3E4', b: '#FFC9D6', pat: 2 }, w_sky: { name: '하늘 체크', price: 120, a: '#DCEEFF', b: '#FFFFFF', pat: 3 }, w_mint: { name: '민트 도트', price: 120, a: '#D8F3E6', b: '#FFFFFF', pat: 4 }, w_night: { name: '라벤더 별밤', price: 200, a: '#B9A8EC', b: '#FFF3B8', pat: 5 } };
export const FLOORS = { f_wood: { name: '우유 마루', price: 0, a: '#F4D9B8', b: '#E6C096', pat: 1 }, f_tile: { name: '버터 타일', price: 90, a: '#FFF8E6', b: '#FFE6A8', pat: 2 }, f_berry: { name: '딸기 체크', price: 120, a: '#FFF2F4', b: '#FFC2CF', pat: 2 }, f_choco: { name: '초코 와플', price: 160, a: '#C08A63', b: '#9A6846', pat: 3 }, f_cloud: { name: '구름 카펫', price: 180, a: '#EEF3FF', b: '#D3DFFA', pat: 4 } };
export const defaults = { bed: 'bed_mochi', sofa: 'sofa_macaron', table: 'table_wood', rug: 'rug_heart', lamp: 'lamp_mush', plant: 'plant_mon', window: 'win_arch', frame: 'frame_clock', shelf: 'shelf_book', toy: 'toy_bear', hang: 'hang_flag', wall: 'w_peach', floor: 'f_wood' };
