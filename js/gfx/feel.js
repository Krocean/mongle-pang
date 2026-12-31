// 손맛: 친구마다 재료가 다르니 만지는 느낌도 다르다.
// b 몸이 휘청이는 빠르기[초당 횟수, 잦아듦]  s 위아래로 출렁  c 손가락 자국이 튕겨 나오는 빠르기
// soft 푹 들어가는 깊이  set 자국이 남는 비율  tau 자국이 차오르는 시간(초)  grip 손에 쩍 붙는 정도  reach 늘어나는 길이  rip 찰랑이는 물결
export const FEEL = {
  chap: { name: '찹쌀', text: '쭈욱 늘어나고 천천히 차올라요', b: [2.1, .17], s: [2.8, .18], c: [3.1, .36], soft: 1, set: .55, tau: 1.35, grip: .21, reach: .95, rip: 0, snd: 1, dust: '#FFFFFF' },
  tteok: { name: '쫀득', text: '손에 쩍 붙었다 떨어져요', b: [2.3, .2], s: [3, .2], c: [3.3, .42], soft: .9, set: .5, tau: 1.05, grip: .26, reach: 1.05, rip: 0, snd: .9 },
  pudding: { name: '찰랑', text: '톡 치면 한참을 찰랑거려요', b: [2.4, .065], s: [3.5, .07], c: [4.4, .11], soft: .75, set: .03, tau: .2, grip: .14, reach: .55, rip: .6, snd: 1.25 },
  jelly: { name: '탱글', text: '누르자마자 탱! 하고 튕겨요', b: [3.3, .085], s: [4.7, .09], c: [6, .12], soft: .62, set: 0, tau: .1, grip: .12, reach: .6, rip: 1, snd: 1.4 },
  bread: { name: '폭신', text: '폭 꺼졌다가 빵처럼 부풀어요', b: [2.3, .32], s: [2.5, .36], c: [2.1, .95], soft: 1.12, set: .82, tau: .85, grip: .15, reach: .45, rip: 0, snd: .8 },
  cotton: { name: '보송', text: '구름을 누르는 것처럼 가벼워요', b: [1.9, .28], s: [2.2, .3], c: [2, .8], soft: 1.3, set: .5, tau: .5, grip: .16, reach: .62, rip: 0, snd: .95 },
  marsh: { name: '몽실', text: '마시멜로처럼 폭 들어갔다 나와요', b: [2.1, .15], s: [2.9, .15], c: [3, .3], soft: 1.15, set: .35, tau: .6, grip: .18, reach: .78, rip: 0, snd: 1.05 },
  candy: { name: '톡톡', text: '단단한 척하지만 속은 말랑해요', b: [3.8, .16], s: [5.2, .17], c: [7, .28], soft: .42, set: 0, tau: .1, grip: .1, reach: .38, rip: 0, snd: 1.6 },
};
