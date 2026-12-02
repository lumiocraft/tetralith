// Lumio Tetralith engine: Tetris Guideline rules (SRS, 7-bag, hold, ghost, lock delay, T-spins, back-to-back, combos).
// Pure and deterministic: no DOM, no timers. Drive it with step(dtMs) and the input methods.
export const W = 10, H = 22, HIDDEN = 2; // rows 0-1 are above the visible field
export const TYPES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
const SHAPES = {
  I: ['....', 'XXXX', '....', '....'],
  O: ['.XX.', '.XX.', '....', '....'],
  T: ['.X.', 'XXX', '...'],
  S: ['.XX', 'XX.', '...'],
  Z: ['XX.', '.XX', '...'],
  J: ['X..', 'XXX', '...'],
  L: ['..X', 'XXX', '...'],
};
function cells(rows) { const c = []; rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === 'X') c.push([x, y]); })); return c; }
function rotateCW(rows) { const n = rows.length; return Array.from({ length: n }, (_, y) => [...rows[0]].map((_, x) => rows[n - 1 - x][y]).join('')); }
export const ROT = {};
for (const t of TYPES) { ROT[t] = [SHAPES[t]]; for (let i = 1; i < 4; i++) ROT[t].push(rotateCW(ROT[t][i - 1])); ROT[t] = ROT[t].map(cells); }
const K_JLSTZ = { '01': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]], '10': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], '12': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], '21': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]], '23': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]], '32': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]], '30': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]], '03': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]] };
const K_I = { '01': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]], '10': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]], '12': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]], '21': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]], '23': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]], '32': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]], '30': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]], '03': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]] };
export function kicks(type, from, to) {
  if (type === 'O') return [[0, 0]];
  const t = (type === 'I' ? K_I : K_JLSTZ)[`${from}${to}`];
  return t.map(([dx, dy]) => [dx, dy ? -dy : 0]); // tables are y-up, the grid is y-down
}
export function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function gravityMs(level) { const l = Math.min(level, 20); return 1000 * Math.pow(0.8 - (l - 1) * 0.007, l - 1); }
const LINE = [0, 100, 300, 500, 800], TSPIN = [400, 800, 1200, 1600], MINI = [100, 200, 400];

export class Game {
  constructor({ seed = Date.now() >>> 0, mode = 'marathon', startLevel = 1 } = {}) {
    this.rng = mulberry32(seed); this.mode = mode; this.startLevel = startLevel;
    this.board = Array.from({ length: H }, () => Array(W).fill(null));
    this.bag = []; this.queue = []; for (let i = 0; i < 6; i++) this.queue.push(this._draw());
    this.hold = null; this.canHold = true;
    this.score = 0; this.lines = 0; this.level = startLevel; this.combo = -1; this.b2b = false;
    this.time = 0; this.over = false; this.won = false; this.paused = false;
    this.pieces = 0; this.lastClear = null; this.events = [];
    this.fall = 0; this.lock = 0; this.resets = 0; this.lastRotate = false; this.lastKick = 0;
    this._spawn(this.queue.shift()); this.queue.push(this._draw());
  }
  _draw() { if (!this.bag.length) { this.bag = [...TYPES]; for (let i = 6; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } } return this.bag.pop(); }
  get next() { return this.queue.slice(0, 5); }
  _fits(type, rot, x, y) {
    for (const [cx, cy] of ROT[type][rot]) { const bx = x + cx, by = y + cy; if (bx < 0 || bx >= W || by >= H) return false; if (by >= 0 && this.board[by][bx]) return false; }
    return true;
  }
  _spawn(type) {
    this.cur = { type, rot: 0, x: type === 'O' ? 3 : 3, y: 0 };
    this.canHold = true; this.fall = 0; this.lock = 0; this.resets = 0; this.lastRotate = false; this.pieces++;
    if (!this._fits(type, 0, this.cur.x, this.cur.y)) { this._end(false); return; }
    if (this._fits(type, 0, this.cur.x, this.cur.y + 1)) this.cur.y++;
  }
  _end(won) { this.over = true; this.won = won; this.events.push({ type: won ? 'win' : 'over' }); }
  cells(p = this.cur) { return ROT[p.type][p.rot].map(([x, y]) => [p.x + x, p.y + y]); }
  ghostY() { let y = this.cur.y; while (this._fits(this.cur.type, this.cur.rot, this.cur.x, y + 1)) y++; return y; }
  grounded() { return !this._fits(this.cur.type, this.cur.rot, this.cur.x, this.cur.y + 1); }
  _touch() { if (this.grounded() && this.resets < 15) { this.lock = 0; this.resets++; } }
  move(dx) {
    if (this.over || this.paused) return false;
    if (!this._fits(this.cur.type, this.cur.rot, this.cur.x + dx, this.cur.y)) return false;
    this.cur.x += dx; this.lastRotate = false; this._touch(); this.events.push({ type: 'move' }); return true;
  }
  rotate(dir) { // dir: 1 clockwise, -1 counter-clockwise
    if (this.over || this.paused) return false;
    const { type, rot, x, y } = this.cur, to = (rot + dir + 4) % 4, ks = kicks(type, rot, to);
    for (let i = 0; i < ks.length; i++) {
      const [dx, dy] = ks[i];
      if (this._fits(type, to, x + dx, y + dy)) {
        this.cur.rot = to; this.cur.x = x + dx; this.cur.y = y + dy; this.lastRotate = true; this.lastKick = i; this._touch();
        this.events.push({ type: 'rotate' }); return true;
      }
    }
    return false;
  }
  softDrop() {
    if (this.over || this.paused) return false;
    if (this._fits(this.cur.type, this.cur.rot, this.cur.x, this.cur.y + 1)) { this.cur.y++; this.score += 1; this.lastRotate = false; this.fall = 0; return true; }
    return false;
  }
  hardDrop() {
    if (this.over || this.paused) return;
    const y = this.ghostY(); this.score += 2 * (y - this.cur.y); this.cur.y = y; this.events.push({ type: 'drop' }); this._lock();
  }
  holdPiece() {
    if (this.over || this.paused || !this.canHold) return false;
    const t = this.cur.type; const swap = this.hold; this.hold = t;
    this.pieces--; // spawn counts again
    if (swap) this._spawn(swap); else { this._spawn(this.queue.shift()); this.queue.push(this._draw()); }
    this.canHold = false; this.events.push({ type: 'hold' }); return true;
  }
  _tspin() {
    if (this.cur.type !== 'T' || !this.lastRotate) return null;
    const { x, y, rot } = this.cur, filled = (cx, cy) => cx < 0 || cx >= W || cy >= H || (cy >= 0 && !!this.board[cy][cx]);
    const corners = { tl: filled(x, y), tr: filled(x + 2, y), bl: filled(x, y + 2), br: filled(x + 2, y + 2) };
    if (Object.values(corners).filter(Boolean).length < 3) return null;
    const front = [[corners.tl, corners.tr], [corners.tr, corners.br], [corners.bl, corners.br], [corners.tl, corners.bl]][rot];
    return (front[0] && front[1]) || this.lastKick === 4 ? 'full' : 'mini';
  }
  _lock() {
    const spin = this._tspin();
    for (const [x, y] of this.cells()) { if (y >= 0) this.board[y][x] = this.cur.type; }
    const allHidden = this.cells().every(([, y]) => y < HIDDEN);
    let cleared = 0;
    for (let y = H - 1; y >= 0; y--) if (this.board[y].every(Boolean)) { this.board.splice(y, 1); this.board.unshift(Array(W).fill(null)); cleared++; y++; }
    this.lastClear = null;
    if (cleared) {
      let base = spin === 'full' ? TSPIN[cleared] : spin === 'mini' ? MINI[Math.min(cleared, 2)] : LINE[cleared];
      const hard = cleared === 4 || !!spin, wasB2b = this.b2b;
      if (hard && wasB2b) base = Math.floor(base * 1.5);
      this.b2b = hard; this.combo++;
      const pts = (base + (this.combo > 0 ? 50 * this.combo : 0)) * this.level;
      this.score += pts; this.lines += cleared;
      this.lastClear = { lines: cleared, spin, b2b: hard && wasB2b, combo: this.combo, points: pts };
    } else {
      this.combo = -1;
      if (spin) { const pts = (spin === 'full' ? 400 : 100) * this.level; this.score += pts; this.lastClear = { lines: 0, spin, b2b: false, combo: -1, points: pts }; }
    }
    this.events.push({ type: 'lock', cleared, spin });
    if (cleared) this.events.push({ type: 'clear', lines: cleared, spin });
    const lvl = this.startLevel + Math.floor(this.lines / 10);
    if (lvl > this.level) { this.level = lvl; this.events.push({ type: 'level', level: lvl }); }
    if (this.mode === 'sprint' && this.lines >= 40) { this._end(true); return; }
    if (allHidden) { this._end(false); return; }
    this._spawn(this.queue.shift()); this.queue.push(this._draw());
  }
  step(dt) {
    if (this.over || this.paused) return;
    this.time += dt;
    if (this.mode === 'ultra' && this.time >= 120000) { this._end(true); return; }
    if (this.grounded()) { this.lock += dt; if (this.lock >= 500) { this._lock(); return; } }
    else { this.lock = 0; this.fall += dt; const g = gravityMs(this.level); while (this.fall >= g && !this.grounded()) { this.fall -= g; this.cur.y++; this.lastRotate = false; } }
  }
  drain() { const e = this.events; this.events = []; return e; }
}
