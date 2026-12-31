// 표정 그림판(아틀라스): 손으로 그린 특별한 눈과 입. 평소의 눈은 셰이더가 유리구슬처럼 그린다(figure.js)
import * as THREE from '../../vendor/three-slim.js';
const CELL = 192, COLS = 8, ROWS = 4, INK = '#3A2029';

function drawEye(c, id) {
  c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = INK; c.fillStyle = INK; c.lineWidth = 15;
  const oval = (rx, ry, y = 0) => { c.beginPath(); c.ellipse(0, y, rx, ry, 0, 0, 7); c.fill(); };
  const shine = (x, y, r, a = 1) => { c.fillStyle = `rgba(255,255,255,${a})`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const bead = (rx, ry, y = 0) => { const g = c.createRadialGradient(0, y + ry * .75, ry * .1, 0, y + ry * .55, ry * .95); g.addColorStop(0, '#8A5144'); g.addColorStop(.55, '#51303A'); g.addColorStop(1, '#2C171F'); c.fillStyle = g; c.beginPath(); c.ellipse(0, y, rx, ry, 0, 0, 7); c.fill(); };
  switch (id) {
    case 0: bead(40, 47); shine(-13, -17, 14); shine(14, 19, 6.5, .8); break;
    case 1: c.beginPath(); c.moveTo(-38, 2); c.quadraticCurveTo(0, 16, 38, 2); c.stroke(); break;
    case 2: c.lineWidth = 17; c.beginPath(); c.moveTo(-42, 18); c.quadraticCurveTo(-26, -24, 0, -24); c.quadraticCurveTo(26, -24, 42, 18); c.stroke(); break;
    case 3: c.beginPath(); c.moveTo(-42, -6); c.quadraticCurveTo(0, 32, 42, -6); c.stroke(); break;
    case 4: bead(39, 43, 4); shine(-12, -8, 13); shine(10, 24, 15, .55); break;
    case 5: {
      bead(52, 58); const g = c.createRadialGradient(0, 30, 4, 0, 24, 46); g.addColorStop(0, 'rgba(255,190,214,.95)'); g.addColorStop(1, 'rgba(255,190,214,0)');
      c.fillStyle = g; c.beginPath(); c.ellipse(0, 10, 46, 46, 0, 0, 7); c.fill(); shine(-17, -23, 18); shine(19, 14, 10); shine(-16, 24, 6.5, .9); break;
    }
    case 6: { const g = c.createLinearGradient(0, -50, 0, 50); g.addColorStop(0, '#FF7FA6'); g.addColorStop(1, '#FF4E84'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 48); c.bezierCurveTo(-76, -2, -52, -60, 0, -26); c.bezierCurveTo(52, -60, 76, -2, 0, 48); c.fill(); shine(-23, -21, 10, .95); break; }
    case 7: c.lineWidth = 17; c.beginPath(); c.moveTo(-32, -32); c.quadraticCurveTo(4, -14, 28, 0); c.quadraticCurveTo(4, 14, -32, 32); c.stroke(); break;
    case 8: c.fillStyle = '#FFB52E'; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 26 : 58, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.lineWidth = 12; c.strokeStyle = '#FFB52E'; c.stroke(); c.fill(); shine(-12, -14, 9, .95); break;
    case 9: bead(38, 42, 6); shine(-10, 8, 9); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(-70, 8); c.quadraticCurveTo(-6, -22, 60, -8); c.lineTo(60, -80); c.lineTo(-70, -80); c.fill();
      c.globalCompositeOperation = 'source-over'; c.strokeStyle = INK; c.lineWidth = 12; c.beginPath(); c.moveTo(-46, 4); c.quadraticCurveTo(-6, -19, 42, -9); c.stroke(); break;
    case 10: c.lineWidth = 16; c.beginPath(); c.moveTo(-38, -22); c.quadraticCurveTo(0, -4, 38, -22); c.stroke(); { const g = c.createLinearGradient(0, -8, 0, 76); g.addColorStop(0, 'rgba(140,208,255,.75)'); g.addColorStop(1, '#8AD2FF'); c.fillStyle = g; } c.beginPath(); c.moveTo(-14, -8); c.lineTo(14, -8); c.lineTo(20, 60); c.quadraticCurveTo(0, 84, -20, 60); c.closePath(); c.fill(); shine(-6, 44, 6, .9); break;
    case 11: bead(38, 44, 4); shine(-11, -6, 12); c.strokeStyle = INK; c.lineWidth = 14; c.beginPath(); c.moveTo(-46, -50); c.lineTo(34, -32); c.stroke(); break;
    case 12: bead(44, 50); shine(-13, -18, 11); shine(13, 20, 5, .8); break;
    case 13: c.lineWidth = 10; c.beginPath(); for (let i = 0; i < 60; i++) { const a = i / 60 * 5.2 * Math.PI, r = 5 + i * .78; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke(); break;
    case 14: c.lineWidth = 15; c.beginPath(); c.moveTo(-36, 0); c.lineTo(36, 0); c.stroke(); break;
    case 15: oval(44, 50); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(1, 2, 29, 37, 0, 0, 7); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(-10, -13, 11, 0, 7); c.fill(); c.beginPath(); c.arc(11, 17, 5.5, 0, 7); c.fill(); break;
  }
}
function drawMouth(c, id) {
  c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = INK; c.fillStyle = INK; c.lineWidth = 11.5;
  const tongue = '#FF8CA5', inner = '#8C3449', clip = (f) => { c.save(); c.clip(); f(); c.restore(); }, tng = (x, y, rx, ry) => { c.fillStyle = tongue; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.32)'; c.beginPath(); c.ellipse(x - rx * .3, y - ry * .55, rx * .28, ry * .16, -.3, 0, 7); c.fill(); };
  switch (id) {
    case 16: c.beginPath(); c.moveTo(-44, -7); c.bezierCurveTo(-42, 21, -4, 24, 0, -7); c.bezierCurveTo(4, 24, 42, 21, 44, -7); c.stroke(); break;
    case 17: c.beginPath(); c.moveTo(-34, -8); c.quadraticCurveTo(0, 28, 34, -8); c.stroke(); break;
    case 18: c.fillStyle = inner; c.beginPath(); c.moveTo(-40, -20); c.quadraticCurveTo(0, -11, 40, -20); c.bezierCurveTo(47, 26, 26, 50, 0, 50); c.bezierCurveTo(-26, 50, -47, 26, -40, -20); c.closePath(); c.fill(); clip(() => tng(0, 47, 29, 24)); c.lineWidth = 9.5; c.stroke(); break;
    case 19: c.beginPath(); c.moveTo(-26, 0); c.lineTo(26, 0); c.stroke(); break;
    case 20: c.beginPath(); c.moveTo(-32, 14); c.quadraticCurveTo(0, -20, 32, 14); c.stroke(); break;
    case 21: c.beginPath(); c.moveTo(-46, 4); c.bezierCurveTo(-32, -18, -18, 22, 0, 2); c.bezierCurveTo(16, -18, 30, 20, 46, 0); c.stroke(); break;
    case 22: c.fillStyle = inner; c.beginPath(); c.ellipse(0, 4, 17, 21, 0, 0, 7); c.fill(); clip(() => tng(0, 24, 13, 11)); c.lineWidth = 9; c.stroke(); break;
    case 23: c.beginPath(); c.moveTo(-42, -13); c.bezierCurveTo(-40, 15, -4, 17, 0, -12); c.bezierCurveTo(4, 17, 40, 15, 42, -13); c.stroke(); c.fillStyle = inner; c.beginPath(); c.moveTo(-23, 11); c.quadraticCurveTo(0, 2, 23, 11); c.bezierCurveTo(27, 44, 16, 60, 0, 60); c.bezierCurveTo(-16, 60, -27, 44, -23, 11); c.fill(); clip(() => tng(0, 57, 19, 18)); c.lineWidth = 8.5; c.stroke(); break;
    case 24: c.beginPath(); c.moveTo(-10, -26); c.bezierCurveTo(26, -30, 24, 0, -4, 0); c.bezierCurveTo(26, 0, 26, 30, -10, 26); c.stroke(); break;
    case 25: c.fillStyle = tongue; c.beginPath(); c.moveTo(-15, 6); c.lineTo(17, 6); c.quadraticCurveTo(20, 46, 1, 46); c.quadraticCurveTo(-18, 46, -15, 6); c.fill(); c.lineWidth = 8; c.stroke(); c.lineWidth = 11.5; c.beginPath(); c.moveTo(-36, -8); c.quadraticCurveTo(0, 26, 36, -8); c.stroke(); break;
    case 26: c.fillStyle = 'rgba(160,215,255,.95)'; c.beginPath(); c.moveTo(20, 8); c.quadraticCurveTo(42, 44, 26, 54); c.quadraticCurveTo(8, 48, 20, 8); c.fill(); c.beginPath(); c.moveTo(-34, -6); c.quadraticCurveTo(0, 24, 34, -6); c.stroke(); break;
    case 27: c.beginPath(); c.moveTo(-26, 14); c.quadraticCurveTo(-7, 9, 0, -9); c.quadraticCurveTo(7, 9, 26, 14); c.stroke(); break;
    case 28: c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-44, -14); c.quadraticCurveTo(0, 2, 44, -14); c.quadraticCurveTo(38, 30, 0, 32); c.quadraticCurveTo(-38, 30, -44, -14); c.closePath(); c.fill(); c.lineWidth = 10; c.stroke(); break;
    case 29: c.beginPath(); c.moveTo(-26, 4); c.quadraticCurveTo(-12, -14, 0, 4); c.quadraticCurveTo(12, 20, 26, 4); c.stroke(); break;
    case 30: c.beginPath(); c.moveTo(-17, -4); c.quadraticCurveTo(0, 12, 17, -4); c.stroke(); break;
  }
}
let atlas = null;
export function faceAtlas() {
  if (atlas) return atlas; const cv = document.createElement('canvas'); cv.width = CELL * COLS; cv.height = CELL * ROWS; const c = cv.getContext('2d');
  for (let i = 0; i < 32; i++) { c.save(); c.translate((i % COLS + .5) * CELL, (Math.floor(i / COLS) + .5) * CELL); if (i < 16) drawEye(c, i); else drawMouth(c, i); c.restore(); }
  atlas = new THREE.CanvasTexture(cv); atlas.flipY = false; atlas.premultiplyAlpha = true; atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.magFilter = THREE.LinearFilter; atlas.anisotropy = 4; return atlas;
}
