// 소리. 배경음악·ASMR·목소리는 녹음, 음정이 있는 소리는 즉석에서 연주한다(그래서 콤보가 멜로디가 된다).
import { S } from '../core/store.js';
let C = null, out, bgmG, sfxG, lp, rev, pack = null, buf = {}, bgmBuf = {}, cur = null, want = null, ready = false;
const base = new URL('../../assets/audio/', import.meta.url).href;
const now = () => C.currentTime;
const PENTA = [0, 2, 4, 7, 9]; const deg = (i) => { i = Math.round(i) || 0; return 60 + Math.floor(i / 5) * 12 + PENTA[((i % 5) + 5) % 5]; }; const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export const audio = {
  get on() { return ready && C.state === 'running'; },
  // 첫 터치에서 깨운다
  unlock() {
    if (C) { if (C.state !== 'running') C.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}      // 듣던 음악을 끊지 않고, 무음 모드도 존중한다
    C = new AC({ latencyHint: 'interactive' }); C.resume().catch(() => {});
    const comp = C.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .16; comp.connect(C.destination);
    out = C.createGain(); out.gain.value = .95; out.connect(comp); lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 18000; lp.Q.value = .3; bgmG = C.createGain(); bgmG.gain.value = 0; bgmG.connect(lp); lp.connect(out);
    sfxG = C.createGain(); sfxG.connect(out); rev = C.createConvolver(); const n = C.sampleRate * 1.3, ir = C.createBuffer(2, n, C.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let q = 0; for (let i = 0; i < n; i++) { q = q * .55 + (Math.random() * 2 - 1) * .45; d[i] = q * (1 - i / n) ** 3.2 * .5; } } rev.buffer = ir; const rg = C.createGain(); rg.gain.value = .5; rev.connect(rg); rg.connect(out);
    ready = true; this.apply(); this.loadPack(); if (want) this.bgm(want);
  },
  suspend(h) { if (!C) return; if (h) C.suspend().catch(() => {}); else C.resume().catch(() => {}); },
  apply() { if (!C) return; sfxG.gain.setTargetAtTime(S.opt.sfx ? 1 : 0, now(), .03); bgmG.gain.setTargetAtTime(S.opt.bgm ? .5 : 0, now(), .12); if (S.opt.bgm && want && !cur) this.bgm(want); },
  async loadPack() {
    try {
      const [j, b] = await Promise.all([fetch(base + 'pack.json').then(r => r.json()), fetch(base + 'pack.bin').then(r => r.arrayBuffer())]); pack = j;
      const dec = (o) => new Promise((ok) => { const p = C.decodeAudioData(b.slice(o[0], o[0] + o[1]), ok, () => ok(null)); p && p.catch && p.catch(() => {}); });
      const trim = (a) => { if (!a) return null; const d = a.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < .012) i++; a.at = Math.max(0, i / a.sampleRate - .002); return a; };
      const jobs = []; for (const k in j.sfx) { buf[k] = []; j.sfx[k].forEach((o, i) => jobs.push(dec(o).then(a => { if (a) buf[k].push(trim(a)); }))); } for (const k in j.voice) jobs.push(dec(j.voice[k]).then(a => { if (a) buf['v:' + k] = [trim(a)]; })); await Promise.all(jobs); if (want) this.bgm(want);
    } catch (e) { pack = pack || { sfx: {}, voice: {}, bgm: {} }; }
  },
  play(k, { gain = 1, rate = 1, delay = 0, wet = 0, pan = 0 } = {}) {
    const list = buf[k]; if (!ready || !list || !list.length) return false; const a = list[Math.floor(Math.random() * list.length)], s = C.createBufferSource(), g = C.createGain(); s.buffer = a; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); let e = g; if (pan && C.createStereoPanner) { const p = C.createStereoPanner(); p.pan.value = pan; g.connect(p); e = p; } e.connect(sfxG); if (wet) { const w = C.createGain(); w.gain.value = wet; e.connect(w); w.connect(rev); } s.start(now() + delay, a.at || 0); return s;
  },
  // 마림바와 오르골 사이의 톤
  tone(m, { t = 0, g = .2, d = .5, type = 'sine', bright = .3, wet = .3, slide = 0 } = {}) {
    if (!ready || !S.opt.sfx || !Number.isFinite(m)) return; const f = hz(m), T = now() + t, e = C.createGain(); e.gain.setValueAtTime(0.0001, T); e.gain.linearRampToValueAtTime(g, T + .004); e.gain.exponentialRampToValueAtTime(.0004, T + d); e.connect(sfxG); if (wet) { const w = C.createGain(); w.gain.value = wet; e.connect(w); w.connect(rev); }
    const o = C.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, T); if (slide) o.frequency.exponentialRampToValueAtTime(hz(m + slide), T + d * .6); o.connect(e); o.start(T); o.stop(T + d + .02);
    if (bright) { const o2 = C.createOscillator(), g2 = C.createGain(); o2.frequency.value = f * 3.98; g2.gain.setValueAtTime(g * bright, T); g2.gain.exponentialRampToValueAtTime(.0003, T + d * .28); o2.connect(g2); g2.connect(e.context ? sfxG : sfxG); o2.start(T); o2.stop(T + d * .3); }
  },
  noise(d = .06, { f = 1800, g = .12, t = 0, q = .8 } = {}) { if (!ready) return; const T = now() + t, n = Math.ceil(C.sampleRate * d), b = C.createBuffer(1, n, C.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = C.createBufferSource(), fl = C.createBiquadFilter(), e = C.createGain(); s.buffer = b; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; e.gain.value = g; s.connect(fl); fl.connect(e); e.connect(sfxG); s.start(T); },

  // ---------- 게임에서 부르는 이름들 ----------
  tap() { this.tone(76, { g: .09, d: .09, bright: .1, wet: 0, slide: 4 }); },
  back() { this.tone(71, { g: .08, d: .1, bright: .1, wet: 0, slide: -4 }); },
  open() { [0, 2, 4].forEach((k, i) => this.tone(deg(k + 5), { t: i * .045, g: .075, d: .32 })); },
  lift() { if (!this.play('squish', { gain: .22, rate: 1.7 + Math.random() * .3 })) this.tone(67, { g: .08, d: .1, slide: 5, bright: 0 }); this.tone(72, { g: .05, d: .12, slide: 5, bright: 0, wet: .1 }); },
  nope() { this.tone(62, { g: .09, d: .16, slide: -3, bright: 0, wet: .1 }); },
  land(n = 3) { if (!this.play('place', { gain: .85, rate: 1.22 - Math.min(n, 9) * .035 + Math.random() * .06 })) { this.tone(55 - n * .5, { g: .22, d: .13, slide: -5, bright: 0, wet: .05 }); this.noise(.05, { f: 900, g: .12 }); } this.tone(deg(n % 5) - 12, { g: .05, d: .16, bright: 0, wet: .15 }); },
  // k번째 방울: 콤보가 높을수록 높은 음에서 시작해 줄을 따라 올라간다
  pop(k, tot, combo = 1, big = 1) { const every = tot > 12 ? 2 : 1; if (k % every === 0) this.tone(deg(Math.min(combo - 1, 9) + Math.floor(k / every)), { g: .13, d: .42, wet: .35, bright: .28 }); if (!this.play('pop', { gain: .42, rate: .92 + k * .025 + Math.random() * .1, pan: (Math.random() - .5) * .5 })) this.noise(.05, { f: 1500 + k * 120, g: .1 }); },
  chord(combo, n) { const r = [[0, 4, 7], [5, 9, 12], [7, 11, 14], [9, 12, 16]][(combo - 1) % 4]; r.forEach((m, i) => this.tone(60 + m + (n > 2 ? 12 : 0), { t: .02 + i * .03, g: .07 + n * .012, d: .9, wet: .5 })); this.tone(36 + r[0] % 12, { g: .16, d: .5, bright: 0, wet: 0 }); },
  crack(big) { if (!this.play(big ? 'shatter' : 'crack', { gain: big ? .95 : .8, rate: .94 + Math.random() * .14 })) for (let i = 0; i < 6; i++) this.noise(.018, { f: 3200 + Math.random() * 2600, g: .2, t: i * .022 + Math.random() * .012, q: 2 }); },
  squish(r = 1) { if (!this.play('squish', { gain: .5, rate: r * (.95 + Math.random() * .12) })) this.tone(58, { g: .1, d: .2, slide: 6, bright: 0 }); },
  boing(p = 0) { this.tone(60 + p, { g: .12, d: .22, slide: 9, bright: .05, wet: .1 }); this.tone(67 + p, { t: .06, g: .06, d: .2, slide: -5, bright: 0, wet: .1 }); },
  candy(n = 1) { this.play('candy', { gain: .5, rate: 1 + Math.random() * .1 }); for (let i = 0; i < Math.min(n, 5); i++) this.tone(deg(10 + i), { t: i * .05, g: .06, d: .3, wet: .4 }); },
  paper() { this.play('paper', { gain: .8 }); }, peel() { this.play('peel', { gain: .8 }); }, shutter() { if (!this.play('shutter', { gain: .8 })) this.noise(.08, { f: 2600, g: .3 }); }, stamp() { if (!this.play('stamp', { gain: 1 })) this.tone(48, { g: .3, d: .12, slide: -7, bright: 0, wet: 0 }); },
  win() { [0, 2, 4, 5, 7, 9].forEach((k, i) => this.tone(deg(k + 5), { t: i * .085, g: .12, d: .8, wet: .5 })); [60, 64, 67, 72].forEach(m => this.tone(m, { t: .56, g: .09, d: 1.6, wet: .6 })); },
  lose() { [9, 7, 4, 2].forEach((k, i) => this.tone(60 + k, { t: i * .16, g: .09, d: .6, wet: .5, bright: .15 })); },
  star(i) { this.tone(deg(5 + i * 2), { g: .16, d: .9, wet: .5 }); this.tone(deg(7 + i * 2), { t: .06, g: .1, d: .8, wet: .5 }); },
  secret() { [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].forEach((k, i) => this.tone(deg(k + 5), { t: i * .05, g: .09, d: 1.2, wet: .7 })); },
  tick() { this.tone(84, { g: .05, d: .05, bright: 0, wet: 0 }); },

  // ---------- 목소리 ----------
  say(k, rate = 1.16) { if (S.opt.voice && S.opt.sfx) this.play('v:' + k, { gain: .85, rate, wet: .06 }); },
  // 말풍선이 찍히는 동안 나는 '말랑어'. 친구마다 음높이가 다르다
  babble(text, pitch = 1) {
    if (!ready || !S.opt.voice || !S.opt.sfx) return; const n = Math.min(12, Math.ceil(text.replace(/[^가-힣a-z0-9]/gi, '').length / 1.7)); let any = false;
    for (let i = 0; i < n; i++) { const c = text.charCodeAt(i * 2 % text.length) % 20, r = pitch * (1.24 + (c % 5) * .035 + (i === n - 1 && /[?!]/.test(text) ? .14 : 0)); any = this.play('v:b' + c, { gain: .34, rate: r, delay: i * .078 }) || any; if (!any) this.tone(64 + (c % 7) + (pitch - 1) * 12, { t: i * .07, g: .035, d: .07, bright: 0, wet: 0, type: 'triangle' }); }
  },

  // ---------- 배경음악 ----------
  async bgm(name) {
    want = name; if (!ready || !S.opt.bgm) return; if (cur && cur.name === name) return; const token = this._tk = (this._tk || 0) + 1;
    if (!bgmBuf[name]) { try { const b = await fetch(base + 'bgm_' + name + '.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }); bgmBuf[name] = await new Promise((ok, no) => { const p = C.decodeAudioData(b, ok, no); p && p.catch && p.catch(() => {}); }); } catch (e) { return; } }
    if (token !== this._tk) return; const old = cur; if (old) { old.g.gain.setTargetAtTime(0, now(), .35); old.s.stop(now() + 2); }
    const info = pack && pack.bgm && pack.bgm[name] || {}, a = bgmBuf[name], s = C.createBufferSource(), g = C.createGain(); s.buffer = a; s.loop = true; s.loopStart = info.loopStart || .05; s.loopEnd = Math.min(a.duration - .02, info.loopEnd || a.duration - .05); g.gain.value = 0; g.gain.setTargetAtTime(1, now() + .1, .5); s.connect(g); g.connect(bgmG); s.start(0, s.loopStart); cur = { name, s, g };
    for (const k in bgmBuf) if (k !== name) delete bgmBuf[k];
  },
  // 위기면 물속처럼 먹먹하게, 콤보면 맑게
  mood(x) { if (C) lp.frequency.setTargetAtTime(x < 0 ? 900 : 18000, now(), .5); },
  duck(sec = .5, to = .25) { if (!C || !S.opt.bgm) return; const t = now(); bgmG.gain.cancelScheduledValues(t); bgmG.gain.setTargetAtTime(.5 * to, t, .05); bgmG.gain.setTargetAtTime(.5, t + sec, .35); },
};

// 소리가 말썽을 부려도 게임은 멈추지 않는다
let told = false; const hush = (k, e) => { if (!told) { told = true; console.warn('소리 오류', k, e && e.message); } };
for (const k of Object.keys(audio)) if (typeof audio[k] === 'function') { const f = audio[k]; audio[k] = function (...a) { try { const r = f.apply(this, a); return r && typeof r.catch === 'function' ? r.catch((e) => hush(k, e)) : r; } catch (e) { hush(k, e); return false; } }; }

// ---------- 진동 ----------
let sw = null;
export function haptic(kind = 'light') {
  if (!S.opt.haptic) return; const P = { tick: 6, light: 10, mid: 18, heavy: 30, pop: [8, 22, 10], win: [14, 40, 14, 40, 28] }[kind] || 10;
  if (navigator.vibrate) { try { navigator.vibrate(P); } catch (e) {} return; }
  try { if (!sw) { const l = document.createElement('label'); l.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none'; l.setAttribute('aria-hidden', 'true'); const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1; l.append(i); document.body.append(l); sw = l; } if (kind !== 'tick') sw.click(); } catch (e) {}
}
