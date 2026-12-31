// 어디로 갈까: 모든 화면 이동은 여기를 지난다
import { wipe, moving } from './nav.js';
import { S } from '../core/store.js';
import { closeAll } from './ui.js';
import { Run } from '../game/run.js';
import { stageOf } from '../data/stages.js';
import { dayKey } from '../core/util.js';
const lazy = {}; const use = (n) => lazy[n] || (lazy[n] = import(`./${n}.js`));
let leave = null, where = '';
export const at = () => where;
async function swap(name, enter, exit, opt) { if (moving()) return; closeAll(); const f = async () => { if (leave) leave(); leave = exit; where = name; await enter(); }; await (opt?.boot ? f() : wipe(f, opt)); }   // 앱을 켤 때는 로딩 화면이 이미 덮고 있으니 넘기는 연출이 필요 없다
export async function goHome(o) { const m = await use('home'); await swap('home', () => m.showHome(o), () => m.leaveHome(), o); }
async function play(o) { const p = await use('play'), r = await use('result'); await swap('play', () => p.startPlay({ onEnd: r.showResult, onExit: () => o.stage ? go('journey', o.stage.ch) : goHome(), ...o }), () => p.leavePlay()); }
export async function go(to, arg) {
  if (moving()) return; const home = async () => (await use('home'));
  switch (to) {
    case 'home': return goHome(arg);
    case 'classic': { const o = arg?.fresh ? null : S.run.classic; let run = null; if (o) try { run = Run.load(o, stageOf); } catch (e) { S.run.classic = null; } return play({ mode: 'classic', resume: run }); }
    case 'daily': { const d = await use('daily'); if (arg !== 'start' && !arg?.vs) return d.openDaily(); const v = arg?.vs || d.vs(), day = arg?.vs ? v.d : dayKey(), o = S.run.daily; let run = null; if (o && o.day === day) try { run = Run.load(o, stageOf); } catch (e) {} else S.run.daily = null; return play({ mode: 'daily', day, vs: v && v.d === day ? v : null, resume: run }); }
    case 'stage': return play({ mode: 'stage', stage: stageOf(arg) });
    case 'journey': { const m = await use('journey'); return swap('journey', () => m.showJourney(arg), () => m.leaveJourney()); }
    case 'gacha': { const m = await use('gacha'); return swap('gacha', () => m.showGacha(arg), () => m.leaveGacha()); }
    case 'photo': { const m = await use('photo'); return swap('photo', () => m.showPhoto(arg), () => m.leavePhoto()); }
    case 'pic': { const p = await use('photo'), s = (await home()).hung(); return s && p.openPic(s); }
    case 'book': return (await use('book')).openBook(arg); case 'profile': return (await use('book')).openProfile(arg);
    case 'diary': return (await use('diary')).openDiary(arg);
    case 'mail': return (await use('letters')).openMail(arg);
    case 'mission': return (await use('panels')).openMissions(); case 'attend': return (await use('panels')).openAttend(); case 'settings': return (await use('panels')).openSettings(); case 'fortune': return (await use('panels')).openFortune();
  }
}
