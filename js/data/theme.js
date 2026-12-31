// 판과 하늘의 색. 진짜 시간에 따라 바뀌고, 여행지마다 다르다.
import { timeOfDay } from '../gfx/env.js';
export const BOARD = {
  dawn: { sky: ['#BFC6F7', '#FBD0DF', '#FFEBD8'], base: '#FFF8F6', dent: '#F5E1E6', shadow: '#94587C' },
  day: { sky: ['#BDE3FB', '#FFE3EB', '#FFF3DF'], base: '#FFF9F5', dent: '#F7E5E4', shadow: '#A8607C', pat: 1 },
  sunset: { sky: ['#B3A2EC', '#FFB4C4', '#FFDFB4'], base: '#FFF5EF', dent: '#F6DDDC', shadow: '#8E4A78' },
  night: { sky: ['#2C2A5E', '#52468C', '#9A7BB8'], base: '#7468AE', dent: '#5A4F93', shadow: '#1D1640', dark: 1 },
};
export function boardTheme(stage) { if (stage && stage.theme) return stage.theme; return BOARD[timeOfDay()]; }
// 친구마다 다른 목소리 높이
export const VOICE = { mochi: 1.08, pudding: 1.16, berry: 1.22, matcha: .92, injeolmi: 1, sesame: .8, bungeo: .98, dujjon: .9, meringue: 1.04, chapssal: 1.3, kanlu: 1.36, sogeum: .82, gyulba: .72, uyu: 1.06, somsom: 1.12, popo: .95, soda: .88, bami: .7, hobbang: .86, byeol: 1.26, guma: .84, dodo: 1.28, bingsu: .94, moonbunny: 1.18, mallang: 1.1, heart: 1.2 };
