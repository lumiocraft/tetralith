import { Game, W, H, HIDDEN, ROT, TYPES } from './src/engine.js';
const $ = (id) => document.getElementById(id);
const CELL = 30, VIS = H - HIDDEN;
const THEMES = {
  neon: { I: '#f97316', O: '#fbbf24', T: '#a3e635', S: '#4ade80', Z: '#f87171', J: '#fb923c', L: '#ef4444' },
  classic: { I: '#e8892e', O: '#e8d13a', T: '#a3b83a', S: '#4cc74c', Z: '#e04545', J: '#c96a2b', L: '#b8860b' },
  mono: { I: '#f3ece2', O: '#ded5c7', T: '#c5b9a8', S: '#a99a88', Z: '#8b7d6c', J: '#6f6354', L: '#574d41' },
};
const S = { game: null, mode: 'marathon', theme: 'neon', sound: true, keys: new Set(), das: 0, arr: 0, dir: 0, soft: false, particles: [], flash: [], shake: 0, last: 0 };
const bctx = $('board').getContext('2d'), hctx = $('hold').getContext('2d'), nctx = $('next').getContext('2d');
const mhctx = $('mhold').getContext('2d'), mnctx = $('mnext').getContext('2d');

// ---- audio (synthesized, no assets) ----
let ac = null;
function tone(f, d = 0.08, type = 'square', v = 0.05, when = 0) {
  if (!S.sound) return; ac ||= new (window.AudioContext || window.webkitAudioContext)();
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + when;
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
}
const SFX = {
  move: () => tone(220, .03, 'triangle', .03), rotate: () => tone(330, .05, 'triangle', .04), hold: () => tone(180, .09, 'sine', .06),
  drop: () => { tone(90, .12, 'sine', .12); tone(60, .18, 'sine', .1); },
  clear: (n) => [0, 1, 2, 3].slice(0, n).forEach((i) => tone([523, 659, 784, 1047][i], .14, 'square', .05, i * .06)),
  level: () => [523, 784, 1047].forEach((f, i) => tone(f, .12, 'triangle', .06, i * .08)),
  over: () => [392, 330, 262, 196].forEach((f, i) => tone(f, .25, 'sawtooth', .05, i * .15)),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .2, 'triangle', .07, i * .1)),
};

function mixHex(a, b, t) { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const r = (A >> 16) + (((B >> 16) - (A >> 16)) * t), g = ((A >> 8) & 255) + ((((B >> 8) & 255) - ((A >> 8) & 255)) * t), bl = (A & 255) + (((B & 255) - (A & 255)) * t);
  return `rgb(${r | 0},${g | 0},${bl | 0})`; }
// ---- drawing ----
function block(c, x, y, size, color, alpha = 1) {
  c.save(); c.globalAlpha = alpha;
  const r = size * 0.18, p = 1.5, w = size - p * 2;
  c.fillStyle = color; c.beginPath(); c.roundRect(x + p, y + p, w, w, r); c.fill();
  c.strokeStyle = '#4a4742'; c.lineWidth = 1.5; c.stroke();
  c.restore();
}
function drawBoard() {
  const g = S.game, th = THEMES[S.theme], c = bctx; c.save();
  if (S.shake > 0 && !REDUCE) c.translate((Math.random() - .5) * S.shake, (Math.random() - .5) * S.shake);
  c.clearRect(-10, -10, 320, 620);
  c.fillStyle = '#171513'; c.fillRect(0, 0, 300, 600);
  c.strokeStyle = '#22201d'; c.lineWidth = 1; c.beginPath();
  for (let x = 1; x < W; x++) { c.moveTo(x * CELL + .5, 0); c.lineTo(x * CELL + .5, 600); }
  for (let y = 1; y < VIS; y++) { c.moveTo(0, y * CELL + .5); c.lineTo(300, y * CELL + .5); }
  c.stroke();
  for (let y = HIDDEN; y < H; y++) for (let x = 0; x < W; x++) { const t = g.board[y][x]; if (t) block(c, x * CELL, (y - HIDDEN) * CELL, CELL, th[t], 1, false); }
  if (!g.over) {
    const gy = g.ghostY();
    for (const [x, y] of ROT[g.cur.type][g.cur.rot]) {
      const gyy = gy + y - HIDDEN; if (gyy >= 0) { c.strokeStyle = mixHex(th[g.cur.type], '#171513', .45); c.lineWidth = 2; c.beginPath(); c.roundRect((g.cur.x + x) * CELL + 3, gyy * CELL + 3, CELL - 6, CELL - 6, 5); c.stroke(); }
    }
    for (const [x, y] of g.cells()) if (y >= HIDDEN) block(c, x * CELL, (y - HIDDEN) * CELL, CELL, th[g.cur.type], 1);
  }
  for (const f of S.flash) { c.fillStyle = mixHex('#ffffff', '#171513', 1 - f.a); c.fillRect(0, (f.y - HIDDEN) * CELL, 300, CELL); }
  for (const p of S.particles) { c.fillStyle = mixHex(p.color, '#171513', Math.min(1, Math.max(0, 1 - p.life))); c.fillRect(p.x, p.y, p.s, p.s); }
  c.restore();
}
function drawMini(ctx, types, w, h) {
  const th = THEMES[S.theme]; ctx.clearRect(0, 0, w, h); const s = 20;
  types.forEach((t, i) => {
    if (!t) return; const cells = ROT[t][0], xs = cells.map(c => c[0]), ys = cells.map(c => c[1]);
    const ox = (w - (Math.max(...xs) - Math.min(...xs) + 1) * s) / 2 - Math.min(...xs) * s, oy = 10 + i * 58 + (48 - (Math.max(...ys) - Math.min(...ys) + 1) * s) / 2 - Math.min(...ys) * s;
    for (const [x, y] of cells) block(ctx, ox + x * s, oy + y * s, s, th[t], t === S.game.hold && ctx === hctx && !S.game.canHold ? .35 : 1, false);
  });
}
function fmt(ms) { const s = ms / 1000, m = Math.floor(s / 60); return `${m}:${(s % 60).toFixed(1).padStart(4, '0')}`; }
function hud() {
  const g = S.game; $('score').textContent = g.score.toLocaleString(); $('lines').textContent = g.mode === 'sprint' ? `${g.lines} / 40` : g.lines; $('level').textContent = g.level;
  $('timeLabel').textContent = g.mode === 'ultra' ? 'Left' : 'Time'; $('time').textContent = fmt(g.mode === 'ultra' ? Math.max(0, 120000 - g.time) : g.time);
  const b = best(g.mode); $('best').textContent = b == null ? '-' : g.mode === 'sprint' ? fmt(b) : b.toLocaleString();
  drawMini(hctx, [g.hold], 96, 72); drawMini(nctx, g.next, 96, 300);
  // compact mobile HUD (hidden on desktop): scaled copies of the side panels
  $('mscore').textContent = g.score.toLocaleString();
  $('mlines').textContent = g.mode === 'sprint' ? `${g.lines} / 40 lines` : `${g.lines} lines, lv ${g.level}`;
  $('mtime').textContent = (g.mode === 'ultra' ? 'left ' : '') + fmt(g.mode === 'ultra' ? Math.max(0, 120000 - g.time) : g.time);
  mhctx.drawImage($('hold'), 0, 0, 96, 72, 0, 0, 56, 44);
  mnctx.clearRect(0, 0, 56, 44); mnctx.drawImage($('next'), 0, 0, 96, 58, 0, 3, 56, 34);
}
const best = (m) => { const v = localStorage.getItem('tetralith:best:' + m) || localStorage.getItem('lumio-blocks:best:' + m); return v == null ? null : +v; };
function saveBest(g) {
  const prev = best(g.mode); let score = g.mode === 'sprint' ? (g.won ? g.time : null) : g.score;
  if (score == null) return false; const better = prev == null || (g.mode === 'sprint' ? score < prev : score > prev);
  if (better) localStorage.setItem('tetralith:best:' + g.mode, String(Math.round(score))); return better;
}
function toast(text, color) { const t = $('toast'); t.textContent = text; t.style.color = color; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show'); }
function burst(y, n, color) { if (REDUCE) return; for (let i = 0; i < n; i++) S.particles.push({ x: Math.random() * 300, y: (y - HIDDEN) * CELL + 15, vx: (Math.random() - .5) * 5, vy: -Math.random() * 4 - 1, life: 1, s: 2 + Math.random() * 3, color }); }

function handle(events) {
  const g = S.game;
  for (const e of events) {
    if (e.type === 'move') SFX.move(); if (e.type === 'rotate') SFX.rotate(); if (e.type === 'hold') SFX.hold();
    if (e.type === 'drop') { SFX.drop(); S.shake = 3; }
    if (e.type === 'clear') {
      SFX.clear(e.lines); S.shake = 4 + e.lines * 2;
      const lc = g.lastClear, th = THEMES[S.theme];
      const names = ['', 'SINGLE', 'DOUBLE', 'TRIPLE', 'TETRIS'];
      let label = (lc.spin ? (lc.spin === 'mini' ? 'T-SPIN MINI ' : 'T-SPIN ') : '') + names[e.lines]; if (lc.b2b) label = 'B2B ' + label; if (lc.combo > 0) label += `  x${lc.combo}`;
      toast(label.trim(), e.lines === 4 || lc.spin ? th.T : th.I);
      for (let y = H - 1; y >= HIDDEN; y--) {} // flash rows are computed from the lock position below
      S.flash.push({ y: Math.max(HIDDEN, Math.min(H - 1, g.cur ? g.cur.y : H - 1)), a: .7 }); burst(g.cur.y, 26 + e.lines * 12, th.I);
    }
    if (e.type === 'lock' && !e.cleared && g.lastClear && g.lastClear.spin) toast('T-SPIN', THEMES[S.theme].T);
    if (e.type === 'level') { SFX.level(); toast('LEVEL ' + e.level, '#fbbf24'); }
    if (e.type === 'over' || e.type === 'win') end(e.type === 'win');
  }
}
function end(won) {
  const g = S.game, nb = saveBest(g); won ? SFX.win() : SFX.over();
  $('endTitle').textContent = g.mode === 'sprint' ? (won ? 'Sprint complete' : 'Game over') : g.mode === 'ultra' ? 'Time!' : 'Game over';
  $('endInfo').innerHTML = `Score <b>${g.score.toLocaleString()}</b><br>${g.lines} lines, level ${g.level}, ${fmt(g.time)}${nb ? '<br><b style="color:#fbbf24">New best!</b>' : ''}`;
  $('end').classList.remove('hidden');
}

// ---- input ----
const DAS = 140, ARR = 28;
function press(a) {
  const g = S.game; if (!g || g.over) return;
  if (a === 'pause' && (!$('menu').classList.contains('hidden') || !$('end').classList.contains('hidden'))) return;
  if (g.paused && a !== 'pause') return;
  if (a === 'left') { S.dir = -1; S.das = 0; S.arr = 0; handle2(g.move(-1)); }
  if (a === 'right') { S.dir = 1; S.das = 0; S.arr = 0; handle2(g.move(1)); }
  if (a === 'down') S.soft = true;
  if (a === 'cw') g.rotate(1); if (a === 'ccw') g.rotate(-1);
  if (a === 'drop') g.hardDrop(); if (a === 'hold') g.holdPiece();
  if (a === 'pause') togglePause();
  handle(g.drain());
}
function handle2() {}
function release(a) {
  if (a === 'down') S.soft = false;
  if ((a === 'left' && S.dir === -1) || (a === 'right' && S.dir === 1)) { S.dir = 0; if (S.keys.has('ArrowLeft')) { S.dir = -1; S.das = 0; } else if (S.keys.has('ArrowRight')) { S.dir = 1; S.das = 0; } }
}
const MAP = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'cw', x: 'cw', X: 'cw', z: 'ccw', Z: 'ccw', ' ': 'drop', c: 'hold', C: 'hold', Shift: 'hold', p: 'pause', P: 'pause', Escape: 'pause' };
addEventListener('keydown', (e) => {
  const a = MAP[e.key]; if (!a || e.repeat) { if (a) e.preventDefault(); return; } e.preventDefault();
  if (!$('menu').classList.contains('hidden') || !$('end').classList.contains('hidden')) { if (e.key === 'Enter' || e.key === ' ') { /* handled by buttons */ } return; }
  S.keys.add(e.key); press(a);
});
addEventListener('keyup', (e) => { const a = MAP[e.key]; if (a) { S.keys.delete(e.key); release(a); } });
document.querySelectorAll('#touch button, #mpause').forEach((b) => {
  const a = b.dataset.a; b.addEventListener('pointerdown', (e) => { e.preventDefault(); S.keys.add('t' + a); press(a); }); 
  const up = () => { S.keys.delete('t' + a); release(a); }; b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
});
function togglePause() { const g = S.game; if (!g || g.over) return; g.paused = !g.paused; $('pause').classList.toggle('hidden', !g.paused); }
$('resume').onclick = togglePause;
document.addEventListener('visibilitychange', () => { if (document.hidden && S.game && !S.game.over && !S.game.paused) togglePause(); });

// ---- loop ----
function tick(now) {
  const dt = Math.min(50, now - S.last || 16); S.last = now; const g = S.game;
  // The game behind the menu is an idle backdrop: it must not run, or its clock ticks up
  // and after a couple of minutes it tops out and the game-over screen appears over the menu.
  const menuOpen = !$('menu').classList.contains('hidden');
  if (g && !g.paused && !g.over && !menuOpen) {
    if (S.dir) { S.das += dt; if (S.das >= DAS) { S.arr += dt; while (S.arr >= ARR) { S.arr -= ARR; g.move(S.dir); } } }
    if (S.soft) { S.softT = (S.softT || 0) + dt; while (S.softT >= 28) { S.softT -= 28; g.softDrop(); } }
    g.step(dt); handle(g.drain());
  }
  for (const p of S.particles) { p.x += p.vx; p.y += p.vy; p.vy += .15; p.life -= dt / 700; }
  S.particles = S.particles.filter((p) => p.life > 0);
  for (const f of S.flash) f.a -= dt / 300; S.flash = S.flash.filter((f) => f.a > 0);
  S.shake = Math.max(0, S.shake - dt / 40);
  document.body.classList.toggle('overlay-open', !$('menu').classList.contains('hidden') || !$('end').classList.contains('hidden'));
  if (g) { drawBoard(); hud(); }
  requestAnimationFrame(tick);
}
function start(seed) {
  S.game = new Game({ mode: S.mode, seed }); S.dir = 0; S.soft = false; S.keys.clear(); S.particles = []; S.flash = [];
  ['menu', 'end', 'pause'].forEach((id) => $(id).classList.add('hidden'));
}
$('start').onclick = () => start(); $('again').onclick = () => start();
$('toMenu').onclick = () => { $('end').classList.add('hidden'); $('menu').classList.remove('hidden'); };
$('modes').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; S.mode = b.dataset.mode; document.querySelectorAll('#modes button').forEach((x) => x.classList.toggle('on', x === b)); };
$('theme').onchange = (e) => { S.theme = e.target.value; localStorage.setItem('tetralith:theme', S.theme); };
$('sound').onchange = (e) => { S.sound = e.target.checked; };
S.theme = localStorage.getItem('tetralith:theme') || localStorage.getItem('lumio-blocks:theme') || 'neon'; $('theme').value = S.theme;
function fit() {
  const mobile = matchMedia('(max-width:700px),(pointer:coarse)').matches;
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sh = document.querySelector('.shell');
  sh.style.zoom = 1;
  // The shell is as wide as the window; what has to fit is the row of panels inside it.
  const kids = [...sh.children].filter((el) => el.offsetWidth > 0);
  const w = kids.reduce((a, el) => a + el.offsetWidth, 0) + 20 * Math.max(0, kids.length - 1);
  const h = sh.offsetHeight || 640;
  const k = Math.min(2, (innerHeight - (mobile ? 236 : 20)) / h, innerWidth / (w || 330));
  sh.style.zoom = k;
  sh.style.paddingTop = mobile ? Math.round(68 / k) + 'px' : '';
}
addEventListener('resize', fit); fit();
// test/demo hooks: ?seed=123&mode=sprint autostarts a deterministic game
const q = new URLSearchParams(location.search);
if (q.get('seed') || q.get('test')) window.__tetralith = { S, press, start, step: (ms) => { S.game.step(ms); handle(S.game.drain()); }, handle };
if (q.get('seed')) { S.mode = q.get('mode') || 'marathon'; start(+q.get('seed')); }
S.game ||= new Game({ seed: 7 }); // idle backdrop behind the menu
requestAnimationFrame(tick);
